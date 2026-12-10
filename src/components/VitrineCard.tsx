import { Link } from "@tanstack/react-router";
import { img, type PremiumModel } from "@/lib/premium-models";

export function VitrineCard({ m }: { m: PremiumModel }) {
  return (
    <Link to="/vitrine/$id" params={{ id: m.id }} className="group relative block overflow-hidden rounded-2xl border border-border bg-card">
      <img src={m.cover.startsWith("/") ? m.cover : img(m.cover, 800, 560)} alt="" loading="lazy" className="aspect-[10/7] w-full object-cover transition duration-500 group-hover:scale-105" />
      <span className="absolute left-3 top-3 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-bold text-white">{m.ramoLabel}</span>
      <div className="px-4 py-3"><p className="font-bold">{m.name}</p><p className="text-xs text-muted-foreground">{m.style}</p></div>
    </Link>
  );
}
