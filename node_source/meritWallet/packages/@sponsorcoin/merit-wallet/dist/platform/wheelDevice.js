/** The computed overflow of a box on an axis ('auto' and 'scroll' scroll). */
export function overflowOf(box, axis) {
    const style = getComputedStyle(box);
    return axis === 'y' ? style.overflowY : style.overflowX;
}
/** How many SCREEN pixels one scroll unit of the box is: 1 normally, but a wallet drawn with CSS zoom has units smaller or larger than a screen pixel. */
export function screenPixelsPerUnit(box, axis) {
    const el = box;
    const size = axis === 'y' ? el.offsetHeight : el.offsetWidth;
    const rect = el.getBoundingClientRect();
    return size > 0 ? (axis === 'y' ? rect.height : rect.width) / size : 1;
}
/** The animation frame clock (requestAnimationFrame and cancelAnimationFrame). */
export function animationFrames() {
    return {
        schedule: (frame) => window.requestAnimationFrame(frame),
        cancel: (id) => window.cancelAnimationFrame(id),
    };
}
