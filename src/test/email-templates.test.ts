import { describe, expect, it } from "vitest";
import { ticketOpenedEmail, ticketReplyEmail } from "@/lib/email-templates";
import { welcomeEmail } from "@/lib/email-templates";

describe("ticket emails", () => {
  it("inclui o número do ticket e escapa HTML", () => {
    const a = ticketOpenedEmail("a@b.com", 7, "Oi <b>");
    expect(a.subject).toContain("#7");
    expect(a.html).not.toContain("<b>");
    const r = ticketReplyEmail("a@b.com", 7, "Assunto", "Linha 1\nLinha 2 <script>");
    expect(r.subject).toContain("#7");
    expect(r.html).not.toContain("<script>");
  });
});

describe("boas-vindas", () => {
  it("boas-vindas assinada só SemSite", () => {
    expect(welcomeEmail("a@b.co").subject).toMatch(/Bem-vindo/);
    expect(welcomeEmail("a@b.co").html).not.toMatch(/Marcus/i);
  });
  it("boas-vindas diz que tudo é gratuito", () => {
    expect(welcomeEmail("a@b.co").text).toContain("gratuito");
  });
});
