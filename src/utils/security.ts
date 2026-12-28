import { DEFAULT_TRUSTED_EMBED_DOMAINS } from '@/config/constants';
import { envConfig } from '@/config/env';
import type { PlaybackType } from '@/types/database';

/**
 * Gera um hash SHA-256 em hexadecimal usando Web Crypto API (com fallback seguro para ambientes de teste).
 */
export async function sha256Hex(input: string): Promise<string> {
  if (typeof globalThis.crypto?.subtle?.digest === 'function') {
    const data = new TextEncoder().encode(input);
    const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback determinístico apenas para runtimes sem SubtleCrypto
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  return (
    ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')).repeat(4)
  ).slice(0, 64);
}

/**
 * Remove caracteres perigosos em strings exibidas ou exportadas.
 */
export function sanitizeText(value: string, maxLength = 300): string {
  return value
    .replace(/[<>]/g, '')
    .replace(/javascript:/gi, '')
    .replace(/data:/gi, '')
    .trim()
    .slice(0, maxLength);
}

export function getTrustedEmbedDomains(extra: string[] = []): string[] {
  const combined = new Set<string>([
    ...DEFAULT_TRUSTED_EMBED_DOMAINS,
    ...envConfig.extraTrustedEmbedDomains,
    ...extra.map((d) => d.trim().toLowerCase()).filter(Boolean),
  ]);
  return Array.from(combined);
}

/**
 * Valida URLs de vídeo, bloqueando esquemas perigosos (javascript:, data:, vbscript:, file:)
 * e exigindo domínio confiável para players incorporados (embed).
 */
export function validateSourceUrl(
  rawUrl: string,
  playbackType: PlaybackType,
  extraTrustedDomains: string[] = []
): { valid: boolean; error?: string; normalizedUrl?: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'Informe a URL da fonte de vídeo.' };
  }

  // Permite caminhos locais relativos seguros (ex.: /media/cinehouse-demo.mp4)
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.includes('..')) {
      return { valid: false, error: 'Caminho relativo inválido.' };
    }
    if (playbackType === 'embed') {
      return { valid: false, error: 'Players embed exigem URL HTTPS de domínio confiável.' };
    }
    return { valid: true, normalizedUrl: trimmed };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'URL malformada.' };
  }

  if (parsed.protocol !== 'https:') {
    const isLocalHttp =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
    if (!isLocalHttp) {
      return { valid: false, error: 'Apenas URLs HTTPS seguras são permitidas.' };
    }
  }

  if (playbackType === 'embed') {
    const host = parsed.hostname.toLowerCase();
    const trusted = getTrustedEmbedDomains(extraTrustedDomains);
    const allowed = trusted.some((domain) => host === domain || host.endsWith(`.${domain}`));
    if (!allowed) {
      return {
        valid: false,
        error: `Domínio "${host}" não está na lista de players embed confiáveis.`,
      };
    }
  }

  return { valid: true, normalizedUrl: parsed.toString() };
}

/**
 * Redige tokens, senhas e chaves privadas antes de registrar mensagens técnicas.
 */
export function redactSensitiveText(input: string): string {
  return input
    .replace(/(bearer\s+)[a-z0-9\-._~+/]+=*/gi, '$1[REDACTED]')
    .replace(/(api_key|token|password|pin|secret)=([^&\s]+)/gi, '$1=[REDACTED]');
}

export function safeExternalUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  if (rawUrl.startsWith('/') && !rawUrl.startsWith('//')) return rawUrl;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function generateSecureToken(length = 24): string {
  const bytes = new Uint8Array(length);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function isValidEmail(email: string): boolean {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim());
}

export function isValidPin(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}
