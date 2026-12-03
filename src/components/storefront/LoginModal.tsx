import { AlertCircle, KeyRound, Loader2, LogIn, ShieldCheck, UserPlus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../../services/api';
import type { CustomerProfile } from '../../types/store';
import { formatPhoneMask } from '../../utils/format';
import { BrandWordmark } from '../BrandWordmark';

interface LoginModalProps {
  isOpen: boolean;
  logoUrl: string;
  brandName: string;
  onClose: () => void;
  onAdminLogin: (token: string, username: string) => void;
  onCustomerLogin: (token: string, customer: CustomerProfile) => void;
  onOpenAdminSetup: () => void;
}

export function LoginModal({
  isOpen,
  logoUrl,
  brandName,
  onClose,
  onAdminLogin,
  onCustomerLogin,
  onOpenAdminSetup,
}: LoginModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    let active = true;
    api
      .getAdminAuthStatus()
      .then((res) => {
        if (active) setNeedsAdminSetup(res.needsSetup);
      })
      .catch(() => {
        // Silencioso; não bloqueia o login de cliente
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const resetFields = () => {
    setIdentifier('');
    setPassword('');
    setFullName('');
    setEmail('');
    setPhone('');
    setConfirmPassword('');
    setError(null);
  };

  const handleClose = () => {
    resetFields();
    onClose();
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.loginUnified(identifier, password);
      resetFields();
      if (res.role === 'admin') {
        onAdminLogin(res.token, res.username);
      } else {
        onCustomerLogin(res.token, res.customer);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível fazer login.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError('As senhas informadas não coincidem.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.registerCustomer({ fullName, email, phone, password });
      resetFields();
      onCustomerLogin(res.token, res.customer);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível criar sua conta.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-modal-title"
        className="relative w-full max-w-md overflow-hidden rounded-2xl border border-white/10 bg-[#121216] p-6 shadow-2xl sm:p-7"
      >
        <button
          type="button"
          onClick={handleClose}
          aria-label="Fechar login"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#18181D] text-[#A1A1AA] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex flex-col items-center text-center">
          <img
            src={logoUrl}
            alt={brandName}
            referrerPolicy="no-referrer"
            className="h-16 w-auto object-contain"
          />
          <h2 id="login-modal-title" className="mt-3 font-display text-xl font-bold text-white">
            Acessar <BrandWordmark />
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">
            Login opcional — você também pode comprar sem cadastro. Entre com sua conta de cliente ou administrador.
          </p>
        </div>

        {/* Alternador Entrar / Criar Conta */}
        <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-[#09090B] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
              mode === 'login' ? 'bg-[#DC2626] text-white' : 'text-[#A1A1AA] hover:text-white'
            }`}
          >
            <LogIn className="h-3.5 w-3.5" />
            <span>Entrar</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
              mode === 'register' ? 'bg-[#DC2626] text-white' : 'text-[#A1A1AA] hover:text-white'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Criar Conta</span>
          </button>
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-[#DC2626]/40 bg-[#DC2626]/10 p-3 text-xs text-red-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
            <span>{error}</span>
          </div>
        )}

        {mode === 'login' ? (
          <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4">
            {needsAdminSetup && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-left text-xs text-amber-100">
                <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                  <KeyRound className="h-3.5 w-3.5 shrink-0" />
                  <span>Primeiro acesso administrativo?</span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-amber-100/80">
                  A senha do administrador ainda não foi criada. Configure uma vez para poder entrar com a conta admin.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    onOpenAdminSetup();
                  }}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-amber-500/20 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/30"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Configurar senha do admin</span>
                </button>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#FAFAFA]">Usuário ou E-mail</label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="admin ou seu@email.com"
                autoComplete="username"
                className="h-11 w-full rounded-lg border border-white/10 bg-[#09090B] px-3.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#DC2626] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#FAFAFA]">Senha</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                className="h-11 w-full rounded-lg border border-white/10 bg-[#09090B] px-3.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#DC2626] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#DC2626] text-sm font-semibold text-white transition-colors hover:bg-[#EF4444] disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Entrando...</span>
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4" />
                  <span>Entrar</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleClose}
              className="flex h-10 w-full items-center justify-center rounded-lg border border-white/10 bg-[#18181D] text-xs font-medium text-[#A1A1AA] hover:text-white"
            >
              Continuar sem login
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegisterSubmit} className="mt-5 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#FAFAFA]">Nome completo *</label>
              <input
                type="text"
                required
                minLength={3}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Seu nome completo"
                className="h-10 w-full rounded-lg border border-white/10 bg-[#09090B] px-3.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#DC2626] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#FAFAFA]">E-mail *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                autoComplete="email"
                className="h-10 w-full rounded-lg border border-white/10 bg-[#09090B] px-3.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#DC2626] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#FAFAFA]">WhatsApp (opcional)</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(formatPhoneMask(e.target.value))}
                placeholder="(81) 99999-9999"
                className="h-10 w-full rounded-lg border border-white/10 bg-[#09090B] px-3.5 font-mono text-sm text-white placeholder:text-zinc-600 focus:border-[#DC2626] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#FAFAFA]">Senha (mín. 6) *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  className="h-10 w-full rounded-lg border border-white/10 bg-[#09090B] px-3.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#DC2626] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#FAFAFA]">Confirmar *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  className="h-10 w-full rounded-lg border border-white/10 bg-[#09090B] px-3.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#DC2626] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#DC2626] text-sm font-semibold text-white transition-colors hover:bg-[#EF4444] disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Criando conta...</span>
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" />
                  <span>Criar conta opcional</span>
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
