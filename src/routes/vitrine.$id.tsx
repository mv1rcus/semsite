import { MareSushi } from "@/components/models/MareSushi";
import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Check, Download, Loader2, Lock, Plus } from "lucide-react";
import { useVerified } from "@/lib/use-verified";
import { SiteModelView } from "@/components/SiteModelView";
import { AlvaFold } from "@/components/models/AlvaFold";
import { VelocityFold } from "@/components/models/VelocityFold";
import { WineFold } from "@/components/models/WineFold";
import { BurgerFold } from "@/components/models/BurgerFold";
import { getPremium } from "@/lib/premium-models";
import { getModelCode } from "@/lib/vitrine.functions";
import { getModel, type ModelClient } from "@/lib/site-models";

type Search = { n?: string; w?: string; c?: string; e?: string };

/** Os 5 modelos da home: abertos para qualquer pessoa. Os demais exigem o selo Verificado. */
const OPEN_VITRINE = new Set(["mare-sushi", "velocity-club", "brasa-e-pao", "alva-estetica", "casa-vinha"]);

export const Route = createFileRoute("/vitrine/$id")({
  headers: () => ({ "cache-control": "public, max-age=300, stale-while-revalidate=600" }),
  validateSearch: (s: Record<string, unknown>): Search => ({
    ...(typeof s["n"] === "string" ? { n: s["n"].slice(0, 80) } : {}),
    ...(typeof s["w"] === "string" ? { w: s["w"].replace(/\D/g, "").slice(0, 15) } : {}),
    ...(typeof s["c"] === "string" ? { c: s["c"].slice(0, 60) } : {}),
    ...(s["e"] === "1" || s["e"] === 1 ? { e: "1" } : {}),
  }),
  loader: ({ params }) => { if (params.id === "silva-lima") throw redirect({ to: "/vitrine/$id", params: { id: "toledo-azevedo" } }); const m = getPremium(params.id) ?? getModel(params.id); if (!m) throw notFound(); return m.id; },
  head: ({ params }) => { const m = getPremium(params.id) ?? getModel(params.id); return { meta: [{ title: `${m ? m.ramoLabel : "Modelo"} | Vitrine SemSite` }, { name: "robots", content: "noindex" }] }; },
  notFoundComponent: () => <main className="p-8 text-center"><h1 className="text-2xl font-bold">Modelo não encontrado</h1><Link to="/vitrine" className="mt-4 inline-block underline">Voltar para a vitrine</Link></main>,
  component: Viewer,
});

function Viewer() {
  const { id } = Route.useParams();
  const sp = Route.useSearch();
  const premium = getPremium(id);
  const model = getModel(id);
  const [client] = useState<ModelClient>({ name: sp.n ?? "", whatsapp: sp.w ?? "", city: sp.c ?? "" });
  const [done, setDone] = useState("");
  const [paidHtml, setPaidHtml] = useState<string | null>(null);
  const [paidError, setPaidError] = useState(false);
  const embed = sp.e === "1";
  const isOpen = OPEN_VITRINE.has(id);
  const primary = "inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-foreground px-4 text-sm font-bold text-background hover:opacity-90";
  const btn = "inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-border px-3 text-sm font-bold hover:bg-muted";
  const { verified, loading: verifiedLoading } = useVerified();

  // Modelos exclusivos do Verificado não entram no bundle público: o servidor valida o selo e entrega o HTML só para contas verificadas.
  useEffect(() => {
    if (isOpen || !premium || verifiedLoading || !verified) return;
    let alive = true;
    setPaidHtml(null);
    setPaidError(false);
    getModelCode({ data: { id, name: client.name, whatsapp: client.whatsapp, city: client.city } })
      .then((r) => { if (alive) setPaidHtml(r.html); })
      .catch(() => { if (alive) setPaidError(true); });
    return () => { alive = false; };
  }, [id, isOpen, premium, verified, verifiedLoading, client.name, client.whatsapp, client.city]);

  if (!isOpen && !verifiedLoading && !verified) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center text-foreground">
        <Lock className="size-8" />
        <h1 className="font-display text-3xl">Modelo para quem tem o selo Verificado</h1>
        <p className="max-w-sm text-sm text-muted-foreground">Estes modelos abrem só para contas verificadas. Os 5 da página inicial seguem abertos para todo mundo.</p>
        <Link to="/verificado" className="login-cta rounded-full px-5 py-2 text-sm font-bold">Obter o selo Verificado</Link>
        <Link to="/" className="text-sm underline">Voltar para a página inicial</Link>
      </main>
    );
  }
  if (!isOpen && verifiedLoading) return <div className="min-h-screen bg-background" aria-busy="true" />;
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="sticky top-0 z-50 border-b border-border bg-background/95 px-3 py-2 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-2">
          <Link to="/vitrine" className="mr-auto whitespace-nowrap text-sm font-bold hover:underline">← Vitrine</Link>
          {!embed && premium && !verified && <Link to="/verificado" className={primary} title="Só para quem tem o selo Verificado"><Lock className="size-4" />Baixar código<span className="hidden sm:inline"> · Verificado</span></Link>}
          {!embed && premium && verified && <button type="button" disabled={done === "w"} onClick={async () => {
            setDone("w");
            try {
              const r = await getModelCode({ data: { id, name: client.name, whatsapp: client.whatsapp, city: client.city } });
              const url = URL.createObjectURL(new Blob([r.html], { type: "text/html;charset=utf-8" }));
              const a = document.createElement("a"); a.href = url; a.download = r.filename; document.body.appendChild(a); a.click(); a.remove();
              setTimeout(() => URL.revokeObjectURL(url), 10000);
              setDone("dl");
            } catch { setDone("err"); }
            setTimeout(() => setDone(""), 3500);
          }} className={primary}>{done === "dl" ? <Check className="size-4" /> : <Download className="size-4" />}{done === "w" ? "Gerando…" : done === "dl" ? "Arquivo baixado" : done === "err" ? "Só para Verificado" : "Baixar código"}</button>}
          <button type="button" disabled title="Em breve" className={`${btn} px-2.5 opacity-50 sm:px-3`}><Plus className="size-4" />Em breve</button>
        </div>
      </div>
      {premium?.id === "mare-sushi" ? <MareSushi client={client} />
        : premium?.id === "velocity-club" ? <VelocityFold client={client} />
        : premium?.id === "brasa-e-pao" ? <BurgerFold client={client} />
        : premium?.id === "alva-estetica" ? <AlvaFold client={client} />
        : premium?.id === "casa-vinha" ? <WineFold client={client} />
        : premium && !isOpen ? (
          paidHtml ? <iframe title={`Prévia ${premium.name}`} srcDoc={paidHtml} className="h-[calc(100vh-57px)] w-full border-0 bg-card" />
          : paidError ? (
            <main className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
              <Lock className="size-8 text-muted-foreground" />
              <h1 className="font-display text-3xl">Prévia indisponível</h1>
              <p className="max-w-sm text-sm text-muted-foreground">Este modelo abre apenas para contas com o selo Verificado ativo.</p>
              <Link to="/verificado" className="login-cta rounded-full px-5 py-2 text-sm font-bold">Obter o selo Verificado</Link>
              <Link to="/vitrine" className="text-sm underline">Voltar para a vitrine</Link>
            </main>
          )
          : <div className="flex min-h-[60vh] items-center justify-center"><Loader2 className="size-6 animate-spin text-muted-foreground" /></div>
        )
        : model ? <SiteModelView model={model} client={client} />
        : null}
    </div>
  );
}
