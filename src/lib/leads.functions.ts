import { createServerFn } from '@tanstack/react-start';
import { getRequestIP } from '@tanstack/react-start/server';
import { searchInputSchema } from './leads';
export type { Lead } from './leads';

// A busca é pública (funciona sem conta): os dados vêm só da base aberta da Overture.
// A proteção contra abuso continua sendo o cursor assinado, preso à consulta e com validade,
// mais a validação de cidade e o limite de páginas por busca no cliente.
// Além disso há um limite de requisições por IP (janela fixa em memória do isolado do worker;
// é uma barreira de melhor esforço por instância, não global).
const ANON_USER = 'anon';

const RATE_WINDOW_MS = 60 * 60 * 1000;
const RATE_MAX_POINTS = 60; // busca nova custa 5, página extra custa 1
const RATE_COST_NEW = 5;
const RATE_COST_PAGE = 1;
const rateBuckets = new Map<string, { count: number; reset: number }>();

function throttle(ip: string, cost: number) {
  const now = Date.now();
  let bucket = rateBuckets.get(ip);
  if (!bucket || bucket.reset <= now) {
    bucket = { count: 0, reset: now + RATE_WINDOW_MS };
    rateBuckets.set(ip, bucket);
  }
  bucket.count += cost;
  if (bucket.count > RATE_MAX_POINTS) {
    throw new Error('Muitas buscas seguidas a partir desta conexão. Tente novamente em instantes.');
  }
}

export const searchLeads = createServerFn({ method: 'POST' })
  .inputValidator((d) => searchInputSchema.parse(d))
  .handler(async ({ data }) => {
    const { readCursor, searchOverture, checkCity } = await import('./overture-search.server');
    // Validate the signed, query-bound cursor before allowing a free extra page.
    const offset = readCursor(data.pageToken, data.category, data.city, ANON_USER);
    throttle(getRequestIP({ xForwardedFor: true }) ?? 'desconhecido', data.pageToken ? RATE_COST_PAGE : RATE_COST_NEW);
    // Cidade inválida não pode iniciar a busca.
    if (!data.pageToken) {
      try { await checkCity(data.city); }
      catch (e) { const m = e instanceof Error ? e.message : ''; if (/^(Não encontrei|Há mais)/.test(m)) throw new Error(m); }
    }
    try {
      const result = await searchOverture(data.category, data.city, offset, ANON_USER);
      return { ...result, searchesLeft: -1 };
    } catch (e) {
      const message = e instanceof Error ? e.message : '';
      if (/^(Não encontrei|Há mais|A base|Não foi possível ler|Arquivo de cidade|Essa cidade|Esse recorte|Muitas buscas)/.test(message)) throw new Error(message);
      console.error('Overture search failed', e instanceof Error ? e.name : 'unknown');
      throw new Error('Não foi possível concluir a busca na Overture agora. Tente novamente em instantes.');
    }
  });
