import { describe, expect, it } from "vitest";
import { dailyUrgentLeads, urgentApproach, type DailyLead } from "@/lib/urgent-daily";

function lead(id: string, score: number, phone: string | null = "+55 (32) 98888-1111", verdict: DailyLead["audit"]["verdict"] = "bad"): DailyLead {
  return { id, name: id, phone, audit: { verdict, score, reasons: [], ms: 100 } };
}

describe("Lista do dia do Serviço urgente", () => {
  it("combina problema e facilidade de contato sem confundir nota alta com urgência", () => {
    const result = dailyUrgentLeads([lead("leve", 60), lead("fixo", 0, "(32) 3333-2222"), lead("celular", 20)], new Set());
    expect(result.map((item) => item.id)).toEqual(["celular", "fixo", "leve"]);
  });

  it("só sugere oportunidades elegíveis, até cinco, sem repetir", () => {
    const result = dailyUrgentLeads([
      ...["g", "a", "d", "c", "e", "f", "b", "a"].map((id) => lead(id, 10)),
      lead("inválido", 0, "123"), lead("sem contato", 0, null), lead("ok", 0, "32912341234", "ok"), lead("bloqueado", 0, "32912341234", "blocked"),
    ], new Set(["a"]));
    expect(result.map((item) => item.id)).toEqual(["b", "c", "d", "e", "f"]);
  });

  it("favorece nova queda com evidência entre negócios parecidos", () => {
    const old = lead("a", 5, "32912341234", "down");
    const recent = { ...lead("z", 5, "32912341234", "down"), newOutageStatus: 404 as const };
    expect(dailyUrgentLeads([old, recent], new Set()).map(({ id }) => id)).toEqual(["z", "a"]);
  });

  it("mantém o gancho de queda como resultado do teste, não disponibilidade atual", () => {
    expect(urgentApproach(lead("Oficina Horizonte", 0, "32912341234", "down"))).toContain("a página inicial não abriu no teste");
  });

  it("nomeia o problema de celular e não inclui link ou envio", () => {
    const record = lead("Oficina Horizonte", 20);
    record.audit.reasons = ["Layout no celular: a página pede uma tela fixa de 980 px."];
    const message = urgentApproach(record);
    expect(message).toContain("sinal de problema no layout pelo celular");
    expect(message).toContain("Oficina Horizonte");
    expect(message).not.toMatch(/https?:\/\//i);
  });
});
