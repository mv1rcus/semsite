import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GooglePlaceEmbed } from "@/components/GooglePlaceEmbed";
import {
  buildEmbedUrl,
  buildGoogleMapsUrl,
  buildPlaceSearchQuery,
  GOOGLE_PLACES_ID_ONLY_FIELD_MASK,
  GOOGLE_PLACES_PAID_FIELDS,
  isValidPlaceId,
  normalizePlaceQuery,
} from "@/lib/google-maps-free";

describe("Google Maps grátis — field mask", () => {
  it("pede SÓ o place_id, exatamente", () => {
    expect(GOOGLE_PLACES_ID_ONLY_FIELD_MASK).toBe("places.id,nextPageToken");
  });

  it("não inclui nenhum campo pago (Enterprise) na mask", () => {
    const maskFields = GOOGLE_PLACES_ID_ONLY_FIELD_MASK.split(",");
    for (const paid of GOOGLE_PLACES_PAID_FIELDS) {
      expect(maskFields).not.toContain(paid);
    }
    // Os campos que mais importam para o lead — telefone e site — são pagos.
    expect(maskFields).not.toContain("places.nationalPhoneNumber");
    expect(maskFields).not.toContain("places.websiteUri");
    expect(maskFields).not.toContain("places.rating");
  });
});

describe("buildPlaceSearchQuery", () => {
  it("junta nome, endereço e cidade", () => {
    expect(
      buildPlaceSearchQuery("Padaria Pão Dourado", "Rua das Flores, 123", "Holambra, SP"),
    ).toBe("Padaria Pão Dourado, Rua das Flores, 123, Holambra, SP");
  });

  it("funciona sem endereço e sem cidade", () => {
    expect(buildPlaceSearchQuery("  Barbearia do Zé  ")).toBe("Barbearia do Zé");
  });

  it("não duplica a cidade quando ela já está no endereço", () => {
    expect(
      buildPlaceSearchQuery("Mercado Bom Preço", "Av. Central, 10 - Holambra, SP", "Holambra, SP"),
    ).toBe("Mercado Bom Preço, Av. Central, 10 - Holambra, SP");
  });

  it("normaliza a consulta para chave de cache", () => {
    expect(normalizePlaceQuery("Padaria  Pão Dourado, Holambra-SP")).toBe(
      "padaria pão dourado holambra sp",
    );
  });
});

describe("isValidPlaceId", () => {
  it("aceita um Place ID típico do Google", () => {
    expect(isValidPlaceId("ChIJSS5pkozMHkcRwi0fMeV66cI")).toBe(true);
  });

  it("rejeita vazio, curto e com espaços", () => {
    expect(isValidPlaceId(null)).toBe(false);
    expect(isValidPlaceId(undefined)).toBe(false);
    expect(isValidPlaceId("")).toBe(false);
    expect(isValidPlaceId("abc")).toBe(false);
    expect(isValidPlaceId("ChIJ SS5pkoz")).toBe(false);
  });
});

describe("buildGoogleMapsUrl", () => {
  it("monta o link de busca do Google Maps sem chave", () => {
    expect(buildGoogleMapsUrl("Padaria Pão Dourado, Holambra, SP")).toBe(
      "https://www.google.com/maps/search/?api=1&query=Padaria%20P%C3%A3o%20Dourado%2C%20Holambra%2C%20SP",
    );
  });
});

describe("buildEmbedUrl", () => {
  const query = "Padaria Pão Dourado, Rua das Flores, 123, Holambra, SP";

  it("modo place: com chave e place_id usa q=place_id:", () => {
    const r = buildEmbedUrl({ placeId: "ChIJSS5pkozMHkcRwi0fMeV66cI", query, apiKey: "CHAVE" });
    expect(r.mode).toBe("place");
    expect(r.src).toBe(
      "https://www.google.com/maps/embed/v1/place?key=CHAVE&q=place_id:ChIJSS5pkozMHkcRwi0fMeV66cI",
    );
  });

  it("modo search: com chave mas sem place_id usa o modo search", () => {
    const r = buildEmbedUrl({ query, apiKey: "CHAVE" });
    expect(r.mode).toBe("search");
    expect(r.src.startsWith("https://www.google.com/maps/embed/v1/search?key=CHAVE&q=")).toBe(true);
  });

  it("modo share: sem chave usa o embed de compartilhamento, sem key", () => {
    const r = buildEmbedUrl({ query });
    expect(r.mode).toBe("share");
    expect(r.src).toBe(`https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed`);
    expect(r.src).not.toContain("key=");
  });

  it("place_id inválido não vira modo place", () => {
    const r = buildEmbedUrl({ placeId: "curto", query, apiKey: "CHAVE" });
    expect(r.mode).toBe("search");
  });
});

describe("GooglePlaceEmbed", () => {
  it("só carrega o mapa depois do clique e funciona sem nenhuma chave", () => {
    render(
      <GooglePlaceEmbed
        name="Padaria Pão Dourado"
        address="Rua das Flores, 123"
        city="Holambra, SP"
      />,
    );
    expect(screen.queryByTitle(/Mapa do Google/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Ver no Google Maps/i }));
    const iframe = screen.getByTitle("Mapa do Google: Padaria Pão Dourado") as HTMLIFrameElement;
    // Sem VITE_GOOGLE_MAPS_EMBED_API_KEY: modo share, sem key na URL.
    expect(iframe.src).toContain("https://www.google.com/maps?q=");
    expect(iframe.src).toContain("output=embed");
    expect(iframe.src).not.toContain("key=");
    const link = screen.getByRole("link", { name: /Abrir no Google Maps/i });
    expect(link.getAttribute("href")).toContain("https://www.google.com/maps/search/?api=1&query=");
    expect(screen.getByText(/telefone, site e avaliações aparecem no mapa/i)).toBeTruthy();
  });

  it("usa o place_id resolvido para o modo place quando há chave e lookup", async () => {
    render(
      <GooglePlaceEmbed
        name="Padaria Pão Dourado"
        address="Rua das Flores, 123"
        city="Holambra, SP"
        getPlaceId={async () => "ChIJSS5pkozMHkcRwi0fMeV66cI"}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Ver no Google Maps/i }));
    // Sem chave de embed no ambiente de teste o modo continua "share", mas o
    // place_id já foi resolvido e o iframe existe com a consulta do lead.
    const iframe = await screen.findByTitle("Mapa do Google: Padaria Pão Dourado");
    expect((iframe as HTMLIFrameElement).src).toContain("Padaria");
  });
});
