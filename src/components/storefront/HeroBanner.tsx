import { ArrowRight, Headphones, MapPin, ShieldCheck, Truck } from 'lucide-react';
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
    <section className="relative overflow-hidden border-b border-white/10 bg-[#09090B]">
      {/* Fundo sutil em vermelho carmesim concentrado */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 right-0 h-[420px] w-[420px] rounded-full bg-[#DC2626]/12 blur-[120px]"
      />

      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-12 lg:gap-12 lg:py-16">
        <div className="lg:col-span-7">
          <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[#A1A1AA]">
            <BrandWordmark className="text-sm" />
            <span aria-hidden="true">·</span>
            <span>{instagramHandle}</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onChangeRegion}
              className="inline-flex items-center gap-1 text-[#FAFAFA] underline decoration-[#DC2626] underline-offset-4 transition-colors hover:text-[#EF4444]"
            >
              <MapPin className="h-3.5 w-3.5 text-[#DC2626]" />
              <span>Atendendo em {selectedRegion?.name ?? 'Pernambuco - PE'}</span>
            </button>
          </div>

          <h1 className="mt-4 max-w-2xl font-display text-4xl font-bold leading-[1.08] tracking-tight text-white [text-wrap:balance] sm:text-5xl lg:text-[3.5rem]">
            Vape com estilo. Viva sua essência.
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-[#A1A1AA] sm:text-lg">
            Catálogo oficial com controle de estoque em tempo real para{' '}
            <strong className="font-medium text-white">{selectedRegion?.name ?? 'Pernambuco - PE'}</strong>. Produtos originais,
            seleção de sabores disponíveis e envio rápido com acompanhamento direto.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onExploreCatalog}
              className="inline-flex h-12 items-center gap-2 rounded-lg bg-[#DC2626] px-6 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#EF4444]"
            >
              <span>Ver catálogo disponível</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onOpenSupport}
              className="inline-flex h-12 items-center gap-2 rounded-lg border border-white/15 bg-[#121216] px-5 text-sm font-medium text-white whitespace-nowrap transition-colors hover:border-white/30 hover:bg-[#18181D]"
            >
              <Headphones className="h-4 w-4 text-[#A1A1AA]" />
              <span>Atendimento direto</span>
            </button>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 border-t border-white/10 pt-6 sm:grid-cols-3">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
              <div>
                <p className="text-xs font-semibold text-white">Produtos Originais</p>
                <p className="mt-0.5 text-xs text-[#A1A1AA]">Conferência e procedência</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
              <div>
                <p className="text-xs font-semibold text-white">
                  {selectedRegion?.name ?? 'Pernambuco - PE'}
                </p>
                <p className="mt-0.5 text-xs text-[#A1A1AA]">
                  {selectedRegion?.deliveryTime ?? 'Entrega em todo PE'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
              <div>
                <p className="text-xs font-semibold text-white">Cobertura Estadual</p>
                <p className="mt-0.5 text-xs text-[#A1A1AA]">Atendimento em Pernambuco - PE</p>
              </div>
            </div>
          </div>
        </div>

        {/* Logomarca oficial RW VAPER em proporções originais */}
        <div className="flex justify-center lg:col-span-5 lg:justify-end">
          <img
            src={logoUrl}
            alt={`${brandName} Oficial`}
            referrerPolicy="no-referrer"
            className="h-auto w-full max-w-[480px] object-contain drop-shadow-[0_14px_36px_rgba(220,38,38,0.22)]"
          />
        </div>
      </div>
    </section>
  );
}
