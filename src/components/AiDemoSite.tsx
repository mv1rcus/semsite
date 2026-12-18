import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { MessageCircle, MapPin, ArrowUpRight, ChevronDown, Navigation } from "lucide-react";
import { demoPhoneLink, demoSector, type Demonstration, type DemoGoogle } from "@/lib/demonstrations";
import { demonstrationGallery } from "@/lib/demo-photos";
import solar from "@/assets/demo-solar.webp";
import { cleanBusinessName, detectNiche } from "@/lib/business-niche";
import { demoGuide } from "@/lib/demo-content";
import { buildGoogleMapsUrl, buildPlaceSearchQuery } from "@/lib/google-maps-free";
import { AI_FONTS, resolvePalette, type AiDesign } from "@/lib/demo-design";

// ---------------------------------------------------------------------------
// AiDemoSite: renderer premium das demos criadas por IA. A especificação
// (cores, tipografia, hero, textos) vem do `design` salvo na demo; a execução
// visual segue regras de direção de arte de sites premiados: uma ideia por
// tela, tipografia grande com quebra manual, uma cor de destaque, espaço
// vazio de verdade, animações de entrada discretas e revelação no scroll.
// ---------------------------------------------------------------------------

const GRAIN = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)' opacity='0.5'/%3E%3C/svg%3E\")";

const CSS = `
.aid-demo{background:var(--aid-bg);color:var(--aid-fg);font-family:var(--aid-body);-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}
.aid-demo ::selection{background:color-mix(in srgb,var(--aid-accent) 32%,transparent)}
.aid-muted{color:color-mix(in srgb,var(--aid-fg) 64%,var(--aid-bg))}
.aid-faint{color:color-mix(in srgb,var(--aid-fg) 42%,var(--aid-bg))}
.aid-hair{border-color:color-mix(in srgb,var(--aid-fg) 14%,transparent)}
.aid-card{background:color-mix(in srgb,var(--aid-fg) 5%,var(--aid-bg))}
.aid-mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.22em;text-transform:uppercase;font-size:11px;font-weight:500}
.aid-h{font-family:var(--aid-display);line-height:.97;letter-spacing:-.02em}
.aid-w{display:inline-block;animation:aidWord .85s cubic-bezier(.22,1,.36,1) both}
.aid-r.aid-in{animation:aidWord .62s cubic-bezier(.22,1,.36,1) both}
.aid-demo a:focus-visible{outline:2px solid currentColor;outline-offset:4px}
.aid-h{overflow-wrap:anywhere}
.aid-demo .aid-w.flex{display:flex}
.aid-photo{transition:transform .7s cubic-bezier(.22,1,.36,1)}
.aid-zoom:hover .aid-photo{transform:scale(1.05)}
.aid-pill{transition:transform .25s cubic-bezier(.4,0,.2,1),box-shadow .25s cubic-bezier(.4,0,.2,1)}
.aid-pill:hover{transform:translateY(-2px)}
.aid-pill:active{transform:scale(.97)}
@keyframes aidWord{from{opacity:0;transform:translateY(26px);filter:blur(10px)}to{opacity:1;transform:none;filter:none}}
@media (prefers-reduced-motion:reduce){.aid-w,.aid-r,.aid-photo,.aid-pill{animation:none!important;transition:none!important;opacity:1!important;transform:none!important;filter:none!important}}
`;

function useReveal() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const targets = root.querySelectorAll(".aid-r");
    if (!("IntersectionObserver" in window)) {
      targets.forEach((n) => n.classList.add("aid-in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("aid-in"); io.unobserve(e.target); } }),
      { threshold: 0.12 },
    );
    targets.forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, []);
  return ref;
}

/** Headline com palavras entrando uma a uma; palavras de destaque em itálico/cor. */
function AnimatedHeadline({ lines, accentWords, italicAccent, color, className }: { lines: string[]; accentWords: string[]; italicAccent: boolean; color: string; className?: string }) {
  const accents = accentWords.map((w) => w.toLocaleLowerCase("pt-BR"));
  let index = 0;
  return (
    <h1 className={className}>
      {lines.map((line, li) => (
        <span key={li} className="block">
          {line.split(/\s+/).filter(Boolean).map((word, wi) => {
            const bare = word.replace(/[.,!?;:]/g, "").toLocaleLowerCase("pt-BR");
            const hot = accents.includes(bare);
            const delay = 0.15 + index++ * 0.07;
            return (
              <span key={wi} className="aid-w" style={{ animationDelay: `${delay}s` }}>
                {hot ? <span style={italicAccent ? { fontStyle: "italic", color } : { color }}>{word}</span> : word}
                {wi < line.split(/\s+/).length - 1 ? "\u00A0" : ""}
              </span>
            );
          })}
        </span>
      ))}
    </h1>
  );
}

export type AiDemoData = Demonstration & DemoGoogle & { design?: AiDesign | null | undefined };

export function AiDemoSite({ demo: raw, design }: { demo: AiDemoData; design: AiDesign }) {
  const demo = { ...raw, name: cleanBusinessName(raw.name), category: detectNiche(raw.name, raw.category) };
  const palette = resolvePalette(design);
  const fonts = AI_FONTS[design.fonts];
  const solarCategory = /energia solar|fotovoltaic/i.test(`${raw.name} ${raw.category}`);
  const gallery = solarCategory ? [solar] : demonstrationGallery(demo.category);
  const photo = design.photoKey ? `/api/demo-hero/${design.photoKey}` : gallery[0];
  const containerRef = useReveal();

  const city = demo.address.match(/([A-ZÀ-ÿ][A-Za-zÀ-ÿ'.]+(?:\s+[A-ZÀ-ÿ][A-Za-zÀ-ÿ'.]+)*)\s*-?\s*[A-Z]{2}\s*$/)?.[1]
    ?? demo.address.match(/,\s*([^,]{3,40})\s*$/)?.[1]?.trim()
    ?? null;
  const contact = demoPhoneLink(demo.phone);
  const wa = (message: string) => {
    const text = encodeURIComponent(message);
    return contact ? `${contact}?text=${text}` : "#contato";
  };
  const genericMessage = `Olá! Vi o site de ${demo.name} e quero saber mais.`;
  const itemMessage = (title: string) => `Olá! Vi "${title}" no site de ${demo.name} e quero saber mais.`;

  const services = (design.services.length ? design.services : (demo.services ?? []).map(title => ({ title, blurb: "Consulte a disponibilidade." }))).slice(0, 8);
  // Não renderize supostos diferenciais escritos pela IA. Esse bloco só mostra
  // dados do cadastro, inclusive para links que já têm design salvo.
  const businessInfo = [
    ...(demo.address.trim() ? [{ title: "Localização", detail: demo.address.trim() }] : []),
    ...(contact ? [{ title: "Contato", detail: demo.phone.trim() }] : []),
    ...(demo.services?.length ? [{ title: "Serviços informados", detail: demo.services.slice(0, 3).join(" · ") }] : []),
  ];
  const guide = demoGuide(demo.category, demoSector(demo.category));
  const maps = buildGoogleMapsUrl(buildPlaceSearchQuery(demo.name, demo.address));
  const waze = `https://waze.com/ul?q=${encodeURIComponent(demo.address || demo.name)}`;

  const vars = {
    "--aid-bg": palette.bg,
    "--aid-fg": palette.fg,
    "--aid-accent": palette.accent,
    "--aid-on-accent": palette.onAccent,
    "--aid-display": fonts.display,
    "--aid-body": fonts.body,
  } as CSSProperties;

  const eyebrow = [solarCategory ? "Energia solar" : demo.category, city].filter(Boolean).join(" · ");
  const heroTransform = fonts.uppercase ? "uppercase" as const : "none" as const;
  const heroWeight = fonts.weight;
  const heroClass = `aid-h ${fonts.uppercase ? "tracking-[-.01em]" : ""}`;
  const heroSize = "text-[clamp(2.7rem,9vw,6.8rem)]";

  const headline = (cls: string) => (
    <AnimatedHeadline lines={design.headline} accentWords={design.accentWords} italicAccent={fonts.italicAccent} color={palette.accent}
      className={`${heroClass} ${heroSize} ${cls}`} />
  );
  const headlineStyle: CSSProperties = { fontWeight: heroWeight, textTransform: heroTransform };

  const ctaButton = (label: string, message: string, big?: boolean) => (
    <a href={wa(message)} target={contact ? "_blank" : undefined} rel="noreferrer"
      className={`aid-pill inline-flex items-center gap-2 rounded-full font-medium ${big ? "px-8 py-4 text-base" : "px-6 py-3 text-sm"}`}
      style={{ background: palette.accent, color: palette.onAccent }}>
      <MessageCircle className={big ? "size-5" : "size-4"} />{contact ? label : "Ver contato"}
    </a>
  );
  const ghostButton = (label: string, href: string) => (
    <a href={href} className="aid-pill aid-hair inline-flex items-center gap-2 rounded-full border px-6 py-3 text-sm font-medium">
      {label}<ArrowUpRight className="size-4" />
    </a>
  );

  const nav = (overMedia: boolean) => (
    <header className={`relative z-20 mx-auto flex w-full max-w-[80rem] items-center justify-between gap-4 px-5 py-5 sm:px-8 ${overMedia ? "text-[#f7f5f0]" : ""}`}>
      <span className="aid-display min-w-0 max-w-[55vw] truncate text-lg font-medium tracking-tight sm:text-xl" style={{ fontFamily: fonts.display }}>{demo.name}</span>
      <span className="aid-mono hidden opacity-80 md:block">{eyebrow}</span>
      {ctaButton(design.cta, genericMessage)}
    </header>
  );

  const heroBody = (align: string, subWidth = "max-w-[34rem]") => (
    <div className={align}>
      <p className="aid-w aid-mono" style={{ animationDelay: "0s", color: "inherit" }}>
        <span className="inline-block h-1.5 w-1.5 rounded-full align-middle" style={{ background: palette.accent }} />
        <span className="ml-2 align-middle">{eyebrow}</span>
      </p>
      <div style={headlineStyle} className="mt-6">{headline("")}</div>
      <p className={`aid-w aid-muted mt-6 ${subWidth} text-base leading-relaxed sm:text-lg`} style={{ animationDelay: "0.65s" }}>{design.sub}</p>
      <div className="aid-w mt-8 flex flex-wrap items-center gap-3" style={{ animationDelay: "0.85s" }}>
        {ctaButton(design.cta, genericMessage, true)}
        {ghostButton(services.length ? design.ctaSecondary : "Sobre o negócio", services.length ? "#servicos" : "#sobre")}
      </div>
    </div>
  );

  const photoHero = photo;
  const scrim = `linear-gradient(to bottom, ${palette.bg}aa 0%, transparent 22%, transparent 37%, ${palette.bg}c9 68%, ${palette.bg}f2 100%)`;

  let hero: ReactNode;
  if (design.hero === "editorial") {
    hero = (
      <section className="relative flex min-h-[88svh] flex-col px-5 pb-10 sm:px-8">
        <div className="aid-mono aid-faint mx-auto flex w-full max-w-[80rem] justify-between pt-2">
          <span>{demo.category}</span><span className="hidden sm:inline">{city ?? "Brasil"}</span>
        </div>
        <div className="mx-auto flex w-full max-w-[80rem] flex-1 flex-col items-start justify-center text-left">
          {heroBody("w-full", "max-w-[38rem]")}
        </div>
        <div className="aid-mono aid-faint mx-auto flex w-full max-w-[80rem] justify-between">
          <span>{contact ? "WhatsApp direto" : demo.category}</span>
          <span>{services.length ? `${String(services.length).padStart(2, "0")} ${design.servicesTitle}` : "SemSite"}</span>
        </div>
      </section>
    );
  } else if (design.hero === "left") {
    hero = (
      <section className="mx-auto grid w-full max-w-[80rem] items-stretch gap-8 px-5 pb-16 sm:px-8 lg:min-h-[80svh] lg:grid-cols-2">
        <div className="flex flex-col justify-center py-8">{heroBody("")}</div>
        <div className="aid-zoom relative overflow-hidden rounded-[32px]">
          <img src={photoHero} alt={`Imagem ilustrativa de ${demo.category}`} className="aid-photo aspect-[4/3] h-full w-full object-cover lg:aspect-auto" />
        </div>
      </section>
    );
  } else if (design.hero === "bottom") {
    hero = (
      <section className="relative flex min-h-[92svh] flex-col justify-end overflow-hidden">
        <img src={photoHero} alt={design.photoKey ? `Imagem ilustrativa de ${demo.category} criada por IA` : `Imagem ilustrativa de ${demo.category}`} className="absolute inset-0 h-full w-full object-cover object-[65%_center]" />
        <div className="absolute inset-0" style={{ background: scrim }} />
        <div className="relative z-10 mx-auto w-full max-w-[80rem] px-5 pb-14 sm:px-8">{heroBody("")}</div>
      </section>
    );
  } else if (design.hero === "frame") {
    hero = (
      <section className="px-4 pb-16 sm:px-6">
        <div className="aid-zoom relative flex min-h-[82svh] flex-col justify-end overflow-hidden rounded-[32px]">
          <img src={photoHero} alt={`Imagem ilustrativa de ${demo.category}`} className="aid-photo absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0" style={{ background: scrim }} />
          <div className="relative z-10 p-7 sm:p-12">{heroBody("")}</div>
        </div>
      </section>
    );
  } else {
    // center: bloco centralizado + foto emoldurada embaixo
    hero = (
      <section className="mx-auto w-full max-w-[80rem] px-5 pb-16 sm:px-8">
        <div className="flex min-h-[62svh] flex-col items-center justify-center py-10 text-center [&_p]:mx-auto [&_.aid-w]:justify-center">
          {heroBody("flex w-full flex-col items-center", "max-w-[36rem]")}
        </div>
        <div className="aid-zoom relative overflow-hidden rounded-[32px]">
          <img src={photoHero} alt={`Imagem ilustrativa de ${demo.category}`} className="aid-photo aspect-[16/9] w-full object-cover" />
          <span className="aid-mono absolute bottom-4 left-4 rounded-full px-4 py-2 text-[#f7f5f0]" style={{ background: "rgba(12,12,12,.55)", backdropFilter: "blur(8px)" }}>{eyebrow}</span>
        </div>
      </section>
    );
  }

  return (
    <div ref={containerRef} className="aid-demo min-h-screen overflow-x-clip" style={vars}>
      <style>{CSS}</style>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link rel="stylesheet" href={`https://fonts.googleapis.com/css2?${fonts.google}&display=swap`} />
      {/* grão sutil unifica foto e interface */}
      <div aria-hidden className="pointer-events-none fixed inset-0 z-40 opacity-[.05]" style={{ backgroundImage: GRAIN }} />

      <div className="aid-hair aid-faint border-b px-5 py-2 text-center text-[11px]">Conceito de site · não é o site oficial · {design.photoKey ? "imagem principal ilustrativa gerada por IA" : "imagens ilustrativas"}</div>

      {design.hero === "bottom" ? (
        <div className="relative">
          <div className="absolute inset-x-0 top-0 z-30">{nav(true)}</div>
          {hero}
        </div>
      ) : (
        <>{nav(false)}{hero}</>
      )}

      {businessInfo.length > 0 && <section aria-label="Informações do negócio" className="aid-hair mx-auto w-full max-w-[80rem] border-t px-5 py-14 sm:px-8 sm:py-20">
        <dl className="grid gap-8 sm:grid-cols-3">
          {businessInfo.map((info, i) => (
            <div key={info.title} className="aid-r min-w-0" style={{ transitionDelay: `${i * 0.1}s` }}>
              <dt className="aid-mono" style={{ color: palette.accent }}>{info.title}</dt>
              <dd className="aid-h mt-3 break-words text-xl">{info.detail}</dd>
            </div>
          ))}
        </dl>
      </section>}

      {/* Serviços / cardápio */}
      {services.length > 0 && <section id="servicos" className="mx-auto w-full max-w-[80rem] px-5 py-14 sm:px-8 sm:py-24">
        <p className="aid-r aid-mono" style={{ color: palette.accent }}>{"// "}{design.servicesTitle}</p>
        <div className="aid-r mt-4 flex flex-wrap items-end justify-between gap-4">
          <h2 className="aid-h text-[clamp(2rem,5vw,3.6rem)]" style={{ fontWeight: heroWeight, textTransform: heroTransform }}>{design.servicesTitle}</h2>
          <p className="aid-faint aid-mono">{String(services.length).padStart(2, "0")} itens</p>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((s, i) => (
            <article key={s.title} className="aid-r aid-card aid-hair aid-zoom group overflow-hidden rounded-[24px] border" style={{ transitionDelay: `${(i % 3) * 0.08}s` }}>
              <div className="p-5">
                <h3 className="aid-h text-xl" style={{ fontWeight: heroWeight }}>{s.title}</h3>
                <p className="aid-muted mt-1.5 text-sm leading-relaxed">{s.blurb}</p>
                <div className="mt-4 flex items-center justify-between gap-3">
                  <span className="aid-mono aid-muted">{String(i + 1).padStart(2, "0")}</span>
                  <a href={wa(itemMessage(s.title))} target={contact ? "_blank" : undefined} rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-medium" style={{ color: palette.accent }}>
                    {contact ? "Chamar" : "Ver contato"}<ArrowUpRight className="size-4" />
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>}

      {/* Sobre — folha que sobe por cima da seção anterior */}
      <section id="sobre" className="aid-card relative z-10 -mt-6 rounded-t-[40px]">
        <div className="mx-auto grid w-full max-w-[80rem] items-center gap-10 px-5 py-16 sm:px-8 sm:py-28 lg:grid-cols-2">
          <div className="aid-r">
            <p className="aid-mono" style={{ color: palette.accent }}>{"// "}Sobre</p>
            <h2 className="aid-h mt-4 text-[clamp(1.9rem,4.4vw,3.2rem)]" style={{ fontWeight: heroWeight, textTransform: heroTransform }}>{design.aboutTitle}</h2>
            <p className="aid-muted mt-6 max-w-[32rem] text-base leading-relaxed sm:text-lg">{design.about}</p>
          </div>
          <div className="aid-r aid-zoom overflow-hidden rounded-[32px]">
            <img src={gallery[1 % gallery.length]} alt={`Imagem ilustrativa de ${demo.category}`} loading="lazy" className="aid-photo aspect-[4/3] w-full object-cover" />
          </div>
        </div>
      </section>

      <section className="aid-hair border-y">
        <div className="mx-auto grid w-full max-w-[80rem] gap-8 px-5 py-14 sm:px-8 sm:py-20 md:grid-cols-[1fr_1.14fr] md:items-center md:gap-16">
          <div className="aid-r"><p className="aid-mono" style={{ color: palette.accent }}>Guia de atendimento</p><h2 className="aid-h mt-4 text-[clamp(1.9rem,4.4vw,3.2rem)]" style={{ fontWeight: heroWeight }}>{guide.title}</h2><p className="aid-muted mt-4 max-w-sm text-sm leading-relaxed">{guide.intro}</p></div>
          <ol className="grid gap-3">{guide.steps.map((step, i) => <li key={step} className="aid-r aid-card aid-hair flex items-center gap-4 rounded-2xl border p-4 sm:p-5"><span aria-hidden="true" className="aid-mono aid-hair grid size-9 shrink-0 place-items-center rounded-full border" style={{ color: palette.accent }}>0{i + 1}</span><span className="text-sm font-medium leading-relaxed">{step}</span></li>)}</ol>
        </div>
      </section>
      {demo.address.trim() && <section className="mx-auto w-full max-w-[80rem] px-5 pt-14 sm:px-8 sm:pt-20">
        <div className="aid-r aid-card aid-hair grid gap-6 rounded-[24px] border p-6 sm:grid-cols-[1fr_auto] sm:items-center sm:p-8"><div><p className="aid-mono" style={{ color: palette.accent }}>No Google Maps</p><h2 className="aid-h mt-3 text-[clamp(1.8rem,4vw,3rem)]" style={{ fontWeight: heroWeight }}>Avaliações no Google</h2><p className="aid-muted mt-3 text-sm leading-relaxed">Consulte a nota e os relatos no perfil do estabelecimento, se estiver disponível no Google Maps.</p></div><a href={maps} target="_blank" rel="noreferrer" className="aid-pill aid-hair inline-flex min-h-11 w-fit items-center gap-2 rounded-full border px-5 text-sm font-medium">Consultar no Google Maps <ArrowUpRight className="size-4 shrink-0" /></a></div>
      </section>}
      <section className="mx-auto grid w-full max-w-[80rem] gap-8 px-5 py-14 sm:px-8 sm:py-20 md:grid-cols-[0.8fr_1.2fr] md:gap-16">
        <div className="aid-r"><p className="aid-mono" style={{ color: palette.accent }}>Perguntas frequentes</p><h2 className="aid-h mt-4 text-[clamp(1.9rem,4.4vw,3.2rem)]" style={{ fontWeight: heroWeight }}>Antes de entrar em contato</h2></div>
        <div className="aid-r aid-card aid-hair rounded-[24px] border px-5 sm:px-7">{guide.faq.map(([q, a]) => <details className="aid-hair group border-b py-5 last:border-b-0" key={q}><summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium [&::-webkit-details-marker]:hidden">{q}<ChevronDown aria-hidden="true" className="size-4 shrink-0 group-open:rotate-180" style={{ color: palette.accent }} /></summary><p className="aid-muted mt-3 max-w-prose text-sm leading-relaxed">{a}</p></details>)}</div>
      </section>

      {/* CTA final */}
      <section id="contato" aria-label="Contato e localização" className="aid-hair aid-card border-t">
        <div className="mx-auto flex w-full max-w-[80rem] flex-col items-center px-5 py-20 text-center sm:px-8 sm:py-28">
          <p className="aid-r aid-mono" style={{ color: palette.accent }}>{"// "}Contato</p>
          <h2 className="aid-r aid-h mt-6 max-w-[16ch] text-[clamp(2.2rem,6.5vw,4.6rem)]" style={{ fontWeight: heroWeight, textTransform: heroTransform }}>
            Fale com {demo.name}
          </h2>
          <p className="aid-r aid-muted mt-5 max-w-[30rem] text-base sm:text-lg">{guide.contact}</p>
          <div className="aid-r mt-9 flex flex-wrap items-center justify-center gap-3">
            {contact ? <a href={wa(genericMessage)} target="_blank" rel="noreferrer" className="aid-pill inline-flex min-h-12 items-center gap-2 rounded-full bg-[#14783d] px-6 text-sm font-medium text-white"><MessageCircle className="size-5" />Chamar no WhatsApp</a> : <p className="aid-muted text-sm">O WhatsApp não foi informado nesta demonstração.</p>}
          </div>
          {contact && <p className="aid-r aid-muted mt-4 text-sm">{demo.phone}</p>}
          {demo.address.trim() && (
            <div className="aid-r mt-10 flex flex-wrap items-center justify-center gap-3">
              <span className="aid-muted inline-flex items-center gap-2 text-sm"><MapPin className="size-4" />{demo.address}</span>
              <a href={maps} target="_blank" rel="noreferrer" className="aid-pill aid-hair inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm"><MapPin className="size-4" />Google Maps</a>
              <a href={waze} target="_blank" rel="noreferrer" className="aid-pill aid-hair inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm"><Navigation className="size-4" />Waze</a>
            </div>
          )}
        </div>
      </section>

      <footer className="aid-hair border-t">
        <div className="aid-faint mx-auto flex w-full max-w-[80rem] flex-wrap items-center justify-between gap-2 px-5 py-6 text-xs sm:px-8">
          <span>{demo.name} · {demo.category}</span>
          <span>Conceito de site criado pelo SemSite</span>
        </div>
      </footer>

      {/* WhatsApp flutuante */}
      {contact && <a href={wa(genericMessage)} target="_blank" rel="noreferrer" aria-label={`Conversar com ${demo.name} no WhatsApp`}
        className="aid-pill fixed bottom-5 right-5 z-50 grid size-14 place-items-center rounded-full shadow-lg"
        style={{ background: palette.accent, color: palette.onAccent, boxShadow: "0 8px 24px rgba(0,0,0,.28)" }}>
        <MessageCircle className="size-6" />
      </a>}
    </div>
  );
}
