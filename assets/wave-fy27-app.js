/* FY27 App + Ready by (PDP V2). Plays the device videos only while on screen, and prices the Ready by
   warm-up for the selected size. The maths is documented at the top of sections/wave-fy27-app.liquid. */
(() => {
  if (customElements.get('wf-app')) return;
  const RISE = 30, FROM = 10, TO = 40, NIGHTS = 4, NIGHT_LOSS = 2;

  class WfApp extends HTMLElement {
    connectedCallback() {
      if (this._ready) return;
      this._ready = true;
      try { this.data = JSON.parse(this.querySelector('script[data-app-data]').textContent); } catch (e) { return; }
      this.videos();
      this.variant = this.byId(this.data.current) || this.data.variants[0];
      this.render();
      this.vary();
      document.addEventListener('variant:change', (e) => {
        const v = e.detail && e.detail.variant;
        const mine = v && this.byId(v.id);
        if (mine) { this.variant = mine; this.render(); }
      });
    }

    byId(id) { return this.data.variants.find((v) => String(v.id) === String(id)); }

    /* per-variant app artwork/copy (custom.app_* on a variant): re-render the app panel for the picked variant,
       the way the theme refreshes the gallery (fetch the section for ?variant=, swap the markup). Only on spas
       where a variant has its own values (data-app-vary); the server render covers no-JS. */
    vary() {
      const sid = this.dataset.appVary;
      if (!sid) return;
      let shown = String(this.data.current);
      document.addEventListener('variant:change', (e) => {
        const v = e.detail && e.detail.variant;
        if (!v || !v.id || String(v.id) === shown) return;
        shown = String(v.id);
        const url = new URL(location.href);
        url.searchParams.set('variant', v.id);
        url.searchParams.set('section_id', sid);
        if (this._ac) this._ac.abort();
        this._ac = new AbortController();
        fetch(url, { signal: this._ac.signal })
          .then((r) => (r.ok ? r.text() : Promise.reject(r.status)))
          .then((html) => {
            if (String(v.id) !== shown) return;
            const doc = new DOMParser().parseFromString(html, 'text/html');
            const next = doc.querySelector('.wf-app__panel');
            const cur = this.querySelector('.wf-app__panel');
            if (next && cur) { cur.replaceWith(document.importNode(next, true)); this.videos(); }
          })
          .catch(() => {});
      }, true);
    }

    /* videos: no download until near the viewport; Reduce Motion keeps the poster */
    videos() {
      const vids = [...this.querySelectorAll('video[data-src]')];
      if (!vids.length) return;
      const still = matchMedia('(prefers-reduced-motion: reduce)');
      if (!('IntersectionObserver' in window)) return;
      const io = new IntersectionObserver((es) => es.forEach((e) => {
        const v = e.target;
        if (e.isIntersecting) {
          if (still.matches) return;
          if (!v.getAttribute('src')) v.src = v.dataset.src;
          v.play().catch(() => {});
        } else if (!v.paused) v.pause();
      }), { rootMargin: '120px' });
      vids.forEach((v) => io.observe(v));
    }

    windowHours() {
      /* "23:30–04:30" or "11pm–6am": the first two times, with am/pm when given */
      const t = [...(this.data.window || '').matchAll(/(\d{1,2})(?::(\d{2}))?\s*([ap])?\.?m?\.?/gi)].slice(0, 2);
      if (t.length < 2) return 0;
      const h = (m) => {
        let x = (+m[1] % 24) + (+m[2] || 0) / 60;
        const ap = (m[3] || '').toLowerCase();
        if (ap === 'p' && x < 12) x += 12;
        if (ap === 'a' && x >= 12) x -= 12;
        return x;
      };
      return (h(t[1]) - h(t[0]) + 24) % 24;
    }

    temp(c) { return Math.round(this.data.us ? c * 9 / 5 + 32 : c) + '°'; }
    tempU(c) { return this.temp(c) + (this.data.us ? 'F' : 'C'); }
    money(v) { return this.data.sym + v.toFixed(this.data.round ? 0 : 2); }
    pence(v) { return this.data.unit === 'p' || this.data.unit === 'c' || this.data.unit === '¢' ? `${+(+v).toFixed(2)}${this.data.unit}` : String(v); }

    render() {
      const d = this.data, v = this.variant || {};
      const hrs = this.windowHours();
      const gain = Math.max(0, (+v.hr || 0) * hrs - NIGHT_LOSS);

      /* day chips: 10° after the fill, 10 + n × net gain after night n, 40° on the ready day */
      const chips = [...this.querySelectorAll('[data-rb-days] .wf-app__day')];
      chips.forEach((chip, i) => {
        let c = i === 0 ? FROM : i === chips.length - 1 ? TO : Math.min(TO - 1, FROM + i * (gain || RISE / (NIGHTS + 1)));
        const b = chip.querySelector('b');
        if (b) b.textContent = this.temp(c);
      });

      const body = this.querySelector('[data-rb-body]');
      if (body) {
        if (!this._body) this._body = body.textContent;
        body.textContent = this._body.replace(/\[t40\]/g, this.tempU(TO)).replace(/\[t10\]/g, this.tempU(FROM));
      }

      /* savings block: needs litres, a standard rate and an off-peak rate for this currency */
      const rate = +d.rate / 100, off = d.offpeak == null ? NaN : +d.offpeak / 100, litres = +v.l || 0;
      const save = this.querySelectorAll('[data-rb-save]');
      const okay = litres > 0 && rate > 0 && off >= 0 && off < rate && hrs > 0;
      if (!okay) { save.forEach((el) => { el.hidden = true; }); return; }

      const kwh = litres * 4.186 * RISE / 3600;
      const share = Math.min(RISE, NIGHTS * gain) / RISE;
      const std = kwh * rate, eco = kwh * (share * off + (1 - share) * rate);
      /* "round": whole pounds/dollars, so the saving is the difference of the two figures shown */
      const cut = (x) => (d.round ? Math.round(x) : Math.round(x * 100) / 100);
      if (d.round && cut(std) - cut(eco) < 1) { save.forEach((el) => { el.hidden = true; }); return; }
      const pct = Math.min(99, Math.max(1, Math.round((1 - eco / std) * 100)));
      const put = (k, t) => this.querySelectorAll(`[data-rb="${k}"]`).forEach((el) => { el.textContent = t; });
      put('pct', pct + '%');
      put('std', this.money(cut(std)));
      put('eco', this.money(cut(eco)));
      /* from the rounded figures, so the saving always equals the two prices shown */
      put('save', this.money(cut(std) - cut(eco)));
      const bar = this.querySelector('[data-rb="bar"]');
      if (bar) bar.style.width = Math.round(eco / std * 100) + '%';
      const vol = d.us ? `${Math.round(litres / 3.785)} gallon` : `${litres} litre`;
      put('fine', (d.fine || '')
        .replace(/\[rate\]/g, this.pence(d.rate))
        .replace(/\[offpeak\]/g, this.pence(d.offpeak))
        .replace(/\[litres\]/g, vol)
        .replace(/\[window\]/g, d.window || '')
        .replace(/\[kwh\]/g, kwh.toFixed(1))
        .replace(/\[t10\]/g, this.tempU(FROM))
        .replace(/\[t40\]/g, this.tempU(TO)));
      save.forEach((el) => { el.hidden = false; });
    }
  }
  customElements.define('wf-app', WfApp);
})();
