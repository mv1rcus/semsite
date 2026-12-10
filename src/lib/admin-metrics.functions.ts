import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Dono do site (mesma conta que vê "Contas do site"). Checado no servidor pelo id do usuário autenticado.
const OWNER_ID = "60254e77-1a4c-4be8-8b77-3d29a537785f";

export type DayCount = { day: string; count: number };
export type AdminMetrics = {
  generatedAt: string;
  signups: { total: number; today: number; d7: number; d30: number; perDay: DayCount[] };
  searches: { today: number; d7: number; d30: number; activeUsers7: number; perDay: DayCount[] };
  demos: { today: number; d7: number; d30: number; total: number; opens: number; topCategories: { name: string; count: number }[] };
};

const BR_DAY = (d: Date | string) => new Date(d).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });

function lastDays(n: number): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) out.push(BR_DAY(new Date(Date.now() - i * 86400_000)));
  return out;
}

export const adminMetrics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AdminMetrics | { error: string }> => {
    if (context.userId !== OWNER_ID) throw new Error("Não autorizado");
    try {
      return await compute();
    } catch (e) {
      console.error("metrics: falha:", e);
      return { error: e instanceof Error ? e.message.slice(0, 300) : "erro desconhecido" };
    }
  });

async function compute(): Promise<AdminMetrics> {
  {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin as any;
    const now = Date.now();
    const iso = (ms: number) => new Date(ms).toISOString();
    const days14 = lastDays(14);
    const today = days14[days14.length - 1] as string;
    const d7 = days14.slice(-7)[0] as string;
    const d30 = BR_DAY(new Date(now - 29 * 86400_000));

    // Cadastros
    const users: { id: string; email?: string | null; created_at: string }[] = [];
    for (let page = 1; page <= 10; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) break;
      users.push(...(data?.users ?? []));
      if ((data?.users?.length ?? 0) < 1000) break;
    }
    const signupsByDay = new Map<string, number>();
    for (const u of users) { const k = BR_DAY(u.created_at); signupsByDay.set(k, (signupsByDay.get(k) ?? 0) + 1); }
    const inRange = (from: string) => users.filter((u) => BR_DAY(u.created_at) >= from).length;



    // Buscas
    const su = await admin.from("search_usage").select("user_id, day, count").gte("day", d30).limit(20000);
    const srows = (su.data ?? []) as { user_id: string; day: string; count: number }[];
    const sumFrom = (from: string) => srows.filter((r) => r.day >= from).reduce((s, r) => s + r.count, 0);
    const sByDay = new Map<string, number>();
    for (const r of srows) sByDay.set(r.day, (sByDay.get(r.day) ?? 0) + r.count);

    // Demos
    const dm = await admin.from("site_demonstrations").select("created_at, category, open_count").order("created_at", { ascending: false }).limit(5000);
    const drows = (dm.data ?? []) as { created_at: string; category: string; open_count: number }[];
    const dFrom = (from: string) => drows.filter((r) => BR_DAY(r.created_at) >= from).length;
    const cat = new Map<string, number>();
    for (const r of drows) if (BR_DAY(r.created_at) >= d30) cat.set(r.category, (cat.get(r.category) ?? 0) + 1);

    return {
      generatedAt: new Date().toISOString(),
      signups: { total: users.length, today: inRange(today), d7: inRange(d7), d30: inRange(d30), perDay: days14.map((day) => ({ day, count: signupsByDay.get(day) ?? 0 })) },
      searches: { today: sumFrom(today), d7: sumFrom(d7), d30: sumFrom(d30), activeUsers7: new Set(srows.filter((r) => r.day >= d7).map((r) => r.user_id)).size, perDay: days14.map((day) => ({ day, count: sByDay.get(day) ?? 0 })) },
      demos: { today: dFrom(today), d7: dFrom(d7), d30: dFrom(d30), total: drows.length, opens: drows.reduce((s, r) => s + (r.open_count ?? 0), 0), topCategories: [...cat.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, count]) => ({ name, count })) },
    };
  }
}
