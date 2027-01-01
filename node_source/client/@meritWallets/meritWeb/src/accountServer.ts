// File: src/accountServer.ts
//
// 2026-12-12 (docs/design/dataCentralizationDesign.txt, row S7): where the browser wallet reads and publishes account data (sign-in, account record, picture, registration): the DATA SOURCE. Three, each a name and an address:
//   Test  = https://test.sponsorcoin.org   (test data on the server; docs/design/hostLayoutDesign.txt)
//   Prod  = https://sponsorcoin.org        (production data on the server; the wallet itself is wallet.sponsorcoin.org)
//   Local = http://localhost:3000          (the developer machine)
//   Popup = this page's own address       (the dev popup, localhost:3101; its dev server forwards /api/spCoin and the pictures to Local). Offered only on a localhost page.
// The choice is saved on this device (merit.dataSource.v1). With none saved, every page uses Prod (sponsorcoin.org). The Config offers a choice only on a localhost page (sponsorcoin.org or Localhost); on any other page Local and Popup are ignored. The chosen server must list the wallet's origin for CORS (lib/security/apiCors.ts in the web app).
// This replaced the 2026-12-11 rule that followed the Config Test / Prod flag (merit.walletMode.v1), which only chose between localhost and the live server.
import { inPageHost } from './inPage';

export type DataSourceId = 'test' | 'prod' | 'local' | 'popup';
export interface DataSource { id: DataSourceId; name: string; url: string }

export const DATA_SOURCES: readonly DataSource[] = [
  { id: 'test', name: 'Test', url: 'https://test.sponsorcoin.org' },
  { id: 'prod', name: 'Prod', url: 'https://sponsorcoin.org' },
  { id: 'local', name: 'Local', url: 'http://localhost:3000' },
  { id: 'popup', name: 'Popup', url: 'http://localhost:3101' },
];
const KEY = 'merit.dataSource.v1';
const listeners = new Set<() => void>();

const onLocalhost = (): boolean => typeof window !== 'undefined' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);
// 2026-12-30: ExchangeBuilder frames the wallet from [::1] and saves websites on this machine, so that frame reads this machine's data unless another source was chosen
// 2027-01-01: so does the wallet drawn straight into a localhost page
const builderFrame = (): boolean => (typeof window !== 'undefined' && window.location.hostname === '[::1]' && window.parent !== window) || (inPageHost() !== null && onLocalhost());
// 2026-12-30: the dev popup (localhost:3101) reads this machine's account records too, so a website saved here shows in it, unless another source was chosen
export const devPopup = (): boolean => typeof window !== 'undefined' && window.location.hostname === 'localhost' && window.location.port === '3101';
const unchosen = (): DataSourceId => (builderFrame() ? 'local' : devPopup() ? 'popup' : 'prod');
// 2026-12-16 (owner): Local and Popup are this machine's own servers, so only a page on localhost may use them (a saved choice of either is ignored anywhere else)
const isId = (v: unknown): v is DataSourceId => v === 'test' || v === 'prod' || ((v === 'local' || v === 'popup') && onLocalhost());

/** The sources this page may choose from, in the order the Config lists them: Local and Popup only on a localhost page. */
export function availableDataSources(): readonly DataSource[] {
  return DATA_SOURCES.filter((s) => (s.id !== 'popup' && s.id !== 'local') || onLocalhost());
}

/** This machine's own server as this page reaches it: the page's own address on the popup, localhost:3000 on the web app's page. */
export function localMachineId(): DataSourceId {
  return typeof window !== 'undefined' && (window.location.port === '3000' || window.location.hostname === '[::1]') ? 'local' : 'popup';
}

/** What the Config's Data Source control offers (2026-12-16, owner): sponsorcoin.org, and on a localhost page also this machine. Any other page is offered nothing: its data always comes from sponsorcoin.org. */
export function dataSourceChoices(): readonly { id: DataSourceId; name: string; url: string }[] {
  if (!onLocalhost()) return [];
  const local = localMachineId();
  return [
    { id: 'prod', name: 'sponsorcoin.org', url: dataSourceUrl('prod') },
    { id: local, name: 'Localhost', url: dataSourceUrl(local) },
  ];
}

/** The data source in force: the saved choice, else sponsorcoin.org (2026-12-16, owner: the default is the server on every page, localhost included). */
export function readDataSourceId(): DataSourceId {
  try {
    const saved = window.localStorage.getItem(KEY);
    if (isId(saved)) return saved;
    return unchosen();
  } catch {
    return unchosen();
  }
}

export function writeDataSourceId(id: DataSourceId): void {
  try { window.localStorage.setItem(KEY, id); } catch { /* storage unavailable: the default stays */ }
  listeners.forEach((l) => l());
}

export function subscribeDataSource(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function dataSourceUrl(id: DataSourceId): string {
  if (id === 'popup' && typeof window !== 'undefined') return window.location.origin; // the page's own address
  return (DATA_SOURCES.find((s) => s.id === id) ?? DATA_SOURCES[1]).url;
}

/** The address of the account service in use (the chosen data source). */
export function accountServiceUrl(): string {
  return dataSourceUrl(readDataSourceId());
}

/** Where the dev popup reads account records: the chosen source; for this machine, the web app itself (the popup's own address answers the accounts path from its bundle). */
export function popupRecordUrl(): string {
  const id = readDataSourceId();
  return id === 'popup' || id === 'local' ? dataSourceUrl('local') : dataSourceUrl(id);
}

/** The site this wallet is open on: the Popup on a localhost page, Prod (sponsorcoin.org) anywhere else. */
export function activeSiteId(): DataSourceId {
  return onLocalhost() ? 'popup' : 'prod';
}

/** The sites the Update Top Tokens section can tick: Popup only on a localhost page; Local is the same server as the Popup, so it is not offered. */
export function updateSites(): readonly DataSource[] {
  const mine = activeSiteId();
  return DATA_SOURCES.filter((s) => s.id !== 'local' && (s.id !== 'popup' || onLocalhost())).sort((a, b) => (a.id === mine ? 0 : 1) - (b.id === mine ? 0 : 1)); // the open site first
}
