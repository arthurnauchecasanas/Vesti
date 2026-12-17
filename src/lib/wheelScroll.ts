/**
 * Mouse wheel on horizontal menus (chips, rails, type categories…):
 * wheel up scrolls left, wheel down scrolls right, like a swipe on a phone.
 * Trackpad sideways swipes keep their native behaviour, and once a menu reaches
 * its end the wheel scrolls the page again.
 */
function horizontalScroller(from: EventTarget | null): HTMLElement | null {
  let el = from instanceof Element ? from : null;
  while (el && el !== document.body) {
    if (el instanceof HTMLElement && el.scrollWidth > el.clientWidth + 1) {
      const s = getComputedStyle(el);
      const ox = s.overflowX;
      const scrollsY = (s.overflowY === 'auto' || s.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 1;
      if ((ox === 'auto' || ox === 'scroll') && !scrollsY) return el;
    }
    el = el.parentElement;
  }
  return null;
}

const lastStep = new WeakMap<HTMLElement, number>();

function onWheel(e: WheelEvent) {
  if (e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY) || e.deltaY === 0) return;
  const el = horizontalScroller(e.target);
  if (!el) return;
  const dir = e.deltaY > 0 ? 1 : -1;
  const max = el.scrollWidth - el.clientWidth;
  if ((dir < 0 && el.scrollLeft <= 0) || (dir > 0 && el.scrollLeft >= max - 1)) return; // at the end: let the page scroll
  e.preventDefault();

  const snaps = getComputedStyle(el).scrollSnapType.startsWith('x') || getComputedStyle(el).scrollSnapType.startsWith('both');
  if (snaps) {
    // Snapping rails: one card per wheel notch (a small nudge would snap back).
    const now = performance.now();
    if (now - (lastStep.get(el) ?? 0) < 220) return;
    lastStep.set(el, now);
    const item = el.firstElementChild as HTMLElement | null;
    const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
    el.scrollBy({ left: dir * ((item?.offsetWidth ?? el.clientWidth * 0.8) + gap), behavior: 'smooth' });
  } else {
    const px = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * el.clientWidth : e.deltaY;
    el.scrollBy({ left: px, behavior: Math.abs(px) >= 50 ? 'smooth' : 'auto' });
  }
}

export function enableWheelToHorizontalScroll() {
  window.addEventListener('wheel', onWheel, { passive: false });
}
