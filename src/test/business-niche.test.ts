import { describe, it, expect } from "vitest";
import { cleanBusinessName, detectNiche, detectFeedNiche } from "@/lib/business-niche";
describe("detector de ramo", () => {
  it("corrige 'Serviços' pelo nome", () => {
    expect(detectNiche("PAPAGAIO COLORIDO GRÁFICA - QUALIDADE", "Serviços")).toBe("Gráfica");
    expect(detectNiche("COPY UDI ART | COPIADORA", "Serviços")).toBe("Copiadora e gráfica");
  });
  it("usa a busca como desempate", () => expect(detectNiche("Silva & Souza", "Consultoria", "advogado")).toBe("Advocacia"));
  it("limpa nome do Google", () => expect(cleanBusinessName("PAPAGAIO COLORIDO GRÁFICA - QUALIDADE EM IMPRESSÃO!")).toBe("Papagaio Colorido Gráfica"));
});
import { matchesSearch } from "@/lib/business-niche";
describe("busca fiel ao ramo", () => {
  it("busca advogado descarta costureira", () => expect(matchesSearch("Ateliê da Maria Costureira", "Serviços", "Advogado")).toBe(false));
  it("busca advogado mantém escritório", () => expect(matchesSearch("Silva Advocacia", "Serviços", "Advogado")).toBe(true));
  it("mantém nome genérico", () => expect(matchesSearch("Silva & Souza", "Consultoria", "Advogado")).toBe(true));
});

describe("ramo não confunde palavra solta", () => {
  const casos: [string, string | null, string][] = [
    ["Oficina do Lanche", null, "Hamburgueria"],
    ["Oficina do Lanche", "Oficina mecânica", "Oficina mecânica"],
    ["Flores da Cunha Material de Construção", null, "Material de construção"],
    ["Tatuí Pizzaria", null, "Pizzaria"],
    ["Bolonha Gesso", null, "Gesseiro"],
    ["Escola de Samba Vai-Vai", null, "Escola de samba"],
    ["Barbosa Auto Peças", null, "Autopeças"],
    ["Barbearia do Zé", null, "Barbearia"],
    ["Oficina do Zé", null, "Oficina mecânica"],
    ["Casa do Bolo", null, "Confeitaria"],
  ];
  for (const [nome, cat, esperado] of casos) it(`${nome} (${cat ?? "sem categoria"})`, () => expect(detectNiche(nome, cat)).toBe(esperado));
  it("busca oficina descarta Oficina do Lanche", () => expect(matchesSearch("Oficina do Lanche", null, "oficina mecânica")).toBe(false));
  it("busca oficina mantém oficina de verdade", () => expect(matchesSearch("Auto Mecânica Silva", null, "oficina mecânica")).toBe(true));
});
it("Misscake segue confeitaria", () => expect(detectNiche("Misscakejf", null)).toBe("Confeitaria"));

describe("ramo em camadas (forte vence fraco)", () => {
  const casos: [string, string][] = [
    ["Pizzaria Beleza", "Pizzaria"],
    ["Oficina de Arte", "Serviços locais"],
    ["Cãotinho da Beleza Petshop", "Pet shop"],
    ["Divino Lanches Tatuí", "Hamburgueria"],
    ["Sorria Tatuí", "Serviços locais"],
    ["Aline Cunha Advogada", "Advocacia"],
  ];
  for (const [nome, esperado] of casos) it(nome, () => expect(detectNiche(nome, null)).toBe(esperado));
});

import { reviewNiches, type FollowUpClient } from "@/lib/follow-up";
describe("Revisar ramo", () => {
  const c = (name: string, category: string | null) => ({ id: name, name, category } as unknown as FollowUpClient);
  it("sugere só quando o nome indica outro ramo", () => {
    const r = reviewNiches([c("Oficina do Lanche", "Oficina mecânica"), c("Barbearia do Zé", "Barbearia"), c("Studio X", "Serviços locais")]);
    expect(r).toEqual([{ id: "Oficina do Lanche", name: "Oficina do Lanche", before: "Oficina mecânica", after: "Hamburgueria" }]);
  });
});

describe("açaiteria e sorveteria separadas", () => {
  const casos: [string, string][] = [
    ["Açaí do Zé", "Açaiteria"], ["Sorveteria Gelato", "Sorveteria"], ["Açaí e Sorvetes Polar", "Açaiteria e sorveteria"], ["Sorvetes e Açaí da Vila", "Açaiteria e sorveteria"],
  ];
  for (const [nome, esperado] of casos) it(nome, () => expect(detectNiche(nome, null)).toBe(esperado));
  it("busca sorveteria mantém quem vende os dois e tira açaiteria pura", () => {
    expect(matchesSearch("Açaí e Sorvetes Polar", null, "sorveteria")).toBe(true);
    expect(matchesSearch("Açaí do Zé", null, "sorveteria")).toBe(false);
  });
});

describe("categoria estruturada da base Overture (feed Serviço urgente)", () => {
  it("traduz a categoria crua quando o nome não diz o ramo", () => {
    expect(detectNiche("IEQ Vila Nova", null, "christian_place_of_worship")).toBe("Igreja");
    expect(detectNiche("Provetá Ilha Grande", null, "hotel")).toBe("Hotel");
    expect(detectNiche("Cia do Sorriso", null, "dental_clinic")).toBe("Dentista");
    expect(detectNiche("Desafio Jovem Peniel", null, "place_of_learning")).toBe("Escola");
    expect(detectNiche("Ana Helena Matsumoto Imoveis", null, "real_estate_service")).toBe("Imobiliária");
  });
  it("o nome continua vencendo quando diz o ramo", () => {
    expect(detectNiche("Pizzaria do Bairro", null, "hotel")).toBe("Pizzaria");
    expect(detectNiche("Restaurante Flutuante do Bacana", null, "restaurant")).toBe("Restaurante");
  });
  it("categoria desconhecida cai no rótulo genérico, nunca no texto cru em inglês", () => {
    expect(detectNiche("XPTO", null, "something_unmapped")).toBe("Serviços locais");
  });
});

describe("rótulo do card da varredura (nome vence a base)", () => {
  it("hotel com categoria velha de autopeças vira Hotel", () => expect(detectFeedNiche("Pousada Bela Vista", "vehicle_parts_store")).toBe("Hotel"));
  it("hotel com categoria de hotel segue Hotel", () => expect(detectFeedNiche("Hotel Fazenda Maria", "hotel")).toBe("Hotel"));
  it("nome forte de autopeças vence categoria de hotel", () => expect(detectFeedNiche("Barbosa Auto Peças", "hotel")).toBe("Autopeças"));
  it("sem sinal no nome, usa a categoria da base", () => expect(detectFeedNiche("Silva & Filhos", "vehicle_parts_store")).toBe("Autopeças"));
  it("sem nome nem categoria reconhecida, cai no genérico", () => expect(detectFeedNiche("Silva & Filhos", null)).toBe("Serviços locais"));
});
