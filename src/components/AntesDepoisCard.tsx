import { useState } from "react";
import { Download, MapPin, MessageCircle, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ANTES_DEPOIS_COLORS,
  canShareAntesDepois,
  downloadAntesDepois,
  loadAntesDepoisPhoto,
  renderAntesDepoisToCanvas,
  shareAntesDepois,
  type AntesDepoisModel,
} from "@/lib/antes-depois";

// Prévia da imagem de antes/depois + botões para baixar e compartilhar.
// A prévia usa as mesmas cores da imagem gerada (preto, off-white e
// vermelho — nunca azul) e os mesmos textos em pt-BR. A imagem final é
// desenhada num canvas no navegador: nenhum servidor, nenhuma imagem
// externa e nenhum custo. A foto do demo, quando carrega, vai para o
// canvas; se não carregar, a imagem sai com o espaço reservado.
export function AntesDepoisCard({
  model,
  photoUrl,
}: {
  model: AntesDepoisModel;
  photoUrl?: string | null;
}) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const showPhoto = model.hasPhoto && photoUrl && !photoFailed;

  async function render() {
    const photo = await loadAntesDepoisPhoto(model.photoUrl);
    return renderAntesDepoisToCanvas(model, photo);
  }

  async function handleDownload() {
    if (busy) return;
    setBusy(true);
    setStatus("Gerando a imagem…");
    try {
      const canvas = await render();
      if (!canvas) {
        setStatus("Não foi possível gerar a imagem neste navegador. Tente baixar de novo.");
        return;
      }
      const ok = await downloadAntesDepois(canvas, model);
      setStatus(
        ok
          ? "Imagem baixada! Agora é só mandar no WhatsApp junto com o link do demo."
          : "Não foi possível baixar a imagem neste navegador.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleShare() {
    if (busy) return;
    setBusy(true);
    setStatus("Gerando a imagem…");
    try {
      const canvas = await render();
      if (!canvas) {
        setStatus("Não foi possível gerar a imagem neste navegador. Tente de novo.");
        return;
      }
      const result = await shareAntesDepois(canvas, model);
      setStatus(
        result === "shared"
          ? "Imagem compartilhada! Escolha o WhatsApp para enviar."
          : result === "downloaded"
            ? "Compartilhar não é suportado aqui — a imagem foi baixada. É só mandar no WhatsApp."
            : "Não foi possível gerar a imagem neste navegador.",
      );
    } finally {
      setBusy(false);
    }
  }

  const C = ANTES_DEPOIS_COLORS;
  const rows =
    model.items.length > 0
      ? model.items
      : [
          { title: "Cardápio completo" },
          { title: "Fotos do negócio" },
          { title: "Botão de WhatsApp" },
        ];

  return (
    <div>
      <div
        aria-label={`Antes e depois de ${model.name}`}
        className="mx-auto w-full max-w-xl overflow-hidden rounded-xl border"
        style={{ backgroundColor: C.offWhite, borderColor: "#E5E0D8" }}
      >
        <div
          className="px-4 py-4 text-center text-lg font-bold sm:text-2xl"
          style={{ backgroundColor: C.black, color: C.offWhite }}
        >
          {model.name} - Antes e Depois
        </div>
        <div className="grid grid-cols-2">
          <div className="px-4 py-5 text-center" style={{ backgroundColor: C.grey }}>
            <p className="text-2xl font-bold" style={{ color: C.greyText }}>
              HOJE
            </p>
            <MapPin className="mx-auto mt-4 size-12" style={{ color: C.greyText }} />
            <div
              className="mt-4 rounded-md p-3 text-left"
              style={{ backgroundColor: C.greyBox, border: `1px solid ${C.greyLine}` }}
            >
              <p className="font-bold">{model.name}</p>
              <p className="mt-1 text-xs" style={{ color: C.greyText }}>
                {model.category}
                {model.city ? ` · ${model.city}` : " · local"}
              </p>
              <div
                className="mt-3 rounded border-2 border-dashed p-3 text-center text-xs"
                style={{ borderColor: C.greyLine, color: C.greyText }}
              >
                sem foto
              </div>
              <p className="mt-3 text-sm" style={{ color: C.greyText }}>
                ✕&nbsp;&nbsp;sem cardápio
              </p>
              <p className="mt-1 text-sm" style={{ color: C.greyText }}>
                ✕&nbsp;&nbsp;sem site
              </p>
            </div>
          </div>
          <div className="px-4 py-5" style={{ backgroundColor: C.offWhite }}>
            <p className="text-center text-2xl font-bold" style={{ color: C.red }}>
              COM SEMSITE
            </p>
            <div className="mt-3 overflow-hidden rounded-lg border bg-white shadow-sm">
              <div
                className="px-3 py-2 text-center text-sm font-bold text-white"
                style={{ backgroundColor: C.red }}
              >
                {model.name}
              </div>
              {showPhoto ? (
                <img
                  src={photoUrl ?? undefined}
                  alt={`Foto ilustrativa de ${model.category}`}
                  loading="lazy"
                  className="aspect-[16/9] w-full object-cover"
                  onError={() => setPhotoFailed(true)}
                />
              ) : (
                <div
                  className="flex aspect-[16/9] w-full items-center justify-center text-xs"
                  style={{ backgroundColor: C.placeholder, color: C.greyText }}
                >
                  Foto do negócio
                </div>
              )}
              <div className="p-3">
                <p className="font-bold">{model.name}</p>
                <p className="mt-2 text-sm font-bold">{model.catalogTitle}</p>
                <ul className="mt-2 space-y-1">
                  {rows.map((item) => (
                    <li
                      key={item.title}
                      className="flex items-baseline justify-between gap-2 text-sm"
                    >
                      <span>{item.title}</span>
                      {item.price && (
                        <span className="shrink-0 font-bold" style={{ color: C.red }}>
                          {item.price}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
                <div
                  className="mt-3 flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-bold text-white"
                  style={{ backgroundColor: C.red }}
                >
                  <MessageCircle className="size-4" /> Falar no WhatsApp
                </div>
              </div>
            </div>
          </div>
        </div>
        <div
          className="px-4 py-4 text-center text-xl font-bold text-white sm:text-2xl"
          style={{ backgroundColor: C.red }}
        >
          {model.footer}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" onClick={handleDownload} disabled={busy}>
          <Download /> {busy ? "Gerando…" : "Baixar imagem (PNG)"}
        </Button>
        <Button type="button" variant="outline" onClick={handleShare} disabled={busy}>
          <Share2 /> Compartilhar no WhatsApp
        </Button>
      </div>
      {canShareAntesDepois() ? null : (
        <p className="mt-2 text-xs text-muted-foreground">
          Neste navegador o compartilhamento direto pode não aparecer — nesse caso a imagem é
          baixada e você manda no WhatsApp.
        </p>
      )}
      {status && (
        <p role="status" className="mt-2 text-sm text-primary">
          {status}
        </p>
      )}
    </div>
  );
}
