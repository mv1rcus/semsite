import { useState } from "react";
import { AlertTriangle, ArrowDown, CalendarDays, ChevronDown, Copy, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isMobilePhone } from "@/lib/leads";
import { urgentApproach, type DailyLead } from "@/lib/urgent-daily";

function DailyLeadRow({ lead, auditDay }: { lead: DailyLead; auditDay: string }) {
  const [feedback, setFeedback] = useState("");
  const message = urgentApproach(lead);
  return (
    <li className="min-w-0 rounded-md border border-border/75 bg-background/50">
      <details className="group/daily">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
          <span className="min-w-0">
            <span className="block break-words font-semibold">{lead.name}</span>
            <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              <Phone className="size-3" aria-hidden="true" />{lead.phone}
              {isMobilePhone({ phone: lead.phone, intlPhone: null }) && <span>· Celular</span>}
            </span>
            {lead.newOutageStatus && <span className="mt-1 inline-flex flex-wrap items-center gap-1 text-xs font-semibold text-amber-400"><AlertTriangle aria-hidden="true" className="size-3" />Queda nova detectada</span>}
          </span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open/daily:rotate-180" aria-hidden="true" />
        </summary>
        <div className="space-y-2 border-t border-border/75 p-3">
          {lead.newOutageStatus && <p className="text-xs text-amber-400">A página abria na varredura anterior e retornou erro {lead.newOutageStatus} em {auditDay}. Confira se ainda acontece.</p>}
          <p className="text-xs font-semibold text-muted-foreground">Mensagem sugerida</p>
          <p className="select-text break-words text-sm leading-relaxed">{message}</p>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" className="min-h-10" onClick={async () => {
              try { await navigator.clipboard.writeText(message); setFeedback("Mensagem copiada."); }
              catch { setFeedback("Não foi possível copiar. Selecione o texto da mensagem para copiar."); }
            }}><Copy aria-hidden="true" />Copiar mensagem</Button>
            <Button asChild variant="ghost" size="sm" className="min-h-10"><a href={`#urgente-${encodeURIComponent(lead.id)}`}><ArrowDown aria-hidden="true" />Ver card</a></Button>
          </div>
          <p role="status" className="text-xs text-muted-foreground">{feedback}</p>
        </div>
      </details>
    </li>
  );
}

export function UrgentDailyList({ leads, city, day, auditDay, canReportNewOutages }: { leads: DailyLead[]; city: string; day: string; auditDay: string; canReportNewOutages: boolean }) {
  return (
    <section aria-labelledby="urgent-daily-title" className="glass mt-6 rounded-lg border border-primary/30 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id="urgent-daily-title" className="flex items-center gap-2 font-display text-2xl tracking-wide"><CalendarDays aria-hidden="true" className="size-5 text-primary" />Lista do dia</h2>
        <p className="text-xs text-muted-foreground">{day} · {city}</p>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">Até 5 negócios que você ainda não marcou como contatados, com telefone e problemas pra conferir. Varredura de {auditDay}.</p>
      {leads.length > 0 ? (
        <>
          <ol className="mt-4 grid items-start gap-2 sm:grid-cols-2">{leads.map((lead) => <DailyLeadRow key={lead.id} lead={lead} auditDay={auditDay} />)}</ol>
          <p className="mt-3 text-xs text-muted-foreground">Abra um negócio pra ver a mensagem. Confira o site antes de abordar. O SemSite não envia nada por você.</p>
        </>
      ) : <p className="mt-4 text-sm">Nenhuma oportunidade com telefone para abordar nesta seleção.</p>}
      {!canReportNewOutages && <p className="mt-2 text-xs text-muted-foreground">Pra confirmar quedas novas, precisamos de duas varreduras comparáveis.</p>}
    </section>
  );
}
