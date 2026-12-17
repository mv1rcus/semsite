import { isMobilePhone } from "./leads";
import type { SiteAudit } from "./site-audit";

export type DailyLead = { id: string; name: string; phone: string | null; audit: SiteAudit; newOutageStatus?: 404 | 410 | null };

function contactValue(phone: string | null): number {
  let digits = (phone ?? "").replace(/\D/g, "");
  if (digits.startsWith("55") && digits.length >= 12) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = digits.slice(1);
  if (!/^[1-9]\d(?:9\d{8}|[2-5]\d{7})$/.test(digits)) return 0;
  return isMobilePhone({ phone: digits, intlPhone: null }) ? 40 : 15;
}

export function dailyUrgentLeads<T extends DailyLead>(leads: readonly T[], contacted: ReadonlySet<string>): T[] {
  const candidates = new Map<string, { lead: T; priority: number }>();
  for (const lead of leads) {
    const contact = contactValue(lead.phone);
    const { verdict, score } = lead.audit;
    if (!contact || contacted.has(lead.id) || (verdict !== "down" && verdict !== "bad") || score === null || score < 0 || score > 100 || !Number.isFinite(score)) continue;
    // Nota menor indica pior site; celular recebe mais peso que fixo. Não é chance de venda.
    const priority = (100 - score) * 0.6 + contact + (lead.newOutageStatus ? 8 : 0);
    if ((candidates.get(lead.id)?.priority ?? -1) < priority) candidates.set(lead.id, { lead, priority });
  }
  return [...candidates.values()]
    .sort((a, b) => b.priority - a.priority || a.lead.id.localeCompare(b.lead.id, "pt-BR"))
    .slice(0, 5)
    .map(({ lead }) => lead);
}

export function urgentApproach({ name, audit }: DailyLead): string {
  const reasons = audit.reasons.join(" ").toLowerCase();
  const status = reasons.match(/(?:http |erro )(404|410|5\d{2})\b/)?.[1];
  const detail = audit.verdict === "down" ? (status ? `a página inicial devolveu erro ${status} no teste` : "a página inicial não abriu no teste")
    : /layout no celular|configuração de tela para celular/.test(reasons) ? "o site deu sinal de problema no layout pelo celular"
    : reasons.includes("certificado") ? "o teste apontou um aviso no certificado de segurança do site"
    : reasons.includes("sem https") ? "o site abriu sem HTTPS no teste"
    : reasons.includes("lento para abrir") ? "o site demorou para abrir no teste"
    : reasons.includes("sem título próprio") ? "a página abriu sem um título próprio no teste"
    : reasons.includes("rodapé com copyright") ? "o rodapé do site está com um ano antigo"
    : "a varredura apontou um possível problema na página inicial";
  return `Oi, tudo bem? Estou falando com a equipe de ${name}? Na última verificação, ${detail}. Acontece por aí também?`;
}
