/* Spa PDP V2: Reviews.io widget review cards as a carousel (CSS in wave-pdp-v2.css, "review list").
   The widget redraws its list on paging, sorting and search, so a MutationObserver puts the
   arrows back in front of whichever .R-ContentList is current. Loaded only by the v2 template
   (snippets/wave-pdp-v2-styles.liquid). Leaves the widget's own markup and behaviour alone. */
(() => {
  if (window.WavePdpV2Rail) return;
  window.WavePdpV2Rail = true;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ICON = (d) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

  const wire = (list) => {
    if (list.dataset.v2rail) return;
    list.dataset.v2rail = '1';
    const nav = document.createElement('div');
    nav.className = 'v2rv-arrows';
    nav.hidden = true;
    nav.innerHTML =
      `<button type="button" aria-label="Previous reviews" data-dir="-1">${ICON('M15 18l-6-6 6-6')}</button>` +
      `<button type="button" aria-label="Next reviews" data-dir="1">${ICON('M9 18l6-6-6-6')}</button>`;
    list.before(nav);
    const [prev, next] = nav.querySelectorAll('button');
    const refresh = () => {
      const max = list.scrollWidth - list.clientWidth - 2;
      nav.hidden = max <= 0;
      prev.disabled = list.scrollLeft <= 2;
      next.disabled = list.scrollLeft >= max;
    };
    nav.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b) list.scrollBy({ left: Number(b.dataset.dir) * list.clientWidth * 0.85, behavior: reduced ? 'auto' : 'smooth' });
    });
    list.addEventListener('scroll', refresh, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(refresh).observe(list);
    refresh();
  };

  const scan = (root) => root.querySelectorAll('.ElementsWidget-prefix .R-ContentList').forEach(wire);
  const start = () => {
    scan(document);
    let t;
    new MutationObserver(() => {
      clearTimeout(t);
      t = setTimeout(() => scan(document), 100);
    }).observe(document.body, { childList: true, subtree: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
