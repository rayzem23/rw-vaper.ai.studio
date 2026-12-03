import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { db } from './db.ts';

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : EPHEMERAL_SESSION_SECRET;
}

export interface AuthTokenPayload {
  role: 'admin' | 'customer';
  username: string;
  customerId?: number;
  exp: number;
}

export type AdminTokenPayload = AuthTokenPayload;

export interface AuthenticatedRequest extends Request {
  adminUser?: AuthTokenPayload;
  customerUser?: AuthTokenPayload;
}

/**
 * Gera hash seguro com scrypt e salt aleatório de 16 bytes.
 */
export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

/**
 * Verifica senha usando comparação em tempo constante.
 */
export function verifyPassword(password: string, expectedHash: string, salt: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function signPayload(payload: AuthTokenPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

/**
 * Emite token HMAC-SHA256 assinado no servidor para administrador (válido por 12 horas).
 */
export function signAdminToken(username: string): string {
  return signPayload({
    role: 'admin',
    username,
    exp: Date.now() + 12 * 60 * 60 * 1000,
  });
}

/**
 * Emite token HMAC-SHA256 assinado no servidor para cliente (válido por 24 horas).
 */
export function signCustomerToken(customerId: number, email: string): string {
  return signPayload({
    role: 'customer',
    username: email,
    customerId,
    exp: Date.now() + 24 * 60 * 60 * 1000,
  });
}

/**
 * Valida token HMAC-SHA256 assinado no servidor.
 */
export function verifyAuthToken(token: string): AuthTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AuthTokenPayload;
    if (
      !parsed ||
      (parsed.role !== 'admin' && parsed.role !== 'customer') ||
      typeof parsed.username !== 'string' ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function verifyAdminToken(token: string): AuthTokenPayload | null {
  const payload = verifyAuthToken(token);
  if (!payload || payload.role !== 'admin') return null;
  return payload;
}

export function verifyCustomerToken(token: string): AuthTokenPayload | null {
  const payload = verifyAuthToken(token);
  if (!payload || payload.role !== 'customer' || typeof payload.customerId !== 'number') return null;
  return payload;
}

/**
 * Verifica estado de inicialização da conta administrativa.
 */
export async function getAdminAuthStatus(): Promise<{ needsSetup: boolean; usesEnvOverride: boolean }> {
  const envPass = process.env.ADMIN_PASSWORD?.trim();
  if (envPass && envPass.length > 0) {
    return { needsSetup: false, usesEnvOverride: true };
  }
  const row = (await db.get<{ c: number }>(`SELECT COUNT(*) as c FROM admin_users`)) ?? { c: 0 };
  return { needsSetup: row.c === 0, usesEnvOverride: false };
}

/**
 * Extrai cliente autenticado se houver Bearer Token válido de cliente (opcional).
 */
export function getOptionalCustomerFromRequest(req: Request): AuthTokenPayload | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return verifyCustomerToken(token);
}

/**
 * Middleware Express que exige Bearer Token administrativo válido.
 */
export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Autenticação administrativa necessária.' });
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  const payload = verifyAdminToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Sessão expirada ou inválida. Faça login novamente.' });
    return;
  }

  req.adminUser = payload;
  next();
}

/**
 * Middleware Express que exige Bearer Token válido de cliente.
 */
export function requireCustomer(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Faça login para acessar sua conta.' });
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  const payload = verifyCustomerToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Sessão expirada ou inválida. Entre novamente.' });
    return;
  }

  req.customerUser = payload;
  next();
}
