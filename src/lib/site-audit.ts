// Detector de sites ruins: tipos e textos compartilhados entre o feed,
// o Raio-X e o Roteiro de vendas. As notas são calculadas pelo robô semanal
// (site-audit/ no repositório overture-br-municipios), nunca no navegador.

export type SiteVerdict = "down" | "bad" | "ok" | "blocked";

export type SiteAudit = {
  /** 0-100; null quando o site bloqueou o teste automático (anti-robô). */
  score: number | null;
  verdict: SiteVerdict;
  reasons: string[];
  ms: number | null;
  checkedAt?: string | null;
};

export const VERDICT_LABEL: Record<SiteVerdict, string> = {
  down: "Fora do ar",
  bad: "Site ruim",
  ok: "Site ok",
  blocked: "Não testado",
};

// Órgãos e serviços públicos não são lead: governo não compra site de vendedor.
// O filtro olha o domínio, a categoria da base e o nome do negócio.
// .edu.br fica fora: faculdades privadas (UNIASSELVI etc.) são leads reais.
const GOV_HOST_RE = /\.(gov|leg|jus|mp|def|mil)\.br$/i;
const GOV_CATS = new Set([
  "government_office", "public_administration", "courthouse", "fire_station",
  "police_station", "post_office", "townhall", "public_library",
]);
const GOV_NAME_RE = new RegExp(
  [
    "prefeitura", "c[âa]mara (municipal|de vereadores|dos vereadores)", "secretaria (municipal|estadual|de sa[úu]de|de educa[cç][ãa]o|de obras|de fazenda)",
    "escola (municipal|estadual)", "col[ée]gio (municipal|estadual|militar)", "centro educacional (p[úu]blico|municipal|estadual)",
    "hospital (municipal|estadual|geral|p[úu]blico|de base|regional)", "maternidade (municipal|estadual)",
    "\\bup[as]\\b", "\\bubs\\b", "posto de sa[úu]de", "centro de sa[úu]de", "unidade b[áa]sica",
    "f[óo]rum\\b", "detran", "pol[íi]cia (militar|civil|federal|rodovi[áa]ria)", "corpo de bombeiros", "quartel",
    "\\binss\\b", "receita federal", "minist[ée]rio p[úu]blico", "defensoria p[úu]blica", "tribunal",
    "universidade (federal|estadual)", "instituto federal", "\\bif[a-z]{2,3}\\b", "\\bunif[a-z]+\\b", "\\buf[a-z]{2}\\b",
    "biblioteca (municipal|p[úu]blica|estadual)", "museu (municipal|estadual)", "est[áa]dio municipal",
    "terminal rodovi[áa]rio", "\\bsetrans\\b", "\\bdetran\\b", "\\bsemed\\b", "\\bsemsa\\b", "\\bsemus\\b",
  ].join("|"),
  "i",
);
// Escolas públicas abreviadas: "EE Coração de Jesus", "EM Prof. Anésia", "E.E. João XXIII".
const PUBLIC_SCHOOL_ABBR_RE = /^(EE|EM|E\.E\.?|E\.M\.?)\s+[A-ZÀ-Ú]/;

/** true = órgão/serviço público: sai do feed Serviço urgente (não é lead de venda). */
export function isPublicEntity(lead: { name?: string | null; n?: string | null; cat?: string | null; category?: string | null; website?: string | null; nat?: string | null }) {
  // Natureza jurídica da Receita (Fase 3): 1xxx = Administração Pública. 100% de precisão.
  if (lead.nat && /^1\d{3}$/.test(lead.nat)) return true;
  // Sem CNPJ cruzado, a heurística abaixo é a rede de segurança.
  const website = lead.website ?? "";
  try {
    if (website && GOV_HOST_RE.test(new URL(/^https?:\/\//i.test(website) ? website : `https://${website}`).hostname)) return true;
  } catch { /* domínio inválido: decide pelos outros sinais */ }
  const cat = (lead.cat ?? lead.category ?? "").toLowerCase();
  if (GOV_CATS.has(cat)) return true;
  const name = (lead.name ?? lead.n ?? "").trim();
  if (GOV_NAME_RE.test(name)) return true;
  // Sigla de escola pública ("EE Maria", "EM João") só conta se a categoria for de educação
  // ou estiver vazia — "EM Transportes" é empresa privada com iniciais no nome.
  if (PUBLIC_SCHOOL_ABBR_RE.test(name) && (!cat || /school|learning|educa|escola/.test(cat))) return true;
  return false;
}

/** Frase curta de venda a partir dos motivos: "não abre direito no celular e está sem HTTPS". */
export function auditPitch(audit: SiteAudit, max = 2): string {
  if (audit.verdict === "down") return "está fora do ar";
  const phrases: string[] = [];
  for (const reason of audit.reasons) {
    const r = reason.toLowerCase();
    let short: string | null = null;
    if (r.includes("não abre direito no celular")) short = "não abre direito no celular";
    else if (r.includes("sem https")) short = "está sem HTTPS";
    else if (r.includes("lento")) short = "está lento para abrir";
    else if (r.includes("desatualizado")) short = "está desatualizado";
    else if (r.includes("construção") || r.includes("manutenção") || r.includes("estacionado")) short = "está com uma página em construção";
    else if (r.includes("certificado")) short = "mostra aviso de segurança no navegador";
    else if (r.includes("título")) short = "aparece genérico no Google";
    if (short && !phrases.includes(short)) phrases.push(short);
    if (phrases.length >= max) break;
  }
  return phrases.length ? phrases.join(" e ") : "tem problemas que afastam clientes";
}

/** Dor do cliente para o Roteiro de vendas quando o negócio TEM site com problema. */
export function auditPain(audit: SiteAudit): string {
  const pitch = auditPitch(audit, 1);
  if (audit.verdict === "down") {
    return "Quem clica no site encontra erro e desiste na hora: liga pro concorrente que aparece logo abaixo no Google. Um site novo, no ar 24h, segura esse cliente.";
  }
  const r = audit.reasons.join(" ").toLowerCase();
  if (r.includes("celular")) {
    return "Mais da metade dos clientes entra pelo celular. Como o site " + pitch + ", a pessoa desiste na hora e chama o concorrente. Refeito, ele abre bonito no celular e transforma visita em pedido.";
  }
  if (r.includes("desatualizado") || r.includes("construção")) {
    return "Um site parado passa impressão de negócio fechado. Como o site " + pitch + ", quem pesquisa desconfia e escolhe outro. Um site atualizado devolve a confiança.";
  }
  if (r.includes("lento")) {
    return "Ninguém espera site lento: depois de alguns segundos a pessoa fecha e chama o concorrente. Refeito e rápido, ele segura o cliente até o contato.";
  }
  if (r.includes("https") || r.includes("certificado")) {
    return "O aviso de \"não seguro\" no navegador espanta cliente antes dele ver qualquer coisa. Um site refeito com HTTPS passa confiança desde o primeiro clique.";
  }
  return "Um site com problemas afasta cliente em vez de trazer. Refeito, ele passa confiança e transforma visita do Google em contato no WhatsApp.";
}
