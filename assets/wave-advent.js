/* Wave advent calendar — behaviour for sections/wave-advent-calendar.liquid
   - 3D door carousel (arrows, dots, swipe, arrow keys) and the "selected door" bar
   - live countdown, doors that end while the page is open are marked ended
   - when a locked door's start time passes (or the page came from a stale cache) the section is
     re-fetched through the Section Rendering API so its offer appears without a reload
   - "open a door early" dialog posting Shopify's customer form with door tags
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

  /* ---------------- open a door early (naughty elf) ----------------
     mode page/both: the door's offer (base64 JSON in script[data-wadv-early-data]) opens on the page.
     mode email: the page only collects the details; a Shopify Flow / Klaviyo flow sends the offer.
     One door per browser, remembered in localStorage under data-key (section + start date). */
  function decode(b64) {
    try {
      var bin = atob(b64.trim()), bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch (e) { return null; }
  }
  function store(key, val) {
    try { if (val == null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }
  function load(key) {
    try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; }
  }

  function earlyInit(dlg, root, api) {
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
    var see = dlg.querySelector('[data-wadv-early-see]');
    var mode = D.mode || 'email';
    var onPage = mode === 'page' || mode === 'both';
    var key = D.key || 'wadv-early';
    var opener = null;
    if (!form || !door) return { used: function () { return null; } };
    form.noValidate = true;

    function say(t) { if (msg) msg.textContent = t || ''; }
    function show(success) {
      wrap.hidden = !!success;
      ok.hidden = !success;
      if (dlg.showModal) { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute('open', '');
      document.documentElement.classList.add('wadv-locked');
    }
    function open(e) {
      if (used()) return;
      var n = e && e.currentTarget && e.currentTarget.getAttribute('data-door');
      opener = e && e.currentTarget;
      if (n && door.querySelector('option[value="' + +n + '"]')) door.value = String(+n);
      say('');
      show(false);
      (door.value ? nameIn : door).focus();
    }
    function close() { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); }
    function used() { var u = load(key); return u && u.n ? u : null; }

    /* hide every "open early" control once this browser has used its door */
    function markUsed(u) {
      each(root.querySelectorAll('[data-wadv-early-open]'), function (b) {
        if (b.classList.contains('wadv-naughty__btn')) b.hidden = true;
      });
      var note = root.querySelector('[data-wadv-early-used]');
      if (note) { note.textContent = (note.getAttribute('data-t') || '').replace('{n}', u.n); note.hidden = false; }
    }

    dlg.addEventListener('close', function () {
      document.documentElement.classList.remove('wadv-locked');
      if (opener && opener.focus) opener.focus({ preventScroll: true });
    });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });
    each(root.querySelectorAll('[data-wadv-early-open]'), function (b) { b.addEventListener('click', open); });
    each(dlg.querySelectorAll('[data-wadv-early-close]'), function (b) { b.addEventListener('click', close); });
    if (see) see.addEventListener('click', function () {
      var u = used();
      if (u && onPage) setTimeout(function () { api.go(u.n, true); }, 50);
    });

    form.addEventListener('submit', function (e) {
      var n = door.value;
      var first = (nameIn.value || '').trim().replace(/\s+/g, ' ');
      var em = (email.value || '').trim();
      if (hp && hp.value) { e.preventDefault(); return; }
      if (!n) { e.preventDefault(); say(D.lDoor); door.focus(); return; }
      if (!first) { e.preventDefault(); say(D.lName); nameIn.focus(); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) { e.preventDefault(); say(D.lEmail); email.focus(); return; }
      nameIn.value = first;
      if (tags) tags.value = (tags.getAttribute('data-base') || '') + ',' + (D.prefix || 'advent-early-door-') + n;
      try { sessionStorage.setItem(EARLY_KEY, JSON.stringify({ n: +n, email: em, key: key })); } catch (err) {}
      say(D.lSending);
      /* the browser posts Shopify's customer form for real, so Shopify's own spam check can run */
    });

    /* back from Shopify after a successful post: remember the door for this browser */
    var pending = null;
    try { pending = JSON.parse(sessionStorage.getItem(EARLY_KEY) || 'null'); } catch (err) {}
    var justDone = false;
    if (pending && pending.key === key && /[?&]customer_posted=true/.test(location.search)) {
      try { sessionStorage.removeItem(EARLY_KEY); } catch (err) {}
      store(key, { n: pending.n });
      justDone = true;
      var t = ok.querySelector('[data-wadv-early-ok-text]');
      if (t) t.textContent = (t.getAttribute('data-t') || '').replace('{n}', pending.n).replace('{email}', pending.email);
      var signOk = root.querySelector('[data-wadv-signup-ok]');
      if (signOk) signOk.hidden = true;
    }

    var u = used();
    if (u) {
      markUsed(u);
      if (onPage) api.unlock(u.n);
    }
    if (justDone) setTimeout(function () { show(true); ok.focus(); }, 300);
    else if (!u && location.hash === '#unlock-early') setTimeout(open, 400);

    return { used: used };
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
      code: root.querySelector('[data-wadv-code]'),
      codeV: root.querySelector('[data-wadv-code-v]'),
      copy: root.querySelector('[data-wadv-copy]'),
      cta: root.querySelector('[data-wadv-bar-cta]'),
      today: root.querySelector('[data-wadv-today]'),
      early: root.querySelector('.wadv-bar [data-wadv-early-open]')
    };
    var none = root.querySelector('[data-wadv-panel-none]');
    var noneText = root.querySelector('[data-wadv-none-text]');
    var dlg = root.querySelector('[data-wadv-early]');
    var earlyApi = null;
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
        d.toggleAttribute('data-past', cards[i].hasAttribute('data-past') || cards[i].hasAttribute('data-early-open'));
      });
      if (prev) prev.disabled = sel <= 1;
      if (next) next.disabled = sel >= cards.length;
    }

    function doneText(c) {
      return c.hasAttribute('data-running') && nowS() <= +c.dataset.end ? L.lBarClosed || '' : L.lBarDone || '';
    }

    function fill() {
      var c = cards[sel - 1], st = c.dataset.state;
      var stLabel = st === 'done' ? L.lDone : st === 'locked' ? L.lLocked
        : c.hasAttribute('data-early-open') ? L.lEarlyBadge : c.hasAttribute('data-past') ? L.lStill : L.lOpen;
      bar.k.textContent = (L.lDoor || 'Door') + ' ' + n2(c) + ' · ' + stLabel;
      var early = st === 'locked' && c.hasAttribute('data-early') && !!dlg && !(earlyApi && earlyApi.used());
      var lockedText = early ? L.lBarEarly || L.lBarLocked || '' : L.lBarLocked || '';
      if (st === 'locked') {
        bar.t.textContent = (L.lLockedTitle || 'Opens') + ' ' + c.dataset.opens;
        bar.l.textContent = lockedText;
      } else {
        bar.t.textContent = c.dataset.title || '';
        bar.l.textContent = st === 'done' ? (c.dataset.line ? c.dataset.line + '. ' : '') + doneText(c) : c.dataset.line || '';
      }
      var code = st === 'open' ? c.dataset.code : '';
      bar.code.hidden = !code;
      if (code) { bar.codeV.textContent = code; bar.copy.textContent = labels.copy; }
      bar.cta.hidden = !(st === 'open' && c.dataset.panel);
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
    bar.copy.addEventListener('click', function () { copyText(bar.codeV.textContent, bar.copy, labels); });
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
          var count = function (el) { return el.querySelectorAll('[data-wadv-card][data-state=open]:not([data-early-open]),[data-wadv-card][data-state=done]').length; };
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
      if (c.dataset.state === 'open') {
        /* past doors stay open for days: point at the next door to open instead, if one is coming */
        var nxt = null;
        for (var j = 0; j < cards.length; j++) { if (cards[j].dataset.state === 'locked' || +cards[j].dataset.start > t) { nxt = cards[j]; break; } }
        if (nxt && +nxt.dataset.start < +c.dataset.end) { c = nxt; txt = L.lOpens; left = +nxt.dataset.start - t; }
        else { txt = L.lEnds; left = +c.dataset.end - t; }
      }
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

    /* a door the naughty elf opened early for this browser */
    function unlock(n) {
      var c = null;
      cards.forEach(function (x) { if (+x.dataset.num === +n) c = x; });
      var src = root.querySelector('[data-wadv-early-data="' + +n + '"]');
      if (!c || !src || c.dataset.state !== 'locked') return;
      var d = decode(src.textContent);
      if (!d) return;
      var holder = document.createElement('div');
      holder.innerHTML = d.p;
      var panel = holder.firstElementChild;
      var sec = root.querySelector('#wadv-offer');
      if (panel && sec) {
        panel.hidden = true;
        sec.insertBefore(panel, none || null);
        each(panel.querySelectorAll('[data-wadv-copy-v]'), function (b) {
          b.addEventListener('click', function () { copyText(b.getAttribute('data-wadv-copy-v'), b, labels); });
        });
        c.dataset.panel = panel.id;
      }
      c.dataset.state = 'open';
      c.setAttribute('data-early-open', '');
      c.dataset.title = d.t || '';
      c.dataset.line = d.l || '';
      if (d.c) c.dataset.code = d.c;
      var tag = c.querySelector('[data-wadv-tag]');
      if (tag) tag.textContent = L.lEarlyBadge || '';
      var body = c.querySelector('.wadv-card__b');
      if (body) {
        body.innerHTML = '';
        var bt = document.createElement('b'); bt.textContent = d.t || ''; body.appendChild(bt);
        if (d.l) { var bl = document.createElement('span'); bl.textContent = d.l; body.appendChild(bl); }
      }
      c.setAttribute('aria-label', (L.lDoor || 'Door') + ' ' + n + ', ' + (L.lEarlyBadge || ''));
    }

    if (dlg) earlyApi = earlyInit(dlg, root, { unlock: unlock, go: function (n, f) { go(+n, f); fill(); } });

    layout();
    fill();
  }

  function boot() { each(document.querySelectorAll('[data-wadv]'), init); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  document.addEventListener('shopify:section:load', boot);
})();
