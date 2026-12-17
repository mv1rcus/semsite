import { beforeEach, describe, expect, it, vi } from "vitest";
import { isUrgentContactsChange, readUrgentContacts, setUrgentContact } from "@/lib/urgent-contacts";

beforeEach(() => localStorage.clear());

describe("marcação de contato do Serviço urgente", () => {
  it("persiste só os IDs marcados, sem duplicar nem mexer nos demais", () => {
    expect([...readUrgentContacts(localStorage)]).toEqual([]);
    setUrgentContact(localStorage, "lead-a", true);
    setUrgentContact(localStorage, "lead-a", true);
    setUrgentContact(localStorage, "lead-b", true);
    expect([...readUrgentContacts(localStorage)]).toEqual(["lead-a", "lead-b"]);
    setUrgentContact(localStorage, "lead-a", false);
    expect([...readUrgentContacts(localStorage)]).toEqual(["lead-b"]);
  });

  it("não grava nem remove o histórico da aba Buscar", () => {
    localStorage.setItem("contacted-leads", '["outro-lead"]');
    setUrgentContact(localStorage, "lead-a", true);
    expect(localStorage.getItem("contacted-leads")).toBe('["outro-lead"]');
  });

  it("ignora valores corrompidos e entradas inválidas", () => {
    const getItem = vi.fn().mockReturnValueOnce("{").mockReturnValueOnce('{"x":true}').mockReturnValueOnce('[null,2,"","ok"]');
    expect([...readUrgentContacts({ getItem })]).toEqual([]);
    expect([...readUrgentContacts({ getItem })]).toEqual([]);
    expect([...readUrgentContacts({ getItem })]).toEqual(["ok"]);
  });

  it("deixa falhas de gravação visíveis à rota em vez de afirmar que salvou", () => {
    const setItem = vi.fn(() => { throw new Error("quota"); });
    expect(() => setUrgentContact({ getItem: () => null, setItem }, "lead-a", true)).toThrow("quota");
  });

  it("reconhece alterações da mesma marcação em outra aba", () => {
    setUrgentContact(localStorage, "lead-a", true);
    expect(isUrgentContactsChange(localStorage.key(0))).toBe(true);
    expect(isUrgentContactsChange(null)).toBe(true);
    expect(isUrgentContactsChange("contacted-leads")).toBe(false);
  });
});
