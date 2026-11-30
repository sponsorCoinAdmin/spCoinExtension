// File: platform/dropdownProbe.ts
//
// 2026-11-29 (owner: the icon beside a dropdown's text is the wrong size and I cannot see why from a screenshot): what is drawn, measured in the page, for the ladybug's dump. For the Settings rows and the header's two dropdowns: the icon box, the picture in it, the text block (name line over the address button), the name line and the button, each as width x height in the page's own CSS pixels, plus the zoom they sit under and the icon box's computed style.
// Read from the page when the dump is built. Measures only what is on screen now (open Config > Settings first).
const round = (n: number): number => Math.round(n * 10) / 10;

interface Size {
  w: number;
  h: number;
}

/** A box's size in CSS pixels as the wallet's own style sees it: offsetWidth/Height are in the box's own (zoomed) space, getBoundingClientRect() in screen pixels; both are reported. */
function sizeOf(el: Element | null): { css: Size; screen: Size } | null {
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  const html = el as HTMLElement;
  return { css: { w: round(html.offsetWidth ?? 0), h: round(html.offsetHeight ?? 0) }, screen: { w: round(rect.width), h: round(rect.height) } };
}

function line(label: string, el: Element | null): string {
  const s = sizeOf(el);
  return s ? `${label} ${s.css.w}x${s.css.h} css, ${s.screen.w}x${s.screen.h} screen` : `${label} (none)`;
}

function describeDropDown(root: Element): Record<string, string> {
  const img = root.querySelector('img');
  const iconBox = img?.parentElement ?? null;
  const column = iconBox?.nextElementSibling ?? null;
  const nameLine = column?.firstElementChild ?? null;
  const pill = column?.lastElementChild ?? null;
  const box = iconBox ? getComputedStyle(iconBox) : null;
  return {
    icon: line('box', iconBox),
    picture: img ? `${line('img', img)}, natural ${img.naturalWidth}x${img.naturalHeight}, src ${(img.getAttribute('src') ?? '').slice(0, 60)}` : '(none)',
    text: line('block', column),
    nameLine: line('nameLine', nameLine),
    button: line('button', pill),
    iconStyle: box ? `width ${box.width} height ${box.height} minW ${box.minWidth} minH ${box.minHeight} top ${box.top} alignSelf ${box.alignSelf} zoom ${box.zoom}` : '(none)',
    fonts: column ? `block font ${getComputedStyle(column).fontSize}, nameLine ${nameLine ? getComputedStyle(nameLine).fontSize : '-'}, button ${pill ? getComputedStyle(pill).fontSize : '-'}` : '(none)',
  };
}

export function dropdownProbe(): Record<string, unknown> {
  try {
    const out: Record<string, unknown> = {
      rootZoom: getComputedStyle(document.documentElement).zoom,
      devicePixelRatio: window.devicePixelRatio,
      innerWidth: window.innerWidth,
    };
    for (const root of Array.from(document.querySelectorAll('[id^="WALLET_SETTING_"]'))) out[root.id.replace('WALLET_SETTING_', 'settings.')] = describeDropDown(root);
    const header = document.getElementById('WALLET_ACCOUNT_HEADER');
    if (header) out['header.account'] = describeDropDown(header);
    const network = document.getElementById('WALLET_NETWORK_HEADER');
    if (network) out['header.network'] = describeDropDown(network);
    out.settingsOnScreen = document.querySelectorAll('[id^="WALLET_SETTING_"]').length;
    return out;
  } catch (error) {
    return { error: String(error) };
  }
}
