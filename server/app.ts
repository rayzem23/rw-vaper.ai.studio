import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { DatabaseConfigError, ensureDatabaseInitialized } from './db.ts';
import { adminRouter } from './routes/admin.ts';
import { publicRouter } from './routes/public.ts';

/**
 * Cria a instância Express da API REST para uso tanto em servidor Node.js
 * quanto em Vercel Serverless Functions.
 */
export function createApiApp() {
  const app = express();

  const jsonParser = express.json({ limit: '2mb' });
  app.use((req: Request, res: Response, next: NextFunction) => {
    const contentType = req.headers['content-type'] || '';
    if (contentType.includes('multipart/form-data')) {
      next();
      return;
    }
    // Vercel Node.js Functions podem pré-popular req.body antes de chamar o handler
    if (req.body !== undefined && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
      next();
      return;
    }
    jsonParser(req, res, next);
  });

  // Em execução local/Node, serve arquivos enviados salvos em public/uploads
  if (!process.env.VERCEL) {
    const uploadsDir = path.resolve(process.cwd(), 'public', 'uploads');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    app.use('/uploads', express.static(uploadsDir));
  }

  // Endpoint de diagnóstico rápido para validar roteamento na Vercel
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      runtime: process.env.VERCEL ? 'vercel-serverless' : 'node-server',
      databaseConfigured: Boolean(process.env.TURSO_DATABASE_URL?.trim()) || !process.env.VERCEL,
      blobConfigured: Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim()),
    });
  });

  // Garante inicialização do banco antes de processar qualquer rota /api
  app.use('/api', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      await ensureDatabaseInitialized();
      next();
    } catch (err) {
      const status = err instanceof DatabaseConfigError ? 503 : 500;
      const message =
        err instanceof Error ? err.message : 'Erro ao inicializar conexão com o banco de dados.';
      res.status(status).json({ error: message });
    }
  });

  app.use('/api', publicRouter);
  app.use('/api/admin', adminRouter);

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Rota da API não encontrada.' });
  });

  return app;
}
