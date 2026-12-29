import { ArrowRight, Gift, Headphones, MapPin, ShieldCheck, Snowflake, Sparkles, Truck } from 'lucide-react';
import type { Region } from '../../types/store';
import { BrandWordmark } from '../BrandWordmark';

interface HeroBannerProps {
  logoUrl: string;
  brandName: string;
  instagramHandle: string;
  selectedRegion: Region | null;
  onExploreCatalog: () => void;
  onOpenSupport: () => void;
  onChangeRegion: () => void;
}

export function HeroBanner({
  logoUrl,
  brandName,
  instagramHandle,
  selectedRegion,
  onExploreCatalog,
  onOpenSupport,
  onChangeRegion,
}: HeroBannerProps) {
  return (
    <section className="relative overflow-hidden border-b border-sky-100/20 bg-gradient-to-br from-[#0F2A22] via-[#0B162C] to-[#2C0E17]">
      {/* Brilhos natalinos intensos: aurora verde pinheiro, vermelho carmesim e luar gelado */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-0 h-[460px] w-[460px] rounded-full bg-[#DC2626]/28 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-16 top-10 h-[380px] w-[420px] rounded-full bg-emerald-500/20 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/3 -top-10 h-[300px] w-[480px] rounded-full bg-sky-200/14 blur-[110px]"
      />

      {/* Enfeites de Natal pendurados no topo direito */}
      <div aria-hidden="true" className="pointer-events-none absolute right-6 top-0 hidden gap-7 sm:flex lg:right-16">
        <div className="holiday-sway flex flex-col items-center">
          <div className="h-14 w-[1.5px] bg-[#F5C451]/60" />
          <div className="h-2 w-3 rounded-t-sm bg-[#F5C451]" />
          <div className="relative h-10 w-10 rounded-full bg-gradient-to-br from-[#EF4444] via-[#B91C1C] to-[#450A0A] shadow-[0_0_24px_rgba(239,68,68,0.65)]">
            <span className="absolute left-2 top-2 h-2.5 w-2.5 rounded-full bg-white/45 blur-[1px]" />
          </div>
        </div>
        <div className="holiday-sway flex flex-col items-center" style={{ animationDelay: '0.8s' }}>
          <div className="h-24 w-[1.5px] bg-[#F5C451]/60" />
          <div className="h-2 w-3 rounded-t-sm bg-[#E2E8F0]" />
          <div className="relative h-12 w-12 rounded-full bg-gradient-to-br from-[#FDE68A] via-[#D97706] to-[#78350F] shadow-[0_0_26px_rgba(245,196,81,0.6)]">
            <span className="absolute left-2.5 top-2.5 h-3 w-3 rounded-full bg-white/55 blur-[1px]" />
          </div>
        </div>
        <div className="holiday-sway flex flex-col items-center" style={{ animationDelay: '1.6s' }}>
          <div className="h-12 w-[1.5px] bg-[#F5C451]/60" />
          <div className="h-2 w-3 rounded-t-sm bg-[#F5C451]" />
          <div className="relative h-9 w-9 rounded-full bg-gradient-to-br from-[#34D399] via-[#047857] to-[#022C22] shadow-[0_0_22px_rgba(16,185,129,0.55)]">
            <span className="absolute left-2 top-2 h-2 w-2 rounded-full bg-white/45 blur-[1px]" />
          </div>
        </div>
      </div>

      {/* Flocos e estrelas decorativas */}
      <Snowflake
        aria-hidden="true"
        className="frost-twinkle pointer-events-none absolute left-[38%] top-12 hidden h-7 w-7 text-sky-100/35 lg:block"
      />
      <Snowflake
        aria-hidden="true"
        className="frost-twinkle pointer-events-none absolute left-[8%] top-16 h-6 w-6 text-sky-100/25"
        style={{ animationDelay: '1.2s' }}
      />
      <Sparkles
        aria-hidden="true"
        className="frost-twinkle pointer-events-none absolute bottom-28 right-[40%] hidden h-6 w-6 text-[#FDE68A]/55 sm:block"
        style={{ animationDelay: '0.7s' }}
      />

      <div className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 pb-24 pt-12 sm:px-6 sm:pb-28 sm:pt-14 lg:grid-cols-12 lg:gap-12 lg:pb-32 lg:pt-16">
        <div className="lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#FDE68A]/40 bg-[#7F1D1D]/45 px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#FDE68A] backdrop-blur-sm">
            <Snowflake className="h-3.5 w-3.5 text-sky-200" />
            <span>Feliz Natal · Edição Especial</span>
            <Sparkles className="h-3.5 w-3.5 text-[#FDE68A]" />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3 text-xs font-medium text-[#CBD5E1]">
            <BrandWordmark className="text-sm" />
            <span aria-hidden="true">·</span>
            <span>{instagramHandle}</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onChangeRegion}
              className="inline-flex items-center gap-1 text-[#F8FAFC] underline decoration-[#FDE68A]/70 underline-offset-4 transition-colors hover:text-[#FDE68A]"
            >
              <MapPin className="h-3.5 w-3.5 text-[#EF4444]" />
              <span>Atendendo em {selectedRegion?.name ?? 'Pernambuco - PE'}</span>
            </button>
          </div>

          <h1 className="mt-4 max-w-2xl font-display text-4xl font-bold leading-[1.08] tracking-tight text-white [text-wrap:balance] sm:text-5xl lg:text-[3.5rem]">
            Natal com estilo.{' '}
            <span className="bg-gradient-to-r from-[#FDE68A] via-white to-sky-200 bg-clip-text text-transparent">
              Viva sua essência.
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-[#E2E8F0] sm:text-lg">
            Catálogo especial de festas com todos os sabores disponíveis e estoque atualizado em{' '}
            <strong className="font-semibold text-white">{selectedRegion?.name ?? 'Pernambuco - PE'}</strong>. Use o
            cupom <strong className="font-mono text-[#FDE68A]">NATAL10</strong> e garanta 10% OFF acima de R$ 100.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onExploreCatalog}
              className="inline-flex h-12 items-center gap-2 rounded-lg bg-gradient-to-r from-[#DC2626] to-[#B91C1C] px-6 text-sm font-semibold text-white whitespace-nowrap shadow-[0_12px_30px_rgba(220,38,38,0.45)] transition-all hover:from-[#EF4444] hover:to-[#DC2626]"
            >
              <Gift className="h-4 w-4 text-[#FDE68A]" />
              <span>Ver catálogo de Natal</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onOpenSupport}
              className="inline-flex h-12 items-center gap-2 rounded-lg border border-sky-100/25 bg-[#0F241D]/75 px-5 text-sm font-medium text-white whitespace-nowrap backdrop-blur-sm transition-colors hover:border-[#FDE68A]/60 hover:bg-[#133128]"
            >
              <Headphones className="h-4 w-4 text-[#FDE68A]" />
              <span>Atendimento direto</span>
            </button>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 border-t border-sky-100/15 pt-6 sm:grid-cols-3">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div>
                <p className="text-xs font-semibold text-white">Produtos Originais</p>
                <p className="mt-0.5 text-xs text-[#CBD5E1]">Conferência e procedência</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[#FDE68A]" />
              <div>
                <p className="text-xs font-semibold text-white">
                  {selectedRegion?.name ?? 'Pernambuco - PE'}
                </p>
                <p className="mt-0.5 text-xs text-[#CBD5E1]">
                  {selectedRegion?.deliveryTime ?? 'Entrega em todo PE'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Snowflake className="mt-0.5 h-4 w-4 shrink-0 text-sky-200" />
              <div>
                <p className="text-xs font-semibold text-white">Linha Completa</p>
                <p className="mt-0.5 text-xs text-[#CBD5E1]">Todos os sabores em estoque</p>
              </div>
            </div>
          </div>
        </div>

        {/* Logomarca oficial RW VAPER em proporções originais com auréola natalina */}
        <div className="flex justify-center lg:col-span-5 lg:justify-end">
          <div className="relative">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-4 rounded-full bg-gradient-to-tr from-[#DC2626]/30 via-emerald-400/20 to-[#FDE68A]/25 blur-2xl"
            />
            <img
              src={logoUrl}
              alt={`${brandName} Oficial`}
              referrerPolicy="no-referrer"
              className="relative h-auto w-full max-w-[460px] object-contain drop-shadow-[0_14px_40px_rgba(220,38,38,0.35)]"
            />
          </div>
        </div>
      </div>

      {/* Colinas de neve e pinheiros de Natal na base do banner */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 120"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-20 w-full sm:h-28"
      >
        {/* Pinheiros ao fundo */}
        <g fill="#0A3B2E" opacity="0.9">
          <polygon points="90,92 115,32 140,92" />
          <polygon points="97,70 115,18 133,70" />
          <polygon points="150,96 168,54 186,96" />
          <polygon points="1240,96 1265,36 1290,96" />
          <polygon points="1248,72 1265,20 1282,72" />
          <polygon points="1305,98 1326,48 1347,98" />
          <polygon points="1185,100 1202,60 1219,100" />
        </g>
        {/* Camada traseira de neve */}
        <path
          d="M0,78 C220,42 420,108 720,66 C980,28 1220,96 1440,62 L1440,120 L0,120 Z"
          fill="#E0F2FE"
          fillOpacity="0.16"
        />
        {/* Camada frontal de neve */}
        <path
          d="M0,96 C180,68 380,112 620,86 C860,60 1120,112 1440,82 L1440,120 L0,120 Z"
          fill="#070B14"
        />
        {/* Crista brilhante de neve fresca */}
        <path
          d="M0,96 C180,68 380,112 620,86 C860,60 1120,112 1440,82"
          fill="none"
          stroke="#E0F2FE"
          strokeWidth="3.5"
          strokeOpacity="0.82"
        />
      </svg>
    </section>
  );
}
