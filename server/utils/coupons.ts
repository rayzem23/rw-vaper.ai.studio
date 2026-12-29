import type { DbExecutor } from '../db.ts';

export type DiscountType = 'percent' | 'fixed';

export interface CouponRow {
  id: number;
  code: string;
  description: string;
  discount_type: string;
  discount_value: number;
  min_order_value: number;
  max_uses: number | null;
  used_count: number;
  expires_at: string | null;
  is_active: number;
  created_at: string;
}

export interface AppliedCouponSummary {
  id: number;
  code: string;
  description: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderValue: number;
  discountAmount: number;
}

export const COUPON_CODE_REGEX = /^[A-Z0-9_-]{3,24}$/;

export function normalizeCouponCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

export function roundMoney(value: number): number {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function computeCouponDiscount(
  discountType: DiscountType,
  discountValue: number,
  subtotal: number
): number {
  const safeSubtotal = Math.max(0, roundMoney(subtotal));
  if (safeSubtotal <= 0) return 0;

  if (discountType === 'percent') {
    const pct = Math.max(0, Math.min(100, Number(discountValue) || 0));
    return Math.min(safeSubtotal, roundMoney((safeSubtotal * pct) / 100));
  }

  const fixed = Math.max(0, Number(discountValue) || 0);
  return Math.min(safeSubtotal, roundMoney(fixed));
}

export interface CouponValidationResult {
  ok: boolean;
  error?: string;
  coupon?: AppliedCouponSummary;
  total?: number;
}

function getTodayIsoDate(): string {
  // Data atual no formato YYYY-MM-DD (horário de São Paulo)
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export async function validateAndComputeCoupon(
  executor: DbExecutor,
  rawCode: unknown,
  subtotal: number
): Promise<CouponValidationResult> {
  const code = normalizeCouponCode(rawCode);
  if (!code) {
    return { ok: false, error: 'Informe um código de cupom.' };
  }
  if (!COUPON_CODE_REGEX.test(code)) {
    return { ok: false, error: 'Código de cupom inválido.' };
  }

  const row = await executor.get<CouponRow>(
    `SELECT id, code, description, discount_type, discount_value, min_order_value,
            max_uses, used_count, expires_at, is_active, created_at
     FROM coupons
     WHERE UPPER(code) = ?`,
    [code]
  );

  if (!row) {
    return { ok: false, error: `Cupom "${code}" não encontrado.` };
  }

  if (!row.is_active) {
    return { ok: false, error: `O cupom "${row.code}" está desativado.` };
  }

  if (row.expires_at && /^\d{4}-\d{2}-\d{2}$/.test(row.expires_at.trim())) {
    if (getTodayIsoDate() > row.expires_at.trim()) {
      return { ok: false, error: `O cupom "${row.code}" expirou.` };
    }
  }

  if (row.max_uses !== null && row.used_count >= row.max_uses) {
    return { ok: false, error: `O cupom "${row.code}" atingiu o limite de usos.` };
  }

  const safeSubtotal = Math.max(0, roundMoney(subtotal));
  const minValue = Math.max(0, roundMoney(row.min_order_value ?? 0));
  if (safeSubtotal < minValue) {
    return {
      ok: false,
      error: `Este cupom é válido para pedidos a partir de R$ ${minValue.toFixed(2).replace('.', ',')}.`,
    };
  }

  const discountType: DiscountType = row.discount_type === 'fixed' ? 'fixed' : 'percent';
  const discountAmount = computeCouponDiscount(discountType, row.discount_value, safeSubtotal);
  const total = Math.max(0, roundMoney(safeSubtotal - discountAmount));

  return {
    ok: true,
    coupon: {
      id: row.id,
      code: row.code,
      description: row.description || '',
      discountType,
      discountValue: row.discount_value,
      minOrderValue: minValue,
      discountAmount,
    },
    total,
  };
}
