import { Check, Loader2, Tag, X } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../services/api';
import type { AppliedCoupon, CartItem } from '../../types/store';
import { formatCurrency } from '../../utils/format';

interface CouponFieldProps {
  items: CartItem[];
  appliedCoupon: AppliedCoupon | null;
  onApplyCoupon: (coupon: AppliedCoupon) => void;
  onRemoveCoupon: () => void;
  compact?: boolean;
}

export function CouponField({
  items,
  appliedCoupon,
  onApplyCoupon,
  onRemoveCoupon,
  compact = false,
}: CouponFieldProps) {
  const [codeInput, setCodeInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleApply = async () => {
    const clean = codeInput.trim().toUpperCase();
    if (!clean) {
      setError('Digite o código do cupom.');
      return;
    }
    if (items.length === 0) {
      setError('Adicione itens ao carrinho primeiro.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.validateCoupon({
        code: clean,
        items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
      });
      onApplyCoupon(res.coupon);
      setCodeInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cupom inválido ou expirado.');
    } finally {
      setLoading(false);
    }
  };

  if (appliedCoupon) {
    return (
      <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-emerald-500/20 text-emerald-300">
              <Check className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-mono text-xs font-bold text-emerald-200">
                {appliedCoupon.code}
                <span className="ml-1.5 font-sans font-medium text-emerald-300/90">
                  (
                  {appliedCoupon.discountType === 'percent'
                    ? `${appliedCoupon.discountValue}% OFF`
                    : `${formatCurrency(appliedCoupon.discountValue)} OFF`}
                  )
                </span>
              </p>
              <p className="truncate text-[11px] text-emerald-200/80">
                Economia de {formatCurrency(appliedCoupon.discountAmount)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setError(null);
              onRemoveCoupon();
            }}
            aria-label="Remover cupom"
            className="inline-flex h-7 items-center gap-1 rounded-md border border-emerald-400/25 bg-black/20 px-2 text-[11px] font-medium text-emerald-100 hover:bg-black/40"
          >
            <X className="h-3 w-3" />
            <span>Remover</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
      <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-200/85">
        <Tag className="h-3.5 w-3.5 text-[#F5C451]" />
        <span>Cupom de desconto</span>
      </label>
      <div className="flex gap-2">
        <input
          type="text"
          value={codeInput}
          onChange={(e) => {
            setCodeInput(e.target.value.toUpperCase());
            if (error) setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void handleApply();
            }
          }}
          placeholder="Ex: NATAL10"
          maxLength={24}
          autoCapitalize="characters"
          className="h-10 flex-1 rounded-lg border border-sky-100/15 bg-[#070B14] px-3 font-mono text-xs uppercase tracking-wider text-white placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-500 focus:border-[#F5C451]/70 focus:outline-none"
        />
        <button
          type="button"
          onClick={() => void handleApply()}
          disabled={loading}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#F5C451]/45 bg-[#F5C451]/15 px-4 text-xs font-semibold text-[#F5C451] transition-colors hover:bg-[#F5C451] hover:text-[#070B14] disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          <span>Aplicar</span>
        </button>
      </div>
      {error && <p className="text-[11px] text-red-300">{error}</p>}
    </div>
  );
}
