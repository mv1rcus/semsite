import { VerifiedGate } from "@/components/VerifiedGate";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Check, RotateCcw, Save, Copy, MessageCircle, Building2, UserRound, Plus, Sparkles } from "lucide-react";
import { ProspectTabs } from "@/components/ProspectTabs";
import { OceanScene } from "@/components/OceanScene";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DEFAULT_SETTINGS, fillTemplate, loadMessageSettings, saveMessageSettings, type MessageSettings } from "@/lib/message";
import { getCustomMessageSettings, renderCustomMessage, saveCustomMessageSettings } from "@/lib/message.functions";

export const Route = createFileRoute("/_authenticated/mensagem")({
  head: () => ({ meta: [{ title: "Mensagem de boas-vindas — SemSite" }, { name: "description", content: "Personalize a primeira mensagem de WhatsApp enviada aos negócios sem site." }, { property: "og:title", content: "Mensagem de boas-vindas — SemSite" }, { property: "og:description", content: "Escolha uma sugestão ou escreva sua própria mensagem de WhatsApp." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: () => <VerifiedGate feature="Mensagem personalizada"><Mensagem /></VerifiedGate>,
});

function Mensagem() {
  const [settings, setSettings] = useState<MessageSettings>(DEFAULT_SETTINGS);
  const [savedSettings, setSavedSettings] = useState<MessageSettings>(DEFAULT_SETTINGS);
  const [suggestions, setSuggestions] = useState<{ label: string; template: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const [copying, setCopying] = useState(false);
  const [denied, setDenied] = useState(false);
  const editor = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await getCustomMessageSettings();
        if (!alive) return;
        const initial = res.settings.template === DEFAULT_SETTINGS.template && !res.settings.senderName
          ? loadMessageSettings()
          : res.settings;
        setSettings(initial);
        setSavedSettings(initial);
        setSuggestions(res.suggestions);
      } catch {
        if (alive) setDenied(true);
      }
    })();
    return () => { alive = false; };
  }, []);
  const [status, setStatus] = useState("");
  const [business, setBusiness] = useState("Pizzaria Bella Vista");
  const preview = fillTemplate(settings.template, business.trim() || "Nome do negócio", settings.senderName);
  const dirty = settings.senderName !== savedSettings.senderName || settings.template !== savedSettings.template;
  function update(patch: Partial<MessageSettings>) { setSettings(previous => ({ ...previous, ...patch })); setStatus(""); }
  function insert(token: string) {
    const field = editor.current;
    const start = field?.selectionStart ?? settings.template.length;
    const end = field?.selectionEnd ?? start;
    update({ template: settings.template.slice(0, start) + token + settings.template.slice(end) });
    requestAnimationFrame(() => { field?.focus(); field?.setSelectionRange(start + token.length, start + token.length); });
  }
  async function save() {
    if (!settings.template.trim()) { setStatus("Escreva uma mensagem antes de salvar."); return; }
    setSaving(true);
    try {
      const saved = await saveCustomMessageSettings({ data: settings });
      saveMessageSettings(saved);
      setSettings(saved);
      setSavedSettings(saved);
      setStatus("Mensagem salva! Ela já vale para os próximos contatos.");
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Não foi possível salvar agora.");
    } finally { setSaving(false); }
  }
  async function copy() {
    setCopying(true);
    try {
      const { text } = await renderCustomMessage({ data: { template: settings.template, businessName: business, senderName: settings.senderName } });
      await navigator.clipboard.writeText(text);
      setStatus("Prévia copiada!");
    } catch (e) {
      setStatus(e instanceof Error && /verificadas/i.test(e.message) ? e.message : "Não foi possível copiar. Selecione o texto da prévia e copie.");
    } finally { setCopying(false); }
  }
  if (denied) return <main className="mx-auto max-w-md px-4 py-16 text-center"><p className="text-sm text-muted-foreground">Mensagem personalizada é exclusiva para contas verificadas.</p></main>;
  return <main className="relative min-h-screen px-4 py-8 sm:px-8">
    <OceanScene />
    <ProspectTabs active="message" />
    <section className="mx-auto mt-8 max-w-6xl">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="page-kicker mb-3">/ WHATSAPP</p><h1 className="font-display text-4xl tracking-wide sm:text-5xl">Sua primeira <span className="text-gradient-primary">conversa.</span></h1><p className="mt-2 text-sm text-muted-foreground">Mensagem de boas-vindas · WhatsApp</p></div><span className={`text-sm ${dirty ? "text-chart-demos" : "text-muted-foreground"}`}>{dirty ? "Alterações não salvas" : "Mensagem atual"}</span></div>
      <div className="mt-8 grid items-start gap-8 lg:grid-cols-2">
        <div className="min-w-0 space-y-5">
          <label className="block space-y-2"><span className="flex items-center gap-2 text-sm font-semibold"><UserRound className="size-4 text-primary" />Seu nome</span><Input aria-label="Seu nome" value={settings.senderName} placeholder="Ex: Ana, João…" onChange={e => update({ senderName: e.target.value })} /></label>
          <label className="block space-y-2"><span className="text-sm font-semibold">Sua mensagem</span><Textarea ref={editor} aria-label="Sua mensagem" rows={10} className="min-h-64 leading-relaxed" value={settings.template} onChange={e => update({ template: e.target.value })} /></label>
          <div className="flex flex-wrap items-center gap-2"><Button size="sm" variant="outline" onClick={() => insert("{seu_nome}")}><Plus /><UserRound />Seu nome</Button><Button size="sm" variant="outline" onClick={() => insert("{empresa}")}><Plus /><Building2 />Nome do negócio</Button><span className="ml-auto text-xs text-muted-foreground">{settings.template.length} caracteres</span></div>
          <div className="flex flex-wrap gap-2 border-t pt-5"><Button onClick={save} disabled={saving || !dirty || !settings.template.trim()}><Save />{saving ? "Salvando…" : "Salvar mensagem"}</Button><Button variant="ghost" disabled={!dirty} onClick={() => { setSettings({ ...savedSettings }); setStatus(""); }}><RotateCcw />Descartar alterações</Button><Button variant="ghost" onClick={() => update({ template: DEFAULT_SETTINGS.template })}>Voltar ao padrão</Button></div>
          {status && <p role="status" className="text-sm text-primary">{status}</p>}
        </div>
        <div className="min-w-0 border-t pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
          <h2 className="flex items-center gap-2 text-xl font-semibold"><MessageCircle className="size-5 text-primary" />Prévia da conversa</h2>
          <label className="mt-4 block space-y-2"><span className="text-sm text-muted-foreground">Negócio da prévia</span><Input aria-label="Negócio da prévia" value={business} onChange={e => setBusiness(e.target.value)} /></label>
          <div className="mt-5 overflow-hidden rounded-lg border"><div className="flex items-center gap-3 border-b bg-secondary px-4 py-3"><Building2 className="size-5 shrink-0 text-primary" /><p className="min-w-0 break-words text-sm font-semibold">{business.trim() || "Nome do negócio"}</p></div><div className="bg-muted/30 p-4 sm:p-6"><p className="whitespace-pre-wrap break-words rounded-lg border bg-secondary p-4 text-sm leading-relaxed" aria-label="Texto da prévia">{preview || "Sua mensagem aparecerá aqui."}</p></div></div>
          <Button variant="outline" className="mt-4" disabled={copying || !settings.template.trim()} onClick={copy}><Copy />{copying ? "Copiando…" : "Copiar prévia"}</Button>
        </div>
      </div>
      <section className="mt-10 border-t pt-6"><h2 className="flex items-center gap-2 text-xl font-semibold"><Sparkles className="size-5 text-primary" />Ideias para começar</h2><div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{suggestions.map(s => { const active = s.template === settings.template; return <Button key={s.label} variant={active ? "secondary" : "outline"} aria-pressed={active} className="h-auto min-h-32 flex-col items-start justify-start gap-3 whitespace-normal rounded-lg p-4 text-left" onClick={() => update({ template: s.template })}><span className="flex w-full items-center justify-between gap-2 font-semibold">{s.label}{active ? <Check className="size-4 text-primary" /> : <Plus className="size-4 text-muted-foreground" />}</span><span className="line-clamp-3 text-xs font-normal leading-relaxed text-muted-foreground">{fillTemplate(s.template, business.trim() || "Nome do negócio", settings.senderName)}</span></Button>; })}</div></section>
    </section>
  </main>;
}
