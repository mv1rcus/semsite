import type { SiteCheckStatus } from "./business-xray";

const key = (id: string) => `semsite:sitecheck:${id}`;

/** Resultado da conferência de site, guardado só neste navegador. */
export function loadSiteStatus(id: string): SiteCheckStatus {
  try {
    const v = localStorage.getItem(key(id));
    return v === "none" || v === "has" ? v : "unknown";
  } catch { return "unknown"; }
}

export function saveSiteStatus(id: string, status: SiteCheckStatus) {
  try { localStorage.setItem(key(id), status); } catch { /* sem armazenamento */ }
}
