import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'rwvaper.db');

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

/**
 * Inicializa as tabelas do banco SQLite e popula os dados iniciais
 * caso o banco esteja vazio na primeira execução.
 */
export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS store_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS regions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      state TEXT NOT NULL DEFAULT 'PE',
      is_active INTEGER NOT NULL DEFAULT 1,
      delivery_fee REAL NOT NULL DEFAULT 0,
      delivery_time TEXT NOT NULL DEFAULT '40-60 min',
      whatsapp TEXT NOT NULL DEFAULT '5581999999999',
      pickup_info TEXT NOT NULL DEFAULT 'Entrega rápida via motoboy na região',
      notice TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      display_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      price REAL NOT NULL,
      image_url TEXT NOT NULL,
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      low_stock_threshold INTEGER NOT NULL DEFAULT 5,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS product_variants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      sku TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS regional_stock (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      region_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      variant_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 0,
      is_available INTEGER NOT NULL DEFAULT 1,
      UNIQUE(region_id, variant_id),
      FOREIGN KEY (region_id) REFERENCES regions(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (variant_id) REFERENCES product_variants(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      cep TEXT NOT NULL,
      street TEXT NOT NULL,
      number TEXT NOT NULL,
      complement TEXT NOT NULL DEFAULT '',
      neighborhood TEXT NOT NULL,
      city TEXT NOT NULL,
      reference TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_code TEXT NOT NULL UNIQUE,
      customer_id INTEGER NOT NULL,
      region_id INTEGER NOT NULL,
      region_name TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      cep TEXT NOT NULL,
      street TEXT NOT NULL,
      number TEXT NOT NULL,
      complement TEXT NOT NULL DEFAULT '',
      neighborhood TEXT NOT NULL,
      city TEXT NOT NULL,
      reference TEXT NOT NULL DEFAULT '',
      subtotal REAL NOT NULL,
      delivery_fee REAL NOT NULL,
      total REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'Recebido',
      notes TEXT NOT NULL DEFAULT '',
      age_confirmed INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (customer_id) REFERENCES customers(id),
      FOREIGN KEY (region_id) REFERENCES regions(id)
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      variant_id INTEGER NOT NULL,
      product_name TEXT NOT NULL,
      variant_name TEXT NOT NULL,
      unit_price REAL NOT NULL,
      quantity INTEGER NOT NULL,
      line_total REAL NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS customer_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL DEFAULT '',
      cep TEXT NOT NULL DEFAULT '',
      street TEXT NOT NULL DEFAULT '',
      number TEXT NOT NULL DEFAULT '',
      complement TEXT NOT NULL DEFAULT '',
      neighborhood TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      reference TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admin_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_username TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id INTEGER,
      summary TEXT NOT NULL,
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const orderColumns = db.prepare(`PRAGMA table_info(orders)`).all() as Array<{ name: string }>;
  if (!orderColumns.some((col) => col.name === 'customer_account_id')) {
    db.exec(`ALTER TABLE orders ADD COLUMN customer_account_id INTEGER`);
  }

  seedInitialData();
}

/**
 * Registra uma ação no histórico administrativo.
 */
export function recordAuditLog(
  adminUsername: string,
  action: string,
  entityType: string,
  entityId: number | null,
  summary: string,
  details: Record<string, unknown> = {}
): void {
  db.prepare(
    `INSERT INTO admin_audit_logs (admin_username, action, entity_type, entity_id, summary, details_json)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(adminUsername, action, entityType, entityId, summary, JSON.stringify(details));
}

function seedInitialData(): void {
  const settingsCount = db.prepare(`SELECT COUNT(*) as c FROM store_settings`).get() as { c: number };
  if (settingsCount.c === 0) {
    const insertSetting = db.prepare(`INSERT INTO store_settings (key, value) VALUES (?, ?)`);
    insertSetting.run('brand_name', 'RW VAPER');
    insertSetting.run('logo_url', '/assets/aistudio/Logo_RW_Vaper_em_Vermelho_Met_lico_b43d7a54.png');
    insertSetting.run('instagram_handle', '@RW.VAPERS');
    insertSetting.run('support_whatsapp', '5581996865231');
    insertSetting.run(
      'legal_notice',
      'Comercialização exclusiva para maiores de 18 anos, respeitando a disponibilidade regional e as exigências legais aplicáveis.'
    );
  } else {
    db.prepare(
      `UPDATE store_settings SET value = 'RW VAPER' WHERE key = 'brand_name'`
    ).run();
    db.prepare(
      `UPDATE store_settings SET value = '5581996865231' WHERE key = 'support_whatsapp' AND value IN ('5581999999999', '')`
    ).run();
    db.prepare(
      `UPDATE store_settings SET value = '/assets/aistudio/Logo_RW_Vaper_em_Vermelho_Met_lico_b43d7a54.png' WHERE key = 'logo_url'`
    ).run();
  }

  const regionCount = db.prepare(`SELECT COUNT(*) as c FROM regions`).get() as { c: number };
  if (regionCount.c === 0) {
    const insertRegion = db.prepare(
      `INSERT INTO regions (slug, name, state, is_active, delivery_fee, delivery_time, whatsapp, pickup_info, notice)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insertRegion.run(
      'pernambuco',
      'Pernambuco - PE',
      'PE',
      1,
      0,
      'Entrega em todo PE',
      '5581996865231',
      'Atendimento e envio para Pernambuco - PE',
      'Atendimento diário em Pernambuco - PE após confirmação.'
    );
  } else {
    const migrateTx = db.transaction(() => {
      const existingPe = db.prepare(`SELECT id FROM regions WHERE slug = 'pernambuco'`).get() as
        | { id: number }
        | undefined;
      const existingRecife = db.prepare(`SELECT id FROM regions WHERE slug = 'recife'`).get() as
        | { id: number }
        | undefined;
      const existingGravata = db.prepare(`SELECT id FROM regions WHERE slug = 'gravata'`).get() as
        | { id: number }
        | undefined;

      if (!existingPe && existingRecife) {
        if (existingGravata) {
          const gravataStocks = db
            .prepare(`SELECT variant_id, quantity FROM regional_stock WHERE region_id = ?`)
            .all(existingGravata.id) as Array<{ variant_id: number; quantity: number }>;
          const updateRecifeStock = db.prepare(
            `UPDATE regional_stock
             SET quantity = MAX(quantity, ?),
                 is_available = CASE WHEN MAX(quantity, ?) > 0 THEN 1 ELSE is_available END
             WHERE region_id = ? AND variant_id = ?`
          );
          for (const gs of gravataStocks) {
            updateRecifeStock.run(gs.quantity, gs.quantity, existingRecife.id, gs.variant_id);
          }
          db.prepare(`DELETE FROM regional_stock WHERE region_id = ?`).run(existingGravata.id);
          db.prepare(`UPDATE orders SET region_id = ?, region_name = 'Pernambuco - PE' WHERE region_id = ?`).run(
            existingRecife.id,
            existingGravata.id
          );
          db.prepare(`DELETE FROM regions WHERE id = ?`).run(existingGravata.id);
        }

        db.prepare(
          `UPDATE regions
           SET slug = 'pernambuco',
               name = 'Pernambuco - PE',
               state = 'PE',
               delivery_fee = 0,
               delivery_time = 'Entrega em todo PE',
               pickup_info = 'Atendimento e envio para Pernambuco - PE',
               notice = 'Atendimento diário em Pernambuco - PE após confirmação.'
           WHERE id = ?`
        ).run(existingRecife.id);
      } else if (existingGravata) {
        db.prepare(`DELETE FROM regional_stock WHERE region_id = ?`).run(existingGravata.id);
        db.prepare(`DELETE FROM regions WHERE id = ?`).run(existingGravata.id);
      }

      db.prepare(
        `UPDATE regions
         SET name = 'Pernambuco - PE',
             pickup_info = 'Atendimento e envio para Pernambuco - PE',
             notice = 'Atendimento diário em Pernambuco - PE após confirmação.',
             delivery_fee = 0
         WHERE slug = 'pernambuco'`
      ).run();
      db.prepare(
        `UPDATE regions SET whatsapp = '5581996865231' WHERE whatsapp IN ('5581999999999', '5581988888888', '')`
      ).run();
    });
    migrateTx();
  }

  const catCount = db.prepare(`SELECT COUNT(*) as c FROM categories`).get() as { c: number };
  if (catCount.c === 0) {
    const insertCat = db.prepare(
      `INSERT INTO categories (name, slug, description, display_order, is_active) VALUES (?, ?, ?, ?, 1)`
    );
    insertCat.run('Ignite Series', 'ignite-series', 'Linha completa Ignite de alta performance e design ultra slim.', 1);
    insertCat.run('Elf Bar', 'elf-bar', 'Dispositivos Elf Bar com controle de bateria e sabores clássicos.', 2);
    insertCat.run('Waka Edition', 'waka-edition', 'Modelos Waka com fluxo de ar ajustável e longa duração.', 3);
    insertCat.run('Edições Especiais', 'edicoes-especiais', 'Black Sheep, Extreme Bar, Maskking e linhas exclusivas.', 4);
  }

  const prodCount = db.prepare(`SELECT COUNT(*) as c FROM products`).get() as { c: number };
  if (prodCount.c === 0) {
    const cats = db.prepare(`SELECT id, slug FROM categories`).all() as Array<{ id: number; slug: string }>;
    const catBySlug = Object.fromEntries(cats.map((c) => [c.slug, c.id]));

    const regions = db.prepare(`SELECT id, slug FROM regions`).all() as Array<{ id: number; slug: string }>;
    const peRegionId = regions.find((r) => r.slug === 'pernambuco')?.id ?? regions[0]?.id ?? 1;

    interface SeedProduct {
      categorySlug: string;
      name: string;
      slug: string;
      description: string;
      price: number;
      imageUrl: string;
      isFeatured: number;
      lowThreshold: number;
      variants: Array<{ name: string; sku: string; recifeQty: number; gravataQty: number }>;
    }

    const catalog: SeedProduct[] = [
      {
        categorySlug: 'ignite-series',
        name: 'Ignite V400 Ice',
        slug: 'ignite-v400-ice',
        description: 'Acabamento premium black & gold com display lateral inteligente, modo Eco/Boost e refrigeração intensa.',
        price: 159.9,
        imageUrl: '/assets/aistudio/IGNITE_V400_ICE_3c3eed80.png',
        isFeatured: 1,
        lowThreshold: 4,
        variants: [
          { name: 'Lemon Lime', sku: 'IG-V400I-LL', recifeQty: 14, gravataQty: 8 },
          { name: 'Watermelon Ice', sku: 'IG-V400I-WI', recifeQty: 9, gravataQty: 3 },
          { name: 'Grape Ice', sku: 'IG-V400I-GI', recifeQty: 6, gravataQty: 0 },
        ],
      },
      {
        categorySlug: 'ignite-series',
        name: 'Ignite V400 Mix',
        slug: 'ignite-v400-mix',
        description: 'Dupla combinação de sabores selecionados com tela de monitoramento e corpo metálico bicolor.',
        price: 164.9,
        imageUrl: '/assets/aistudio/IGNITE_V400_MIX_8940eac5.png',
        isFeatured: 1,
        lowThreshold: 4,
        variants: [
          { name: 'Mango Peach & Mint', sku: 'IG-V400M-MPM', recifeQty: 11, gravataQty: 5 },
          { name: 'Grape & Strawberry', sku: 'IG-V400M-GS', recifeQty: 3, gravataQty: 6 },
          { name: 'Melon & Menthol', sku: 'IG-V400M-MM', recifeQty: 7, gravataQty: 2 },
        ],
      },
      {
        categorySlug: 'ignite-series',
        name: 'Ignite V300 Ultra Slim',
        slug: 'ignite-v300-ultra-slim',
        description: 'Chassis escovado ultra fino com indicadores LED laterais e entrega suave de vapor.',
        price: 144.9,
        imageUrl: '/assets/aistudio/IGNITE_V300_ULTRA_SLIM_0d992fea.png',
        isFeatured: 1,
        lowThreshold: 5,
        variants: [
          { name: 'Raspberry', sku: 'IG-V300-RAS', recifeQty: 12, gravataQty: 7 },
          { name: 'Blueberry Ice', sku: 'IG-V300-BLI', recifeQty: 8, gravataQty: 4 },
        ],
      },
      {
        categorySlug: 'ignite-series',
        name: 'Ignite V250',
        slug: 'ignite-v250',
        description: 'Design discreto em preto fosco com modo Boost integrado e leitura digital de bateria e líquido.',
        price: 134.9,
        imageUrl: '/assets/aistudio/IGNITE_V250_7016d25a.png',
        isFeatured: 0,
        lowThreshold: 5,
        variants: [
          { name: 'Minty Melon', sku: 'IG-V250-MM', recifeQty: 10, gravataQty: 5 },
          { name: 'Strawberry Banana', sku: 'IG-V250-SB', recifeQty: 4, gravataQty: 6 },
        ],
      },
      {
        categorySlug: 'ignite-series',
        name: 'Ignite V80 Ultra Slim',
        slug: 'ignite-v80-ultra-slim',
        description: 'Compacto com Smart Screen frontal, bateria recarregável USB-C e até 8.000 puffs.',
        price: 114.9,
        imageUrl: '/assets/aistudio/IGNITE_V80_ULTRA_SLIM_715c1eee.png',
        isFeatured: 0,
        lowThreshold: 5,
        variants: [
          { name: 'Watermelon Ice', sku: 'IG-V80-WI', recifeQty: 15, gravataQty: 9 },
          { name: 'Icy Mint', sku: 'IG-V80-IM', recifeQty: 7, gravataQty: 2 },
        ],
      },
      {
        categorySlug: 'ignite-series',
        name: 'Ignite V55',
        slug: 'ignite-v55',
        description: 'Corpo ergonômico de bolso com acabamento minimalista e vapor consistente do início ao fim.',
        price: 99.9,
        imageUrl: '/assets/aistudio/IGNITE_V55_3dbd0195.png',
        isFeatured: 0,
        lowThreshold: 5,
        variants: [
          { name: 'Green Apple', sku: 'IG-V55-GA', recifeQty: 9, gravataQty: 4 },
          { name: 'Menthol', sku: 'IG-V55-MEN', recifeQty: 12, gravataQty: 8 },
        ],
      },
      {
        categorySlug: 'ignite-series',
        name: 'Ignite V-Nano 1K',
        slug: 'ignite-v-nano-1k',
        description: 'Display digital frontal em acabamento gloss black com modo Boost e leitura instantânea.',
        price: 124.9,
        imageUrl: '/assets/aistudio/IGNITE_VNANO_1K_4faaa5cf.png',
        isFeatured: 0,
        lowThreshold: 4,
        variants: [
          { name: 'Peach Ice', sku: 'IG-VN1K-PI', recifeQty: 8, gravataQty: 3 },
          { name: 'Grape Mint', sku: 'IG-VN1K-GM', recifeQty: 6, gravataQty: 5 },
        ],
      },
      {
        categorySlug: 'elf-bar',
        name: 'Elf Bar 45K',
        slug: 'elf-bar-45k',
        description: 'Corpo translúcido de nova geração com modo Turbo e visor digital de nível de carga e essência.',
        price: 169.9,
        imageUrl: '/assets/aistudio/ELF_BAR_45K_b726b7ea.png',
        isFeatured: 1,
        lowThreshold: 4,
        variants: [
          { name: 'Kiwi Passion Fruit', sku: 'EB-45K-KP', recifeQty: 10, gravataQty: 4 },
          { name: 'Sour Apple', sku: 'EB-45K-SA', recifeQty: 7, gravataQty: 6 },
          { name: 'Peach Mango', sku: 'EB-45K-PM', recifeQty: 2, gravataQty: 5 },
        ],
      },
      {
        categorySlug: 'elf-bar',
        name: 'Elf Bar 30K',
        slug: 'elf-bar-30k',
        description: 'Acabamento metalizado texturizado com display duplo para bateria e líquido em tempo real.',
        price: 149.9,
        imageUrl: '/assets/aistudio/ELF_BAR_30K_4278a450.png',
        isFeatured: 1,
        lowThreshold: 5,
        variants: [
          { name: 'Watermelon Ice', sku: 'EB-30K-WI', recifeQty: 13, gravataQty: 7 },
          { name: 'Blueberry Ice', sku: 'EB-30K-BI', recifeQty: 8, gravataQty: 4 },
          { name: 'Strawberry Peach', sku: 'EB-30K-SP', recifeQty: 5, gravataQty: 2 },
        ],
      },
      {
        categorySlug: 'elf-bar',
        name: 'Elf Bar BC15K',
        slug: 'elf-bar-bc15k',
        description: 'Clássico formato degradê com coil dupla e sabores frutados intensos até 15.000 puffs.',
        price: 119.9,
        imageUrl: '/assets/aistudio/ELF_BAR_15K_7976bbe6.png',
        isFeatured: 0,
        lowThreshold: 5,
        variants: [
          { name: 'Banana Ice', sku: 'EB-15K-BI', recifeQty: 16, gravataQty: 9 },
          { name: 'Sour Apple Ice', sku: 'EB-15K-SAI', recifeQty: 11, gravataQty: 5 },
          { name: 'Cherry Strawberry', sku: 'EB-15K-CS', recifeQty: 7, gravataQty: 4 },
        ],
      },
      {
        categorySlug: 'waka-edition',
        name: 'Waka 70K',
        slug: 'waka-70k',
        description: 'Estrutura chevron metálica de altíssima autonomia com indicador inferior luminoso e USB-C.',
        price: 179.9,
        imageUrl: '/assets/aistudio/WAKA_70K_99204c95.png',
        isFeatured: 1,
        lowThreshold: 4,
        variants: [
          { name: 'Triple Berry', sku: 'WK-70K-TB', recifeQty: 8, gravataQty: 4 },
          { name: 'Fresh Mint', sku: 'WK-70K-FM', recifeQty: 6, gravataQty: 3 },
        ],
      },
      {
        categorySlug: 'waka-edition',
        name: 'Waka 50K',
        slug: 'waka-50k',
        description: 'Design anatômico bicolor com reservatório visível e chave seletora de potência Boost.',
        price: 164.9,
        imageUrl: '/assets/aistudio/WAKA_50K_e722cfc6.png',
        isFeatured: 0,
        lowThreshold: 4,
        variants: [
          { name: 'Green Mint', sku: 'WK-50K-GM', recifeQty: 9, gravataQty: 5 },
          { name: 'Blue Razz', sku: 'WK-50K-BR', recifeQty: 4, gravataQty: 4 },
          { name: 'Orange Mango', sku: 'WK-50K-OM', recifeQty: 6, gravataQty: 2 },
        ],
      },
      {
        categorySlug: 'waka-edition',
        name: 'Waka Burrst 46K',
        slug: 'waka-46k',
        description: 'Tela colorida de alta definição com medidores independentes de potência, carga e líquido.',
        price: 159.9,
        imageUrl: '/assets/aistudio/WAKA_46K_f8691746.png',
        isFeatured: 0,
        lowThreshold: 4,
        variants: [
          { name: 'Strawberry Kiwi', sku: 'WK-46K-SK', recifeQty: 10, gravataQty: 6 },
          { name: 'Watermelon Chill', sku: 'WK-46K-WC', recifeQty: 5, gravataQty: 3 },
        ],
      },
      {
        categorySlug: 'waka-edition',
        name: 'Waka 25K',
        slug: 'waka-25k',
        description: 'Edição Ultra Thin com 3 modos de potência (Eco, Smooth e Boost) e dual mesh coil.',
        price: 139.9,
        imageUrl: '/assets/aistudio/WAKA_25K_b918a25c.png',
        isFeatured: 0,
        lowThreshold: 5,
        variants: [
          { name: 'Icy Mint', sku: 'WK-25K-IM', recifeQty: 12, gravataQty: 7 },
          { name: 'Meenthol', sku: 'WK-25K-MEN', recifeQty: 9, gravataQty: 6 },
        ],
      },
      {
        categorySlug: 'edicoes-especiais',
        name: 'Maskking 100K',
        slug: 'maskking-100k',
        description: 'Tela AMOLED eclipse de alto contraste com modo Boost e capacidade máxima estendida.',
        price: 189.9,
        imageUrl: '/assets/aistudio/MASKKING_100K_adec0a41.png',
        isFeatured: 1,
        lowThreshold: 3,
        variants: [
          { name: 'Emerald Mint', sku: 'MK-100K-EM', recifeQty: 6, gravataQty: 3 },
          { name: 'Ocean Blueberry', sku: 'MK-100K-OB', recifeQty: 5, gravataQty: 2 },
        ],
      },
      {
        categorySlug: 'edicoes-especiais',
        name: 'Black Sheep 30K',
        slug: 'black-sheep-30k',
        description: 'Edição Dual Tank com combinação dupla de sabores em um único chassi preto emborrachado.',
        price: 149.9,
        imageUrl: '/assets/aistudio/BLACK_SHEEP_30K_b396da06.png',
        isFeatured: 0,
        lowThreshold: 5,
        variants: [
          { name: 'Strawberry & Mango', sku: 'BS-30K-SM', recifeQty: 11, gravataQty: 5 },
          { name: 'Grape & Mint', sku: 'BS-30K-GM', recifeQty: 8, gravataQty: 4 },
        ],
      },
      {
        categorySlug: 'edicoes-especiais',
        name: 'Extreme Bar Turbo 30K',
        slug: 'extreme-bar-turbo-30k',
        description: 'Painel lateral constelação em LED com fluxo turbo e cores vibrantes de alto contraste.',
        price: 142.9,
        imageUrl: '/assets/aistudio/EXTREME_BAR_TURBO_30K_58835992.png',
        isFeatured: 0,
        lowThreshold: 5,
        variants: [
          { name: 'Mexico Mango', sku: 'EB-T30K-MM', recifeQty: 9, gravataQty: 4 },
          { name: 'Juicy Peach Ice', sku: 'EB-T30K-JPI', recifeQty: 7, gravataQty: 5 },
          { name: 'Blue Razz Ice', sku: 'EB-T30K-BRI', recifeQty: 10, gravataQty: 3 },
        ],
      },
      {
        categorySlug: 'edicoes-especiais',
        name: 'Sex Addict 28K',
        slug: 'sex-addict-28k',
        description: 'Acabamento black piano com visor inferior Eco/Boost e entrega aromática marcante.',
        price: 139.9,
        imageUrl: '/assets/aistudio/SEX_ADDICIT_28K_b2fe0e7d.png',
        isFeatured: 0,
        lowThreshold: 4,
        variants: [
          { name: 'Cherry Mint', sku: 'SA-28K-CM', recifeQty: 7, gravataQty: 4 },
          { name: 'Watermelon Bubblegum', sku: 'SA-28K-WB', recifeQty: 3, gravataQty: 2 },
        ],
      },
    ];

    const insertProduct = db.prepare(
      `INSERT INTO products (category_id, name, slug, description, price, image_url, is_featured, is_active, low_stock_threshold)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`
    );
    const insertVariant = db.prepare(
      `INSERT INTO product_variants (product_id, name, sku, is_active) VALUES (?, ?, ?, 1)`
    );
    const insertStock = db.prepare(
      `INSERT INTO regional_stock (region_id, product_id, variant_id, quantity, is_available) VALUES (?, ?, ?, ?, ?)`
    );

    const tx = db.transaction(() => {
      for (const item of catalog) {
        const catId = catBySlug[item.categorySlug];
        const prodResult = insertProduct.run(
          catId,
          item.name,
          item.slug,
          item.description,
          item.price,
          item.imageUrl,
          item.isFeatured,
          item.lowThreshold
        );
        const productId = Number(prodResult.lastInsertRowid);

        for (const variant of item.variants) {
          const varResult = insertVariant.run(productId, variant.name, variant.sku);
          const variantId = Number(varResult.lastInsertRowid);

          const totalQty = Math.max(variant.recifeQty, variant.gravataQty);
          insertStock.run(peRegionId, productId, variantId, totalQty, totalQty > 0 ? 1 : 0);
        }
      }

      recordAuditLog(
        'Sistema',
        'SYSTEM_INIT',
        'catalog',
        null,
        'Catálogo inicial RW VAPER populado com 18 produtos para Pernambuco - PE.',
        { totalProducts: catalog.length, regions: ['pernambuco'] }
      );
    });

    tx();
  }
}
