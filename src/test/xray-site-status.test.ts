import { describe, expect, it } from "vitest";
import { buildScript } from "@/lib/xray";
import type { Lead } from "@/lib/leads";

const lead: Lead = { id: "1", name: "Porti Pizza Bar", address: "Rua A, 1", phone: "+5535991526767", intlPhone: null, rating: 4.6, reviews: 120, category: "pizzaria", mapsUrl: null };

describe("mensagem de abordagem e conferencia de site", () => {
  it("sem conferencia nao afirma que nao tem site", () => {
    const m = buildScript(lead, "Varginha").message;
    expect(m).toContain("Não encontrei um site de vocês");
    expect(m).not.toContain("ainda não têm site");
  });
  it("so afirma depois que o usuario conferiu", () => {
    expect(buildScript(lead, "Varginha", "none").message).toContain("ainda não têm site");
  });
  it("se achou site, nao fala de site ausente", () => {
    const m = buildScript(lead, "Varginha", "has").message;
    expect(m).not.toMatch(/não têm site|Não encontrei um site/);
  });
});
