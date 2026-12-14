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
