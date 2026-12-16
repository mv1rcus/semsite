import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, ExternalLink, Loader2, Mail, Send, TriangleAlert } from "lucide-react";
import { inspectContactForm, submitContactForm } from "@/lib/site-visit.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

type Stage =
  | { step: "idle" }
  | { step: "checking" }
  | { step: "ready"; fields: string[] }
  | { step: "manual"; reason: string }
  | { step: "sending" }
  | { step: "sent" }
  | { step: "failed"; reason: string };

const FIELD_LABEL: Record<string, string> = { text: "texto", email: "e-mail", tel: "telefone", textarea: "mensagem", other: "outro" };

/**
 * Envia a mensagem com o link da versão nova pelo formulário de contato do site
 * atual do negócio. Um envio por clique, sempre confirmado pelo vendedor; se o
 * formulário não puder ser usado (captcha, proteção, formulário em script), a
 * mensagem fica pronta para copiar e colar.
 */
export function ContactFormSender({ website, defaultMessage }: { website: string; defaultMessage: string }) {
  const inspect = useServerFn(inspectContactForm);
  const submit = useServerFn(submitContactForm);
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState<Stage>({ step: "idle" });
  const [message, setMessage] = useState(defaultMessage);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [copied, setCopied] = useState(false);
  const busy = stage.step === "checking" || stage.step === "sending";

  async function findForm() {
    if (busy) return;
    setStage({ step: "checking" });
    try {
      const r = await inspect({ data: { url: website } });
      if (!r.form) { setStage({ step: "manual", reason: "Não encontrei um formulário de contato utilizável neste site." }); return; }
      if (r.form.hasCaptcha) { setStage({ step: "manual", reason: "O formulário tem proteção anti-robô (captcha). Por segurança, esse envio é só manual." }); return; }
      const kinds = [...new Set(r.form.fields.map((f) => FIELD_LABEL[f.kind] ?? f.kind))];
      setStage({ step: "ready", fields: kinds });
    } catch (e) {
      setStage({ step: "manual", reason: e instanceof Error ? e.message : "Não foi possível ler o site agora." });
    }
  }

  async function send() {
    if (busy || stage.step !== "ready") return;
    setStage({ step: "sending" });
    try {
      await submit({ data: { url: website, message, ...(email.trim() ? { email: email.trim() } : {}), ...(phone.trim() ? { phone: phone.trim() } : {}) } });
      setStage({ step: "sent" });
    } catch (e) {
      setStage({ step: "failed", reason: e instanceof Error ? e.message : "Não foi possível enviar agora." });
    }
  }

  async function copy() {
    try { await navigator.clipboard.writeText(message); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* seleção manual */ }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (next) setStage({ step: "idle" }); }}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" title="Detecta o formulário de contato do site atual e envia a mensagem com o link"><Mail />Enviar pelo formulário do site</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Enviar pelo formulário do site</DialogTitle>
          <DialogDescription>
            A mensagem vai pelo formulário de contato de {website.replace(/^https?:\/\//, "")}, uma única vez, com a sua confirmação. Nada é enviado automaticamente.
          </DialogDescription>
        </DialogHeader>

        <label className="block text-sm">
          <span className="mb-2 block">Mensagem</span>
          <Textarea aria-label="Mensagem" rows={6} value={message} maxLength={2000} disabled={busy || stage.step === "sent"} onChange={(e) => setMessage(e.target.value)} />
        </label>

        {stage.step === "ready" && (
          <div className="space-y-3 rounded-lg border border-primary/40 bg-primary/10 p-4 text-sm" role="status">
            <p><span className="font-semibold">Formulário encontrado</span> (campos: {stage.fields.join(", ")}). Confira a mensagem e confirme o envio.</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Input aria-label="Seu e-mail" placeholder="Seu e-mail (se o form pedir)" value={email} maxLength={200} onChange={(e) => setEmail(e.target.value)} />
              <Input aria-label="Seu telefone" placeholder="Seu telefone (opcional)" value={phone} maxLength={40} onChange={(e) => setPhone(e.target.value)} />
            </div>
          </div>
        )}

        {(stage.step === "manual" || stage.step === "failed") && (
          <p role="alert" className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-500">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />{stage.reason} Copie a mensagem e cole no site:
          </p>
        )}
        {stage.step === "sent" && (
          <p role="status" className="flex items-start gap-2 rounded-lg border border-whatsapp/40 bg-whatsapp/10 p-3 text-sm text-whatsapp">
            <Check className="mt-0.5 size-4 shrink-0" />Mensagem enviada pelo formulário do site. Se não responderem em alguns dias, tente o WhatsApp.
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {stage.step === "idle" && <Button type="button" onClick={findForm} disabled={message.trim().length < 10}><Send />Procurar formulário no site</Button>}
          {stage.step === "checking" && <Button type="button" disabled><Loader2 className="animate-spin" />Procurando formulário…</Button>}
          {stage.step === "ready" && <Button type="button" onClick={send}><Send />Confirmar envio</Button>}
          {stage.step === "sending" && <Button type="button" disabled><Loader2 className="animate-spin" />Enviando…</Button>}
          {stage.step === "failed" && <Button type="button" variant="outline" onClick={findForm}>Tentar de novo</Button>}
          <Button type="button" variant="outline" onClick={copy}>{copied ? <Check /> : <Copy />}{copied ? "Copiada!" : "Copiar mensagem"}</Button>
          <Button asChild variant="ghost"><a href={website} target="_blank" rel="noreferrer"><ExternalLink />Abrir site</a></Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
