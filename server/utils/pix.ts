export type PixKeyType = 'cpf' | 'cnpj' | 'email' | 'phone' | 'evp';

const ALLOWED_PIX_KEY_TYPES = new Set<PixKeyType>(['cpf', 'cnpj', 'email', 'phone', 'evp']);

export function sanitizePixKeyType(raw: unknown): PixKeyType {
  const val = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  return ALLOWED_PIX_KEY_TYPES.has(val as PixKeyType) ? (val as PixKeyType) : 'evp';
}

export function normalizePixKey(rawKey: string, keyType: PixKeyType): string {
  const trimmed = rawKey.trim();
  if (!trimmed) return '';

  switch (keyType) {
    case 'cpf':
    case 'cnpj':
      return trimmed.replace(/\D/g, '');
    case 'phone': {
      const digits = trimmed.replace(/\D/g, '');
      if (!digits) return '';
      if (digits.startsWith('55') && digits.length >= 12) {
        return `+${digits}`;
      }
      return `+55${digits}`;
    }
    case 'email':
      return trimmed.toLowerCase();
    case 'evp':
    default:
      return trimmed;
  }
}

function normalizeAsciiField(value: string, maxLen: number, fallback: string): string {
  const cleaned = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 .\-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return (cleaned || fallback).slice(0, maxLen);
}

function normalizeTxId(value: string): string {
  const cleaned = value.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 25);
  return cleaned || '***';
}

function formatTlv(id: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${id}${len}${value}`;
}

/**
 * Calcula CRC16-CCITT (polinômio 0x1021, valor inicial 0xFFFF) exigido pelo padrão BR Code / Pix.
 */
function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export interface PixBrCodeInput {
  key: string;
  keyType: PixKeyType;
  receiverName: string;
  city: string;
  amount?: number;
  txid: string;
}

/**
 * Gera string Pix Copia e Cola (EMV BR Code) compatível com aplicativos bancários brasileiros.
 */
export function buildPixBrCode(input: PixBrCodeInput): { payload: string; normalizedKey: string; txid: string } {
  const normalizedKey = normalizePixKey(input.key, input.keyType);
  if (!normalizedKey) {
    return { payload: '', normalizedKey: '', txid: '' };
  }

  const receiver = normalizeAsciiField(input.receiverName, 25, 'RW VAPER');
  const city = normalizeAsciiField(input.city, 15, 'RECIFE');
  const txid = normalizeTxId(input.txid);

  const merchantAccountInfo = formatTlv('00', 'br.gov.bcb.pix') + formatTlv('01', normalizedKey);

  let body = '';
  body += formatTlv('00', '01'); // Payload Format Indicator
  body += formatTlv('26', merchantAccountInfo); // Merchant Account Information (Pix)
  body += formatTlv('52', '0000'); // Merchant Category Code
  body += formatTlv('53', '986'); // Currency (BRL)

  if (typeof input.amount === 'number' && Number.isFinite(input.amount) && input.amount > 0) {
    body += formatTlv('54', input.amount.toFixed(2));
  }

  body += formatTlv('58', 'BR'); // Country Code
  body += formatTlv('59', receiver); // Merchant Name
  body += formatTlv('60', city); // Merchant City
  body += formatTlv('62', formatTlv('05', txid)); // Additional Data Field Template (txid)
  body += '6304'; // CRC16 header

  const crc = crc16Ccitt(body);
  return { payload: `${body}${crc}`, normalizedKey, txid };
}

/**
 * Valida URLs externas de link de pagamento garantindo esquema HTTPS seguro.
 */
export function validateHttpsPaymentUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}
