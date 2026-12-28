/**
 * Gera os arquivos enxutos do Serviço urgente (feed/<cidade>.json + feed/index.json)
 * a partir da varredura completa (cities/*.json.gz) no branch `audit` do
 * overture-br-municipios. Roda dentro do repo semsite (`node --import tsx
 * tools/build-feed.mts --data /caminho/do/checkout-audit`) para reaproveitar os
 * filtros de src/lib/site-audit.server.ts — mesma regra do worker, sem divergência.
 *
 * Saída por cidade: até 25 leads exibíveis no modo geral (ruins primeiro, depois
 * fora do ar, já sem manutenção/igreja/ONG/duplicata/anti-robô) MAIS todos os leads
 * "novos nesta semana", para o modo semanal nunca perder um negócio que piorou.
 * Se qualquer cidade falhar, o script sai com erro e nada é publicado (a base
 * anterior dos arquivos enxutos permanece).
 */
import { mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { feedLeadsOf, selectFeedLead } from '../src/lib/site-audit.server';

const FEED_SIZE = 25;

function arg(flag: string): string | undefined {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const dataDir = arg('--data') ?? 'data';
const outDir = arg('--out') ?? join(dataDir, 'feed');

type Manifest = {
  generatedAt: string | null;
  auditRunId?: string;
  expectedCities?: number;
  cities: Record<string, unknown>;
};
type City = Parameters<typeof feedLeadsOf>[0];

const manifest = JSON.parse(readFileSync(join(dataDir, 'manifest.json'), 'utf8')) as Manifest;
if (!manifest.generatedAt) throw new Error('manifest.json sem generatedAt');

// Só arquivos de município (7 dígitos) contam: cities/ também guarda a baseline
// semanal (_weekly-baseline.json.gz), que não é cidade e quebrava a contagem.
const ids = readdirSync(join(dataDir, 'cities')).filter((f) => /^\d{7}\.json\.gz$/.test(f)).map((f) => f.replace(/\.json\.gz$/, ''));
if (manifest.expectedCities && ids.length !== manifest.expectedCities) {
  throw new Error(`cidades no disco (${ids.length}) != expectedCities do manifesto (${manifest.expectedCities})`);
}

mkdirSync(outDir, { recursive: true });
const index: { generatedAt: string; auditRunId?: string; cities: Record<string, { leads: number }> } = {
  generatedAt: manifest.generatedAt,
  ...(manifest.auditRunId ? { auditRunId: manifest.auditRunId } : {}),
  cities: {},
};
let done = 0;
for (const id of ids) {
  const raw = readFileSync(join(dataDir, 'cities', `${id}.json.gz`));
  const city = JSON.parse(gunzipSync(raw).toString('utf8')) as City;
  if (city.id !== id) throw new Error(`arquivo ${id}.json.gz com id divergente: ${city.id}`);
  const general = feedLeadsOf(city, false).slice(0, FEED_SIZE);
  const weekly = city.leads.filter((l) => selectFeedLead(l, true));
  // Sem duplicar: novos da semana entram junto com o top geral, na frente.
  const seen = new Set(general.map((l) => l.id));
  const leads = [...weekly.filter((l) => !seen.has(l.id)), ...general];
  writeFileSync(join(outDir, `${id}.json`), JSON.stringify({
    id: city.id, name: city.name, uf: city.uf, checkedAt: city.checkedAt,
    ...(city.auditRunId ? { auditRunId: city.auditRunId } : {}),
    generatedAt: manifest.generatedAt,
    leads,
  }));
  index.cities[id] = { leads: leads.length };
  done++;
  if (done % 500 === 0) console.log(`${done}/${ids.length}`);
}
writeFileSync(join(outDir, 'index.json'), JSON.stringify(index));
console.log(`feed enxuto gerado: ${done} cidades, rodada ${manifest.generatedAt}`);
