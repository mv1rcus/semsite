import { useState } from "react";
import { Check, X, Minus } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { type Lead } from "@/lib/leads";
import { buildBusinessXray, buildSiteCheck, siteStatusText, type SiteCheckStatus } from "@/lib/business-xray";

const STATUS_OPTIONS: { value: SiteCheckStatus; label: string }[] = [
  { value: "unknown", label: "Ainda não conferi" },
  { value: "none", label: "Conferi: sem site" },
  { value: "has", label: "Achei um site" },
];

function loadStatus(id: string): SiteCheckStatus {
  try {
    const v = localStorage.getItem(`semsite:sitecheck:${id}`);
    return v === "none" || v === "has" ? v : "unknown";
  } catch { return "unknown"; }
}

export function BusinessXrayDialog({ lead, city, close }: { lead: Lead; city: string; close: () => void }) {
  const x = buildBusinessXray(lead, city);
  const check = buildSiteCheck(lead, city);
  const [status, setStatus] = useState<SiteCheckStatus>(() => loadStatus(lead.id));
  const pick = (v: SiteCheckStatus) => {
    setStatus(v);
    try { localStorage.setItem(`semsite:sitecheck:${lead.id}`, v); } catch { /* sem armazenamento */ }
  };
  return (
    <Dialog open onOpenChange={(open) => { if (!open) close(); }}>
      <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Raio-X: {lead.name}</DialogTitle>
          <DialogDescription>Leitura rápida do negócio antes de abordar.</DialogDescription>
        </DialogHeader>
        <section className="space-y-1">
          <h3 className="text-sm font-semibold">Oportunidade</h3>
          <p className="rounded-md bg-muted p-3 text-sm">{x.opportunity}</p>
          <p className="text-xs text-muted-foreground">Lead {x.heatLabel.toLowerCase()}{x.reasons.length ? `: ${x.reasons.join(", ").toLowerCase()}` : ""}.</p>
        </section>
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Conferir antes de abordar</h3>
          <p className="text-xs text-muted-foreground">{check.note}</p>
          <div className="flex flex-wrap gap-2">
            {check.links.map((l) => (
              <a key={l.label} href={l.href} target="_blank" rel="noreferrer" className="rounded-md border px-2.5 py-1 text-xs text-primary underline underline-offset-2">{l.label}</a>
            ))}
          </div>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Resultado da conferência">
            {STATUS_OPTIONS.map((o) => (
              <button key={o.value} type="button" role="radio" aria-checked={status === o.value} onClick={() => pick(o.value)} className={`rounded-md border px-2.5 py-1 text-xs ${status === o.value ? "border-primary bg-primary/10 font-medium" : "text-muted-foreground"}`}>{o.label}</button>
            ))}
          </div>
          <p className="rounded-md bg-muted p-3 text-sm">{siteStatusText(status)}</p>
        </section>
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Presença digital</h3>
          <ul className="space-y-1.5 text-sm">
            {x.presence.map((i) => (
              <li key={i.label} className="flex items-center gap-2">
                {i.ok === true ? <Check className="size-4 shrink-0 text-green-500" /> : i.ok === false ? <X className="size-4 shrink-0 text-primary" /> : <Minus className="size-4 shrink-0 text-muted-foreground" />}
                <span className="font-medium">{i.label}</span>
                {i.href ? <a href={i.href} target={i.href.startsWith("mailto:") ? undefined : "_blank"} rel="noreferrer" className="min-w-0 break-all text-primary underline underline-offset-2">{i.value}</a> : <span className="min-w-0 break-all text-muted-foreground">{i.value}</span>}
              </li>
            ))}
          </ul>
        </section>
        <section className="space-y-1">
          <h3 className="text-sm font-semibold">Reputação</h3>
          <p className="rounded-md border p-3 text-sm text-muted-foreground">{x.reputation.text}</p>
        </section>
        <section className="space-y-1">
          <h3 className="text-sm font-semibold">Melhor caminho</h3>
          <p className="rounded-md border p-3 text-sm text-muted-foreground">{x.channel}</p>
        </section>
      </DialogContent>
    </Dialog>
  );
}

