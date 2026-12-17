import { z } from "zod";
import { demoSector } from "./demonstrations";
import type { Sector } from "./demo-catalog";

// ---------------------------------------------------------------------------
// Design de demonstração criado por IA ("o bot que pensa"): a IA analisa o
// negócio e devolve uma especificação de design (paleta, tipografia, hero,
// textos). O renderer AiDemoSite transforma a especificação num site com cara
// própria, seguindo regras de direção de arte (estilo MotionSites/Awwwards):
// uma ideia por tela, tipografia grande, uma cor de destaque, espaço vazio.
// Sem IA (sem credencial, cota ou erro), o fallback determinístico mantém um
// resultado premium e variado — a demo nunca quebra por causa da IA.
// ---------------------------------------------------------------------------

export const AI_HERO_STYLES = ["center", "bottom", "left", "frame", "editorial"] as const;
export type AiHeroStyle = (typeof AI_HERO_STYLES)[number];

export const AI_FONT_MOODS = ["editorial", "poster", "swiss", "soft", "modern", "classic"] as const;
export type AiFontMood = (typeof AI_FONT_MOODS)[number];

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "cor em #rrggbb");

export const aiDesignSchema = z.object({
  mood: z.string().trim().min(2).max(80),
  mode: z.enum(["light", "dark"]),
  accent: hexColor,
  background: hexColor.optional(),
  photoKey: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  hero: z.enum(AI_HERO_STYLES),
  fonts: z.enum(AI_FONT_MOODS),
  headline: z.array(z.string().trim().min(1).max(48)).min(1).max(3),
  accentWords: z.array(z.string().trim().min(1).max(24)).max(3),
  sub: z.string().trim().min(10).max(220),
  cta: z.string().trim().min(2).max(32),
  ctaSecondary: z.string().trim().min(2).max(32),
  highlights: z.array(z.object({ t: z.string().trim().min(2).max(44), d: z.string().trim().min(2).max(120) })).max(4),
  servicesTitle: z.string().trim().min(2).max(48),
  services: z.array(z.object({ title: z.string().trim().min(2).max(80), blurb: z.string().trim().min(2).max(120) })).max(8),
  aboutTitle: z.string().trim().min(2).max(60),
  about: z.string().trim().min(10).max(400),
});
export type AiDesign = z.infer<typeof aiDesignSchema>;

export type AiDesignInput = {
  name: string;
  category: string;
  address?: string | undefined;
  description?: string | undefined;
  headline?: string | undefined;
  placeId?: string | undefined;
  services?: string[] | undefined;
  /** Problema encontrado no site atual (modo site refeito), quando existe. */
  redesignPitch?: string | undefined;
};

/** Pares tipográficos curados (Google Fonts, grátis) — no máximo 2 famílias por site. */
export const AI_FONTS: Record<AiFontMood, { display: string; body: string; google: string; weight: number; italicAccent: boolean; uppercase: boolean }> = {
  editorial: { display: "'Instrument Serif', Georgia, serif", body: "'Inter', system-ui, sans-serif", google: "family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600", weight: 400, italicAccent: true, uppercase: false },
  poster: { display: "'Anton', 'Arial Narrow', sans-serif", body: "'Inter', system-ui, sans-serif", google: "family=Anton&family=Inter:wght@400;500;600", weight: 400, italicAccent: false, uppercase: true },
  swiss: { display: "'Archivo', system-ui, sans-serif", body: "'Archivo', system-ui, sans-serif", google: "family=Archivo:wght@400;500;600", weight: 500, italicAccent: false, uppercase: false },
  soft: { display: "'Fraunces', Georgia, serif", body: "'Manrope', system-ui, sans-serif", google: "family=Fraunces:ital,opsz,wght@0,9..144,500;0,9..144,600;1,9..144,500&family=Manrope:wght@400;500;600", weight: 600, italicAccent: true, uppercase: false },
  modern: { display: "'Space Grotesk', system-ui, sans-serif", body: "'Inter', system-ui, sans-serif", google: "family=Space+Grotesk:wght@400;500;700&family=Inter:wght@400;500;600", weight: 500, italicAccent: false, uppercase: false },
  classic: { display: "'Playfair Display', Georgia, serif", body: "'Inter', system-ui, sans-serif", google: "family=Playfair+Display:ital,wght@0,500;0,600;1,500&family=Inter:wght@400;500;600", weight: 500, italicAccent: true, uppercase: false },
};

// Paletas de destaque por setor (tons sóbrios; nada de neon/roxo de IA).
const ACCENTS: Record<Sector, string[]> = {
  food: ["#b3401f", "#8c5a2b", "#3f5d3a"],
  health: ["#1f5f6e", "#2c5d8a", "#3a6b4f"],
  beauty: ["#9c4a5e", "#7a4a6e", "#a4643a"],
  gym: ["#c24a1e", "#3f6b3a", "#b8860b"],
  law: ["#6b5323", "#1f3a5f", "#4a4a4a"],
  pet: ["#3a6b4f", "#b36b2c", "#2c5d8a"],
  auto: ["#b3401f", "#8a8a8a", "#b8860b"],
  services: ["#1f5f6e", "#3f5d3a", "#6b5323"],
};
const DARK_SECTORS: Sector[] = ["gym", "auto"];
const DARK_WORDS_AI = /\b(?:barb|hamburg|burger|lava ?jato|lava ?car|tatu\b|tatuag|pub\b|bar\b|choper|oficina|mec[aâ]n|pizz|espet|churrasc)/i;

function hashText(text: string): number {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return Math.abs(h);
}

const FONT_BY_SECTOR: Record<Sector, AiFontMood[]> = {
  food: ["soft", "poster", "editorial"],
  health: ["swiss", "classic", "modern"],
  beauty: ["editorial", "classic", "soft"],
  gym: ["poster", "modern", "swiss"],
  law: ["classic", "editorial", "swiss"],
  pet: ["soft", "modern", "editorial"],
  auto: ["poster", "swiss", "modern"],
  services: ["modern", "swiss", "soft"],
};

const HEADLINES: Record<Sector, string[][]> = {
  food: [["Bateu a fome?", "A gente resolve."], ["Comida de verdade,", "perto de você."], ["Do fogão", "pra sua mesa."]],
  health: [["Cuidar de você", "é o começo."], ["Saúde perto,", "em um só lugar."], ["Seu bem-estar", "em primeiro lugar."]],
  beauty: [["Seu estilo,", "no lugar certo."], ["Beleza que", "começa aqui."], ["Um tempo", "só pra você."]],
  gym: [["Seu limite", "é o ponto de partida."], ["Treino sério,", "resultado de verdade."], ["Comece hoje.", "Sinta amanhã."]],
  law: [["Clareza antes", "de decidir."], ["Seu direito,", "bem explicado."], ["Orientação certa,", "sem enrolação."]],
  pet: [["Quem você ama", "bem cuidado."], ["Carinho profissional", "pro seu pet."], ["Rabinho abanando", "em foco."]],
  auto: [["Seu carro", "em boas mãos."], ["Problema no carro?", "Fale com a equipe."]],
  services: [["Precisou?", "A gente resolve."], ["Serviço bem feito,", "sem dor de cabeça."], ["Do orçamento", "ao serviço pronto."]],
};

const SERVICES_TITLE: Record<Sector, string> = {
  food: "Cardápio", health: "Tratamentos", beauty: "Procedimentos", gym: "Modalidades",
  law: "Áreas de atuação", pet: "Serviços", auto: "Serviços", services: "Serviços",
};

/** Design de fallback determinístico: premium e variado mesmo sem IA. */
export function fallbackDesign(input: AiDesignInput): AiDesign {
  if (/energia solar|fotovoltaic/i.test(`${input.name} ${input.category}`)) {
    return {
      mood: "solar, tranquilo e preciso", mode: "dark", accent: "#efca87", hero: "bottom", fonts: "editorial",
      headline: ["O sol é o ponto", "de partida."], accentWords: ["sol"],
      sub: `Conheça ${input.name} e veja como falar com a equipe.`.slice(0, 220),
      cta: "Falar com a equipe", ctaSecondary: "Explorar soluções", highlights: [],
      servicesTitle: "Energia solar", services: (input.services ?? []).slice(0, 8).map(title => ({ title, blurb: "Consulte a disponibilidade." })),
      aboutTitle: input.name.slice(0, 60), about: input.description?.trim().slice(0, 400) || "Usos e soluções em energia solar.",
    };
  }
  const sector = demoSector(input.category);
  const h = hashText(`${input.name}|${input.category}`);
  const mode: "light" | "dark" = DARK_SECTORS.includes(sector) || DARK_WORDS_AI.test(input.category) ? "dark" : "light";
  const sectorFonts = FONT_BY_SECTOR[sector];
  const fonts = sectorFonts[h % sectorFonts.length]!;
  const sectorHeadlines = HEADLINES[sector];
  const headline = sectorHeadlines[h % sectorHeadlines.length]!;
  const sub = `Conheça ${input.name} e encontre as informações de contato nesta página.`.slice(0, 220);
  const firstWords = headline[0]!.split(" ");
  const sectorAccents = ACCENTS[sector];
  const accent = sectorAccents[h % sectorAccents.length]!;
  return {
    mood: "acolhedor e profissional",
    mode,
    accent,
    hero: (["frame", "center", "left", "bottom"] as const)[h % 4]!,
    fonts,
    headline,
    accentWords: [firstWords[firstWords.length - 1]!.replace(/[.,!?]$/, "")],
    sub,
    cta: "Falar com a equipe",
    ctaSecondary: sector === "food" ? "Ver cardápio" : "Ver serviços",
    highlights: [],
    servicesTitle: SERVICES_TITLE[sector],
    services: (input.services ?? []).slice(0, 8).map((title) => ({ title, blurb: "Consulte valores e disponibilidade." })),
    aboutTitle: `Sobre ${input.name}`.slice(0, 60),
    about: (input.description?.trim() || sub).slice(0, 400),
  };
}

// ---------------------------------------------------------------------------
// Paleta resolvida: valida cores da IA e garante contraste mínimo.
// ---------------------------------------------------------------------------

function hexToHsl(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0));
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255).toString(16).padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const lin = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}

/** Cor de destaque com contraste legível sobre o fundo (sobe/desce a luminosidade, mantém matiz). */
export function ensureAccentContrast(accent: string, bg: string): string {
  let [h, s, l] = hexToHsl(accent);
  const bgL = luminance(bg);
  const darkBg = bgL < 0.25;
  for (let i = 0; i < 8; i++) {
    const a = luminance(hslToHex(h, s, l));
    const ratio = (Math.max(a, bgL) + 0.05) / (Math.min(a, bgL) + 0.05);
    if (ratio >= 4.5) return hslToHex(h, s, l);
    l = darkBg ? Math.min(0.85, l + 0.08) : Math.max(0.12, l - 0.08);
    if (s < 0.15) s = Math.min(0.6, s + 0.1);
  }
  return darkBg ? "#ffffff" : "#000000";
}

export type AiPalette = { bg: string; fg: string; accent: string; onAccent: string };

export function resolvePalette(design: AiDesign): AiPalette {
  const dark = design.mode === "dark";
  const bg = dark ? "#0c0c0c" : "#f7f5f0";
  const fg = dark ? "#f5f3ee" : "#161513";
  const accent = ensureAccentContrast(design.accent, bg);
  const onAccent = luminance(accent) > 0.179 ? "#000000" : "#ffffff";
  return { bg, fg, accent, onAccent };
}

/** Sanity check pós-IA: limita serviços aos fornecidos (a IA nunca inventa serviço). */
// A IA costuma desobedecer o formato em detalhes (5 linhas de headline,
// "editorial, soft" no fonts, texto a mais). Normaliza antes de validar:
// rejeitar a resposta inteira por isso jogava a demo no design de reserva.
function coerceText(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const v = value.replace(/\s+/g, " ").trim();
  return v ? v.slice(0, max) : undefined;
}

function normalizeHeadline(value: unknown): string[] {
  const text = (Array.isArray(value) ? value.filter((v): v is string => typeof v === "string").join(" ") : typeof value === "string" ? value : "")
    .replace(/\s+/g, " ").trim();
  if (!text) return [];
  const words = text.split(" ").filter(Boolean);
  const lines: string[] = [""];
  for (const word of words) {
    const i = lines.length - 1;
    const candidate = lines[i] ? `${lines[i]} ${word}` : word;
    if (candidate.length <= 48) { lines[i] = candidate; continue; }
    if (lines.length < 3) { lines.push(word.slice(0, 48)); continue; }
    const room = 48 - lines[i]!.length - 1;
    if (room > 3) lines[i] = `${lines[i]} ${word.slice(0, room)}`.trim();
  }
  return lines.filter(Boolean).slice(0, 3);
}

function pickEnum<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
  if (typeof value !== "string") return fallback;
  const tokens = value.toLowerCase().split(/[^a-z]+/);
  return options.find((option) => tokens.includes(option)) ?? fallback;
}

function pickHex(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  return /#[0-9a-fA-F]{6}/.exec(value)?.[0];
}

export function sanitizeDesign(raw: unknown, input: AiDesignInput): AiDesign | null {
  if (typeof raw !== "object" || raw === null) return null;
  const source = raw as Record<string, unknown>;
  const fallbackAccent = ACCENTS[demoSector(input.category)][0]!;
  const candidate = {
    ...source,
    mood: coerceText(source['mood'], 80) ?? "acolhedor e profissional",
    mode: pickEnum(source['mode'], ["light", "dark"] as const, /escur|dark|noturn/i.test(String(source['mode'] ?? "")) ? "dark" : "light"),
    accent: pickHex(source['accent']) ?? fallbackAccent,
    background: pickHex(source['background']),
    hero: pickEnum(source['hero'], AI_HERO_STYLES, "center"),
    fonts: pickEnum(source['fonts'], AI_FONT_MOODS, "editorial"),
    headline: normalizeHeadline(source['headline']),
    accentWords: (Array.isArray(source['accentWords']) ? source['accentWords'] : []).map((w) => coerceText(w, 24)).filter(Boolean).slice(0, 3),
    sub: coerceText(source['sub'], 220),
    cta: coerceText(source['cta'], 32) ?? "Falar com a equipe",
    ctaSecondary: coerceText(source['ctaSecondary'], 32) ?? "Ver serviços",
    highlights: (Array.isArray(source['highlights']) ? source['highlights'] : []).slice(0, 4).map((h) => {
      const item = (typeof h === "object" && h !== null ? h : {}) as Record<string, unknown>;
      return { t: coerceText(item['t'], 44), d: coerceText(item['d'], 120) };
    }).filter((h) => h.t && h.d),
    servicesTitle: coerceText(source['servicesTitle'], 48) ?? "Serviços",
    services: (Array.isArray(source['services']) ? source['services'] : []).slice(0, 8).map((s) => {
      const item = (typeof s === "object" && s !== null ? s : {}) as Record<string, unknown>;
      return { title: coerceText(item['title'], 80), blurb: coerceText(item['blurb'], 120) };
    }).filter((s) => s.title && s.blurb),
    aboutTitle: coerceText(source['aboutTitle'], 60) ?? `Sobre ${input.name}`.slice(0, 60),
    about: coerceText(source['about'], 400),
  };
  const parsed = aiDesignSchema.safeParse(candidate);
  if (!parsed.success) return null;
  const { photoKey: _untrustedPhoto, ...design } = parsed.data;
  const key = (s: string) => s.trim().toLocaleLowerCase("pt-BR");
  const generated = new Map(design.services.map(item => [key(item.title), item.blurb]));
  design.services = [...new Set(input.services ?? [])].slice(0, 8).map(title => ({ title, blurb: generated.get(key(title)) ?? "Consulte a disponibilidade." }));
  design.headline = design.headline.slice(0, 3);
  return design;
}
