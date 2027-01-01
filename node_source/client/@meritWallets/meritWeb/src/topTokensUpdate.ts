// File: src/topTokensUpdate.ts
//
// 2026-12-12 (docs/design/dataCentralizationDesign.txt appendix A): the Config tab's "Update Top Tokens" call. It asks a data server (Local, Test or Prod) to refresh its top-token lists for Ethereum and Base: POST starts the run, GET reports it. Never throws; the answer is a short message the panel shows.
export type UpdateFetch = (url: string, init?: { method?: string }) => Promise<{ status: number; json: () => Promise<any> }>;

export interface UpdateResult { ok: boolean; message: string; status?: number }

const ago = (iso?: string): string => {
  const ms = iso ? Date.now() - Date.parse(iso) : NaN;
  if (!Number.isFinite(ms)) return 'never';
  const m = Math.round(ms / 60000);
  return m < 1 ? 'just now' : m < 120 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
};

/** one line per chain, e.g. "Ethereum updated 3 h ago, Base updated just now" */
export function describeStatus(body: any): string {
  const name: Record<string, string> = { 1: 'Ethereum', 8453: 'Base' };
  const chains = body?.chains ?? {};
  const parts = Object.keys(name).map((id) => `${name[id]} ${chains[id] ? `updated ${ago(chains[id].updated)}` : 'not updated yet'}`);
  return `${body?.running ? 'Running now. ' : ''}${parts.join(', ')}`;
}

export async function readTopTokensStatus(baseUrl: string, doFetch: UpdateFetch = fetch as unknown as UpdateFetch): Promise<UpdateResult> {
  try {
    const res = await doFetch(`${baseUrl}/api/spCoin/tokens/update`);
    if (res.status !== 200) return { ok: false, message: `Status unavailable (HTTP ${res.status})` };
    return { ok: true, message: describeStatus(await res.json()) };
  } catch {
    return { ok: false, message: `No answer from ${baseUrl}` };
  }
}

export async function startTopTokensUpdate(baseUrl: string, doFetch: UpdateFetch = fetch as unknown as UpdateFetch): Promise<UpdateResult> {
  try {
    const res = await doFetch(`${baseUrl}/api/spCoin/tokens/update`, { method: 'POST' });
    const body = await res.json().catch(() => ({}));
    if (res.status === 202) return { ok: true, status: 202, message: 'Update started. It takes a few minutes; check again later.' };
    if (res.status === 409) return { ok: true, status: 409, message: 'An update is already running.' };
    if (res.status === 429) return { ok: false, status: 429, message: `Updated recently. Try again in ${Math.ceil((body.retryInSeconds ?? 60) / 60)} min.` };
    if (res.status === 503) return { ok: false, message: 'Updates are turned off on that server.' };
    return { ok: false, message: `Update refused (HTTP ${res.status})` };
  } catch {
    return { ok: false, message: `No answer from ${baseUrl}` };
  }
}

export interface ProgressAnswer { ok: boolean; running: boolean; lines: string[]; next: number }

/** the run's new progress lines from line `since` on (GET ?since=n); never throws */
export async function readTopTokensProgress(baseUrl: string, since: number, doFetch: UpdateFetch = fetch as unknown as UpdateFetch): Promise<ProgressAnswer> {
  try {
    const res = await doFetch(`${baseUrl}/api/spCoin/tokens/update?since=${since}`);
    if (res.status !== 200) return { ok: false, running: false, lines: [], next: since };
    const body = await res.json();
    return { ok: true, running: !!body.running, lines: Array.isArray(body.lines) ? body.lines.map(String) : [], next: Number.isInteger(body.next) ? body.next : since };
  } catch {
    return { ok: false, running: false, lines: [], next: since };
  }
}

/** the text MESSAGE_PANEL shows: a headline, then the newest `keep` lines with the NEWEST FIRST (the panel is small and starts at the top), then how many older ones were left out */
export function progressMessage(title: string, all: readonly string[], running: boolean, keep = 14): string {
  if (all.length === 0) return `${title}\n\nStarting...`;
  const shown = all.slice(-keep).reverse();
  const hidden = all.length - shown.length;
  return `${title}${running ? ' (running)' : ' (finished)'}\n\n${shown.join('\n')}${hidden > 0 ? `\n... ${hidden} earlier lines` : ''}`;
}
