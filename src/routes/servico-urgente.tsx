import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Check, ExternalLink, Globe, Loader2, MapPin, Phone, RefreshCw, Siren, X } from "lucide-react";
import { getDiscoveryFeed } from "@/lib/discovery.functions";
import { withRetry } from "@/lib/retry";
import { isUrgentContactsChange, readUrgentContacts, setUrgentContact } from "@/lib/urgent-contacts";
import { detectFeedNiche } from "@/lib/business-niche";
import { isMobilePhone, type Lead } from "@/lib/leads";
import { dailyUrgentLeads } from "@/lib/urgent-daily";
import { UrgentDailyList } from "@/components/UrgentDailyList";
import { VERDICT_LABEL, type SiteVerdict } from "@/lib/site-audit";
import { Button } from "@/components/ui/button";
import { OceanScene } from "@/components/OceanScene";
import { ProspectTabs } from "@/components/ProspectTabs";



export const Route = createFileRoute("/servico-urgente")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "SemSite | Serviço urgente — sites com problema" },
      { name: "description", content: "Negócios com site fora do ar, problemas de segurança ou sinais de layout ruim no celular, encontrados pela varredura semanal do SemSite." },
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
  const [loaded, setLoaded] = useState(false);
  if (!src || failed) {
    return (
      <div className="flex h-40 items-center justify-center rounded-md border border-dashed border-border bg-muted/40 text-muted-foreground">
        <span className="flex items-center gap-2 px-3 text-center text-xs"><Globe className="size-4 shrink-0" />{down ? "Site fora do ar no teste — sem prévia" : "Print indisponível — abra o site pra conferir"}</span>
      </div>
    );
  }
  // O print gratuito pode levar ~20s na primeira geração: mostra o estado em vez de um buraco vazio.
  return (
    <div className="relative h-40 w-full overflow-hidden rounded-md border border-border bg-muted/40">
      {!loaded && <span className="absolute inset-0 flex items-center justify-center gap-2 text-xs text-muted-foreground"><Loader2 className="size-4 animate-spin" />Carregando print…</span>}
      <img src={src} alt={`Print do site de ${name}`} loading="lazy" referrerPolicy="no-referrer" onLoad={() => setLoaded(true)} onError={() => setFailed(true)} className="h-40 w-full object-cover object-top" />
    </div>
  );
}

// Prévia real do site quando a varredura não trouxe print: miniatura gratuita do
// thum.io (sem chave), carregada no navegador do vendedor. Sites fora do ar não
// têm como gerar prévia — caem no aviso acima.
function siteShotUrl(website: string) {
  const url = /^https?:\/\//i.test(website) ? website : `https://${website}`;
  return `https://image.thum.io/get/width/640/${url}`;
}

function ServicoUrgente() {
  const fetchFeed = useServerFn(getDiscoveryFeed);
  const [feed, setFeed] = useState<Feed | null>(null);
  const [mode, setMode] = useState<FeedMode>("all");
  const [empty, setEmpty] = useState<{ status: EmptyState; period: string | null } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [seen, setSeen] = useState<Record<FeedMode, string[]>>({ all: [], weekly: [] });
  const [contacts, setContacts] = useState<Set<string>>(() => new Set());
  const [contactError, setContactError] = useState<string | null>(null);
  const [today, setToday] = useState(() => dateLabel(new Date().toISOString()));

  useEffect(() => {
    const timer = window.setInterval(() => setToday(dateLabel(new Date().toISOString())), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    function loadContacts() {
      try { setContacts(readUrgentContacts(window.localStorage)); }
      catch { setContacts(new Set()); }
    }
    function syncContacts(event: StorageEvent) {
      if (isUrgentContactsChange(event.key)) loadContacts();
    }
    loadContacts();
    window.addEventListener("storage", syncContacts);
    return () => window.removeEventListener("storage", syncContacts);
  }, []);

  function changeContact(id: string, contacted: boolean) {
    try {
      setContacts(setUrgentContact(window.localStorage, id, contacted));
      setContactError(null);
    } catch {
      setContactError(id);
    }
  }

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

  return (
    <main className="search-page relative min-h-screen px-4 pb-20 pt-3 sm:px-8">
      <OceanScene />
      <ProspectTabs active="urgent" />

      <section className="mx-auto mt-7 max-w-6xl sm:mt-10">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="kicker-pill mb-3"><span className="pulse-dot" />Varredura semanal</p>
            <h1 className="font-display text-5xl leading-[0.92] tracking-wide sm:text-6xl">Serviço <span className="text-gradient-primary">urgente.</span></h1>
            <p className="mt-3 text-sm text-muted-foreground sm:text-base">Encontre negócios com site fora do ar, problemas de segurança ou sinais de layout ruim no celular. Uma cidade por vez.</p>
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
            {mode === "all" && <UrgentDailyList leads={dailyUrgentLeads(feed.leads, contacts)} city={`${feed.city.name}, ${feed.city.uf}`} day={today} auditDay={dateLabel(feed.checkedAt)} canReportNewOutages={feed.canReportNewOutages} />}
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
                const contacted = contacts.has(l.id);
                const seal = SEAL_CLASS[l.audit.verdict];
                const hasLayoutIssue = l.audit.verdict === "bad" && l.audit.reasons.some((reason) => reason.startsWith("Layout no celular:"));
                return (
                  <article key={l.id} id={`urgente-${l.id}`} tabIndex={-1} className="glass flex min-w-0 scroll-mt-16 flex-col rounded-lg p-5 transition-colors hover:border-primary/50">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="min-w-0 break-words text-lg font-bold">{l.name}</h3>
                      <span className={`flex shrink-0 items-center gap-1 rounded-sm px-2 py-0.5 text-xs font-semibold ${seal}`}>
                        <Siren className="size-3" />{l.weeklyEvidence === "http-404" || l.weeklyEvidence === "http-410" ? "Página indisponível" : hasLayoutIssue ? "Layout no celular" : VERDICT_LABEL[l.audit.verdict]}
                      </span>
                    </div>
                    <p className="text-xs uppercase tracking-wide text-primary">{detectFeedNiche(l.name, l.category)}</p>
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
                    <div className="mt-auto pt-4">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className={contacted ? "min-h-10 w-full border-emerald-500/40 bg-emerald-500/10" : "min-h-10 w-full"}
                        aria-label={contacted ? `Desfazer marcação de contato: ${l.name}` : `Marcar como contatado: ${l.name}`}
                        onClick={() => changeContact(l.id, !contacted)}
                      >
                        <Check aria-hidden="true" className={contacted ? "text-emerald-400" : "text-muted-foreground"} />
                        {contacted ? <>Contatado <span className="text-muted-foreground">· Desfazer</span></> : "Marcar como contatado"}
                      </Button>
                      {contactError === l.id && <p role="alert" className="mt-2 text-xs text-destructive">Não foi possível salvar a marcação neste navegador.</p>}
                    </div>
                  </article>
                );
              })}
            </div>
            <p className="mt-6 text-xs text-muted-foreground">
              A marcação “Contatado” fica salva só neste navegador e não envia mensagem.
              {" "}O robô testa a página inicial toda semana. A nota é uma triagem automática: abra o site no celular pra confirmar antes de abordar. Sites que bloqueiam o teste não entram na lista.
              {" "}{feed.citiesCovered.toLocaleString("pt-BR")} cidades na varredura · dados abertos da <a href="https://docs.overturemaps.org/attribution/" target="_blank" rel="noreferrer" className="underline">Overture Maps</a>.
            </p>
          </>
        )}
      </section>
    </main>
  );
}
