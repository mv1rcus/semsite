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
const runIdSchema = z.string().regex(/^\d+$/);
const dateSchema = z.iso.datetime();
const cityFileSchema = z.object({
  id: z.string(), name: z.string(), uf: z.string(), checkedAt: z.string(),
  auditRunId: runIdSchema.optional(),
  leads: z.array(z.object({
    id: z.string(), n: z.string(), cat: z.string().nullable(),
    phone: z.string().nullable(), address: z.string(), website: z.string(),
    cnpj: z.string().nullable().optional(),
    newThisWeek: z.literal(true).optional(),
    weeklyEvidence: z.enum(['http-404', 'http-410', 'tls-certificate', 'structural-quality']).optional(),
  }).extend({
    score: auditSchema.shape.score, verdict: auditSchema.shape.verdict,
    reasons: auditSchema.shape.reasons, ms: auditSchema.shape.ms, shot: auditSchema.shape.shot,
  })).max(200000),
});
const manifestSchema = z.object({
  release: z.string(), generatedAt: z.string().nullable(),
  auditRunId: runIdSchema.optional(),
  weeklyFormat: z.literal(1).optional(),
  expectedCities: z.number().int().positive().optional(),
  weeklyComparison: z.object({
    previousRunId: runIdSchema, previousGeneratedAt: dateSchema, comparedSites: z.number().int().positive(),
  }).nullish(),
  totals: z.object({ sites: z.number(), down: z.number(), bad: z.number(), ok: z.number(), blocked: z.number() }),
  cities: z.record(z.string(), z.object({
    name: z.string(), uf: z.string(), sites: z.number(),
    down: z.number(), bad: z.number(), ok: z.number(), blocked: z.number(),
    worst: z.number().nullable(), newThisWeek: z.number().int().nonnegative().optional(),
  })),
});

const MAX_COMPRESSED = 32 * 1024 * 1024;
const MAX_DECODED = 64 * 1024 * 1024;
// Plano Free do Workers mata o request se o parse estourar o limite de CPU: arquivo
// de cidade grande demais é pulado em vez de derrubar o feed inteiro (erro 1102).
const MAX_FEED_CITY_COMPRESSED = 2 * 1024 * 1024;
const OVERSIZED_TTL = 30 * 60 * 1000;
const oversizedCities = new Map<string, number>();
class CityTooLargeError extends Error {}
const TTL = 30 * 60 * 1000;
const cache = new Map<string, { value: unknown; expires: number }>();
const pending = new Map<string, Promise<unknown>>();
let nextSweep = 0;

async function bytes(url: string, max: number) {
  const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error('A varredura de sites está indisponível agora. Tente novamente em instantes.');
  if (Number(res.headers.get('content-length')) > max) throw new Error('Arquivo da varredura acima do limite seguro.');
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > max) throw new Error('Arquivo da varredura acima do limite seguro.');
  return buf;
}

async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const now = Date.now();
  if (now >= nextSweep) {
    for (const [k, entry] of cache) if (entry.expires <= now) cache.delete(k);
    nextSweep = now + TTL;
  }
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

export function getAuditCity(id: string, auditRunId?: string): Promise<AuditCity> {
  if (!/^\d{7}$/.test(id)) throw new Error('Cidade da varredura inválida.');
  return cached(`city:${id}:${auditRunId ?? "legacy"}`, async () => {
    const raw = await bytes(`${AUDIT_BASE()}cities/${id}.json.gz`, MAX_COMPRESSED);
    if (raw.length > MAX_FEED_CITY_COMPRESSED) throw new CityTooLargeError();
    const decoded = raw[0] === 0x1f && raw[1] === 0x8b ? gunzipSync(raw, { maxOutputLength: MAX_DECODED }) : raw;
    if (decoded.length > MAX_DECODED) throw new Error('Arquivo da varredura acima do limite seguro.');
    const city = cityFileSchema.parse(JSON.parse(decoded.toString('utf8')));
    // A CDN can serve different generations of the branch briefly after a publish.
    if (city.id !== id || (auditRunId && city.auditRunId !== auditRunId)) {
      throw new Error('A varredura está sendo atualizada. Tente novamente em instantes.');
    }
    return city;
  });
}

const MIN_BAD_LEADS = 3;
const FEED_SIZE = 20;
// Página em construção/manutenção/domínio estacionado não é lead: o dono já tá
// mexendo no site ou abandonou o endereço, então não entra na varredura exibida.
const MAINTENANCE_REASON = /construção|manutenção|estacionado/i;
// Igreja, ONG e serviço comunitário não compram site: não são lead de venda.
const NON_LEAD_CATS = new Set(['religious_organization', 'social_or_community_service']);
const NON_LEAD_NAME = /igreja|par[oó]quia|templo|congrega|minist[ée]rio|\bong\b|esp[íi]rita|evang[ée]lic|testemunhas de jeov[áa]|capela|mosteiro|convento/i;
// O robô marca quando o site bloqueou o teste (proteção anti-robô): sem auditoria real, não vira card.
const BLOCKED_REASON = /bloqueou o teste automático/;

type AuditLead = AuditCity['leads'][number];

/** Regra de exibição do feed: vale para o modo geral; o semanal exige evidência de novidade em cima dela. */
export function selectFeedLead(l: AuditLead, weekly = false): boolean {
  return !isPublicEntity(l)
    && !(l.cat && NON_LEAD_CATS.has(l.cat))
    && !NON_LEAD_NAME.test(l.n)
    && !l.reasons.some((r) => MAINTENANCE_REASON.test(r) || BLOCKED_REASON.test(r))
    && (l.verdict === 'down' || l.verdict === 'bad')
    && (!weekly || (l.newThisWeek === true && (l.verdict === 'down'
      ? l.weeklyEvidence === 'http-404' || l.weeklyEvidence === 'http-410'
      : l.weeklyEvidence === 'tls-certificate' || l.weeklyEvidence === 'structural-quality')));
}

/** Mesmo site em dois cadastros (filial, nome antigo) vira um card só. */
export function dedupeFeedLeads(leads: AuditLead[]): AuditLead[] {
  const seenHosts = new Set<string>();
  return leads.filter((l) => {
    const host = l.website.toLowerCase().replace(/^https?:\/\//, '').split('/')[0]!.replace(/^www\./, '');
    if (!host || seenHosts.has(host)) return false;
    seenHosts.add(host);
    return true;
  });
}

/** Leads exibíveis de uma cidade: ruins (negócio vivo) primeiro, fora do ar depois. */
export function feedLeadsOf(city: AuditCity, weekly: boolean): AuditLead[] {
  const business = dedupeFeedLeads(city.leads.filter((l) => selectFeedLead(l, weekly)));
  const down = business.filter((l) => l.verdict === 'down' && l.score !== null);
  const bad = business.filter((l) => l.verdict === 'bad' && l.score !== null);
  return [...bad, ...down];
}

// Arquivo enxuto pré-computado por cidade (feed/<id>.json): os piores leads já
// filtrados + todos os novos da semana, gerado no repositório da varredura. Com ele
// o worker não abre o arquivo completo da cidade (parse pesado que estourava o
// limite de CPU do plano Free, erro 1102 — principalmente nas metrópoles).
const feedFileSchema = z.object({
  id: z.string(), name: z.string(), uf: z.string(), checkedAt: z.string(),
  auditRunId: runIdSchema.optional(), generatedAt: z.string().optional(),
  leads: cityFileSchema.shape.leads,
});
const feedIndexSchema = z.object({
  generatedAt: z.string(), auditRunId: runIdSchema.optional(),
  cities: z.record(z.string(), z.object({ leads: z.number().int().nonnegative() })),
});

function getFeedIndex(): Promise<z.infer<typeof feedIndexSchema> | null> {
  return cached('feed-index', async () => {
    try {
      const res = await fetch(`${AUDIT_BASE()}feed/index.json`, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) return null;
      const parsed = feedIndexSchema.safeParse(await res.json());
      return parsed.success ? parsed.data : null;
    } catch { return null; }
  });
}

function getFeedCityFile(id: string): Promise<z.infer<typeof feedFileSchema> | null> {
  return cached(`feed-city:${id}`, async () => {
    try {
      const res = await fetch(`${AUDIT_BASE()}feed/${id}.json`, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) return null;
      const parsed = feedFileSchema.safeParse(await res.json());
      return parsed.success && parsed.data.id === id ? parsed.data : null;
    } catch { return null; }
  });
}

/** Escolhe uma cidade aleatória com peso nos piores quadros e devolve os piores sites dela.
 *  Com cityId (7 dígitos), força a cidade — usado em testes e links diretos. */
export async function discoveryFeed(exclude: string[], mode: 'all' | 'weekly' = 'all', cityId?: string) {
  const manifest = await getAuditManifest();
  const versionedRunId = manifest.weeklyFormat === 1 ? manifest.auditRunId : undefined;
  const weekly = mode === 'weekly';
  const comparison = manifest.weeklyComparison;
  const generatedAt = Date.parse(manifest.generatedAt ?? '');
  const age = Date.now() - generatedAt;
  const stats = { totals: manifest.totals, generatedAt: manifest.generatedAt };
  const inventory = Object.entries(manifest.cities);
  const hasRecentComparison = Boolean(versionedRunId && comparison && comparison.previousRunId !== versionedRunId
    && manifest.expectedCities === inventory.length && inventory.every(([, c]) => c.newThisWeek !== undefined)
    && Date.parse(comparison.previousGeneratedAt) < generatedAt && age >= 0 && age < 7 * 86400000);
  if (weekly && !hasRecentComparison) {
    return { ready: false as const, status: 'awaiting-comparison' as const, ...stats };
  }
  const eligible = inventory.filter(([, c]) => weekly
    ? (c.newThisWeek ?? 0) > 0
    : c.down + c.bad >= MIN_BAD_LEADS);
  const seen = new Set(exclude);
  let candidates = eligible.filter(([id]) => !seen.has(id));
  if (!candidates.length) candidates = eligible;
  if (!candidates.length && !cityId) return {
    ready: false as const, status: weekly ? 'weekly-empty' as const : 'not-ready' as const,
    previousGeneratedAt: weekly ? comparison?.previousGeneratedAt : undefined, ...stats,
  };
  // Peso maior para cidade com muito site ruim (negócio vivo), não só fora do ar.
  const weight = (c: AuditManifest['cities'][string]) => weekly ? (c.newThisWeek ?? 0) : c.bad * 2 + c.down;
  let chosen = candidates[0];
  if (cityId && manifest.cities[cityId]) {
    chosen = [cityId, manifest.cities[cityId]!];
  } else {
    const totalWeight = candidates.reduce((sum, [, c]) => sum + weight(c), 0);
    let pick = Math.random() * totalWeight;
    for (const entry of candidates) {
      pick -= weight(entry[1]);
      if (pick <= 0) { chosen = entry; break; }
    }
  }

  // Preferência: arquivo enxuto pré-computado da MESMA rodada publicada (feed/<id>.json,
  // poucos KB). Se a rodada não bate com o manifesto (rebuild em andamento ou saiu
  // incompleto), cai no arquivo cheio da cidade, com o limite de tamanho de segurança.
  const feedIndex = await getFeedIndex();
  const compactRound = feedIndex && feedIndex.generatedAt === manifest.generatedAt ? feedIndex : null;

  const attempted = new Set<string>();
  // Tenta uma cidade: arquivo grande demais ou geração trocada pula pra próxima;
  // falha de leitura na fonte sobe rápido, como antes.
  const tryCity = async (candidateId: string): Promise<AuditCity | null> => {
    attempted.add(candidateId);
    if (compactRound?.cities[candidateId]) {
      const compact = await getFeedCityFile(candidateId);
      if (compact && (!versionedRunId || !compact.auditRunId || compact.auditRunId === versionedRunId)) {
        return compact as AuditCity;
      }
    }
    const markedAt = oversizedCities.get(candidateId);
    if (markedAt && Date.now() - markedAt < OVERSIZED_TTL) return null;
    try {
      return await getAuditCity(candidateId, versionedRunId);
    } catch (e) {
      if (e instanceof CityTooLargeError) { oversizedCities.set(candidateId, Date.now()); return null; }
      if (e instanceof Error && e.message.includes('sendo atualizada')) return null;
      throw e;
    }
  };
  let [id] = chosen!;
  let city = await tryCity(id);
  // Cidade pulada ou sem leads depois do filtro: tenta a próxima (não quando a cidade foi forçada).
  for (let attempt = 0; !cityId && attempt < 6 && (!city || feedLeadsOf(city, weekly).length < (weekly ? 1 : MIN_BAD_LEADS)); attempt++) {
    const rest = candidates.filter(([other]) => !attempted.has(other));
    if (!rest.length) break;
    [id] = rest[Math.floor(Math.random() * rest.length)]!;
    city = await tryCity(id);
  }
  if (!city) throw new Error('Não foi possível carregar a varredura agora. Tente novamente em instantes.');
  const base = AUDIT_BASE();
  const canReportNewOutages = hasRecentComparison && city.auditRunId === versionedRunId;
  // Site ruim (negócio vivo) vem primeiro: quem tá fora do ar pode ser empresa
  // fechada, então a prioridade de abordagem é de quem tem site ruim funcionando.
  const leads = feedLeadsOf(city, weekly).slice(0, FEED_SIZE)
    .map((l) => ({
      id: l.id, name: l.n, category: l.cat, phone: l.phone, address: l.address,
      website: l.website,
      weeklyEvidence: weekly ? l.weeklyEvidence : undefined,
      newOutageStatus: (canReportNewOutages && l.newThisWeek === true && l.verdict === 'down')
        ? l.weeklyEvidence === 'http-404' ? 404 as const : l.weeklyEvidence === 'http-410' ? 410 as const : null
        : null,
      shot: l.shot ? `${base}${l.shot}` : null,
      audit: { score: l.score, verdict: l.verdict, reasons: l.reasons, ms: l.ms, checkedAt: city.checkedAt },
    }));
  return {
    ready: true as const,
    city: { id, name: city.name, uf: city.uf },
    checkedAt: city.checkedAt,
    canReportNewOutages,
    generatedAt: manifest.generatedAt,
    previousGeneratedAt: weekly ? comparison?.previousGeneratedAt : undefined,
    totals: manifest.totals,
    citiesCovered: Object.keys(manifest.cities).length,
    leads,
  };
}
