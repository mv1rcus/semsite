import { describe, expect, it } from "vitest";
import { buildBusinessXray, buildSiteCheck, siteStatusText } from "@/lib/business-xray";
import type { Lead } from "@/lib/leads";

const base: Lead = { id: "1", name: "Porti Pizza Bar", address: "Rua A, 1 - Varginha - MG", phone: "+5535991526767", intlPhone: null, rating: 4.6, reviews: 120, category: "pizzaria", mapsUrl: "https://maps.example/x", email: "a@b.com", facebook: "fb.com/x" };

describe("raio-x do negocio", () => {
  it("lista presenca e caminho de abordagem", () => {
    const x = buildBusinessXray(base, "Varginha");
    expect(x.presence.find((i) => i.label === "WhatsApp")?.ok).toBe(true);
    expect(x.presence.find((i) => i.label === "Instagram")?.ok).toBe(false);
    expect(x.presence.find((i) => i.label === "Site próprio")?.ok).toBe(false);
    expect(x.channel).toMatch(/WhatsApp/);
    expect(x.reputation.tone).toBe("forte");
    expect(x.opportunity).toContain("Varginha");
  });
  it("sem avaliacao e sem telefone", () => {
    const x = buildBusinessXray({ ...base, phone: null, rating: null, reviews: null, email: null, facebook: null }, "");
    expect(x.reputation.tone).toBe("sem-dados");
    expect(x.channel).toMatch(/Google Maps/);
  });
  it("fixo manda ligar", () => {
    expect(buildBusinessXray({ ...base, phone: "(35) 3221-1234" }, "").channel).toMatch(/Ligação/);
  });
  it("gera links clicaveis", () => {
    const x = buildBusinessXray({ ...base, instagram: "@porti", facebook: "https://www.facebook.com/200" }, "");
    const href = (l: string) => x.presence.find((i) => i.label === l)?.href;
    expect(href("Instagram")).toBe("https://instagram.com/porti");
    expect(href("Facebook")).toBe("https://www.facebook.com/200");
    expect(href("Google Maps")).toBe("https://maps.example/x");
    expect(href("WhatsApp")).toBe("https://wa.me/5535991526767");
    expect(href("E-mail")).toBe("mailto:a@b.com");
    expect(href("Site próprio")).toBeUndefined();
  });
  it("nao afirma que o negocio nao tem site", () => {
    const x = buildBusinessXray(base, "Varginha");
    expect(x.presence.find((i) => i.label === "Site próprio")?.value).toBe("Não consta nos dados da busca");
    expect(x.opportunity).toMatch(/dados da busca/);
    expect(x.opportunity).toMatch(/não prova/);
  });
  it("monta links de conferencia", () => {
    const c = buildSiteCheck({ ...base, instagram: "@porti" }, "Varginha");
    expect(c.links[0]!.href).toContain("google.com/search?q=");
    expect(c.links[0]!.href).toContain(encodeURIComponent("Porti Pizza Bar"));
    expect(c.links.map((l) => l.label)).toContain("Ver link na bio do Instagram");
    expect(buildSiteCheck({ ...base, mapsUrl: null }, "").links.some((l) => l.label === "Ver no Google Maps")).toBe(false);
  });
  it("texto do resultado da conferencia", () => {
    expect(siteStatusText("has")).toMatch(/Não ofereça/);
    expect(siteStatusText("unknown")).toMatch(/Ainda não/);
  });
  it("rotulo e oportunidade acompanham a conferencia", () => {
    const none = buildBusinessXray(base, "Varginha", "none");
    expect(none.presence.find((i) => i.label === "Site próprio")?.value).toBe("Conferido: sem site");
    expect(none.opportunity).toMatch(/conferido por você/);
    const has = buildBusinessXray(base, "Varginha", "has");
    expect(has.presence.find((i) => i.label === "Site próprio")?.ok).toBe(true);
    expect(has.opportunity).toMatch(/Não ofereça/);
  });
  it("reputacao nao afirma falta de site fora do estado conferido", () => {
    const strong = (st: "unknown" | "none" | "has") => buildBusinessXray(base, "", st).reputation.text;
    expect(strong("unknown")).not.toMatch(/site/i);
    expect(strong("has")).not.toMatch(/site/i);
    expect(strong("none")).toMatch(/falta um site/);
    const semDados = { ...base, rating: null, reviews: null };
    expect(buildBusinessXray(semDados, "", "unknown").reputation.text).toMatch(/dados da busca/);
    expect(buildBusinessXray(semDados, "", "has").reputation.text).not.toMatch(/não é achada/);
    expect(buildBusinessXray({ ...base, rating: 4.1, reviews: 10 }, "", "has").reputation.text).not.toMatch(/site/i);
    expect(buildBusinessXray({ ...base, rating: 3.2, reviews: 10 }, "", "unknown").reputation.text).not.toMatch(/site/i);
  });
});
