import { z } from "zod";
import type { Lead } from "./leads";
import { detectNiche } from "./business-niche";
import { SECTOR_HEADLINE, type Sector } from "./demo-catalog";
export const demoSchema = z.object({
  name: z.string().trim().min(2).max(160), category: z.string().trim().min(2).max(120),
  address: z.string().trim().max(400), phone: z.string().trim().max(40),
  headline: z.string().trim().min(2).max(200), description: z.string().trim().min(2).max(1000),
  placeId: z.string().regex(/^[A-Za-z0-9_-]{5,300}$/).optional(),
  expiresInDays: z.number().int().min(1).max(365).optional(),
  /** Serviços reais colhidos do site atual do negócio (modo site refeito). Sem eles, a demo usa o catálogo ilustrativo do ramo. */
  services: z.array(z.string().trim().min(2).max(80)).max(12).optional(),
});
export type GoogleReview = { author: string; rating: number; text: string; when: string };
export type DemoGoogle = { google_rating?: number | null; google_rating_count?: number | null; google_reviews?: unknown };
export type Demonstration = z.infer<typeof demoSchema>;
export function demonstrationSlug(name: string) {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70).replace(/-$/g, "") || "meu-negocio";
}
export function demonstrationCode(id: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new Error("Identificador inválido.");
  const bytes = id.replace(/-/g, "").match(/.{2}/g) ?? [];
  return btoa(bytes.map(byte => String.fromCharCode(parseInt(byte, 16))).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function demonstrationId(code: string): string | null {
  if (!/^[A-Za-z0-9_-]{22}$/.test(code)) return null;
  try {
    const bytes = atob(code.replace(/-/g, "+").replace(/_/g, "/") + "==");
    const hex = Array.from(bytes, byte => byte.charCodeAt(0).toString(16).padStart(2, "0")).join("");
    const id = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    return demonstrationCode(id) === code ? id : null;
  } catch { return null; }
}
export const DEMO_SLUG_RE = /^[a-z0-9]{1,40}demo\d*$/;
export function demonstrationLink(id: string, origin: string, name?: string, slug?: string | null) {
  const url = new URL(origin);
  const path = slug && DEMO_SLUG_RE.test(slug) ? `/${slug}` : name ? `/site/${demonstrationSlug(name)}/${demonstrationCode(id)}` : `/demo/${encodeURIComponent(id)}`;
  return `${url.origin}${path}`;
}
const ws = (re: RegExp) => new RegExp(`\\b(?:${re.source})`, re.flags);
export function demoSector(category: string): Sector {
  const c = category.toLocaleLowerCase("pt-BR");
  if (ws(/auto ?escola|cfc/).test(c)) return "services";
  if (ws(/academ|gym|crossfit|pilates|muscula|fitness/).test(c)) return "gym";
  if (ws(/copiador|gr[aá]fic/).test(c)) return "services";
  if (ws(/advoga|jurídic|juridic|direito/).test(c)) return "law";
  if (ws(/pet\b|petshop|pet shop|veterin|banho e tosa/).test(c)) return "pet";
  if (ws(/oficina|mecân|mecan|auto(?! ?escola)|funilar|pneu|lava ?jato|lava ?car|lavagem/).test(c)) return "auto";
  if (ws(/dent|clín|clinic|saúde|fisi|médic|odonto|psic/).test(c)) return "health";
  if (ws(/barb|beleza|salão|salao|estét|manicure|cabele/).test(c)) return "beauty";
  if (ws(/restaur|padar|caf[eé]|lanch|pizz|hamb|a[çc]a[ií]|sorvet|gelat|churrasc|marmit|espet|buffet|doce|confeit|comida|bar\b/).test(c)) return "food";
  return "services";
}

/** Frase de benefício por setor para o subtítulo da demo (substitui o texto genérico antigo). */
export const SECTOR_TAGLINE: Record<Sector, (name: string) => string> = {
  food: (n) => `${n}: cardápio completo com preços, pedido pelo WhatsApp e entrega quentinha ou retirada no balcão.`,
  health: (n) => `${n}: agende sua avaliação pelo WhatsApp. Tratamentos, horários e resposta rápida em um só lugar.`,
  beauty: (n) => `${n}: reserve seu horário pelo WhatsApp. Procedimentos, preços e disponibilidade em um só lugar.`,
  gym: (n) => `${n}: planos, modalidades e aulas com acompanhamento. Comece pelo WhatsApp.`,
  law: (n) => `${n}: orientação clara e atendimento pelo WhatsApp. Primeira conversa sem compromisso.`,
  pet: (n) => `${n}: banho, tosa e cuidados com agendamento fácil pelo WhatsApp.`,
  auto: (n) => `${n}: diagnóstico honesto e preço combinado antes do serviço. Agende pelo WhatsApp.`,
  services: (n) => `${n}: orçamento grátis e resposta no mesmo dia. Serviços e preços em um só lugar.`,
};

/** Reconhece o subtítulo genérico gerado antes desta melhoria (demos antigas salvas com ele). */
export const GENERIC_DESCRIPTION_RE = /^Conheça .{2,160}?\. Informações sobre .+ em um só lugar\./;

/** Descrição exibida na demo: usa a salva quando é específica; senão gera a frase de benefício do setor. */
export function demoDescription(name: string, sector: Sector, stored?: string | null): string {
  const s = (stored ?? "").trim();
  return s && !GENERIC_DESCRIPTION_RE.test(s) ? s : SECTOR_TAGLINE[sector](name);
}

export function draftForClient(lead: Lead, query?: string): Demonstration {
  const category = detectNiche(lead.name, lead.category, query);
  const sector = demoSector(category);
  return { name: lead.name, category, address: lead.address, phone: lead.intlPhone || lead.phone || "",
    headline: SECTOR_HEADLINE[sector], ...(/^[A-Za-z0-9_-]{5,300}$/.test(lead.id) ? { placeId: lead.id } : {}),
    description: SECTOR_TAGLINE[sector](lead.name) };
}
export function demoPhoneLink(phone: string) {
  const digits = phone.replace(/\D/g, "");
  const local = digits.startsWith("55") && digits.length >= 12 ? digits.slice(2) : digits;
  // 2 dígitos de DDD + 8 (fixo) ou 9 (celular). O formato não confirma cadastro no WhatsApp.
  return /^[1-9]{2}(?:[2-5]\d{7}|9\d{8})$/.test(local) ? `https://wa.me/55${local}` : null;
}

/** Link para mandar a demonstração no WhatsApp: direto na conversa do negócio quando o telefone existe; senão abre o seletor de contatos. */
export function demoWhatsAppShare(phone: string, name: string, link: string, expiresAt?: string | null) {
  const until = expiresAt && Number.isFinite(Date.parse(expiresAt)) ? ` O link fica no ar até ${new Date(expiresAt).toLocaleDateString("pt-BR")}.` : "";
  const text = encodeURIComponent(`Olá! Preparei uma ideia de site para ${name}, sem compromisso: ${link}${until}`);
  const contact = demoPhoneLink(phone);
  return contact ? `${contact}?text=${text}` : `https://wa.me/?text=${text}`;
}

/** Contexto do modo "site refeito" (Serviço urgente): o negócio já tem site e a demonstração é a versão nova pronta pra mostrar. */
export const REDESIGN_CONTEXT_KEY = "site-demo-redesign";
export const redesignContextSchema = z.object({
  name: z.string().trim().min(2).max(160),
  website: z.string().trim().min(4).max(300),
  pitch: z.string().trim().min(2).max(200),
});
export type RedesignContext = z.infer<typeof redesignContextSchema>;

/** Texto da mensagem do modo site refeito (versão nova pronta). Usado no WhatsApp e no envio pelo formulário do site atual. */
export function demoRedesignMessage(name: string, link: string, pitch: string, expiresAt?: string | null) {
  const until = expiresAt && Number.isFinite(Date.parse(expiresAt)) ? ` O link fica no ar até ${new Date(expiresAt).toLocaleDateString("pt-BR")}.` : "";
  const reason = pitch.trim() || "tem problemas que afastam clientes";
  return `Olá, ${name}! Vi que o site de vocês ${reason}, então montei uma versão nova pra mostrar como ele pode ficar, sem compromisso: ${link}${until}`;
}

/** Mensagem de envio quando a demonstração é a versão nova de um site que já existe (modo site refeito). O envio é sempre manual, pelo vendedor. */
export function demoRedesignWhatsAppShare(phone: string, name: string, link: string, pitch: string, expiresAt?: string | null) {
  const text = encodeURIComponent(demoRedesignMessage(name, link, pitch, expiresAt));
  const contact = demoPhoneLink(phone);
  return contact ? `${contact}?text=${text}` : `https://wa.me/?text=${text}`;
}

/** User-Agents que não representam um cliente abrindo a página (rastreadores e prévias de link). */
const NON_CLIENT_UA_RE = /bot|crawler|spider|slurp|facebookexternalhit|telegrambot|discordbot|twitterbot|linkedinbot|slackbot|preview|headless|curl|wget|python|postman/i;

/** Resumo curto do aparelho que abriu a demo ("iPhone · Safari"); null para bots e agentes desconhecidos. */
export function demoDeviceFromUserAgent(ua: string | null | undefined): string | null {
  const agent = (ua ?? "").trim();
  // Rastreadores de prévia (WhatsApp/2.x, facebookexternalhit etc.) não enviam UA de navegador.
  if (!agent.toLowerCase().startsWith("mozilla/") || NON_CLIENT_UA_RE.test(agent)) return null;
  const has = (re: RegExp) => re.test(agent);
  const device = has(/iphone/i) ? "iPhone"
    : has(/ipad/i) ? "iPad"
    : has(/android/i) ? (has(/mobile/i) ? "Celular Android" : "Tablet Android")
    : has(/mobile/i) ? "Celular"
    : "Computador";
  const browser = has(/edg(e|a|ios)?\//i) ? "Edge"
    : has(/samsungbrowser/i) ? "Samsung Internet"
    : has(/opr\/|opera/i) ? "Opera"
    : has(/crios|chrome|chromium/i) ? "Chrome"
    : has(/fxios|firefox/i) ? "Firefox"
    : has(/safari/i) ? "Safari"
    : "";
  return browser ? `${device} · ${browser}` : device;
}
