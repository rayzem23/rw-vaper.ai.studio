import { AlertCircle, Check, Clock, Loader2, MapPin, RefreshCw, ShieldAlert, Snowflake, Sparkles, X } from 'lucide-react';
import type { Region } from '../../types/store';

interface RegionSelectorModalProps {
  isOpen: boolean;
  canClose: boolean;
  loading?: boolean;
  error?: string | null;
  logoUrl: string;
  brandName: string;
  legalNotice: string;
  regions: Region[];
  selectedRegionSlug: string | null;
  onSelectRegion: (slug: string) => void;
  onRetry?: () => void;
  onClose: () => void;
}

export function RegionSelectorModal({
  isOpen,
  canClose,
  loading = false,
  error = null,
  logoUrl,
  brandName,
  legalNotice,
  regions,
  selectedRegionSlug,
  onSelectRegion,
  onRetry,
  onClose,
}: RegionSelectorModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-[#061A14]/90 via-[#070D1B]/90 to-[#240912]/90 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="region-modal-title"
    >
      <div className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-sky-100/25 bg-gradient-to-b from-[#10212D] via-[#0D1525] to-[#190D16] p-6 pt-10 shadow-[0_24px_80px_rgba(0,0,0,0.65)] sm:p-8 sm:pt-11">
        {/* Camada de neve no topo do modal */}
        <svg
          aria-hidden="true"
          viewBox="0 0 600 32"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 top-0 h-7 w-full"
        >
          <path
            d="M0,0 L600,0 L600,14 C560,26 520,8 480,18 C430,30 390,10 340,20 C290,30 250,8 200,20 C150,30 110,10 60,22 C35,28 15,18 0,14 Z"
            fill="#F0F9FF"
            fillOpacity="0.92"
          />
          <path
            d="M0,14 C35,28 60,22 110,10 C150,30 200,20 250,8 C290,30 340,20 390,10 C430,30 480,18 520,8 C560,26 585,20 600,14"
            fill="none"
            stroke="#BAE6FD"
            strokeWidth="2"
          />
        </svg>

        {canClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar seleção de região"
            className="absolute right-4 top-8 z-10 flex h-9 w-9 items-center justify-center rounded-lg border border-sky-100/20 bg-[#162033]/90 text-[#CBD5E1] transition-colors hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        <div className="flex flex-col items-center text-center">
          <div className="relative mb-3">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-2 rounded-full bg-gradient-to-tr from-[#DC2626]/30 via-emerald-400/20 to-[#FDE68A]/25 blur-xl"
            />
            <img
              src={logoUrl}
              alt={brandName}
              referrerPolicy="no-referrer"
              className="relative h-28 w-auto max-w-[280px] object-contain"
            />
          </div>

          <p className="mb-2.5 inline-flex items-center gap-1.5 rounded-full border border-[#FDE68A]/35 bg-[#7F1D1D]/45 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FDE68A]">
            <Snowflake className="h-3.5 w-3.5 text-sky-200" />
            <span>Feliz Natal · Edição Especial</span>
            <Sparkles className="h-3.5 w-3.5 text-[#FDE68A]" />
          </p>

          <h2 id="region-modal-title" className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Selecione sua região de atendimento
          </h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-[#CBD5E1]">
            O catálogo de Natal, os cupons e as quantidades em estoque são exibidos conforme a disponibilidade local da
            sua cidade.
          </p>
        </div>

        <div className="mt-6">
          {loading && regions.length === 0 ? (
            <div className="mx-auto flex max-w-md items-center justify-center gap-2.5 rounded-xl border border-sky-100/15 bg-[#0F1B26] p-5 text-sm text-[#CBD5E1]">
              <Loader2 className="h-4 w-4 animate-spin text-[#DC2626]" />
              <span>Carregando regiões de atendimento...</span>
            </div>
          ) : error && regions.length === 0 ? (
            <div className="mx-auto max-w-md space-y-3 rounded-xl border border-[#DC2626]/40 bg-[#DC2626]/10 p-4 text-left">
              <div className="flex items-start gap-2.5 text-xs leading-relaxed text-red-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
                <span>{error}</span>
              </div>
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#DC2626] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#EF4444]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Tentar novamente</span>
                </button>
              )}
            </div>
          ) : (
            <div
              className={`grid gap-3 ${
                regions.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'mx-auto max-w-md grid-cols-1'
              }`}
            >
              {regions.map((region) => {
                const isSelected = selectedRegionSlug === region.slug;
                return (
                  <button
                    key={region.id}
                    type="button"
                    disabled={!region.isActive}
                    onClick={() => onSelectRegion(region.slug)}
                    className={`group flex flex-col items-start justify-between rounded-xl border p-4 text-left transition-all ${
                      !region.isActive
                        ? 'cursor-not-allowed border-white/5 bg-[#0E0E12] opacity-55'
                        : isSelected
                          ? 'border-[#FDE68A]/70 bg-emerald-950/50'
                          : 'border-sky-100/20 bg-[#0F211D]/65 hover:border-[#FDE68A]/70 hover:bg-[#132E27]/85'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-[#EF4444]" />
                        <span className="font-display text-lg font-semibold text-white">
                          {region.name}
                        </span>
                      </div>
                      {isSelected && <Check className="h-4 w-4 text-[#FDE68A]" />}
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1]">{region.pickupInfo}</p>

                    <div className="mt-4 flex w-full items-center justify-between border-t border-sky-100/15 pt-3 text-xs">
                      <span className="flex items-center gap-1 text-white">
                        <Clock className="h-3.5 w-3.5 text-[#FDE68A]" />
                        <span>{region.isActive ? region.deliveryTime : 'Pausado'}</span>
                      </span>
                      <span className="text-emerald-300">{region.isActive ? 'Atendimento ativo' : 'Indisponível'}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="mt-6 flex items-start gap-3 rounded-xl border border-sky-100/15 bg-black/35 p-3.5 text-left">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
          <p className="text-xs leading-relaxed text-[#CBD5E1]">
            <strong className="font-semibold text-white">Acesso +18: </strong>
            {legalNotice}
          </p>
        </div>
      </div>
    </div>
  );
}
