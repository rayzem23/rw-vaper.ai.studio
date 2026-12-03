import { put } from '@vercel/blob';
import crypto from 'crypto';
import { Router } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import {
  type AuthenticatedRequest,
  getAdminAuthStatus,
  hashPassword,
  requireAdmin,
  signAdminToken,
  verifyPassword,
} from '../auth.ts';
import { db, recordAuditLog } from '../db.ts';

export const adminRouter = Router();

const UPLOAD_DIR = path.resolve(process.cwd(), 'public', 'uploads');

const ALLOWED_MIME: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/webp': '.webp',
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME[file.mimetype]) {
      cb(null, true);
    } else {
      cb(new Error('Formato inválido. Envie apenas imagens PNG, JPG ou WebP.'));
    }
  },
});

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Estado da autenticação administrativa (primeiro acesso vs login normal).
 */
adminRouter.get('/auth/status', async (_req, res) => {
  try {
    res.json(await getAdminAuthStatus());
  } catch (error) {
    console.error('Erro em /api/admin/auth/status:', error);
    res.status(500).json({ error: 'Erro ao verificar estado da autenticação.' });
  }
});

/**
 * Cadastro inicial da conta administrativa (bloqueado após primeira conta ou ADMIN_PASSWORD).
 */
adminRouter.post('/auth/setup', async (req, res) => {
  try {
    const status = await getAdminAuthStatus();
    if (!status.needsSetup) {
      res.status(403).json({ error: 'A conta administrativa já está configurada.' });
      return;
    }

    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : 'admin';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (username.length < 3 || username.length > 40) {
      res.status(400).json({ error: 'O usuário deve ter entre 3 e 40 caracteres.' });
      return;
    }
    if (password.length < 6 || password.length > 100) {
      res.status(400).json({ error: 'A senha deve ter no mínimo 6 caracteres.' });
      return;
    }

    const { hash, salt } = hashPassword(password);
    await db.transaction(async (tx) => {
      const existing = (await tx.get<{ c: number }>(`SELECT COUNT(*) as c FROM admin_users`)) ?? { c: 0 };
      if (existing.c > 0) {
        throw new Error('ALREADY_CLAIMED');
      }
      await tx.run(`INSERT INTO admin_users (username, password_hash, salt) VALUES (?, ?, ?)`, [
        username,
        hash,
        salt,
      ]);
      await recordAuditLog(
        username,
        'CREATE',
        'admin_user',
        null,
        `Conta administrativa inicial "${username}" configurada.`,
        {},
        tx
      );
    });

    const token = signAdminToken(username);
    res.status(201).json({ token, username });
  } catch (err) {
    if (err instanceof Error && err.message === 'ALREADY_CLAIMED') {
      res.status(403).json({ error: 'A conta administrativa já foi configurada.' });
      return;
    }
    console.error('Erro em /api/admin/auth/setup:', err);
    res.status(500).json({ error: 'Erro ao configurar acesso administrativo.' });
  }
});

/**
 * Login administrativo com validação segura no servidor.
 */
adminRouter.post('/auth/login', async (req, res) => {
  try {
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!password) {
      res.status(400).json({ error: 'Informe a senha de acesso.' });
      return;
    }

    const envPassword = process.env.ADMIN_PASSWORD?.trim();
    if (envPassword && envPassword.length > 0) {
      const expectedBuf = Buffer.from(envPassword, 'utf8');
      const providedBuf = Buffer.from(password, 'utf8');
      const match =
        expectedBuf.length === providedBuf.length && crypto.timingSafeEqual(expectedBuf, providedBuf);
      if (!match) {
        res.status(401).json({ error: 'Credenciais inválidas.' });
        return;
      }
      const adminName = username || 'admin';
      const token = signAdminToken(adminName);
      res.json({ token, username: adminName });
      return;
    }

    const row = await db.get<{ id: number; username: string; password_hash: string; salt: string }>(
      `SELECT id, username, password_hash, salt FROM admin_users WHERE LOWER(username) = LOWER(?)`,
      [username || 'admin']
    );

    if (!row || !verifyPassword(password, row.password_hash, row.salt)) {
      res.status(401).json({ error: 'Usuário ou senha inválidos.' });
      return;
    }

    const token = signAdminToken(row.username);
    res.json({ token, username: row.username });
  } catch (error) {
    console.error('Erro em /api/admin/auth/login:', error);
    res.status(500).json({ error: 'Erro ao validar acesso administrativo.' });
  }
});

// Todas as rotas abaixo exigem Bearer Token válido
adminRouter.use(requireAdmin);

/**
 * Indicadores gerais de estoque, alertas de estoque baixo e resumo operacional.
 */
adminRouter.get('/dashboard', async (_req, res) => {
  try {
    const stats = (await db.get<{
      totalProducts: number;
      activeProducts: number;
      totalCategories: number;
      totalOrders: number;
      totalRevenue: number;
    }>(
      `SELECT
         (SELECT COUNT(*) FROM products) as totalProducts,
         (SELECT COUNT(*) FROM products WHERE is_active = 1) as activeProducts,
         (SELECT COUNT(*) FROM categories) as totalCategories,
         (SELECT COUNT(*) FROM orders) as totalOrders,
         (SELECT COALESCE(SUM(total), 0) FROM orders WHERE status != 'Cancelado') as totalRevenue`
    )) ?? { totalProducts: 0, activeProducts: 0, totalCategories: 0, totalOrders: 0, totalRevenue: 0 };

    const stockByRegion = await db.all(
      `SELECT r.id as regionId, r.slug as regionSlug, r.name as regionName,
              COALESCE(SUM(rs.quantity), 0) as totalUnits,
              COUNT(DISTINCT CASE WHEN rs.quantity > 0 AND rs.is_available = 1 THEN p.id END) as availableProducts
       FROM regions r
       LEFT JOIN regional_stock rs ON rs.region_id = r.id
       LEFT JOIN products p ON p.id = rs.product_id AND p.is_active = 1
       GROUP BY r.id
       ORDER BY r.id ASC`
    );

    const lowStockAlerts = await db.all(
      `SELECT p.id as productId, p.name as productName, p.image_url as imageUrl, p.low_stock_threshold as threshold,
              pv.id as variantId, pv.name as variantName,
              r.id as regionId, r.name as regionName, r.slug as regionSlug,
              COALESCE(rs.quantity, 0) as quantity, COALESCE(rs.is_available, 0) as isAvailable
       FROM product_variants pv
       JOIN products p ON p.id = pv.product_id
       CROSS JOIN regions r
       LEFT JOIN regional_stock rs ON rs.variant_id = pv.id AND rs.region_id = r.id
       WHERE p.is_active = 1 AND pv.is_active = 1 AND COALESCE(rs.quantity, 0) <= p.low_stock_threshold
       ORDER BY COALESCE(rs.quantity, 0) ASC, p.name ASC`
    );

    const recentOrders = await db.all(
      `SELECT id, order_code as orderCode, region_name as regionName, customer_name as customerName,
              total, status, created_at as createdAt
       FROM orders ORDER BY id DESC LIMIT 6`
    );

    res.json({ stats, stockByRegion, lowStockAlerts, recentOrders });
  } catch (error) {
    console.error('Erro em /api/admin/dashboard:', error);
    res.status(500).json({ error: 'Erro ao carregar indicadores.' });
  }
});

/**
 * Upload de imagem para produtos via Vercel Blob (em produção) ou diretório local (em dev).
 */
adminRouter.post('/upload', (req: AuthenticatedRequest, res) => {
  upload.single('image')(req, res, async (err) => {
    if (err) {
      res.status(400).json({ error: err.message || 'Falha no upload da imagem.' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'Nenhum arquivo de imagem enviado.' });
      return;
    }

    const ext = ALLOWED_MIME[req.file.mimetype] || '.png';
    const uniqueName = `prod_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${ext}`;

    try {
      let publicUrl: string;
      const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();

      if (blobToken) {
        const blob = await put(`products/${uniqueName}`, req.file.buffer, {
          access: 'public',
          contentType: req.file.mimetype,
          token: blobToken,
        });
        publicUrl = blob.url;
      } else if (process.env.VERCEL) {
        res.status(503).json({
          error:
            'Upload de imagens na Vercel requer a variável BLOB_READ_WRITE_TOKEN (Vercel Blob). Você também pode selecionar uma imagem existente do catálogo.',
        });
        return;
      } else {
        if (!fs.existsSync(UPLOAD_DIR)) {
          fs.mkdirSync(UPLOAD_DIR, { recursive: true });
        }
        const targetPath = path.resolve(UPLOAD_DIR, uniqueName);
        if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
          res.status(400).json({ error: 'Caminho de arquivo inválido.' });
          return;
        }
        fs.writeFileSync(targetPath, req.file.buffer);
        publicUrl = `/uploads/${uniqueName}`;
      }

      await recordAuditLog(
        req.adminUser?.username || 'admin',
        'UPLOAD_IMAGE',
        'media',
        null,
        `Nova fotografia enviada: ${req.file.originalname}`,
        { url: publicUrl }
      );
      res.status(201).json({ url: publicUrl });
    } catch (uploadError) {
      console.error('Erro ao salvar imagem:', uploadError);
      res.status(500).json({ error: 'Erro ao processar envio da imagem.' });
    }
  });
});

/**
 * Lista completa de produtos (ativos e inativos) com variantes e matriz de estoque regional.
 */
adminRouter.get('/products', async (_req, res) => {
  try {
    const regions = await db.all<{ id: number; slug: string; name: string }>(
      `SELECT id, slug, name FROM regions ORDER BY id ASC`
    );

    const products = await db.all<{
      id: number;
      category_id: number;
      category_name: string;
      name: string;
      slug: string;
      description: string;
      price: number;
      image_url: string;
      is_featured: number;
      is_active: number;
      low_stock_threshold: number;
      created_at: string;
      updated_at: string;
    }>(
      `SELECT p.*, c.name as category_name
       FROM products p
       JOIN categories c ON c.id = p.category_id
       ORDER BY p.id DESC`
    );

    const mapped = await Promise.all(
      products.map(async (p) => {
        const variantsRaw = await db.all<{
          id: number;
          name: string;
          sku: string;
          is_active: number;
        }>(`SELECT * FROM product_variants WHERE product_id = ? ORDER BY id ASC`, [p.id]);

        const variants = await Promise.all(
          variantsRaw.map(async (v) => {
            const stockRows = await db.all<{
              region_id: number;
              quantity: number;
              is_available: number;
            }>(`SELECT region_id, quantity, is_available FROM regional_stock WHERE variant_id = ?`, [v.id]);

            const stockByRegion: Record<number, { quantity: number; isAvailable: boolean }> = {};
            for (const r of regions) {
              const found = stockRows.find((s) => s.region_id === r.id);
              stockByRegion[r.id] = {
                quantity: found?.quantity ?? 0,
                isAvailable: Boolean(found?.is_available ?? 1),
              };
            }
            return {
              id: v.id,
              name: v.name,
              sku: v.sku,
              isActive: Boolean(v.is_active),
              stockByRegion,
            };
          })
        );

        return {
          id: p.id,
          categoryId: p.category_id,
          categoryName: p.category_name,
          name: p.name,
          slug: p.slug,
          description: p.description,
          price: p.price,
          imageUrl: p.image_url,
          isFeatured: Boolean(p.is_featured),
          isActive: Boolean(p.is_active),
          lowStockThreshold: p.low_stock_threshold,
          createdAt: p.created_at,
          updatedAt: p.updated_at,
          variants,
        };
      })
    );

    res.json({ regions, products: mapped });
  } catch (error) {
    console.error('Erro ao listar produtos admin:', error);
    res.status(500).json({ error: 'Erro ao listar produtos.' });
  }
});

interface AdminVariantPayload {
  id?: number;
  name: string;
  sku?: string;
  isActive?: boolean;
  stockByRegion: Record<string, { quantity: number; isAvailable: boolean }>;
}

function validateImageUrl(url: unknown): string {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('/uploads/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' && parsed.hostname.endsWith('.public.blob.vercel-storage.com')) {
      return parsed.toString();
    }
  } catch {
    // URL inválida
  }
  return '';
}

/**
 * Cria novo produto com variantes e estoques regionais.
 */
adminRouter.post('/products', async (req: AuthenticatedRequest, res) => {
  try {
    const {
      name,
      categoryId,
      description,
      price,
      imageUrl,
      isFeatured,
      isActive,
      lowStockThreshold,
      variants,
    } = req.body as {
      name?: unknown;
      categoryId?: unknown;
      description?: unknown;
      price?: unknown;
      imageUrl?: unknown;
      isFeatured?: unknown;
      isActive?: unknown;
      lowStockThreshold?: unknown;
      variants?: AdminVariantPayload[];
    };

    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanDesc = typeof description === 'string' ? description.trim() : '';
    const numPrice = Number(price);
    const numCategoryId = Number(categoryId);
    const safeImageUrl = validateImageUrl(imageUrl);
    const threshold = Math.max(0, Number(lowStockThreshold ?? 5));

    if (cleanName.length < 2) {
      res.status(400).json({ error: 'Informe o nome do produto.' });
      return;
    }
    if (!Number.isFinite(numPrice) || numPrice <= 0) {
      res.status(400).json({ error: 'Informe um preço válido maior que zero.' });
      return;
    }
    if (!Number.isInteger(numCategoryId) || numCategoryId <= 0) {
      res.status(400).json({ error: 'Selecione uma categoria válida.' });
      return;
    }
    if (!safeImageUrl) {
      res.status(400).json({ error: 'Envie ou selecione uma fotografia válida do produto.' });
      return;
    }
    if (!Array.isArray(variants) || variants.length === 0) {
      res.status(400).json({ error: 'Cadastre pelo menos uma variante (ou "Padrão").' });
      return;
    }

    const regions = await db.all<{ id: number }>(`SELECT id FROM regions`);
    const baseSlug = slugify(cleanName) || 'produto';
    const finalSlug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;

    const id = await db.transaction(async (tx) => {
      const prodRes = await tx.run(
        `INSERT INTO products (category_id, name, slug, description, price, image_url, is_featured, is_active, low_stock_threshold)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          numCategoryId,
          cleanName,
          finalSlug,
          cleanDesc,
          numPrice,
          safeImageUrl,
          isFeatured ? 1 : 0,
          isActive === false ? 0 : 1,
          threshold,
        ]
      );
      const productId = prodRes.lastInsertRowid;

      for (const v of variants) {
        const varName = typeof v.name === 'string' && v.name.trim() ? v.name.trim() : 'Padrão';
        const varSku = typeof v.sku === 'string' ? v.sku.trim() : '';
        const varRes = await tx.run(
          `INSERT INTO product_variants (product_id, name, sku, is_active) VALUES (?, ?, ?, ?)`,
          [productId, varName, varSku, v.isActive === false ? 0 : 1]
        );
        const variantId = varRes.lastInsertRowid;

        for (const r of regions) {
          const regEntry = v.stockByRegion?.[String(r.id)];
          const qty = Math.max(0, Number.isFinite(Number(regEntry?.quantity)) ? Math.floor(Number(regEntry.quantity)) : 0);
          const avail = regEntry?.isAvailable === false ? 0 : qty > 0 ? 1 : 0;
          await tx.run(
            `INSERT INTO regional_stock (region_id, product_id, variant_id, quantity, is_available) VALUES (?, ?, ?, ?, ?)`,
            [r.id, productId, variantId, qty, avail]
          );
        }
      }

      await recordAuditLog(
        req.adminUser?.username || 'admin',
        'CREATE',
        'product',
        productId,
        `Produto "${cleanName}" cadastrado (R$ ${numPrice.toFixed(2)}).`,
        { name: cleanName, price: numPrice, variantsCount: variants.length },
        tx
      );
      return productId;
    });

    res.status(201).json({ id });
  } catch (error) {
    console.error('Erro ao criar produto:', error);
    res.status(500).json({ error: 'Não foi possível cadastrar o produto.' });
  }
});

/**
 * Atualiza produto, variantes e estoques regionais individuais.
 */
adminRouter.put('/products/:id', async (req: AuthenticatedRequest, res) => {
  const productId = Number(req.params.id);
  if (!Number.isInteger(productId) || productId <= 0) {
    res.status(400).json({ error: 'ID de produto inválido.' });
    return;
  }

  try {
    const existing = await db.get<{ id: number; name: string; price: number }>(
      `SELECT * FROM products WHERE id = ?`,
      [productId]
    );
    if (!existing) {
      res.status(404).json({ error: 'Produto não encontrado.' });
      return;
    }

    const {
      name,
      categoryId,
      description,
      price,
      imageUrl,
      isFeatured,
      isActive,
      lowStockThreshold,
      variants,
    } = req.body as {
      name?: unknown;
      categoryId?: unknown;
      description?: unknown;
      price?: unknown;
      imageUrl?: unknown;
      isFeatured?: unknown;
      isActive?: unknown;
      lowStockThreshold?: unknown;
      variants?: AdminVariantPayload[];
    };

    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanDesc = typeof description === 'string' ? description.trim() : '';
    const numPrice = Number(price);
    const numCategoryId = Number(categoryId);
    const safeImageUrl = validateImageUrl(imageUrl);
    const threshold = Math.max(0, Number(lowStockThreshold ?? 5));

    if (cleanName.length < 2 || !Number.isFinite(numPrice) || numPrice <= 0 || !safeImageUrl) {
      res.status(400).json({ error: 'Preencha nome, preço válido e imagem do produto.' });
      return;
    }
    if (!Array.isArray(variants) || variants.length === 0) {
      res.status(400).json({ error: 'O produto deve possuir ao menos uma variante.' });
      return;
    }

    const regions = await db.all<{ id: number }>(`SELECT id FROM regions`);

    await db.transaction(async (tx) => {
      await tx.run(
        `UPDATE products
         SET category_id = ?, name = ?, description = ?, price = ?, image_url = ?,
             is_featured = ?, is_active = ?, low_stock_threshold = ?, updated_at = datetime('now')
         WHERE id = ?`,
        [
          numCategoryId,
          cleanName,
          cleanDesc,
          numPrice,
          safeImageUrl,
          isFeatured ? 1 : 0,
          isActive === false ? 0 : 1,
          threshold,
          productId,
        ]
      );

      const currentVarIds = (
        await tx.all<{ id: number }>(`SELECT id FROM product_variants WHERE product_id = ?`, [productId])
      ).map((r) => r.id);

      const submittedIds = new Set<number>();

      for (const v of variants) {
        const varName = typeof v.name === 'string' && v.name.trim() ? v.name.trim() : 'Padrão';
        const varSku = typeof v.sku === 'string' ? v.sku.trim() : '';
        const varActive = v.isActive === false ? 0 : 1;
        let variantId: number;

        if (v.id && currentVarIds.includes(v.id)) {
          variantId = v.id;
          submittedIds.add(variantId);
          await tx.run(
            `UPDATE product_variants SET name = ?, sku = ?, is_active = ? WHERE id = ? AND product_id = ?`,
            [varName, varSku, varActive, variantId, productId]
          );
        } else {
          const ins = await tx.run(
            `INSERT INTO product_variants (product_id, name, sku, is_active) VALUES (?, ?, ?, ?)`,
            [productId, varName, varSku, varActive]
          );
          variantId = ins.lastInsertRowid;
          submittedIds.add(variantId);
        }

        for (const r of regions) {
          const regEntry = v.stockByRegion?.[String(r.id)];
          const qty = Math.max(0, Number.isFinite(Number(regEntry?.quantity)) ? Math.floor(Number(regEntry.quantity)) : 0);
          const avail = regEntry?.isAvailable === false ? 0 : qty > 0 ? 1 : 0;
          await tx.run(
            `INSERT INTO regional_stock (region_id, product_id, variant_id, quantity, is_available)
             VALUES (?, ?, ?, ?, ?)
             ON CONFLICT(region_id, variant_id) DO UPDATE SET
               quantity = excluded.quantity,
               is_available = excluded.is_available`,
            [r.id, productId, variantId, qty, avail]
          );
        }
      }

      for (const oldId of currentVarIds) {
        if (!submittedIds.has(oldId)) {
          await tx.run(`DELETE FROM product_variants WHERE id = ?`, [oldId]);
        }
      }

      await recordAuditLog(
        req.adminUser?.username || 'admin',
        'UPDATE',
        'product',
        productId,
        `Produto "${cleanName}" atualizado (R$ ${numPrice.toFixed(2)}).`,
        { previousName: existing.name, previousPrice: existing.price, newPrice: numPrice },
        tx
      );
    });

    res.json({ ok: true });
  } catch (error) {
    console.error('Erro ao atualizar produto:', error);
    res.status(500).json({ error: 'Erro ao atualizar produto.' });
  }
});

/**
 * Ativa ou desativa produto rapidamente.
 */
adminRouter.patch('/products/:id/toggle', async (req: AuthenticatedRequest, res) => {
  try {
    const productId = Number(req.params.id);
    const existing = await db.get<{ id: number; name: string; is_active: number }>(
      `SELECT id, name, is_active FROM products WHERE id = ?`,
      [productId]
    );

    if (!existing) {
      res.status(404).json({ error: 'Produto não encontrado.' });
      return;
    }

    const nextActive = existing.is_active ? 0 : 1;
    await db.run(`UPDATE products SET is_active = ?, updated_at = datetime('now') WHERE id = ?`, [
      nextActive,
      productId,
    ]);
    await recordAuditLog(
      req.adminUser?.username || 'admin',
      'TOGGLE_STATUS',
      'product',
      productId,
      `Produto "${existing.name}" ${nextActive ? 'ativado' : 'desativado'}.`
    );
    res.json({ isActive: Boolean(nextActive) });
  } catch (error) {
    console.error('Erro ao alternar status do produto:', error);
    res.status(500).json({ error: 'Erro ao atualizar status do produto.' });
  }
});

/**
 * Exclui produto e suas variantes/estoques associados.
 */
adminRouter.delete('/products/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const productId = Number(req.params.id);
    const existing = await db.get<{ id: number; name: string }>(`SELECT id, name FROM products WHERE id = ?`, [
      productId,
    ]);

    if (!existing) {
      res.status(404).json({ error: 'Produto não encontrado.' });
      return;
    }

    await db.run(`DELETE FROM products WHERE id = ?`, [productId]);
    await recordAuditLog(
      req.adminUser?.username || 'admin',
      'DELETE',
      'product',
      productId,
      `Produto "${existing.name}" excluído do catálogo.`
    );
    res.json({ ok: true });
  } catch (error) {
    console.error('Erro ao excluir produto:', error);
    res.status(500).json({ error: 'Erro ao excluir produto.' });
  }
});

/**
 * Gestão de categorias.
 */
adminRouter.get('/categories', async (_req, res) => {
  try {
    const rows = await db.all(
      `SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) as productCount
       FROM categories c ORDER BY c.display_order ASC, c.name ASC`
    );
    res.json({ categories: rows });
  } catch (error) {
    console.error('Erro ao listar categorias:', error);
    res.status(500).json({ error: 'Erro ao listar categorias.' });
  }
});

adminRouter.post('/categories', async (req: AuthenticatedRequest, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
  const displayOrder = Number(req.body?.displayOrder ?? 0) || 0;

  if (name.length < 2) {
    res.status(400).json({ error: 'Informe o nome da categoria.' });
    return;
  }

  const slug = slugify(name) || `cat-${Date.now()}`;
  try {
    const result = await db.run(
      `INSERT INTO categories (name, slug, description, display_order, is_active) VALUES (?, ?, ?, ?, 1)`,
      [name, slug, description, displayOrder]
    );
    const id = result.lastInsertRowid;
    await recordAuditLog(req.adminUser?.username || 'admin', 'CREATE', 'category', id, `Categoria "${name}" criada.`);
    res.status(201).json({ id, slug });
  } catch {
    res.status(409).json({ error: 'Já existe uma categoria com esse nome.' });
  }
});

adminRouter.put('/categories/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const id = Number(req.params.id);
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const isActive = req.body?.isActive === false ? 0 : 1;

    if (name.length < 2) {
      res.status(400).json({ error: 'Nome inválido.' });
      return;
    }

    await db.run(`UPDATE categories SET name = ?, description = ?, is_active = ? WHERE id = ?`, [
      name,
      description,
      isActive,
      id,
    ]);
    await recordAuditLog(
      req.adminUser?.username || 'admin',
      'UPDATE',
      'category',
      id,
      `Categoria "${name}" atualizada.`
    );
    res.json({ ok: true });
  } catch (error) {
    console.error('Erro ao atualizar categoria:', error);
    res.status(500).json({ error: 'Erro ao atualizar categoria.' });
  }
});

adminRouter.delete('/categories/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const id = Number(req.params.id);
    const usage = (await db.get<{ c: number }>(`SELECT COUNT(*) as c FROM products WHERE category_id = ?`, [id])) ?? {
      c: 0,
    };
    if (usage.c > 0) {
      res.status(409).json({ error: 'Não é possível excluir categoria que possui produtos vinculados.' });
      return;
    }
    const cat = await db.get<{ name: string }>(`SELECT name FROM categories WHERE id = ?`, [id]);
    if (!cat) {
      res.status(404).json({ error: 'Categoria não encontrada.' });
      return;
    }
    await db.run(`DELETE FROM categories WHERE id = ?`, [id]);
    await recordAuditLog(
      req.adminUser?.username || 'admin',
      'DELETE',
      'category',
      id,
      `Categoria "${cat.name}" excluída.`
    );
    res.json({ ok: true });
  } catch (error) {
    console.error('Erro ao excluir categoria:', error);
    res.status(500).json({ error: 'Erro ao excluir categoria.' });
  }
});

/**
 * Configurações regionais (Pernambuco - PE).
 */
adminRouter.get('/regions', async (_req, res) => {
  try {
    const rows = await db.all(`SELECT * FROM regions ORDER BY id ASC`);
    res.json({ regions: rows });
  } catch (error) {
    console.error('Erro ao listar regiões:', error);
    res.status(500).json({ error: 'Erro ao carregar regiões.' });
  }
});

adminRouter.put('/regions/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const id = Number(req.params.id);
    const existing = await db.get<{ id: number; name: string }>(`SELECT id, name FROM regions WHERE id = ?`, [id]);
    if (!existing) {
      res.status(404).json({ error: 'Região não encontrada.' });
      return;
    }

    const isActive = req.body?.isActive === false ? 0 : 1;
    const deliveryFee = Math.max(0, Number(req.body?.deliveryFee ?? 0) || 0);
    const deliveryTime = typeof req.body?.deliveryTime === 'string' ? req.body.deliveryTime.trim() : 'Entrega em todo PE';
    const whatsapp = typeof req.body?.whatsapp === 'string' ? req.body.whatsapp.replace(/\D/g, '') : '';
    const pickupInfo = typeof req.body?.pickupInfo === 'string' ? req.body.pickupInfo.trim() : '';
    const notice = typeof req.body?.notice === 'string' ? req.body.notice.trim() : '';

    await db.run(
      `UPDATE regions
       SET is_active = ?, delivery_fee = ?, delivery_time = ?, whatsapp = ?, pickup_info = ?, notice = ?
       WHERE id = ?`,
      [isActive, deliveryFee, deliveryTime, whatsapp, pickupInfo, notice, id]
    );

    await recordAuditLog(
      req.adminUser?.username || 'admin',
      'UPDATE',
      'region',
      id,
      `Configurações da região "${existing.name}" atualizadas (Ativa: ${isActive ? 'Sim' : 'Não'}).`
    );
    res.json({ ok: true });
  } catch (error) {
    console.error('Erro ao atualizar região:', error);
    res.status(500).json({ error: 'Erro ao atualizar região.' });
  }
});

/**
 * Gestão de pedidos recebidos.
 */
adminRouter.get('/orders', async (_req, res) => {
  try {
    const orders = await db.all<Record<string, unknown>>(`SELECT * FROM orders ORDER BY id DESC LIMIT 100`);
    const mapped = await Promise.all(
      orders.map(async (order) => ({
        ...order,
        items: await db.all(`SELECT * FROM order_items WHERE order_id = ?`, [order.id]),
      }))
    );
    res.json({ orders: mapped });
  } catch (error) {
    console.error('Erro ao listar pedidos:', error);
    res.status(500).json({ error: 'Erro ao carregar pedidos.' });
  }
});

const ALLOWED_ORDER_STATUS = new Set(['Recebido', 'Em separação', 'Saiu para entrega', 'Concluído', 'Cancelado']);

adminRouter.patch('/orders/:id/status', async (req: AuthenticatedRequest, res) => {
  try {
    const id = Number(req.params.id);
    const status = typeof req.body?.status === 'string' ? req.body.status.trim() : '';
    if (!ALLOWED_ORDER_STATUS.has(status)) {
      res.status(400).json({ error: 'Status de pedido inválido.' });
      return;
    }

    const order = await db.get<{ id: number; order_code: string }>(`SELECT id, order_code FROM orders WHERE id = ?`, [
      id,
    ]);
    if (!order) {
      res.status(404).json({ error: 'Pedido não encontrado.' });
      return;
    }

    await db.run(`UPDATE orders SET status = ? WHERE id = ?`, [status, id]);
    await recordAuditLog(
      req.adminUser?.username || 'admin',
      'ORDER_STATUS',
      'order',
      id,
      `Pedido ${order.order_code} alterado para "${status}".`
    );
    res.json({ ok: true });
  } catch (error) {
    console.error('Erro ao atualizar status do pedido:', error);
    res.status(500).json({ error: 'Erro ao atualizar pedido.' });
  }
});

/**
 * Histórico administrativo de alterações.
 */
adminRouter.get('/audit-logs', async (_req, res) => {
  try {
    const logs = await db.all(`SELECT * FROM admin_audit_logs ORDER BY id DESC LIMIT 150`);
    res.json({ logs });
  } catch (error) {
    console.error('Erro ao carregar logs:', error);
    res.status(500).json({ error: 'Erro ao carregar histórico.' });
  }
});

/**
 * Configurações gerais da loja (WhatsApp de atendimento, Instagram, aviso legal).
 */
adminRouter.get('/settings', async (_req, res) => {
  try {
    const rows = await db.all<{ key: string; value: string }>(`SELECT key, value FROM store_settings`);
    res.json({ settings: Object.fromEntries(rows.map((r) => [r.key, r.value])) });
  } catch (error) {
    console.error('Erro ao carregar configurações:', error);
    res.status(500).json({ error: 'Erro ao carregar configurações.' });
  }
});

adminRouter.put('/settings', async (req: AuthenticatedRequest, res) => {
  try {
    const allowedKeys = ['instagram_handle', 'support_whatsapp', 'legal_notice'];
    await db.transaction(async (tx) => {
      for (const key of allowedKeys) {
        if (typeof req.body?.[key] === 'string') {
          await tx.run(
            `INSERT INTO store_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
             ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
            [key, req.body[key].trim()]
          );
        }
      }
      await recordAuditLog(
        req.adminUser?.username || 'admin',
        'UPDATE',
        'settings',
        null,
        'Configurações de atendimento atualizadas.',
        {},
        tx
      );
    });
    res.json({ ok: true });
  } catch (error) {
    console.error('Erro ao atualizar configurações:', error);
    res.status(500).json({ error: 'Erro ao atualizar configurações.' });
  }
});
