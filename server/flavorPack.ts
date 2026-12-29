import type { DbAdapter } from './db.ts';

interface FlavorEntry {
  name: string;
  skuSuffix: string;
}

const HOLIDAY_FLAVOR_MAP: Record<string, FlavorEntry[]> = {
  'ignite-v400-ice': [
    { name: 'Lemon Lime', skuSuffix: 'LL' },
    { name: 'Watermelon Ice', skuSuffix: 'WI' },
    { name: 'Grape Ice', skuSuffix: 'GI' },
    { name: 'Blueberry Ice', skuSuffix: 'BI' },
    { name: 'Strawberry Kiwi', skuSuffix: 'SK' },
    { name: 'Green Apple', skuSuffix: 'GA' },
    { name: 'Icy Mint', skuSuffix: 'IM' },
    { name: 'Banana Ice', skuSuffix: 'BNI' },
    { name: 'Mango Ice', skuSuffix: 'MI' },
    { name: 'Peach Ice', skuSuffix: 'PI' },
    { name: 'Passion Fruit Sour Kiwi', skuSuffix: 'PFSK' },
    { name: 'Pineapple Ice', skuSuffix: 'PNI' },
    { name: 'Cherry Ice', skuSuffix: 'CI' },
  ],
  'ignite-v400-mix': [
    { name: 'Mango Peach & Mint', skuSuffix: 'MPM' },
    { name: 'Grape & Strawberry', skuSuffix: 'GS' },
    { name: 'Melon & Menthol', skuSuffix: 'MM' },
    { name: 'Blueberry & Raspberry', skuSuffix: 'BR' },
    { name: 'Watermelon & Peach', skuSuffix: 'WP' },
    { name: 'Kiwi & Passion Fruit', skuSuffix: 'KPF' },
    { name: 'Strawberry & Watermelon', skuSuffix: 'SW' },
    { name: 'Green Apple & Mint', skuSuffix: 'GAM' },
    { name: 'Cherry & Cola', skuSuffix: 'CC' },
    { name: 'Pineapple & Coconut', skuSuffix: 'PC' },
    { name: 'Peach & Mango', skuSuffix: 'PM' },
    { name: 'Banana & Strawberry', skuSuffix: 'BS' },
  ],
  'ignite-v300-ultra-slim': [
    { name: 'Raspberry', skuSuffix: 'RAS' },
    { name: 'Blueberry Ice', skuSuffix: 'BLI' },
    { name: 'Watermelon Ice', skuSuffix: 'WI' },
    { name: 'Grape Ice', skuSuffix: 'GI' },
    { name: 'Icy Mint', skuSuffix: 'IM' },
    { name: 'Strawberry Banana', skuSuffix: 'SB' },
    { name: 'Green Apple', skuSuffix: 'GA' },
    { name: 'Peach Mango', skuSuffix: 'PM' },
    { name: 'Tropical Fruit', skuSuffix: 'TF' },
    { name: 'Menthol', skuSuffix: 'MEN' },
    { name: 'Pineapple Ice', skuSuffix: 'PI' },
    { name: 'Cherry Ice', skuSuffix: 'CI' },
  ],
  'ignite-v250': [
    { name: 'Minty Melon', skuSuffix: 'MM' },
    { name: 'Strawberry Banana', skuSuffix: 'SB' },
    { name: 'Watermelon Ice', skuSuffix: 'WI' },
    { name: 'Grape Ice', skuSuffix: 'GI' },
    { name: 'Blueberry Mint', skuSuffix: 'BM' },
    { name: 'Icy Mint', skuSuffix: 'IM' },
    { name: 'Peach Ice', skuSuffix: 'PI' },
    { name: 'Green Apple', skuSuffix: 'GA' },
    { name: 'Banana Ice', skuSuffix: 'BI' },
    { name: 'Mango Passion Fruit', skuSuffix: 'MPF' },
    { name: 'Passion Fruit Sour Kiwi', skuSuffix: 'PFSK' },
    { name: 'Aloe Grape', skuSuffix: 'AG' },
  ],
  'ignite-v80-ultra-slim': [
    { name: 'Watermelon Ice', skuSuffix: 'WI' },
    { name: 'Icy Mint', skuSuffix: 'IM' },
    { name: 'Grape Ice', skuSuffix: 'GI' },
    { name: 'Blueberry Ice', skuSuffix: 'BI' },
    { name: 'Strawberry Ice', skuSuffix: 'SI' },
    { name: 'Green Apple', skuSuffix: 'GA' },
    { name: 'Banana Ice', skuSuffix: 'BNI' },
    { name: 'Peach Ice', skuSuffix: 'PI' },
    { name: 'Mango Ice', skuSuffix: 'MI' },
    { name: 'Passion Fruit Kiwi', skuSuffix: 'PFK' },
    { name: 'Pineapple Mango', skuSuffix: 'PM' },
    { name: 'Lemon Lime', skuSuffix: 'LL' },
    { name: 'Menthol', skuSuffix: 'MEN' },
  ],
  'ignite-v55': [
    { name: 'Green Apple', skuSuffix: 'GA' },
    { name: 'Menthol', skuSuffix: 'MEN' },
    { name: 'Watermelon Ice', skuSuffix: 'WI' },
    { name: 'Grape Ice', skuSuffix: 'GI' },
    { name: 'Strawberry Kiwi', skuSuffix: 'SK' },
    { name: 'Blueberry Ice', skuSuffix: 'BI' },
    { name: 'Icy Mint', skuSuffix: 'IM' },
    { name: 'Banana Ice', skuSuffix: 'BNI' },
    { name: 'Peach Ice', skuSuffix: 'PI' },
    { name: 'Mango Ice', skuSuffix: 'MI' },
    { name: 'Lemon Mint', skuSuffix: 'LM' },
    { name: 'Sweet Cherry', skuSuffix: 'SC' },
  ],
  'ignite-v-nano-1k': [
    { name: 'Peach Ice', skuSuffix: 'PI' },
    { name: 'Grape Mint', skuSuffix: 'GM' },
    { name: 'Watermelon Ice', skuSuffix: 'WI' },
    { name: 'Blueberry Ice', skuSuffix: 'BI' },
    { name: 'Strawberry Kiwi', skuSuffix: 'SK' },
    { name: 'Icy Mint', skuSuffix: 'IM' },
    { name: 'Green Apple', skuSuffix: 'GA' },
    { name: 'Banana Ice', skuSuffix: 'BNI' },
    { name: 'Mango Ice', skuSuffix: 'MI' },
    { name: 'Passion Fruit', skuSuffix: 'PF' },
    { name: 'Menthol', skuSuffix: 'MEN' },
    { name: 'Pineapple Ice', skuSuffix: 'PNI' },
  ],
  'elf-bar-45k': [
    { name: 'Kiwi Passion Fruit', skuSuffix: 'KP' },
    { name: 'Sour Apple', skuSuffix: 'SA' },
    { name: 'Peach Mango', skuSuffix: 'PM' },
    { name: 'Watermelon Ice', skuSuffix: 'WI' },
    { name: 'Blue Razz Ice', skuSuffix: 'BRI' },
    { name: 'Grape Ice', skuSuffix: 'GI' },
    { name: 'Strawberry Ice', skuSuffix: 'SI' },
    { name: 'Miami Mint', skuSuffix: 'MM' },
    { name: 'Cherry Lemon', skuSuffix: 'CL' },
    { name: 'Mango Twist', skuSuffix: 'MT' },
    { name: 'Blackberry Cranberry', skuSuffix: 'BC' },
    { name: 'Green Apple Ice', skuSuffix: 'GAI' },
    { name: 'Pineapple Strawnana', skuSuffix: 'PS' },
  ],
  'elf-bar-30k': [
    { name: 'Watermelon Ice', skuSuffix: 'WI' },
    { name: 'Blueberry Ice', skuSuffix: 'BI' },
    { name: 'Strawberry Peach', skuSuffix: 'SP' },
    { name: 'Grape Ice', skuSuffix: 'GI' },
    { name: 'Blue Razz Ice', skuSuffix: 'BRI' },
    { name: 'Miami Mint', skuSuffix: 'MM' },
    { name: 'Green Apple', skuSuffix: 'GA' },
    { name: 'Mango Peach', skuSuffix: 'MP' },
    { name: 'Passion Fruit Kiwi', skuSuffix: 'PFK' },
    { name: 'Banana Ice', skuSuffix: 'BNI' },
    { name: 'Cherry Cola', skuSuffix: 'CC' },
    { name: 'Pineapple Mango', skuSuffix: 'PM' },
    { name: 'Strawberry Watermelon', skuSuffix: 'SW' },
  ],
  'elf-bar-bc15k': [
    { name: 'Banana Ice', skuSuffix: 'BI' },
    { name: 'Sour Apple Ice', skuSuffix: 'SAI' },
    { name: 'Cherry Strawberry', skuSuffix: 'CS' },
    { name: 'Watermelon Ice', skuSuffix: 'WI' },
    { name: 'Blueberry Ice', skuSuffix: 'BLI' },
    { name: 'Grape Ice', skuSuffix: 'GI' },
    { name: 'Miami Mint', skuSuffix: 'MM' },
    { name: 'Peach Mango Watermelon', skuSuffix: 'PMW' },
    { name: 'Kiwi Passion Fruit Guava', skuSuffix: 'KPFG' },
    { name: 'Strawberry Mango', skuSuffix: 'SM' },
    { name: 'Lemon Lime', skuSuffix: 'LL' },
    { name: 'Triple Berry Ice', skuSuffix: 'TBI' },
    { name: 'Black Mint', skuSuffix: 'BM' },
  ],
  'waka-70k': [
    { name: 'Triple Berry', skuSuffix: 'TB' },
    { name: 'Fresh Mint', skuSuffix: 'FM' },
    { name: 'Watermelon Ice', skuSuffix: 'WI' },
    { name: 'Grape Ice', skuSuffix: 'GI' },
    { name: 'Blueberry Mint', skuSuffix: 'BM' },
    { name: 'Strawberry Kiwi', skuSuffix: 'SK' },
    { name: 'Mango Peach', skuSuffix: 'MP' },
    { name: 'Green Apple', skuSuffix: 'GA' },
    { name: 'Cherry Ice', skuSuffix: 'CI' },
    { name: 'Pineapple Coconut', skuSuffix: 'PC' },
    { name: 'Lemon Lime', skuSuffix: 'LL' },
    { name: 'Cool Menthol', skuSuffix: 'CM' },
  ],
  'waka-50k': [
    { name: 'Green Mint', skuSuffix: 'GM' },
    { name: 'Blue Razz', skuSuffix: 'BR' },
    { name: 'Orange Mango', skuSuffix: 'OM' },
    { name: 'Watermelon Chill', skuSuffix: 'WC' },
    { name: 'Grape Ice', skuSuffix: 'GI' },
    { name: 'Strawberry Banana', skuSuffix: 'SB' },
    { name: 'Peach Ice', skuSuffix: 'PI' },
    { name: 'Kiwi Passion Fruit', skuSuffix: 'KPF' },
    { name: 'Blueberry Ice', skuSuffix: 'BI' },
    { name: 'Triple Berry', skuSuffix: 'TB' },
    { name: 'Pineapple Ice', skuSuffix: 'PNI' },
    { name: 'Menthol', skuSuffix: 'MEN' },
  ],
  'waka-46k': [
    { name: 'Strawberry Kiwi', skuSuffix: 'SK' },
    { name: 'Watermelon Chill', skuSuffix: 'WC' },
    { name: 'Grape Ice', skuSuffix: 'GI' },
    { name: 'Blueberry Mint', skuSuffix: 'BM' },
    { name: 'Fresh Mint', skuSuffix: 'FM' },
    { name: 'Mango Peach', skuSuffix: 'MP' },
    { name: 'Green Apple', skuSuffix: 'GA' },
    { name: 'Triple Berry', skuSuffix: 'TB' },
    { name: 'Peach Ice', skuSuffix: 'PI' },
    { name: 'Blue Razz Ice', skuSuffix: 'BRI' },
    { name: 'Pineapple Coconut', skuSuffix: 'PC' },
    { name: 'Cherry Ice', skuSuffix: 'CI' },
  ],
  'waka-25k': [
    { name: 'Icy Mint', skuSuffix: 'IM' },
    { name: 'Menthol', skuSuffix: 'MEN' },
    { name: 'Watermelon Ice', skuSuffix: 'WI' },
    { name: 'Grape Ice', skuSuffix: 'GI' },
    { name: 'Blueberry Ice', skuSuffix: 'BI' },
    { name: 'Strawberry Kiwi', skuSuffix: 'SK' },
    { name: 'Green Apple', skuSuffix: 'GA' },
    { name: 'Mango Peach', skuSuffix: 'MP' },
    { name: 'Banana Ice', skuSuffix: 'BNI' },
    { name: 'Triple Berry', skuSuffix: 'TB' },
    { name: 'Peach Ice', skuSuffix: 'PI' },
    { name: 'Cherry Mint', skuSuffix: 'CM' },
  ],
  'maskking-100k': [
    { name: 'Emerald Mint', skuSuffix: 'EM' },
    { name: 'Ocean Blueberry', skuSuffix: 'OB' },
    { name: 'Watermelon Ice', skuSuffix: 'WI' },
    { name: 'Grape Ice', skuSuffix: 'GI' },
    { name: 'Strawberry Kiwi', skuSuffix: 'SK' },
    { name: 'Mango Peach', skuSuffix: 'MP' },
    { name: 'Green Apple', skuSuffix: 'GA' },
    { name: 'Blue Razz Ice', skuSuffix: 'BRI' },
    { name: 'Cherry Ice', skuSuffix: 'CI' },
    { name: 'Pineapple Coconut', skuSuffix: 'PC' },
    { name: 'Passion Fruit', skuSuffix: 'PF' },
    { name: 'Cool Menthol', skuSuffix: 'CM' },
  ],
  'black-sheep-30k': [
    { name: 'Strawberry & Mango', skuSuffix: 'SM' },
    { name: 'Grape & Mint', skuSuffix: 'GM' },
    { name: 'Watermelon & Bubblegum', skuSuffix: 'WB' },
    { name: 'Blueberry & Raspberry', skuSuffix: 'BR' },
    { name: 'Peach & Watermelon', skuSuffix: 'PW' },
    { name: 'Green Apple & Kiwi', skuSuffix: 'GAK' },
    { name: 'Pineapple & Mango', skuSuffix: 'PM' },
    { name: 'Cherry & Mint', skuSuffix: 'CM' },
    { name: 'Strawberry & Kiwi', skuSuffix: 'SK' },
    { name: 'Lemon & Mint', skuSuffix: 'LM' },
    { name: 'Banana & Strawberry', skuSuffix: 'BS' },
    { name: 'Passion Fruit & Mango', skuSuffix: 'PFM' },
  ],
  'extreme-bar-turbo-30k': [
    { name: 'Mexico Mango', skuSuffix: 'MM' },
    { name: 'Juicy Peach Ice', skuSuffix: 'JPI' },
    { name: 'Blue Razz Ice', skuSuffix: 'BRI' },
    { name: 'Watermelon Ice', skuSuffix: 'WI' },
    { name: 'Grape Ice', skuSuffix: 'GI' },
    { name: 'Strawberry Kiwi', skuSuffix: 'SK' },
    { name: 'Miami Mint', skuSuffix: 'MIM' },
    { name: 'Green Apple', skuSuffix: 'GA' },
    { name: 'Blueberry Ice', skuSuffix: 'BI' },
    { name: 'Banana Ice', skuSuffix: 'BNI' },
    { name: 'Cherry Lemon', skuSuffix: 'CL' },
    { name: 'Triple Berry', skuSuffix: 'TB' },
    { name: 'Pineapple Ice', skuSuffix: 'PI' },
  ],
  'sex-addict-28k': [
    { name: 'Cherry Mint', skuSuffix: 'CM' },
    { name: 'Watermelon Bubblegum', skuSuffix: 'WB' },
    { name: 'Grape Ice', skuSuffix: 'GI' },
    { name: 'Blueberry Ice', skuSuffix: 'BI' },
    { name: 'Strawberry Kiwi', skuSuffix: 'SK' },
    { name: 'Icy Mint', skuSuffix: 'IM' },
    { name: 'Peach Mango', skuSuffix: 'PM' },
    { name: 'Green Apple', skuSuffix: 'GA' },
    { name: 'Banana Ice', skuSuffix: 'BNI' },
    { name: 'Triple Berry', skuSuffix: 'TB' },
    { name: 'Lemon Lime', skuSuffix: 'LL' },
    { name: 'Pineapple Ice', skuSuffix: 'PI' },
  ],
};

function variedStock(seed: number): number {
  // Distribuição determinística variando exatamente entre 1 e 13
  const mixed = ((seed * 37 + 17) ^ (seed * 13 + 7)) >>> 0;
  return (mixed % 13) + 1;
}

/**
 * Aplica uma única vez o pacote completo de sabores com estoques variados entre 1 e 13.
 * Após aplicado, preserva quaisquer edições manuais feitas pelo administrador no painel.
 */
export async function applyHolidayFlavorPackOnce(db: DbAdapter): Promise<void> {
  const flag = await db.get<{ value: string }>(
    `SELECT value FROM store_settings WHERE key = 'flavors_holiday_pack_v1'`
  );
  if (flag?.value === '1') return;

  const regions = await db.all<{ id: number }>(`SELECT id FROM regions ORDER BY id ASC`);
  if (regions.length === 0) return;

  const products = await db.all<{ id: number; slug: string }>(`SELECT id, slug FROM products ORDER BY id ASC`);

  await db.transaction(async (tx) => {
    // Corrige grafia antiga antes de checar duplicidades
    await tx.run(`UPDATE product_variants SET name = 'Menthol' WHERE name = 'Meenthol'`);

    let seedCounter = 1;
    for (const product of products) {
      const targetFlavors = HOLIDAY_FLAVOR_MAP[product.slug];
      if (!targetFlavors) continue;

      const existingVars = await tx.all<{ id: number; name: string }>(
        `SELECT id, name FROM product_variants WHERE product_id = ?`,
        [product.id]
      );
      const existingByLower = new Map(existingVars.map((v) => [v.name.trim().toLowerCase(), v.id]));
      const skuPrefix = product.slug.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 8);

      for (const flavor of targetFlavors) {
        let variantId = existingByLower.get(flavor.name.trim().toLowerCase());
        if (!variantId) {
          const ins = await tx.run(
            `INSERT INTO product_variants (product_id, name, sku, is_active) VALUES (?, ?, ?, 1)`,
            [product.id, flavor.name, `${skuPrefix}-${flavor.skuSuffix}`]
          );
          variantId = ins.lastInsertRowid;
          existingByLower.set(flavor.name.trim().toLowerCase(), variantId);
        }

        for (const reg of regions) {
          const qty = variedStock(seedCounter + product.id * 11 + reg.id * 5);
          seedCounter += 1;
          await tx.run(
            `INSERT INTO regional_stock (region_id, product_id, variant_id, quantity, is_available)
             VALUES (?, ?, ?, ?, 1)
             ON CONFLICT(region_id, variant_id) DO UPDATE SET
               quantity = excluded.quantity,
               is_available = 1`,
            [reg.id, product.id, variantId, qty]
          );
        }
      }

      // Garante que qualquer outra variante personalizada já existente também fique entre 1 e 13
      for (const ev of existingVars) {
        for (const reg of regions) {
          const stockRow = await tx.get<{ quantity: number }>(
            `SELECT quantity FROM regional_stock WHERE region_id = ? AND variant_id = ?`,
            [reg.id, ev.id]
          );
          const q = stockRow?.quantity ?? 0;
          if (q < 1 || q > 13) {
            const qty = variedStock(seedCounter + ev.id * 7 + reg.id * 3);
            seedCounter += 1;
            await tx.run(
              `INSERT INTO regional_stock (region_id, product_id, variant_id, quantity, is_available)
               VALUES (?, ?, ?, ?, 1)
               ON CONFLICT(region_id, variant_id) DO UPDATE SET
                 quantity = excluded.quantity,
                 is_available = 1`,
              [reg.id, product.id, ev.id, qty]
            );
          }
        }
      }
    }

    await tx.run(
      `INSERT INTO store_settings (key, value, updated_at) VALUES ('flavors_holiday_pack_v1', '1', datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = '1', updated_at = datetime('now')`
    );
  });
}
