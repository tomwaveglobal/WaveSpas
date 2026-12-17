/* App videos: load and play only while on screen, still images for reduced motion */
if (!customElements.get('wvs-devices')) {
  customElements.define('wvs-devices', class extends HTMLElement {
    connectedCallback() {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      this.watcher = new IntersectionObserver((entries) => {
        for (const { target, isIntersecting } of entries) {
          if (!isIntersecting) { target.pause(); continue; }
          if (!target.src) target.src = target.dataset.src;
          target.play().catch(() => {});
        }
      }, { threshold: 0.2 });
      this.querySelectorAll('video[data-src]').forEach((video) => this.watcher.observe(video));
    }
    disconnectedCallback() { this.watcher?.disconnect(); }
  });
}

/* Owner quotes scroller on the Wave vs Lay-Z-Spa page (sections/wave-vs-reviews.liquid) */
if (!customElements.get('wvs-quotes')) {
  customElements.define('wvs-quotes', class extends HTMLElement {
    connectedCallback() {
      const rail = this.querySelector('[data-rail]');
      if (!rail || this.ready) return;
      this.ready = true;
      const calm = matchMedia('(prefers-reduced-motion: reduce)');
      const to = (left) => rail.scrollTo({ left, behavior: calm.matches ? 'auto' : 'smooth' });
      const move = (step) => {
        const card = rail.firstElementChild.getBoundingClientRect().width + (parseFloat(getComputedStyle(rail).columnGap) || 0);
        const end = rail.scrollWidth - rail.clientWidth;
        if (step > 0 && rail.scrollLeft >= end - 2) return to(0);
        if (step < 0 && rail.scrollLeft <= 2) return to(end);
        to(rail.scrollLeft + step * card);
      };
      this.querySelector('[data-prev]')?.addEventListener('click', () => move(-1));
      this.querySelector('[data-next]')?.addEventListener('click', () => move(1));
      /* theme editor: selecting a quote block shows it */
      this.addEventListener('shopify:block:select', (event) => to(event.target.offsetLeft - rail.offsetLeft));
    }
  });
}
