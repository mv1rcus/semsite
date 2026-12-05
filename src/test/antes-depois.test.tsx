import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AntesDepoisCard } from "@/components/AntesDepoisCard";
import {
  ANTES_DEPOIS_COLORS,
  ANTES_DEPOIS_SIZE,
  antesDepoisFileName,
  buildAntesDepoisModel,
  drawAntesDepois,
  exemploAntesDepois,
  loadAntesDepoisPhoto,
  renderAntesDepoisToCanvas,
} from "@/lib/antes-depois";

// Dados fictícios (Padaria do João) — nunca um negócio real.
const EXEMPLO = {
  name: "Padaria do João",
  category: "Padaria",
  catalogTitle: "Produtos",
  items: [
    { title: "Pão Francês", price: "R$ 1,50" },
    { title: "Coxinha", price: "R$ 5,00" },
    { title: "Bolo de Chocolate", price: "R$ 12,00" },
    { title: "Café Especial", price: "R$ 4,00" },
  ],
};

describe("buildAntesDepoisModel", () => {
  it("monta o modelo com nome, segmento, cardápio e até 4 itens", () => {
    const model = buildAntesDepoisModel(EXEMPLO);
    expect(model.name).toBe("Padaria do João");
    expect(model.category).toBe("Padaria");
    expect(model.catalogTitle).toBe("Produtos");
    expect(model.items).toHaveLength(4);
    expect(model.items[0]).toEqual({ title: "Pão Francês", price: "R$ 1,50" });
    expect(model.footer).toBe("Quer o seu assim?");
    expect(model.hasPhoto).toBe(false);
  });

  it("limita a 4 itens e descarta títulos vazios", () => {
    const model = buildAntesDepoisModel({
      name: "Padaria do João",
      items: [
        { title: "A" },
        { title: "  " },
        { title: "B" },
        { title: "C" },
        { title: "D" },
        { title: "E" },
      ],
    });
    expect(model.items.map((i) => i.title)).toEqual(["A", "B", "C", "D"]);
  });

  it("usa fallbacks quando faltam nome, segmento e cardápio", () => {
    const model = buildAntesDepoisModel({ name: "   ", items: [] });
    expect(model.name).toBe("Seu negócio");
    expect(model.category).toBe("Serviços locais");
    expect(model.catalogTitle).toBe("Cardápio");
    expect(model.items).toEqual([]);
    expect(model.city).toBeNull();
  });

  it("aceita sem foto e sem itens — a imagem sai com as linhas genéricas", () => {
    const model = buildAntesDepoisModel({ name: "Barbearia do Zé", category: "Barbearia" });
    expect(model.hasPhoto).toBe(false);
    expect(model.photoUrl).toBeNull();
    expect(model.items).toEqual([]);
  });

  it("marca hasPhoto quando há URL de foto", () => {
    const model = buildAntesDepoisModel({ ...EXEMPLO, photoUrl: "/assets/demo-bakery.jpg" });
    expect(model.hasPhoto).toBe(true);
    expect(model.photoUrl).toBe("/assets/demo-bakery.jpg");
  });
});

describe("exemploAntesDepois", () => {
  it("é o exemplo fictício da Padaria do João, com 4 itens", () => {
    const model = exemploAntesDepois();
    expect(model.name).toBe("Padaria do João");
    expect(model.items).toHaveLength(4);
  });
});

describe("antesDepoisFileName", () => {
  it("gera um nome de arquivo seguro a partir do nome do negócio", () => {
    expect(antesDepoisFileName("Padaria do João")).toBe("antes-depois-padaria-do-joao.png");
    expect(antesDepoisFileName("  ")).toBe("antes-depois-negocio.png");
  });
});

describe("paleta", () => {
  it("só usa preto, off-white e vermelho — nunca azul", () => {
    const palette = Object.values(ANTES_DEPOIS_COLORS).join(" ").toLowerCase();
    expect(palette).not.toContain("blue");
    expect(palette).not.toContain("#0000ff");
    expect(ANTES_DEPOIS_COLORS.black).toBe("#0F0F0F");
    expect(ANTES_DEPOIS_COLORS.offWhite).toBe("#FAF7F2");
    expect(ANTES_DEPOIS_COLORS.red).toBe("#C8102E");
    expect(ANTES_DEPOIS_SIZE).toBe(1080);
  });
});

describe("canvas", () => {
  it("não lança exceção quando o canvas não existe (jsdom) — devolve false/null", () => {
    const model = exemploAntesDepois();
    const canvas = document.createElement("canvas");
    expect(() => drawAntesDepois(canvas, model)).not.toThrow();
    expect(drawAntesDepois(canvas, model)).toBe(false);
    expect(() => renderAntesDepoisToCanvas(model)).not.toThrow();
    expect(renderAntesDepoisToCanvas(model)).toBeNull();
  });

  it("drawAntesDepois devolve false com um canvas sem contexto 2D", () => {
    const fake = { getContext: () => null } as unknown as HTMLCanvasElement;
    expect(drawAntesDepois(fake, exemploAntesDepois())).toBe(false);
  });

  it("loadAntesDepoisPhoto devolve null sem URL e sem lançar exceção", async () => {
    await expect(loadAntesDepoisPhoto(null)).resolves.toBeNull();
    await expect(loadAntesDepoisPhoto("")).resolves.toBeNull();
  });
});

describe("AntesDepoisCard", () => {
  it("mostra a prévia com HOJE, COM SEMSITE e o rodapé, e baixa a imagem", async () => {
    const model = buildAntesDepoisModel(EXEMPLO);
    render(<AntesDepoisCard model={model} />);
    expect(screen.getByText("HOJE")).toBeTruthy();
    expect(screen.getByText("COM SEMSITE")).toBeTruthy();
    expect(screen.getByText("Quer o seu assim?")).toBeTruthy();
    expect(screen.getByText("sem foto")).toBeTruthy();
    expect(screen.getByText(/sem cardápio/)).toBeTruthy();
    expect(screen.getByText(/sem site/)).toBeTruthy();
    expect(screen.getByText("Pão Francês")).toBeTruthy();
    expect(screen.getByText("R$ 1,50")).toBeTruthy();
    expect(screen.getByText("Falar no WhatsApp")).toBeTruthy();

    const download = screen.getByRole("button", { name: /Baixar imagem/i });
    fireEvent.click(download);
    // Sem canvas no jsdom, o botão avisa que não foi possível gerar.
    expect(await screen.findByRole("status")).toHaveTextContent(/não foi possível gerar/i);
  });

  it("mostra as linhas genéricas quando não há itens de cardápio", () => {
    const model = buildAntesDepoisModel({ name: "Barbearia do Zé", category: "Barbearia" });
    render(<AntesDepoisCard model={model} />);
    expect(screen.getByText("Cardápio completo")).toBeTruthy();
    expect(screen.getByText("Fotos do negócio")).toBeTruthy();
    expect(screen.getByText("Botão de WhatsApp")).toBeTruthy();
  });

  it("o botão de compartilhar existe e não quebra sem Web Share", async () => {
    vi.stubGlobal("navigator", { ...navigator, canShare: undefined, share: undefined });
    const model = buildAntesDepoisModel(EXEMPLO);
    render(<AntesDepoisCard model={model} />);
    fireEvent.click(screen.getByRole("button", { name: /Compartilhar no WhatsApp/i }));
    expect(await screen.findByRole("status")).toHaveTextContent(/não foi possível gerar/i);
    vi.unstubAllGlobals();
  });
});
