/* FY27 running cost v2 (sections/wave-fy27-running-cost-v2.liquid).
   <wf-cost-v2>: the <wf-cost> calculator from wave-fy27.js plus the month / two-year boxes and the rc2 bars.
   <wf-es-card>: the EnergySave card. Follows the buy box (variant:change) and shows the bundle variant that
   matches the chosen Colour + Size: its photo and the bundle - Standard price, both mapped in Liquid. */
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

    update(id) {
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
