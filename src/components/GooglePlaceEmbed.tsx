import { useMemo, useRef, useState } from "react";
import { ExternalLink, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  buildEmbedUrl,
  buildGoogleMapsUrl,
  buildPlaceSearchQuery,
  googleMapsEmbedApiKey,
  isValidPlaceId,
} from "@/lib/google-maps-free";

type GooglePlaceEmbedProps = {
  name: string;
  address: string;
  city?: string | null;
  // Lookup opcional do Place ID (injetado pela tela, que tem acesso à server
  // function). Sem ele, o mapa usa o modo de busca por nome/endereço.
  getPlaceId?: (input: {
    name: string;
    address?: string | undefined;
    city?: string | undefined;
  }) => Promise<string | null>;
};

// Mapa e ficha do Google no card do lead, sem custo: o iframe usa o Maps
// Embed API (grátis e ilimitado) ou, sem chave, o embed de compartilhamento.
// O iframe só carrega depois que o vendedor clica em "Ver no Google Maps",
// para a tela de busca continuar leve. Telefone, site e avaliações aparecem
// na ficha do Google dentro do mapa — o SemSite não busca esses dados pela
// API paga do Google.
export function GooglePlaceEmbed({ name, address, city, getPlaceId }: GooglePlaceEmbedProps) {
  const [open, setOpen] = useState(false);
  const [placeId, setPlaceId] = useState<string | null>(null);
  const lookedUp = useRef(false);
  const query = useMemo(() => buildPlaceSearchQuery(name, address, city), [name, address, city]);
  const embed = useMemo(
    () => buildEmbedUrl({ placeId, query, apiKey: googleMapsEmbedApiKey() }),
    [placeId, query],
  );

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && getPlaceId && !lookedUp.current) {
      lookedUp.current = true;
      void getPlaceId({ name, address, city: city ?? undefined })
        .then((id) => {
          if (isValidPlaceId(id)) setPlaceId(id);
        })
        .catch(() => {
          // O mapa já funciona sem place_id; a falha só mantém o modo de busca.
        });
    }
  }

  if (!open) {
    return (
      <Button
        variant="outline"
        size="sm"
        className="mt-2 w-full"
        onClick={toggle}
        aria-expanded={false}
      >
        <MapPin className="size-4" /> Ver no Google Maps
      </Button>
    );
  }

  return (
    <div className="mt-2 overflow-hidden rounded-lg border border-border">
      <iframe
        title={`Mapa do Google: ${name}`}
        src={embed.src}
        loading="lazy"
        className="h-64 w-full border-0"
        allowFullScreen
      />
      <div className="flex flex-wrap items-center justify-between gap-2 bg-secondary/40 px-3 py-2">
        <p className="text-xs text-muted-foreground">
          Ficha do Google — telefone, site e avaliações aparecem no mapa.
        </p>
        <a
          href={buildGoogleMapsUrl(query)}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
        >
          Abrir no Google Maps <ExternalLink className="size-3" />
        </a>
      </div>
      <Button
        variant="ghost"
        size="sm"
        className="w-full rounded-none"
        onClick={toggle}
        aria-expanded={true}
      >
        Fechar mapa
      </Button>
    </div>
  );
}
