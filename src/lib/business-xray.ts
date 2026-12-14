import { isMobilePhone, type Lead } from "./leads";
import { detectNiche } from "./business-niche";
import { HEAT_LABEL, leadHeat, leadHeatScore, type LeadHeat } from "./lead-priority";
import { auditPitch, VERDICT_LABEL } from "./site-audit";

export type XrayItem = { label: string; value: string; ok: boolean | null; href?: string };
export type BusinessXray = {
  heat: LeadHeat; heatLabel: string; reasons: string[];
  presence: XrayItem[]; reputation: { text: string; tone: "forte" | "media" | "fraca" | "sem-dados" };
  niche: string; channel: string; opportunity: string;
  /** Motivos encontrados pelo teste automático (só em lead do feed "Serviço urgente"). */
  siteIssues: string[] | null;
};

function siteRow(s: SiteCheckStatus): Pick<XrayItem, "value" | "ok"> {
  if (s === "none") return { value: "Conferido: sem site", ok: false };
  if (s === "has") return { value: "Você achou um site", ok: true };
  return { value: "Não consta nos dados da busca", ok: false };
}

function profileUrl(raw: string, base: string): string {
  const v = raw.trim();
  if (/^https?:\/\//i.test(v)) return v;
  if (/^(www\.)?(instagram|facebook)\.com/i.test(v)) return `https://${v.replace(/^www\./i, "")}`;
  return `${base}${v.replace(/^@/, "").replace(/^\/+/, "")}`;
}

function whatsappUrl(lead: Lead): string | undefined {
  const digits = (lead.intlPhone || lead.phone || "").replace(/\D/g, "");
  if (!digits) return undefined;
  return `https://wa.me/${digits.startsWith("55") ? digits : `55${digits}`}`;
}

/** Raio-X do negócio: leitura rápida do lead só com os dados que a busca já trouxe. Sem custo e sem consulta externa. */
export function buildBusinessXray(lead: Lead, city: string, siteStatus: SiteCheckStatus = "unknown"): BusinessXray {
  const mobile = isMobilePhone(lead);
  const hasPhone = !!(lead.phone || lead.intlPhone);
  const audit = lead.siteAudit ?? null;
  const auditRow: XrayItem | null = audit
    ? audit.verdict === "blocked"
      ? { label: "Site próprio", value: "Bloqueou o teste automático; confira manualmente", ok: null, href: lead.website ?? undefined }
      : { label: "Site próprio", value: `Nota ${audit.score}/100 · ${VERDICT_LABEL[audit.verdict]}`, ok: audit.verdict === "ok", href: lead.website ?? undefined }
    : null;
  const presence: XrayItem[] = [
    auditRow ?? { label: "Site próprio", ...siteRow(siteStatus) },
    { label: "WhatsApp", value: mobile ? "Abrir conversa" : hasPhone ? "Só telefone fixo" : "Sem telefone", ok: mobile, ...(mobile && whatsappUrl(lead) ? { href: whatsappUrl(lead)! } : {}) },
    { label: "E-mail", value: lead.email ? lead.email : "Não encontrado", ok: !!lead.email, ...(lead.email ? { href: `mailto:${lead.email}` } : {}) },
    { label: "Instagram", value: lead.instagram ? `@${lead.instagram.replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/\/$/, "")}` : "Não encontrado", ok: !!lead.instagram, ...(lead.instagram ? { href: profileUrl(lead.instagram, "https://instagram.com/") } : {}) },
    { label: "Facebook", value: lead.facebook ? "Abrir página" : "Não encontrado", ok: !!lead.facebook, ...(lead.facebook ? { href: profileUrl(lead.facebook, "https://facebook.com/") } : {}) },
    { label: "Google Maps", value: lead.mapsUrl ? "Abrir no Google Maps" : "Sem link", ok: !!lead.mapsUrl, ...(lead.mapsUrl ? { href: lead.mapsUrl } : {}) },
  ];
  const rating = lead.rating, reviews = lead.reviews ?? 0;
  const none = siteStatus === "none";
  let reputation: BusinessXray["reputation"];
  if (rating == null) reputation = { text: none ? "Sem avaliações públicas. Dá pra falar que a pessoa ainda não é achada nem avaliada online." : "Sem avaliações nos dados da busca. Confira no Google antes de falar de reputação.", tone: "sem-dados" };
  else if (rating >= 4.5 && reviews >= 20) reputation = { text: `Nota ${rating} com ${reviews} avaliações. Clientes gostam.${none ? " Só falta um site pra transformar isso em mais contato." : ""}`, tone: "forte" };
  else if (rating >= 4) reputation = { text: `Nota ${rating} com ${reviews} avaliações. Boa base.${none ? " Um site ajuda a mostrar isso melhor." : ""}`, tone: "media" };
  else reputation = { text: `Nota ${rating} com ${reviews} avaliações.${none ? " Um site bem feito ajuda a contar a história do negócio." : ""}`, tone: "fraca" };
  const niche = detectNiche(lead.name, lead.category);
  const channel = mobile ? "WhatsApp: celular, é o caminho mais rápido." : hasPhone ? "Ligação: o número é fixo, ligue pra oferecer." : lead.instagram ? `Instagram: mande direct pra @${lead.instagram}.` : lead.email ? "E-mail: é o único contato direto." : "Sem contato direto. Vá pelo Google Maps.";
  const heat = leadHeat(lead);
  const { reasons } = leadHeatScore(lead);
  const where = city ? ` em ${city}` : "";
  const name = `${lead.name}${niche ? ` (${niche})` : ""}`;
  const opportunity = audit
    ? audit.verdict === "blocked"
      ? `${name} tem site${where}, mas ele bloqueou o teste automático (comum com proteção anti-robô). Abra o site e confira manualmente antes de oferecer.`
      : audit.verdict === "ok"
        ? `O site de ${name}${where} passou no teste (nota ${audit.score}/100). Não é o melhor alvo: foque nos piores.`
        : `O site de ${name}${where} ${auditPitch(audit)} (nota ${audit.score}/100). Cliente entra e desiste: você refaz e mostra a diferença.`
    : siteStatus === "none"
      ? `${name} não tem site${where}, conferido por você. Quem procura no Google não acha e acaba no concorrente.`
      : siteStatus === "has"
        ? `Você achou um site de ${name}${where}. Não ofereça um site novo.`
        : `${name} não tem site nos dados da busca${where}. Isso não prova que não exista: confira antes de abordar. Se não houver, quem procura no Google não acha e acaba no concorrente.`;
  return { heat, heatLabel: HEAT_LABEL[heat], reasons, presence, reputation, niche, channel, opportunity, siteIssues: audit && audit.verdict !== "blocked" ? audit.reasons : null };
}

export type SiteCheckStatus = "unknown" | "none" | "has";
export type SiteCheck = { note: string; links: { label: string; href: string }[] };

/** Conferência manual antes da abordagem. A busca só diz que não há site nos dados abertos, não que o negócio não tenha um. Sem consulta externa nem custo. */
export function buildSiteCheck(lead: Lead, city: string): SiteCheck {
  const q = [`"${lead.name}"`, city].filter(Boolean).join(" ");
  const links: SiteCheck["links"] = [{ label: "Pesquisar no Google", href: `https://www.google.com/search?q=${encodeURIComponent(`${q} site`)}` }];
  if (lead.instagram) links.push({ label: "Ver link na bio do Instagram", href: profileUrl(lead.instagram, "https://instagram.com/") });
  if (lead.facebook) links.push({ label: "Ver página no Facebook", href: profileUrl(lead.facebook, "https://facebook.com/") });
  if (lead.mapsUrl) links.push({ label: "Ver no Google Maps", href: lead.mapsUrl });
  return { note: "A busca não achou site nos dados abertos. Isso não prova que o negócio não tenha um. Confira nos links e marque o resultado.", links };
}

export function siteStatusText(s: SiteCheckStatus): string {
  if (s === "none") return "Você conferiu e não achou site. Pode abordar oferecendo um.";
  if (s === "has") return "Você achou um site. Não ofereça um site novo: fale em melhorar ou renovar o que já existe.";
  return "Ainda não conferido.";
}
