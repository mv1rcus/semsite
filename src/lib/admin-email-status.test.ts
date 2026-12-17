import { describe, expect, it } from "vitest";
import { describeAdminEmail } from "./admin-email-status";

describe("status de e-mail do painel", () => {
  it("reconhece o Brevo mesmo sem o relay legado", () => {
    expect(describeAdminEmail({ BREVO_API_KEY: "private-key" })).toEqual({
      provider: "brevo",
      health: { name: "Envio de e-mail", ok: true, detail: "Brevo configurado" },
    });
  });

  it("mostra o provedor principal quando os dois existem", () => {
    expect(describeAdminEmail({ BREVO_API_KEY: "key", MAIL_RELAY_URL: "url", MAIL_RELAY_TOKEN: "token" }).provider).toBe("brevo");
  });

  it("reconhece o relay legado completo", () => {
    expect(describeAdminEmail({ MAIL_RELAY_URL: "url", MAIL_RELAY_TOKEN: "token" })).toMatchObject({ provider: "relay", health: { ok: true } });
  });

  it.each([{}, { MAIL_RELAY_URL: "url" }, { MAIL_RELAY_TOKEN: "token" }, { BREVO_API_KEY: "" }])("sinaliza falta de configuração para %j", (env) => {
    expect(describeAdminEmail(env)).toMatchObject({ provider: "none", health: { ok: false } });
  });
});
