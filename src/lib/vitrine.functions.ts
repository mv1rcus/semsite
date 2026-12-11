import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const promptSchema = z.object({ id: z.string().min(1).max(60), name: z.string().max(120).optional(), whatsapp: z.string().max(30).optional(), city: z.string().max(80).optional() });

/** Prompt do modelo: gerado so no servidor. */
export const getModelPrompt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => promptSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { getPremium } = await import("./premium-models");
    const m = getPremium(data.id);
    if (!m) throw new Error("Modelo não encontrado.");
    const { buildModelPrompt } = await import("./premium-prompt.server");
    return { prompt: buildModelPrompt(m, { ...(data.name ? { name: data.name } : {}), ...(data.whatsapp ? { whatsapp: data.whatsapp } : {}), ...(data.city ? { city: data.city } : {}) }) };
  });

/** Autoriza aplicar o modelo em um cliente (link personalizado, mensagem, etapa do cliente). */
export const authorizeModelUse = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().min(1).max(60) }).parse(d))
  .handler(async ({ data, context }) => {
    const { getPremium } = await import("./premium-models");
    if (!getPremium(data.id)) throw new Error("Modelo não encontrado.");
    return { ok: true as const };
  });

/** Galeria pública: a lista de modelos é aberta; ver o código e baixar continuam exigindo conta. */
export const listVitrine = createServerFn({ method: "GET" })
  .handler(async () => {
    const { PREMIUM_MODELS } = await import("./premium-models");
    return { models: PREMIUM_MODELS };
  });

/** Os htmls dos modelos ficam FORA do worker: blobs cifrados (gzip + AES-256-GCM) na branch `assets` do repo. So o servidor tem a chave. */
const BLOB_RAW = "https://raw.githubusercontent.com/mv1rcus/semsite/assets";
const BLOB_API = "https://api.github.com/repos/mv1rcus/semsite/contents";
async function loadModelHtml(id: string): Promise<string> {
  const secret = (process.env["MODEL_BLOB_KEY"] ?? "").trim();
  if (secret.length < 32) throw new Error("Código indisponível no momento.");
  // O repo é privado: com token vai pela API; sem token tenta o raw (repo público).
  const token = (process.env["MODEL_BLOB_GH_TOKEN"] ?? "").trim();
  const res = token
    ? await fetch(`${BLOB_API}/${encodeURIComponent(id)}.bin?ref=assets`, { headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github.raw+json", "User-Agent": "semsite-worker" } })
    : await fetch(`${BLOB_RAW}/${encodeURIComponent(id)}.bin`);
  if (!res.ok) throw new Error("Modelo não encontrado.");
  const buf = new Uint8Array(await res.arrayBuffer());
  const keyBytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  const key = await crypto.subtle.importKey("raw", keyBytes, "AES-GCM", false, ["decrypt"]);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: buf.slice(0, 12) }, key, buf.slice(12));
  return await new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
}


/** Codigo do modelo: um .html unico (JS, CSS e imagens dentro), montado no servidor e liberado para qualquer pessoa. */
export const getModelCode = createServerFn({ method: "POST" })
  .inputValidator((d) => promptSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { getPremium } = await import("./premium-models");
    const m = getPremium(data.id);
    if (!m) throw new Error("Modelo não encontrado.");
    const html = await loadModelHtml(data.id);
    const client = { ...(data.name ? { name: data.name } : {}), ...(data.whatsapp ? { whatsapp: data.whatsapp.replace(/\D/g, "") } : {}), ...(data.city ? { city: data.city } : {}) };
    const json = JSON.stringify(client).replace(/</g, "\\u003c");
    const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    return { html: html.replace("/*__SEMSITE_CLIENT__*/{}", () => json).replace("__SEMSITE_TITLE__", () => esc(data.name || m.name)), filename: `${m.id}.html` };
  });
