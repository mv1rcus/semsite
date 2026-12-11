import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const BUCKETS = ["avatars", "post-media"] as const;

// Apaga os arquivos que o usuário enviou (pasta com o id dele em cada bucket).
async function removeUserFiles(admin: any, userId: string) {
  for (const bucket of BUCKETS) {
    const { data } = await admin.storage.from(bucket).list(userId, { limit: 1000 });
    const paths = (data ?? []).map((f: { name: string }) => `${userId}/${f.name}`);
    if (paths.length) await admin.storage.from(bucket).remove(paths);
  }
}

// E-mail de confirmação. Vai pelo remetente transacional (Brevo, com relay de fallback)
// e fica registrado em email_log como os demais. Nunca derruba a exclusão.
async function sendDeletionEmail(to: string, userId: string): Promise<boolean> {
  if (!to) return false;
  const configured = Boolean(process.env["BREVO_API_KEY"] || (process.env["MAIL_RELAY_URL"] && process.env["MAIL_RELAY_TOKEN"]));
  if (!configured) return false;
  const { sendOnce } = await import("@/lib/email.server");
  const { accountDeletedEmail } = await import("@/lib/email-templates");
  await sendOnce(`account-deleted-${userId}`, "account_deleted", accountDeletedEmail(to));
  return true;
}

export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { confirm: string }) => {
    if (d.confirm !== "EXCLUIR") throw new Error("Confirmação inválida");
    return d;
  })
  .handler(async ({ context }): Promise<{ ok: true; emailSent: boolean } | { ok: false; error: string }> => {
    const { userId, supabase } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin as any;
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const email = user?.email ?? "";

      // 1) Dados do usuário. Tabelas sem chave estrangeira pra auth.users são apagadas na mão.
      const del = async (table: string, col: string) => {
        const { error } = await admin.from(table).delete().eq(col, userId);
        if (error) throw new Error(`${table}: ${error.message}`);
      };
      await removeUserFiles(admin, userId);
      await del("post_comments", "user_id");
      await del("post_likes", "user_id");
      await del("post_reposts", "user_id");
      await del("posts", "user_id");
      await del("follows", "follower_id");
      await del("follows", "following_id");
      await del("profile_likes", "liker_id");
      await del("profile_likes", "profile_id");
      await del("direct_messages", "sender_id");
      await del("direct_messages", "recipient_id");
      await del("contacted_leads", "user_id");
      await del("search_usage", "user_id");
      await del("verified_profiles", "profile_id");
      await del("profiles", "id");

      // 2) Conta de login.
      const { error: authErr } = await admin.auth.admin.deleteUser(userId);
      if (authErr) throw new Error(authErr.message);

      // 3) Confirmação por e-mail (depois de tudo apagado).
      const emailSent = await sendDeletionEmail(email, userId);
      return { ok: true, emailSent };
    } catch (e) {
      console.error("deleteMyAccount", e);
      return { ok: false, error: "Não foi possível excluir sua conta agora. Tente de novo ou escreva para semsiteapp@outlook.com." };
    }
  });
