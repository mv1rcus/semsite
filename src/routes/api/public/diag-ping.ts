import { createFileRoute } from "@tanstack/react-router";

// Endpoint mínimo de diagnóstico: usado pela página /diagnostico para medir se o
// aparelho consegue fazer GET e POST no mesmo domínio, sem banco nem auth.
export const Route = createFileRoute("/api/public/diag-ping")({
  server: {
    handlers: {
      GET: async () => Response.json({ ok: true, method: "GET", ts: Date.now() }),
      POST: async () => Response.json({ ok: true, method: "POST", ts: Date.now() }),
    },
  },
});
