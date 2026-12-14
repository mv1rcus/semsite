import { describe, expect, it } from "vitest";
import { auditPain, auditPitch, isPublicEntity, VERDICT_LABEL, type SiteAudit } from "@/lib/site-audit";
import { buildScript } from "@/lib/xray";
import { buildBusinessXray } from "@/lib/business-xray";
import type { Lead } from "@/lib/leads";

const down: SiteAudit = { score: 0, verdict: "down", reasons: ["Site fora do ar (não foi possível conectar)."], ms: null };
const bad: SiteAudit = {
  score: 40, verdict: "bad",
  reasons: ["Sem HTTPS: o navegador marca o site como \"não seguro\".", "Não abre direito no celular (layout de computador espremido na tela).", "Desatualizado: rodapé com copyright de 2019."],
  ms: 1200,
};
const blocked: SiteAudit = { score: null, verdict: "blocked", reasons: ["O site bloqueou o teste automático (comum com proteção anti-robô). Confira manualmente antes de abordar."], ms: 800 };

const base: Lead = { id: "1", name: "Absoluta Distribuidora", address: "Av. Brasil, 400", phone: "+5535988877766", intlPhone: null, rating: null, reviews: null, category: "distribuidora", mapsUrl: null };

describe("auditPitch", () => {
  it("fora do ar vira frase direta", () => {
    expect(auditPitch(down)).toBe("está fora do ar");
  });
  it("resume os dois piores motivos em frase curta", () => {
    expect(auditPitch(bad)).toBe("está sem HTTPS e não abre direito no celular");
  });
});

describe("roteiro de vendas com site auditado", () => {
  it("oferece refazer em vez de falar que não tem site", () => {
    const lead: Lead = { ...base, website: "http://x.com.br", siteAudit: bad };
    const s = buildScript(lead, "Varginha");
    expect(s.message).toContain("está sem HTTPS e não abre direito no celular");
    expect(s.message).toContain("refaço");
    expect(s.message).not.toMatch(/não têm site|Não encontrei um site/);
    expect(s.pain).toContain("celular");
  });
  it("site fora do ar: mensagem cai na dor do site morto", () => {
    const s = buildScript({ ...base, siteAudit: down }, "Varginha");
    expect(s.message).toContain("está fora do ar");
    expect(s.pain).toContain("concorrente");
  });
  it("site bloqueado não gera acusação de site ruim", () => {
    const s = buildScript({ ...base, siteAudit: blocked }, "Varginha");
    expect(s.message).not.toContain("está fora do ar");
  });
  it("sem auditoria, comportamento antigo continua", () => {
    const s = buildScript(base, "Varginha", "none");
    expect(s.message).toContain("ainda não têm site");
  });
});

describe("raio-x com site auditado", () => {
  it("mostra nota, selo e motivos", () => {
    const x = buildBusinessXray({ ...base, website: "http://x.com.br", siteAudit: bad }, "Varginha");
    const siteRow = x.presence.find((i) => i.label === "Site próprio");
    expect(siteRow?.value).toBe("Nota 40/100 · Site ruim");
    expect(siteRow?.ok).toBe(false);
    expect(siteRow?.href).toBe("http://x.com.br");
    expect(x.siteIssues).toHaveLength(3);
    expect(x.opportunity).toContain("40/100");
    expect(x.opportunity).toContain("refaz");
  });
  it("bloqueado pede conferência manual", () => {
    const x = buildBusinessXray({ ...base, siteAudit: blocked }, "Varginha");
    expect(x.opportunity).toContain("confira manualmente");
    expect(x.siteIssues).toBeNull();
  });
  it("site ok não vira alvo", () => {
    const ok: SiteAudit = { score: 90, verdict: "ok", reasons: [], ms: 500 };
    const x = buildBusinessXray({ ...base, siteAudit: ok }, "Varginha");
    expect(x.opportunity).toContain("Não é o melhor alvo");
  });
});

describe("auditPain", () => {
  it("cada veredito tem dor própria", () => {
    expect(auditPain(down)).toContain("erro");
    expect(auditPain(bad)).toContain("celular");
  });
  it("rótulos do selo cobrem os quatro vereditos", () => {
    expect(Object.keys(VERDICT_LABEL).sort()).toEqual(["bad", "blocked", "down", "ok"]);
  });
});

describe("filtro de órgãos públicos (governo não é lead)", () => {
  it("domínio do governo sai", () => {
    expect(isPublicEntity({ name: "Prefeitura de Varginha", website: "https://www.varginha.mg.gov.br/" })).toBe(true);
    expect(isPublicEntity({ name: "Câmara", website: "https://camara.leg.br/" })).toBe(true);
  });
  it("escola e saúde públicas saem pelo nome", () => {
    expect(isPublicEntity({ name: "EE Coração De Jesus", cat: "place_of_learning", website: "http://eecoracaodejesus.com.br/" })).toBe(true);
    expect(isPublicEntity({ name: "Escola Municipal Matheus Tavares", website: "http://emmatheustavares.placeweb.site/" })).toBe(true);
    expect(isPublicEntity({ name: "UPA 24h Centro", website: "http://upa.gov.br/" })).toBe(true);
    expect(isPublicEntity({ name: "Hospital Municipal São Lucas", website: "http://hml.com.br/" })).toBe(true);
    expect(isPublicEntity({ name: "Universidade Federal de Juiz de Fora", website: "https://ufjf.br/" })).toBe(true);
  });
  it("categoria de governo da base sai", () => {
    expect(isPublicEntity({ name: "Posto Ipiranga", cat: "government_office", website: "http://x.com/" })).toBe(true);
  });
  it("negócio privado fica", () => {
    expect(isPublicEntity({ name: "Colégio Master", website: "http://www.colegiomastervga.com.br/" })).toBe(false);
    expect(isPublicEntity({ name: "UNIASSELVI", cat: "college_university", website: "https://uniasselvi.com.br/" })).toBe(false);
    expect(isPublicEntity({ name: "Hospital São Lucas (privado)", website: "http://hsl.com.br/" })).toBe(false);
    expect(isPublicEntity({ name: "Igreja Beata Nhá Chica", website: "http://ibnc.com.br/" })).toBe(false);
    expect(isPublicEntity({ name: "Escola de Inglês do Zé", website: "http://zeingles.com.br/" })).toBe(false);
    expect(isPublicEntity({ name: "Em Casa Decorações", website: "http://emcasa.com.br/" })).toBe(false);
    expect(isPublicEntity({ name: "EM Transportes e Logística", cat: "professional_service", website: "http://emtransportes.com.br/" })).toBe(false);
  });
});
