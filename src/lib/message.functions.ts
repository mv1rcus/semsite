import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { DEFAULT_SETTINGS, MESSAGE_SUGGESTIONS, fillTemplate, type MessageSettings } from "./message";

const messageSettingsSchema = z.object({
  senderName: z.string().max(80),
  template: z.string().trim().min(1, "Escreva uma mensagem antes de salvar.").max(2000),
});

const renderMessageSchema = z.object({
  template: z.string().trim().min(1).max(2000),
  businessName: z.string().max(120),
  senderName: z.string().max(80),
});

export const getCustomMessageSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ settings: MessageSettings; suggestions: typeof MESSAGE_SUGGESTIONS }> => {
    const { assertVerified } = await import("./verified-guard.server");
    await assertVerified(context.supabase, "Mensagem personalizada");
    const { data } = await context.supabase
      .from("user_store")
      .select("data")
      .eq("user_id", context.userId)
      .eq("kind", "message_settings")
      .eq("item_id", "welcome")
      .maybeSingle();
    const raw = data?.data as { senderName?: unknown; template?: unknown } | null | undefined;
    const settings: MessageSettings = raw && typeof raw.template === "string" && raw.template.trim()
      ? { senderName: typeof raw.senderName === "string" ? raw.senderName : "", template: raw.template }
      : DEFAULT_SETTINGS;
    return { settings, suggestions: MESSAGE_SUGGESTIONS };
  });

export const saveCustomMessageSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => messageSettingsSchema.parse(input))
  .handler(async ({ data, context }): Promise<MessageSettings> => {
    const { assertVerified } = await import("./verified-guard.server");
    await assertVerified(context.supabase, "Mensagem personalizada");
    const clean: MessageSettings = { senderName: data.senderName.trim(), template: data.template.trim() };
    const { error } = await context.supabase
      .from("user_store")
      .upsert(
        { user_id: context.userId, kind: "message_settings", item_id: "welcome", position: 0, data: clean },
        { onConflict: "user_id,kind,item_id" },
      );
    if (error) throw new Error("Não foi possível salvar a mensagem agora.");
    return clean;
  });

export const renderCustomMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => renderMessageSchema.parse(input))
  .handler(async ({ data, context }): Promise<{ text: string }> => {
    const { assertVerified } = await import("./verified-guard.server");
    await assertVerified(context.supabase, "Mensagem personalizada");
    return { text: fillTemplate(data.template, data.businessName.trim() || "Nome do negócio", data.senderName) };
  });