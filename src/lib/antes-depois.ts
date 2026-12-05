// Imagem de antes/depois automática — SemSite.
//
// Quando o vendedor gera uma demonstração, o SemSite monta uma imagem
// quadrada (1080x1080) pronta para mandar no WhatsApp junto com o link:
// lado esquerdo HOJE (cinza, só o pin do Maps, sem foto, sem cardápio,
// sem site) e lado direito COM SEMSITE (prévia do demo, com foto, itens e
// botão de WhatsApp). Rodapé vermelho: "Quer o seu assim?".
//
// Tudo roda no navegador, sem servidor e sem serviço externo de imagem:
// os dados vêm do lead/demo que já existe no app e o desenho é feito num
// <canvas>. Paleta fixa do SemSite: preto, off-white e vermelho — nunca
// azul. Os itens e preços vêm do catálogo ilustrativo da demonstração;
// quando não há itens, a imagem mostra só as linhas genéricas, sem
// inventar preço ou serviço.

export const ANTES_DEPOIS_SIZE = 1080;

export const ANTES_DEPOIS_COLORS = {
  black: "#0F0F0F",
  offWhite: "#FAF7F2",
  card: "#FFFFFF",
  red: "#C8102E",
  redDark: "#9E0C22",
  grey: "#B7B7B2",
  greyBox: "#CFCFC9",
  greyText: "#5F5F5A",
  greyLine: "#8A8A85",
  placeholder: "#E8E2D9",
} as const;

export type AntesDepoisItem = { title: string; price?: string };

export type AntesDepoisInput = {
  name: string;
  category?: string | null;
  /** Cidade do negócio, quando conhecida — aparece no lado HOJE. */
  city?: string | null;
  address?: string | null;
  catalogTitle?: string | null;
  items?: AntesDepoisItem[] | null;
  /** URL da foto do demo (asset local ou imagem com CORS). Opcional. */
  photoUrl?: string | null;
};

export type AntesDepoisModel = {
  name: string;
  category: string;
  city: string | null;
  catalogTitle: string;
  /** No máximo 4 itens, na ordem do catálogo da demonstração. */
  items: AntesDepoisItem[];
  hasPhoto: boolean;
  photoUrl: string | null;
  footer: "Quer o seu assim?";
};

const MAX_ITEMS = 4;

function cleanText(value: string | null | undefined, fallback: string): string {
  const text = (value ?? "").replace(/\s+/g, " ").trim();
  return text || fallback;
}

function slugifyName(name: string): string {
  const slug = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return slug || "negocio";
}

export function antesDepoisFileName(name: string): string {
  return `antes-depois-${slugifyName(name)}.png`;
}

/** Monta o modelo da imagem a partir dos dados do lead/demo que já existem. */
export function buildAntesDepoisModel(input: AntesDepoisInput): AntesDepoisModel {
  const name = cleanText(input.name, "Seu negócio").slice(0, 80);
  const category = cleanText(input.category, "Serviços locais");
  const city = cleanText(input.city, "");
  const catalogTitle = cleanText(input.catalogTitle, "Cardápio");
  const items = (input.items ?? [])
    .filter((item) => item && item.title.trim())
    .slice(0, MAX_ITEMS)
    .map((item) => ({
      title: item.title.trim().slice(0, 60),
      ...(item.price?.trim() ? { price: item.price.trim().slice(0, 40) } : {}),
    }));
  const photoUrl = input.photoUrl?.trim() ? input.photoUrl.trim() : null;
  return {
    name,
    category,
    city: city || null,
    catalogTitle,
    items,
    hasPhoto: photoUrl !== null,
    photoUrl,
    footer: "Quer o seu assim?",
  };
}

/** Exemplo fictício (Padaria do João) para prévia e testes — nunca um negócio real. */
export function exemploAntesDepois(): AntesDepoisModel {
  return buildAntesDepoisModel({
    name: "Padaria do João",
    category: "Padaria",
    catalogTitle: "Produtos",
    items: [
      { title: "Pão Francês", price: "R$ 1,50" },
      { title: "Coxinha", price: "R$ 5,00" },
      { title: "Bolo de Chocolate", price: "R$ 12,00" },
      { title: "Café Especial", price: "R$ 4,00" },
    ],
    photoUrl: null,
  });
}

// ---------------------------------------------------------------------------
// Desenho no canvas (1080x1080)
// ---------------------------------------------------------------------------

type Ctx = CanvasRenderingContext2D;

function roundedRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.rect(x, y, w, h);
  }
}

function wrapText(ctx: Ctx, text: string, maxWidth: number): string[] {
  const words = text.split(" ").filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    const width =
      typeof ctx.measureText === "function" ? ctx.measureText(next).width : next.length * 10;
    if (width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.length > 0 ? lines : [text];
}

function fitText(
  ctx: Ctx,
  text: string,
  maxWidth: number,
  startSize: number,
  minSize: number,
): number {
  let size = startSize;
  ctx.font = `700 ${size}px Arial, sans-serif`;
  while (
    size > minSize &&
    typeof ctx.measureText === "function" &&
    ctx.measureText(text).width > maxWidth
  ) {
    size -= 2;
    ctx.font = `700 ${size}px Arial, sans-serif`;
  }
  return size;
}

function drawPin(ctx: Ctx, cx: number, cy: number, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy - 18, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy + 8);
  ctx.lineTo(cx + 34, cy + 8);
  ctx.lineTo(cx, cy + 78);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = ANTES_DEPOIS_COLORS.grey;
  ctx.beginPath();
  ctx.arc(cx, cy - 18, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPhotoArea(
  ctx: Ctx,
  photo: HTMLImageElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  if (photo && photo.naturalWidth > 0 && photo.naturalHeight > 0) {
    const scale = Math.max(w / photo.naturalWidth, h / photo.naturalHeight);
    const sw = w / scale;
    const sh = h / scale;
    const sx = (photo.naturalWidth - sw) / 2;
    const sy = (photo.naturalHeight - sh) / 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.drawImage(photo, sx, sy, sw, sh, x, y, w, h);
    ctx.restore();
    return;
  }
  ctx.fillStyle = ANTES_DEPOIS_COLORS.placeholder;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = ANTES_DEPOIS_COLORS.greyText;
  ctx.font = "400 26px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Foto do negócio", x + w / 2, y + h / 2 + 9);
  ctx.textAlign = "left";
}

/**
 * Desenha a imagem 1080x1080 no canvas informado. Nunca lança exceção:
 * devolve false quando não há contexto 2D (por exemplo, no jsdom dos
 * testes) ou quando o desenho falha por qualquer motivo.
 */
export function drawAntesDepois(
  canvas: HTMLCanvasElement,
  model: AntesDepoisModel,
  photo: HTMLImageElement | null = null,
): boolean {
  try {
    const ctx = canvas.getContext("2d");
    if (!ctx) return false;
    const C = ANTES_DEPOIS_COLORS;
    const S = ANTES_DEPOIS_SIZE;
    const HEADER_H = 140;
    const FOOTER_H = 140;
    const BODY_Y = HEADER_H;
    const BODY_H = S - HEADER_H - FOOTER_H;
    const HALF = S / 2;

    canvas.width = S;
    canvas.height = S;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";

    // Cabeçalho preto.
    ctx.fillStyle = C.black;
    ctx.fillRect(0, 0, S, HEADER_H);
    const headerText = `${model.name} - Antes e Depois`;
    const headerSize = fitText(ctx, headerText, S - 80, 58, 28);
    ctx.fillStyle = C.offWhite;
    ctx.font = `700 ${headerSize}px Arial, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(headerText, S / 2, HEADER_H / 2 + headerSize / 3);
    ctx.textAlign = "left";

    // ----- Lado HOJE (cinza) -----
    ctx.fillStyle = C.grey;
    ctx.fillRect(0, BODY_Y, HALF, BODY_H);
    ctx.fillStyle = C.greyText;
    ctx.font = "700 62px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("HOJE", HALF / 2, BODY_Y + 84);
    ctx.textAlign = "left";
    drawPin(ctx, HALF / 2, BODY_Y + 260, C.greyText);

    const boxX = 48;
    const boxY = BODY_Y + 400;
    const boxW = HALF - 96;
    const boxH = 330;
    ctx.fillStyle = C.greyBox;
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = C.greyLine;
    ctx.lineWidth = 2;
    ctx.strokeRect(boxX, boxY, boxW, boxH);
    ctx.fillStyle = "#3F3F3C";
    ctx.font = "700 34px Arial, sans-serif";
    const nameLines = wrapText(ctx, model.name, boxW - 48);
    nameLines.slice(0, 2).forEach((line, i) => {
      ctx.fillText(line, boxX + 24, boxY + 52 + i * 42);
    });
    ctx.fillStyle = C.greyText;
    ctx.font = "400 27px Arial, sans-serif";
    const place = model.city ? `${model.category} · ${model.city}` : `${model.category} · local`;
    ctx.fillText(place.slice(0, 40), boxX + 24, boxY + 52 + nameLines.slice(0, 2).length * 42 + 8);
    // Foto vazia (tracejado).
    const dashY = boxY + 190;
    ctx.save();
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = C.greyLine;
    ctx.lineWidth = 2;
    ctx.strokeRect(boxX + 24, dashY, boxW - 48, 62);
    ctx.restore();
    ctx.fillStyle = C.greyText;
    ctx.font = "400 26px Arial, sans-serif";
    ctx.fillText("sem foto", boxX + 24, dashY + 96);
    ctx.font = "400 28px Arial, sans-serif";
    ctx.fillText("✕  sem cardápio", boxX + 24, boxY + boxH - 52);
    ctx.fillText("✕  sem site", boxX + 24, boxY + boxH - 14);

    // ----- Lado COM SEMSITE (off-white) -----
    ctx.fillStyle = C.offWhite;
    ctx.fillRect(HALF, BODY_Y, HALF, BODY_H);
    ctx.fillStyle = C.red;
    ctx.font = "700 52px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("COM SEMSITE", HALF + HALF / 2, BODY_Y + 78);
    ctx.textAlign = "left";

    const cardX = HALF + 40;
    const cardY = BODY_Y + 108;
    const cardW = HALF - 80;
    const cardH = 620;
    ctx.fillStyle = C.card;
    roundedRect(ctx, cardX, cardY, cardW, cardH, 16);
    ctx.fill();
    ctx.strokeStyle = "#E5E0D8";
    ctx.lineWidth = 2;
    roundedRect(ctx, cardX, cardY, cardW, cardH, 16);
    ctx.stroke();
    // Faixa vermelha com o nome.
    ctx.save();
    roundedRect(ctx, cardX, cardY, cardW, 56, 16);
    ctx.fillStyle = C.red;
    ctx.fill();
    ctx.fillRect(cardX, cardY + 40, cardW, 16);
    ctx.restore();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 28px Arial, sans-serif";
    ctx.textAlign = "center";
    const cardNameSize = fitText(ctx, model.name, cardW - 32, 28, 18);
    ctx.font = `700 ${cardNameSize}px Arial, sans-serif`;
    ctx.fillText(model.name, cardX + cardW / 2, cardY + 38);
    ctx.textAlign = "left";

    drawPhotoArea(ctx, photo, cardX + 16, cardY + 72, cardW - 32, 190);
    let y = cardY + 72 + 190 + 44;
    ctx.fillStyle = C.black;
    ctx.font = "700 34px Arial, sans-serif";
    ctx.fillText(model.name.slice(0, 28), cardX + 20, y);
    y += 12;
    ctx.fillStyle = C.red;
    ctx.fillRect(cardX + 20, y, 64, 4);
    y += 52;
    ctx.fillStyle = C.black;
    ctx.font = "700 30px Arial, sans-serif";
    ctx.fillText(model.catalogTitle.slice(0, 30), cardX + 20, y);
    y += 44;
    ctx.font = "400 26px Arial, sans-serif";
    const rows =
      model.items.length > 0
        ? model.items.map((item) => ({ left: item.title, right: item.price ?? "" }))
        : [
            { left: "Cardápio completo", right: "" },
            { left: "Fotos do negócio", right: "" },
            { left: "Botão de WhatsApp", right: "" },
          ];
    for (const row of rows) {
      if (y > cardY + cardH - 96) break;
      ctx.fillStyle = "#222220";
      ctx.fillText(row.left.slice(0, 30), cardX + 20, y);
      if (row.right) {
        ctx.fillStyle = C.red;
        ctx.font = "700 26px Arial, sans-serif";
        ctx.textAlign = "right";
        ctx.fillText(row.right, cardX + cardW - 20, y);
        ctx.textAlign = "left";
        ctx.font = "400 26px Arial, sans-serif";
      }
      y += 40;
    }
    // Botão de WhatsApp.
    const btnY = cardY + cardH - 72;
    ctx.fillStyle = C.red;
    roundedRect(ctx, cardX + 20, btnY, cardW - 40, 52, 10);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 26px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Falar no WhatsApp", cardX + cardW / 2, btnY + 35);
    ctx.textAlign = "left";

    // Rodapé vermelho.
    ctx.fillStyle = C.red;
    ctx.fillRect(0, S - FOOTER_H, S, FOOTER_H);
    ctx.fillStyle = "#FFFFFF";
    const footerSize = fitText(ctx, model.footer, S - 80, 58, 30);
    ctx.font = `700 ${footerSize}px Arial, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(model.footer, S / 2, S - FOOTER_H / 2 + footerSize / 3);
    ctx.textAlign = "left";
    return true;
  } catch {
    return false;
  }
}

/** Cria um canvas 1080x1080 com a imagem, ou null quando não há canvas. */
export function renderAntesDepoisToCanvas(
  model: AntesDepoisModel,
  photo: HTMLImageElement | null = null,
): HTMLCanvasElement | null {
  try {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    return drawAntesDepois(canvas, model, photo) ? canvas : null;
  } catch {
    return null;
  }
}

/** Carrega a foto do demo para o canvas. Devolve null se falhar (CORS, 404 etc.). */
export function loadAntesDepoisPhoto(
  url: string | null | undefined,
): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  if (typeof Image === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    let done = false;
    const finish = (value: HTMLImageElement | null) => {
      if (done) return;
      done = true;
      resolve(value);
    };
    const timer = setTimeout(() => finish(null), 8000);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      clearTimeout(timer);
      finish(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      finish(null);
    };
    img.src = url;
    if (img.complete && img.naturalWidth > 0) {
      clearTimeout(timer);
      finish(img);
    }
  });
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      if (typeof canvas.toBlob !== "function") {
        resolve(null);
        return;
      }
      canvas.toBlob((blob) => resolve(blob), "image/png");
    } catch {
      resolve(null);
    }
  });
}

/** Baixa o PNG 1080x1080. Devolve false quando o navegador não suporta. */
export async function downloadAntesDepois(
  canvas: HTMLCanvasElement,
  model: AntesDepoisModel,
): Promise<boolean> {
  try {
    const blob = await canvasToBlob(canvas);
    if (!blob || typeof document === "undefined" || typeof URL === "undefined") return false;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = antesDepoisFileName(model.name);
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

type ShareNavigator = Navigator & {
  canShare?: (data: ShareData) => boolean;
  share?: (data: ShareData) => Promise<void>;
};

/** Dá para compartilhar arquivo neste navegador (Web Share com arquivos)? */
export function canShareAntesDepois(): boolean {
  try {
    if (typeof navigator === "undefined") return false;
    const nav = navigator as ShareNavigator;
    if (typeof nav.canShare !== "function") return false;
    const file = new File([], "teste.png", { type: "image/png" });
    return nav.canShare({ files: [file] });
  } catch {
    return false;
  }
}

/**
 * Compartilha a imagem (ideal para mandar no WhatsApp no celular). Se o
 * compartilhamento não for suportado ou falhar, baixa o PNG como alternativa.
 */
export async function shareAntesDepois(
  canvas: HTMLCanvasElement,
  model: AntesDepoisModel,
): Promise<"shared" | "downloaded" | "unsupported"> {
  try {
    const blob = await canvasToBlob(canvas);
    if (!blob) return "unsupported";
    const file = new File([blob], antesDepoisFileName(model.name), { type: "image/png" });
    const nav = typeof navigator !== "undefined" ? (navigator as ShareNavigator) : undefined;
    if (nav && typeof nav.canShare === "function" && typeof nav.share === "function") {
      try {
        if (nav.canShare({ files: [file] })) {
          await nav.share({
            files: [file],
            title: `${model.name} - Antes e Depois`,
            text: `Olha como ficaria o site de ${model.name}!`,
          });
          return "shared";
        }
      } catch {
        // Cancelado ou falhou: cai para o download abaixo.
      }
    }
    return (await downloadAntesDepois(canvas, model)) ? "downloaded" : "unsupported";
  } catch {
    return "unsupported";
  }
}
