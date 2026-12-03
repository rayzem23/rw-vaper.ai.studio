import { Headphones, LogIn, LogOut, MapPin, Menu, ShieldCheck, ShoppingBag, User, X } from 'lucide-react';
import { useState } from 'react';
import type { CustomerProfile, Region } from '../../types/store';
import { BrandWordmark } from '../BrandWordmark';

interface HeaderProps {
  logoUrl: string;
  brandName: string;
  selectedRegion: Region | null;
  cartCount: number;
  activeView: 'store' | 'admin';
  isAdminLoggedIn: boolean;
  adminUsername: string;
  customerUser: CustomerProfile | null;
  onNavigateView: (view: 'store' | 'admin') => void;
  onOpenRegionModal: () => void;
  onOpenCart: () => void;
  onOpenSupport: () => void;
  onOpenLogin: () => void;
  onOpenAccount: () => void;
  onLogout: () => void;
}

export function Header({
  logoUrl,
  brandName,
  selectedRegion,
  cartCount,
  activeView,
  isAdminLoggedIn,
  adminUsername,
  customerUser,
  onNavigateView,
  onOpenRegionModal,
  onOpenCart,
  onOpenSupport,
  onOpenLogin,
  onOpenAccount,
  onLogout,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleScrollTo = (id: string) => {
    setMobileMenuOpen(false);
    if (activeView !== 'store') {
      onNavigateView('store');
      setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
      return;
    }
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const customerFirstName = customerUser?.fullName.trim().split(/\s+/)[0] ?? '';

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#121216]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:h-[72px] sm:gap-4 sm:px-6 lg:gap-8">
        {/* Zona 1: Logotipo original preservando proporções */}
        <button
          type="button"
          onClick={() => {
            onNavigateView('store');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="flex shrink-0 items-center gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#DC2626] sm:gap-3"
        >
          <img
            src={logoUrl}
            alt={brandName}
            referrerPolicy="no-referrer"
            className="h-9 w-auto bg-transparent object-contain sm:h-12"
          />
          <BrandWordmark className="text-base sm:text-xl" />
        </button>

        {/* Zona 2: Links de navegação em linha única */}
        <nav className="hidden items-center gap-7 text-sm font-medium text-[#A1A1AA] md:flex">
          <button
            type="button"
            onClick={() => handleScrollTo('catalogo')}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-white"
          >
            Catálogo
          </button>
          <button
            type="button"
            onClick={onOpenSupport}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-white"
          >
            Atendimento
          </button>
          {(isAdminLoggedIn || activeView === 'admin') && (
            <button
              type="button"
              onClick={() => onNavigateView(activeView === 'admin' ? 'store' : 'admin')}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                activeView === 'admin' ? 'text-[#DC2626] font-semibold' : 'hover:text-white'
              }`}
            >
              {activeView === 'admin' ? 'Voltar à Loja' : 'Painel Admin'}
            </button>
          )}
        </nav>

        {/* Zona 3: Região, Atendimento, Login Opcional e Carrinho */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          <button
            type="button"
            onClick={onOpenRegionModal}
            title="Trocar região de atendimento"
            className="flex h-10 max-w-[116px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#121216] px-2.5 text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:border-[#DC2626]/60 hover:bg-[#18181D] sm:max-w-none sm:px-3"
          >
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#DC2626]" />
            <span className="truncate">{selectedRegion ? selectedRegion.name : 'Região'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSupport}
            aria-label="Atendimento"
            className="hidden h-10 items-center gap-1.5 rounded-lg border border-white/10 bg-[#121216] px-3 text-xs font-medium text-[#FAFAFA] whitespace-nowrap shrink-0 transition-colors hover:border-white/25 hover:bg-[#18181D] lg:flex"
          >
            <Headphones className="h-3.5 w-3.5 text-[#A1A1AA]" />
            <span>Atendimento</span>
          </button>

          {isAdminLoggedIn ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onNavigateView(activeView === 'admin' ? 'store' : 'admin')}
                title="Acesso administrativo conectado"
                className="flex h-10 items-center gap-1.5 rounded-lg border border-[#DC2626]/50 bg-[#DC2626]/15 px-2.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#DC2626]/25 sm:px-3"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[#EF4444]" />
                <span className="hidden sm:inline">{adminUsername}</span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                title="Sair da conta"
                aria-label="Sair da conta"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-[#121216] text-[#A1A1AA] transition-colors hover:border-[#DC2626]/50 hover:text-white"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : customerUser ? (
            <button
              type="button"
              onClick={onOpenAccount}
              aria-label="Minha conta"
              className="flex h-10 items-center gap-1.5 rounded-lg border border-white/15 bg-[#121216] px-2.5 text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:border-[#DC2626]/60 hover:bg-[#18181D] sm:px-3"
            >
              <User className="h-3.5 w-3.5 text-[#DC2626]" />
              <span className="hidden sm:inline">{customerFirstName}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenLogin}
              aria-label="Entrar (opcional)"
              title="Entrar (login opcional)"
              className="flex h-10 items-center gap-1.5 rounded-lg border border-white/10 bg-[#121216] px-2.5 text-xs font-medium text-[#FAFAFA] whitespace-nowrap shrink-0 transition-colors hover:border-[#DC2626]/60 hover:bg-[#18181D] sm:px-3"
            >
              <LogIn className="h-3.5 w-3.5 text-[#DC2626]" />
              <span className="hidden sm:inline">Entrar</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenCart}
            aria-label="Abrir carrinho"
            className="flex h-10 items-center gap-1.5 rounded-lg bg-[#DC2626] px-3 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#EF4444] sm:gap-2 sm:px-3.5"
          >
            <ShoppingBag className="h-4 w-4" />
            <span className="hidden sm:inline">Carrinho</span>
            <span className="font-mono tabular-nums rounded bg-black/30 px-1.5 py-0.5 text-[11px]">
              {cartCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-[#121216] text-white md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Menu Mobile */}
      {mobileMenuOpen && (
        <div className="border-t border-white/10 bg-[#121216] px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => handleScrollTo('catalogo')}
              className="flex h-11 items-center rounded-lg px-3 text-left text-sm font-medium text-[#FAFAFA] hover:bg-white/5"
            >
              Catálogo
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenSupport();
              }}
              className="flex h-11 items-center rounded-lg px-3 text-left text-sm font-medium text-[#FAFAFA] hover:bg-white/5"
            >
              Atendimento
            </button>
            {isAdminLoggedIn ? (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onLogout();
                }}
                className="flex h-11 items-center gap-2 rounded-lg px-3 text-left text-sm font-medium text-[#FAFAFA] hover:bg-white/5"
              >
                <LogOut className="h-4 w-4 text-[#DC2626]" />
                <span>Sair ({adminUsername})</span>
              </button>
            ) : customerUser ? (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAccount();
                }}
                className="flex h-11 items-center gap-2 rounded-lg px-3 text-left text-sm font-medium text-[#FAFAFA] hover:bg-white/5"
              >
                <User className="h-4 w-4 text-[#DC2626]" />
                <span>Minha conta ({customerFirstName})</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenLogin();
                }}
                className="flex h-11 items-center gap-2 rounded-lg px-3 text-left text-sm font-medium text-[#FAFAFA] hover:bg-white/5"
              >
                <LogIn className="h-4 w-4 text-[#DC2626]" />
                <span>Entrar (opcional)</span>
              </button>
            )}
            {(isAdminLoggedIn || activeView === 'admin') && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigateView(activeView === 'admin' ? 'store' : 'admin');
                }}
                className="flex h-11 items-center gap-2 rounded-lg px-3 text-left text-sm font-medium text-[#DC2626] hover:bg-white/5"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>{activeView === 'admin' ? 'Voltar à Loja' : 'Painel Admin'}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
