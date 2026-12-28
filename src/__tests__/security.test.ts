import { describe, expect, it } from 'vitest';
import {
  isValidEmail,
  isValidPin,
  redactSensitiveText,
  sanitizeText,
  sha256Hex,
  validateSourceUrl,
} from '@/utils/security';

describe('segurança e validação', () => {
  it('rejeita URLs com esquemas perigosos (javascript:, data:, http externo)', () => {
    expect(validateSourceUrl('javascript:alert(1)', 'mp4').valid).toBe(false);
    expect(validateSourceUrl('data:text/html,<script>alert(1)</script>', 'mp4').valid).toBe(false);
    expect(validateSourceUrl('http://insecure.example.com/video.mp4', 'mp4').valid).toBe(false);
  });

  it('permite URLs HTTPS válidas e caminhos locais relativos seguros', () => {
    expect(validateSourceUrl('https://cdn.example.com/video.m3u8', 'hls').valid).toBe(true);
    expect(validateSourceUrl('/media/cinehouse-demo.mp4', 'mp4').valid).toBe(true);
    expect(validateSourceUrl('/../secret.env', 'mp4').valid).toBe(false);
  });

  it('restringe embeds a domínios confiáveis', () => {
    expect(validateSourceUrl('https://www.youtube-nocookie.com/embed/YE7VzlLtp-4', 'embed').valid).toBe(true);
    expect(validateSourceUrl('https://evil-embed.example.net/player', 'embed').valid).toBe(false);
    expect(
      validateSourceUrl('https://meu-servidor.familia.br/embed/1', 'embed', ['meu-servidor.familia.br']).valid
    ).toBe(true);
  });

  it('sanitiza XSS básico e redige segredos de logs', () => {
    expect(sanitizeText('<script>alert(1)</script>Cine')).toBe('scriptalert(1)/scriptCine');
    const redacted = redactSensitiveText('Authorization: Bearer abc.def.ghi api_key=123456');
    expect(redacted).not.toContain('abc.def.ghi');
    expect(redacted).not.toContain('123456');
  });

  it('valida e-mail, PIN e gera hash SHA-256 consistente', async () => {
    expect(isValidEmail('familia@cinehouse.local')).toBe(true);
    expect(isValidEmail('invalido')).toBe(false);
    expect(isValidPin('1234')).toBe(true);
    expect(isValidPin('12ab')).toBe(false);
    const h1 = await sha256Hex('token-teste');
    const h2 = await sha256Hex('token-teste');
    expect(h1).toBe(h2);
    expect(h1.length).toBeGreaterThanOrEqual(32);
  });
});
