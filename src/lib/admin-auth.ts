// Gate do painel admin (/contas). O dono original entra pelo id fixo; admins
// extras entram pelo e-mail da conta autenticada, sem precisar de novo deploy
// quando a conta ainda nem existe (ex.: cadastro feito depois do deploy).
export const OWNER_ID = "60254e77-1a4c-4be8-8b77-3d29a537785f";
export const ADMIN_EMAILS = ["marcus007barbosaz@gmail.com"];

export function isAdminIdentity(user: { id?: string | null; email?: string | null } | null | undefined): boolean {
  if (!user) return false;
  if (user.id === OWNER_ID) return true;
  const email = (user.email ?? "").trim().toLowerCase();
  return email !== "" && ADMIN_EMAILS.includes(email);
}

/** Checagem no servidor: context.userId vem do middleware; o e-mail é buscado com a service key. */
export async function requireAdmin(userId: unknown): Promise<void> {
  if (userId === OWNER_ID) return;
  if (typeof userId !== "string" || userId === "") throw new Error("Não autorizado");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await (supabaseAdmin as any).auth.admin.getUserById(userId);
  if (error || !isAdminIdentity(data?.user)) throw new Error("Não autorizado");
}
