import { Eye, Plus, ShoppingBag, Snowflake } from 'lucide-react';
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
    <article className="group relative flex flex-col justify-between overflow-hidden rounded-xl border border-sky-100/20 bg-gradient-to-b from-[#112030] to-[#0D1523] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#FDE68A]/55 hover:shadow-[0_16px_38px_rgba(7,11,20,0.75)]">
      {/* Camada decorativa de neve fresca no topo do card */}
      <svg
        aria-hidden="true"
        viewBox="0 0 300 18"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 top-0 z-10 h-3.5 w-full opacity-90"
      >
        <path
          d="M0,0 L300,0 L300,7 C270,15 240,4 210,11 C180,17 150,5 120,12 C90,17 60,4 30,11 C15,14 6,10 0,8 Z"
          fill="#F0F9FF"
        />
      </svg>

      <div>
        {/* Fotografia do produto ocupando ~65-70% do topo com enquadramento integral */}
        <div
          onClick={() => onOpenDetail(product, activeVariant?.id)}
          className="relative aspect-[3/4] w-full cursor-pointer overflow-hidden border-b border-sky-100/10 bg-gradient-to-b from-[#0A0F1B] to-[#070A12]"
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
            className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-lg border border-sky-100/20 bg-[#0B111E]/85 text-white opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100 focus:opacity-100"
          >
            <Eye className="h-4 w-4" />
          </button>
        </div>

        {/* Informações estruturadas */}
        <div className="p-5">
          <div className="flex items-center justify-between gap-2 text-xs text-[#94A3B8]">
            <span className="truncate uppercase tracking-wider">{product.categoryName}</span>
            <span aria-hidden="true">·</span>
            <span
              className={`inline-flex items-center gap-1 font-mono tabular-nums whitespace-nowrap ${
                !variantAvailable
                  ? 'text-[#EF4444]'
                  : isLowStock
                    ? 'text-[#F5C451]'
                    : 'text-emerald-300'
              }`}
            >
              {variantAvailable && <Snowflake className="h-3 w-3 shrink-0 text-sky-200/80" />}
              {variantAvailable ? `${variantQty} un.` : `Esgotado`}
            </span>
          </div>

          <h3
            onClick={() => onOpenDetail(product, activeVariant?.id)}
            className="mt-2 cursor-pointer font-display text-lg font-semibold leading-snug text-white transition-colors hover:text-[#F5C451]"
          >
            {product.name}
          </h3>

          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[#94A3B8]">{product.description}</p>

          {/* Seletor de sabores com rolagem discreta para manter o alinhamento do grid */}
          {product.variants.length > 0 && (
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-[#94A3B8]">
                <span>Sabores</span>
                <span className="font-mono text-sky-200/80">{product.variants.length} opções</span>
              </div>
              <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto pr-1">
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
                          ? 'border-[#DC2626] bg-[#DC2626]/20 text-white'
                          : out
                            ? 'border-white/5 bg-[#090D16] text-slate-600 line-through hover:border-white/15'
                            : 'border-sky-100/12 bg-[#162033] text-[#CBD5E1] hover:border-sky-100/30 hover:text-white'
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
      <div className="flex items-center justify-between gap-3 border-t border-sky-100/10 bg-[#0B111E] px-5 py-3.5">
        <div>
          <span className="block text-[11px] text-[#94A3B8]">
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
              : 'cursor-not-allowed border border-white/10 bg-[#162033] text-slate-500'
          }`}
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{variantAvailable ? 'Adicionar' : 'Indisponível'}</span>
        </button>
      </div>
    </article>
  );
}
