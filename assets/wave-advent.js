/* Wave advent calendar — behaviour for sections/wave-advent-calendar.liquid
   - 3D door carousel (arrows, dots, swipe, arrow keys) and the "selected door" bar
   - live countdown, doors that end while the page is open are marked ended
   - when a locked door's start time passes (or the page came from a stale cache) the section is
     re-fetched through the Section Rendering API so its offer appears without a reload
   - "open a door early" dialog: subscribes in Klaviyo and posts the customer form in the background, success shown in place
   All times are Unix seconds rendered by Liquid in the shop's time zone. */
(function () {
  'use strict';

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var EARLY_KEY = 'wadv-early';

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmtLeft(s, dayWord) {
    if (s < 0) s = 0;
    var d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), x = Math.floor(s % 60);
    return (d > 0 ? d + (dayWord || 'd') + ' ' : '') + pad(h) + ':' + pad(m) + ':' + pad(x);
  }
  function each(list, fn) { Array.prototype.forEach.call(list, fn); }

  function copyText(value, btn, labels) {
    var done = function () {
      btn.textContent = labels.copied;
      setTimeout(function () { btn.textContent = labels.copy; }, 2000);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(value).then(done, done);
    } else {
      var ta = document.createElement('textarea');
      ta.value = value;
      ta.setAttribute('readonly', '');
      ta.style.position = 'absolute';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
      done();
    }
  }

  /* ---------------- open a door early ---------------- */
  function earlyInit(dlg, root) {
    var D = dlg.dataset;
    var form = dlg.querySelector('form');
    var wrap = dlg.querySelector('[data-wadv-early-form-wrap]');
    var ok = dlg.querySelector('[data-wadv-early-ok]');
    var door = dlg.querySelector('[data-wadv-early-door]');
    var nameIn = dlg.querySelector('[data-wadv-early-name]');
    var email = dlg.querySelector('[data-wadv-early-email]');
    var hp = dlg.querySelector('[data-wadv-early-hp]');
    var tags = dlg.querySelector('[data-wadv-early-tags]');
    var msg = dlg.querySelector('[data-wadv-early-msg]');
    var opener = null;
    if (!form || !door) return;
    form.noValidate = true;

    function say(t) { if (msg) msg.textContent = t || ''; }
    function show(success) {
      wrap.hidden = !!success;
      ok.hidden = !success;
      if (dlg.showModal) { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute('open', '');
      document.documentElement.classList.add('wadv-locked');
    }
    function open(e) {
      var n = e && e.currentTarget && e.currentTarget.getAttribute('data-door');
      opener = e && e.currentTarget;
      if (n && door.querySelector('option[value="' + +n + '"]')) door.value = String(+n);
      say('');
      show(false);
      (door.value ? nameIn : door).focus();
    }
    function close() { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); }

    dlg.addEventListener('close', function () {
      document.documentElement.classList.remove('wadv-locked');
      if (opener && opener.focus) opener.focus({ preventScroll: true });
    });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });
    each(root.querySelectorAll('[data-wadv-early-open]'), function (b) { b.addEventListener('click', open); });
    each(dlg.querySelectorAll('[data-wadv-early-close]'), function (b) { b.addEventListener('click', close); });


    var btn = form.querySelector('[type="submit"]');
    var busy = false;

    /* Klaviyo: profile details + subscribe to the single opt-in list, so no confirmation email */
    function klaviyo(first, em, n) {
      if (!D.kCo || !D.kList || !window.fetch) return Promise.resolve(false);
      var q = '?company_id=' + encodeURIComponent(D.kCo);
      var H = { 'Content-Type': 'application/json', revision: '2024-10-15' };
      var post = function (path, body) {
        return fetch('https://a.klaviyo.com/client/' + path + '/' + q, { method: 'POST', headers: H, body: JSON.stringify(body) });
      };
      return post('profiles', { data: { type: 'profile', attributes: {
          email: em, first_name: first,
          properties: { 'Advent Early Door': +n, 'Advent Early Door Date': new Date().toISOString() } } } })
        .catch(function () {})
        .then(function () {
          return post('subscriptions', { data: { type: 'subscription', attributes: {
              custom_source: 'Advent calendar - Naughty Elf',
              profile: { data: { type: 'profile', attributes: { email: em } } } },
            relationships: { list: { data: { type: 'list', id: D.kList } } } } });
        })
        .then(function (r) { return !!(r && r.ok); })
        .catch(function () { return false; });
    }

    /* Shopify: post the customer form in the background (keeps the door tag), no page change */
    function shopify() {
      if (!window.fetch || !window.FormData) return Promise.resolve(false);
      var fd = new FormData(form);
      fd.set('form_type', 'customer');
      fd.set('utf8', '✓');
      return fetch(form.getAttribute('data-shop-action') || '/contact', { method: 'POST', body: fd, credentials: 'same-origin', headers: { Accept: 'text/html' } })
        .then(function (r) { return r.ok && !/\/challenge/.test(r.url || ''); })
        .catch(function () { return false; });
    }

    function success(n, em) {
      var t = ok.querySelector('[data-wadv-early-ok-text]');
      if (t) t.textContent = (t.getAttribute('data-t') || '').replace('{n}', n).replace('{email}', em);
      show(true);
      ok.focus();
    }

    /* never wait forever: anything slower than 15s, or that fails, counts as not sent */
    function within(p) {
      return Promise.race([
        Promise.resolve(p).catch(function () { return false; }),
        new Promise(function (r) { setTimeout(function () { r(false); }, 15000); })
      ]);
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy) return;
      var n = door.value;
      var first = (nameIn.value || '').trim().replace(/\s+/g, ' ');
      var em = (email.value || '').trim();
      if (hp && hp.value) return;
      if (!n) { say(D.lDoor); door.focus(); return; }
      if (!first) { say(D.lName); nameIn.focus(); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) { say(D.lEmail); email.focus(); return; }
      nameIn.value = first;
      if (tags) tags.value = (tags.getAttribute('data-base') || '') + ',advent-early-door-' + n;
      busy = true;
      if (btn) btn.disabled = true;
      say(D.lSending);
      Promise.all([within(klaviyo(first, em, n)), within(shopify())]).then(function (r) {
        busy = false;
        if (btn) btn.disabled = false;
        if (r[0] || r[1]) { say(''); success(+n, em); form.reset(); }
        else { say(D.lFail || 'Something went wrong. Please try again.'); if (btn) btn.focus(); }
      });
    });

    /* back from Shopify after a successful post */
    var saved = null;
    try { saved = JSON.parse(sessionStorage.getItem(EARLY_KEY) || 'null'); } catch (err) {}
    if (saved && /[?&]customer_posted=true/.test(location.search)) {
      try { sessionStorage.removeItem(EARLY_KEY); } catch (err) {}
      var t = ok.querySelector('[data-wadv-early-ok-text]');
      if (t) t.textContent = (t.getAttribute('data-t') || '').replace('{n}', saved.n).replace('{email}', saved.email);
      var signOk = root.querySelector('[data-wadv-signup-ok]');
      if (signOk) signOk.hidden = true;
      setTimeout(function () { show(true); ok.focus(); }, 300);
    } else if (dlg.hasAttribute('data-has-errors')) {
      setTimeout(function () { show(false); }, 300);
    } else if (location.hash === '#unlock-early') {
      setTimeout(open, 400);
    }
  }

  /* ---------------- calendar ---------------- */
  function init(root) {
    if (!root || root._wadv) return;
    root._wadv = true;

    var L = root.dataset;
    var OFF = +(L.offset || 0) || 0;
    var preview = OFF !== 0 || L.preview === 'true';
    function nowS() { return Date.now() / 1000 + OFF; }

    var labels = { copy: L.lCopy || 'Copy', copied: L.lCopied || 'Copied' };
    var cards = Array.prototype.slice.call(root.querySelectorAll('[data-wadv-card]'));
    var dots = Array.prototype.slice.call(root.querySelectorAll('[data-wadv-dot]'));
    var track = root.querySelector('[data-wadv-track]');
    var stage = root.querySelector('[data-wadv-stage]');
    var cdl = root.querySelector('[data-wadv-cdl]');
    var cdv = root.querySelector('[data-wadv-cd]');
    var bar = {
      k: root.querySelector('[data-wadv-bar-k]'),
      t: root.querySelector('[data-wadv-bar-title]'),
      l: root.querySelector('[data-wadv-bar-line]'),
      code: root.querySelector('[data-wadv-codes]'),
      c1l: root.querySelector('[data-wadv-c1-l]'),
      c2: root.querySelector('[data-wadv-c2]'),
      c2l: root.querySelector('[data-wadv-c2-l]'),
      code2V: root.querySelector('[data-wadv-code2-v]'),
      copy2: root.querySelector('[data-wadv-copy2]'),
      codeV: root.querySelector('[data-wadv-code-v]'),
      copy: root.querySelector('[data-wadv-copy]'),
      cta: root.querySelector('[data-wadv-bar-cta]'),
      today: root.querySelector('[data-wadv-today]'),
      early: root.querySelector('.wadv-bar [data-wadv-early-open]')
    };
    var none = root.querySelector('[data-wadv-panel-none]');
    var noneText = root.querySelector('[data-wadv-none-text]');
    var dlg = root.querySelector('[data-wadv-early]');
    if (dlg) earlyInit(dlg, root);
    if (!cards.length || !track) return;

    var cur = Math.max(1, Math.min(cards.length, parseInt(L.cur, 10) || 1));
    var sel = cur;
    var m = /^#door-(\d+)$/.exec(location.hash || '');
    if (m) cards.forEach(function (c, i) { if (+c.dataset.num === +m[1]) sel = i + 1; });

    root.classList.add('is-js');
    var prev = root.querySelector('[data-wadv-prev]');
    var next = root.querySelector('[data-wadv-next]');
    if (prev) prev.hidden = false;
    if (next) next.hidden = false;
    var dotsWrap = root.querySelector('[data-wadv-dots]');
    if (dotsWrap && L.dots !== 'false') dotsWrap.hidden = false;

    function phone() { return window.innerWidth <= 640; }
    function n2(c) { return pad(+c.dataset.num); }

    function layout() {
      var ph = phone(), maxA = ph ? 2 : 4;
      cards.forEach(function (c, i) {
        var off = i + 1 - sel, a = Math.abs(off), sign = off < 0 ? -1 : 1;
        var x = a === 0 ? 0 : sign * ((ph ? 150 : 230) + (a - 1) * (ph ? 64 : 120));
        var rot = a === 0 ? 0 : -sign * Math.min(40, 28 + a * 4);
        var z = a === 0 ? 0 : -(ph ? 140 : 160) - a * 70;
        var sc = a === 0 ? 1 : 0.82;
        if (a > maxA) { c.setAttribute('data-far', ''); c.tabIndex = -1; }
        else { c.removeAttribute('data-far'); c.tabIndex = a === 0 ? 0 : -1; }
        c.style.transform = 'translateX(' + x + 'px) translateZ(' + z + 'px) rotateY(' + rot + 'deg) scale(' + sc + ')';
        c.style.setProperty('--wadv-dim', a === 0 ? 1 : Math.max(0.25, 1 - a * 0.2));
        c.style.zIndex = 40 - a;
        c.setAttribute('aria-current', a === 0 ? 'true' : 'false');
      });
      dots.forEach(function (d, i) {
        d.setAttribute('aria-current', i + 1 === sel ? 'true' : 'false');
        d.setAttribute('data-state', cards[i].dataset.state);
      });
      if (prev) prev.disabled = sel <= 1;
      if (next) next.disabled = sel >= cards.length;
    }

    function doneText(c) {
      return c.hasAttribute('data-running') && nowS() <= +c.dataset.end ? L.lBarClosed || '' : L.lBarDone || '';
    }

    function fill() {
      var c = cards[sel - 1], st = c.dataset.state;
      var stLabel = st === 'open' ? L.lOpen : st === 'done' ? L.lDone : L.lLocked;
      bar.k.textContent = (L.lDoor || 'Door') + ' ' + n2(c) + ' · ' + stLabel;
      var early = st === 'locked' && !!dlg;
      var lockedText = early ? L.lBarEarly || L.lBarLocked || '' : L.lBarLocked || '';
      if (st === 'locked') {
        bar.t.textContent = (L.lLockedTitle || 'Opens') + ' ' + c.dataset.opens;
        bar.l.textContent = lockedText;
      } else {
        bar.t.textContent = c.dataset.title || '';
        bar.l.textContent = st === 'done' ? (c.dataset.line ? c.dataset.line + '. ' : '') + doneText(c) : c.dataset.line || '';
      }
      if (bar.code) bar.code.hidden = true;
      bar.cta.hidden = !c.dataset.panel;
      if (c.dataset.panel) bar.cta.setAttribute('href', '#' + c.dataset.panel);
      bar.today.hidden = sel === cur;
      if (bar.early) { bar.early.hidden = !early; bar.early.setAttribute('data-door', c.dataset.num); }

      var shown = false;
      each(root.querySelectorAll('[data-wadv-panel]'), function (p) {
        var on = +p.getAttribute('data-wadv-panel') === +c.dataset.num;
        p.hidden = !on;
        if (on) shown = true;
      });
      if (none) {
        none.hidden = shown;
        if (noneText) noneText.textContent = st === 'done' ? (c.dataset.title ? c.dataset.title + '. ' : '') + doneText(c) : st === 'open' ? (c.dataset.line || '') : lockedText;
      }
      tick();
    }

    function go(n, focus) {
      n = Math.max(1, Math.min(cards.length, n));
      if (n === sel && !focus) return;
      sel = n;
      layout();
      fill();
      if (focus) cards[sel - 1].focus({ preventScroll: true });
    }

    cards.forEach(function (c, i) {
      c.addEventListener('click', function () {
        if (sel !== i + 1) { go(i + 1); return; }
        if (c.dataset.panel) {
          var p = document.getElementById(c.dataset.panel);
          if (p) p.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
        }
      });
    });
    dots.forEach(function (d, i) { d.addEventListener('click', function () { go(i + 1); }); });
    if (prev) prev.addEventListener('click', function () { go(sel - 1); });
    if (next) next.addEventListener('click', function () { go(sel + 1); });
    bar.today.addEventListener('click', function () { go(cur, true); });
    if (bar.copy) bar.copy.addEventListener('click', function () { copyText(bar.codeV.textContent, bar.copy, labels); });
    if (bar.copy2) bar.copy2.addEventListener('click', function () { copyText(bar.code2V.textContent, bar.copy2, labels); });
    each(root.querySelectorAll('[data-wadv-copy-v]'), function (b) {
      b.addEventListener('click', function () { copyText(b.getAttribute('data-wadv-copy-v'), b, labels); });
    });
    stage.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(sel - 1, true); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); go(sel + 1, true); }
    });

    var x0 = null, y0 = null;
    track.addEventListener('pointerdown', function (e) { x0 = e.clientX; y0 = e.clientY; }, { passive: true });
    track.addEventListener('pointerup', function (e) {
      if (x0 == null) return;
      var dx = e.clientX - x0, dy = e.clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(sel + (dx < 0 ? 1 : -1));
    }, { passive: true });
    track.addEventListener('pointercancel', function () { x0 = null; });

    var lastW = window.innerWidth;
    window.addEventListener('resize', function () {
      if (window.innerWidth !== lastW) { lastW = window.innerWidth; layout(); }
    });

    /* a door that ends while the page is open */
    function markEnded(c) {
      c.dataset.state = 'done';
      if (nowS() <= +c.dataset.end) c.setAttribute('data-running', '');
      var tag = c.querySelector('[data-wadv-tag]');
      if (tag) tag.textContent = L.lDone;
      var p = c.dataset.panel && document.getElementById(c.dataset.panel);
      if (p) {
        p.classList.add('is-ended');
        var b = p.querySelector('[data-wadv-pstate]');
        if (b) b.textContent = L.lDone;
        var note = p.querySelector('[data-wadv-ended-note]');
        if (note) { note.textContent = doneText(c); note.hidden = false; }
      }
    }

    /* a door that should be open: fetch the section again so its offer is rendered by Shopify */
    var fetching = false, tries = 0, lastFetch = 0;
    function refresh() {
      if (preview || fetching || tries > 20 || Date.now() - lastFetch < 30000) return;
      fetching = true;
      tries++;
      lastFetch = Date.now();
      var url = location.pathname + '?section_id=' + encodeURIComponent(L.section) + '&wadv=' + Math.floor(Date.now() / 60000);
      fetch(url, { credentials: 'same-origin', cache: 'no-store' })
        .then(function (r) { return r.ok ? r.text() : ''; })
        .then(function (html) {
          fetching = false;
          if (!html) return;
          var fresh = new DOMParser().parseFromString(html, 'text/html').querySelector('[data-wadv]');
          if (!fresh) return;
          var count = function (el) { return el.querySelectorAll('[data-wadv-card][data-state=open],[data-wadv-card][data-state=done]').length; };
          if (count(fresh) > count(root)) {
            root.replaceWith(fresh);
            stop();
            init(fresh);
          }
        })
        .catch(function () { fetching = false; });
    }

    function tick() {
      var t = nowS();
      cards.forEach(function (c2) {
        if (c2.dataset.state === 'open' && t > +c2.dataset.end + 1) {
          markEnded(c2);
          if (sel === cards.indexOf(c2) + 1) fill();
        }
        if (c2.dataset.state === 'locked' && t >= +c2.dataset.start + 2) refresh();
      });

      var c = cards[sel - 1], txt = '', left = 0;
      if (c.dataset.state === 'open') { txt = L.lEnds; left = +c.dataset.end - t; }
      else if (c.dataset.state === 'locked') { txt = L.lOpens; left = +c.dataset.start - t; }
      else {
        var nx = null;
        for (var i = 0; i < cards.length; i++) { if (cards[i].dataset.state !== 'done') { nx = cards[i]; break; } }
        if (nx) { c = nx; txt = nx.dataset.state === 'open' ? L.lEnds : L.lOpens; left = (nx.dataset.state === 'open' ? +nx.dataset.end : +nx.dataset.start) - t; }
      }
      if (cdl && cdv) {
        if (txt) { cdl.textContent = txt.replace('{n}', +c.dataset.num); cdv.textContent = fmtLeft(left, L.lDay); }
        else { cdl.textContent = L.lOver || ''; cdv.textContent = ''; }
      }
      each(root.querySelectorAll('[data-wadv-cdto]'), function (el) {
        el.textContent = fmtLeft(+el.getAttribute('data-wadv-cdto') - t, L.lDay);
      });
    }

    var timer = setInterval(function () { if (!document.hidden) tick(); }, 1000);
    function stop() { clearInterval(timer); }

    layout();
    fill();
  }

  function boot() { each(document.querySelectorAll('[data-wadv]'), init); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  document.addEventListener('shopify:section:load', boot);
})();
