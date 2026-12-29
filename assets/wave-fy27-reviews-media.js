/* FY27 Reviews media (PDP V2, Reviews hybrid part A). <wf-reviews-media data-store data-skus>
   Loads this product's reviews with photos from the public REVIEWS.io API when the section nears the
   viewport, then shows the rating, the photos (a carousel, or a grid with a "+N" tile) with colour chips, and a pop-up review.
   Colour/size per review: the variant SKU map from the section's JSON, then the SKU without its market
   suffix (UK/US/EU...), then the colour/size names found in the review's product name.
   Any failure (network, CORS, no photos) leaves the photo part hidden; with no videos either, the
   section stays collapsed. Never touches the REVIEWS.io app widget. */
(() => {
  if (customElements.get('wf-reviews-media')) return;
  const API = 'https://api.reviews.io/product/review';
  const STAR = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M10 1.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L10 14.9l-5.2 2.8 1-5.9L1.5 7.7l5.9-.8z"/></svg>';
  const stars = (n) => Array.from({ length: 5 }, (_, i) => (i < Math.round(n) ? STAR : STAR.replace('<svg', '<svg class="off"'))).join('');
  const norm = (s) => String(s == null ? '' : s).toLowerCase().replace(/gray/g, 'grey').replace(/\s+/g, ' ').trim();
  const stem = (sku) => String(sku || '').toUpperCase().replace(/(UK|US|EU|CA|AU|IE)$/, '');
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* Customer photos are the full uploads (often 3-6 MB, 4000px+). REVIEWS.io's own resizer (the one its
     reviews widget uses) serves small copies: square-cropped for tiles, whole photo (crop=0) for the pop-up.
     If a resized copy fails, the image falls back to the original once. */
  const RESIZE = 'https://media.reviews.co.uk/resize/create?format=jpg&height=0';
  const sized = (src, w, whole) => RESIZE + '&width=' + w + (whole ? '&crop=0' : '') + '&src=' + encodeURIComponent(src);
  const thumb = (img, src) => {
    img.src = sized(src, 480);
    img.srcset = sized(src, 240) + ' 240w, ' + sized(src, 480) + ' 480w';
    img.sizes = '(min-width: 650px) 220px, 36vw';
    img.addEventListener('error', () => { if (img.dataset.orig) return; img.dataset.orig = '1'; img.removeAttribute('srcset'); img.src = src; });
  };
  /* carousel: arrows scroll the row by most of its width; each arrow is disabled at its end and the
     pair hides when everything already fits. Returns refresh(), to call after the row is redrawn. */
  const rail = (track, nav) => {
    if (!track || !nav) return () => {};
    const prev = nav.querySelector('[data-rail-prev]');
    const next = nav.querySelector('[data-rail-next]');
    const refresh = () => {
      const max = track.scrollWidth - track.clientWidth - 2;
      nav.hidden = max <= 0;
      prev.disabled = track.scrollLeft <= 2;
      next.disabled = track.scrollLeft >= max;
    };
    const go = (dir) => track.scrollBy({ left: dir * track.clientWidth * 0.85, behavior: reduced ? 'auto' : 'smooth' });
    prev.addEventListener('click', () => go(-1));
    next.addEventListener('click', () => go(1));
    track.addEventListener('scroll', refresh, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(refresh).observe(track);
    refresh();
    return refresh;
  };

  class WfReviewsMedia extends HTMLElement {
    connectedCallback() {
      if (this._ready) return;
      this._ready = true;
      this.sec = this.closest('.wf-rvm-sec') || this;
      try { this.data = JSON.parse(this.querySelector('script[data-rvm-data]').textContent); } catch (e) { this.data = { colours: [], sizes: [], skus: {} }; }
      this.limit = parseInt(this.dataset.limit, 10) || 11;
      this.isRail = this.classList.contains('wf-rvm--rail');
      if (this.isRail) {
        const soc = this.querySelector('.wf-rvm__soc');
        if (soc) rail(soc.querySelector('.wf-rvm__soc-row'), soc.querySelector('[data-rail-nav]'));
      }
      this.lb = this.querySelector('[data-rvm-lb]');
      this.lb.querySelector('[data-rvm-close]').addEventListener('click', () => this.lb.close());
      this.lb.addEventListener('click', (e) => { if (e.target === this.lb) this.lb.close(); });
      this.lazyPosters();
      if (!this.dataset.skus) return;
      if (!('IntersectionObserver' in window)) { this.load(); return; }
      const io = new IntersectionObserver((entries) => {
        if (!entries.some((en) => en.isIntersecting)) return;
        io.disconnect();
        this.load();
      }, { rootMargin: '800px 0px' });
      io.observe(this.sec);
    }

    /* social video covers come as data-poster (see the section): set them once the section is within 800px of the screen */
    lazyPosters() {
      const vids = [...this.querySelectorAll('video[data-poster]')];
      if (!vids.length) return;
      const show = () => vids.forEach((v) => { v.poster = v.dataset.poster; v.removeAttribute('data-poster'); });
      if (!('IntersectionObserver' in window)) { show(); return; }
      const io = new IntersectionObserver((entries) => {
        if (!entries.some((en) => en.isIntersecting)) return;
        io.disconnect();
        show();
      }, { rootMargin: '800px 0px' });
      io.observe(this.sec);
    }

    load() {
      const url = new URL(API);
      url.searchParams.set('store', this.dataset.store || 'wave-spas');
      url.searchParams.set('sku', this.dataset.skus);
      url.searchParams.set('photos', 1);
      url.searchParams.set('per_page', 100);
      url.searchParams.set('page', 0);
      fetch(url)
        .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
        .then((json) => this.render(json))
        .catch(() => {});
    }

    describe(r) {
      const d = this.data;
      const sku = String(r.sku || (r.product && r.product.sku) || '');
      let hit = d.skus[sku];
      if (!hit) {
        const s = stem(sku);
        const k = s && Object.keys(d.skus).find((x) => stem(x) === s);
        if (k) hit = d.skus[k];
      }
      if (hit) return { colour: hit[0] || '', size: hit[1] || '' };
      const name = norm(r.product && r.product.name);
      const colour = d.colours.find((c) => name.includes(norm(c))) || '';
      const size = d.sizes.find((z) => name.includes(norm(z))) || d.sizes.find((z) => name.includes(norm(z.split('|')[0]))) || '';
      return { colour, size };
    }

    render(json) {
      const stats = (json && json.stats) || {};
      const list = (json && json.reviews && json.reviews.data) || [];
      const photos = [];
      list.forEach((r) => {
        const meta = this.describe(r);
        const who = r.reviewer || {};
        const name = [who.first_name, who.last_name].filter(Boolean).join(' ').trim() || 'Anonymous';
        (r.images || []).forEach((im) => {
          if (!im || !im.image || !/^https:\/\//.test(im.image)) return;
          photos.push({ img: im.image, rating: Number(r.rating) || 0, title: r.title || '', text: r.review || '', name, verified: who.verified_buyer === 'yes', date: r.date_created, colour: meta.colour, size: meta.size });
        });
      });
      if (!photos.length) return;
      this.photos = photos;

      const count = Number(stats.count) || 0;
      const avg = Math.min(5, Math.max(0, Number(stats.average) || 0));
      if (count > 0) {
        this.querySelector('[data-rvm-avg]').textContent = avg.toFixed(1);
        const st = this.querySelector('[data-rvm-stars]');
        st.innerHTML = stars(avg);
        st.setAttribute('aria-label', avg.toFixed(1) + ' out of 5');
        this.querySelector('[data-rvm-count]').textContent = count.toLocaleString('en-GB') + (count === 1 ? ' review' : ' reviews');
        this.querySelector('[data-rvm-rating]').hidden = false;
      }

      const txt = (this.dataset.photosText || '').replace('[count]', photos.length);
      this.querySelector('[data-rvm-ph-count]').textContent = photos.length === 1 ? txt.replace(/photos/, 'photo') : txt;

      const chips = this.querySelector('[data-rvm-chips]');
      const cols = this.data.colours.map((c) => [c, photos.filter((p) => p.colour === c).length]).filter(([, n]) => n > 0);
      if (cols.length > 1) {
        const mk = (label, value, n) => {
          const b = el('button');
          b.type = 'button';
          b.dataset.col = value;
          b.setAttribute('aria-pressed', value === '' ? 'true' : 'false');
          b.append(label);
          if (n != null) { b.append(' '); b.append(el('span', '', String(n))); }
          return b;
        };
        chips.append(mk('All', ''));
        cols.forEach(([c, n]) => chips.append(mk(c, c, n)));
        chips.hidden = false;
        chips.addEventListener('click', (e) => {
          const b = e.target.closest('button');
          if (!b) return;
          chips.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          this.draw(b.dataset.col);
        });
      }

      this.grid = this.querySelector('[data-rvm-grid]');
      this.expanded = this.isRail;
      if (this.isRail) this.railRefresh = rail(this.grid, this.querySelector('.wf-rvm__ph [data-rail-nav]'));
      this.grid.addEventListener('click', (e) => {
        if (e.target.closest('[data-more]')) { this.expanded = true; this.draw(this.col); return; }
        const b = e.target.closest('[data-i]');
        if (b) this.open(this.photos[+b.dataset.i]);
      });
      this.draw('');
      this.querySelector('[data-rvm-photos]').hidden = false;
      this.sec.removeAttribute('data-rvm-empty');
    }

    draw(col) {
      this.col = col;
      const items = this.photos.map((p, i) => [p, i]).filter(([p]) => !col || p.colour === col);
      const cut = !this.expanded && items.length > this.limit + 1;
      const shown = cut ? items.slice(0, this.limit) : items;
      const frag = document.createDocumentFragment();
      shown.forEach(([p, i]) => {
        const li = el('li');
        const b = el('button');
        b.type = 'button';
        b.dataset.i = i;
        b.setAttribute('aria-label', 'Photo from ' + p.name + (p.colour ? ', ' + p.colour : '') + '. Open review');
        const img = el('img');
        img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; thumb(img, p.img);
        b.append(img); li.append(b); frag.append(li);
      });
      if (cut) {
        const li = el('li', 'wf-rvm__more');
        const b = el('button');
        b.type = 'button';
        b.dataset.more = '';
        b.setAttribute('aria-label', 'Show all ' + items.length + ' customer photos');
        const img = el('img');
        img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; thumb(img, items[this.limit][0].img);
        b.append(img, el('span', '', '+' + (items.length - this.limit)));
        li.append(b); frag.append(li);
      }
      this.grid.replaceChildren(frag);
      if (this.railRefresh) { this.grid.scrollLeft = 0; requestAnimationFrame(this.railRefresh); }
    }

    open(p) {
      if (!p) return;
      const q = (s) => this.lb.querySelector(s);
      const big = q('[data-rvm-lb-img]');
      big.onerror = () => { big.onerror = null; big.src = p.img; };
      big.src = sized(p.img, 1200, true);
      const st = q('[data-rvm-lb-stars]');
      st.innerHTML = stars(p.rating);
      st.setAttribute('aria-label', p.rating + ' out of 5');
      q('[data-rvm-lb-title]').textContent = p.title;
      q('[data-rvm-lb-text]').textContent = p.text.trim();
      const who = q('[data-rvm-lb-who]');
      who.replaceChildren(el('b', '', p.name));
      if (p.verified) who.append(el('span', '', 'Verified buyer'));
      const d = p.date ? new Date(p.date) : null;
      if (d && !isNaN(d)) who.append(el('span', '', d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })));
      const variant = [p.colour, (p.size || '').split('|')[0].trim()].filter(Boolean).join(' · ');
      if (variant) who.append(el('span', '', variant));
      try { this.lb.showModal(); } catch (e) { this.lb.setAttribute('open', ''); }
    }
  }
  customElements.define('wf-reviews-media', WfReviewsMedia);
})();
