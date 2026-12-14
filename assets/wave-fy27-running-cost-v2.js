/* FY27 running cost v2 (sections/wave-fy27-running-cost-v2.liquid).
   <wf-cost-v2>: the <wf-cost> calculator from wave-fy27.js plus the month / two-year boxes and the rc2 bars.
   <wf-es-card>: the EnergySave card. Follows the buy box (variant:change) and shows the bundle variant that
   matches the chosen Colour + Size: its photo and the bundle - Standard price, both mapped in Liquid.
   Bundle items ([data-es-item]) pick their product's variant for the spa variant in view with the same
   cascade as the buy box's Optional Add-ons (wave-picker-v3.js): explicit SKU map → SKU prefix → size keywords. */
(() => {
  if (window.WaveRcV2) return;
  window.WaveRcV2 = true;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const money = (amount, currency) => {
    try {
      return new Intl.NumberFormat(document.documentElement.lang || 'en-GB', {
        style: 'currency',
        currency: currency || 'GBP',
        maximumFractionDigits: amount >= 10 ? 0 : 2,
        minimumFractionDigits: amount >= 10 ? 0 : 2
      }).format(amount);
    } catch (e) {
      return amount.toFixed(2);
    }
  };


  const parseSkuMap = (raw) => {
    const map = {};
    (raw || '').split(/\r?\n/).forEach((line) => {
      const i = line.indexOf(':');
      if (i < 1) return;
      const k = line.slice(0, i).trim().toUpperCase();
      const v = line.slice(i + 1).trim().toUpperCase();
      if (k && v) map[k] = v;
    });
    return map;
  };
  const parseSizeMap = (raw) => {
    const map = {};
    (raw || '').split(/\r?\n/).forEach((line) => {
      const i = line.lastIndexOf(':');
      if (i < 1) return;
      const k = line.slice(0, i).trim().toLowerCase();
      const v = line.slice(i + 1).split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);
      if (k && v.length) map[k] = v;
    });
    return map;
  };

  /* Same order and rules as the picker's pickAddonVariant. */
  function matchItemVariant(item, spa, model) {
    const list = item.variants;
    if (!list || list.length < 2 || !spa) return null;
    const sku = (spa.sku || '').toUpperCase();
    if (sku.length >= 3) {
      for (const key of item.skuKeys) {
        if (!item.skuTests[key](sku)) continue;
        const hit = list.find((v) => v.sku && v.sku.toUpperCase() === item.skuMap[key]);
        if (hit) return hit;
      }
      for (let len = Math.min(item.prefix, sku.length); len >= 3; len--) {
        const pre = sku.slice(0, len);
        const hit = list.find((v) => v.sku && v.sku.toUpperCase().slice(0, len) === pre);
        if (hit) return hit;
      }
    }
    const size = (spa.size || '').toLowerCase();
    if (!size) return null;
    const kws = item.sizeMap[size] || size.split(/[|/,—]+/).map((t) => t.trim()).filter((t) => t.length >= 2);
    if (!kws.length) return null;
    const anyModel = model && list.some((v) => v.title.toLowerCase().includes(model));
    if (!anyModel && model && list.some((v) => /[/|]/.test(v.title))) return null;
    let best = null;
    let bestScore = 0;
    list.forEach((v) => {
      if (!v.available) return;
      const t = v.title.toLowerCase();
      const hasModel = model ? t.includes(model) : false;
      if (anyModel && !hasModel) return;
      const sizeScore = kws.reduce((a, k) => a + (t.includes(k) ? 1 : 0), 0);
      if (anyModel && sizeScore === 0) return;
      const score = sizeScore + (hasModel ? 2 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = v;
      }
    });
    return bestScore > 0 ? best : null;
  }

  customElements.whenDefined('wf-cost').then(() => {
    if (customElements.get('wf-cost-v2')) return;
    const Base = customElements.get('wf-cost');
    class WfCostV2 extends Base {
      render() {
        super.render();
        const s = this.data[this.size] || this.data[0];
        const kwh = parseFloat(s && s.kwh);
        if (!isFinite(kwh)) return;
        const save = kwh * this.days * this.rate * this.saving;
        this.out('save-month', money(save, this.currency));
        this.out('save-2yr', money(save * 24, this.currency));
        const bars = this.querySelectorAll('.rc2__bar i');
        if (bars[0]) bars[0].style.transform = 'scaleX(1)';
        if (bars[1]) bars[1].style.transform = `scaleX(${1 - this.saving})`;
      }
    }
    customElements.define('wf-cost-v2', WfCostV2);
  });

  class WfEsCard extends HTMLElement {
    connectedCallback() {
      if (this._ready) return;
      this._ready = true;
      try {
        this.map = JSON.parse(this.querySelector('[data-es-map]').textContent);
      } catch (e) {
        this.map = [];
      }
      this.value = this.dataset.esValue || 'EnergySave Bundle';
      try {
        this.spa = JSON.parse(this.querySelector('[data-es-spa]').textContent);
      } catch (e) {
        this.spa = { model: '', variants: {} };
      }
      this.model = (this.spa.model || '').length >= 3 ? this.spa.model : '';
      this.items = [...this.querySelectorAll('[data-es-item]')].map((el) => {
        let variants = [];
        try {
          variants = JSON.parse(el.querySelector('[data-item-variants]').textContent);
        } catch (e) {}
        const skuMap = parseSkuMap(el.dataset.skuMap);
        const img = el.querySelector('.rc2__im img');
        const link = el.querySelector('[data-item-link]');
        return {
          el,
          variants,
          skuMap,
          skuKeys: Object.keys(skuMap).sort((a, b) => b.length - a.length),
          /* a plain key is a prefix, as in the picker; * matches any characters (GAR4*US) */
          skuTests: Object.fromEntries(
            Object.keys(skuMap).map((k) => {
              if (k.indexOf('*') < 0) return [k, (s) => s.indexOf(k) === 0];
              const re = new RegExp('^' + k.split('*').map((p) => p.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*'));
              return [k, (s) => re.test(s)];
            })
          ),
          prefix: parseInt(el.dataset.skuPrefix, 10) || 0,
          sizeMap: parseSizeMap(el.dataset.sizeMap),
          ownIcon: el.dataset.ownIcon === '1',
          img,
          baseImg: img ? img.getAttribute('src') : null,
          link,
          baseHref: link ? link.getAttribute('href') : null,
          fit: el.querySelector('[data-item-fit]')
        };
      });
      const labels = this.querySelector('template[data-es-labels]');
      this.labels = {
        choose: labels?.content.querySelector('[data-choose]')?.textContent || '',
        chosen: labels?.content.querySelector('[data-chosen]')?.textContent || ''
      };
      this.querySelector('[data-es-choose]')?.addEventListener('click', () => this.choose());
      /* the theme dispatches variant:change without bubbling, so listen at capture phase */
      document.addEventListener(
        'variant:change',
        (e) => {
          const v = e.detail && e.detail.variant;
          if (v && v.id) this.update(Number(v.id));
        },
        true
      );
      this.update(Number(this.dataset.variant));
    }

    updateItems(id) {
      const spa = this.spa.variants && this.spa.variants[id];
      this.items.forEach((item) => {
        const v = matchItemVariant(item, spa, this.model);
        item.el.dataset.matched = v ? v.sku || v.id : '';
        if (item.img && !item.ownIcon) {
          const src = (v && v.img) || item.baseImg;
          if (src && item.img.getAttribute('src') !== src) {
            item.img.removeAttribute('srcset');
            item.img.src = src;
          }
        }
        if (item.link) item.link.setAttribute('href', v ? v.url : item.baseHref);
        if (item.fit) {
          item.fit.textContent = v ? v.title : '';
          item.fit.hidden = !v;
        }
      });
    }

    update(id) {
      if (this.items && this.items.length) this.updateItems(id);
      const entry = this.map.find((m) => m.es === id || m.std === id);
      this.hidden = !entry;
      if (!entry) return;
      this.entry = entry;
      const chosen = entry.es === id;
      const img = this.querySelector('[data-es-img]');
      if (img && entry.img && img.getAttribute('src') !== entry.img) {
        img.removeAttribute('srcset');
        img.src = entry.img;
        img.hidden = false;
      }
      const diff = this.querySelector('[data-es-diff]');
      if (diff) diff.innerHTML = entry.diff;
      this.classList.toggle('is-chosen', chosen);
      const btn = this.querySelector('[data-es-choose]');
      if (btn) btn.setAttribute('aria-pressed', String(chosen));
      const cta = this.querySelector('[data-es-cta]');
      if (cta) cta.textContent = chosen ? this.labels.chosen : this.labels.choose;
    }

    choose() {
      const inputs = [...document.querySelectorAll('.vpa__step input[data-option-position]')];
      const input = inputs.find((i) => (i.dataset.value || i.value) === this.value);
      if (input && !input.checked) {
        input.checked = true;
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }
      const target = document.querySelector('.product-info, [id^="ProductInfo-"], .product');
      if (target) target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    }
  }
  if (!customElements.get('wf-es-card')) customElements.define('wf-es-card', WfEsCard);
})();
