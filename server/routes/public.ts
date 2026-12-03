import crypto from 'crypto';
import { Router } from 'express';
import {
  type AuthenticatedRequest,
  getOptionalCustomerFromRequest,
  hashPassword,
  requireCustomer,
  signAdminToken,
  signCustomerToken,
  verifyPassword,
} from '../auth.ts';
import { db } from '../db.ts';

export const publicRouter = Router();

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
publicRouter.get('/bootstrap', (_req, res) => {
  try {
    const settingsRows = db.prepare(`SELECT key, value FROM store_settings`).all() as Array<{
      key: string;
      value: string;
    }>;
    const settings = Object.fromEntries(settingsRows.map((row) => [row.key, row.value]));

    const regions = db
      .prepare(
        `SELECT id, slug, name, state, is_active, delivery_fee, delivery_time, whatsapp, pickup_info, notice
         FROM regions ORDER BY id ASC`
      )
      .all() as RegionRow[];

    const categories = db
      .prepare(
        `SELECT id, name, slug, description, display_order
         FROM categories WHERE is_active = 1 ORDER BY display_order ASC, name ASC`
      )
      .all();

    res.json({
      settings,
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
publicRouter.get('/products', (req, res) => {
  try {
    const regionSlug =
      typeof req.query.region === 'string' && req.query.region.trim()
        ? req.query.region.trim().toLowerCase()
        : 'pernambuco';
    const categorySlug = typeof req.query.category === 'string' ? req.query.category.trim().toLowerCase() : '';
    const search = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const onlyFeatured = req.query.featured === 'true';

    let region = db
      .prepare(`SELECT id, slug, name, is_active FROM regions WHERE slug = ?`)
      .get(regionSlug) as { id: number; slug: string; name: string; is_active: number } | undefined;

    if (!region) {
      region = db
        .prepare(`SELECT id, slug, name, is_active FROM regions ORDER BY id ASC LIMIT 1`)
        .get() as { id: number; slug: string; name: string; is_active: number } | undefined;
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

    const products = db
      .prepare(
        `SELECT p.id, p.category_id, c.name as category_name, c.slug as category_slug,
                p.name, p.slug, p.description, p.price, p.image_url, p.is_featured,
                p.is_active, p.low_stock_threshold
         FROM products p
         JOIN categories c ON c.id = p.category_id
         WHERE ${conditions.join(' AND ')}
         ORDER BY p.is_featured DESC, p.id ASC`
      )
      .all(...params) as ProductQueryRow[];

    const variantStmt = db.prepare(
      `SELECT pv.id, pv.product_id, pv.name, pv.sku, pv.is_active,
              rs.quantity, rs.is_available
       FROM product_variants pv
       LEFT JOIN regional_stock rs ON rs.variant_id = pv.id AND rs.region_id = ?
       WHERE pv.product_id = ? AND pv.is_active = 1
       ORDER BY pv.id ASC`
    );

    const mapped = products.map((product) => {
      const variantsRaw = variantStmt.all(region.id, product.id) as VariantStockRow[];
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
    });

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

interface CustomerAccountRow {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  cep: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  reference: string;
  password_hash: string;
  salt: string;
}

function serializeCustomer(row: CustomerAccountRow) {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    cep: row.cep,
    street: row.street,
    number: row.number,
    complement: row.complement,
    neighborhood: row.neighborhood,
    city: row.city,
    reference: row.reference,
  };
}

/**
 * Login unificado opcional: reconhece conta administrativa ou conta de cliente.
 */
publicRouter.post('/auth/login', (req, res) => {
  const identifier = typeof req.body?.identifier === 'string' ? req.body.identifier.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!identifier || !password) {
    res.status(400).json({ error: 'Informe usuário/e-mail e senha.' });
    return;
  }

  // 1. Verifica credenciais administrativas configuradas via variável de ambiente
  const envPassword = process.env.ADMIN_PASSWORD?.trim();
  if (envPassword && envPassword.length > 0 && identifier.toLowerCase() === 'admin') {
    const expectedBuf = Buffer.from(envPassword, 'utf8');
    const providedBuf = Buffer.from(password, 'utf8');
    const match =
      expectedBuf.length === providedBuf.length && crypto.timingSafeEqual(expectedBuf, providedBuf);
    if (match) {
      const token = signAdminToken('admin');
      res.json({ role: 'admin', token, username: 'admin' });
      return;
    }
    res.status(401).json({ error: 'Usuário/e-mail ou senha inválidos.' });
    return;
  }

  // 2. Verifica conta administrativa cadastrada no banco
  const adminRow = db
    .prepare(`SELECT id, username, password_hash, salt FROM admin_users WHERE LOWER(username) = LOWER(?)`)
    .get(identifier) as { id: number; username: string; password_hash: string; salt: string } | undefined;

  if (adminRow) {
    if (!verifyPassword(password, adminRow.password_hash, adminRow.salt)) {
      res.status(401).json({ error: 'Usuário/e-mail ou senha inválidos.' });
      return;
    }
    const token = signAdminToken(adminRow.username);
    res.json({ role: 'admin', token, username: adminRow.username });
    return;
  }

  // 3. Verifica conta opcional de cliente por e-mail
  const customerRow = db
    .prepare(
      `SELECT id, full_name, email, phone, cep, street, number, complement,
              neighborhood, city, reference, password_hash, salt
       FROM customer_accounts
       WHERE LOWER(email) = LOWER(?)`
    )
    .get(identifier) as CustomerAccountRow | undefined;

  if (!customerRow || !verifyPassword(password, customerRow.password_hash, customerRow.salt)) {
    res.status(401).json({ error: 'Usuário/e-mail ou senha inválidos.' });
    return;
  }

  const token = signCustomerToken(customerRow.id, customerRow.email);
  res.json({
    role: 'customer',
    token,
    customer: serializeCustomer(customerRow),
  });
});

/**
 * Cadastro opcional de conta de cliente para salvar endereço e acompanhar pedidos.
 */
publicRouter.post('/auth/register', (req, res) => {
  const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (fullName.length < 3 || fullName.length > 120) {
    res.status(400).json({ error: 'Informe seu nome completo (mínimo 3 caracteres).' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
    res.status(400).json({ error: 'Informe um e-mail válido.' });
    return;
  }
  if (password.length < 6 || password.length > 100) {
    res.status(400).json({ error: 'A senha deve ter no mínimo 6 caracteres.' });
    return;
  }

  const existing = db
    .prepare(`SELECT id FROM customer_accounts WHERE LOWER(email) = LOWER(?)`)
    .get(email) as { id: number } | undefined;
  if (existing) {
    res.status(409).json({ error: 'Já existe uma conta cadastrada com este e-mail.' });
    return;
  }

  const { hash, salt } = hashPassword(password);
  try {
    const info = db
      .prepare(
        `INSERT INTO customer_accounts (full_name, email, phone, password_hash, salt)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(fullName, email, phone, hash, salt);

    const customerId = Number(info.lastInsertRowid);
    const created = db
      .prepare(
        `SELECT id, full_name, email, phone, cep, street, number, complement,
                neighborhood, city, reference, password_hash, salt
         FROM customer_accounts WHERE id = ?`
      )
      .get(customerId) as CustomerAccountRow;

    const token = signCustomerToken(customerId, created.email);
    res.status(201).json({
      role: 'customer',
      token,
      customer: serializeCustomer(created),
    });
  } catch (error) {
    console.error('Erro ao cadastrar cliente:', error);
    res.status(500).json({ error: 'Não foi possível criar sua conta agora.' });
  }
});

/**
 * Retorna perfil e histórico de pedidos do cliente autenticado.
 */
publicRouter.get('/customer/me', requireCustomer, (req: AuthenticatedRequest, res) => {
  const customerId = req.customerUser?.customerId;
  if (!customerId) {
    res.status(401).json({ error: 'Sessão inválida.' });
    return;
  }

  const customerRow = db
    .prepare(
      `SELECT id, full_name, email, phone, cep, street, number, complement,
              neighborhood, city, reference, password_hash, salt
       FROM customer_accounts WHERE id = ?`
    )
    .get(customerId) as CustomerAccountRow | undefined;

  if (!customerRow) {
    res.status(404).json({ error: 'Conta não encontrada.' });
    return;
  }

  const orders = db
    .prepare(
      `SELECT id, order_code, region_name, total, status, created_at
       FROM orders
       WHERE customer_account_id = ?
       ORDER BY id DESC
       LIMIT 30`
    )
    .all(customerId) as Array<{
    id: number;
    order_code: string;
    region_name: string;
    total: number;
    status: string;
    created_at: string;
  }>;

  const itemStmt = db.prepare(
    `SELECT product_name, variant_name, quantity, line_total
     FROM order_items WHERE order_id = ?`
  );

  res.json({
    customer: serializeCustomer(customerRow),
    orders: orders.map((order) => ({
      id: order.id,
      orderCode: order.order_code,
      regionName: order.region_name,
      total: order.total,
      status: order.status,
      createdAt: order.created_at,
      items: (
        itemStmt.all(order.id) as Array<{
          product_name: string;
          variant_name: string;
          quantity: number;
          line_total: number;
        }>
      ).map((item) => ({
        productName: item.product_name,
        variantName: item.variant_name,
        quantity: item.quantity,
        lineTotal: item.line_total,
      })),
    })),
  });
});

interface CreateOrderBody {
  regionSlug?: unknown;
  ageConfirmed?: unknown;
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
  items?: Array<{
    productId?: unknown;
    variantId?: unknown;
    quantity?: unknown;
  }>;
}

/**
 * Valida, processa e persiste pedido com baixa atômica de estoque na região.
 */
publicRouter.post('/orders', (req, res) => {
  try {
    const authCustomer = getOptionalCustomerFromRequest(req);
    const customerAccountId = authCustomer?.customerId ?? null;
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

    const region = db
      .prepare(`SELECT id, slug, name, is_active, delivery_fee, delivery_time, whatsapp FROM regions WHERE slug = ?`)
      .get(regionSlug) as RegionRow | undefined;

    if (!region || !region.is_active) {
      res.status(400).json({ error: 'O atendimento nesta região está indisponível no momento.' });
      return;
    }

    // Agrega quantidades por variante para evitar duplicidade no payload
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

    const tx = db.transaction(() => {
      const verifiedItems: Array<{
        productId: number;
        variantId: number;
        productName: string;
        variantName: string;
        unitPrice: number;
        quantity: number;
        lineTotal: number;
      }> = [];

      const stockStmt = db.prepare(
        `SELECT p.id as product_id, p.name as product_name, p.price, p.is_active as product_active,
                pv.id as variant_id, pv.name as variant_name, pv.is_active as variant_active,
                rs.quantity as stock_qty, rs.is_available as stock_available
         FROM products p
         JOIN product_variants pv ON pv.product_id = p.id
         LEFT JOIN regional_stock rs ON rs.variant_id = pv.id AND rs.region_id = ?
         WHERE p.id = ? AND pv.id = ?`
      );

      for (const reqItem of requestedItems) {
        const row = stockStmt.get(region.id, reqItem.productId, reqItem.variantId) as
          | {
              product_id: number;
              product_name: string;
              price: number;
              product_active: number;
              variant_id: number;
              variant_name: string;
              variant_active: number;
              stock_qty: number | null;
              stock_available: number | null;
            }
          | undefined;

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

      const subtotal = Number(verifiedItems.reduce((acc, item) => acc + item.lineTotal, 0).toFixed(2));
      const deliveryFee = 0;
      const total = subtotal;

      const formattedCep = `${cepDigits.slice(0, 5)}-${cepDigits.slice(5)}`;
      const customerRes = db
        .prepare(
          `INSERT INTO customers (full_name, phone, cep, street, number, complement, neighborhood, city, reference)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(fullName, phone, formattedCep, street, number, complement, neighborhood, city, reference);
      const customerId = Number(customerRes.lastInsertRowid);

      const orderCode = `RW-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const orderRes = db
        .prepare(
          `INSERT INTO orders (
             order_code, customer_id, customer_account_id, region_id, region_name, customer_name, customer_phone,
             cep, street, number, complement, neighborhood, city, reference,
             subtotal, delivery_fee, total, status, notes, age_confirmed
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Recebido', ?, 1)`
        )
        .run(
          orderCode,
          customerId,
          customerAccountId,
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
          deliveryFee,
          total,
          notes
        );
      const orderId = Number(orderRes.lastInsertRowid);

      if (customerAccountId) {
        db.prepare(
          `UPDATE customer_accounts
           SET full_name = ?, phone = ?, cep = ?, street = ?, number = ?,
               complement = ?, neighborhood = ?, city = ?, reference = ?
           WHERE id = ?`
        ).run(
          fullName,
          phone,
          formattedCep,
          street,
          number,
          complement,
          neighborhood,
          city,
          reference,
          customerAccountId
        );
      }

      const insertOrderItem = db.prepare(
        `INSERT INTO order_items (order_id, product_id, variant_id, product_name, variant_name, unit_price, quantity, line_total)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      );
      const decrementStock = db.prepare(
        `UPDATE regional_stock
         SET quantity = quantity - ?,
             is_available = CASE WHEN (quantity - ?) > 0 THEN is_available ELSE 0 END
         WHERE region_id = ? AND variant_id = ?`
      );

      for (const item of verifiedItems) {
        insertOrderItem.run(
          orderId,
          item.productId,
          item.variantId,
          item.productName,
          item.variantName,
          item.unitPrice,
          item.quantity,
          item.lineTotal
        );
        decrementStock.run(item.quantity, item.quantity, region.id, item.variantId);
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
        deliveryFee,
        total,
        status: 'Recebido',
        createdAt: new Date().toISOString(),
      };
    });

    const receipt = tx();
    res.status(201).json({ order: receipt });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message === 'PRODUCT_UNAVAILABLE') {
      res.status(409).json({ error: 'Um ou mais produtos do carrinho não estão mais disponíveis.' });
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
