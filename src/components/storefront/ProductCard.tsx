import { Eye, Plus, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import type { Product, ProductVariant } from '../../types/store';
import { formatCurrency } from '../../utils/format';

interface ProductCardProps {
  product: Product;
  regionName: string;
  onAddToCart: (product: Product, variant: ProductVariant, quantity: number) => void;
  onOpenDetail: (product: Product, initialVariantId?: number) => void;
}

export function ProductCard({ product, regionName, onAddToCart, onOpenDetail }: ProductCardProps) {
  const firstAvailable = product.variants.find((v) => v.isAvailable && v.quantity > 0) ?? product.variants[0];
  const [selectedVariantId, setSelectedVariantId] = useState<number>(firstAvailable?.id ?? 0);
  const [imgError, setImgError] = useState(false);

  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) ?? firstAvailable ?? product.variants[0];

  const variantQty = activeVariant?.quantity ?? 0;
  const variantAvailable = Boolean(activeVariant?.isAvailable && variantQty > 0);
  const isLowStock = variantAvailable && variantQty <= product.lowStockThreshold;

  return (
    <article className="group flex flex-col justify-between overflow-hidden rounded-xl border border-white/10 bg-[#121216] transition-all duration-200 hover:-translate-y-0.5 hover:border-white/20">
      <div>
        {/* Fotografia do produto ocupando ~65-70% do topo com enquadramento integral */}
        <div
          onClick={() => onOpenDetail(product, activeVariant?.id)}
          className="relative aspect-[3/4] w-full cursor-pointer overflow-hidden border-b border-white/10 bg-[#08080A]"
        >
          {!imgError ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
              <ShoppingBag className="h-8 w-8 text-[#DC2626]" />
              <span className="mt-2 font-display text-sm font-semibold text-white">{product.name}</span>
            </div>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenDetail(product, activeVariant?.id);
            }}
            aria-label={`Ver detalhes de ${product.name}`}
            className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-black/75 text-white opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100 focus:opacity-100"
          >
            <Eye className="h-4 w-4" />
          </button>
        </div>

        {/* Informações estruturadas sem excesso de pílulas */}
        <div className="p-5">
          <div className="flex items-center justify-between gap-2 text-xs text-[#A1A1AA]">
            <span className="truncate uppercase tracking-wider">{product.categoryName}</span>
            <span aria-hidden="true">·</span>
            <span
              className={`font-mono tabular-nums whitespace-nowrap ${
                !variantAvailable
                  ? 'text-[#EF4444]'
                  : isLowStock
                    ? 'text-amber-400'
                    : 'text-[#A1A1AA]'
              }`}
            >
              {variantAvailable ? `${variantQty} em estoque` : `Esgotado (${regionName})`}
            </span>
          </div>

          <h3
            onClick={() => onOpenDetail(product, activeVariant?.id)}
            className="mt-2 cursor-pointer font-display text-lg font-semibold leading-snug text-white transition-colors hover:text-[#EF4444]"
          >
            {product.name}
          </h3>

          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[#A1A1AA]">{product.description}</p>

          {/* Seletor de variantes disponíveis */}
          {product.variants.length > 0 && (
            <div className="mt-4">
              <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-[#A1A1AA]">
                Variantes / Sabores
              </p>
              <div className="flex flex-wrap gap-1.5">
                {product.variants.map((variant) => {
                  const isActive = activeVariant?.id === variant.id;
                  const out = !variant.isAvailable || variant.quantity <= 0;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => setSelectedVariantId(variant.id)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                        isActive
                          ? 'border-[#DC2626] bg-[#DC2626]/15 text-white'
                          : out
                            ? 'border-white/5 bg-[#0B0B0E] text-zinc-600 line-through hover:border-white/15'
                            : 'border-white/10 bg-[#18181D] text-[#A1A1AA] hover:border-white/25 hover:text-white'
                      }`}
                    >
                      {variant.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Rodapé do card: Preço e CTA */}
      <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-[#141419] px-5 py-3.5">
        <div>
          <span className="block text-[11px] text-[#A1A1AA]">
            {variantAvailable ? (isLowStock ? 'Últimas unidades' : `Disponível em ${regionName}`) : 'Indisponível'}
          </span>
          <span className="font-mono text-lg font-semibold tabular-nums text-white">
            {formatCurrency(product.price)}
          </span>
        </div>

        <button
          type="button"
          disabled={!variantAvailable || !activeVariant}
          onClick={() => activeVariant && onAddToCart(product, activeVariant, 1)}
          className={`inline-flex h-10 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold whitespace-nowrap transition-colors ${
            variantAvailable
              ? 'bg-[#DC2626] text-white hover:bg-[#EF4444]'
              : 'cursor-not-allowed border border-white/10 bg-[#18181D] text-zinc-500'
          }`}
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{variantAvailable ? 'Adicionar' : 'Indisponível'}</span>
        </button>
      </div>
    </article>
  );
}
