import { Clock, ExternalLink, Facebook, Headphones, Instagram, MapPin, MessageCircle, ShieldCheck, X } from 'lucide-react';
import type { Region, StoreSettings } from '../../types/store';
import { buildWhatsAppUrl } from '../../utils/format';
import { BrandWordmark } from '../BrandWordmark';

interface SupportDrawerProps {
  isOpen: boolean;
  settings: StoreSettings;
  regions: Region[];
  selectedRegion: Region | null;
  onClose: () => void;
}

export function SupportDrawer({
  isOpen,
  settings,
  regions,
  selectedRegion,
  onClose,
}: SupportDrawerProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm" onClick={onClose}>
      <aside
        className="flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#121216] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        aria-label="Canal de atendimento RW VAPER"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Headphones className="h-5 w-5 text-[#DC2626]" />
            <div>
              <h2 className="font-display text-lg font-bold text-white">Atendimento</h2>
              <p className="text-xs text-[#A1A1AA]">Suporte direto por região</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar atendimento"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#18181D] text-[#A1A1AA] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          <div className="rounded-xl border border-white/10 bg-[#0B0B0E] p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">Canais Regionais</p>
            <p className="mt-1 text-sm text-[#FAFAFA]">
              Escolha sua cidade para tirar dúvidas sobre sabores, estoque ou acompanhar entregas.
            </p>

            <div className="mt-4 space-y-3">
              {regions.map((region) => {
                const isCurrent = selectedRegion?.slug === region.slug;
                const url = buildWhatsAppUrl(
                  region.whatsapp || settings.support_whatsapp,
                  `Olá RW VAPER! Preciso de atendimento para ${region.name}.`
                );
                return (
                  <div
                    key={region.id}
                    className={`rounded-xl border p-4 ${
                      isCurrent ? 'border-[#DC2626]/60 bg-[#DC2626]/5' : 'border-white/10 bg-[#141419]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-display text-base font-semibold text-white">
                        <MapPin className="h-4 w-4 text-[#DC2626]" />
                        {region.name}
                      </span>
                      <span className="text-xs text-[#A1A1AA]">{region.isActive ? 'Ativo' : 'Pausado'}</span>
                    </div>

                    <p className="mt-1.5 text-xs text-[#A1A1AA]">{region.pickupInfo}</p>

                    <div className="mt-3 flex items-center justify-between text-xs text-[#FAFAFA]">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-[#A1A1AA]" />
                        {region.deliveryTime}
                      </span>
                    </div>

                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#DC2626] text-xs font-semibold text-white transition-colors hover:bg-[#EF4444]"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>Falar com unidade {region.name}</span>
                    </a>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0B0B0E] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Instagram className="h-4 w-4 text-[#DC2626]" />
              <span>Instagram Oficial</span>
            </div>
            <p className="mt-1 text-xs text-[#A1A1AA]">
              Acompanhe novidades e reposições de estoque no perfil{' '}
              <strong className="text-white">{settings.instagram_handle}</strong>.
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0B0B0E] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Facebook className="h-4 w-4 text-[#DC2626]" />
              <span>Facebook Oficial</span>
            </div>
            <p className="mt-1 text-xs text-[#A1A1AA]">
              Acesse nossa página oficial <BrandWordmark className="text-xs" /> no Facebook.
            </p>
            <a
              href="https://www.facebook.com/profile.php?id=61597341652606"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#18181D] text-xs font-semibold text-white transition-colors hover:border-[#DC2626] hover:bg-[#1E1E24]"
            >
              <Facebook className="h-4 w-4 text-[#DC2626]" />
              <BrandWordmark className="text-xs" />
              <span>no Facebook</span>
              <ExternalLink className="h-3.5 w-3.5 text-[#A1A1AA]" />
            </a>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#0B0B0E] p-4">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
            <p className="text-xs leading-relaxed text-[#A1A1AA]">{settings.legal_notice}</p>
          </div>
        </div>
      </aside>
    </div>
  );
}
