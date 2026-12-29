import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import type { AppliedCoupon, CartItem, Region } from '../../types/store';
import { formatCurrency } from '../../utils/format';
import { CouponField } from './CouponField';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  selectedRegion: Region | null;
  appliedCoupon: AppliedCoupon | null;
  onApplyCoupon: (coupon: AppliedCoupon) => void;
  onRemoveCoupon: () => void;
  onClose: () => void;
  onUpdateQuantity: (productId: number, variantId: number, quantity: number) => void;
  onRemoveItem: (productId: number, variantId: number) => void;
  onProceedToCheckout: () => void;
}

export function CartDrawer({
  isOpen,
  items,
  selectedRegion,
  appliedCoupon,
  onApplyCoupon,
  onRemoveCoupon,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onProceedToCheckout,
}: CartDrawerProps) {
  if (!isOpen) return null;

  const subtotal = items.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const discountAmount = appliedCoupon ? Math.min(subtotal, appliedCoupon.discountAmount) : 0;
  const total = Math.max(0, subtotal - discountAmount);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm" onClick={onClose}>
      <aside
        className="flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#121216] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        aria-label="Carrinho de compras"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#DC2626]" />
            <div>
              <h2 className="font-display text-lg font-bold text-white">Seu Carrinho</h2>
              <p className="text-xs text-[#A1A1AA]">
                Região: <span className="text-[#FAFAFA]">{selectedRegion?.name ?? 'Pernambuco - PE'}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar carrinho"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#18181D] text-[#A1A1AA] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <ShoppingBag className="h-10 w-10 text-zinc-600" />
              <p className="mt-4 font-display text-base font-semibold text-white">Seu carrinho está vazio</p>
              <p className="mt-1 max-w-xs text-xs text-[#A1A1AA]">
                Explore o catálogo da sua região e adicione os itens disponíveis para iniciar seu pedido.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 rounded-lg border border-white/15 bg-[#18181D] px-4 py-2 text-xs font-medium text-white hover:bg-white/10"
              >
                Explorar catálogo
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-white/10">
              {items.map((item) => (
                <li key={`${item.productId}-${item.variantId}`} className="flex gap-4 py-4 first:pt-0">
                  <img
                    src={item.imageUrl}
                    alt={item.productName}
                    referrerPolicy="no-referrer"
                    className="h-24 w-18 shrink-0 rounded-lg border border-white/10 bg-[#08080A] object-contain"
                  />

                  <div className="flex flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-sm font-semibold text-white">{item.productName}</h3>
                        <p className="text-xs text-[#A1A1AA]">{item.variantName}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.productId, item.variantId)}
                        aria-label={`Remover ${item.productName}`}
                        className="text-[#A1A1AA] transition-colors hover:text-[#EF4444]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <div className="flex items-center rounded-md border border-white/10 bg-[#18181D]">
                        <button
                          type="button"
                          onClick={() =>
                            item.quantity > 1
                              ? onUpdateQuantity(item.productId, item.variantId, item.quantity - 1)
                              : onRemoveItem(item.productId, item.variantId)
                          }
                          aria-label="Reduzir quantidade"
                          className="flex h-8 w-8 items-center justify-center text-[#FAFAFA] hover:bg-white/5"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-8 text-center font-mono text-xs tabular-nums text-white">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={item.quantity >= item.maxStock}
                          onClick={() => onUpdateQuantity(item.productId, item.variantId, item.quantity + 1)}
                          aria-label="Aumentar quantidade"
                          className="flex h-8 w-8 items-center justify-center text-[#FAFAFA] hover:bg-white/5 disabled:opacity-35"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <span className="font-mono text-sm font-semibold tabular-nums text-white">
                        {formatCurrency(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="space-y-4 border-t border-white/10 bg-[#0E0E12] px-6 py-5">
            <CouponField
              items={items}
              appliedCoupon={appliedCoupon}
              onApplyCoupon={onApplyCoupon}
              onRemoveCoupon={onRemoveCoupon}
              compact
            />

            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between text-[#A1A1AA]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums text-[#FAFAFA]">{formatCurrency(subtotal)}</span>
              </div>
              {discountAmount > 0 && appliedCoupon && (
                <div className="flex items-center justify-between text-emerald-400">
                  <span>Desconto ({appliedCoupon.code})</span>
                  <span className="font-mono tabular-nums">-{formatCurrency(discountAmount)}</span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-white/10 pt-2.5 text-base font-semibold text-white">
                <span>Total</span>
                <span className="font-mono tabular-nums text-white">{formatCurrency(total)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onProceedToCheckout}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#DC2626] text-sm font-semibold text-white transition-colors hover:bg-[#EF4444]"
            >
              <span>Conferir e finalizar pedido</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
