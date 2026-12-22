/** Client-safe formatting helpers (no analyzer import, so the SDK stays out of the browser bundle). */

export const CONTRACT_ID_RE = /^C[A-Z2-7]{55}$/;

export function shortId(id: string, head = 4, tail = 4): string {
  return id.length > head + tail + 1 ? `${id.slice(0, head)}…${id.slice(-tail)}` : id;
}

export function ledger(n: number): string {
  return n.toLocaleString('en-US');
}

export function utc(iso: string): string {
  const d = new Date(iso);
  return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)} UTC`;
}

export function bytes(n: number): string {
  return n >= 1024 ? `${(n / 1024).toFixed(1)} KB` : `${n} B`;
}

export function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
