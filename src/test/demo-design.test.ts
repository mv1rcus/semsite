import { describe, expect, it } from "vitest";
import { aiDesignSchema, ensureAccentContrast, fallbackDesign, resolvePalette, sanitizeDesign } from "@/lib/demo-design";
import { extractAiJson } from "@/lib/demo-ai.server";

const base = { name: "Barbearia do Zé", category: "Barbearia", address: "Rua A, 123 - Centro, Formosa - GO" };

describe("fallbackDesign", () => {
  it("gera um design válido para qualquer ramo", () => {
    for (const category of ["Restaurante", "Academia", "Advogado", "Clínica", "Salão de beleza", "Pet shop", "Oficina", "Serviços locais"]) {
      const design = fallbackDesign({ name: "Negócio Teste", category });
      expect(aiDesignSchema.safeParse(design).success, category).toBe(true);
    }
  });

  it("é determinístico para o mesmo negócio e varia entre negócios", () => {
    const a1 = fallbackDesign(base);
    const a2 = fallbackDesign(base);
    expect(a1).toEqual(a2);
    const outros = new Set(
      ["Padaria Pão Quente", "Studio Unhas da Ana", "Auto Elétrica Central", "Clínica Sorriso", "Pet Amigo", "Advocacia Lima", "Burger House", "Gráfica Rápida"]
        .map((name) => JSON.stringify(fallbackDesign({ name, category: "Serviços locais" }))),
    );
    expect(outros.size).toBeGreaterThan(1);
  });

  it("não inventa serviços no fallback", () => {
    const design = fallbackDesign({ ...base, services: ["Corte", "Barba"] });
    expect(design.services.map((s) => s.title)).toEqual(["Corte", "Barba"]);
  });
});

describe("sanitizeDesign", () => {
  it("tolera resposta imperfeita da IA (headline picada, fonts com lista)", () => {
    const imperfeito = {
      mood: "simpatico, eficiente", mode: "light", accent: "#964B00", hero: "center",
      fonts: "editorial, soft",
      headline: ["Seu", "proximo", "atendimento", "comeca", "aqui"],
      accentWords: ["seu", "proximo"],
      sub: "Orcamento gratis e resposta no mesmo dia, direto pelo WhatsApp.",
      cta: "Pedir orcamento", ctaSecondary: "Ver servicos",
      highlights: [], servicesTitle: "Servicos", services: [],
      aboutTitle: "Sobre a Oficina", about: "Atendimento proximo e direto com a equipe.",
    };
    const limpo = sanitizeDesign(imperfeito, { name: "Oficina Volta Rapida", category: "Servicos locais" });
    expect(limpo).not.toBeNull();
    expect(limpo!.fonts).toBe("editorial");
    expect(limpo!.headline.length).toBeLessThanOrEqual(3);
    expect(limpo!.headline.every((l) => l.length <= 48)).toBe(true);
  });

  it("remove serviços inventados pela IA e mantém os oferecidos", () => {
    const valido = fallbackDesign({ ...base, services: ["Corte", "Barba"] });
    const comInventado = { ...valido, services: [...valido.services, { title: "Plano VIP anual", blurb: "Inventado." }] };
    const limpo = sanitizeDesign(comInventado, { ...base, services: ["Corte", "Barba"] });
    expect(limpo?.services.map((s) => s.title)).toEqual(["Corte", "Barba"]);
  });

  it("rejeita JSON fora do formato", () => {
    expect(sanitizeDesign({ mood: "x" }, base)).toBeNull();
    expect(sanitizeDesign("não é objeto", base)).toBeNull();
  });
});

describe("extractAiJson", () => {
  it("extrai JSON de resposta com bloco de raciocínio e markdown", () => {
    const raw = `<think>pensando alto aqui... {"lixo":1}</think>\n\`\`\`json\n{"mood":"calmo"}\n\`\`\``;
    expect(extractAiJson(raw)).toEqual({ mood: "calmo" });
  });

  it("devolve null quando não há JSON", () => {
    expect(extractAiJson("sem json nenhum")).toBeNull();
  });
});

describe("paleta", () => {
  it("garante contraste mínimo do destaque sobre o fundo", () => {
    const ajustado = ensureAccentContrast("#222222", "#0c0c0c");
    expect(ajustado.toLowerCase()).not.toBe("#222222");
  });

  it("resolve fundos padrão por modo", () => {
    const design = fallbackDesign(base);
    const p = resolvePalette({ ...design, background: undefined });
    expect(p.bg).toBe(design.mode === "dark" ? "#0c0c0c" : "#f7f5f0");
    expect(p.accent.toLowerCase()).toBe(ensureAccentContrast(design.accent, p.bg).toLowerCase());
  });
});
