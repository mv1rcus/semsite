import { afterEach, describe, expect, it, vi } from 'vitest';
import { fallbackDesign } from '@/lib/demo-design';
import { generateHeroPhoto, isHeroJpeg } from '@/lib/demo-hero.server';
const brief = { name: 'Negócio Solar', category: 'Energia solar', address: 'Endereço privado' };
const setup = () => {
  vi.stubEnv('SEMSITE_AI_ACCOUNT', 'a'.repeat(32));
  vi.stubEnv('SEMSITE_AI_TOKEN', 'test-only');
  vi.stubEnv('SEMSITE_AI_FREE_CONFIRMED', 'true');
};
const jpeg = '/9j/4AAQSkZJRg==';
afterEach(() => { vi.unstubAllEnvs();vi.unstubAllGlobals(); });

describe('foto ilustrativa da demo', () => {
  it('não chama inferência sem opt-in do plano gratuito', async () => {
    setup(); vi.stubEnv('SEMSITE_AI_FREE_CONFIRMED', 'false');
    const request = vi.fn(); vi.stubGlobal('fetch', request);
    expect(await generateHeroPhoto(brief, fallbackDesign(brief))).toBeNull();
    expect(request).not.toHaveBeenCalled();
  });
  it('envia a categoria e a direção visual, sem nome, endereço ou contatos do negócio', async () => {
    setup();
    const request = vi.fn(async (_url:string, _opts:RequestInit) => Response.json({ result: { image: jpeg } }));
    vi.stubGlobal('fetch', request);
    expect(await generateHeroPhoto(brief, fallbackDesign(brief))).toBe(jpeg);
    const opts = request.mock.calls[0]![1];
    expect(opts.body).toContain('photovoltaic');
    expect(opts.body).not.toContain(brief.address);
    expect(opts.body).not.toContain(brief.name);
    expect(opts.redirect).toBe('error');
  });
  it('recusa SVG, resposta inválida ou fora do limite de tamanho', () => {
    expect(isHeroJpeg(jpeg)).toBe(true);
    expect(isHeroJpeg('data:image/svg+xml,<svg></svg>')).toBe(false);
    expect(isHeroJpeg(`/9j/${'a'.repeat(1_400_000)}`)).toBe(false);
  });
});
