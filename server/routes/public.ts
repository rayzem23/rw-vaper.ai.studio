import crypto from 'crypto';
import { Router } from 'express';
import { db } from '../db.ts';
import { normalizeCouponCode, roundMoney, validateAndComputeCoupon } from '../utils/coupons.ts';
import { buildPixBrCode, sanitizePixKeyType, validateHttpsPaymentUrl } from '../utils/pix.ts';

export const publicRouter = Router();

const ALLOWED_CARD_TYPES = new Set(['Crédito', 'Débito']);
const ALLOWED_CARD_BRANDS = new Set(['', 'Mastercard', 'Visa', 'Elo', 'Hipercard', 'Amex', 'Outra']);
const ALLOWED_CARD_CHANNELS = new Set(['Maquininha na entrega', 'Link de pagamento']);
const ALLOWED_CARD_MODES = new Set(['delivery', 'link', 'both']);

function parsePaymentConfigFromSettings(settings: Record<string, string>) {
  const pixKeyType = sanitizePixKeyType(settings.pix_key_type);
  const pixKey = (settings.pix_key ?? '').trim();
  const pixReceiverName = (settings.pix_receiver_name ?? 'RW VAPER').trim() || 'RW VAPER';
  const pixCity = (settings.pix_city ?? 'RECIFE').trim() || 'RECIFE';
  const cardEnabled = settings.card_enabled !== '0';
  const rawMode = (settings.card_mode ?? 'delivery').trim();
  const cardMode = (ALLOWED_CARD_MODES.has(rawMode) ? rawMode : 'delivery') as 'delivery' | 'link' | 'both';
  const cardPaymentLink = validateHttpsPaymentUrl(settings.card_payment_link ?? '');
  const parsedInst = Number.parseInt(settings.card_max_installments ?? '6', 10);
  const cardMaxInstallments = Number.isFinite(parsedInst) ? Math.max(1, Math.min(12, parsedInst)) : 6;

  return {
    pixKeyType,
    pixKey,
    pixReceiverName,
    pixCity,
    cardEnabled,
    cardMode,
    cardPaymentLink,
    cardMaxInstallments,
  };
}

interface RegionRow {
  id: number;
  slug: string;
  name: string;
  state: string;
  is_active: number;
  delivery_fee: number;
  delivery_time: string;
  whatsapp: string;
  pickup_info: string;
  notice: string;
}

interface ProductQueryRow {
  id: number;
  category_id: number;
  category_name: string;
  category_slug: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  image_url: string;
  is_featured: number;
  is_active: number;
  low_stock_threshold: number;
}

interface VariantStockRow {
  id: number;
  product_id: number;
  name: string;
  sku: string;
  is_active: number;
  quantity: number | null;
  is_available: number | null;
}

/**
 * Retorna configurações da loja, regiões e categorias ativas.
 */
publicRouter.get('/bootstrap', async (_req, res) => {
  try {
    const settingsRows = await db.all<{ key: string; value: string }>(`SELECT key, value FROM store_settings`);

    const regions = await db.all<RegionRow>(
      `SELECT id, slug, name, state, is_active, delivery_fee, delivery_time, whatsapp, pickup_info, notice
       FROM regions ORDER BY id ASC`
    );

    const categories = await db.all<{
      id: number;
      name: string;
      slug: string;
      description: string;
      display_order: number;
    }>(
      `SELECT id, name, slug, description, display_order
       FROM categories WHERE is_active = 1 ORDER BY display_order ASC, name ASC`
    );

    const rawSettings = Object.fromEntries(settingsRows.map((row) => [row.key, row.value]));
    const payCfg = parsePaymentConfigFromSettings(rawSettings);

    const settings = {
      brand_name: rawSettings.brand_name ?? 'RW VAPER',
      logo_url: rawSettings.logo_url ?? '/assets/aistudio/Logo_RW_Vaper_em_Vermelho_Met_lico_b43d7a54.png',
      instagram_handle: rawSettings.instagram_handle ?? '@RW.VAPERS',
      support_whatsapp: rawSettings.support_whatsapp ?? '5581996865231',
      legal_notice: rawSettings.legal_notice ?? '',
    };

    const paymentConfig = {
      pixConfigured: Boolean(payCfg.pixKey),
      pixReceiverName: payCfg.pixReceiverName,
      pixCity: payCfg.pixCity,
      cardEnabled: payCfg.cardEnabled,
      cardMode: payCfg.cardPaymentLink ? payCfg.cardMode : 'delivery',
      cardPaymentLink: payCfg.cardPaymentLink,
      cardMaxInstallments: payCfg.cardMaxInstallments,
    };

    res.json({
      settings,
      paymentConfig,
      regions: regions.map((r) => ({
        id: r.id,
        slug: r.slug,
        name: r.name,
        state: r.state,
        isActive: Boolean(r.is_active),
        deliveryFee: r.delivery_fee,
        deliveryTime: r.delivery_time,
        whatsapp: r.whatsapp,
        pickupInfo: r.pickup_info,
        notice: r.notice,
      })),
      categories,
    });
  } catch (error) {
    console.error('Erro em /api/bootstrap:', error);
    res.status(500).json({ error: 'Erro ao carregar dados iniciais da plataforma.' });
  }
});

/**
 * Lista produtos ativos com variantes e estoque específico da região selecionada.
 */
publicRouter.get('/products', async (req, res) => {
  try {
    const regionSlug =
      typeof req.query.region === 'string' && req.query.region.trim()
        ? req.query.region.trim().toLowerCase()
        : 'pernambuco';
    const categorySlug = typeof req.query.category === 'string' ? req.query.category.trim().toLowerCase() : '';
    const search = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const onlyFeatured = req.query.featured === 'true';

    let region = await db.get<{ id: number; slug: string; name: string; is_active: number }>(
      `SELECT id, slug, name, is_active FROM regions WHERE slug = ?`,
      [regionSlug]
    );

    if (!region) {
      region = await db.get<{ id: number; slug: string; name: string; is_active: number }>(
        `SELECT id, slug, name, is_active FROM regions ORDER BY id ASC LIMIT 1`
      );
    }

    if (!region) {
      res.status(404).json({ error: 'Região informada não encontrada.' });
      return;
    }

    const conditions: string[] = ['p.is_active = 1', 'c.is_active = 1'];
    const params: Array<string | number> = [];

    if (categorySlug && categorySlug !== 'all') {
      conditions.push('c.slug = ?');
      params.push(categorySlug);
    }

    if (onlyFeatured) {
      conditions.push('p.is_featured = 1');
    }

    if (search) {
      conditions.push('(LOWER(p.name) LIKE ? OR LOWER(p.description) LIKE ? OR LOWER(c.name) LIKE ?)');
      const likeTerm = `%${search}%`;
      params.push(likeTerm, likeTerm, likeTerm);
    }

    const products = await db.all<ProductQueryRow>(
      `SELECT p.id, p.category_id, c.name as category_name, c.slug as category_slug,
              p.name, p.slug, p.description, p.price, p.image_url, p.is_featured,
              p.is_active, p.low_stock_threshold
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY p.is_featured DESC, p.id ASC`,
      params
    );

    const mapped = await Promise.all(
      products.map(async (product) => {
        const variantsRaw = await db.all<VariantStockRow>(
          `SELECT pv.id, pv.product_id, pv.name, pv.sku, pv.is_active,
                  rs.quantity, rs.is_available
           FROM product_variants pv
           LEFT JOIN regional_stock rs ON rs.variant_id = pv.id AND rs.region_id = ?
           WHERE pv.product_id = ? AND pv.is_active = 1
           ORDER BY pv.id ASC`,
          [region.id, product.id]
        );

        const variants = variantsRaw.map((v) => {
          const qty = Math.max(0, v.quantity ?? 0);
          const available = Boolean(region.is_active) && Boolean(v.is_available) && qty > 0;
          return {
            id: v.id,
            name: v.name,
            sku: v.sku,
            quantity: qty,
            isAvailable: available,
          };
        });

        const totalStock = variants.reduce((sum, item) => sum + (item.isAvailable ? item.quantity : 0), 0);
        const isAvailable = Boolean(region.is_active) && variants.some((v) => v.isAvailable && v.quantity > 0);

        return {
          id: product.id,
          categoryId: product.category_id,
          categoryName: product.category_name,
          categorySlug: product.category_slug,
          name: product.name,
          slug: product.slug,
          description: product.description,
          price: product.price,
          imageUrl: product.image_url,
          isFeatured: Boolean(product.is_featured),
          lowStockThreshold: product.low_stock_threshold,
          totalStock,
          isAvailable,
          variants,
        };
      })
    );

    res.json({
      region: { id: region.id, slug: region.slug, name: region.name, isActive: Boolean(region.is_active) },
      products: mapped,
    });
  } catch (error) {
    console.error('Erro ao listar produtos:', error);
    res.status(500).json({ error: 'Não foi possível carregar o catálogo.' });
  }
});

/**
 * Consulta CEP brasileiro via ViaCEP para agilizar preenchimento de endereço.
 */
publicRouter.get('/cep/:cep', async (req, res) => {
  const cleanCep = (req.params.cep || '').replace(/\D/g, '');
  if (!/^\d{8}$/.test(cleanCep)) {
    res.status(400).json({ error: 'CEP inválido. Informe exatamente 8 dígitos.' });
    return;
  }

  try {
    const response = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`, {
      signal: AbortSignal.timeout(4000),
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      res.status(502).json({ error: 'Serviço de consulta de CEP indisponível no momento.' });
      return;
    }
    const data = (await response.json()) as {
      erro?: boolean;
      logradouro?: string;
      bairro?: string;
      localidade?: string;
      uf?: string;
    };
    if (data.erro) {
      res.status(404).json({ error: 'CEP não encontrado.' });
      return;
    }
    res.json({
      cep: cleanCep,
      street: data.logradouro || '',
      neighborhood: data.bairro || '',
      city: data.localidade || '',
      state: data.uf || '',
    });
  } catch {
    res.status(502).json({ error: 'Não foi possível consultar o CEP automaticamente.' });
  }
});

/**
 * Valida um cupom de desconto no servidor usando os preços reais dos itens no banco.
 */
publicRouter.post('/coupons/validate', async (req, res) => {
  try {
    const code = normalizeCouponCode(req.body?.code);
    if (!code) {
      res.status(400).json({ error: 'Informe um código de cupom.' });
      return;
    }

    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    let subtotal = 0;

    if (rawItems.length > 0) {
      for (const rawItem of rawItems) {
        const productId = Number(rawItem?.productId);
        const quantity = Number(rawItem?.quantity);
        if (!Number.isInteger(productId) || productId <= 0 || !Number.isInteger(quantity) || quantity <= 0 || quantity > 50) {
          res.status(400).json({ error: 'Itens do carrinho inválidos para validar o cupom.' });
          return;
        }
        const productRow = await db.get<{ price: number; is_active: number }>(
          `SELECT price, is_active FROM products WHERE id = ?`,
          [productId]
        );
        if (!productRow || !productRow.is_active) {
          res.status(400).json({ error: 'Um ou mais produtos do carrinho não estão disponíveis.' });
          return;
        }
        subtotal = roundMoney(subtotal + productRow.price * quantity);
      }
    } else {
      const parsedSubtotal = Number(req.body?.subtotal ?? 0);
      subtotal = Number.isFinite(parsedSubtotal) && parsedSubtotal >= 0 ? roundMoney(parsedSubtotal) : 0;
    }

    if (subtotal <= 0) {
      res.status(400).json({ error: 'Adicione produtos ao carrinho para aplicar um cupom.' });
      return;
    }

    const result = await validateAndComputeCoupon(db, code, subtotal);
    if (!result.ok || !result.coupon) {
      res.status(400).json({ error: result.error || 'Cupom inválido ou indisponível.' });
      return;
    }

    res.json({
      coupon: result.coupon,
      subtotal,
      total: result.total ?? subtotal,
    });
  } catch (error) {
    console.error('Erro em POST /api/coupons/validate:', error);
    res.status(500).json({ error: 'Erro ao validar cupom de desconto.' });
  }
});

interface CreateOrderBody {
  regionSlug?: unknown;
  ageConfirmed?: unknown;
  couponCode?: unknown;
  customer?: {
    fullName?: unknown;
    phone?: unknown;
    cep?: unknown;
    street?: unknown;
    number?: unknown;
    complement?: unknown;
    neighborhood?: unknown;
    city?: unknown;
    reference?: unknown;
  };
  notes?: unknown;
  payment?: {
    method?: unknown;
    cardType?: unknown;
    installments?: unknown;
    cardBrand?: unknown;
    cardChannel?: unknown;
  };
  items?: Array<{
    productId?: unknown;
    variantId?: unknown;
    quantity?: unknown;
  }>;
}

/**
 * Valida, processa e persiste pedido com baixa atômica de estoque na região.
 */
publicRouter.post('/orders', async (req, res) => {
  try {
    const body = req.body as CreateOrderBody;

    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Dados do pedido inválidos.' });
      return;
    }

    if (body.ageConfirmed !== true) {
      res.status(400).json({ error: 'É obrigatório confirmar ser maior de 18 anos para finalizar o pedido.' });
      return;
    }

    const regionSlug = typeof body.regionSlug === 'string' ? body.regionSlug.trim().toLowerCase() : '';
    const customer = body.customer;
    if (!customer || typeof customer !== 'object') {
      res.status(400).json({ error: 'Dados do cliente são obrigatórios.' });
      return;
    }

    const fullName = typeof customer.fullName === 'string' ? customer.fullName.trim() : '';
    const phone = typeof customer.phone === 'string' ? customer.phone.trim() : '';
    const cepDigits = typeof customer.cep === 'string' ? customer.cep.replace(/\D/g, '') : '';
    const street = typeof customer.street === 'string' ? customer.street.trim() : '';
    const number = typeof customer.number === 'string' ? customer.number.trim() : '';
    const complement = typeof customer.complement === 'string' ? customer.complement.trim() : '';
    const neighborhood = typeof customer.neighborhood === 'string' ? customer.neighborhood.trim() : '';
    const city = typeof customer.city === 'string' ? customer.city.trim() : '';
    const reference = typeof customer.reference === 'string' ? customer.reference.trim() : '';
    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 400) : '';

    if (fullName.length < 3 || fullName.length > 120) {
      res.status(400).json({ error: 'Informe seu nome completo.' });
      return;
    }
    if (phone.replace(/\D/g, '').length < 10) {
      res.status(400).json({ error: 'Informe um telefone válido com DDD.' });
      return;
    }
    if (!/^\d{8}$/.test(cepDigits)) {
      res.status(400).json({ error: 'Informe um CEP válido com 8 dígitos.' });
      return;
    }
    if (!street || !number || !neighborhood || !city) {
      res.status(400).json({ error: 'Preencha Rua, Número, Bairro e Cidade.' });
      return;
    }
    if (!reference) {
      res.status(400).json({ error: 'Informe uma referência para localização.' });
      return;
    }

    if (!Array.isArray(body.items) || body.items.length === 0) {
      res.status(400).json({ error: 'Seu carrinho está vazio.' });
      return;
    }

    const region = await db.get<RegionRow>(
      `SELECT id, slug, name, is_active, delivery_fee, delivery_time, whatsapp FROM regions WHERE slug = ?`,
      [regionSlug]
    );

    if (!region || !region.is_active) {
      res.status(400).json({ error: 'O atendimento nesta região está indisponível no momento.' });
      return;
    }

    // Validação estrita do método de pagamento (nunca aceita nem armazena número de cartão ou CVV)
    const settingsRows = await db.all<{ key: string; value: string }>(`SELECT key, value FROM store_settings`);
    const payCfg = parsePaymentConfigFromSettings(Object.fromEntries(settingsRows.map((row) => [row.key, row.value])));

    const rawPaymentMethod = typeof body.payment?.method === 'string' ? body.payment.method.trim().toLowerCase() : 'pix';
    if (rawPaymentMethod !== 'pix' && rawPaymentMethod !== 'card') {
      res.status(400).json({ error: 'Selecione uma forma de pagamento válida (Pix ou Cartão).' });
      return;
    }

    let cardType = '';
    let cardInstallments = 1;
    let cardBrand = '';
    let cardChannel = '';

    if (rawPaymentMethod === 'card') {
      if (!payCfg.cardEnabled) {
        res.status(400).json({ error: 'Pagamento por cartão está temporariamente desativado.' });
        return;
      }

      const rawType = typeof body.payment?.cardType === 'string' ? body.payment.cardType.trim() : '';
      if (!ALLOWED_CARD_TYPES.has(rawType)) {
        res.status(400).json({ error: 'Escolha se o cartão é Crédito ou Débito.' });
        return;
      }
      cardType = rawType;

      if (cardType === 'Crédito') {
        const reqInst = Number(body.payment?.installments ?? 1);
        cardInstallments = Number.isInteger(reqInst)
          ? Math.max(1, Math.min(payCfg.cardMaxInstallments, reqInst))
          : 1;
      } else {
        cardInstallments = 1;
      }

      const rawBrand = typeof body.payment?.cardBrand === 'string' ? body.payment.cardBrand.trim() : '';
      cardBrand = ALLOWED_CARD_BRANDS.has(rawBrand) ? rawBrand : '';

      const effectiveMode = payCfg.cardPaymentLink ? payCfg.cardMode : 'delivery';
      const rawChannel = typeof body.payment?.cardChannel === 'string' ? body.payment.cardChannel.trim() : '';
      if (effectiveMode === 'delivery') {
        cardChannel = 'Maquininha na entrega';
      } else if (effectiveMode === 'link') {
        cardChannel = 'Link de pagamento';
      } else {
        cardChannel = ALLOWED_CARD_CHANNELS.has(rawChannel) ? rawChannel : 'Maquininha na entrega';
      }
    }

    const aggregatedMap = new Map<string, { productId: number; variantId: number; quantity: number }>();
    for (const rawItem of body.items) {
      const productId = Number(rawItem.productId);
      const variantId = Number(rawItem.variantId);
      const quantity = Number(rawItem.quantity);
      if (
        !Number.isInteger(productId) ||
        productId <= 0 ||
        !Number.isInteger(variantId) ||
        variantId <= 0 ||
        !Number.isInteger(quantity) ||
        quantity <= 0 ||
        quantity > 50
      ) {
        res.status(400).json({ error: 'Item ou quantidade inválida no carrinho.' });
        return;
      }
      const key = `${productId}:${variantId}`;
      const prev = aggregatedMap.get(key);
      aggregatedMap.set(key, {
        productId,
        variantId,
        quantity: (prev?.quantity ?? 0) + quantity,
      });
    }

    const requestedItems = Array.from(aggregatedMap.values());

    const receipt = await db.transaction(async (tx) => {
      const verifiedItems: Array<{
        productId: number;
        variantId: number;
        productName: string;
        variantName: string;
        unitPrice: number;
        quantity: number;
        lineTotal: number;
      }> = [];

      for (const reqItem of requestedItems) {
        const row = await tx.get<{
          product_id: number;
          product_name: string;
          price: number;
          product_active: number;
          variant_id: number;
          variant_name: string;
          variant_active: number;
          stock_qty: number | null;
          stock_available: number | null;
        }>(
          `SELECT p.id as product_id, p.name as product_name, p.price, p.is_active as product_active,
                  pv.id as variant_id, pv.name as variant_name, pv.is_active as variant_active,
                  rs.quantity as stock_qty, rs.is_available as stock_available
           FROM products p
           JOIN product_variants pv ON pv.product_id = p.id
           LEFT JOIN regional_stock rs ON rs.variant_id = pv.id AND rs.region_id = ?
           WHERE p.id = ? AND pv.id = ?`,
          [region.id, reqItem.productId, reqItem.variantId]
        );

        if (!row || !row.product_active || !row.variant_active) {
          throw new Error('PRODUCT_UNAVAILABLE');
        }

        const currentQty = row.stock_qty ?? 0;
        if (!row.stock_available || currentQty < reqItem.quantity) {
          throw new Error(`INSUFFICIENT_STOCK:${row.product_name} (${row.variant_name}):${currentQty}`);
        }

        const lineTotal = Number((row.price * reqItem.quantity).toFixed(2));
        verifiedItems.push({
          productId: row.product_id,
          variantId: row.variant_id,
          productName: row.product_name,
          variantName: row.variant_name,
          unitPrice: row.price,
          quantity: reqItem.quantity,
          lineTotal,
        });
      }

      const subtotal = roundMoney(verifiedItems.reduce((acc, item) => acc + item.lineTotal, 0));
      const deliveryFee = 0;

      // Validação e aplicação atômica de cupom de desconto no servidor
      let appliedCouponCode = '';
      let discountAmount = 0;
      const requestedCoupon = normalizeCouponCode(body.couponCode);
      if (requestedCoupon) {
        const couponRes = await validateAndComputeCoupon(tx, requestedCoupon, subtotal);
        if (!couponRes.ok || !couponRes.coupon) {
          throw new Error(`INVALID_COUPON:${couponRes.error || 'Cupom inválido.'}`);
        }
        const incRes = await tx.run(
          `UPDATE coupons
           SET used_count = used_count + 1
           WHERE id = ? AND is_active = 1 AND (max_uses IS NULL OR used_count < max_uses)`,
          [couponRes.coupon.id]
        );
        if (incRes.changes !== 1) {
          throw new Error('INVALID_COUPON:O cupom atingiu o limite de usos ou foi desativado.');
        }
        appliedCouponCode = couponRes.coupon.code;
        discountAmount = couponRes.coupon.discountAmount;
      }

      const total = Math.max(0, roundMoney(subtotal - discountAmount));

      const formattedCep = `${cepDigits.slice(0, 5)}-${cepDigits.slice(5)}`;
      const customerRes = await tx.run(
        `INSERT INTO customers (full_name, phone, cep, street, number, complement, neighborhood, city, reference)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [fullName, phone, formattedCep, street, number, complement, neighborhood, city, reference]
      );
      const customerId = customerRes.lastInsertRowid;

      const orderCode = `RW-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const pixResult =
        rawPaymentMethod === 'pix' && payCfg.pixKey && total > 0
          ? buildPixBrCode({
              key: payCfg.pixKey,
              keyType: payCfg.pixKeyType,
              receiverName: payCfg.pixReceiverName,
              city: payCfg.pixCity,
              amount: total,
              txid: orderCode,
            })
          : { payload: '', normalizedKey: '', txid: '' };

      const orderRes = await tx.run(
        `INSERT INTO orders (
           order_code, customer_id, region_id, region_name, customer_name, customer_phone,
           cep, street, number, complement, neighborhood, city, reference,
           subtotal, discount_amount, coupon_code, delivery_fee, total, status, notes, age_confirmed,
           payment_method, payment_status, card_type, card_installments, card_brand, card_channel,
           pix_payload, pix_txid
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Recebido', ?, 1, ?, 'Aguardando pagamento', ?, ?, ?, ?, ?, ?)`,
        [
          orderCode,
          customerId,
          region.id,
          region.name,
          fullName,
          phone,
          formattedCep,
          street,
          number,
          complement,
          neighborhood,
          city,
          reference,
          subtotal,
          discountAmount,
          appliedCouponCode,
          deliveryFee,
          total,
          notes,
          rawPaymentMethod,
          cardType,
          cardInstallments,
          cardBrand,
          cardChannel,
          pixResult.payload,
          pixResult.txid,
        ]
      );
      const orderId = orderRes.lastInsertRowid;

      for (const item of verifiedItems) {
        await tx.run(
          `INSERT INTO order_items (order_id, product_id, variant_id, product_name, variant_name, unit_price, quantity, line_total)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [orderId, item.productId, item.variantId, item.productName, item.variantName, item.unitPrice, item.quantity, item.lineTotal]
        );
        await tx.run(
          `UPDATE regional_stock
           SET quantity = quantity - ?,
               is_available = CASE WHEN (quantity - ?) > 0 THEN is_available ELSE 0 END
           WHERE region_id = ? AND variant_id = ?`,
          [item.quantity, item.quantity, region.id, item.variantId]
        );
      }

      return {
        id: orderId,
        orderCode,
        regionName: region.name,
        regionWhatsapp: region.whatsapp,
        deliveryTime: region.delivery_time,
        customer: {
          fullName,
          phone,
          cep: formattedCep,
          street,
          number,
          complement,
          neighborhood,
          city,
          reference,
        },
        items: verifiedItems,
        subtotal,
        discountAmount,
        couponCode: appliedCouponCode,
        deliveryFee,
        total,
        status: 'Recebido',
        payment: {
          method: rawPaymentMethod,
          status: 'Aguardando pagamento' as const,
          pixPayload: pixResult.payload,
          pixKey: pixResult.normalizedKey,
          pixReceiverName: payCfg.pixReceiverName,
          pixCity: payCfg.pixCity,
          pixTxid: pixResult.txid,
          cardType,
          cardInstallments,
          cardBrand,
          cardChannel,
          cardPaymentLink: cardChannel === 'Link de pagamento' ? payCfg.cardPaymentLink : '',
        },
        createdAt: new Date().toISOString(),
      };
    });

    res.status(201).json({ order: receipt });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message === 'PRODUCT_UNAVAILABLE') {
      res.status(409).json({ error: 'Um ou mais produtos do carrinho não estão mais disponíveis.' });
      return;
    }
    if (message.startsWith('INVALID_COUPON:')) {
      res.status(400).json({ error: message.slice('INVALID_COUPON:'.length) });
      return;
    }
    if (message.startsWith('INSUFFICIENT_STOCK:')) {
      const [, label, qty] = message.split(':');
      res.status(409).json({
        error: `Estoque insuficiente em ${label}. Disponível no momento: ${qty} unidade(s).`,
      });
      return;
    }
    console.error('Erro ao criar pedido:', error);
    res.status(500).json({ error: 'Erro interno ao processar seu pedido. Tente novamente.' });
  }
});
