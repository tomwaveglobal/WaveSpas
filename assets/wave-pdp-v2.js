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
      const had = document.activeElement;
      prev.disabled = list.scrollLeft <= 2;
      next.disabled = list.scrollLeft >= max;
      /* a disabled button drops keyboard focus: hand it to the other arrow */
      if (had === prev && prev.disabled && !next.disabled) next.focus();
      if (had === next && next.disabled && !prev.disabled) prev.focus();
    };
    nav.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b) list.scrollBy({ left: Number(b.dataset.dir) * list.clientWidth * 0.85, behavior: reduced ? 'auto' : 'smooth' });
    });
    list.addEventListener('scroll', refresh, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(refresh).observe(list);
    refresh();
  };

  /* long reviews: the text is clamped in CSS (.v2rv-clamp) so one long review doesn't stretch every card
     in the row; a Read more / Show less button sits after the text only where it is actually cut off.
     The widget patches review text in place on paging, sorting and search, so each body is re-checked
     whenever its text changes (the key), and skipped while it isn't laid out. */
  const clamp = (list) => {
    list.querySelectorAll('.R-ContentList__item .item__review .u-whiteSpace--prewrap').forEach((body) => {
      const text = body.textContent;
      const key = text.length + ':' + text.slice(0, 60);
      if (body.dataset.v2clamp === key) return;
      body.classList.add('v2rv-clamp');
      body.classList.remove('is-open');
      if (!body.clientHeight) return;
      body.dataset.v2clamp = key;
      let btn = body.nextElementSibling;
      if (!btn || !btn.classList.contains('v2rv-more')) btn = null;
      if (body.scrollHeight <= body.clientHeight + 2) {
        /* fits: unclamp, so text that grows later (web fonts) is never hidden without a button */
        body.classList.remove('v2rv-clamp');
        if (btn) btn.remove();
        return;
      }
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'v2rv-more';
        btn.addEventListener('click', () => {
          const b = btn.previousElementSibling;
          if (!b) return;
          const open = b.classList.toggle('is-open');
          btn.textContent = open ? 'Show less' : 'Read more';
          btn.setAttribute('aria-expanded', String(open));
        });
        body.after(btn);
      }
      btn.textContent = 'Read more';
      btn.setAttribute('aria-expanded', 'false');
    });
  };

  const scan = (root) => root.querySelectorAll('.ElementsWidget-prefix .R-ContentList').forEach((list) => { wire(list); clamp(list); });
  const start = () => {
    scan(document);
    let t;
    new MutationObserver(() => {
      clearTimeout(t);
      t = setTimeout(() => scan(document), 100);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
