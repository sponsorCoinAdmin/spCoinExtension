// File: src/page/theme.ts
//
// 2026-11-29 (docs/design/embeddedWalletSecurity.txt section 7.3): applies a validated theme as CSS variables (--merit-accent and so on) on an element. Only tokens that already passed validateConfig reach here; the value is set as a property value, never as markup or a stylesheet.
import { THEME_TOKENS, type ClientConfig } from '../config.js';

export interface StyleTarget {
  style: { setProperty(name: string, value: string): void; removeProperty(name: string): unknown };
}

export function applyTheme(target: StyleTarget, theme: ClientConfig['theme']): void {
  for (const token of THEME_TOKENS) {
    const value = theme?.[token];
    if (value === undefined) target.style.removeProperty(`--merit-${token}`);
    else target.style.setProperty(`--merit-${token}`, value);
  }
}
