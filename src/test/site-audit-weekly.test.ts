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
  it('does not claim no changes without a recent comparison', async () => {
    const { discoveryFeed, fetch } = await mockedFeed({ newCount: 0 });
    expect(await discoveryFeed([], 'weekly')).toMatchObject({ ready: false, status: 'weekly-empty', previousGeneratedAt: previous });
    expect(fetch).toHaveBeenCalledTimes(1);
    vi.setSystemTime(new Date('2026-12-29T14:00:00Z'));
    expect(await discoveryFeed([], 'weekly')).toMatchObject({ ready: false, status: 'awaiting-comparison' });
  });
  it('rejects a different per-city generation instead of showing mismatched results', async () => {
    const { discoveryFeed } = await mockedFeed({ runMismatch: true });
    await expect(discoveryFeed([], 'weekly')).rejects.toThrow('A varredura está sendo atualizada');
  });
});
