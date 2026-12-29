/* FY27 Spa tour (PDP V2). Hotspots + feature cards over the spa photo, kept in step with the buy box colour.
   Data comes from the section's <script data-tour-data> JSON (variants with their photos, options, which
   options don't change the photo). Behaviour ported from the PDP V2 mockup, tab F. */
(() => {
  if (customElements.get('wf-spa-tour')) return;
  const DESK = '(min-width: 990px)';
  const norm = (s) => String(s == null ? '' : s).trim().toLowerCase();
  const desk = () => matchMedia(DESK).matches;

  /* the mockup's card close-up: a 3.2x zoom of the photo centred on the hotspot, clamped to the photo */
  const zoomStyle = (x, y, src, zs = 3.2, ratio = 9 / 16) => {
    const fx = 1 / zs, fy = ratio / zs;
    const px = Math.min(1, Math.max(0, (x / 100 - fx / 2) / (1 - fx))) * 100;
    const py = Math.min(1, Math.max(0, (y / 100 - fy / 2) / (1 - fy))) * 100;
    return { backgroundImage: `url("${src}")`, backgroundSize: `${zs * 100}% auto`, backgroundPosition: `${px}% ${py}%` };
  };

  class WfSpaTour extends HTMLElement {
    connectedCallback() {
      if (this._ready) return;
      this._ready = true;
      const json = this.querySelector('script[data-tour-data]');
      try { this.data = JSON.parse(json.textContent); } catch (e) { return; }
      this.grid = this.querySelector('.wf-tour__grid');
      this.svg = this.querySelector('.wf-tour__lines');
      this.rail = this.querySelector('.wf-tour__rail');
      this.cols = { left: this.querySelector('.wf-tour__col[data-side="left"]'), right: this.querySelector('.wf-tour__col[data-side="right"]') };
      this.cards = [...this.querySelectorAll('.wf-tour__card')].sort((a, b) => a.dataset.i - b.dataset.i);
      this.dots = [...this.querySelectorAll('.wf-tour__dot')];
      this.img = this.querySelector('.wf-tour__img');
      this.idle = this.hasAttribute('data-idle');
      this.cur = this.idle && desk() ? -1 : 0;
      this.mainShown = !!this.data.hasMain;
      this.variant = this.byId(this.data.current) || this.data.variants[0];
      this.photo = this.photoVariant(this.variant);
      this.initialColour = this.colourOf(this.variant);

      this.balance();
      this.paintCards();
      this.bind();
      this.layout();
      if (this.hasAttribute('data-edit') || new URLSearchParams(location.search).get('hotspots') === 'edit') this.editMode();
    }

    byId(id) { return this.data.variants.find((v) => String(v.id) === String(id)); }
    colourOf(v) { return this.data.colour >= 0 && v ? v.o[this.data.colour] : null; }
    match(o) { return this.data.variants.find((v) => v.o.every((val, i) => norm(val) === norm(o[i]))); }

    /* photo variant: the variant with every "doesn't change the photo" option at its first value */
    photoVariant(v) {
      if (!v) return null;
      const o = v.o.map((val, i) => (this.data.options[i] && this.data.options[i].fixed ? this.data.options[i].first : val));
      const pv = this.match(o);
      return pv && pv.s16 ? pv : v.s16 ? v : null;
    }

    /* card pictures that follow an option (e.g. "Edition: EnergySave Bundle"): that option on the current variant */
    optionVariant(spec) {
      const at = spec.indexOf(':');
      if (at < 0 || !this.variant) return null;
      const name = norm(spec.slice(0, at)), value = spec.slice(at + 1).trim();
      const idx = this.data.options.findIndex((o) => norm(o.name) === name);
      if (idx < 0) return null;
      const o = this.variant.o.slice();
      o[idx] = value;
      const v = this.match(o);
      return v && v.th ? v : null;
    }

    paintCards() {
      const src = this.img ? this.img.currentSrc || this.img.src : '';
      this.cards.forEach((card) => {
        const zoom = card.querySelector('[data-zoom]');
        if (zoom && src) Object.assign(zoom.style, zoomStyle(+card.dataset.x, +card.dataset.y, this.photo && !this.mainShown ? this.photo.s16 : src));
        const spec = card.dataset.fromOption;
        if (!spec) return;
        const v = this.optionVariant(spec);
        card.querySelectorAll('[data-opt-img]').forEach((el) => {
          if (el.tagName === 'IMG') {
            if (v) { el.src = v.th; el.hidden = false; } else el.hidden = true;
          } else if (v) el.style.backgroundImage = `url("${v.th}")`;
          else Object.assign(el.style, zoomStyle(+card.dataset.x, +card.dataset.y, src));
        });
      });
    }

    setPhoto(pv) {
      if (!pv || !this.img) return;
      const same = this.photo === pv && !this.mainShown;
      this.photo = pv;
      this.mainShown = false;
      if (same) return;
      const img = this.img;
      img.style.opacity = '.25';
      const pre = new Image();
      pre.onload = () => {
        img.removeAttribute('srcset');
        img.src = pv.s16;
        if (pv.alt) img.alt = pv.alt;
        img.style.opacity = '1';
        this.swapWater(pv.file);
        this.paintCards();
      };
      pre.src = pv.s16;
    }

    /* the water overlay reads its outline once, when it is attached: swap in a fresh one for the new photo */
    swapWater(file) {
      const old = this.querySelector('wave-water-fx');
      if (!old || !file) return;
      const fresh = old.cloneNode(false);
      fresh.setAttribute('data-wave-water', file);
      fresh.removeAttribute('style');
      fresh.innerHTML = '<canvas></canvas>';
      old.replaceWith(fresh);
    }

    setVariant(v, { force = false } = {}) {
      if (!v) return;
      this.variant = v;
      const colour = this.colourOf(v);
      this.querySelectorAll('.wf-tour__sw button').forEach((b) => b.setAttribute('aria-pressed', norm(b.dataset.colour) === norm(colour)));
      const label = this.querySelector('[data-tour-colour]');
      if (label && colour) label.textContent = colour;
      /* "Keep the main photo" setting: the dots are placed on it, so it never swaps */
      if (this.data.lockMain) { this.paintCards(); return; }
      /* keep the uploaded main photo until the shopper actually picks a different colour */
      if (this.mainShown && !force && norm(colour) === norm(this.initialColour)) { this.paintCards(); return; }
      this.setPhoto(this.photoVariant(v));
      this.paintCards();
    }

    /* select the colour in the buy box (wave picker), which answers with variant:change; else update here */
    pickColour(value) {
      this.mainShown = false;
      const inputs = document.querySelectorAll('.vpa__step[data-is-color="true"] input[data-option-position]');
      const input = [...inputs].find((i) => norm(i.dataset.value) === norm(value));
      const o = this.variant.o.slice();
      o[this.data.colour] = value;
      const local = this.match(o) || this.data.variants.find((v) => norm(v.o[this.data.colour]) === norm(value));
      this.setVariant(local, { force: true });
      if (input && !input.checked) {
        input.checked = true;
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }

    set(n, { scroll = false } = {}) {
      const len = this.cards.length;
      this.cur = n < 0 && this.idle && desk() ? -1 : ((n % len) + len) % len;
      this.cards.forEach((c, k) => c.classList.toggle('is-on', k === this.cur));
      this.dots.forEach((d, k) => {
        d.classList.toggle('is-on', k === this.cur);
        d.querySelector('i').textContent = desk() ? '' : String(k + 1);
      });
      this.svg.querySelectorAll('path').forEach((p) => p.classList.toggle('is-on', +p.dataset.i === this.cur));
      const count = this.querySelector('[data-tour-count]');
      if (count) count.textContent = `${Math.max(this.cur, 0) + 1} / ${len}`;
      if (scroll && !desk() && this.cur >= 0) {
        const li = this.cards[this.cur].parentElement;
        this.rail.scrollTo({ left: li.offsetLeft - (this.rail.clientWidth - li.offsetWidth) / 2, behavior: 'smooth' });
      }
    }

    draw() {
      if (!desk()) { this.svg.innerHTML = ''; return; }
      const g = this.grid.getBoundingClientRect();
      if (!g.width) return;
      this.svg.setAttribute('viewBox', `0 0 ${g.width} ${g.height}`);
      this.svg.innerHTML = this.cards.map((card, n) => {
        const left = card.dataset.side !== 'right';
        const c = card.getBoundingClientRect(), d = this.dots[n].getBoundingClientRect();
        const dx = d.left + d.width / 2 - g.left, dy = d.top + d.height / 2 - g.top;
        const sx = (left ? c.right : c.left) - g.left, sy = c.top + c.height / 2 - g.top;
        const ex = sx + (left ? 28 : -28);
        const vx = dx - ex, vy = dy - sy, L = Math.hypot(vx, vy) || 1, ox = dx - (vx / L) * 22, oy = dy - (vy / L) * 22;
        return `<path data-i="${n}" class="${n === this.cur ? 'is-on' : ''}" d="M${sx} ${sy}H${ex}L${ox} ${oy}"/>`;
      }).join('');
    }

    /* even columns: while one side has two or more extra cards, move the card whose hotspot is nearest the other side */
    balance() {
      const on = (side) => this.cards.filter((c) => (c.dataset.side === 'right') === (side === 'right'));
      for (;;) {
        const l = on('left'), r = on('right');
        if (Math.abs(l.length - r.length) < 2) return;
        const fromLeft = l.length > r.length;
        const card = (fromLeft ? l : r).reduce((a, b) => ((fromLeft ? +b.dataset.x > +a.dataset.x : +b.dataset.x < +a.dataset.x) ? b : a));
        card.dataset.side = fromLeft ? 'right' : 'left';
      }
    }

    /* desktop: cards in their side column, top to bottom by hotspot height; phone: one row, numbered 1..n */
    layout() {
      const items = this.cards.map((c) => c.parentElement);
      if (desk()) {
        items.slice().sort((a, b) => a.firstElementChild.dataset.y - b.firstElementChild.dataset.y)
          .forEach((li) => this.cols[li.firstElementChild.dataset.side === 'right' ? 'right' : 'left'].appendChild(li));
      } else items.forEach((li) => this.rail.appendChild(li));
      this.set(this.cur < 0 && !desk() ? 0 : this.cur);
      requestAnimationFrame(() => this.draw());
    }

    bind() {
      this.grid.addEventListener('mouseleave', () => { if (this.idle && desk()) this.set(-1); });
      this.addEventListener('mouseover', (e) => {
        const t = e.target.closest('.wf-tour__card,.wf-tour__dot');
        if (t && desk()) this.set(+t.dataset.i);
      });
      this.addEventListener('click', (e) => {
        if (this.hasAttribute('data-editing') && e.target.closest('.wf-tour__photo') && !e.target.closest('.wf-tour__dot')) return;
        const t = e.target.closest('.wf-tour__card,.wf-tour__dot');
        if (t) { this.set(+t.dataset.i, { scroll: true }); return; }
        const sw = e.target.closest('.wf-tour__sw button');
        if (sw) this.pickColour(sw.dataset.colour);
      });
      const prev = this.querySelector('[data-tour-prev]'), next = this.querySelector('[data-tour-next]');
      if (prev) prev.addEventListener('click', () => this.set(this.cur - 1, { scroll: true }));
      if (next) next.addEventListener('click', () => this.set(this.cur + 1, { scroll: true }));
      this.rail.addEventListener('scroll', () => {
        if (desk()) return;
        clearTimeout(this._t);
        this._t = setTimeout(() => {
          const mid = this.rail.scrollLeft + this.rail.clientWidth / 2;
          let best = 0, bd = 1e9;
          [...this.rail.children].forEach((li) => {
            const d = Math.abs(li.offsetLeft + li.offsetWidth / 2 - mid);
            if (d < bd) { bd = d; best = +li.firstElementChild.dataset.i; }
          });
          if (best !== this.cur) this.set(best);
        }, 80);
      }, { passive: true });

      /* the buy box picked a variant (wave-picker-v3 fires variant:change on its form) */
      document.addEventListener('variant:change', (e) => {
        const v = e.detail && e.detail.variant;
        if (!v) return;
        const mine = this.byId(v.id) || (Array.isArray(v.options) ? this.match(v.options) : null);
        if (mine) this.setVariant(mine);
      });

      let lastDesk = desk();
      addEventListener('resize', () => {
        if (desk() !== lastDesk) { lastDesk = desk(); this.layout(); } else this.draw();
      });
      if (this.img) this.img.addEventListener('load', () => this.draw());
      if (document.fonts) document.fonts.ready.then(() => this.draw());
      if ('ResizeObserver' in window) new ResizeObserver(() => this.draw()).observe(this.grid);
    }

    /* hotspot placing helper: click the photo to read the x% / y% to type into the entry */
    editMode() {
      this.setAttribute('data-editing', '');
      const photo = this.querySelector('.wf-tour__photo');
      const out = document.createElement('span');
      out.className = 'wf-tour__readout';
      out.hidden = true;
      photo.appendChild(out);
      photo.addEventListener('click', (e) => {
        if (e.target.closest('.wf-tour__dot')) return;
        const r = photo.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width) * 100, y = ((e.clientY - r.top) / r.height) * 100;
        out.textContent = `${x.toFixed(1)}%, ${y.toFixed(1)}%`;
        out.style.left = `${x}%`;
        out.style.top = `${y}%`;
        out.hidden = false;
        if (navigator.clipboard) navigator.clipboard.writeText(`${x.toFixed(1)}, ${y.toFixed(1)}`).catch(() => {});
      });
    }
  }

  customElements.define('wf-spa-tour', WfSpaTour);
})();
