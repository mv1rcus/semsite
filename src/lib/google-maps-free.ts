// Google Maps grátis no SemSite — sem nenhuma chamada a SKU pago.
//
// O que é gratuito e ilimitado, segundo a tabela de preços do Google Maps
// Platform (vigente em 2026):
// - Maps Embed API: uso ilimitado, sem cobrança e sem limite diário. A chave
//   é opcional: sem ela o mapa usa o embed de compartilhamento
//   (google.com/maps?q=...&output=embed), também gratuito.
// - Places API (New) Text Search com field mask SÓ com `places.id`
//   (SKU "Text Search Essentials (IDs Only)"): ilimitado e gratuito.
//
// O que NUNCA pode entrar numa field mask aqui: telefone, site, avaliação,
// horário e avaliações (campos Enterprise, pagos — US$ 35 por 1.000 buscas
// depois de 1.000 grátis/mês). Telefone e site aparecem para o vendedor na
// ficha embutida do Google, nunca como dados buscados pela API.
//
// A lista de leads continua vindo da Overture. O Google entra só como mapa e
// ficha de conferência do lead, e o único dado guardado vindo dele é o
// place_id (os Termos do Maps Platform não permitem copiar e guardar nome,
// endereço ou telefone vindos do Google).

// A única field mask usada em qualquer chamada ao Places. Não inclua nenhum
// outro campo: o campo mais caro da mask define o SKU da chamada inteira.
export const GOOGLE_PLACES_ID_ONLY_FIELD_MASK = "places.id,nextPageToken";

// Campos que cobram (Enterprise) e por isso nunca entram numa field mask.
export const GOOGLE_PLACES_PAID_FIELDS = [
  "places.displayName",
  "places.formattedAddress",
  "places.nationalPhoneNumber",
  "places.internationalPhoneNumber",
  "places.websiteUri",
  "places.rating",
  "places.userRatingCount",
  "places.regularOpeningHours",
  "places.priceLevel",
  "places.reviews",
] as const;

export type GoogleEmbedMode = "place" | "search" | "share";

// Chave do Maps Embed API exposta ao navegador (VITE_). É seguro expor: no
// Google Cloud ela deve ser restrita a "Maps Embed API" e aos referenciadores
// HTTP do domínio do app. Sem chave, o mapa funciona no modo "share".
export function googleMapsEmbedApiKey(): string | undefined {
  const key = import.meta.env["VITE_GOOGLE_MAPS_EMBED_API_KEY"] as string | undefined;
  return key?.trim() ? key.trim() : undefined;
}

// Texto usado na busca do lugar e no mapa: nome + endereço + cidade, sem
// duplicar trechos que já aparecem no nome ou no endereço.
export function buildPlaceSearchQuery(
  name: string,
  address?: string | null,
  city?: string | null,
): string {
  const parts = [name, address, city]
    .map((p) => (p ?? "").replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const words = (s: string) =>
    s
      .toLowerCase()
      .split(/[^a-z0-9à-ú]+/i)
      .filter(Boolean);
  const contained = (short: string, long: string) => {
    const wLong = words(long);
    return words(short).every((w) => wLong.includes(w));
  };
  const deduped: string[] = [];
  for (const part of parts) {
    if (!deduped.some((kept) => contained(part, kept) || contained(kept, part))) {
      deduped.push(part);
    }
  }
  return deduped.join(", ");
}

// Chave de cache (nunca guarda dados do Google, só identifica a consulta).
export function normalizePlaceQuery(query: string): string {
  return query
    .toLowerCase()
    .replace(/[^a-z0-9à-ú]+/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Place IDs do Google começam com "ChIJ" e têm ~27 caracteres, mas a API
// pode devolver outros formatos; aceita qualquer identificador alfanumérico
// razoável e rejeita vazio, curto demais ou com espaços.
export function isValidPlaceId(placeId: string | null | undefined): placeId is string {
  return typeof placeId === "string" && /^[A-Za-z0-9_-]{10,}$/.test(placeId.trim());
}

// Link "Abrir no Google Maps" — Maps URLs API, gratuito e sem chave.
export function buildGoogleMapsUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function buildEmbedUrl(input: {
  placeId?: string | null | undefined;
  query: string;
  apiKey?: string | null | undefined;
}): { src: string; mode: GoogleEmbedMode } {
  const query = input.query.trim();
  const apiKey = input.apiKey?.trim() || undefined;
  const placeId = isValidPlaceId(input.placeId) ? input.placeId.trim() : undefined;
  if (apiKey && placeId) {
    return {
      mode: "place",
      src: `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(apiKey)}&q=place_id:${encodeURIComponent(placeId)}`,
    };
  }
  if (apiKey) {
    return {
      mode: "search",
      src: `https://www.google.com/maps/embed/v1/search?key=${encodeURIComponent(apiKey)}&q=${encodeURIComponent(query)}`,
    };
  }
  // Sem chave: embed de compartilhamento do Google Maps, gratuito e sem key.
  return {
    mode: "share",
    src: `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed`,
  };
}
