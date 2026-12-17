import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Lock, Search, MonitorSmartphone, MessageCircle, Eye, Star, FileText, X, Check, UserRound, Store, ScanSearch, ChartNoAxesCombined, Instagram } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { EmailAuthDialog } from "@/components/EmailAuthDialog";

export const Route = createFileRoute("/")({
  headers: () => ({ "cache-control": "public, max-age=300, stale-while-revalidate=600" }),
  head: () => ({
    meta: [
      { title: "SemSite | Encontre clientes sem site — 100% grátis" },
      { name: "description", content: "Ache negócios sem site, mostre o site pronto e feche a venda pelo WhatsApp. Buscas sem limite, demonstrações e análise: tudo grátis, sem plano pago." },
      { property: "og:title", content: "SemSite — Ache, mostre o site pronto e feche (grátis)" },
      { property: "og:description", content: "Ache negócios sem site, mostre o site pronto e feche a venda pelo WhatsApp. Buscas sem limite, demonstrações e análise: tudo grátis, sem plano pago." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Login,
});

const videoPoster = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720"><defs><radialGradient id="g"><stop stop-color="#49131e"/><stop offset="1" stop-color="#111014"/></radialGradient></defs><rect width="1280" height="720" fill="url(#g)"/><rect x="48" y="48" width="1184" height="624" rx="32" fill="none" stroke="#ffffff" stroke-opacity=".12"/><text x="640" y="265" fill="white" font-family="Arial,sans-serif" font-size="80" font-weight="700" text-anchor="middle">SEM<tspan fill="#f43f5e">SITE</tspan></text><circle cx="640" cy="390" r="56" fill="#f43f5e"/><path d="M627 363 L627 417 L669 390 Z" fill="white"/><text x="640" y="515" fill="#dedbe1" font-family="Arial,sans-serif" font-size="28" text-anchor="middle">Conheça a plataforma. Dê o play.</text></svg>')}`;

function Login() {
  const navigate = useNavigate();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { if (data.session) navigate({ to: "/buscar" }); });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) navigate({ to: "/buscar" });
    });
    return () => data.subscription.unsubscribe();
  }, [navigate]);

  const [emailAuth, setEmailAuth] = useState(false);

  return (
    <main className="login-page min-h-screen">
      <header className="site-header px-4 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 py-4">
          <a href="#inicio" aria-label="SemSite, início" className="font-display text-3xl tracking-wide">SEM<span className="text-primary">SITE</span></a>
          <nav aria-label="Navegação principal" className="flex flex-wrap items-center gap-4 text-sm font-semibold">
            <a href="#catalogo" className="hidden text-muted-foreground transition-colors hover:text-foreground sm:inline">Demonstrações</a>
            <a href="#como-funciona" className="hidden text-muted-foreground transition-colors hover:text-foreground sm:inline">Como funciona</a>
            <button type="button" onClick={() => setEmailAuth(true)} className="rounded-full border border-border px-5 py-2 transition-colors hover:border-primary/60 hover:text-primary">Entrar</button>
          </nav>
        </div>
      </header>

      <div id="inicio" className="relative px-4 pt-8 sm:px-6">
        <div className="hero-grid pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-6xl gap-4 lg:grid-cols-2">
          <section className="login-card flex flex-col justify-center rounded-3xl p-7 sm:p-10">
            <p className="kicker-pill"><span className="pulse-dot" />/ DO PRIMEIRO CONTATO À DEMONSTRAÇÃO</p>
            <h1 className="mt-3 font-display text-6xl leading-[0.9] sm:text-7xl">Encontre quem<br /><span className="text-gradient-primary">precisa de site.</span></h1>
            <p className="mt-4 max-w-sm text-sm text-muted-foreground">Ache o negócio, mostre o site pronto e feche pelo WhatsApp. Do primeiro contato à demonstração pronta.</p>
            <button type="button" onClick={() => setEmailAuth(true)} className="mt-3 w-full max-w-md rounded-2xl border border-border px-5 py-3 text-sm font-bold transition-colors hover:border-primary/60 hover:text-primary">Entrar ou criar conta com e-mail</button>
            <button type="button" onClick={() => navigate({ to: "/buscar" })} className="mt-3 w-full max-w-md rounded-2xl border border-border px-5 py-3 text-sm font-bold text-muted-foreground transition-colors hover:border-primary/60 hover:text-primary">Usar sem conta</button>
            <p className="mt-6 flex items-center gap-2 text-[0.7rem] font-bold tracking-[0.2em] text-muted-foreground"><Lock className="size-3.5 text-primary" /> ACESSO SEGURO COM E-MAIL</p>
            <p className="mt-3 text-xs text-muted-foreground">Ao continuar, você concorda com os <Link to="/termos" className="underline hover:text-foreground">Termos de Uso</Link> e a <Link to="/privacidade" className="underline hover:text-foreground">Política de Privacidade</Link>.</p>
          </section>

          <section className="login-wave relative flex flex-col items-center justify-center gap-6 overflow-hidden rounded-3xl border border-border p-4 text-center sm:p-8">
            <div className="space-y-2">
              <p className="text-sm font-bold">Conheça o SemSite</p>
              <p className="text-xs text-muted-foreground">Dê o play e descubra como encontrar seus próximos clientes.</p>
            </div>
            <div className="devframe">
              <div className="devbar" aria-hidden="true"><i /><i /><i /><em>gg.semsite.workers.dev</em></div>
              <video src="/semsite-apresentacao-v2.mp4" poster={videoPoster} controls playsInline preload="metadata" aria-label="Vídeo de apresentação do SemSite" className="aspect-video w-full object-contain" />
            </div>
          </section>
        </div>
      </div>

      <section className="reveal mx-auto mt-12 grid max-w-6xl grid-cols-3 gap-3 px-4 text-center sm:px-6">
        {[["+60", "ramos de negócio com demonstração pronta"], ["1 clique", "para gerar o site do cliente"], ["WhatsApp", "conversa direta, sem intermediário"]].map(([n, l]) => (
          <div key={l} className="app-card p-4 sm:p-5">
            <p className="stat-big text-3xl text-primary sm:text-5xl">{n}</p>
            <p className="mt-1 text-[0.7rem] text-muted-foreground sm:text-sm">{l}</p>
          </div>
        ))}
      </section>

      <div className="reveal"><FanShowcase /></div>

      <section id="como-funciona" className="reveal mx-auto mt-16 max-w-6xl scroll-mt-20 px-4 sm:px-6">
        <p className="kicker-pill">/ COMO FUNCIONA</p>
        <h2 className="mt-3 font-display text-5xl leading-none">4 passos pro <span className="text-gradient-primary">próximo cliente.</span></h2>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            [Search, "1. Ache", "Escolha a cidade e o ramo. O SemSite mostra só quem ainda não tem site."],
            [MonitorSmartphone, "2. Mostre", "Gere o site pronto com a cara do cliente e envie o link com prazo de validade. Você vê quantas vezes ele abriu."],
            [MessageCircle, "3. Feche", "Mensagem pronta, roteiro de vendas e funil pra acompanhar cada lead até o sim."],
            [ChartNoAxesCombined, "4. Acompanhe", "Veja quantas vezes o cliente abriu a demonstração e acompanhe o funil até o sim."],
          ].map(([Icon, t, d]) => {
            const I = Icon as typeof Search;
            return (
              <div key={t as string} className="app-card app-card-hover p-6">
                <span className="grid size-11 place-items-center rounded-xl bg-primary/15 text-primary"><I className="size-5" /></span>
                <h3 className="mt-4 font-display text-3xl">{t as string}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{d as string}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="reveal mx-auto mt-16 max-w-6xl px-4 sm:px-6">
        <p className="kicker-pill">/ PARA QUEM É</p>
        <h2 className="mt-3 font-display text-5xl leading-none">Feito pra quem <span className="text-gradient-primary">vive de fazer site.</span></h2>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {[
            [UserRound, "Freelancer", "Você faz sites e perde horas procurando cliente em mapas e redes. O SemSite entrega a lista pronta, com telefone e WhatsApp."],
            [Store, "Agência pequena", "Padronize a prospecção do time: mesma busca, mesma demonstração, mesma mensagem. Todo mundo vende do mesmo jeito."],
            [ChartNoAxesCombined, "Quem quer renda extra", "Nunca vendeu site? O roteiro de vendas e a demonstração pronta te dão o que dizer e o que mostrar no primeiro contato."],
          ].map(([Icon, t, d]) => {
            const I = Icon as typeof Search;
            return (
              <div key={t as string} className="app-card app-card-hover p-6">
                <span className="grid size-11 place-items-center rounded-xl bg-primary/15 text-primary"><I className="size-5" /></span>
                <h3 className="mt-4 font-display text-3xl">{t as string}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{d as string}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="reveal mx-auto mt-16 max-w-6xl px-4 sm:px-6">
        <p className="kicker-pill">/ O QUE VOCÊ LEVA</p>
        <h2 className="mt-3 font-display text-5xl leading-none">Tudo pra você <span className="text-gradient-primary">vender mais.</span></h2>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            [Star, "Demonstrações de impacto", "Visual próprio por ramo, fotos do segmento e avaliações ilustrativas."],
            [Eye, "Saiba quantas vezes abriu", "Veja na hora se o cliente entrou no link e quantas vezes voltou. A prévia expira e dá urgência."],
            [FileText, "Roteiro de vendas", "Dor do cliente, respostas pras objeções e mensagem pronta."],
            [MessageCircle, "Funil de vendas", "Etapas, notas, lembretes de retorno e gráficos dos seus resultados."],
            [ScanSearch, "Raio-x do negócio", "Análise do comércio antes da abordagem pra você chegar sabendo mais que o dono."],
            [Check, "Tudo liberado, grátis", "Buscas sem limite, demonstrações, mensagem personalizada e análise. Sem plano pago, sem cobrança."],
          ].map(([Icon, t, d]) => {
            const I = Icon as typeof Search;
            return (
              <div key={t as string} className="app-card app-card-hover flex gap-4 p-5">
                <I className="mt-1 size-5 shrink-0 text-primary" />
                <div><h3 className="font-bold">{t as string}</h3><p className="text-sm text-muted-foreground">{d as string}</p></div>
              </div>
            );
          })}
        </div>
      </section>

      <section id="gratuito" className="reveal mx-auto mt-16 max-w-6xl scroll-mt-20 px-4 sm:px-6">
        <p className="kicker-pill">/ 100% GRÁTIS</p>
        <h2 className="mt-3 font-display text-5xl leading-none">Tudo liberado. <span className="text-gradient-primary">Sem pagar nada.</span></h2>
        <p className="mt-3 max-w-2xl text-sm text-muted-foreground">Sem plano pago, sem limite de buscas e sem cobrança. Tudo que o SemSite oferece está liberado para todas as contas.</p>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <article className="app-card flex flex-col p-6">
            <h3 className="font-bold">Grátis</h3>
            <p className="mt-3 font-display text-5xl">R$ 0</p>
            <p className="mt-1 text-xs text-muted-foreground">Para sempre, sem cartão e sem cobrança.</p>
            <ul className="mt-4 flex-1 space-y-2 text-sm text-muted-foreground">
              <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-primary" />Buscas sem o limite diário</li>
              <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-primary" />Sites de demonstração e mensagem personalizada</li>
              <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-primary" />Análise de negócios e selo no perfil</li>
            </ul>
            <button type="button" onClick={() => setEmailAuth(true)} className="mt-6 rounded-xl border border-border px-4 py-3 font-bold transition-colors hover:border-primary/60 hover:text-primary">Criar conta grátis</button>
          </article>
        </div>
      </section>

      <section id="duvidas" className="reveal mx-auto mt-16 max-w-6xl scroll-mt-20 px-4 sm:px-6">
        <p className="kicker-pill">/ DÚVIDAS</p>
        <h2 className="mt-3 font-display text-5xl leading-none">Antes de <span className="text-gradient-primary">começar.</span></h2>
        <div className="mt-6 space-y-3">
          {[
            ["O SemSite é pago?", "Não. O SemSite é 100% grátis: buscas sem limite, demonstrações, mensagem personalizada e análise, tudo liberado para todas as contas."],
            ["Preciso ter conta Google?", "Não. A conta é criada com e-mail e senha. Se esquecer a senha, é só pedir o link de nova senha no seu e-mail. A conta permite guardar seus clientes e acessar a plataforma."],
            ["De onde vêm os negócios listados?", "Dos dados abertos da Overture Maps. Mostramos registros com telefone e sem site próprio cadastrado na base. A cobertura e a atualização variam por município; confirme as informações antes de abordar."],
            ["Preciso instalar alguma coisa?", "Não. O SemSite funciona no navegador, no celular e no computador. É só entrar com e-mail e senha."],
            ["O SemSite envia mensagens sozinho?", "Você inicia a conversa com o cliente pelo WhatsApp. A plataforma ajuda com a demonstração e a mensagem de abordagem."],
            ["O SemSite garante que vou fechar clientes?", "Não. A plataforma ajuda na prospecção e na apresentação do seu trabalho. A negociação e os resultados dependem de cada caso."],
          ].map(([question, answer]) => (
            <details key={question} className="faq-item app-card p-5">
              <summary className="cursor-pointer font-bold">{question}</summary>
              <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">{answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="login-wave reveal mx-auto mt-16 mb-8 max-w-6xl rounded-3xl border border-border p-8 text-center sm:px-6">
        <h2 className="font-display text-5xl leading-none">Seu próximo cliente <span className="text-gradient-primary">já está esperando.</span></h2>
        <p className="mt-3 text-sm text-muted-foreground">Entre com seu e-mail e comece a prospectar agora.</p>
        <button type="button" onClick={() => setEmailAuth(true)} className="login-cta mx-auto mt-6 flex items-center gap-3 rounded-2xl px-6 py-3 font-bold">
          Começar agora <ArrowRight className="size-5" />
        </button>
      </section>

      <footer className="mx-auto max-w-6xl border-t border-border px-4 py-10 text-sm text-muted-foreground sm:px-6">
        <div className="flex flex-col gap-8 sm:flex-row sm:justify-between sm:gap-12">
          <div className="max-w-xs">
            <p className="font-display text-xl text-foreground">SEMSITE</p>
            <p className="mt-2 leading-relaxed">Ferramentas para apresentar seu trabalho e encontrar clientes.</p>
          </div>
          <nav aria-label="Navegação do rodapé" className="flex flex-col gap-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-foreground/70">Navegação</span>
            <div className="flex flex-col gap-2">
              <a href="#como-funciona" className="hover:text-foreground">Como funciona</a>
              <a href="#duvidas" className="hover:text-foreground">Dúvidas</a>
              <Link to="/termos" className="hover:text-foreground">Termos de Uso</Link>
              <Link to="/privacidade" className="hover:text-foreground">Política de Privacidade</Link>
              <Link to="/suporte" className="hover:text-foreground">Suporte</Link>
            </div>
          </nav>
          <div className="flex flex-col gap-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-foreground/70">Siga o SemSite</span>
            <div className="flex flex-col gap-2">
              <a href="https://www.instagram.com/ggsemsite/" target="_blank" rel="noreferrer" aria-label="Instagram do SemSite" className="flex items-center gap-2 transition-colors hover:text-foreground">
                <Instagram className="size-4" /> Instagram
              </a>
              <a href="https://www.tiktok.com/@ggsemsite" target="_blank" rel="noreferrer" aria-label="TikTok do SemSite" className="flex items-center gap-2 transition-colors hover:text-foreground">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="size-4" aria-hidden="true"><path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5M14 3c.4 2.6 2 4.2 5 4.4" /></svg> TikTok
              </a>
            </div>
          </div>
        </div>
      </footer>
      {emailAuth && <EmailAuthDialog onClose={() => setEmailAuth(false)} onSignedIn={() => { setEmailAuth(false); navigate({ to: "/buscar" }); }} />}

    </main>
  );
}

const FAN = [
  { name: "Restaurante japonês", img: "/fan-mare-sushi.jpg", slug: "mare-sushi" },
  { name: "Moda automobilística", img: "/fan-velocity-club.jpg", slug: "velocity-club" },
  { name: "Hamburgueria", img: "/fan-brasa-e-pao.jpg", slug: "brasa-e-pao" },
  { name: "Clínica de Estética", img: "/fan-alva-estetica.jpg", slug: "alva-estetica" },
  { name: "Wine bar e adega", img: "/fan-casa-vinha.jpg", slug: "casa-vinha" },
];

/** Ramos que também têm demonstração pronta, além dos 5 em destaque. */
const MORE_SECTORS = [
  "Ótica", "Pet Shop", "Advogado", "Academia", "Confeitaria", "Marmitaria",
  "Espetinho", "Cílios", "Depilação", "Climatização", "Pintor", "Gesseiro",
  "Auto Escola", "Moto Peças", "Açaí", "Eletricista",
];

function FanShowcase() {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(2);
  const [preview, setPreview] = useState<(typeof FAN)[number] | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { setOpen(true); io.disconnect(); } }, { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!preview) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setPreview(null); };
    document.addEventListener("keydown", onKeyDown);
    return () => { document.body.style.overflow = prev; document.removeEventListener("keydown", onKeyDown); };
  }, [preview]);
  return (
    <section id="catalogo" className="mx-auto mt-16 max-w-6xl scroll-mt-20 overflow-hidden px-4 sm:px-6">
      <p className="kicker-pill">/ CATÁLOGO DE DEMONSTRAÇÕES</p>
      <h2 className="mt-3 font-display text-5xl leading-none">Sites prontos dos ramos <span className="text-gradient-primary">que mais vendem.</span></h2>
      <p className="mt-2 text-sm text-muted-foreground">Estes 5 são só uma amostra — o catálogo tem mais de 60 ramos prontos. Toque em um modelo para destacar e veja a prévia.</p>
      <div ref={ref} className="relative mx-auto mt-6 h-[340px] w-full sm:h-[440px]">
        {FAN.map((d, i) => {
          const off = i - active;
          const sel = off === 0;
          const style = {
            transform: open
              ? `translateX(calc(-50% + ${off} * min(17vw, 170px))) translateY(${sel ? -14 : Math.abs(off) * 22}px) rotate(${off * 9}deg) scale(${sel ? 1.08 : 0.86})`
              : "translateX(-50%) translateY(40px) rotate(0deg) scale(0.86)",
            transitionDelay: open ? "0ms" : `${Math.abs(i - 2) * 80}ms`,
            zIndex: 20 - Math.abs(off),
            opacity: open ? (Math.abs(off) > 2 ? 0 : 1) : 0.6,
          };
          return (
            <div key={d.slug} style={style} onClick={() => setActive(i)} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setActive(i); } }} aria-label={`Destacar ${d.name}`}
              className={`absolute left-1/2 top-6 w-[42vw] max-w-[230px] cursor-pointer origin-bottom overflow-hidden rounded-2xl border bg-card shadow-2xl transition-all duration-500 ease-out ${sel ? "border-primary" : "border-border"}`}>
              <img src={d.img} alt={`Demonstração de ${d.name}`} loading="lazy" className="aspect-[3/4] w-full object-cover" />
              {sel && (
                <div className="absolute inset-x-0 top-0 flex justify-center bg-gradient-to-b from-background/90 to-transparent p-2 pb-8">
                  <button type="button" onClick={(e) => { e.stopPropagation(); setPreview(d); }} className="login-cta rounded-full px-4 py-1.5 text-xs font-bold">Acessar prévia</button>
                </div>
              )}
              <p className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-background/95 to-transparent p-2 pt-6 text-center text-xs font-bold sm:text-sm">{d.name}</p>
            </div>
          );
        })}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        {MORE_SECTORS.map((s) => (
          <span key={s} className="rounded-full border border-border bg-card px-3 py-1 text-[0.7rem] font-semibold text-muted-foreground">{s}</span>
        ))}
        <span className="rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-[0.7rem] font-bold text-primary">+40 outros ramos</span>
      </div>
      <p className="mt-3 text-center text-xs text-muted-foreground">Não viu o seu? Qualquer outro ramo também sai pronto em 1 clique.</p>
      {preview && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[100] flex flex-col bg-background/95 backdrop-blur" role="dialog" aria-label={`Prévia ${preview.name}`}>
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <p className="font-display text-2xl">{preview.name}</p>
            <a href={`/vitrine/${preview.slug}`} target="_blank" rel="noopener" className="ml-auto mr-3 text-sm font-semibold underline">Abrir página</a>
            <button type="button" onClick={() => setPreview(null)} aria-label="Fechar prévia" className="rounded-full border border-border p-2"><X className="size-5" /></button>
          </div>
          <iframe title={`Prévia ${preview.name}`} src={`/vitrine/${preview.slug}?e=1`} className="w-full flex-1 bg-card" />
        </div>,
        document.body,
      )}
    </section>
  );
}
