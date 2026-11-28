// File: src/zoomProbe.ts
//
// 2026-11-27 (owner: on the iPhone the panels scale but the text does not): what this browser does with CSS zoom, measured, for the ladybug's dump. A box and a line of text are drawn at zoom 1 and at zoom 1.5 inside the page; if the text is as much wider as the box, the browser zooms text; if not, it does not.
// 2026-11-28: the first dump (iPhone Safari, iOS 26.2) showed the text NOT following the zoom (text ratio 0.667 against a box ratio of 1). So the same measure is repeated for a set of text settings (each row: the text's ratio, 1 = scales with the zoom, 0.667 = does not) to find which one makes Safari scale text; the last row (transform) is the reference that must scale.
const VARIANTS = [
    ['plain', ''],
    ['tsaNone', '-webkit-text-size-adjust:none;text-size-adjust:none'],
    ['tsaAuto', '-webkit-text-size-adjust:auto;text-size-adjust:auto'],
    ['geometricPrecision', 'text-rendering:geometricPrecision'],
    ['optimizeLegibility', 'text-rendering:optimizeLegibility'],
    ['fontSizeProperty', 'font-size:100px'],
    ['rem', 'font-size:6.25rem'],
    ['willChangeTransform', 'will-change:transform'],
    ['translateZ', 'transform:translateZ(0)'],
    ['fontSizeAdjustNone', 'font-size-adjust:none'],
    ['minFont0', 'min-font-size:0'],
];
export function zoomProbe() {
    try {
        const root = document.documentElement;
        const measure = (zoom, extra, onSpan) => {
            const holder = document.createElement('div');
            holder.style.cssText = `position:absolute;left:0;top:0;visibility:hidden;pointer-events:none;${onSpan ? '' : `zoom:${zoom};`}${onSpan ? '' : extra}`;
            const box = document.createElement('div');
            box.style.cssText = `width:100px;height:10px;${onSpan ? `zoom:${zoom}` : ''}`;
            const text = document.createElement('span');
            text.style.cssText = `display:inline-block;font:100px/1 system-ui,sans-serif;white-space:nowrap;${onSpan ? `zoom:${zoom};${extra}` : ''}`;
            text.textContent = 'MMMM';
            holder.append(box, text);
            document.body.appendChild(holder);
            const out = { box: box.getBoundingClientRect().width, text: text.getBoundingClientRect().width };
            holder.remove();
            return out;
        };
        const ratio = (extra, onSpan = false) => {
            const one = measure(1, extra, onSpan);
            const big = measure(1.5, extra, onSpan);
            return Number((big.text / one.text / (big.box / one.box)).toFixed(3));
        };
        const one = measure(1, '', false);
        const big = measure(1.5, '', false);
        const style = getComputedStyle(root);
        const out = {
            userAgent: navigator.userAgent,
            rootZoom: root.style.zoom || '(none)',
            rootTextSizeAdjust: style.webkitTextSizeAdjust ?? style.getPropertyValue('text-size-adjust') ?? '(unreadable)',
            devicePixelRatio: window.devicePixelRatio,
            innerWidth: window.innerWidth,
            visualViewportScale: window.visualViewport?.scale ?? '(none)',
            boxRatio: Number((big.box / one.box).toFixed(3)),
            textRatio: Number((big.text / one.text).toFixed(3)),
            verdict: Math.abs(big.text / one.text - big.box / one.box) < 0.05 ? 'text zooms with boxes' : 'TEXT DOES NOT ZOOM with boxes',
        };
        // each row: the text's width ratio divided by the box's (1 = the text scales with the zoom; about 0.667 = it does not)
        for (const [name, css] of VARIANTS)
            out[`variant_${name}`] = ratio(css);
        out['variant_zoomOnTheSpanItself'] = ratio('', true);
        // reference: a transform scale must scale the text
        const t = (scale) => {
            const holder = document.createElement('div');
            holder.style.cssText = `position:absolute;left:0;top:0;visibility:hidden;pointer-events:none;transform-origin:0 0;transform:scale(${scale})`;
            const text = document.createElement('span');
            text.style.cssText = 'display:inline-block;font:100px/1 system-ui,sans-serif;white-space:nowrap';
            text.textContent = 'MMMM';
            holder.append(text);
            document.body.appendChild(holder);
            const w = text.getBoundingClientRect().width;
            holder.remove();
            return w;
        };
        out['reference_transformScale1_5'] = Number((t(1.5) / t(1)).toFixed(3));
        return out;
    }
    catch (error) {
        return { error: String(error) };
    }
}
