import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { businessAnalysisInput, type LocalAnalysis } from "./business-analysis";
import { analyzeBusinessLocally } from "./business-analysis-local";

// Executa a análise determinística (sem IA e sem consumo de créditos) no servidor,
// liberada para todas as contas.
export const runLocalBusinessAnalysis = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => businessAnalysisInput.parse(input))
  .handler(async ({ data }): Promise<LocalAnalysis> => {
    return analyzeBusinessLocally(data);
  });