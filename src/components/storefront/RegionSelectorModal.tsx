import { AlertCircle, Check, Clock, Loader2, MapPin, RefreshCw, ShieldAlert, X } from 'lucide-react';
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="region-modal-title"
    >
      <div className="relative w-full max-w-xl rounded-2xl border border-white/10 bg-[#121216] p-6 shadow-2xl sm:p-8">
        {canClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar seleção de região"
            className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#18181D] text-[#A1A1AA] transition-colors hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        <div className="flex flex-col items-center text-center">
          <img
            src={logoUrl}
            alt={brandName}
            referrerPolicy="no-referrer"
            className="mb-5 h-28 w-auto max-w-[280px] object-contain"
          />

          <h2 id="region-modal-title" className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Selecione sua região de atendimento
          </h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-[#A1A1AA]">
            O catálogo, os prazos e as quantidades em estoque são exibidos conforme a disponibilidade local da sua
            cidade.
          </p>
        </div>

        <div className="mt-6">
          {loading && regions.length === 0 ? (
            <div className="mx-auto flex max-w-md items-center justify-center gap-2.5 rounded-xl border border-white/10 bg-[#18181D] p-5 text-sm text-[#A1A1AA]">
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
                          ? 'border-[#DC2626] bg-[#DC2626]/10'
                          : 'border-white/10 bg-[#18181D] hover:border-[#DC2626]/70 hover:bg-[#1D1D24]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-[#DC2626]" />
                        <span className="font-display text-lg font-semibold text-white">
                          {region.name}
                        </span>
                      </div>
                      {isSelected && <Check className="h-4 w-4 text-[#DC2626]" />}
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">{region.pickupInfo}</p>

                    <div className="mt-4 flex w-full items-center justify-between border-t border-white/10 pt-3 text-xs">
                      <span className="flex items-center gap-1 text-[#FAFAFA]">
                        <Clock className="h-3.5 w-3.5 text-[#A1A1AA]" />
                        <span>{region.isActive ? region.deliveryTime : 'Pausado'}</span>
                      </span>
                      <span className="text-[#A1A1AA]">{region.isActive ? 'Atendimento ativo' : 'Indisponível'}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="mt-6 flex items-start gap-3 rounded-xl border border-white/10 bg-[#09090B] p-3.5 text-left">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
          <p className="text-xs leading-relaxed text-[#A1A1AA]">
            <strong className="font-semibold text-[#FAFAFA]">Acesso +18: </strong>
            {legalNotice}
          </p>
        </div>
      </div>
    </div>
  );
}
