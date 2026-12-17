import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, ExternalLink, Globe, Loader2, MapPin, MessageCircle, PanelsTopLeft, Phone, Radar, RefreshCw, ScanSearch, Siren, X } from "lucide-react";
import { getDiscoveryFeed } from "@/lib/discovery.functions";
import { withRetry } from "@/lib/retry";
import { detectNiche } from "@/lib/business-niche";
import { isMobilePhone, phoneCallLink, type Lead } from "@/lib/leads";
import { buildScript } from "@/lib/xray";
import { VERDICT_LABEL, auditPitch, type SiteVerdict } from "@/lib/site-audit";
import { REDESIGN_CONTEXT_KEY, draftForClient } from "@/lib/demonstrations";
import { inspectOldSite } from "@/lib/site-visit.functions";
import { Button } from "@/components/ui/button";
import { OceanScene } from "@/components/OceanScene";
import { ProspectTabs } from "@/components/ProspectTabs";
import { BusinessXrayDialog } from "@/components/BusinessXrayDialog";
import { XrayDialog } from "@/components/XrayDialog";

export const Route = createFileRoute("/servico-urgente")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "SemSite | Serviço urgente — sites com problema" },
      { name: "description", content: "Negócios com site fora do ar, sem HTTPS, que não abre no celular ou desatualizado, encontrados pela varredura semanal do SemSite. Leads prontos para oferecer um site refeito." },
    ],
  }),
  component: ServicoUrgente,
});

type Feed = Extract<Awaited<ReturnType<typeof getDiscoveryFeed>>, { ready: true }>;
type FeedLead = Feed['leads'][number];

type FeedMode = "all" | "weekly";
type EmptyState = "not-ready" | "awaiting-comparison" | "weekly-empty";
const dateLabel = (value: string) => new Date(value).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
function comparisonLabel(before?: string, after?: string | null) {
  return before && after ? `Varreduras de ${dateLabel(before)} e ${dateLabel(after)}.` : null;
}

function toLead(l: FeedLead): Lead {
  return {
    id: l.id, name: l.name, address: l.address, phone: l.phone, intlPhone: l.phone,
    rating: null, reviews: null, category: l.category, mapsUrl: null,
    website: l.website, siteAudit: l.audit, source: "overture",
  };
}

const SEAL_CLASS: Record<SiteVerdict, string> = {
  down: "bg-destructive/15 text-destructive",
  bad: "bg-amber-500/15 text-amber-500",
  ok: "bg-green-500/15 text-green-500",
  blocked: "bg-muted text-muted-foreground",
};

function ShotImage({ src, name, down }: { src: string | null; name: string; down?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className="flex h-40 items-center justify-center rounded-md border border-dashed border-border bg-muted/40 text-muted-foreground">
        <span className="flex items-center gap-2 px-3 text-center text-xs"><Globe className="size-4 shrink-0" />{down ? "Site fora do ar no teste — sem prévia" : "Print indisponível — abra o site pra conferir"}</span>
      </div>
    );
  }
  return <img src={src} alt={`Print do site de ${name}`} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} className="h-40 w-full rounded-md border border-border object-cover object-top" />;
}

// Prévia real do site quando a varredura não trouxe print: miniatura gratuita do
// thum.io (sem chave), carregada no navegador do vendedor. Sites fora do ar não
// têm como gerar prévia — caem no aviso acima.
function siteShotUrl(website: string) {
  const url = /^https?:\/\//i.test(website) ? website : `https://${website}`;
  return `https://image.thum.io/get/width/640/${url}`;
}

function ServicoUrgente() {
  const navigate = useNavigate();
  const fetchFeed = useServerFn(getDiscoveryFeed);
  const [feed, setFeed] = useState<Feed | null>(null);
  const [mode, setMode] = useState<FeedMode>("all");
  const [empty, setEmpty] = useState<{ status: EmptyState; period: string | null } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [seen, setSeen] = useState<Record<FeedMode, string[]>>({ all: [], weekly: [] });
  const [xrayLead, setXrayLead] = useState<Lead | null>(null);
  const [bizXrayLead, setBizXrayLead] = useState<Lead | null>(null);
  const [harvesting, setHarvesting] = useState<string | null>(null);
  const inspectSite = useServerFn(inspectOldSite);

  const load = useCallback(async (exclude: string[] = []) => {
    setLoading(true);
    setError(null);
    setFeed(null);
    setEmpty(null);
    try {
      const r = await withRetry(() => fetchFeed({ data: { exclude, mode } }));
      if (!r.ready) {
        setEmpty({ status: r.status, period: comparisonLabel(r.previousGeneratedAt, r.generatedAt) });
        return;
      }
      setFeed(r);
      setSeen((s) => ({ ...s, [mode]: [...s[mode].filter((id) => id !== r.city.id), r.city.id].slice(-30) }));
    } catch {
      setError("Não foi possível carregar a varredura agora. Tente novamente em instantes.");
    } finally {
      setLoading(false);
    }
  }, [fetchFeed, mode]);

  useEffect(() => { void load(); }, [load]);

  function switchMode(next: FeedMode) {
    if (next === mode) return;
    setLoading(true);
    setFeed(null);
    setEmpty(null);
    setError(null);
    setMode(next);
  }

  // Modo site refeito: lê os dados reais do site atual (serviços, telefone, descrição),
  // leva o lead da varredura para a página de demonstrações com o problema encontrado,
  // e lá a demo vira a versão nova pronta pra mostrar, com a mensagem pronta.
  async function createRedesign(l: FeedLead) {
    if (harvesting) return;
    setHarvesting(l.id);
    try {
      let draft = draftForClient(toLead(l));
      try {
        const { profile } = await inspectSite({ data: { url: l.website } });
        draft = {
          ...draft,
          ...(!draft.phone && profile.phones[0] ? { phone: profile.phones[0] } : {}),
          ...(profile.description ? { description: profile.description.slice(0, 1000) } : {}),
          ...(profile.services.length ? { services: profile.services } : {}),
        };
      } catch { /* Sem leitura do site, a versão nova segue com os dados da busca. */ }
      sessionStorage.setItem("site-demo-draft", JSON.stringify(draft));
      sessionStorage.setItem(REDESIGN_CONTEXT_KEY, JSON.stringify({ name: l.name, website: l.website, pitch: auditPitch(l.audit) }));
      void navigate({ to: "/demonstracoes" });
    } catch {
      setError("Permita o armazenamento deste navegador para preparar a versão nova do site.");
    } finally {
      setHarvesting(null);
    }
  }

  return (
    <main className="search-page relative min-h-screen px-4 pb-20 pt-3 sm:px-8">
      <OceanScene />
      <ProspectTabs active="urgent" />

      <section className="mx-auto mt-7 max-w-6xl sm:mt-10">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="kicker-pill mb-3"><span className="pulse-dot" />Varredura semanal</p>
            <h1 className="font-display text-5xl leading-[0.92] tracking-wide sm:text-6xl">Serviço <span className="text-gradient-primary">urgente.</span></h1>
            <p className="mt-3 text-sm text-muted-foreground sm:text-base">O robô testou os sites dos negócios e separou os piores pra você refazer. Uma cidade por vez, do pior pro melhor.</p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filtrar oportunidades">
          <Button size="sm" variant={mode === "all" ? "default" : "outline"} aria-pressed={mode === "all"} disabled={loading} onClick={() => switchMode("all")}>Todos os problemas</Button>
          <Button size="sm" variant={mode === "weekly" ? "default" : "outline"} aria-pressed={mode === "weekly"} disabled={loading} onClick={() => switchMode("weekly")}>Novos nesta semana</Button>
        </div>
        {mode === "weekly" && <p className="mt-2 text-xs text-muted-foreground">Sites que estavam OK e apresentaram um problema na última varredura.</p>}

        {feed && (
          <div className="mt-6 grid grid-cols-3 divide-x border-y py-5 sm:max-w-xl">
            {[
              { label: "Sites testados", value: feed.totals.sites.toLocaleString("pt-BR") },
              { label: "Fora do ar", value: feed.totals.down.toLocaleString("pt-BR") },
              { label: "Sites ruins", value: feed.totals.bad.toLocaleString("pt-BR") },
            ].map((metric) => (
              <div key={metric.label} className="px-2 first:pl-0 sm:px-5">
                <p className="font-display text-3xl font-bold text-primary">{metric.value}</p>
                <p className="mt-1 text-xs text-muted-foreground">{metric.label}</p>
              </div>
            ))}
          </div>
        )}

        {error && (
          <div role="alert" className="mt-6 flex flex-col gap-3 rounded-lg border border-destructive/50 bg-destructive/10 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex gap-2 text-sm text-destructive"><AlertTriangle className="mt-0.5 size-4 shrink-0" />{error}</p>
            <Button size="sm" variant="outline" disabled={loading} onClick={() => load(seen[mode])}><RefreshCw className="size-4" />Tentar novamente</Button>
          </div>
        )}

        {loading && (
          <div aria-live="polite" className="mt-8">
            <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" />Carregando a varredura…</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="glass h-72 animate-pulse rounded-lg" />)}</div>
          </div>
        )}

        {empty && !loading && !error && (
          <div className="glass mt-5 rounded-lg p-6 text-center" role="status">
            <Siren className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
            {empty.status === "awaiting-comparison" ? <>
              <p className="mt-3 font-semibold">Aguardando comparação</p>
              <p className="mt-1 text-sm text-muted-foreground">Precisamos de duas varreduras completas e comparáveis para mostrar o que mudou.</p>
            </> : empty.status === "weekly-empty" ? <>
              <p className="mt-3 font-semibold">Sem novas oportunidades nesta semana</p>
              <p className="mt-1 text-sm text-muted-foreground">Não encontramos novos problemas entre os sites comparáveis. {empty.period}</p>
            </> : <>
              <p className="mt-3 font-semibold">A varredura ainda não cobriu cidades suficientes.</p>
              <p className="mt-1 text-sm text-muted-foreground">O robô roda toda semana e vai completando o mapa. Volte em breve.</p>
            </>}
          </div>
        )}

        {feed && !loading && (
          <>
            <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                {mode === "weekly" ? <>
                  {feed.leads.length === 0 ? "Sem oportunidades exibíveis" : feed.leads.length === 1 ? "1 nova oportunidade" : `${feed.leads.length} novas oportunidades`} em{" "}
                </> : <><span className="font-bold text-primary">{feed.leads.length}</span> piores sites em{" "}</>}
                <span className="font-semibold text-foreground">{feed.city.name}, {feed.city.uf}</span>
                {mode === "all" && ` · testados em ${dateLabel(feed.checkedAt)}`}
              </p>
              <Button variant="secondary" size="sm" disabled={loading} onClick={() => load(seen[mode])}>
                <RefreshCw className="size-4" />Outra cidade
              </Button>
            </div>

            {mode === "weekly" && <p className="mt-2 text-xs text-muted-foreground">{comparisonLabel(feed.previousGeneratedAt, feed.generatedAt)}</p>}
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {feed.leads.map((l) => {
                const lead = toLead(l);
                const seal = SEAL_CLASS[l.audit.verdict];
                const { message } = buildScript(lead, `${feed.city.name}, ${feed.city.uf}`);
                const digits = (l.phone ?? "").replace(/\D/g, "");
                const wa = isMobilePhone(lead) && digits ? `https://wa.me/${digits.startsWith("55") ? digits : `55${digits}`}?text=${encodeURIComponent(message)}` : null;
                return (
                  <article key={l.id} className="glass flex min-w-0 flex-col rounded-lg p-5 transition-colors hover:border-primary/50">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="min-w-0 break-words text-lg font-bold">{l.name}</h3>
                      <span className={`flex shrink-0 items-center gap-1 rounded-sm px-2 py-0.5 text-xs font-semibold ${seal}`}>
                        <Siren className="size-3" />{l.weeklyEvidence === "http-404" || l.weeklyEvidence === "http-410" ? "Página indisponível" : VERDICT_LABEL[l.audit.verdict]}
                      </span>
                    </div>
                    <p className="text-xs uppercase tracking-wide text-primary">{detectNiche(l.name, null, l.category ?? undefined)}</p>
                    <p className="mt-2 font-display text-3xl font-bold text-foreground">
                      {l.audit.score}<span className="text-base font-normal text-muted-foreground">/100</span>
                    </p>
                    <div className="mt-2"><ShotImage src={l.shot ?? (l.audit.verdict === "down" ? null : siteShotUrl(l.website))} name={l.name} down={l.audit.verdict === "down"} /></div>
                    <a href={l.website} target="_blank" rel="noreferrer" className="mt-2 flex items-center gap-1.5 break-all text-xs text-primary underline underline-offset-2">
                      <ExternalLink className="size-3.5 shrink-0" />{l.website.replace(/^https?:\/\//, "")}
                    </a>
                    <ul className="mt-2 space-y-1">
                      {l.audit.reasons.map((reason) => (
                        <li key={reason} className="flex items-start gap-1.5 text-xs text-muted-foreground">
                          <X className="mt-0.5 size-3 shrink-0 text-destructive" />{reason}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 flex gap-1.5 break-words text-sm text-muted-foreground"><MapPin className="mt-0.5 size-4 shrink-0" />{l.address}</p>
                    {l.phone && <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground"><Phone className="size-4 shrink-0" />{l.phone}<span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${isMobilePhone(lead) ? "bg-whatsapp/15 text-whatsapp" : "bg-muted text-muted-foreground"}`}>{isMobilePhone(lead) ? "Celular (WhatsApp)" : "Fixo"}</span></p>}
                    <Button variant="outline" className="mt-3" onClick={() => setBizXrayLead(lead)}><ScanSearch />Raio-X do negócio</Button>
                    <Button variant="outline" className="mt-2" onClick={() => setXrayLead(lead)}><Radar />Roteiro de vendas</Button>
                    <Button className="mt-2" disabled={harvesting !== null} title="Lê os dados reais do site atual e monta a versão nova pronta pra mostrar pro dono" onClick={() => createRedesign(l)}>{harvesting === l.id ? <Loader2 className="animate-spin" /> : <PanelsTopLeft />}{harvesting === l.id ? "Lendo o site atual…" : "Criar versão nova"}</Button>
                    <div className="mt-auto flex gap-2 pt-4">
                      {wa ? (
                        <Button asChild variant="whatsapp" className="min-w-0 flex-1">
                          <a href={wa} target="_blank" rel="noreferrer"><MessageCircle className="size-4" />Oferecer site refeito</a>
                        </Button>
                      ) : (
                        <span className="flex-1 self-center text-sm text-muted-foreground">{l.phone ? "Fixo: ligue para oferecer" : "Sem telefone cadastrado"}</span>
                      )}
                      {phoneCallLink(lead) && (
                        <Button asChild variant="outline" size="icon" aria-label={`Ligar para ${l.name}`}>
                          <a href={phoneCallLink(lead)!}><Phone className="size-4" /></a>
                        </Button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
            <p className="mt-6 text-xs text-muted-foreground">
              O robô testa a página inicial de cada site toda semana (nota de primeira peneira, não auditoria completa). Sites que bloqueiam teste automático não entram na lista.
              {" "}{feed.citiesCovered.toLocaleString("pt-BR")} cidades na varredura · dados abertos da <a href="https://docs.overturemaps.org/attribution/" target="_blank" rel="noreferrer" className="underline">Overture Maps</a>.
            </p>
          </>
        )}
      </section>
      {bizXrayLead && <BusinessXrayDialog key={bizXrayLead.id} lead={bizXrayLead} city={feed ? `${feed.city.name}, ${feed.city.uf}` : ""} close={() => setBizXrayLead(null)} />}
      {xrayLead && <XrayDialog key={xrayLead.id} lead={xrayLead} city={feed ? `${feed.city.name}, ${feed.city.uf}` : ""} close={() => setXrayLead(null)} />}
    </main>
  );
}
