import { gunzipSync } from 'node:zlib';
import { z } from 'zod';
import { isPublicEntity } from './site-audit';

// Feed "Serviço urgente": lê a varredura semanal publicada pelo robô na branch
// `audit` do repositório de dados abertos. Só arquivos estáticos, sem banco nem API nova.
// OVERTURE_AUDIT_BASE existe para apontar uma branch de teste em previews.
const AUDIT_BASE = () => process.env['OVERTURE_AUDIT_BASE'] || 'https://raw.githubusercontent.com/mv1rcus/overture-br-municipios/audit/';

const auditSchema = z.object({
  score: z.number().nullable(),
  verdict: z.enum(['down', 'bad', 'ok', 'blocked']),
  reasons: z.array(z.string()).max(10),
  ms: z.number().nullable(),
  shot: z.string().regex(/^shots\/[\w/.-]+$/).nullable().optional(),
});
const cityFileSchema = z.object({
  id: z.string(), name: z.string(), uf: z.string(), checkedAt: z.string(),
  leads: z.array(z.object({
    id: z.string(), n: z.string(), cat: z.string().nullable(),
    phone: z.string().nullable(), address: z.string(), website: z.string(),
    cnpj: z.string().nullable().optional(), sit: z.string().nullable().optional(),
    nat: z.string().nullable().optional(), desde: z.string().nullable().optional(),
  }).extend({
    score: auditSchema.shape.score, verdict: auditSchema.shape.verdict,
    reasons: auditSchema.shape.reasons, ms: auditSchema.shape.ms, shot: auditSchema.shape.shot,
  })).max(200000),
});
const manifestSchema = z.object({
  release: z.string(), generatedAt: z.string().nullable(),
  totals: z.object({ sites: z.number(), down: z.number(), bad: z.number(), ok: z.number(), blocked: z.number() }),
  cities: z.record(z.string(), z.object({
    name: z.string(), uf: z.string(), sites: z.number(),
    down: z.number(), bad: z.number(), ok: z.number(), blocked: z.number(),
    worst: z.number().nullable(),
  })),
});

const MAX_COMPRESSED = 32 * 1024 * 1024;
const MAX_DECODED = 64 * 1024 * 1024;
const TTL = 30 * 60 * 1000;
const cache = new Map<string, { value: unknown; expires: number }>();
const pending = new Map<string, Promise<unknown>>();

async function bytes(url: string, max: number) {
  const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error('A varredura de sites está indisponível agora. Tente novamente em instantes.');
  if (Number(res.headers.get('content-length')) > max) throw new Error('Arquivo da varredura acima do limite seguro.');
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > max) throw new Error('Arquivo da varredura acima do limite seguro.');
  return buf;
}

async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key) as { value: T; expires: number } | undefined;
  if (hit && hit.expires > Date.now()) return hit.value;
  if (pending.has(key)) return pending.get(key) as Promise<T>;
  const job = (async () => {
    const value = await load();
    cache.set(key, { value, expires: Date.now() + TTL });
    return value;
  })().finally(() => pending.delete(key));
  pending.set(key, job);
  return job;
}

type AuditManifest = z.infer<typeof manifestSchema>;
type AuditCity = z.infer<typeof cityFileSchema>;

export function getAuditManifest(): Promise<AuditManifest> {
  return cached('manifest', async () => manifestSchema.parse(JSON.parse((await bytes(`${AUDIT_BASE()}manifest.json`, 4 * 1024 * 1024)).toString('utf8'))));
}

export function getAuditCity(id: string): Promise<AuditCity> {
  if (!/^\d{7}$/.test(id)) throw new Error('Cidade da varredura inválida.');
  return cached(`city:${id}`, async () => {
    const raw = await bytes(`${AUDIT_BASE()}cities/${id}.json.gz`, MAX_COMPRESSED);
    const decoded = raw[0] === 0x1f && raw[1] === 0x8b ? gunzipSync(raw, { maxOutputLength: MAX_DECODED }) : raw;
    if (decoded.length > MAX_DECODED) throw new Error('Arquivo da varredura acima do limite seguro.');
    return cityFileSchema.parse(JSON.parse(decoded.toString('utf8')));
  });
}

const MIN_BAD_LEADS = 3;
const FEED_SIZE = 18;

/** Escolhe uma cidade aleatória com peso nos piores quadros e devolve os piores sites dela. */
export async function discoveryFeed(exclude: string[]) {
  const manifest = await getAuditManifest();
  const seen = new Set(exclude);
  let candidates = Object.entries(manifest.cities).filter(([id, c]) => c.down + c.bad >= MIN_BAD_LEADS && !seen.has(id));
  if (!candidates.length) candidates = Object.entries(manifest.cities).filter(([, c]) => c.down + c.bad >= MIN_BAD_LEADS);
  if (!candidates.length) return { ready: false as const, totals: manifest.totals, generatedAt: manifest.generatedAt };
  // Peso maior para cidade com muito site ruim (negócio vivo), não só fora do ar.
  const weight = (c: AuditManifest['cities'][string]) => c.bad * 2 + c.down;
  const totalWeight = candidates.reduce((sum, [, c]) => sum + weight(c), 0);
  let pick = Math.random() * totalWeight;
  let chosen = candidates[0]!;
  for (const entry of candidates) {
    pick -= weight(entry[1]);
    if (pick <= 0) { chosen = entry; break; }
  }
  let [id, info] = chosen;
  let city = await getAuditCity(id);
  // Cidade dominada por órgãos públicos pode ficar sem leads depois do filtro: tenta a próxima.
  for (let attempt = 0; attempt < 3 && city.leads.filter((l) => !isPublicEntity(l) && (l.verdict === 'down' || l.verdict === 'bad')).length < MIN_BAD_LEADS; attempt++) {
    const rest = candidates.filter(([other]) => other !== id);
    if (!rest.length) break;
    [id, info] = rest[Math.floor(Math.random() * rest.length)]!;
    city = await getAuditCity(id);
  }
  const base = AUDIT_BASE();
  // Site ruim (negócio vivo) vem primeiro: quem tá fora do ar pode ser empresa
  // fechada, então a prioridade de abordagem é de quem tem site ruim funcionando.
  // Órgão público não é lead (governo não compra site): sai do feed.
  const business = city.leads.filter((l) => !isPublicEntity(l));
  const down = business.filter((l) => l.verdict === 'down' && l.score !== null);
  const bad = business.filter((l) => l.verdict === 'bad' && l.score !== null);
  // CNPJ BAIXADO = provável empresa fechada: vai pro fim da fila (Fase 3).
  const badAtivas = bad.filter((l) => l.sit !== 'B');
  const badBaixadas = bad.filter((l) => l.sit === 'B');
  const leads = [...badAtivas, ...badBaixadas, ...down].slice(0, FEED_SIZE)
    .map((l) => ({
      id: l.id, name: l.n, category: l.cat, phone: l.phone, address: l.address,
      website: l.website,
      cnpj: l.cnpj ?? null, sit: l.sit ?? null, desde: l.desde ?? null,
      shot: l.shot ? `${base}${l.shot}` : null,
      audit: { score: l.score, verdict: l.verdict, reasons: l.reasons, ms: l.ms, checkedAt: city.checkedAt },
    }));
  return {
    ready: true as const,
    city: { id, name: city.name, uf: city.uf },
    checkedAt: city.checkedAt,
    generatedAt: manifest.generatedAt,
    totals: manifest.totals,
    citiesCovered: Object.keys(manifest.cities).length,
    leads,
  };
}
