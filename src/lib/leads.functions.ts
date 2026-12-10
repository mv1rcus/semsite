import { createServerFn } from '@tanstack/react-start';
import { searchInputSchema } from './leads';
export type { Lead } from './leads';

// A busca é pública (funciona sem conta): os dados vêm só da base aberta da Overture.
// A proteção contra abuso continua sendo o cursor assinado, preso à consulta e com validade,
// mais a validação de cidade e o limite de páginas por busca no cliente.
const ANON_USER = 'anon';

export const searchLeads = createServerFn({ method: 'POST' })
  .inputValidator((d) => searchInputSchema.parse(d))
  .handler(async ({ data }) => {
    const { readCursor, searchOverture, checkCity } = await import('./overture-search.server');
    // Validate the signed, query-bound cursor before allowing a free extra page.
    const offset = readCursor(data.pageToken, data.category, data.city, ANON_USER);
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
      if (/^(Não encontrei|Há mais|A base|Não foi possível ler|Arquivo de cidade|Essa cidade|Esse recorte)/.test(message)) throw new Error(message);
      console.error('Overture search failed', e instanceof Error ? e.name : 'unknown');
      throw new Error('Não foi possível concluir a busca na Overture agora. Tente novamente em instantes.');
    }
  });
