import { MareSushi } from "@/components/models/MareSushi";
import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Check, Download, Loader2, Plus } from "lucide-react";
import { SiteModelView } from "@/components/SiteModelView";
import { AlvaFold } from "@/components/models/AlvaFold";
import { VelocityFold } from "@/components/models/VelocityFold";
import { WineFold } from "@/components/models/WineFold";
import { BurgerFold } from "@/components/models/BurgerFold";
import { getPremium } from "@/lib/premium-models";
import { getModelCode } from "@/lib/vitrine.functions";
import { getModel, type ModelClient } from "@/lib/site-models";

type Search = { n?: string; w?: string; c?: string; e?: string };

/** A galeria e os 5 folds da home são públicos; ver o código dos demais modelos e baixar exigem conta. */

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
  const [modelHtml, setModelHtml] = useState<string | null>(null);
  const [modelError, setModelError] = useState(false);
  const embed = sp.e === "1";
  const primary = "inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-foreground px-4 text-sm font-bold text-background hover:opacity-90";
  const btn = "inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-border px-3 text-sm font-bold hover:bg-muted";

  // O HTML do modelo é montado no servidor e entregue para qualquer pessoa.
  useEffect(() => {
    if (!premium) return;
    let alive = true;
    setModelHtml(null);
    setModelError(false);
    getModelCode({ data: { id, name: client.name, whatsapp: client.whatsapp, city: client.city } })
      .then((r) => { if (alive) setModelHtml(r.html); })
      .catch(() => { if (alive) setModelError(true); });
    return () => { alive = false; };
  }, [id, premium, client.name, client.whatsapp, client.city]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="sticky top-0 z-50 border-b border-border bg-background/95 px-3 py-2 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-2">
          <Link to="/vitrine" className="mr-auto whitespace-nowrap text-sm font-bold hover:underline">← Vitrine</Link>
          {!embed && premium && <button type="button" disabled={done === "w"} onClick={async () => {
            setDone("w");
            try {
              const r = await getModelCode({ data: { id, name: client.name, whatsapp: client.whatsapp, city: client.city } });
              const url = URL.createObjectURL(new Blob([r.html], { type: "text/html;charset=utf-8" }));
              const a = document.createElement("a"); a.href = url; a.download = r.filename; document.body.appendChild(a); a.click(); a.remove();
              setTimeout(() => URL.revokeObjectURL(url), 10000);
              setDone("dl");
            } catch { setDone("err"); }
            setTimeout(() => setDone(""), 3500);
          }} className={primary}>{done === "dl" ? <Check className="size-4" /> : <Download className="size-4" />}{done === "w" ? "Gerando…" : done === "dl" ? "Arquivo baixado" : done === "err" ? "Tente de novo" : "Baixar código"}</button>}
          <button type="button" disabled title="Em breve" className={`${btn} px-2.5 opacity-50 sm:px-3`}><Plus className="size-4" />Em breve</button>
        </div>
      </div>
      {premium?.id === "mare-sushi" ? <MareSushi client={client} />
        : premium?.id === "velocity-club" ? <VelocityFold client={client} />
        : premium?.id === "brasa-e-pao" ? <BurgerFold client={client} />
        : premium?.id === "alva-estetica" ? <AlvaFold client={client} />
        : premium?.id === "casa-vinha" ? <WineFold client={client} />
        : premium ? (
          modelHtml ? <iframe title={`Prévia ${premium.name}`} srcDoc={modelHtml} className="h-[calc(100vh-57px)] w-full border-0 bg-card" />
          : modelError ? (
            <main className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
              <h1 className="font-display text-3xl">Prévia indisponível</h1>
              <p className="max-w-sm text-sm text-muted-foreground">Não foi possível carregar a prévia deste modelo agora. Tente de novo em instantes.</p>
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
