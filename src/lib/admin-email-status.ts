export type AdminEmailProvider = "brevo" | "relay" | "none";

type MailEnv = Readonly<Record<string, string | undefined>>;

// Mirror the sender's priority: Brevo first, then a fully configured legacy relay.
// Configuration is not a delivery check. Do not expose any secret values.
export function describeAdminEmail(env: MailEnv): {
  provider: AdminEmailProvider;
  health: { name: string; ok: boolean; detail: string };
} {
  const name = "Envio de e-mail";
  if (env.BREVO_API_KEY) {
    return { provider: "brevo", health: { name, ok: true, detail: "Brevo configurado" } };
  }
  if (env.MAIL_RELAY_URL && env.MAIL_RELAY_TOKEN) {
    return { provider: "relay", health: { name, ok: true, detail: "Relay legado configurado" } };
  }
  return { provider: "none", health: { name, ok: false, detail: "Nenhum serviço de envio configurado" } };
}
