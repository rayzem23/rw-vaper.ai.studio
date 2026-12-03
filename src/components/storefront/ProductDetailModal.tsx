import { Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Product, ProductVariant } from '../../types/store';
import { formatCurrency } from '../../utils/format';

interface ProductDetailModalProps {
  product: Product | null;
  initialVariantId?: number;
  regionName: string;
  onClose: () => void;
  onAddToCart: (product: Product, variant: ProductVariant, quantity: number) => void;
}

export function ProductDetailModal({
  product,
  initialVariantId,
  regionName,
  onClose,
  onAddToCart,
}: ProductDetailModalProps) {
  const [selectedVariantId, setSelectedVariantId] = useState<number>(0);
  const [quantity, setQuantity] = useState<number>(1);

  useEffect(() => {
    if (!product) return;
    const initial =
      product.variants.find((v) => v.id === initialVariantId) ??
      product.variants.find((v) => v.isAvailable && v.quantity > 0) ??
      product.variants[0];
    setSelectedVariantId(initial?.id ?? 0);
    setQuantity(1);
  }, [product, initialVariantId]);

  if (!product) return null;

  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0];
  const maxStock = activeVariant?.isAvailable ? activeVariant.quantity : 0;
  const canBuy = Boolean(activeVariant && activeVariant.isAvailable && maxStock > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="relative grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-2xl border border-white/10 bg-[#121216] shadow-2xl md:grid-cols-12"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar detalhes"
          className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-black/70 text-[#A1A1AA] transition-colors hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Foto ampliada */}
        <div className="flex items-center justify-center border-b border-white/10 bg-[#08080A] p-4 md:col-span-6 md:border-b-0 md:border-r">
          <img
            src={product.imageUrl}
            alt={product.name}
            referrerPolicy="no-referrer"
            className="aspect-[3/4] max-h-[480px] w-full rounded-lg object-contain"
          />
        </div>

        {/* Módulo de compra contíguo */}
        <div className="flex flex-col justify-between p-6 sm:p-8 md:col-span-6">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#A1A1AA]">
              <span className="uppercase tracking-wider">{product.categoryName}</span>
              <span aria-hidden="true">·</span>
              <span>Unidade {regionName}</span>
            </div>

            <h2 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">{product.name}</h2>

            <p className="mt-3 text-sm leading-relaxed text-[#A1A1AA]">{product.description}</p>

            <div className="mt-6 border-t border-white/10 pt-5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium uppercase tracking-wider text-[#A1A1AA]">
                  Selecione a variante
                </span>
                <span className="font-mono tabular-nums text-[#FAFAFA]">
                  {canBuy ? `${maxStock} disponíveis` : 'Indisponível nesta região'}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {product.variants.map((variant) => {
                  const isActive = activeVariant?.id === variant.id;
                  const unavailable = !variant.isAvailable || variant.quantity <= 0;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => {
                        setSelectedVariantId(variant.id);
                        setQuantity(1);
                      }}
                      className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                        isActive
                          ? 'border-[#DC2626] bg-[#DC2626]/15 text-white'
                          : unavailable
                            ? 'border-white/5 bg-[#0A0A0D] text-zinc-600 line-through'
                            : 'border-white/10 bg-[#18181D] text-[#FAFAFA] hover:border-white/25'
                      }`}
                    >
                      <span>{variant.name}</span>
                      <span className="ml-1.5 font-mono text-[11px] text-[#A1A1AA]">({variant.quantity})</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-8 border-t border-white/10 pt-6">
            <div className="flex items-end justify-between gap-4">
              <div>
                <span className="block text-xs text-[#A1A1AA]">Valor unitário</span>
                <span className="font-mono text-2xl font-bold tabular-nums text-white">
                  {formatCurrency(product.price)}
                </span>
              </div>

              <div className="flex items-center rounded-lg border border-white/10 bg-[#18181D]">
                <button
                  type="button"
                  disabled={!canBuy || quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Diminuir quantidade"
                  className="flex h-10 w-10 items-center justify-center text-[#FAFAFA] disabled:opacity-35"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-10 text-center font-mono text-sm font-semibold tabular-nums text-white">
                  {canBuy ? quantity : 0}
                </span>
                <button
                  type="button"
                  disabled={!canBuy || quantity >= maxStock}
                  onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                  aria-label="Aumentar quantidade"
                  className="flex h-10 w-10 items-center justify-center text-[#FAFAFA] disabled:opacity-35"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={!canBuy || !activeVariant}
              onClick={() => {
                if (activeVariant && canBuy) {
                  onAddToCart(product, activeVariant, quantity);
                  onClose();
                }
              }}
              className={`mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors ${
                canBuy
                  ? 'bg-[#DC2626] text-white hover:bg-[#EF4444]'
                  : 'cursor-not-allowed border border-white/10 bg-[#18181D] text-zinc-500'
              }`}
            >
              <ShoppingBag className="h-4 w-4" />
              <span>
                {canBuy
                  ? `Adicionar ao carrinho · ${formatCurrency(product.price * quantity)}`
                  : `Indisponível em ${regionName}`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
