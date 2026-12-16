import { createServerFn } from '@tanstack/react-start';
import { getRequestIP } from '@tanstack/react-start/server';
import { z } from 'zod';

// Visita ao site atual do negócio (modo site refeito): leitura dos dados públicos,
// detecção do formulário de contato e envio único confirmado pelo vendedor.
// Limites por IP por janela (melhor esforço por instância do worker).
const RATE_WINDOW_MS = 60 * 60 * 1000;
const rateBuckets = new Map<string, { count: number; reset: number }>();

function throttle(ip: string, action: string, max: number) {
  const now = Date.now();
  const key = `${action}:${ip}`;
  let bucket = rateBuckets.get(key);
  if (!bucket || bucket.reset <= now) {
    bucket = { count: 0, reset: now + RATE_WINDOW_MS };
    rateBuckets.set(key, bucket);
  }
  bucket.count += 1;
  if (bucket.count > max) {
    throw new Error('Muitas tentativas seguidas a partir desta conexão. Tente novamente em instantes.');
  }
}

const urlSchema = z.object({ url: z.string().trim().min(4).max(500) });

const publicError = (e: unknown, fallback: string) => {
  const message = e instanceof Error ? e.message : '';
  if (/^(Endereço|Este endereço|O site|A página|Não encontrei|O formulário)/.test(message)) return new Error(message);
  console.error('Site visit failed', e instanceof Error ? e.name : 'unknown');
  return new Error(fallback);
};

export const inspectOldSite = createServerFn({ method: 'POST' })
  .inputValidator((d) => urlSchema.parse(d))
  .handler(async ({ data }) => {
    throttle(getRequestIP({ xForwardedFor: true }) ?? 'desconhecido', 'read', 30);
    const { readOldSite } = await import('./site-visit.server');
    try {
      return { ok: true as const, profile: await readOldSite(data.url) };
    } catch (e) {
      throw publicError(e, 'Não foi possível ler o site agora. Tente novamente em instantes.');
    }
  });

export const inspectContactForm = createServerFn({ method: 'POST' })
  .inputValidator((d) => urlSchema.parse(d))
  .handler(async ({ data }) => {
    throttle(getRequestIP({ xForwardedFor: true }) ?? 'desconhecido', 'read', 30);
    const { readContactForm } = await import('./site-visit.server');
    try {
      const form = await readContactForm(data.url);
      return { ok: true as const, form: form ? { action: form.action, pageUrl: form.pageUrl, hasCaptcha: form.hasCaptcha, fields: form.fields.filter((f) => f.kind !== 'hidden').map((f) => ({ name: f.name, kind: f.kind })) } : null };
    } catch (e) {
      throw publicError(e, 'Não foi possível ler o site agora. Tente novamente em instantes.');
    }
  });

const submitSchema = z.object({
  url: z.string().trim().min(4).max(500),
  name: z.string().trim().max(160).optional(),
  email: z.string().trim().max(200).optional(),
  phone: z.string().trim().max(40).optional(),
  subject: z.string().trim().max(200).optional(),
  message: z.string().trim().min(10).max(2000),
});

export const submitContactForm = createServerFn({ method: 'POST' })
  .inputValidator((d) => submitSchema.parse(d))
  .handler(async ({ data }) => {
    throttle(getRequestIP({ xForwardedFor: true }) ?? 'desconhecido', 'send', 10);
    const { sendContactForm } = await import('./site-visit.server');
    try {
      const { sent } = await sendContactForm(data.url, {
        ...(data.name ? { name: data.name } : {}),
        ...(data.email ? { email: data.email } : {}),
        ...(data.phone ? { phone: data.phone } : {}),
        ...(data.subject ? { subject: data.subject } : {}),
        message: data.message,
      });
      if (!sent) throw new Error('O site recusou o envio. Copie a mensagem e envie pelo navegador.');
      return { ok: true as const };
    } catch (e) {
      throw publicError(e, 'Não foi possível enviar pelo formulário agora.');
    }
  });
