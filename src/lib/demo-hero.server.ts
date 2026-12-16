import { runWorkersAi, workersAiEnabled } from "./workers-ai.server";
import type { AiDesign, AiDesignInput } from './demo-design';
import { demoSector } from './demonstrations';

export const HERO_MODEL = '@cf/black-forest-labs/flux-1-schnell';
const MAX_JPEG_B64 = 1_400_000;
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
  if (!workersAiEnabled()) return null;
  const category = input.category.replace(/[^\p{L}\p{N}\s-]/gu, '').trim().slice(0, 72);
  const solar = /energia solar|fotovoltaic/i.test(`${input.name} ${category}`);
  const scene = solar
    ? 'a real photovoltaic farm at golden hour, a low sun above the horizon toward the right, long rows of dark indigo solar panels reflecting amber light, distant hills and a spacious sky'
    : subjects[demoSector(category)];
  const prompt = `Cinematic premium editorial stock photograph for a website hero: ${scene}. Business category in Brazilian Portuguese: ${JSON.stringify(category)}. Create a wide natural scene, keep visually quiet space below and to the left for website typography. Photographic, naturally lit, realistic materials, ${design.mode === 'dark' ? 'rich shadows' : 'soft daylight'}. No text, no logo, no watermark, no brand, no signage, no identifiable people. Illustrative setting only, not a specific real business.`;
  const result = await runWorkersAi(HERO_MODEL, { prompt, steps: 5 }, 20_000) as { image?: unknown } | null;
  return isHeroJpeg(result?.image) ? result.image : null;
}

export async function getOrCreateHeroKey(input: AiDesignInput, design: AiDesign): Promise<string | undefined> {
  if (!workersAiEnabled()) return;
  if (design.hero === 'editorial') return;
  try {
    const business = input.placeId || `${input.name}|${input.category}|${input.address ?? ''}`;
    const rawKey = `photo-v1|${business.toLocaleLowerCase('pt-BR').trim()}`;
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(rawKey));
    const key = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const table = supabaseAdmin.from('demo_hero_cache');
    const existing = await table.select('ready,claimed_at').eq('key', key).maybeSingle();
    if (existing.error) return;
    if (existing.data?.ready) return key;
    const now = new Date();
    const started = existing.data
      ? await table.update({ claimed_at: now.toISOString() }).eq('key', key).eq('ready', false).lt('claimed_at', new Date(now.getTime() - CLAIM_WINDOW_MS).toISOString()).select('key').maybeSingle()
      : await table.insert({ key }).select('key').maybeSingle();
    // Unique key / conditional update: only one caller per business starts a job.
    if (started.error || !started.data) return;
    const photo = await generateHeroPhoto(input, design);
    if (!photo) return;
    const storage = supabaseAdmin.storage.from('demo-hero');
    const bytes = Uint8Array.from(atob(photo), c => c.charCodeAt(0));
    const upload = await storage.upload(`${key}.jpg`, bytes, { contentType: 'image/jpeg', upsert: true, cacheControl: '86400' });
    if (upload.error) return;
    const saved = await table.update({ ready: true }).eq('key', key).select('key').maybeSingle();
    return !saved.error && saved.data ? key : undefined;
  } catch {
    return;
  }
}

export async function serveDemoHero(key: string): Promise<Response> {
  if (!HERO_KEY.test(key)) return new Response(null, { status: 404 });
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data } = await supabaseAdmin.storage.from('demo-hero').download(`${key}.jpg`);
  if (!data || data.type !== 'image/jpeg') return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  return new Response(data, { headers: {
    'Content-Type':'image/jpeg', 'Cache-Control':'public, max-age=86400, immutable', 'X-Content-Type-Options':'nosniff',
  } });
}
