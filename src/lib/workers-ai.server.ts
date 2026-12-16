// Nitro exposes the Cloudflare environment supplied by the worker to the SSR bundle.
// The AI binding avoids a second long-lived API credential in production.
type CloudflareEnv = {
  SEMSITE_AI_FREE_CONFIRMED?: string;
  SEMSITE_AI?: { run(model: string, payload: Record<string, unknown>): Promise<unknown> };
};
const cloudflareEnv = () => (globalThis as typeof globalThis & { __env__?: CloudflareEnv }).__env__;

export function workersAiEnabled(): boolean {
  const env = cloudflareEnv();
  if ((env?.SEMSITE_AI_FREE_CONFIRMED ?? process.env['SEMSITE_AI_FREE_CONFIRMED']) !== 'true') return false;
  return !!env?.SEMSITE_AI || (/^[a-f0-9]{32}$/.test(process.env['SEMSITE_AI_ACCOUNT'] ?? '') && !!process.env['SEMSITE_AI_TOKEN']);
}

export async function runWorkersAi(model: string, payload: Record<string, unknown>, timeoutMs: number): Promise<unknown> {
  if (!workersAiEnabled()) return null;
  const binding = cloudflareEnv()?.SEMSITE_AI;
  if (binding) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([binding.run(model, payload), new Promise<null>(resolve => { timer = setTimeout(() => resolve(null), timeoutMs); })]);
    } finally { if (timer) clearTimeout(timer); }
  }
  // Optional isolated CLI / development path. Never enables paid routing.
  const account = process.env['SEMSITE_AI_ACCOUNT'];
  const token = process.env['SEMSITE_AI_TOKEN'];
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/${model}`, {
    method:'POST', redirect:'error', signal:AbortSignal.timeout(timeoutMs),
    headers:{Authorization:`Bearer ${token}`, 'Content-Type':'application/json'}, body:JSON.stringify(payload),
  });
  return res.ok ? ((await res.json()) as {result?:unknown}).result ?? null : null;
}
