import { AlertTriangle, Headphones, Search, Snowflake, Sparkles, X } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import type { Category, Product, ProductVariant, Region, StoreSettings } from '../../types/store';
import { BrandWordmark } from '../BrandWordmark';
import { HeroBanner } from './HeroBanner';
import { ProductCard } from './ProductCard';

interface StorefrontViewProps {
  settings: StoreSettings;
  selectedRegion: Region | null;
  categories: Category[];
  products: Product[];
  loadingProducts: boolean;
  onAddToCart: (product: Product, variant: ProductVariant, quantity: number) => void;
  onOpenDetail: (product: Product, initialVariantId?: number) => void;
  onOpenRegionModal: () => void;
  onOpenSupport: () => void;
  onOpenAdmin: () => void;
}

export function StorefrontView({
  settings,
  selectedRegion,
  categories,
  products,
  loadingProducts,
  onAddToCart,
  onOpenDetail,
  onOpenRegionModal,
  onOpenSupport,
  onOpenAdmin,
}: StorefrontViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [onlyAvailable, setOnlyAvailable] = useState<boolean>(false);
  const logoTapCountRef = useRef(0);
  const logoTapTimerRef = useRef<number | null>(null);

  const handleSecretFooterLogoTap = () => {
    logoTapCountRef.current += 1;
    if (logoTapTimerRef.current) {
      window.clearTimeout(logoTapTimerRef.current);
    }
    if (logoTapCountRef.current >= 5) {
      logoTapCountRef.current = 0;
      onOpenAdmin();
      return;
    }
    logoTapTimerRef.current = window.setTimeout(() => {
      logoTapCountRef.current = 0;
    }, 1800);
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== 'all' && p.categorySlug !== selectedCategory) return false;
      if (onlyAvailable && !p.isAvailable) return false;
      if (q) {
        const matchProduct =
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q);
        const matchVariant = p.variants.some((v) => v.name.toLowerCase().includes(q));
        if (!matchProduct && !matchVariant) return false;
      }
      return true;
    });
  }, [products, selectedCategory, onlyAvailable, searchQuery]);

  const scrollToCatalog = () => {
    document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div>
      <HeroBanner
        logoUrl={settings.logo_url}
        brandName={settings.brand_name}
        instagramHandle={settings.instagram_handle}
        selectedRegion={selectedRegion}
        onExploreCatalog={scrollToCatalog}
        onOpenSupport={onOpenSupport}
        onChangeRegion={onOpenRegionModal}
      />

      {selectedRegion && !selectedRegion.isActive && (
        <div className="border-b border-[#DC2626]/30 bg-[#DC2626]/10 px-4 py-3 text-center text-xs text-red-200">
          <AlertTriangle className="mr-1.5 inline h-4 w-4 text-[#EF4444]" />
          O atendimento para {selectedRegion.name} está temporariamente pausado. Você pode trocar de região no
          cabeçalho.
        </div>
      )}

      {/* Catálogo Completo com Pesquisa e Filtros */}
      <section id="catalogo" className="relative overflow-hidden py-12 sm:py-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 top-20 h-[360px] w-[360px] rounded-full bg-emerald-500/10 blur-[120px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 bottom-20 h-[360px] w-[360px] rounded-full bg-[#DC2626]/12 blur-[120px]"
        />
        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <p className="mb-1 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-sky-200/85">
                <Snowflake className="h-3.5 w-3.5 text-sky-300" />
                <span>Seleção de Festas</span>
              </p>
              <h2 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Catálogo Especial de Natal
              </h2>
              <p className="mt-1 text-sm text-[#94A3B8]">
                Todos os sabores atualizados com estoque verificado para{' '}
                <strong className="font-medium text-white">{selectedRegion?.name ?? 'Pernambuco - PE'}</strong>
              </p>
            </div>

            {/* Barra de Pesquisa + Toggle Disponibilidade */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative w-full sm:w-80">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar produto ou sabor..."
                  className="h-11 w-full rounded-lg border border-sky-100/15 bg-[#0F1624] pl-10 pr-9 text-sm text-white placeholder:text-slate-500 focus:border-[#F5C451]/60 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Limpar busca"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setOnlyAvailable((prev) => !prev)}
                className={`h-11 rounded-lg border px-4 text-xs font-medium whitespace-nowrap transition-colors ${
                  onlyAvailable
                    ? 'border-[#DC2626] bg-[#DC2626]/20 text-white'
                    : 'border-sky-100/15 bg-[#0F1624] text-[#94A3B8] hover:text-white'
                }`}
              >
                {onlyAvailable ? 'Mostrando disponíveis' : 'Apenas com estoque'}
              </button>
            </div>
          </div>

          {/* Filtros por Categoria */}
          <div className="mt-6 flex items-center gap-2 overflow-x-auto pb-2">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`h-9 rounded-lg border px-4 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                selectedCategory === 'all'
                  ? 'border-[#DC2626] bg-[#DC2626] text-white'
                  : 'border-white/10 bg-[#121216] text-[#A1A1AA] hover:border-white/25 hover:text-white'
              }`}
            >
              Todas as categorias
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.slug)}
                className={`h-9 rounded-lg border px-4 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  selectedCategory === cat.slug
                    ? 'border-[#DC2626] bg-[#DC2626] text-white'
                    : 'border-white/10 bg-[#121216] text-[#A1A1AA] hover:border-white/25 hover:text-white'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {/* Grade de Produtos */}
          {loadingProducts ? (
            <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-[460px] animate-pulse rounded-xl border border-white/10 bg-[#121216]"
                />
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="mt-10 rounded-2xl border border-white/10 bg-[#121216] px-6 py-14 text-center">
              <p className="font-display text-lg font-semibold text-white">Nenhum produto encontrado</p>
              <p className="mt-1 text-sm text-[#A1A1AA]">
                Tente limpar os filtros ou trocar a região de atendimento no cabeçalho.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('all');
                  setOnlyAvailable(false);
                }}
                className="mt-4 rounded-lg border border-white/15 bg-[#18181D] px-4 py-2 text-xs font-medium text-white hover:bg-white/10"
              >
                Limpar filtros
              </button>
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  regionName={selectedRegion?.name ?? 'Pernambuco - PE'}
                  onAddToCart={onAddToCart}
                  onOpenDetail={onOpenDetail}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Rodapé limpo e natalino com silhueta de neve e pinheiros */}
      <footer className="relative border-t border-sky-100/20 bg-gradient-to-b from-[#0A141E] to-[#060911] pb-10 pt-14">
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 50"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 -top-9 h-10 w-full"
        >
          <path
            d="M0,30 C200,4 420,46 680,18 C920,0 1180,44 1440,14 L1440,50 L0,50 Z"
            fill="#0A141E"
          />
          <path
            d="M0,30 C200,4 420,46 680,18 C920,0 1180,44 1440,14"
            fill="none"
            stroke="#E0F2FE"
            strokeWidth="2.5"
            strokeOpacity="0.65"
          />
        </svg>
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-8 px-4 sm:px-6 md:flex-row md:items-center">
          <div className="flex items-center gap-4">
            <img
              src={settings.logo_url}
              alt={settings.brand_name}
              referrerPolicy="no-referrer"
              onClick={handleSecretFooterLogoTap}
              className="h-14 w-auto max-w-[160px] select-none object-contain"
            />
            <div>
              <p className="flex items-center gap-2 text-base">
                <BrandWordmark className="text-lg" />
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#F5C451]">
                  <Sparkles className="h-3 w-3" />
                  <span>Boas Festas!</span>
                </span>
              </p>
              <p className="text-xs text-[#94A3B8]">
                {settings.instagram_handle} · Atendimento em Pernambuco - PE
              </p>
              <p className="mt-1 max-w-md text-[11px] text-slate-500">{settings.legal_notice}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onOpenSupport}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-sky-100/15 bg-[#0F1624] px-4 text-xs font-medium text-white hover:border-[#F5C451]/50"
            >
              <Headphones className="h-3.5 w-3.5 text-[#DC2626]" />
              <span>Central de Atendimento</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
