import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { businessAnalysisInput, type LocalAnalysis } from "./business-analysis";
import { analyzeBusinessLocally } from "./business-analysis-local";

// Executa a análise determinística (sem IA e sem consumo de créditos) no servidor,
// garantindo que apenas contas verificadas tenham acesso ao recurso pago.
export const runLocalBusinessAnalysis = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => businessAnalysisInput.parse(input))
  .handler(async ({ data, context }): Promise<LocalAnalysis> => {
    const { data: verified, error } = await context.supabase.rpc("am_i_verified");
    if (error || !verified) {
      throw new Error("A análise comercial é exclusiva para contas verificadas.");
    }
    return analyzeBusinessLocally(data);
  });