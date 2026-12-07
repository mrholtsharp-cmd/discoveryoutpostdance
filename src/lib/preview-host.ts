// True only on Lovable preview hosts, never on the published site or custom domain.
// Selects what to display; it never authorises anything.
const SUFFIX = /\.(lovable\.app|gpt-eng\.com|gptengineer\.run)$/;
export function isPreviewHostname(hostname: string, devMode: boolean = import.meta.env.DEV): boolean {
  const h = hostname.toLowerCase();
  if (h === "localhost" || h === "127.0.0.1") return devMode;
  if (!SUFFIX.test(h)) return false;
  const first = h.split(".")[0];
  if (/^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(first)) return true;
  if (/^project--.+-dev$/.test(first)) return true;
  return /^live--[0-9a-f-]{36}(?:-thr[_-][a-z0-9]+)?$/.test(first) && h.split(".").length === 4;
}
