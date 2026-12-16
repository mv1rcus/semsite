// Visita ao site atual do negócio (modo site refeito): lê a página, extrai os
// dados públicos para a versão nova e encontra/envia o formulário de contato.
// Tudo melhor esforço, uma ação por clique do vendedor, nunca em massa.

const MAX_PAGE_BYTES = 1_500_000;
const FETCH_TIMEOUT_MS = 15000;
const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

// Anti-SSRF: só http/https, sem IP privado, localhost ou porta fora 80/443.
const PRIVATE_HOST_RE =
  /^(?:localhost|0\.|10\.|127\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.|192\.168\.|\[?::1\]?|\[?fe80)|\.(?:local|internal|lan|corp)$/i;

export function publicHttpUrl(raw: string): URL {
  let url: URL;
  try {
    const text = raw.trim();
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    throw new Error("Endereço do site inválido.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("Endereço do site inválido.");
  if (url.username || url.password) throw new Error("Endereço do site inválido.");
  if (PRIVATE_HOST_RE.test(url.hostname)) throw new Error("Este endereço não pode ser visitado.");
  if (url.port && url.port !== "80" && url.port !== "443") throw new Error("Este endereço não pode ser visitado.");
  return url;
}

async function fetchPage(url: URL): Promise<{ html: string; finalUrl: URL }> {
  const res = await fetch(url, {
    redirect: "follow",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: { "User-Agent": BROWSER_UA, Accept: "text/html,application/xhtml+xml", "Accept-Language": "pt-BR,pt;q=0.9" },
  });
  if (!res.ok) throw new Error("O site não respondeu agora.");
  const finalUrl = publicHttpUrl(res.url || url.href);
  const type = res.headers.get("content-type") ?? "";
  if (type && !/text\/html|application\/xhtml/i.test(type)) throw new Error("A página não é um site comum.");
  const reader = res.body?.getReader();
  if (!reader) return { html: await res.text(), finalUrl };
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_PAGE_BYTES) break;
    chunks.push(value);
  }
  try { await reader.cancel(); } catch { /* conexão já encerrada */ }
  const merged = new Uint8Array(chunks.reduce((n, c) => n + c.byteLength, 0));
  let offset = 0;
  for (const c of chunks) { merged.set(c, offset); offset += c.byteLength; }
  return { html: new TextDecoder("utf-8").decode(merged), finalUrl };
}

// ---------- leitura de HTML simples (sem dependência nova) ----------

function attr(tag: string, name: string): string | null {
  const m = new RegExp(`${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(tag);
  return m ? (m[1] ?? m[2] ?? m[3] ?? "") : null;
}

function decodeEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
}

function stripTags(html: string): string {
  return decodeEntities(
    html
      .replace(/<script\b[\s\S]*?<\/script\s*>/gi, " ")
      .replace(/<style\b[\s\S]*?<\/style\s*>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  ).replace(/\s+/g, " ").trim();
}

const CAPTCHA_RE = /g-recaptcha|h-captcha|hcaptcha|cf-turnstile|turnstile|data-sitekey|recaptcha/i;

// ---------- perfil do site antigo (dados reais para a versão nova) ----------

export type OldSiteProfile = {
  url: string;
  title: string | null;
  description: string | null;
  phones: string[];
  emails: string[];
  services: string[];
};

const PHONE_RE = /(?:\+?55[\s.-]?)?\(?\d{2}\)?[\s.-]?9?\d{4}[\s.-]?\d{4}/g;
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const SKIP_HEADING_RE =
  /^(home|in[ií]cio|menu|contato|fale conosco|sobre|quem somos|blog|login|entrar|cadastr|pol[ií]tica|termos|privacidade|whatsapp|telefone|ligue|endere[cç]o|mapa|redes sociais|siga|compartilhe|leia mais|saiba mais|ver mais|todos|all|buscar|pesquisar|©|copyright)/i;

export function parseOldSiteProfile(html: string, finalUrl: URL): OldSiteProfile {
  const title = stripTags(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "") || null;
  const metaDesc =
    attr(/<meta[^>]*name\s*=\s*["']description["'][^>]*>/i.exec(html)?.[0] ?? "", "content") ??
    attr(/<meta[^>]*property\s*=\s*["']og:description["'][^>]*>/i.exec(html)?.[0] ?? "", "content");
  const description = metaDesc ? decodeEntities(metaDesc).replace(/\s+/g, " ").trim().slice(0, 400) : null;

  const text = stripTags(html);
  const phones = [...new Set((text.match(PHONE_RE) ?? []).map((p) => p.replace(/\s+/g, " ").trim()).filter((p) => p.replace(/\D/g, "").length >= 10))].slice(0, 4);
  const emails = [...new Set(text.match(EMAIL_RE) ?? [])].filter((e) => !/\.(png|jpe?g|gif|webp|svg)$/i.test(e)).slice(0, 4);

  // Serviços: títulos (h2/h3), itens de menu e bullets que pareçam ofertas do negócio.
  const candidates: string[] = [];
  const push = (raw: string) => {
    const t = stripTags(raw);
    if (t.length < 3 || t.length > 60) return;
    if (SKIP_HEADING_RE.test(t)) return;
    if ((t.match(/\d{3,}/) ?? []).length > 1) return;
    candidates.push(t);
  };
  for (const m of html.matchAll(/<h[23]\b[^>]*>([\s\S]*?)<\/h[23]>/gi)) push(m[1] ?? "");
  for (const m of html.matchAll(/<nav\b[^>]*>([\s\S]*?)<\/nav>/gi)) {
    for (const a of (m[1] ?? "").matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)) push(a[1] ?? "");
  }
  if (candidates.length < 3) {
    for (const m of html.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)) push(m[1] ?? "");
  }
  const seen = new Set<string>();
  const services: string[] = [];
  for (const c of candidates) {
    const key = c.toLocaleLowerCase("pt-BR");
    if (seen.has(key)) continue;
    seen.add(key);
    services.push(c);
    if (services.length >= 12) break;
  }
  return { url: finalUrl.href, title: title?.slice(0, 160) ?? null, description, phones, emails, services };
}

export async function readOldSite(rawUrl: string): Promise<OldSiteProfile> {
  const url = publicHttpUrl(rawUrl);
  const { html, finalUrl } = await fetchPage(url);
  return parseOldSiteProfile(html, finalUrl);
}

// ---------- formulário de contato ----------

export type ContactFormField = { name: string; kind: "hidden" | "text" | "email" | "tel" | "textarea" | "other"; value?: string };
export type ContactForm = { pageUrl: string; action: string; fields: ContactFormField[]; hasCaptcha: boolean };

const NAME_RE = /nome|^name$|your-?name|seu-?nome/i;
const MAIL_RE = /e-?mail|mail/i;
const TEL_RE = /telefone|fone|phone|celular|whats|tel$/i;
const MSG_RE = /mensagem|message|coment[aá]rio|comment|texto|dúvida|duvida|pedido/i;
const SUBJECT_RE = /assunto|subject/i;

export function findContactForm(html: string, pageUrl: URL): ContactForm | null {
  const forms = html.match(/<form\b[^>]*>[\s\S]*?<\/form\s*>/gi) ?? [];
  let best: { score: number; form: ContactForm } | null = null;
  for (const formHtml of forms) {
    const openTag = /<form\b[^>]*>/i.exec(formHtml)?.[0] ?? "";
    const method = (attr(openTag, "method") ?? "get").toLowerCase();
    if (method !== "post") continue;
    let action: URL;
    try {
      action = publicHttpUrl(new URL(attr(openTag, "action") ?? pageUrl.href, pageUrl).href);
    } catch {
      continue;
    }
    // Só publica no próprio site: nunca vira relé para formulário de terceiro.
    if (action.hostname !== pageUrl.hostname) continue;
    const fields: ContactFormField[] = [];
    for (const m of formHtml.matchAll(/<(input|textarea)\b[^>]*>/gi)) {
      const tag = m[0] ?? "";
      const name = attr(tag, "name");
      if (!name) continue;
      const type = (attr(tag, "type") ?? (m[1]?.toLowerCase() === "textarea" ? "textarea" : "text")).toLowerCase();
      if (["submit", "button", "image", "reset", "file", "checkbox", "radio", "password"].includes(type)) continue;
      if (type === "hidden") fields.push({ name, kind: "hidden", value: attr(tag, "value") ?? "" });
      else if (type === "textarea") fields.push({ name, kind: "textarea" });
      else if (type === "email") fields.push({ name, kind: "email" });
      else if (type === "tel") fields.push({ name, kind: "tel" });
      else if (MAIL_RE.test(name)) fields.push({ name, kind: "email" });
      else if (TEL_RE.test(name)) fields.push({ name, kind: "tel" });
      else if (MSG_RE.test(name)) fields.push({ name, kind: "textarea" });
      else fields.push({ name, kind: /text|search|url|number/.test(type) ? "text" : "other" });
    }
    if (!fields.some((f) => f.kind === "textarea")) continue;
    let score = 2;
    if (fields.some((f) => f.kind === "email")) score += 2;
    if (fields.some((f) => f.kind !== "hidden" && NAME_RE.test(f.name))) score += 1;
    if (MSG_RE.test(fields.find((f) => f.kind === "textarea")?.name ?? "")) score += 1;
    if (fields.some((f) => f.kind !== "hidden" && SUBJECT_RE.test(f.name))) score += 1;
    const hasCaptcha = CAPTCHA_RE.test(formHtml);
    const form: ContactForm = { pageUrl: pageUrl.href, action: action.href, fields, hasCaptcha };
    if (!best || score > best.score) best = { score, form };
  }
  return best?.form ?? null;
}

export type ContactFormValues = { name?: string; email?: string; phone?: string; subject?: string; message: string };

export function buildFormBody(form: ContactForm, values: ContactFormValues): URLSearchParams {
  const body = new URLSearchParams();
  for (const field of form.fields) {
    if (field.kind === "hidden") { body.append(field.name, field.value ?? ""); continue; }
    if (field.kind === "email") { body.append(field.name, values.email ?? ""); continue; }
    if (field.kind === "tel") { body.append(field.name, values.phone ?? ""); continue; }
    if (field.kind === "textarea") { body.append(field.name, values.message); continue; }
    if (NAME_RE.test(field.name)) { body.append(field.name, values.name ?? ""); continue; }
    if (SUBJECT_RE.test(field.name)) { body.append(field.name, values.subject ?? "Proposta de site novo"); continue; }
    body.append(field.name, "");
  }
  return body;
}

export async function readContactForm(rawUrl: string): Promise<ContactForm | null> {
  const url = publicHttpUrl(rawUrl);
  const { html, finalUrl } = await fetchPage(url);
  return findContactForm(html, finalUrl);
}

export async function sendContactForm(rawUrl: string, values: ContactFormValues): Promise<{ sent: boolean }> {
  const form = await readContactForm(rawUrl);
  if (!form) throw new Error("Não encontrei um formulário de contato utilizável neste site.");
  if (form.hasCaptcha) throw new Error("O formulário tem proteção anti-robô. Copie a mensagem e envie pelo navegador.");
  const body = buildFormBody(form, values);
  const res = await fetch(form.action, {
    method: "POST",
    redirect: "follow",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: { "User-Agent": BROWSER_UA, "Content-Type": "application/x-www-form-urlencoded", Accept: "text/html,*/*" },
    body,
  });
  return { sent: res.status >= 200 && res.status < 400 };
}
