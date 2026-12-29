import { AlertCircle, KeyRound, Loader2, Lock, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { BrandWordmark } from '../BrandWordmark';

interface AdminAuthGateProps {
  logoUrl: string;
  brandName: string;
  onAuthenticated: (token: string, username: string) => void;
  onBackToStore: () => void;
}

export function AdminAuthGate({
  logoUrl,
  brandName,
  onAuthenticated,
  onBackToStore,
}: AdminAuthGateProps) {
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [usesEnvOverride, setUsesEnvOverride] = useState(false);

  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checkStatus = async () => {
    setLoadingStatus(true);
    setError(null);
    try {
      const res = await api.getAdminAuthStatus();
      setNeedsSetup(res.needsSetup);
      setUsesEnvOverride(res.usesEnvOverride);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao verificar estado da autenticação.');
    } finally {
      setLoadingStatus(false);
    }
  };

  useEffect(() => {
    void checkStatus();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (needsSetup && password !== confirmPassword) {
      setError('As senhas informadas não coincidem.');
      return;
    }

    setSubmitting(true);
    try {
      const result = needsSetup
        ? await api.setupAdmin(username, password)
        : await api.loginAdmin(username, password);
      onAuthenticated(result.token, result.username);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha na autenticação.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-72px)] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#121216] p-6 shadow-2xl sm:p-8">
        <div className="flex flex-col items-center text-center">
          <img
            src={logoUrl}
            alt={brandName}
            referrerPolicy="no-referrer"
            className="h-24 w-auto max-w-[240px] object-contain"
          />

          <div className="mt-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#DC2626]">
            {needsSetup ? <KeyRound className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
            <span>{needsSetup ? 'Configuração Inicial' : 'Área Restrita'}</span>
          </div>

          <h1 className="mt-1 font-display text-2xl font-bold text-white">
            {needsSetup ? (
              'Criar Acesso Administrativo'
            ) : (
              <>
                Painel Administrativo <BrandWordmark />
              </>
            )}
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#A1A1AA]">
            {needsSetup
              ? 'Defina o usuário e a senha do proprietário para gerenciar catálogo, fotos, estoques e pedidos.'
              : 'Entre com suas credenciais administrativas para gerenciar a plataforma.'}
          </p>
        </div>

        {loadingStatus ? (
          <div className="flex items-center justify-center py-10 text-sm text-[#A1A1AA]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#DC2626]" />
            <span>Verificando credenciais...</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div className="space-y-2 rounded-lg border border-[#DC2626]/40 bg-[#DC2626]/10 p-3 text-xs text-red-200">
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
                  <span>{error}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void checkStatus()}
                  className="text-[11px] font-semibold text-white underline"
                >
                  Tentar verificar novamente
                </button>
              </div>
            )}

            {usesEnvOverride ? (
              <p className="rounded-lg border border-white/10 bg-[#09090B] px-3 py-2 text-[11px] text-[#A1A1AA]">
                Acesso protegido pela senha configurada na variável <strong className="text-white">ADMIN_PASSWORD</strong>{' '}
                do servidor.
              </p>
            ) : (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#FAFAFA]">Usuário</label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin"
                  className="h-11 w-full rounded-lg border border-white/10 bg-[#09090B] px-3.5 text-sm text-white focus:border-[#DC2626] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#FAFAFA]">
                {needsSetup ? 'Nova senha (mín. 6 caracteres)' : 'Senha'}
              </label>
              <input
                type="password"
                required
                minLength={needsSetup ? 6 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-11 w-full rounded-lg border border-white/10 bg-[#09090B] px-3.5 text-sm text-white focus:border-[#DC2626] focus:outline-none"
              />
            </div>

            {needsSetup && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#FAFAFA]">Confirmar senha</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="h-11 w-full rounded-lg border border-white/10 bg-[#09090B] px-3.5 text-sm text-white focus:border-[#DC2626] focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#DC2626] text-sm font-semibold text-white transition-colors hover:bg-[#EF4444] disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Validando...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  <span>{needsSetup ? 'Salvar e acessar painel' : 'Entrar no painel'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onBackToStore}
              className="flex h-10 w-full items-center justify-center rounded-lg border border-white/10 bg-[#18181D] text-xs font-medium text-[#A1A1AA] hover:text-white"
            >
              Voltar para a vitrine
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
