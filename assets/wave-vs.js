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

/* Hero photos: fade through the range, with a pause button; still for reduced motion */
if (!customElements.get('wvs-slides')) {
  customElements.define('wvs-slides', class extends HTMLElement {
    connectedCallback() {
      this.slides = [...this.querySelectorAll('[data-slide]')];
      this.button = this.querySelector('[data-toggle]');
      if (this.slides.length < 2 || !this.button) return;
      this.at = 0;
      this.button.hidden = false;
      this.button.onclick = () => this.play(!this.timer);
      this.addEventListener('shopify:block:select', (event) => { this.play(false); this.show(this.slides.indexOf(event.target)); });
      this.play(!matchMedia('(prefers-reduced-motion: reduce)').matches);
    }
    disconnectedCallback() { clearInterval(this.timer); }
    show(index) {
      if (index < 0) return;
      this.at = index;
      this.slides.forEach((slide, i) => {
        slide.classList.toggle('is-on', i === index);
        slide.toggleAttribute('aria-hidden', i !== index);
        if (i !== index) slide.setAttribute('aria-hidden', 'true');
      });
    }
    play(on) {
      clearInterval(this.timer);
      this.timer = on ? setInterval(() => { if (!document.hidden) this.show((this.at + 1) % this.slides.length); }, 5000) : null;
      this.button.classList.toggle('is-off', !on);
      this.button.setAttribute('aria-label', on ? this.button.dataset.pause : this.button.dataset.play);
    }
  });
}
