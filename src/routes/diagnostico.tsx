import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";

import { getDiscoveryFeed } from "@/lib/discovery.functions";

export const Route = createFileRoute("/diagnostico")({ component: Diagnostico });

type Result = { name: string; ok: boolean; detail: string; ms: number };

function describeError(e: unknown): string {
  if (e instanceof Error) {
    const cause = e.cause ? ` | causa: ${e.cause instanceof Error ? `${e.cause.name}: ${e.cause.message}` : String(e.cause)}` : "";
    return `${e.name}: ${e.message}${cause}`;
  }
  return String(e);
}

function iosVersion(ua: string): string | null {
  const m = /OS (\d+[_\d]*) like Mac OS X/.exec(ua);
  return m ? m[1]!.replace(/_/g, ".") : null;
}

function Diagnostico() {
  const fetchFeed = useServerFn(getDiscoveryFeed);
  const [results, setResults] = useState<Result[]>([]);
  const [city, setCity] = useState("");
  const [running, setRunning] = useState(true);
  const [copied, setCopied] = useState(false);
  const [device, setDevice] = useState<{ ua: string; online: boolean; net: string } | null>(null);
  const started = useRef(false);

  const ua = device?.ua ?? "lendo no aparelho…";
  const net = device?.net ?? "?";
  const online = device == null ? "?" : String(device.online);

  async function run() {
    setRunning(true);
    setCopied(false);
    setCity("");
    const out: Result[] = [];
    const test = async (name: string, fn: () => Promise<Response | void>) => {
      const start = Date.now();
      try {
        const r = await fn();
        if (r instanceof Response) {
          out.push({ name, ok: r.ok, detail: `HTTP ${r.status}`, ms: Date.now() - start });
        } else {
          out.push({ name, ok: true, detail: "ok", ms: Date.now() - start });
        }
      } catch (e) {
        out.push({ name, ok: false, detail: describeError(e), ms: Date.now() - start });
      }
      setResults([...out]);
    };

    await test("GET mesmo domínio (arquivo estático)", () => fetch("/favicon.png", { cache: "no-store" }));
    await test("GET API simples", () => fetch("/api/public/diag-ping", { cache: "no-store" }));
    await test("POST API simples", () => fetch("/api/public/diag-ping", { method: "POST", cache: "no-store" }));
    await test("Feed da varredura (a chamada do Serviço urgente)", async () => {
      const r = await fetchFeed({ data: { exclude: [], mode: "all" } });
      if (!r.ready) throw new Error(`servidor respondeu, mas sem lista: ${r.status}`);
      setCity(`${r.city.name}, ${r.city.uf} (${r.leads.length} sites)`);
    });
    setResults([...out]);
    setRunning(false);
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const conn = (navigator as { connection?: { effectiveType?: string } }).connection;
    setDevice({ ua: navigator.userAgent, online: navigator.onLine, net: conn?.effectiveType ?? "?" });
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const summary = [
    `Diagnóstico SemSite ${new Date().toISOString()}`,
    `UA: ${ua}`,
    `iOS: ${iosVersion(ua) ?? "?"} | online: ${online} | rede: ${net}`,
    ...results.map((r) => `${r.ok ? "OK " : "FALHOU"} | ${r.name} | ${r.ms}ms | ${r.detail}`),
    city ? `Feed trouxe: ${city}` : "",
  ].filter(Boolean).join("\n");

  async function copy() {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = summary;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      setCopied(true);
    }
  }

  return (
    <main style={{ maxWidth: 640, margin: "0 auto", padding: 24, fontFamily: "system-ui, sans-serif", color: "#111", background: "#fff", minHeight: "100vh" }}>
      <h1 style={{ fontSize: 22 }}>Diagnóstico SemSite</h1>
      <p style={{ fontSize: 14 }}>
        Esta página testa se o seu aparelho consegue buscar os dados do site. Ela roda sozinha; quando terminar, toque em
        <strong> Copiar resultado</strong> e mande pra gente.
      </p>
      <div style={{ fontSize: 13, background: "#f4f4f5", borderRadius: 8, padding: 12, marginBottom: 16, wordBreak: "break-all" }}>
        <div>iOS detectado: <strong>{iosVersion(ua) ?? "não identificado"}</strong></div>
        <div>Rede: {net} | online: {online}</div>
        <div style={{ marginTop: 6, color: "#555" }}>{ua}</div>
      </div>
      <ol style={{ paddingLeft: 20 }}>
        {results.map((r) => (
          <li key={r.name} style={{ marginBottom: 10, fontSize: 14 }}>
            <span style={{ fontWeight: 700, color: r.ok ? "#15803d" : "#b91c1c" }}>{r.ok ? "OK" : "FALHOU"}</span>{" "}
            {r.name} <span style={{ color: "#666" }}>({r.ms}ms)</span>
            <div style={{ fontSize: 12, color: r.ok ? "#555" : "#b91c1c", wordBreak: "break-all" }}>{r.detail}</div>
          </li>
        ))}
      </ol>
      {city && <p style={{ fontSize: 14 }}>O feed trouxe: <strong>{city}</strong></p>}
      {running && <p style={{ fontSize: 14 }}>Testando…</p>}
      <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
        <button onClick={() => void copy()} disabled={running} style={{ padding: "10px 16px", fontSize: 15, fontWeight: 700, borderRadius: 8, border: "none", background: "#e11d48", color: "#fff" }}>
          {copied ? "Copiado!" : "Copiar resultado"}
        </button>
        <button onClick={() => void run()} disabled={running} style={{ padding: "10px 16px", fontSize: 15, borderRadius: 8, border: "1px solid #ccc", background: "#fff" }}>
          Testar de novo
        </button>
      </div>
    </main>
  );
}
