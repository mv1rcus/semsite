import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { buildPlaceSearchQuery } from "./google-maps-free";

// Server function para resolver o Place ID de um lead. Só devolve o ID do
// lugar (nunca nome, telefone ou site vindos do Google) e só chama o Google
// quando GOOGLE_MAPS_API_KEY está configurada no servidor — sem chave, o
// mapa do lead continua funcionando no modo sem chave.
export const getGooglePlaceId = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        name: z.string().trim().min(2).max(120),
        address: z.string().trim().max(200).optional(),
        city: z.string().trim().max(80).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { fetchGooglePlaceId, isGooglePlaceLookupConfigured } =
      await import("./google-maps-free.server");
    if (!isGooglePlaceLookupConfigured())
      return { placeId: null as string | null, configured: false };
    const placeId = await fetchGooglePlaceId(
      buildPlaceSearchQuery(data.name, data.address, data.city),
    );
    return { placeId, configured: true };
  });
