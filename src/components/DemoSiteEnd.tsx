import { ArrowUpRight, ChevronDown, MapPin, MessageCircle } from "lucide-react";
import { Button } from "./ui/button";
import type { DemoGuide } from "@/lib/demo-content";

type Props = {
  name: string;
  address: string;
  phone: string;
  contact: string | null;
  maps: string | null;
  guide: DemoGuide;
  onContact: () => void;
};

export function DemoSiteEnd({ name, address, phone, contact, maps, guide, onContact }: Props) {
  return (
    <>
      <section className="border-y border-[var(--border)] bg-muted py-14 sm:py-20">
        <div className="mx-auto grid max-w-6xl gap-8 px-6 md:grid-cols-[1fr_1.24fr] md:items-center md:gap-16">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-primary">
              Guia de atendimento
            </p>
            <h2 className="mt-3 font-display font-normal leading-tight">{guide.title}</h2>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">
              {guide.intro}
            </p>
          </div>
          <ol className="grid gap-3">
            {guide.steps.map((step, i) => (
              <li
                key={step}
                className="flex items-center gap-4 rounded-xl border bg-card p-4 sm:p-5"
              >
                <span
                  aria-hidden="true"
                  className="grid size-9 shrink-0 place-items-center rounded-full border font-medium text-primary"
                >
                  0{i + 1}
                </span>
                <span className="text-sm font-medium leading-relaxed">{step}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>
      {maps && (
        <section className="mx-auto max-w-6xl px-6 pt-14 sm:pt-20">
          <div className="grid gap-5 rounded-2xl border bg-card p-6 sm:grid-cols-[1fr_auto] sm:items-center sm:p-8">
            <div className="flex items-start gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-primary">
                <MapPin className="size-5" />
              </span>
              <div>
                <h2 className="font-display font-normal leading-tight">Avaliações no Google</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Consulte a nota e os relatos no perfil do estabelecimento, se estiver disponível
                  no Google Maps.
                </p>
              </div>
            </div>
            <Button asChild variant="outline" className="justify-self-start">
              <a href={maps} target="_blank" rel="noreferrer">
                Consultar no Google Maps <ArrowUpRight />
              </a>
            </Button>
          </div>
        </section>
      )}
      <section className="mx-auto max-w-6xl px-6 py-14 sm:py-20">
        <div className="grid gap-8 md:grid-cols-[0.8fr_1.2fr] md:gap-16">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-primary">
              Perguntas frequentes
            </p>
            <h2 className="mt-3 font-display font-normal leading-tight">
              Antes de entrar em contato
            </h2>
          </div>
          <div className="divide-y rounded-2xl border bg-card px-5 sm:px-7">
            {guide.faq.map(([question, answer]) => (
              <details key={question} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
                  {question}
                  <ChevronDown
                    aria-hidden="true"
                    className="size-4 shrink-0 text-primary group-open:rotate-180"
                  />
                </summary>
                <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted-foreground">
                  {answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>
      <section
        aria-label="Contato e localização"
        className="border-y border-[var(--border)] bg-muted py-14 sm:py-20"
      >
        <div className="mx-auto grid max-w-6xl gap-8 px-6 md:grid-cols-[1.2fr_0.8fr] md:items-center md:gap-16">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-primary">Contato</p>
            <h2 className="mt-3 break-words font-display font-normal leading-tight">
              Fale com {name}
            </h2>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-muted-foreground">
              {guide.contact}
            </p>
            {contact ? (
              <Button asChild variant="whatsapp" size="lg" className="mt-6">
                <a href={contact} target="_blank" rel="noreferrer">
                  <MessageCircle />
                  Chamar no WhatsApp
                </a>
              </Button>
            ) : (
              <p className="mt-5 text-sm font-medium">
                O WhatsApp não foi informado nesta demonstração.
              </p>
            )}
          </div>
          {(address || contact) && (
            <aside className="rounded-2xl border bg-card p-6 sm:p-8">
              <p className="text-sm font-medium">Dados de contato</p>
              {address && (
                <p className="mt-3 flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
                  {address}
                </p>
              )}
              {contact && (
                <>
                  <p className="mt-3 flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
                    <MessageCircle className="mt-0.5 size-4 shrink-0 text-primary" />
                    {phone}
                  </p>
                  <Button variant="outline" className="mt-5" onClick={onContact}>
                    Ver opções de contato
                  </Button>
                </>
              )}
            </aside>
          )}
        </div>
      </section>
    </>
  );
}
