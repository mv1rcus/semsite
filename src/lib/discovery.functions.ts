import { createServerFn } from '@tanstack/react-start';
import { getRequestIP } from '@tanstack/react-start/server';
import { z } from 'zod';

// Feed público do "Serviço urgente": os dados vêm só da varredura semanal publicada
// em arquivo aberto. Limite por IP por janela (melhor esforço por instância do worker).
const RATE_WINDOW_MS = 60 * 60 * 1000;
const RATE_MAX = 120;
const rateBuckets = new Map<string, { count: number; reset: number }>();

function throttle(ip: string) {
  const now = Date.now();
  let bucket = rateBuckets.get(ip);
  if (!bucket || bucket.reset <= now) {
    bucket = { count: 0, reset: now + RATE_WINDOW_MS };
    rateBuckets.set(ip, bucket);
  }
  bucket.count += 1;
  if (bucket.count > RATE_MAX) {
    throw new Error('Muitas atualizações seguidas a partir desta conexão. Tente novamente em instantes.');
  }
}

const inputSchema = z.object({
  mode: z.enum(['all', 'weekly']).optional(),
  exclude: z.array(z.string().regex(/^\d{7}$/)).max(40).optional(),
  cityId: z.string().regex(/^\d{7}$/).optional(),
});

export const getDiscoveryFeed = createServerFn({ method: 'POST' })
  .inputValidator((d) => inputSchema.parse(d ?? {}))
  .handler(async ({ data }) => {
    throttle(getRequestIP({ xForwardedFor: true }) ?? 'desconhecido');
    const { discoveryFeed } = await import('./site-audit.server');
    try {
      return await discoveryFeed(data.exclude ?? [], data.mode, data.cityId);
    } catch (e) {
      const message = e instanceof Error ? e.message : '';
      if (/^(A varredura|Arquivo da varredura|Cidade da varredura)/.test(message)) throw new Error(message);
      console.error('Discovery feed failed', e instanceof Error ? e.name : 'unknown');
      throw new Error('Não foi possível carregar a varredura agora. Tente novamente em instantes.');
    }
  });
