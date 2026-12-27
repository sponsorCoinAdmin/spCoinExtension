// File: src/debug/debugStore.ts
//
// 2026-11-14 (owner: "a universal bug display for both the extension and the app ... the exact same bug dump from any Merit Wallet anywhere, for an exact comparison of debugging data"):
// the ONE diagnostics store of the wallet. Every host and every shared component writes to it through the same few calls, and the ladybug panel (DebugBug.tsx) prints it in ONE fixed layout, so two dumps taken in two
// apps (web app on localhost, web app on sponsorcoin.org, the extension) can be compared line by line.
//
//   - log(who, what)                 a line in the event trace (a ring of the newest 300; noisy layout events are dropped)
//   - error(kind, text)              an error, with its stack when it has one (a ring of the newest 50), always kept
//   - setSection(name, provider)     a snapshot provider: a function the dump calls to read its current state (the host's chain / contract / account, the rewards panel's clock and estimate)
//   - buildDump()                    all of it as plain text, sections in a fixed order, keys sorted inside a section
// The dump never contains a password, a key or a recovery phrase: sections hold what the wallet DISPLAYS (addresses, amounts, times, flags), and `redact` removes any field whose name looks like a secret.
// This file holds no device access (it runs on the DOM, a phone, a test); the device facts, hotkey and error hooks come from the platform (platform.ts).

export type DebugValue = unknown;
export type DebugSectionProvider = () => DebugValue | Promise<DebugValue>;

// 2026-11-29 (owner: the dump was too large to paste): the newest 150 lines, each cut to 200 characters, and the panel-visibility writes (the longest and most frequent line, with a stack trace) are left out.
const MAX_LINES = 150;
const MAX_LINE_CHARS = 200;
const MAX_ERRORS = 50;
/** Events that fire many times a second and say nothing about a number: kept out of the trace so the useful lines stay on screen. */
const NOISE = /ACCOUNT_LOGO:avatarSizing|ACCOUNT_LOGO:avatarRoom|AccountRegistry:write|useStepPanel:(hide|hostMounted|hostUnmounted)|TradeButtonSlot:|useConfirmPopupFlow:|SellSelectPanelLayoutContainer:balance|setExchangeContext:write.*"changedTopLevelKeys":\["displayPanelsOLD"\]/;
const SECRET_KEY = /password|passphrase|mnemonic|phrase|private|secret|seed|keystore|totp|credential|recovery.?code|factor.?input/i;
function redactText(text: string): string {
  return text
    .replace(/\b(password|passphrase|mnemonic|phrase|privateKey|secret|seed|keystore|totp|credential|recoveryCode|factorInput)\s*[:=]\s*[^,;]*/gi, '$1=[hidden]')
    .replace(/\b(?:[0-9A-F]{8}-){7}[0-9A-F]{8}\b/gi, '[hidden recovery code]')
    .replace(/\b[0-9A-F]{64}\b/gi, '[hidden recovery code]');
}

/** The fixed order of the dump; a section a host did not register is printed as "(not provided)" so the two dumps always have the same lines. */
export const DEBUG_SECTIONS = ['app', 'device', 'chain', 'clock', 'account', 'rewards', 'worker'] as const;

/** 2026-12-21 (owner): sections printed at the very BOTTOM of the dump, after the errors and the trace (the stacks, which read best next to the end of the trace). */
export const DEBUG_BOTTOM_SECTIONS = ['displayStacks'] as const;

const stamp = (ms: number): string => new Date(ms).toISOString().slice(11, 23);

/** A copy of `value` with every secret-looking field removed, and bigint / error values turned into text. Cycles are cut. */
export function redact(value: DebugValue, depth = 0, seen = new WeakSet<object>()): DebugValue {
  if (typeof value === 'bigint') return value.toString();
  if (value instanceof Error) return `${value.name}: ${value.message}`;
  if (!value || typeof value !== 'object') return value;
  if (seen.has(value as object)) return '(cycle)';
  if (depth > 6) return '(too deep)';
  seen.add(value as object);
  if (Array.isArray(value)) return value.slice(0, 60).map((item) => redact(item, depth + 1, seen));
  const out: Record<string, DebugValue> = {};
  for (const key of Object.keys(value as Record<string, unknown>).sort()) {
    out[key] = SECRET_KEY.test(key) ? '(hidden)' : redact((value as Record<string, unknown>)[key], depth + 1, seen);
  }
  return out;
}

export interface DebugStore {
  log(who: string, what: string): void;
  error(kind: string, text: string): void;
  setSection(name: string, provider: DebugSectionProvider | undefined): void;
  clear(): void;
  buildDump(now?: number): Promise<string>;
  /** Changes every time something is logged (for a live view). */
  version(): number;
  subscribe(listener: () => void): () => void;
  /** Whether the ladybug is switched on; the persisted choice is read and written by the component through the platform's storage. */
  isEnabled(): boolean;
  setEnabled(next: boolean): void;
}

export function createDebugStore(clock: () => number = () => Date.now()): DebugStore {
  let lines: string[] = [];
  let errors: string[] = [];
  let enabled = false;
  let counter = 0;
  const sections = new Map<string, DebugSectionProvider>();
  const listeners = new Set<() => void>();
  // 2026-11-29: the lines are kept at once, but the listeners (the ladybug button) are told right after, not inside the call: engineTrace is also called while a component renders, and a listener that sets state then made React report "Cannot update a component while rendering a different component". Many logs in one tick tell the listeners once.
  let notifyQueued = false;
  const bump = () => {
    counter += 1;
    if (notifyQueued) return;
    notifyQueued = true;
    queueMicrotask(() => {
      notifyQueued = false;
      listeners.forEach((listener) => listener());
    });
  };
  // the on/off switch is only ever pressed from an event handler, never while rendering: it tells its listeners at once
  const bumpNow = () => {
    counter += 1;
    listeners.forEach((listener) => listener());
  };
  return {
    log(who, what) {
      if (NOISE.test(`${who}:${what}`) || NOISE.test(what)) return;
      const text = redactText(`${who}: ${what}`);
      lines.push(`${stamp(clock())} ${text.length > MAX_LINE_CHARS ? `${text.slice(0, MAX_LINE_CHARS)}…` : text}`);
      if (lines.length > MAX_LINES) lines = lines.slice(-MAX_LINES);
      bump();
    },
    error(kind, text) {
      errors.push(`${stamp(clock())} ${kind}: ${redactText(text)}`);
      if (errors.length > MAX_ERRORS) errors = errors.slice(-MAX_ERRORS);
      bump();
    },
    setSection(name, provider) {
      if (provider) sections.set(name, provider);
      else sections.delete(name);
    },
    clear() {
      lines = [];
      errors = [];
      bump();
    },
    async buildDump(now = clock()) {
      const out: string[] = [];
      out.push('MERIT WALLET DEBUG DUMP v1');
      out.push(`dumpedAtUtc: ${new Date(now).toISOString()}`);
      // 2026-11-27 (owner): the build comes first, so a dump shows at a glance whether the latest release is running
      try {
        const app = await sections.get('app')?.();
        const build = app && typeof app === 'object' ? (app as Record<string, unknown>).build : undefined;
        if (typeof build === 'string' && build) out.push(`build: ${build}`);
      } catch {
        // the app section reports its own failure below
      }
      const renderSection = async (name: string) => {
        out.push('', `## ${name}`);
        const provider = sections.get(name);
        if (!provider) {
          out.push('(not provided)');
          return;
        }
        try {
          const value = redact(await provider());
          if (value && typeof value === 'object' && !Array.isArray(value)) {
            for (const key of Object.keys(value as Record<string, unknown>)) {
              const item = (value as Record<string, unknown>)[key];
              out.push(`${key}: ${typeof item === 'string' ? item : JSON.stringify(item)}`);
            }
          } else out.push(typeof value === 'string' ? value : JSON.stringify(value));
        } catch (error) {
          out.push(`(could not read: ${error instanceof Error ? error.message : String(error)})`);
        }
      };
      const bottom = DEBUG_BOTTOM_SECTIONS as readonly string[];
      const names = [...DEBUG_SECTIONS, ...[...sections.keys()].filter((name) => !(DEBUG_SECTIONS as readonly string[]).includes(name) && !bottom.includes(name)).sort()];
      for (const name of names) await renderSection(name);
      out.push('', `## errors (${errors.length})`, ...(errors.length ? errors : ['(none)']));
      out.push('', `## trace (${lines.length})`, ...(lines.length ? lines : ['(none)']));
      for (const name of DEBUG_BOTTOM_SECTIONS) await renderSection(name);
      return out.join('\n');
    },
    version: () => counter,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    isEnabled: () => enabled,
    setEnabled(next) {
      if (enabled === next) return;
      enabled = next;
      bumpNow();
    },
  };
}

/** What every host tells the dump about itself, in the same keys in every app, so the lines compare directly. */
export interface HostDebugInfo {
  /** 'web' or 'extension' (or the name of another host). */
  app: string;
  /** The build or version the host is running (a commit, a package version). */
  build?: string;
  /** The server the app reads from (the hosted app's address, or 'none'). */
  server?: string;
  chainId?: number | string;
  rpcUrl?: string;
  /** The active spCoin contract. */
  contract?: string;
}

/** An address with only its host kept: a node address often carries the account's access key in its path or query, and a dump is meant to be pasted into chats. */
export function hideAddressSecrets(address: string | undefined): string {
  if (!address) return '(none)';
  try {
    const url = new URL(address);
    return `${url.protocol}//${url.host}${url.pathname.length > 1 || url.search ? '/(path hidden)' : ''}`;
  } catch {
    return '(unreadable address)';
  }
}

/** Registers the 'app' and 'chain' sections from one getter the host keeps current (read when the dump is built). */
export function registerHostDebug(store: DebugStore, info: () => HostDebugInfo): void {
  store.setSection('app', () => {
    const i = info();
    return { app: i.app, build: i.build ?? '(unknown)', server: /^https?:\/\//i.test(i.server ?? '') ? hideAddressSecrets(i.server) : (i.server ?? '(none)') };
  });
  store.setSection('chain', () => {
    const i = info();
    return { chainId: i.chainId ?? '(unknown)', rpcUrl: hideAddressSecrets(i.rpcUrl), contract: i.contract ?? '(none)' };
  });
}

/** The wallet's one store (a page has one wallet). Tests make their own with createDebugStore. */
export const meritDebug: DebugStore = createDebugStore();
