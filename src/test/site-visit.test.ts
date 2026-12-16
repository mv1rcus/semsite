import { describe, expect, it } from "vitest";
import { buildFormBody, findContactForm, parseOldSiteProfile, publicHttpUrl } from "@/lib/site-visit.server";

const PAGE = `<!doctype html><html><head>
<title>Padaria Pão Quente — Pães e bolos em Curitiba</title>
<meta name="description" content="Padaria artesanal em Curitiba. Pães, bolos e cafés especiais todos os dias.">
</head><body>
<nav><a href="/">Início</a><a href="/paes">Pães artesanais</a><a href="/bolos">Bolos caseiros</a><a href="/contato">Contato</a></nav>
<h2>Encomendas para festas</h2>
<h3>Café da manhã colonial</h3>
<p>Ligue (41) 99876-1234 ou escreva para contato@paoquente.com.br</p>
<form action="/contato/enviar" method="post">
  <input type="hidden" name="token" value="abc123">
  <input type="text" name="nome">
  <input type="email" name="email">
  <input type="tel" name="telefone">
  <textarea name="mensagem"></textarea>
  <button type="submit">Enviar</button>
</form>
</body></html>`;

const url = new URL("https://paoquente.example.br/");

describe("Old site reading (modo site refeito)", () => {
  it("blocks private and non-web addresses (SSRF guard)", () => {
    for (const raw of ["http://127.0.0.1/admin", "http://192.168.0.1", "http://10.0.0.4", "http://localhost", "ftp://example.com", "http://example.com:22", "http://user:pass@example.com"]) {
      expect(() => publicHttpUrl(raw)).toThrow();
    }
    expect(publicHttpUrl("paoquente.com.br").href).toBe("https://paoquente.com.br/");
    expect(publicHttpUrl("http://example.com:443/x").hostname).toBe("example.com");
  });

  it("extracts real public data from the old site", () => {
    const profile = parseOldSiteProfile(PAGE, url);
    expect(profile.title).toContain("Padaria Pão Quente");
    expect(profile.description).toContain("Padaria artesanal");
    expect(profile.phones.some((p) => p.includes("99876-1234"))).toBe(true);
    expect(profile.emails).toContain("contato@paoquente.com.br");
    expect(profile.services).toContain("Pães artesanais");
    expect(profile.services).toContain("Encomendas para festas");
    expect(profile.services).not.toContain("Início");
    expect(profile.services).not.toContain("Contato");
  });

  it("finds the contact form and keeps hidden fields", () => {
    const form = findContactForm(PAGE, url);
    expect(form).not.toBeNull();
    expect(form?.action).toBe("https://paoquente.example.br/contato/enviar");
    expect(form?.hasCaptcha).toBe(false);
    expect(form?.fields.find((f) => f.name === "token")).toEqual({ name: "token", kind: "hidden", value: "abc123" });
    const body = buildFormBody(form!, { email: "vendedor@teste.br", phone: "41999990000", name: "Vendedor", message: "Olá! Montei uma versão nova do site: https://gg.semsite.workers.dev/demo/x" });
    expect(body.get("token")).toBe("abc123");
    expect(body.get("email")).toBe("vendedor@teste.br");
    expect(body.get("mensagem")).toContain("versão nova");
  });

  it("refuses forms that post to another site or show captcha", () => {
    const external = `<form action="https://outro.example.net/enviar" method="post"><textarea name="mensagem"></textarea></form>`;
    expect(findContactForm(external, url)).toBeNull();
    const captcha = `<form action="/enviar" method="post"><textarea name="mensagem"></textarea><div class="g-recaptcha" data-sitekey="x"></div></form>`;
    expect(findContactForm(captcha, url)?.hasCaptcha).toBe(true);
    const get = `<form action="/busca" method="get"><textarea name="q"></textarea></form>`;
    expect(findContactForm(get, url)).toBeNull();
  });
});
