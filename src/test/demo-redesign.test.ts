import { describe, expect, it } from "vitest";
import { demoRedesignWhatsAppShare, redesignContextSchema } from "@/lib/demonstrations";

describe("Redesign mode (site refeito)", () => {
  it("builds a WhatsApp message with the problem found and the demo link", () => {
    const url = demoRedesignWhatsAppShare(
      "(32) 99999-1234",
      "Padaria Pão Quente",
      "https://gg.semsite.workers.dev/site/padaria-pao-quente/abc",
      "não abre direito no celular",
    );
    expect(url.startsWith("https://wa.me/5532999991234?text=")).toBe(true);
    const text = decodeURIComponent(url.split("text=")[1] ?? "");
    expect(text).toContain("Olá, Padaria Pão Quente!");
    expect(text).toContain("não abre direito no celular");
    expect(text).toContain("https://gg.semsite.workers.dev/site/padaria-pao-quente/abc");
    expect(text).toContain("sem compromisso");
  });
  it("falls back to the contact picker without a phone and to a generic reason", () => {
    const url = demoRedesignWhatsAppShare(
      "",
      "Cliente X",
      "https://gg.semsite.workers.dev/demo/abc",
      " ",
    );
    expect(url.startsWith("https://wa.me/?text=")).toBe(true);
    expect(decodeURIComponent(url)).toContain("tem problemas que afastam clientes");
  });
  it("mentions the expiry date when the link has one", () => {
    const url = demoRedesignWhatsAppShare(
      "32999991234",
      "Cliente X",
      "https://gg.semsite.workers.dev/demo/abc",
      "está fora do ar",
      "2027-01-10T12:00:00.000Z",
    );
    expect(decodeURIComponent(url)).toContain("O link fica no ar até 10/01/2027.");
  });
  it("validates the redesign context stored between pages", () => {
    expect(
      redesignContextSchema.safeParse({
        name: "Padaria Pão Quente",
        website: "https://padaria.example.br",
        pitch: "está lento para abrir",
      }).success,
    ).toBe(true);
    expect(redesignContextSchema.safeParse({ name: "P", website: "x", pitch: "" }).success).toBe(
      false,
    );
    expect(redesignContextSchema.safeParse({}).success).toBe(false);
  });
});
