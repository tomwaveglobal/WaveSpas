/* FY27 Save two ways (sections/wave-fy27-save-two-ways.liquid).
   <wf-save2> fills in the numbers for the variant in the buy box and follows variant:change:
     - monthly running cost, Standard vs EnergySave (the running cost v2 calculator at its default use);
     - the Ready by warm-up saving (the FY27 app section's maths, kept identical on purpose);
     - the price note ("Price for the 4 Person size.") and the small print.
   The EnergySave card itself is <wf-es-card> from wave-fy27-running-cost-v2.js (photo, price, items, Choose). */
(() => {
  if (customElements.get('wf-save2')) return;
  const RISE = 30, FROM = 10, TO = 40, NIGHTS = 4, NIGHT_LOSS = 2;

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

  class WfSave2 extends HTMLElement {
    connectedCallback() {
      if (this._ready) return;
      this._ready = true;
      try {
        this.data = JSON.parse(this.querySelector('script[data-sv2]').textContent);
      } catch (e) {
        return;
      }
      try {
        this.esMap = JSON.parse(this.querySelector('[data-es-map]')?.textContent || '[]');
      } catch (e) {
        this.esMap = [];
      }
      this.section = this.closest('.wf__inner') || this;
      this.variant = this.byId(this.data.current) || this.data.variants[0];
      this.render();
      document.addEventListener(
        'variant:change',
        (e) => {
          const v = e.detail && e.detail.variant;
          const mine = v && this.byId(v.id);
          if (mine) {
            this.variant = mine;
            this.render();
          }
        },
        true
      );
    }

    byId(id) {
      return this.data.variants.find((v) => String(v.id) === String(id));
    }

    put(key, text) {
      this.section.querySelectorAll(`[data-sv2="${key}"]`).forEach((el) => {
        el.textContent = text;
      });
    }

    rate(v) {
      const u = this.data.unit;
      return u === 'p' || u === 'c' || u === '¢' ? `${+(+v).toFixed(2)}${u}` : String(v);
    }

    windowHours() {
      const m = /(\d{1,2})(?::(\d{2}))?\D+(\d{1,2})(?::(\d{2}))?/.exec(this.data.window || '');
      if (!m) return 0;
      const a = +m[1] + (+m[2] || 0) / 60, b = +m[3] + (+m[4] || 0) / 60;
      return (b - a + 24) % 24;
    }

    render() {
      const d = this.data, v = this.variant || {};
      const cur = d.currency;
      const rate = +d.rate / 100;

      /* running cost: kWh a day × days × rate; EnergySave takes the saving off */
      const kwh = +v.kwh || 0;
      const saving = (+d.saving || 0) / 100;
      const std = kwh * (+d.days || 0) * rate;
      const es = std * (1 - saving);
      const month = this.querySelector('[data-sv2-month]');
      if (month) month.hidden = !(std > 0);
      this.put('std-month', money(std, cur));
      this.put('es-month', money(es, cur));
      this.put('save-year', money((std - es) * 12, cur));

      /* Ready by: one 10 → 40 °C warm-up, standard rate vs mostly cheap rate over 4 nights */
      const hrs = this.windowHours();
      const gain = Math.max(0, (+v.hr || 0) * hrs - NIGHT_LOSS);
      const off = d.offpeak == null ? NaN : +d.offpeak / 100;
      const litres = +v.l || 0;
      const okay = litres > 0 && rate > 0 && off >= 0 && off < rate && hrs > 0;
      let rbStd = 0, rbEco = 0;
      if (okay) {
        const wkwh = (litres * 4.186 * RISE) / 3600;
        const share = Math.min(RISE, NIGHTS * gain) / RISE;
        rbStd = wkwh * rate;
        rbEco = wkwh * (share * off + (1 - share) * rate);
        const pct = Math.min(99, Math.max(1, Math.round((1 - rbEco / rbStd) * 100)));
        this.put('pct', pct + '%');
      }
      this.querySelectorAll('[data-rb-save]').forEach((el) => {
        el.hidden = !okay;
      });
      const two = (n) => d.sym + n.toFixed(2);
      const rbText = this.querySelector('[data-sv2-rbtext]');
      if (rbText) {
        let t = rbText.dataset.text || '';
        if (okay) {
          t = t.replace(/\[eco\]/g, '\u0000eco\u0000').replace(/\[std\]/g, two(rbStd));
          const [before, after] = t.split('\u0000eco\u0000');
          rbText.textContent = '';
          if (after !== undefined) {
            const b = document.createElement('b');
            b.textContent = two(rbEco);
            rbText.append(before, b, after.replace(/\u0000eco\u0000/g, two(rbEco)));
          } else {
            rbText.textContent = before;
          }
        } else {
          /* no saving to show: drop the sentence that carries the figures */
          rbText.textContent = /\[(eco|std)\]/.test(t) ? t.replace(/^[^.]*\[(?:eco|std)\][^.]*\.\s*/, '') : t;
        }
      }

      /* price note: names the size, only when sizes are priced differently */
      const note = this.querySelector('[data-sv2-note]');
      if (note) {
        const prices = new Set(this.esMap.map((m) => m.cents));
        const entry = this.esMap.find((m) => String(m.es) === String(v.id) || String(m.std) === String(v.id));
        note.hidden = !(entry && prices.size > 1 && v.size);
        note.textContent = (note.dataset.text || '').replace(/\[size\]/g, v.size || '');
      }

      /* small print */
      const basis = this.section.querySelector('[data-sv2-basis]');
      if (basis) {
        let t = d.basis || '';
        if (!okay) t = t.replace(/\s*[^.]*\[(?:offpeak|litres|window)\][^.]*\.?/g, '');
        const vol = d.us ? `${Math.round(litres / 3.785)} gallons` : `${litres} litres`;
        basis.textContent = t
          .replace(/\[kwh\]/g, String(kwh))
          .replace(/\[days\]/g, String(d.days))
          .replace(/\[rate\]/g, this.rate(d.rate))
          .replace(/\[offpeak\]/g, d.offpeak == null ? '' : this.rate(d.offpeak))
          .replace(/\[litres\]/g, vol)
          .replace(/\[window\]/g, d.window || '')
          .replace(/\[saving\]/g, `${d.saving}%`)
          .trim();
        basis.hidden = !basis.textContent;
      }
    }
  }
  customElements.define('wf-save2', WfSave2);
})();
