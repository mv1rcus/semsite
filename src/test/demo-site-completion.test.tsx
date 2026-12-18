import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DemoSite } from "@/components/DemoSite";
import { fallbackDesign } from "@/lib/demo-design";
import { demoPhoneLink } from "@/lib/demonstrations";

const base = {
  name: "Forno do Bairro",
  category: "Pizzaria",
  headline: "Pizzaria",
  description: "Conceito ilustrativo",
  phone: "(19) 90000-1234",
  address: "Rua de Exemplo 42, Campinas",
};

describe("Demos completas", () => {
  it("guia por nicho, canal de consulta original e contato direto", () => {
    const result = render(<DemoSite demo={base} />);
    expect(screen.getByRole("heading", { name: "Monte seu pedido" })).toBeTruthy();
    expect(screen.getByText("Escolha tamanho e sabores")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Avaliações no Google" })).toBeTruthy();
    const google = screen.getByRole("link", { name: "Consultar no Google Maps" });
    const url = new URL(google.getAttribute("href")!);
    expect(url.origin).toBe("https://www.google.com");
    expect(url.searchParams.get("query")).toBe("Forno do Bairro, Rua de Exemplo 42, Campinas");
    expect(screen.queryByText("Quem já passou por aqui")).toBeNull();
    const contact = screen.getByRole("region", { name: "Contato e localização" });
    expect(
      within(contact).getByRole("link", { name: "Chamar no WhatsApp" }).getAttribute("href"),
    ).toBe("https://wa.me/5519900001234");
    result.unmount();
  });

  it("não adivinha empresa homônima sem localização nem cria botão sem telefone válido", () => {
    const result = render(<DemoSite demo={{ ...base, address: "", phone: "12345" }} />);
    expect(screen.queryByRole("heading", { name: "Avaliações no Google" })).toBeNull();
    const contact = screen.getByRole("region", { name: "Contato e localização" });
    expect(within(contact).queryByRole("link", { name: "Chamar no WhatsApp" })).toBeNull();
    expect(
      within(contact).getByText("O WhatsApp não foi informado nesta demonstração."),
    ).toBeTruthy();
    result.unmount();
  });

  it("estende o renderizador IA sem trocar serviços, mostrar resenhas antigas ou iniciar consulta externa", () => {
    const result = render(
      <DemoSite
        demo={{
          ...base,
          design: fallbackDesign({ ...base, services: ["Pizzas artesanais"] }),
          google_reviews: [{ text: "Não deve aparecer" }],
        }}
      />,
    );
    expect(screen.getByRole("heading", { name: "Pizzas artesanais" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Monte seu pedido" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Avaliações no Google" })).toBeTruthy();
    expect(screen.queryByText("Não deve aparecer")).toBeNull();
    const contact = screen.getByRole("region", { name: "Contato e localização" });
    expect(
      within(contact).getByRole("link", { name: "Chamar no WhatsApp" }).getAttribute("href"),
    ).toMatch(/^https:\/\/wa.me\/5519900001234\?text=/);
    result.unmount();
  });

  it("não exibe diferenciais inventados em links IA já salvos", () => {
    const result = render(
      <DemoSite
        demo={{
          ...base,
          design: {
            ...fallbackDesign(base),
            highlights: [{ t: "Mais de 10 anos de tradição", d: "Entrega sempre em 20 minutos." }],
          },
        }}
      />,
    );
    const info = screen.getByRole("region", { name: "Informações do negócio" });
    expect(within(info).getByText(base.address)).toBeTruthy();
    expect(within(info).getByText(base.phone)).toBeTruthy();
    expect(screen.queryByText("Mais de 10 anos de tradição")).toBeNull();
    expect(screen.queryByText("Entrega sempre em 20 minutos.")).toBeNull();
    result.unmount();
  });

  it("normaliza DDI sem confundir com o DDD 55", () => {
    expect(demoPhoneLink("+55 (55) 90000-1234")).toBe("https://wa.me/5555900001234");
    expect(demoPhoneLink("(55) 90000-1234")).toBe("https://wa.me/5555900001234");
    expect(demoPhoneLink("(32) 3123-4567")).toBe("https://wa.me/553231234567");
    expect(demoPhoneLink("90000-1234")).toBeNull();
  });
});
