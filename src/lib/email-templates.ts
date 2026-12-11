// Textos dos e-mails transacionais do SemSite (PT-BR, assinados só "SemSite").
import type { MailMessage } from "@/lib/email.server";

const SITE = "https://gg.semsite.workers.dev";
const CONTACT = "semsiteapp@outlook.com";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function layout(title: string, paragraphs: string[], cta?: { label: string; href: string }) {
  const body = paragraphs.map((p) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.55;color:#e8e8ee">${esc(p)}</p>`).join("");
  const button = cta
    ? `<p style="margin:22px 0"><a href="${cta.href}" style="background:#e5134b;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:600;font-size:15px;display:inline-block">${esc(cta.label)}</a></p>`
    : "";
  return `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#0d0d12;padding:24px 12px;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:520px;margin:0 auto;background:#16161d;border-radius:14px;padding:28px">
<img src="${SITE}/favicon.png" width="40" height="40" alt="SemSite" style="display:block;margin-bottom:18px;border-radius:8px">
<h1 style="margin:0 0 16px;font-size:20px;color:#fff">${esc(title)}</h1>${body}${button}
<p style="margin:22px 0 0;font-size:13px;color:#9a9aa8">SemSite · dúvidas? Responda este e-mail ou escreva para ${CONTACT}</p>
</div></body></html>`;
}

function plain(title: string, paragraphs: string[], cta?: { label: string; href: string }) {
  return [title, "", ...paragraphs, ...(cta ? ["", `${cta.label}: ${cta.href}`] : []), "", `SemSite · ${CONTACT}`].join("\n");
}

function build(to: string, subject: string, title: string, paragraphs: string[], cta?: { label: string; href: string }): MailMessage {
  return { to, subject, html: layout(title, paragraphs, cta), text: plain(title, paragraphs, cta) };
}

export function ticketOpenedEmail(to: string, number: number, subject: string): MailMessage {
  return build(
    to,
    `Recebemos seu ticket #${number}`,
    `Ticket #${number} recebido`,
    [
      `Recebemos sua mensagem sobre "${subject}". Seu número de atendimento é #${number}.`,
      "Vamos responder por e-mail assim que possível. Guarde este número se precisar falar de novo sobre o mesmo assunto.",
    ],
  );
}

export function ticketReplyEmail(to: string, number: number, subject: string, reply: string): MailMessage {
  const paragraphs = reply.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  return build(
    to,
    `Resposta ao seu ticket #${number}`,
    `Resposta ao ticket #${number}`,
    [`Sobre: ${subject}`, ...paragraphs, "Se precisar de mais alguma coisa, abra um novo ticket em " + SITE + "/suporte citando o número #" + number + "."],
  );
}

export function welcomeEmail(to: string): MailMessage {
  return build(
    to,
    "Bem-vindo ao SemSite",
    "Sua conta foi criada",
    [
      "Sua conta no SemSite está pronta. Agora é só entrar, buscar negócios sem site e mostrar a eles uma demonstração pronta.",
      "Tudo é gratuito e liberado: buscas sem limite, demonstrações, mensagem personalizada e análise.",
      "Precisa de ajuda? Abra um ticket em " + SITE + "/suporte ou responda este e-mail.",
    ],
    { label: "Abrir o SemSite", href: SITE },
  );
}

export function accountDeletedEmail(to: string): MailMessage {
  return build(
    to,
    "Sua conta no SemSite foi excluída",
    "Conta excluída",
    [
      "Sua conta no SemSite foi excluída e seus dados foram apagados.",
      "Se você não fez isso, responda este e-mail agora.",
      "Obrigado por ter usado o SemSite.",
    ],
  );
}
