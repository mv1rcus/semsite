import { afterEach, describe, expect, it, vi } from 'vitest';

const id = '3136702';
const now = new Date('2026-12-20T14:00:00Z');
const latest = '2026-12-20T12:00:00Z';
const previous = '2026-12-13T12:00:00Z';
const stats = { sites: 6, down: 2, bad: 3, ok: 1, blocked: 0 };

function fixture(options: { legacy?: boolean; newCount?: number; runMismatch?: boolean; generatedAt?: string } = {}) {
  const newCount = options.newCount ?? 1;
  return vi.fn(async (input: string) => Response.json(input.endsWith('manifest.json') ? {
    release: 'fixture', auditRunId: '2', generatedAt: options.generatedAt ?? latest, totals: stats,
    ...(!options.legacy && { weeklyFormat: 1, expectedCities: 1, weeklyComparison: { previousRunId: '1', previousGeneratedAt: previous, comparedSites: 3 } }),
    cities: { [id]: { name: 'Juiz de Fora', uf: 'MG', worst: 5, ...stats, ...(!options.legacy && { newThisWeek: newCount }) } },
  } : {
    id, name: 'Juiz de Fora', uf: 'MG', checkedAt: latest,
    ...(!options.legacy && { auditRunId: options.runMismatch ? '1' : '2' }),
    leads: [
      { id: 'ovt:test', n: 'Oficina Modelo', cat: 'auto_repair', phone: null, address: '', website: 'https://model.example', score: 5, verdict: 'down', reasons: ['HTTP 404'], ms: 300,
        newThisWeek: true, weeklyEvidence: 'http-404' },
      { id: 'ovt:timeout', n: 'Livraria Modelo', cat: 'bookstore', phone: null, address: '', website: 'https://timeout.example', score: 0, verdict: 'down', reasons: ['Timeout'], ms: null },
    ],
  }));
}

async function mockedFeed(options?: Parameters<typeof fixture>[0]) {
  vi.resetModules();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(now);
  const fetch = fixture(options);
  vi.stubGlobal('fetch', fetch);
  return { fetch, discoveryFeed: (await import('../lib/site-audit.server')).discoveryFeed };
}

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('filtro semanal do Serviço urgente', () => {
  it('keeps the legacy feed working while waiting for eligible snapshots', async () => {
    const { discoveryFeed } = await mockedFeed({ legacy: true });
    expect(await discoveryFeed([], 'weekly')).toMatchObject({ ready: false, status: 'awaiting-comparison' });
    expect(await discoveryFeed([])).toMatchObject({ ready: true, leads: [{ id: 'ovt:test' }, { id: 'ovt:timeout' }] });
  });
  it('returns new leads only, even in a municipality with a single new site', async () => {
    const { discoveryFeed } = await mockedFeed();
    expect(await discoveryFeed([], 'weekly')).toMatchObject({ ready: true, previousGeneratedAt: previous, leads: [{ id: 'ovt:test', weeklyEvidence: 'http-404' }] });
  });
  it('exposes only evidence-backed new outages in the general feed', async () => {
    const { discoveryFeed } = await mockedFeed();
    expect(await discoveryFeed([])).toMatchObject({ ready: true, canReportNewOutages: true, leads: [
      { id: 'ovt:test', newOutageStatus: 404 },
      { id: 'ovt:timeout', newOutageStatus: null },
    ] });
  });
  it('does not report a new outage without a complete or fresh comparison', async () => {
    const first = await mockedFeed({ legacy: true });
    expect(await first.discoveryFeed([])).toMatchObject({ canReportNewOutages: false, leads: [{ newOutageStatus: null }, { newOutageStatus: null }] });
    const second = await mockedFeed();
    vi.setSystemTime(new Date('2026-12-29T14:00:00Z'));
    expect(await second.discoveryFeed([])).toMatchObject({ canReportNewOutages: false, leads: [{ newOutageStatus: null }, { newOutageStatus: null }] });
  });
  it('does not claim no changes without a recent comparison', async () => {
    const { discoveryFeed, fetch } = await mockedFeed({ newCount: 0 });
    expect(await discoveryFeed([], 'weekly')).toMatchObject({ ready: false, status: 'weekly-empty', previousGeneratedAt: previous });
    expect(fetch).toHaveBeenCalledTimes(1);
    vi.setSystemTime(new Date('2026-12-29T14:00:00Z'));
    expect(await discoveryFeed([], 'weekly')).toMatchObject({ ready: false, status: 'awaiting-comparison' });
  });

  it('exclui sites em manutenção ou construção do feed', async () => {
    const { discoveryFeed, fetch } = await mockedFeed({ legacy: true });
    (fetch as ReturnType<typeof vi.fn>).mockImplementation(async (input: string) => Response.json(input.endsWith('manifest.json') ? {
      release: 'fixture', generatedAt: latest, totals: stats,
      cities: { [id]: { name: 'Juiz de Fora', uf: 'MG', worst: 5, ...stats } },
    } : {
      id, name: 'Juiz de Fora', uf: 'MG', checkedAt: latest,
      leads: [
        { id: 'ovt:ok', n: 'Oficina Modelo', cat: 'auto_repair', phone: null, address: '', website: 'https://model.example', score: 5, verdict: 'down', reasons: ['HTTP 404'], ms: 300 },
        { id: 'ovt:manut', n: 'Loja Em Obras', cat: 'store', phone: null, address: '', website: 'https://obras.example', score: 4, verdict: 'bad', reasons: ['Página em construção, manutenção ou domínio estacionado.'], ms: 500 },
        { id: 'ovt:ok2', n: 'Livraria Modelo', cat: 'bookstore', phone: null, address: '', website: 'https://timeout.example', score: 0, verdict: 'down', reasons: ['Timeout'], ms: null },
      ],
    }));
    const feed = await discoveryFeed([]);
    expect(feed.ready && feed.leads.map((l) => l.id)).toEqual(['ovt:ok', 'ovt:ok2']);
  });

  it('remove igrejas/ONGs e duplicatas do mesmo site', async () => {
    const { discoveryFeed, fetch } = await mockedFeed({ legacy: true });
    (fetch as ReturnType<typeof vi.fn>).mockImplementation(async (input: string) => Response.json(input.endsWith('manifest.json') ? {
      release: 'fixture', generatedAt: latest, totals: stats,
      cities: { [id]: { name: 'Juiz de Fora', uf: 'MG', worst: 5, ...stats } },
    } : {
      id, name: 'Juiz de Fora', uf: 'MG', checkedAt: latest,
      leads: [
        { id: 'ovt:ok', n: 'Oficina Modelo', cat: 'auto_repair', phone: null, address: '', website: 'https://model.example', score: 5, verdict: 'down', reasons: ['HTTP 404'], ms: 300 },
        { id: 'ovt:igreja', n: 'Igreja Modelo', cat: 'religious_organization', phone: null, address: '', website: 'https://igreja.example', score: 3, verdict: 'down', reasons: ['HTTP 404'], ms: 200 },
        { id: 'ovt:dup', n: 'Oficina Modelo Filial', cat: 'auto_repair', phone: null, address: '', website: 'https://www.model.example/filial', score: 4, verdict: 'down', reasons: ['Timeout'], ms: null },
      ],
    }));
    const feed = await discoveryFeed([]);
    expect(feed.ready && feed.leads.map((l) => l.id)).toEqual(['ovt:ok']);
  });
  it('rejects a different per-city generation instead of showing mismatched results', async () => {
    const { discoveryFeed } = await mockedFeed({ runMismatch: true });
    await expect(discoveryFeed([], 'weekly')).rejects.toThrow('Não foi possível carregar a varredura agora');
  });


  it('usa o arquivo enxuto da mesma rodada sem baixar o arquivo cheio', async () => {
    const { discoveryFeed, fetch } = await mockedFeed({ legacy: true });
    (fetch as ReturnType<typeof vi.fn>).mockImplementation(async (input: string) => {
      if (input.endsWith('feed/index.json')) return Response.json({ generatedAt: latest, cities: { [id]: { leads: 1 } } });
      if (input.includes(`feed/${id}.json`)) return Response.json({
        id, name: 'Juiz de Fora', uf: 'MG', checkedAt: latest, generatedAt: latest,
        leads: [
          { id: 'ovt:x', n: 'X', cat: 'auto_repair', phone: null, address: '', website: 'https://x.example', score: 2, verdict: 'bad', reasons: ['Lento'], ms: 900 },
        ],
      });
      if (input.endsWith('manifest.json')) return Response.json({
        release: 'fixture', generatedAt: latest, totals: stats,
        cities: { [id]: { name: 'Juiz de Fora', uf: 'MG', worst: 5, ...stats } },
      });
      throw new Error('não devia baixar o arquivo cheio da cidade');
    });
    const feed = await discoveryFeed([]);
    expect(feed.ready && feed.leads.map((l) => l.id)).toEqual(['ovt:x']);
  });
  it('pula cidade com arquivo grande demais em vez de derrubar o feed', async () => {
    const { discoveryFeed, fetch } = await mockedFeed({ legacy: true });
    const big = Buffer.alloc(2 * 1024 * 1024 + 10, 1);
    (fetch as ReturnType<typeof vi.fn>).mockImplementation(async (input: string) => {
      if (input.endsWith('manifest.json')) return Response.json({
        release: 'fixture', generatedAt: latest, totals: stats,
        cities: {
          '1111111': { name: 'Metrópole', uf: 'SP', worst: 1, ...stats, bad: 99, down: 99 },
          [id]: { name: 'Juiz de Fora', uf: 'MG', worst: 5, ...stats },
        },
      });
      if (input.includes('1111111')) return new Response(new Uint8Array(big));
      return Response.json({
        id, name: 'Juiz de Fora', uf: 'MG', checkedAt: latest,
        leads: [
          { id: 'ovt:a', n: 'A', cat: 'auto_repair', phone: null, address: '', website: 'https://a.example', score: 5, verdict: 'down', reasons: ['HTTP 404'], ms: 300 },
          { id: 'ovt:b', n: 'B', cat: 'bakery', phone: null, address: '', website: 'https://b.example', score: 4, verdict: 'bad', reasons: ['Lento'], ms: 500 },
          { id: 'ovt:c', n: 'C', cat: 'pet', phone: null, address: '', website: 'https://c.example', score: 3, verdict: 'bad', reasons: ['Sem HTTPS'], ms: 400 },
        ],
      });
    });
    // A cidade grande tem peso muito maior (bad*2+down), então é sorteada primeiro.
    const feed = await discoveryFeed([]);
    expect(feed.ready && feed.city.id).toBe(id);
    expect(feed.ready && feed.leads.length).toBe(3);
  });
});
