// Busca do Place ID no servidor — SOMENTE o SKU gratuito e ilimitado.
//
// POST https://places.googleapis.com/v1/places:searchText com field mask
// exatamente `places.id,nextPageToken` (Text Search Essentials, IDs Only).
// Nenhum outro campo é pedido: telefone, site, avaliação e horário são
// Enterprise (pagos) e nunca entram aqui. Só o place_id volta — e só ele é
// guardado em cache. Sem GOOGLE_MAPS_API_KEY no servidor, a função retorna
// null sem chamar o Google: o mapa continua funcionando no modo sem chave.

import { z } from "zod";
import {
  GOOGLE_PLACES_ID_ONLY_FIELD_MASK,
  isValidPlaceId,
  normalizePlaceQuery,
} from "./google-maps-free";

const PLACES_SEARCH_TEXT_URL = "https://places.googleapis.com/v1/places:searchText";
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // Place IDs são estáveis.
const FETCH_TIMEOUT_MS = 10_000;

const placesResponseSchema = z.object({
  places: z.array(z.object({ id: z.string() })).optional(),
});

const cache = new Map<string, { placeId: string | null; expires: number }>();
const pending = new Map<string, Promise<string | null>>();

function serverApiKey(): string | undefined {
  const key = process.env["GOOGLE_MAPS_API_KEY"];
  return key?.trim() ? key.trim() : undefined;
}

export function isGooglePlaceLookupConfigured(): boolean {
  return Boolean(serverApiKey());
}

export async function fetchGooglePlaceId(query: string): Promise<string | null> {
  const key = serverApiKey();
  if (!key) return null; // Sem chave no servidor: lookup desabilitado, sem custo.
  const normalized = normalizePlaceQuery(query);
  if (!normalized) return null;
  const hit = cache.get(normalized);
  if (hit && hit.expires > Date.now()) return hit.placeId;
  if (pending.has(normalized)) return pending.get(normalized)!;

  const job = (async () => {
    try {
      const res = await fetch(PLACES_SEARCH_TEXT_URL, {
        method: "POST",
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": key,
          // A field mask é o que define o preço: só IDs, SKU gratuito.
          "X-Goog-FieldMask": GOOGLE_PLACES_ID_ONLY_FIELD_MASK,
        },
        body: JSON.stringify({
          textQuery: query,
          pageSize: 1,
          languageCode: "pt-BR",
          regionCode: "BR",
        }),
      });
      if (!res.ok) {
        console.error("Google Places (IDs only) recusou a busca", res.status);
        return null;
      }
      const data = placesResponseSchema.parse(await res.json());
      const placeId = data.places?.[0]?.id ?? null;
      return isValidPlaceId(placeId) ? placeId : null;
    } catch (e) {
      console.error("Google Places (IDs only) falhou", e instanceof Error ? e.name : "unknown");
      return null;
    }
  })().finally(() => pending.delete(normalized));
  pending.set(normalized, job);
  const placeId = await job;
  cache.set(normalized, { placeId, expires: Date.now() + CACHE_TTL_MS });
  return placeId;
}
