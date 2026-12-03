import type { IncomingMessage, ServerResponse } from 'http';
import { createApiApp } from '../server/app.ts';

const app = createApiApp();

/**
 * Normaliza req.url quando a Vercel reescreve /api/(.*) para /api/index?__path=$1
 * ou quando preserva o caminho original em x-vercel-original-uri.
 */
function normalizeVercelApiUrl(req: IncomingMessage): void {
  const rawUrl = req.url || '/';
  try {
    const parsed = new URL(rawUrl, 'http://localhost');
    const pathParam = parsed.searchParams.get('__path');

    if (pathParam !== null) {
      parsed.searchParams.delete('__path');
      const cleanSubPath = pathParam.replace(/^\/+/, '');
      const qs = parsed.searchParams.toString();
      req.url = cleanSubPath ? `/api/${cleanSubPath}${qs ? `?${qs}` : ''}` : `/api${qs ? `?${qs}` : ''}`;
      return;
    }

    const originalUri = req.headers['x-vercel-original-uri'];
    if (
      (parsed.pathname === '/api/index' || parsed.pathname === '/api') &&
      typeof originalUri === 'string' &&
      originalUri.startsWith('/api')
    ) {
      req.url = originalUri;
    }
  } catch {
    // Mantém req.url original caso não seja uma URL relativa válida
  }
}

export default function handler(req: IncomingMessage, res: ServerResponse) {
  normalizeVercelApiUrl(req);
  return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
