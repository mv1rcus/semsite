import type { AiDesign, AiDesignInput } from './demo-design';
import { demoSector } from './demonstrations';

export const HERO_MODEL = '@cf/black-forest-labs/flux-1-schnell';
const MAX_JPEG_B64 = 400_000;
const CLAIM_WINDOW_MS = 3_600_000;
export const HERO_KEY = /^[a-f0-9]{64}$/;
const subjects = {
  food: 'an inviting table or kitchen with an authentic example of the cuisine',
  health: 'a calm, bright consultation room with no patients or medical claims',
  beauty: 'a refined treatment or styling space and tactile details',
  gym: 'a thoughtfully lit exercise space with appropriate equipment',
  law: 'a quiet editorial interior with restrained furnishings',
  pet: 'a dog in a clean, welcoming pet care environment',
  auto: 'a clean and organized automotive work space',
  services: 'a close-up of the tools, environment or subject that defines this business category',
};

export function isHeroJpeg(value: unknown): value is string {
  return typeof value === 'string' && value.length <= MAX_JPEG_B64 && value.length % 4 === 0 && /^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(value);
}

export async function generateHeroPhoto(input: AiDesignInput, design: AiDesign): Promise<string | null> {
  const account = process.env['SEMSITE_AI_ACCOUNT'];
  const token = process.env['SEMSITE_AI_TOKEN'];
  if (process.env['SEMSITE_AI_FREE_CONFIRMED'] !== 'true' || !account || !/^[a-f0-9]{32}$/.test(account) || !token) return null;
  const category = input.category.replace(/[^\p{L}\p{N}\s-]/gu, '').trim().slice(0, 72);
  const solar = /energia solar|fotovoltaic/i.test(`${input.name} ${category}`);
  const scene = solar
    ? 'a real photovoltaic farm at golden hour, a low sun above the horizon toward the right, long rows of dark indigo solar panels reflecting amber light, distant hills and a spacious sky'
    : subjects[demoSector(category)];
  const prompt = `Cinematic premium editorial stock photograph for a website hero: ${scene}. Business category in Brazilian Portuguese: ${JSON.stringify(category)}. Create a wide natural scene, keep visually quiet space below and to the left for website typography. Photographic, naturally lit, realistic materials, ${design.mode === 'dark' ? 'rich shadows' : 'soft daylight'}. No text, no logo, no watermark, no brand, no signage, no identifiable people. Illustrative setting only, not a specific real business.`;
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/${HERO_MODEL}`, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(20_000),
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, steps: 5 }),
  });
  if (!res.ok) return null;
  const body = await res.json() as { result?: { image?: unknown } };
  return isHeroJpeg(body.result?.image) ? body.result.image : null;
}

export async function getOrCreateHeroKey(input: AiDesignInput, design: AiDesign): Promise<string | undefined> {
  if (process.env['SEMSITE_AI_FREE_CONFIRMED'] !== 'true' || !process.env['SEMSITE_AI_TOKEN']) return;
  if (design.hero === 'editorial') return;
  try {
    const business = input.placeId || `${input.name}|${input.category}|${input.address ?? ''}`;
    const rawKey = `photo-v1|${business.toLocaleLowerCase('pt-BR').trim()}`;
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(rawKey));
    const key = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const table = supabaseAdmin.from('demo_hero_cache');
    const existing = await table.select('jpeg,claimed_at').eq('key', key).maybeSingle();
    if (existing.error) return;
    if (isHeroJpeg(existing.data?.jpeg)) return key;
    const now = new Date();
    const started = existing.data
      ? await table.update({ claimed_at: now.toISOString() }).eq('key', key).is('jpeg', null).lt('claimed_at', new Date(now.getTime() - CLAIM_WINDOW_MS).toISOString()).select('key').maybeSingle()
      : await table.insert({ key }).select('key').maybeSingle();
    // Unique key / conditional update: only one caller per business starts a job.
    if (started.error || !started.data) return;
    const photo = await generateHeroPhoto(input, design);
    if (!photo) return;
    const saved = await table.update({ jpeg: photo }).eq('key', key).select('key').maybeSingle();
    return !saved.error && saved.data ? key : undefined;
  } catch {
    return;
  }
}

export async function serveDemoHero(key: string): Promise<Response> {
  if (!HERO_KEY.test(key)) return new Response(null, { status: 404 });
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data } = await supabaseAdmin.from('demo_hero_cache').select('jpeg').eq('key', key).maybeSingle();
  if (!isHeroJpeg(data?.jpeg)) return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  const bytes = Uint8Array.from(atob(data.jpeg), c => c.charCodeAt(0));
  return new Response(bytes, { headers: {
    'Content-Type':'image/jpeg', 'Cache-Control':'public, max-age=86400, immutable', 'X-Content-Type-Options':'nosniff',
  } });
}
