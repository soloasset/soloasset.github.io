/* Ballroom Events Co site script: phone menu, "My quote" basket, sticky phone bar, quote flow (sends to /api/quote).
   The basket lives in this browser (localStorage) until the request is sent. Quote answers, the contact details included
   (round 1 A11), are kept for this tab only (sessionStorage) until the form is sent, so reload and Back never lose them.
   Round 1 fixes (Audits/rebuild/round-1/fix-list.md): one floor wrap per quote, and a bundle that holds a wrap counts as that wrap
   (A4); bundle buttons go straight to the quote (A5); the quote's Most popular suggestion is never saved until chosen (A1).
   Round 2 fixes (Audits/rebuild/round-2/fix-list.md): a link is applied once, then removed from the address (A1); a bundle goes
   only when a wrap size is picked (A2); the small sign is $0 next to the medium wrap (A3); a service with nothing picked yet is
   a basket item of its own (A7); a custom shape is "Price on request" (A8); the 503 fallback survives a reload (A11).
   Round 3 fixes (Audits/rebuild/round-3/fix-list.md): one message at a time (A4); the overlap note sits under the ticked item (A2, A19);
   the same items as a bundle offer a switch (A3); a bundle that holds the small sign has used it (A16, A17); the button text is never
   rewritten while it is pressed (A15); "Added. Review my quote" (A10); the bar hides on bundle cards and shows the basket at once (A12, A13). */
(function () {
  'use strict';
  var KEY = 'bec_quote_v1', AKEY = 'bec_answers_v1', SKEY = 'bec_sent_v1', FKEY = 'bec_flash_v1';
  var FLASH_MS = 3000;
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || { items: [] }; } catch (e) { return { items: [] }; } }
  function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* private mode: the quote page still works from the link */ } }
  var state = load();
  if (!state.items) state.items = [];
  /* Round 5 D1: a gallery tile once wrote an "Example photo" item with no price into the quote; visitors who hit it are cleaned up */
  (function () {
    var n = state.items.length;
    state.items = state.items.filter(function (i) { return !(i && i.price == null && i.from == null && /^Example/.test(i.label || '')); });
    if (state.items.length !== n) save(state);
  })();
  var PRICE_ON_REQUEST = 'Price on request';   /* facts.json wording.price_on_request (round 1 A16) */
  /* Round 2 A3: the small sign that comes free with the medium wrap (written in by build-all.py from facts.json) */
  var FREE = {"sign": "welcome-signs-sign-small", "opt": "sign-small", "with": ["floor-wraps-medium"], "bundles": ["wrap-sign-sparks", "grand-entrance"], "line": "included with the medium wrap", "hint": "The medium wrap already includes a small sign.", "off": "The small sign is included only with the medium wrap. It is now $147."};
  function freeIn(items) { return items.some(function (i) { return FREE.with.indexOf(i.id) > -1; }); }
  function basketPrices(items) {   /* the basket with the free sign at $0 (header, bar) */
    var fr = freeIn(items);
    return items.map(function (i) { return fr && i.id === FREE.sign ? { price: 0 } : i; });
  }
  function money(n) { return '$' + Math.round(n).toLocaleString('en-CA'); }
  function money2(n) { return '$' + Number(n).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }   /* the quotation totals: "$181.61" */
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  /* Totals never hide an unpriced item (round 3 C7, F11): "from" items (a size to confirm) add their lowest price */
  function total(items) {
    var t = 0, open = 0, from = 0;
    items.forEach(function (i) { if (typeof i.price === 'number') t += i.price; else if (typeof i.from === 'number') { t += i.from; from++; } else open++; });
    return { sum: t, open: open, from: from };
  }
  function priceLong(tt) {
    if (!tt.sum) return PRICE_ON_REQUEST;
    if (tt.open) return 'from ' + money(tt.sum) + ' + items with ' + PRICE_ON_REQUEST.toLowerCase();
    return (tt.from ? 'from ' : '') + money(tt.sum) + ' before HST';
  }
  function priceShort(tt) {
    if (!tt.sum) return PRICE_ON_REQUEST;
    return (tt.from && !tt.open ? 'from ' : '') + money(tt.sum) + (tt.open ? ' + on request' : '');
  }
  function setLabel(el, v) { if (el && el.textContent !== v) el.textContent = v; }   /* round 3 A15: never replace a text node that did not change */
  function cut(el) { return !!el && el.offsetParent !== null && el.scrollWidth > el.clientWidth + 1; }
  /* One floor wrap per quote: a wrap size and a bundle that holds a wrap replace each other (round 1 A4) */
  function wrapish(i) { return i.kind === 'wrap' || i.kind === 'bundle' || i.service === 'floor-wraps' || i.service === 'bundle'; }

  /* Phone menu: closes on Escape, on a link tap, on a tap on the dimmed page, and when focus leaves it */
  var mb = document.querySelector('.menu-btn'), mn = document.getElementById('mnav'), scrim = null;
  if (mb && mn) {
    var closeMenu = function (focusBtn) {
      mn.hidden = true; mb.setAttribute('aria-expanded', 'false'); mb.querySelector('.mb-t').textContent = 'Menu'; document.documentElement.style.overflow = '';
      if (scrim) scrim.hidden = true;
      if (focusBtn) mb.focus();
    };
    mb.addEventListener('click', function () {
      var open = mb.getAttribute('aria-expanded') === 'true';
      if (open) { closeMenu(false); return; }
      mb.setAttribute('aria-expanded', 'true'); mn.hidden = false; mb.querySelector('.mb-t').textContent = 'Close';
      if (!scrim) {   /* round 1 C13: a 40% Ink scrim under the menu; a tap on it closes the menu */
        scrim = document.createElement('div'); scrim.className = 'scrim'; scrim.setAttribute('aria-hidden', 'true');
        scrim.addEventListener('click', function () { closeMenu(false); });
        document.body.appendChild(scrim);
      }
      scrim.hidden = false;
      if (mn.getBoundingClientRect().bottom <= window.innerHeight) document.documentElement.style.overflow = 'hidden';  /* only when the whole menu fits (zoom, short screens) */
    });
    window.addEventListener('resize', function () { if (!mn.hidden && getComputedStyle(mb).display === 'none') closeMenu(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !mn.hidden) closeMenu(true); });
    mn.addEventListener('click', function (e) { if (e.target.closest('a')) closeMenu(false); });
    mn.addEventListener('focusout', function (e) { if (e.relatedTarget && !mn.contains(e.relatedTarget) && e.relatedTarget !== mb) closeMenu(false); });
  }

  /* Sticky phone bar: one line + one button; the page keeps room for it, and focus never hides under it */
  var bar = document.querySelector('.bar'), flash = null, headFlash = '';
  var setOff = function () {};
  function fitBar() {
    if (!bar) return;
    var shown = getComputedStyle(bar).display !== 'none';
    var h = shown ? bar.offsetHeight : 0;
    document.body.style.paddingBottom = shown ? (h + 8) + 'px' : '';
    document.documentElement.style.scrollPaddingBottom = shown ? (h + 16) + 'px' : '';
  }
  /* Below 360 px the bar shows its short forms (one line, short button; the CSS hides the second line).
     From 360 px the long forms show, unless they would be cut: then the short forms too (round 3 F3; round 2 C5: 400 -> 360). */
  var narrow = window.matchMedia ? window.matchMedia('(max-width:359px)') : { matches: false };
  /* Round 2 C5: while the bundle section is on screen (and nothing is in the quote yet) the bar offers the Most popular card */
  var lead = document.querySelector('#bundles .bundle.featured'), leadOn = false, cardsOn = false;
  /* Header button: "My quote (2)" once something is in the quote (round 1 C4: the count only, so the nav never moves);
     "Swapped to ..." for 3 seconds after a swap (A4) */
  var headBtn = document.querySelector('.top .btn.sm');
  function paintHead() {
    if (!headBtn) return;
    var bt = headBtn.querySelector('.bt'); if (!bt) return;
    var n = state.items.length;
    bt.textContent = headFlash || (n ? 'My quote (' + n + ')' : 'Get a quote');
    headBtn.classList.toggle('has-items', n > 0 && !headFlash);
    headBtn.setAttribute('href', '/quote');
  }
  var lastMsg = null;
  /* Round 4 P1: a service page's hero pill would put its option in the quote and silently replace what is there (a Small wrap
     becoming the Medium). Once the quote holds that service (for floor wraps: a wrap, or a bundle with a wrap) the pill says
     "Review my quote" and opens the quote instead, the same rule as the "Added. Review my quote" cards. */
  var heroSvc = document.querySelector('[data-hero-svc]');
  var heroCards = heroSvc ? [].slice.call(document.querySelectorAll('form.date-card')) : [];
  function paintHero() {
    if (!heroSvc) return;
    var sv = heroSvc.getAttribute('data-hero-svc');
    if (!heroSvc.hasAttribute('data-href0')) { heroSvc.setAttribute('data-href0', heroSvc.getAttribute('href')); heroSvc.setAttribute('data-label0', heroSvc.textContent); }
    var held = state.items.some(function (i) { return sv === 'floor-wraps' ? wrapish(i) : i.service === sv; });
    heroSvc.setAttribute('href', held ? '/quote' : heroSvc.getAttribute('data-href0'));
    setLabel(heroSvc, held ? 'Review my quote' : heroSvc.getAttribute('data-label0'));
    /* Round 5 G8: the date cards follow the hero pill; with the service in the quote they open it without carrying the option again */
    heroCards.forEach(function (fm) {
      var bt = fm.querySelector('button[type=submit]'), di = fm.querySelector('input[type=date]');
      if (!bt) return;
      if (!bt.hasAttribute('data-label0')) bt.setAttribute('data-label0', bt.textContent);
      setLabel(bt, held ? 'Review my quote' : bt.getAttribute('data-label0'));
      fm.querySelectorAll('input[type=hidden]').forEach(function (h) { h.disabled = held; });
      if (di) di.required = !held;
    });
  }
  function paintBar(msg) {
    paintHead(); paintHero();
    if (!bar) return;
    lastMsg = msg || null;
    var n = state.items.length, t = bar.querySelector('p'), a = bar.querySelector('.btn'), b = a.querySelector('.bt');
    bar.classList.toggle('has-items', n > 0);   /* rebuild step 0: below 400 px the price line hides only when items are in (site.css) */
    function put(line, sub, label) {
      if (sub && line && sub.indexOf(line) === 0) sub = sub.slice(line.length).replace(/^[,\s]+/, '');
      t.innerHTML = esc(line) + '<span>' + esc(sub) + '</span>'; b.textContent = label;
    }
    if (n) {
      var tt = total(basketPrices(state.items));
      var shortLine = msg ? msg.short : (tt.open && tt.sum ? priceShort(tt) : n + (n === 1 ? ' item' : ' items') + (tt.sum ? ' · ' + priceShort(tt) : ''));
      a.setAttribute('href', '/quote');
      /* round 2 C5: one form at every width, "1 item · $500 · Continue"; a swap message keeps its long form where it fits */
      if (msg && !narrow.matches) { put(msg.long, '', 'Continue'); if (cut(t)) put(shortLine, '', 'Continue'); }
      else put(shortLine, '', 'Continue');
    } else if (lead && leadOn && !cardsOn) {   /* round 3 A13: just past the bundle cards (while a card is in view the bar steps aside) */
      var lb = lead.querySelector('.btn'), lp = lead.querySelector('.price .num'), lt = lead.querySelector('.tag');
      a.setAttribute('href', lb.getAttribute('href'));
      put(lt ? lt.textContent : lead.querySelector('h3').textContent, lp ? lp.textContent : '', 'Choose');
    } else {
      a.setAttribute('href', a.getAttribute('data-empty-href'));
      var shortP = [t.getAttribute('data-empty-short'), t.getAttribute('data-empty-sub-short') || t.getAttribute('data-empty-sub'), a.getAttribute('data-empty-label-short') || a.getAttribute('data-empty-label')];   /* round 4 P3 */
      if (narrow.matches) put.apply(null, shortP);
      else {
        put(t.getAttribute('data-empty'), t.getAttribute('data-empty-sub'), a.getAttribute('data-empty-label'));
        if (cut(t) || cut(t.querySelector('span'))) put(t.getAttribute('data-empty'), t.getAttribute('data-empty-sub'), shortP[2]);
        if (cut(t) || cut(t.querySelector('span'))) put.apply(null, shortP);
      }
    }
    fitBar();
  }
  window.addEventListener('resize', function () { fitBar(); if (!narrow.matches) paintBar(lastMsg); else paintHead(); });
  if (narrow.addEventListener) narrow.addEventListener('change', function () { paintBar(lastMsg); });
  else if (narrow.addListener) narrow.addListener(function () { paintBar(lastMsg); });
  function showSwap(msg) {   /* the bar and the header say "Swapped to ..." for 3 seconds (round 1 A4) */
    headFlash = msg.long; paintBar(msg);
    clearTimeout(flash); flash = setTimeout(function () { headFlash = ''; paintBar(); }, FLASH_MS);
  }

  function dropAnswer(sid) {
    try {
      var a = JSON.parse(sessionStorage.getItem(AKEY)); if (!a) return;
      ['svc', 'bare'].forEach(function (k) { a[k] = (a[k] || []).filter(function (x) { return x !== sid; }); });
      a.unsure = (a.unsure || []).filter(function (x) { return x !== sid + '-opt'; });
      sessionStorage.setItem(AKEY, JSON.stringify(a));
    } catch (e) { /* ignore */ }
  }
  /* Basket: "Add to my quote" buttons. One floor wrap per quote: a new size, or a bundle that holds a wrap, swaps the old one. */
  function has(id) { return state.items.some(function (i) { return i.id === id; }); }
  var adds = [].slice.call(document.querySelectorAll('[data-add]:not(.g-open)'));   /* round 5 D1: a gallery tile only opens the lightbox */
  function paintAdds() {
    adds.forEach(function (a) {
      if (a.getAttribute('data-kind') === 'bundle') return;   /* bundle buttons are links into the quote; their label stays */
      var on = has(a.getAttribute('data-add'));
      if (!a.hasAttribute('data-href')) a.setAttribute('data-href', a.getAttribute('href'));
      a.classList.toggle('added', on);
      /* round 3 A10: once added, the button is the link "Added. Review my quote" to /quote (the tick stays) */
      if (on) { a.removeAttribute('role'); a.removeAttribute('aria-pressed'); a.setAttribute('href', '/quote'); }
      else { a.setAttribute('role', 'button'); a.setAttribute('aria-pressed', 'false'); a.setAttribute('href', a.getAttribute('data-href')); }
      setLabel(a.querySelector('.bt'), on ? 'Added. Review my quote' : 'Add to my quote');
      a.setAttribute('aria-label', (on ? 'Added. Review my quote: ' : 'Add to my quote: ') + a.getAttribute('data-label'));   /* round 5 V16: the name starts with the visible text */
    });
  }
  adds.forEach(function (a) {
    var id = a.getAttribute('data-add'), svc = a.getAttribute('data-service'), kind = a.getAttribute('data-kind') || '';
    var go = kind === 'bundle';   /* round 1 A5: write the basket, then follow the link (/quote?add=<bundle>) */
    if (!go) a.setAttribute('role', 'button');
    a.addEventListener('click', function (e) {
      state = load(); if (!state.items) state.items = [];  /* another tab may have changed the basket */
      var msg = null;
      if (has(id)) return;   /* already in the quote: the link opens it (round 3 A10: "Added. Review my quote") */
      else {
        if (kind === 'wrap' || kind === 'bundle' || svc === 'floor-wraps') {
          var before = state.items.length;
          state.items = state.items.filter(function (i) { return !wrapish(i); });
          var sw = a.getAttribute('data-swap') || a.getAttribute('data-short') || a.getAttribute('data-label');
          if (state.items.length < before) msg = { long: 'Swapped to ' + sw, short: 'Swapped: ' + sw };
        }
        state.items = state.items.filter(function (i) { return i.id !== svc + '-any'; });   /* round 2 A7: the "to choose" item gives way */
        var p = a.getAttribute('data-price');
        state.items.push({ id: id, service: svc, kind: kind, label: a.getAttribute('data-label'), price: p ? +p : null });
      }
      save(state);
      if (go) { if (msg) { try { sessionStorage.setItem(FKEY, JSON.stringify(msg)); } catch (x) { /* ignore */ } } return; }
      e.preventDefault(); paintAdds();
      setOff();   /* round 3 A12: after an add the bar shows the basket at once */
      if (msg) showSwap(msg); else paintBar();
    });
    a.addEventListener('keydown', function (e) { if (e.key === ' ' && !go) { e.preventDefault(); a.click(); } });
  });
  paintAdds();
  paintBar();

  /* Two tabs: when another tab changes the basket, this tab repaints from it (never overwrites it) */
  var repaintForm = null, sent = false;
  window.addEventListener('storage', function (e) {
    if (e.key !== KEY || sent) return;
    state = load(); if (!state.items) state.items = [];
    paintAdds(); paintBar();
    if (repaintForm) repaintForm();
  });

  /* The bar stays out of the way while the hero button is fully on screen, and (round 1 C2) while the phone quote card
     or the size guide is in view; it steps aside at the closing band, which has the same button */
  var heroBtn = document.querySelector('[data-hero-cta]');
  if (bar) {
    var hide = { hero: false, card: false };
    /* round 3 A12/A13: with something in the quote the basket wins over the "card in view" rule; with nothing in it the bar steps
       aside while a bundle card (its own button is the action) or the quote card is on screen */
    /* Round 5 P3: the bar also steps aside while any other solid button (a "Get a quote" pill) is on screen; with nothing in the
       quote, any "Add to my quote" button on screen does the same */
    var priIn = {}, addIn = {};
    var anyIn = function (m) { return Object.keys(m).some(function (k) { return m[k]; }); };
    setOff = function () { bar.classList.toggle('off', hide.hero || anyIn(priIn) || (!state.items.length && (hide.card || cardsOn || anyIn(addIn)))); fitBar(); };
    if ('IntersectionObserver' in window) {
      if (heroBtn) new IntersectionObserver(function (es) { hide.hero = es[0].intersectionRatio > 0.99; setOff(); }, { threshold: [0, 1] }).observe(heroBtn);
      var inView = {};
      var cards = [].slice.call(document.querySelectorAll('main .qphone .qcard, main .size-guide'));
      if (cards.length) {
        var cardObs = new IntersectionObserver(function (es) {
          es.forEach(function (x) { inView[cards.indexOf(x.target)] = x.isIntersecting; });
          hide.card = Object.keys(inView).some(function (k) { return inView[k]; }); setOff();
        });
        cards.forEach(function (c) { cardObs.observe(c); });
      }
      var bsec = lead && document.getElementById('bundles');
      if (bsec) new IntersectionObserver(function (es) { leadOn = es[0].isIntersecting; paintBar(lastMsg); }, { rootMargin: '-15% 0px -25% 0px' }).observe(bsec);
      var bcards = [].slice.call(document.querySelectorAll('main .bundle')), bIn = {};
      if (bcards.length) {
        var bObs = new IntersectionObserver(function (es) {
          es.forEach(function (x) { bIn[bcards.indexOf(x.target)] = x.isIntersecting; });
          cardsOn = Object.keys(bIn).some(function (k) { return bIn[k]; }); setOff(); paintBar(lastMsg);
        });
        bcards.forEach(function (c) { bObs.observe(c); });
      }
      var pris = [].slice.call(document.querySelectorAll('main .btn.pri')).filter(function (x) { return !x.hasAttribute('data-add') && x !== heroBtn && !x.closest('.final'); });
      var addEls = [].slice.call(document.querySelectorAll('main [data-add]'));
      if (pris.length) { var priObs = new IntersectionObserver(function (es) { es.forEach(function (x) { priIn[pris.indexOf(x.target)] = x.isIntersecting; }); setOff(); }); pris.forEach(function (x) { priObs.observe(x); }); }
      if (addEls.length) { var addObs = new IntersectionObserver(function (es) { es.forEach(function (x) { addIn[addEls.indexOf(x.target)] = x.isIntersecting; }); setOff(); }); addEls.forEach(function (x) { addObs.observe(x); }); }
      var fin = document.querySelector('.final');
      if (fin) new IntersectionObserver(function (es) { bar.classList.toggle('at-end', es[0].isIntersecting); }).observe(fin);
    } else bar.classList.remove('off');
  }

  /* Dates: from the first bookable date (facts.json business.booking_from), never in the past, at most 5 years ahead */
  var today = new Date(); today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  var iso = today.toISOString().slice(0, 10);
  var maxDate = (today.getUTCFullYear() + 5) + '-12-31';
  document.querySelectorAll('input[type=date]').forEach(function (d) { if (!d.min || d.min < iso) d.min = iso; d.max = maxDate; });


  /* Gallery filter (gallery.html): All, one group, or Video (the videos of every group). No page reload. Without script the
     pills stay hidden and every item shows. */
  var gBox = document.querySelector('.pills[data-g-filter]');
  if (gBox) {
    var gPills = [].slice.call(gBox.querySelectorAll('.pill'));
    var gGroups = [].slice.call(document.querySelectorAll('.g-group'));
    var gLive = document.getElementById('g-count');
    var gShow = function (fl, label) {
      gGroups.forEach(function (g) {
        var any = false;
        [].slice.call(g.querySelectorAll('.gi')).forEach(function (it) {
          var on = fl !== 'video' || it.getAttribute('data-type') === fl;
          it.hidden = !on; if (on) any = true;
        });
        g.hidden = fl === 'all' ? false : (fl === 'video' ? !any : g.getAttribute('data-cat') !== fl);
      });
      gPills.forEach(function (p) { p.setAttribute('aria-pressed', String(p.getAttribute('data-filter') === fl)); });
      if (gLive) gLive.textContent = fl === 'all' ? 'Showing all examples' : (fl === 'video' ? 'Showing videos' : 'Showing ' + label.toLowerCase());   /* no counts (claims rule) */
    };
    gPills.forEach(function (p) { p.addEventListener('click', function () { gShow(p.getAttribute('data-filter'), p.textContent); }); });
    gBox.hidden = false;
  }

  /* Step E (2026-12-11): videos. Every clip is muted, plays inline, loops, never starts by itself under reduced motion, and has
     its own 44 px play/pause button (.vtog). The home hero clip loads on desktop only, after the page has loaded (the still stays
     the first paint and the poster). Gallery clips play when half in view and pause when out of view. */
  var RM = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  function vState(btn, on) { if (!btn) return; btn.setAttribute('data-on', on ? '1' : '0'); btn.setAttribute('aria-label', on ? 'Pause video' : 'Play video'); }
  function vPlay(v, btn) {
    if (!v.getAttribute('src') && v.getAttribute('data-src')) v.setAttribute('src', v.getAttribute('data-src'));
    vState(btn, true);
    var pr = v.play();
    if (pr && pr.catch) pr.catch(function () { vState(btn, false); });
  }
  function vPause(v, btn) { v.pause(); vState(btn, false); }
  function vMake(src, poster, label) {
    var v = document.createElement('video');
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'none';
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('loop', '');
    if (poster) v.poster = poster;
    v.setAttribute('data-src', src);
    if (label) v.setAttribute('aria-label', label); else v.setAttribute('aria-hidden', 'true');
    return v;
  }
  function vButton(v) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'vtog'; b.innerHTML = '<i aria-hidden="true"></i>';
    vState(b, false);
    b.addEventListener('click', function () { b._user = true; if (v.paused) vPlay(v, b); else vPause(v, b); });
    return b;
  }
  var hm = document.querySelector('.hero-media[data-video]');
  if (hm && window.matchMedia && window.matchMedia('(min-width:900px)').matches && !RM.matches) {
    var himg = hm.querySelector('img');
    var hv = vMake(hm.getAttribute('data-video'), himg ? (himg.currentSrc || himg.src) : '', '');
    hv.className = 'hero-video';
    var htog = vButton(hv);
    htog.classList.add('hv-tog');
    var hcta = document.querySelector('.hero .hero-cta');
    var hchip = hm.querySelector('.ex');
    hv.addEventListener('playing', function () { hm.classList.add('playing'); if (hchip) hchip.textContent = hm.getAttribute('data-video-label') || hchip.textContent; });
    var hstart = function () {
      hm.appendChild(hv);
      if (hcta) hcta.appendChild(htog);
      vPlay(hv, htog);
    };
    if (document.readyState === 'complete') setTimeout(hstart, 300); else window.addEventListener('load', function () { setTimeout(hstart, 300); });
  }
  var gVids = [].slice.call(document.querySelectorAll('.gi.vid'));
  gVids.forEach(function (fig) {
    var v = fig.querySelector('video'), b = fig.querySelector('.vtog');
    if (!v || !b) return;
    b.addEventListener('click', function () { fig._user = true; if (v.paused) vPlay(v, b); else vPause(v, b); });
  });
  /* 2026-12-26: the product clips on the option cards (.pmedia) get the same button and the same in-view play rule */
  var pVids = [].slice.call(document.querySelectorAll('.pmedia')).filter(function (box) { return box.querySelector('video'); });
  pVids.forEach(function (box) { box.appendChild(vButton(box.querySelector('video'))); });
  var allVids = gVids.concat(pVids);
  if (allVids.length && !RM.matches && 'IntersectionObserver' in window) {
    var vio = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var fig = e.target, v = fig.querySelector('video'), b = fig.querySelector('.vtog');
        if (e.intersectionRatio >= 0.5) { if (!fig._user && v.paused) vPlay(v, b); }
        else if (!v.paused) vPause(v, b);
      });
    }, { threshold: [0, 0.5] });
    allVids.forEach(function (f) { vio.observe(f); });
  }
  /* Round 5 M8: one "Pause videos" / "Play videos" control for every gallery clip (phones; the per-tile buttons hide under 200 px) */
  var vAll = document.querySelector('[data-vall]');
  if (vAll && gVids.length) {
    var vAllOn = !RM.matches;
    var paintVAll = function () { vAll.textContent = vAllOn ? 'Pause videos' : 'Play videos'; };
    vAll.addEventListener('click', function () {
      vAllOn = !vAllOn;
      gVids.forEach(function (fig) {
        var v = fig.querySelector('video'), b = fig.querySelector('.vtog');
        if (!v) return;
        if (vAllOn) { fig._user = false; var r = fig.getBoundingClientRect(); if (r.bottom > 0 && r.top < window.innerHeight && !fig.hidden) vPlay(v, b); }
        else { fig._user = true; vPause(v, b); }
      });
      paintVAll();
    });
    paintVAll(); vAll.hidden = false;
  }

  /* Step E: the gallery lightbox (<dialog id="lb">): the full photo or the clip, its label, caption and product line, a quote
     button for its service. Close button, Esc and a click outside close it; focus goes back to the tile that opened it. */
  var lb = document.getElementById('lb');
  if (lb && typeof lb.showModal === 'function') {
    var lbMedia = lb.querySelector('.lb-media'), lbOpener = null, lbVid = null;
    var lbSet = function (sel, txt) { var n = lb.querySelector(sel); if (n) n.textContent = txt || ''; };
    var lbAll = [].slice.call(document.querySelectorAll('.g-open'));
    /* Round 5 D9/V14: previous and next (buttons, Left/Right keys, a swipe on phones) step through the items the filter shows */
    var lbShown = function () { return lbAll.filter(function (x) { var gi = x.closest('.gi'), gr = x.closest('.g-group'); return !(gi && gi.hidden) && !(gr && gr.hidden); }); };
    var lbStep = function (d) {
      var list = lbShown(), k = list.indexOf(lbOpener);
      if (list.length < 2 || k < 0) return;
      lbFill(list[(k + d + list.length) % list.length]);
    };
    var lbPrev = lb.querySelector('.lb-prev'), lbNext = lb.querySelector('.lb-next');
    if (lbPrev) lbPrev.addEventListener('click', function () { lbStep(-1); });
    if (lbNext) lbNext.addEventListener('click', function () { lbStep(1); });
    lb.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') { e.preventDefault(); lbStep(-1); } else if (e.key === 'ArrowRight') { e.preventDefault(); lbStep(1); } });
    var tx = null;
    lbMedia.addEventListener('touchstart', function (e) { tx = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
    lbMedia.addEventListener('touchend', function (e) { if (tx === null) return; var dx = e.changedTouches[0].clientX - tx; tx = null; if (Math.abs(dx) > 50) lbStep(dx < 0 ? 1 : -1); }, { passive: true });
    var lbFill = function (a) {
        if (lbVid) { lbVid.pause(); lbVid.removeAttribute('src'); lbVid.load(); lbVid = null; }
        lbOpener = a;
        lbMedia.innerHTML = '';
        var w = a.getAttribute('data-w'), h = a.getAttribute('data-h');
        if (a.getAttribute('data-video')) {
          lbVid = vMake(a.getAttribute('data-video'), a.getAttribute('data-poster'), a.getAttribute('data-alt'));
          lbVid.width = +w; lbVid.height = +h;
          var lbtn = vButton(lbVid);
          lbMedia.appendChild(lbVid); lbMedia.appendChild(lbtn);
          if (!RM.matches) vPlay(lbVid, lbtn);
        } else {
          var im = new Image();
          im.alt = a.getAttribute('data-alt') || ''; im.width = +w; im.height = +h; im.decoding = 'async';
          im.src = a.getAttribute('data-full');
          lbMedia.appendChild(im);
        }
        lbSet('.lb-ex', a.getAttribute('data-label'));
        lbSet('.lb-t', a.getAttribute('data-cap'));
        lbSet('.lb-goes', a.getAttribute('data-goes'));
        var qb = lb.querySelector('.lb-btn');
        if (qb && a.getAttribute('data-quote')) qb.setAttribute('href', a.getAttribute('data-quote'));   /* round 4 V3: the product of the photo */
        else if (qb && a.getAttribute('data-svc')) qb.setAttribute('href', '/quote?add=' + encodeURIComponent(a.getAttribute('data-svc')));
        var many = lbShown().length > 1;
        if (lbPrev) lbPrev.hidden = !many; if (lbNext) lbNext.hidden = !many;
    };
    lbAll.forEach(function (a) {
      a.addEventListener('click', function (ev) {
        ev.preventDefault();
        lbFill(a);
        document.documentElement.classList.add('lb-open');   /* round 5 M6: the page stays put behind the lightbox */
        lb.showModal();
        var x = lb.querySelector('.lb-x'); if (x) x.focus();
      });
    });
    var lbX = lb.querySelector('.lb-x');
    if (lbX) lbX.addEventListener('click', function () { lb.close(); });
    lb.addEventListener('click', function (e) { if (e.target === lb) lb.close(); });
    lb.addEventListener('close', function () {
      if (lbVid) { lbVid.pause(); lbVid.removeAttribute('src'); lbVid.load(); lbVid = null; }
      lbMedia.innerHTML = '';
      document.documentElement.classList.remove('lb-open');
      if (lbOpener) { lbOpener.focus(); lbOpener = null; }
    });
  }

  /* ---------- Quote flow ----------
     Steps (fieldsets .q-step): 0 date, 1 venue, 2 what you would like, 3 the shape screen (only for a custom shape or the
     full-colour floor; it reads "Question 3 of 4, shape"), 4 contact details with the recap. */
  var form = document.getElementById('quote');
  if (!form) return;
  var steps = [].slice.call(form.querySelectorAll('.q-step'));
  var LAST = steps.length - 1, QN = 4, SHAPE = -1;
  steps.forEach(function (s, k) { if (s.hasAttribute('data-shape-step')) SHAPE = k; });
  var thanks = document.getElementById('thanks');
  var prog = document.querySelector('.q-prog'), fillBar = document.querySelector('.q-bar i');
  var dots = [].slice.call(document.querySelectorAll('[data-q-dots] i'));
  var nextBtn = form.querySelector('[data-next]'), backBtn = form.querySelector('[data-back]');
  var cur = 0, reached = 0, sending = false, returnTo = null, failedOnce = false;
  var params = new URLSearchParams(location.search);
  var f = form.elements;
  var EMAIL = form.getAttribute('data-email');

  function val(name) { var el = f[name]; return el ? (el.value || '').trim() : ''; }
  function qnum(i) { return SHAPE < 0 || i < SHAPE ? i + 1 : (i === SHAPE ? SHAPE : i); }   /* the shape screen shares question 3 */
  var ID_RE = /^[a-z0-9-]+$/;   /* round 3 F6: ids from a link or storage are checked before they reach a selector */
  function svcBox(sid) { return ID_RE.test(sid || '') ? form.querySelector('input[name=service][value="' + sid + '"]') : null; }
  function opts(sid) { return ID_RE.test(sid || '') ? [].slice.call(form.querySelectorAll('input[name="' + sid + '-opt"]')) : []; }
  function hasKind(inp, k) { return (' ' + ((inp && inp.getAttribute('data-kinds')) || '') + ' ').indexOf(' ' + k + ' ') > -1; }

  /* Bundles (round 1 A7): one radio group, name="bundle", built by build-all.py, with "No bundle" as the fourth choice */
  var bBox = form.querySelector('[data-q-bundles]'), bDisc = form.querySelector('[data-q-bdisc]');
  var q3 = form.querySelector('[data-q3]'), q3msg = form.querySelector('[data-q3-msg]');
  var lastWrap = '', suggested = false, carried = false, levelTouched = false, autoLevel = false, lastBundle = '', failMsg = '', suggOff = false;
  var autoKept = false;   /* round 5 V1: the suggestion was kept only by pressing Next (never ticked by hand) */
  var wdDisc = form.querySelector('[data-q-wd]'), wdShut = false;
  function bundleRadio(v) { return bBox && ID_RE.test(v || '') ? bBox.querySelector('input[name=bundle][value="' + v + '"]') : null; }
  function curBundle() { var r = bBox ? bBox.querySelector('input[name=bundle]:checked') : null; return r && r.value !== 'none' ? r : null; }
  function isBundle(inp) { return !!(bBox && inp && bBox.contains(inp)); }
  function clearBundle() { if (bBox) bBox.querySelectorAll('input[name=bundle]').forEach(function (r) { r.checked = false; }); }
  function tickBundle(v) { var r = bundleRadio(v); if (!r || v === 'none') return false; r.checked = true; return true; }
  function optInputs() { var b = curBundle(); return (b ? [b] : []).concat([].slice.call(form.querySelectorAll('.sub-opts input:checked'))); }
  function paintSugg() { var s = form.querySelector('[data-sugg]'); if (s) s.hidden = !suggested; }
  var qFlash = document.querySelector('[data-q-flash]');
  /* Round 2 A2: one message at a time, shown next to the change (under the bundles, or inside the open group) */
  /* Round 3 A4: one basket message at a time; a new one clears the one before. btn = {label, run}: a button after the text (A3) */
  function say(el, text, btn) {
    [q3msg, qFlash].concat([].slice.call(form.querySelectorAll('[data-grp-msg]'))).forEach(function (m) { if (m && m !== el) { m.hidden = true; if (m !== qFlash) m.textContent = ''; } });
    if (!el) return;
    el.textContent = text; el.hidden = !text;
    if (btn && text) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'linkbtn'; b.textContent = btn.label;
      b.addEventListener('click', btn.run); el.appendChild(document.createTextNode(' ')); el.appendChild(b);
    }
  }
  function sayQ3(text) { say(q3msg, text); }
  function grpMsg(sid) { return ID_RE.test(sid || '') ? form.querySelector('[data-grp-msg="' + sid + '"]') : null; }
  /* Round 3 A16: one free small sign per medium wrap. A bundle that holds the small sign has used it, so only a single medium wrap
     makes a ticked small sign $0; next to such a bundle an extra small sign costs its price. */
  function hasMedium() { var fw = svcBox('floor-wraps'); return !!(fw && fw.checked) && radio('floor-wraps-opt') === 'medium'; }
  function dropWraps() {   /* a bundle with a floor wrap was chosen: the separate wrap goes (one floor per quote, A4) */
    var fw = svcBox('floor-wraps'), had = !!(fw && fw.checked);
    opts('floor-wraps').forEach(function (o) { o.checked = false; });
    if (fw) fw.checked = false;
    return had;
  }

  /* Links and the basket name a service and an option. Round 1 A8: short aliases, size= alone means a floor wrap */
  var ALIAS = { sign: 'welcome-signs', signs: 'welcome-signs', 'welcome-sign': 'welcome-signs', effects: 'special-effects', effect: 'special-effects',
    wrap: 'floor-wraps', wraps: 'floor-wraps', 'floor-wrap': 'floor-wraps' };
  function pick(sid, opt) {
    sid = ALIAS[sid] || sid;
    if (!ID_RE.test(sid || '') || sid === 'unsure') return false;
    if (opt && !ID_RE.test(opt)) opt = null;
    if (sid === 'bundle') return tickBundle(opt);
    var s = svcBox(sid), o;
    if (!s) {   /* ?add=<bundle-id> (one tap from a bundle card) or ?add=<option-id> */
      if (tickBundle(sid)) return true;
      o = form.querySelector('.sub-opts input[value="' + sid + '"]');
      if (o) { o.checked = true; var bs = svcBox(o.name.replace(/-opt$/, '')); if (bs) bs.checked = true; return true; }
      return false;
    }
    if (opt && tickBundle(opt)) return true;   /* an older basket id (special-effects-<bundle-id>) */
    o = opt ? form.querySelector('input[name="' + sid + '-opt"][value="' + opt + '"]') : null;
    s.checked = true;
    if (o) o.checked = true;
    return true;
  }

  /* Floor wrap details: shown whenever the choice holds a wrap (a size, "size not sure yet" or a bundle with a wrap) */
  function radio(name) { var r = form.querySelector('input[name="' + name + '"]:checked'); return r ? r.value : ''; }
  function radioName(name) { var r = form.querySelector('input[name="' + name + '"]:checked'); return r ? r.getAttribute('data-name') : ''; }
  function hasWrap() {
    var fw = svcBox('floor-wraps');
    return !!(fw && fw.checked) || optInputs().some(function (o) { return hasKind(o, 'wrap'); });
  }
  function isFull() { var fw = svcBox('floor-wraps'); return !!(fw && fw.checked) && radio('floor-wraps-opt') === 'full-colour'; }
  function shapeCustom() { var w = radio('wrap_shape'); return hasWrap() && (radio('shape_kind') === 'custom' || (isFull() && !!w && w !== 'standard')); }
  function needShape() { return hasWrap() && (radio('shape_kind') === 'custom' || isFull()); }   /* round 1 A10: the full-colour floor gets the shape list too */
  function skip(i) { return i === SHAPE && !needShape(); }
  function nextIdx(i) { var n = i + 1; while (n < LAST && skip(n)) n++; return n; }
  function prevIdx(i) { var n = i - 1; while (n > 0 && skip(n)) n--; return Math.max(n, 0); }
  function levelText() { return radioName('print_level'); }   /* round 3 A8: "Gold monogram (standard)", "Colour or pattern", "Full colour" */
  var SHAPE_OPEN = 'Shape: we confirm it with you';   /* round 3 A7: until the visitor ticks a shape */
  function isStdShape() { return radio('shape_kind') === 'standard' || (isFull() && radio('wrap_shape') === 'standard'); }
  function shapeText() {
    if (shapeCustom()) return 'Custom shape' + (radio('wrap_shape') && radio('wrap_shape') !== 'standard' ? ': ' + radioName('wrap_shape').toLowerCase() : '');
    return isStdShape() ? radioName('shape_kind') || radioName('wrap_shape') : SHAPE_OPEN;
  }
  /* Round 3 A6/A7: the monogram first, then the shape and the print level; "Price on request" is said once, in Options */
  function wrapLine() {
    if (!hasWrap()) return '';
    var m = val('monogram');
    return (m ? 'Monogram: ' + m + ' · ' : '') + shapeText() + ' · ' + levelText();
  }
  function extras() {   /* priced on request: counted as open items in the subtotal (round 3 C7: totals never hide an unpriced item) */
    var x = [];
    if (shapeCustom()) x.push({ name: 'Custom shape', price: null });
    if (hasWrap() && radio('print_level') > '1') x.push({ name: radioName('print_level'), price: null });
    return x;
  }

  /* Saved answers for this tab: everything, the contact details too (round 1 A11), cleared when the form is sent */
  function loadAnswers() { try { return JSON.parse(sessionStorage.getItem(AKEY)) || {}; } catch (e) { return {}; } }
  function saveAnswers() {
    if (sent) return;
    var b = bBox ? bBox.querySelector('input[name=bundle]:checked') : null;
    var a = { event_date: val('event_date'), venue: val('venue'), city: val('city'), notes: f.notes.value, step: cur, reached: reached,
      name: val('name'), email: val('email'), phone: val('phone'),
      shape_kind: radio('shape_kind'), wrap_shape: radio('wrap_shape'), shape_notes: f.shape_notes ? f.shape_notes.value : '', print_level: radio('print_level'),
      level_touched: levelTouched, auto_level: autoLevel, bundle: b ? b.value : '', suggested: suggested, sugg_off: suggOff, failed: failedOnce, fail_msg: failMsg,
      monogram: val('monogram'), company: val('company'), floor_size: val('floor_size'), auto_kept: autoKept,
      svc: [].slice.call(form.querySelectorAll('input[name=service]:checked')).map(function (s) { return s.value; }),
      unsure: [].slice.call(form.querySelectorAll('input[value=unsure]:checked')).map(function (s) { return s.name; }),
      bare: [].slice.call(form.querySelectorAll('input[name=service]:checked')).filter(function (s) { return !opts(s.value).some(function (o) { return o.checked; }); }).map(function (s) { return s.value; }) };
    try { sessionStorage.setItem(AKEY, JSON.stringify(a)); } catch (e) { /* ignore */ }
  }
  function validDate(d) { return /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= f.event_date.min && d <= f.event_date.max; }

  /* Basket <-> form: the ticked options ARE the basket, except a suggestion nobody chose yet (round 1 A1) */
  function syncBasket() {
    if (sent) return;
    var items = [], b = curBundle();
    if (b && !suggested) items.push({ id: 'bundle-' + b.value, service: 'bundle', kind: 'bundle', label: b.getAttribute('data-name'), price: b.getAttribute('data-price') ? +b.getAttribute('data-price') : null });
    form.querySelectorAll('.sub-opts input:checked').forEach(function (o) {
      if (o.value === 'unsure') return;
      var sid = o.name.replace(/-opt$/, ''), p = o.getAttribute('data-price');
      items.push({ id: sid + '-' + o.value, service: sid, kind: sid === 'floor-wraps' ? 'wrap' : '', label: o.getAttribute('data-name'), price: p ? +p : null });
    });
    bareSvcs().forEach(function (s) {   /* round 2 A7: a service with nothing picked yet stays in the basket as "to choose" */
      var fr = s.getAttribute('data-from');
      items.push({ id: s.value + '-any', service: s.value, kind: '', label: bareName(s), price: null, from: fr ? +fr : null });
    });
    state.items = items; save(state);
  }
  function item(o) {
    var p = o.getAttribute('data-price');
    return { api: o.getAttribute('data-api'), name: o.getAttribute('data-name'), price: p ? +p : null, input: o,
      contains: o.getAttribute('data-contains') || '', saving: o.getAttribute('data-save') || '', wrapSize: o.getAttribute('data-wrap-line') || '' };
  }
  /* Round 2 A7: a ticked service with no option (or "Not sure yet") is its own item. Next to a bundle that holds a wrap, a ticked
     Floor Wraps box is not a second wrap: the bundle stays until a size is picked (A2). */
  function bareSvcs() {
    return [].slice.call(form.querySelectorAll('input[name=service]:checked')).filter(function (s) {
      if (s.value === 'floor-wraps' && curBundle() && hasKind(curBundle(), 'wrap')) return false;
      return !opts(s.value).some(function (o) { return o.checked && o.value !== 'unsure'; });
    });
  }
  function bareName(s) { return s.getAttribute('data-name') + (s.value === 'floor-wraps' ? ', size not chosen yet' : ', not chosen yet'); }
  /* real=true leaves out the suggestion (the summary says "Not chosen yet" until question 3, A2) */
  function chosen(real) {
    var out = [], b = curBundle(), custom = shapeCustom(), free = hasMedium();
    if (b && !(real && suggested)) { var bi = item(b); if (suggested) bi.sugg = true; if (autoKept && !suggested) bi.auto = true; out.push(bi); }
    form.querySelectorAll('input[name=service]:checked').forEach(function (s) {
      opts(s.value).filter(function (o) { return o.checked && o.value !== 'unsure'; }).forEach(function (o) {
        var c = item(o);
        if (custom && s.value === 'floor-wraps' && c.price !== null) { c.from = c.price; c.price = null; }   /* round 3 A20: "From $1,500"; the custom shape is on request */
        if (free && s.value === 'welcome-signs' && o.value === FREE.opt) { c.price = 0; c.free = true; }   /* A3 */
        out.push(c);
      });
    });
    bareSvcs().forEach(function (s) {   /* round 3 C7: a size or item still to choose keeps its "from" price (not for a custom shape, A8) */
      var fr = s.getAttribute('data-from');
      out.push({ api: s.getAttribute('data-unsized'), name: bareName(s), pick: s.getAttribute('data-pick'), price: null,
        from: fr && !(custom && s.value === 'floor-wraps') ? +fr : null, input: s, bare: true, carry: s.getAttribute('data-carry') });
    });
    return out;
  }

  function nice(d) {
    if (!d) return '';
    var p = d.split('-'); var dt = new Date(+p[0], +p[1] - 1, +p[2]);
    return dt.toLocaleDateString('en-CA', { weekday: 'short', year: 'numeric', month: 'long', day: 'numeric' });
  }
  function each(c) {
    if (c.free) return '$0, ' + FREE.line;   /* round 2 A3 */
    return c.price !== null ? money(c.price) : (typeof c.from === 'number' ? 'From ' + money(c.from) : PRICE_ON_REQUEST);
  }
  function totalLine(list) {
    if (!list.length) return '';
    var tt = total(list);
    if (!tt.sum) return PRICE_ON_REQUEST + '.';
    if (!tt.open && !tt.from) return 'Subtotal ' + money(tt.sum) + ' before HST.';
    return 'Subtotal from ' + money(tt.sum) + ' before HST' + (tt.open ? ', plus items with ' + PRICE_ON_REQUEST.toLowerCase() : '') + '.';
  }
  /* detail=true (the pick card, the recap, the thank-you; round 2 A10): a bundle's contents and its saving under its name */
  function itemsHtml(list, removable, detail, pickNames) {
    return list.map(function (c, k) {
      var nm = (pickNames && c.pick) || ((c.sugg ? sugLabel + ': ' : '') + c.name);
      var more = detail && c.contains ? '<small>Includes: ' + esc(c.contains) + '.' + (c.saving ? ' ' + esc(c.saving) + '.' : '') + '</small>' : '';
      if (c.free) more += '<small>' + esc(each(c)) + '</small>';   /* round 3 A11: "$0, free with the medium wrap" under the name */
      /* round 5 V1; round 6 (2-4 #3, #17): the marker also in the desktop summary (its × removes), and "· Remove" stays on one line */
      if (c.auto) more += '<small class="auto-k">Suggested for you, not chosen' + (detail ? '<span class="nw"> · <button type="button" class="linkbtn" data-unkeep>Remove</button></span>' : '') + '</small>';
      return '<li><span>' + esc(nm) + more + '</span><em>' + (c.free ? '' : esc(each(c))) + '</em>' +
        (removable ? '<button type="button" class="rm" data-rm="' + k + '" aria-label="Remove ' + esc(c.name) + '">&times;</button>' : '') + '</li>';
    }).join('');
  }
  var qSub = form.querySelector('[data-q-sub]'), qCarry = document.querySelector('[data-q-carry]'), fxNote = form.querySelector('[data-fx-note]');
  var sugLabel = form.getAttribute('data-sugg-label') || 'Suggested';
  var OPEN_LINE = form.getAttribute('data-open-line') || 'Plus {n} priced on request.';   /* facts.json quote_form.quotation_open_line */
  function onlySugg(list) { return suggested && list.length === 1 && list[0].sugg; }
  function suggLine(c) { return sugLabel + ': ' + c.name + ' ' + each(c); }   /* round 2 A5: "Suggested: Wrap + Sign + Sparks $1,397" */
  function barSugg(c) {   /* round 5 B10: the phone sticky bar names the tag and the price only */
    var lab = c.input && c.input.closest ? c.input.closest('label') : null, tg = lab ? lab.querySelector('.tag') : null;
    return (tg && tg.firstChild ? tg.firstChild.textContent.trim() : c.name) + ' ' + each(c);
  }
  function barLine(list) {   /* round 6 (2-4 #15): the slim bar never cuts; "$1,697 + 1 on request" when something is open */
    if (!list.length) return '';
    var tt = total(list);
    if (!tt.sum) return PRICE_ON_REQUEST;
    if (!tt.open) return (tt.from ? 'From ' : '') + money(tt.sum) + ' before HST';
    return (tt.from ? 'From ' : '') + money(tt.sum) + ' + ' + tt.open + ' on request';
  }
  var pickBox = form.querySelector('[data-q-pick]'), pickList = form.querySelector('[data-q-pick-list]');
  /* Round 4 Q3: Next sits 2 to 3 screens down on questions 3 and 4. Phones: a slim sticky bar with the subtotal and the same Next
     (same label), shown only while the real Next is out of view and no text box has focus (the keyboard is up). Desktop: the same
     Next under the summary in the sticky column. One action only; both press the real Next. */
  var qSticky = form.querySelector('[data-q-sticky]'), qsSub = qSticky ? qSticky.querySelector('[data-qs-sub]') : null;
  var qsBtns = [].slice.call(document.querySelectorAll('[data-qs-next]')), nextSeen = true, typing = false;
  function paintSticky() {
    var on = cur >= 2 && !nextSeen && !sending && (thanks ? thanks.hidden : true);
    if (qSticky) { qSticky.hidden = !on || typing; document.body.classList.toggle('qs-on', !qSticky.hidden); }
    qsBtns.forEach(function (b) {
      if (b.closest('[data-q-sticky]')) { setLabel(b.querySelector('.bt'), cur === 2 && onlySugg(chosen()) ? (form.getAttribute('data-keep-bar') || 'Keep it') : nextBtn.querySelector('.bt').textContent); return; }   /* round 5 B10/G7 */
      b.hidden = !on; setLabel(b.querySelector('.bt'), nextBtn.querySelector('.bt').textContent);
    });
  }
  qsBtns.forEach(function (b) { b.addEventListener('click', function () { if (sending) return; if (form.requestSubmit) form.requestSubmit(nextBtn); else nextBtn.click(); }); });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { nextSeen = es[0].isIntersecting; paintSticky(); }).observe(nextBtn);
  form.addEventListener('focusin', function (e) { if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName) && !/^(radio|checkbox)$/.test(e.target.type)) { typing = true; paintSticky(); } });
  form.addEventListener('focusout', function () { typing = false; setTimeout(paintSticky, 0); });
  function setText(sel, v) { setLabel(document.querySelector(sel), v); }
  function paintSummary() {
    var date = validDate(val('event_date')) ? nice(val('event_date')) : '', venue = [val('venue'), val('city')].filter(Boolean).join(', ');
    setText('[data-sum="date"]', date || 'Not yet'); setText('[data-sum="venue"]', venue || 'Not yet');
    var list = chosen(cur < 2), all = list.concat(extras()), ul = document.querySelector('[data-sum-items]'), wl = list.length ? wrapLine() : '';
    document.querySelector('[data-sum="services"]').hidden = list.length > 0;
    ul.innerHTML = itemsHtml(list, true);
    ul.querySelectorAll('[data-rm]').forEach(function (b) {
      b.addEventListener('click', function () {
        var c = list[+b.getAttribute('data-rm')];
        c.input.checked = false;
        if (isBundle(c.input)) { if (suggested) suggOff = true; suggested = false; }   /* round 3 A21: a removed suggestion stays removed */
        else if (c.input.name !== 'service') { var sid = c.input.name.replace(/-opt$/, ''); if (!opts(sid).some(function (o) { return o.checked; })) svcBox(sid).checked = false; }
        changed();
        var live = document.querySelector('[data-sum-live]'); if (live) live.textContent = 'Removed ' + c.name + '.';   /* round 3 A18 */
        var nb = document.querySelector('[data-sum-items] .rm') || document.getElementById('sum-h'); if (nb.focus) nb.focus();
      });
    });
    var tlAll = totalLine(all), tlShow = /^Subtotal/.test(tlAll) ? tlAll : '';   /* round 5 Q8: no total line when it is only "Price on request" */
    setText('[data-sum-total]', onlySugg(list) ? '' : tlShow);
    var os = onlySugg(list);   /* round 4 Q4: no "Floor wrap / Shape ..." row while only the suggestion is ticked (like the subtotal) */
    setText('[data-sum="wrap"]', wl); document.querySelector('[data-sum-wrap]').hidden = !wl || os;
    /* Question 4 recap (phones; desktop has the summary column) */
    setText('[data-rc="date"]', date); setText('[data-rc="venue"]', venue);
    var rcItems = document.querySelector('[data-rc-items]');
    rcItems.innerHTML = itemsHtml(list, false, true);
    var uk = rcItems.querySelector('[data-unkeep]');
    if (uk) uk.addEventListener('click', function () {   /* round 5 V1: one tap takes the suggested bundle off */
      clearBundle(); var nb = bundleRadio('none'); if (nb) nb.checked = true;
      autoKept = false; suggested = false; suggOff = true; changed();
      var live = document.querySelector('[data-sum-live]'); if (live) live.textContent = 'Removed the suggested bundle.';
      var ch = form.querySelector('.q-change .linkbtn'); if (ch) ch.focus();
    });
    setText('[data-rc-total]', tlShow || (list.length ? '' : 'Nothing chosen yet. We can suggest options in your quote.'));
    var sn = needShape() && f.shape_notes ? f.shape_notes.value.trim() : '';   /* round 5 Q7: the shape notes in the recap, as on the thank-you */
    setText('[data-rc="wrap"]', wl + (wl && sn ? '. ' + sn : '')); document.querySelector('[data-rc-wrap]').hidden = !wl || os;
    var co = val('company');   /* round 3 A9 */
    setText('[data-sum="company"]', co); document.querySelector('[data-sum-co]').hidden = !co;
    setText('[data-rc="company"]', co); document.querySelector('[data-rc-co]').hidden = !co;
    if (qsSub) setLabel(qsSub, os ? barSugg(list[0]) : barLine(all));   /* round 4 Q3; round 5 G7/B10: "Our pick $1,397", the price always shows */
    if (qSub) { setLabel(qSub, onlySugg(list) ? suggLine(list[0]) : totalLine(all)); qSub.classList.toggle('only-sugg', onlySugg(list)); if (steps[2]) steps[2].classList.toggle('fresh-sugg', onlySugg(list));   /* round 3 A22: small phones fold the extras until something is chosen */ qSub.hidden = (cur !== 2 && cur !== SHAPE) || !list.length; }   /* round 3 C8: the subtotal above Next */
    var real = chosen(true);
    if (qCarry) {   /* phones: what was carried in, with its price (round 1 A15), on the first two questions */
      var tt = total(real);
      /* round 2 A10: "In your quote: a welcome sign (from $147 before HST). Pick the one you want on question 3." */
      var bare1 = real.length === 1 && real[0].bare && real[0].carry;
      qCarry.innerHTML = !real.length ? '' : bare1
        ? 'In your quote: <b>' + esc(real[0].carry.split('|')[0]) + (typeof real[0].from === 'number' ? ' (from ' + money(real[0].from) + ' before HST)' : '') + '</b>. ' + esc(real[0].carry.split('|')[1] || '')
        : 'In your quote: <b>' + esc(real.map(function (c) { return c.name + ', ' + each(c); }).join('; ')) + (tt.sum ? ' before HST' : '') + '</b>';
      qCarry.hidden = !real.length || cur > 1;
    }
    if (fxNote) fxNote.hidden = !real.some(function (c) { return /^(effects-|bundle-)/.test(c.api || '') || (c.input && c.input.value === 'special-effects'); });   /* A15 */
    if (pickBox) {   /* round 1 A6: "Your pick" first when the visit carried something in */
      var pl = chosen(true);
      pickBox.hidden = !carried || !pl.length;
      if (pickList) pickList.innerHTML = itemsHtml(pl, false, true, true);
    }
  }
  var phoneQ = window.matchMedia ? window.matchMedia('(max-width:899px)') : { matches: false };
  function paintSubs() {
    form.querySelectorAll('.sub-opts').forEach(function (box) {
      var s = svcBox(box.getAttribute('data-for'));
      box.hidden = !(s && s.checked);
    });
    var g = form.querySelector('[data-q-guide]'), fw = svcBox('floor-wraps'); if (g) g.hidden = !(fw && fw.checked);
    var wd = form.querySelector('[data-q-wrapdet]'); if (wd) wd.hidden = !hasWrap() || (suggested && phoneQ.matches);   /* round 5 G11: phones hide the box while only the untouched suggestion is ticked */
    var full = isFull(), mono = form.querySelector('.q-mono'), logoH = form.querySelector('[data-q-logo]');   /* round 4 V3/V4 */
    if (mono) mono.hidden = full;
    if (logoH) logoH.hidden = !full;
    var shIn = form.querySelector('[data-q-shape-inline]'), lvIn = form.querySelector('[data-q-level]');
    if (shIn) shIn.hidden = full;   /* the full-colour floor asks the shape once, on the shape screen */
    if (lvIn) lvIn.hidden = full;   /* and its print level is Full colour (set when it is picked) */
    if (wdDisc) {   /* round 2 A9: one line while only the suggestion holds the wrap; open once a wrap or bundle is kept */
      if (wdShut && !suggested) { wdShut = false; wdDisc.open = true; }
      /* round 3 A22 (coordinator decision): while only the suggestion holds the wrap, phones (under 480 px) show the one-line
         summary with "Change" (the monogram field is inside); wider screens keep the panel open with only the monogram field */
      wdDisc.hidden = false;
      wdDisc.classList.toggle('sugg', suggested);
      var ws = wdDisc.querySelector('[data-wd-line]');
      if (ws) setLabel(ws, (shapeCustom() ? 'Custom shape' : isStdShape() ? 'Standard shape' : SHAPE_OPEN) + ', ' + (radioName('print_level') || '').toLowerCase() + '.');
    }
    /* round 2 A8: the full-colour floor offers "Square or rectangle" first on the shape step; a custom shape never does */
    var stdShape = form.querySelector('input[name=wrap_shape][value=standard]');
    if (stdShape) {
      var showStd = isFull() && radio('shape_kind') !== 'custom';
      stdShape.closest('label').hidden = !showStd;
      if (!showStd && stdShape.checked) stdShape.checked = false;
    }
    var sh = grpMsg('welcome-signs-free');   /* round 2 A3: a small sign next to the medium wrap is free, said as a hint */
    if (sh) { var on = hasMedium() && !!form.querySelector('input[name="welcome-signs-opt"][value="' + FREE.opt + '"]:checked'); sh.hidden = !on; sh.textContent = on ? FREE.hint : ''; }
    paintSugg();
  }
  /* Round 3 A2/A19: a single item the chosen bundle already holds gets one note under its own row, in the open group
     ("Already in Wrap + Sign + Sparks. Keep it only if you want a second set."); nothing is said inside the bundle list */
  function paintOverlap() {
    var b = suggested ? null : curBundle(), kinds = b ? (b.getAttribute('data-kinds') || '').split(' ') : [];
    form.querySelectorAll('[data-ovl]').forEach(function (h) {
      var k = h.getAttribute('data-ovl').split(':'), o = ID_RE.test(k[0]) && ID_RE.test(k[1] || '') ? form.querySelector('input[name="' + k[0] + '"][value="' + k[1] + '"]') : null;
      var ok = (o && o.getAttribute('data-kinds') || '').split(' ').filter(Boolean);
      var on = !!(b && o && o.checked) && ok.some(function (x) { return kinds.indexOf(x) > -1; });
      var holder = on ? b.getAttribute('data-swap') : '';
      if (!on && o && o.checked) {   /* round 5 Q6: a checked pair (First Dance) that already holds this single item */
        var pr = [].slice.call(form.querySelectorAll('.sub-opts input:checked')).filter(function (p) {
          var pk = (p.getAttribute('data-kinds') || '').split(' ').filter(Boolean);
          return p !== o && pk.length > ok.length && ok.every(function (x) { return pk.indexOf(x) > -1; });
        })[0];
        if (pr) { on = true; holder = pr.getAttribute('data-name'); }
      }
      /* round 6 (2-4 #16): the bundle holds 2 machines; the 4-machine single is "4 more", not "a second set" */
      var four = on && o && /sparks-4$/.test(o.value) && !/4 machines/.test(holder);
      var txt = on ? (four ? holder + ' already has 2 spark machines. Keep this only if you want 4 more.' : 'Already in ' + holder + '. Keep it only if you want a second ' + h.getAttribute('data-noun') + '.') : '';
      h.hidden = !on; setLabel(h, txt);
    });
  }
  /* Round 3 A3: the ticked single items hold exactly what a bundle holds -> one message with a switch button */
  function leafKey() {
    if ((curBundle() && suggested) || bareSvcs().length) return '';
    var n = {}, ok = true;
    if (curBundle()) (curBundle().getAttribute('data-leaf') || '').split(' ').filter(Boolean).forEach(function (x) { n[x] = (n[x] || 0) + 1; });   /* round 5 B3: a kept bundle plus extras */
    form.querySelectorAll('.sub-opts input:checked').forEach(function (o) {
      var l = (o.getAttribute('data-leaf') || '').split(' ').filter(Boolean);
      if (!l.length) ok = false;
      l.forEach(function (x) { n[x] = (n[x] || 0) + 1; });
    });
    return ok ? keyOf(n) : '';
  }
  function keyOf(n) {
    if (n['wrap-medium'] && n['sign-small'] > 1) n['sign-small']--;   /* a small sign next to the medium wrap IS its free sign */
    return Object.keys(n).sort().map(function (x) { return x + '*' + n[x]; }).join(' ');
  }
  function bundleKey(r) {
    var n = {};
    (r.getAttribute('data-leaf') || '').split(' ').filter(Boolean).forEach(function (x) { n[x] = (n[x] || 0) + 1; });
    return keyOf(n);
  }
  function sameAs() {
    var k = leafKey(); if (!k) return null;
    var cb = curBundle();
    var cands = (bBox ? [].slice.call(bBox.querySelectorAll('input[name=bundle]')) : []).filter(function (r) { return r.value !== 'none' && r !== cb; })
      .concat([].slice.call(form.querySelectorAll('.sub-opts input[type=checkbox]:not(:checked)')).filter(function (r) { return (r.getAttribute('data-leaf') || '').split(' ').filter(Boolean).length > 2; }));   /* round 5 B4: the pair (First Dance) */
    return cands.filter(function (r) { return bundleKey(r) === k; })[0] || null;
  }
  function offerSwitch(el, r) {
    say(el, r.getAttribute('data-name') + ' has the same items for ' + money(+r.getAttribute('data-price')) + '. Switch?', { label: 'Switch to ' + (r.getAttribute('data-swap') || r.getAttribute('data-name')), run: function () {   /* round 6 GA-2 R2: the pair has no data-swap */
      form.querySelectorAll('.sub-opts input:checked').forEach(function (o) { o.checked = false; });
      form.querySelectorAll('input[name=service]:checked').forEach(function (x) { x.checked = false; });
      if (isBundle(r)) { r.checked = true; if (bDisc) bDisc.open = true; }
      else { clearBundle(); var nb = bundleRadio('none'); if (nb) nb.checked = true; r.checked = true; var bs = svcBox(r.name.replace(/-opt$/, '')); if (bs) bs.checked = true; }
      suggested = false; autoKept = false;
      changed(); sayQ3('Switched to ' + (r.getAttribute('data-swap') || r.getAttribute('data-name')) + '.');
      var q = q3msg && q3msg.querySelector ? q3msg : null; if (q) { q.setAttribute('tabindex', '-1'); q.focus({ preventScroll: false }); }
    } });
  }
  function changed() {
    if (sent) return;
    if (!suggested) suggOff = true;   /* round 4 Q2: something was kept, chosen or removed: the suggestion shows only on a fresh quote in this tab */
    if (qFlash && !qFlash.hidden) qFlash.hidden = true;   /* round 2 A2: the landing banner clears on the first change */
    paintSubs(); paintOverlap(); syncBasket(); paintSummary(); saveAnswers();
    lastBundle = curBundle() ? curBundle().getAttribute('data-swap') : '';
    lastWrap = hasMedium() ? 'medium' : 'other';
    if (!sending) setLabel(nextBtn.querySelector('.bt'), nextLabel(cur));   /* round 3 A15: only when the label really changes */
    paintSticky();
  }
  form.addEventListener('change', function (e) {
    var t = e.target;
    var box = t.closest && t.closest('.sub-opts');
    if (box && t.checked) { var s = svcBox(box.getAttribute('data-for')); if (s) s.checked = true; }      /* an option ticks its service */
    if (t.name === 'bundle' || (box && t.checked)) autoKept = false;
    if (t.name === 'bundle') bChanged = true;
    if (t.name === 'bundle') {   /* a bundle chosen by the visitor (A1); a bundle with a wrap replaces a separate wrap (A4) */
      var wasB = suggested ? '' : (lastBundle || ''); suggested = false; sayQ3('');
      if (t.value !== 'none' && hasKind(t, 'wrap') && dropWraps()) sayQ3('Swapped to ' + t.getAttribute('data-swap') + '. One floor wrap per quote; a second floor can go in the notes.');
      else if (t.value !== 'none' && wasB && wasB !== t.getAttribute('data-swap')) sayQ3('Swapped ' + wasB + ' for ' + t.getAttribute('data-swap') + '.');   /* CV4-3 */
    } else if (box && t.checked) {   /* round 2 A2: an option, never the service box alone, changes the bundle */
      var grp = grpMsg(box.getAttribute('data-for'));
      if (suggested && curBundle()) { clearBundle(); suggested = false; suggOff = true; say(grp, q3msg ? q3msg.getAttribute('data-sugg-off') : ''); }   /* A1; round 3 A21 */
      else if (curBundle() && hasKind(curBundle(), 'wrap') && t.name === 'floor-wraps-opt') {   /* a wrap size picked: now the bundle goes */
        var was = curBundle().getAttribute('data-swap'); clearBundle();
        var sw = t.getAttribute('data-swap');
        say(grp, (sw ? 'Swapped to ' + sw : 'Swapped to a floor wrap') + '. ' + was + ' is no longer in your quote.');
      } else say(null, '');
    }
    if (t.name === 'floor-wraps-opt') {   /* round 1 A10: the full-colour floor is print level 3; back to level 1 for a standard size */
      var l3 = form.querySelector('input[name=print_level][value="3"]'), l1 = form.querySelector('input[name=print_level][value="1"]');
      if (t.value === 'full-colour' && t.checked && l3) { if (!l3.checked) autoLevel = true; l3.checked = true; }
      else if (autoLevel && l1) { l1.checked = true; autoLevel = false; }
    }
    if (t.name === 'print_level') { levelTouched = true; autoLevel = false; }
    if (t.name === 'service' && !t.checked) opts(t.value).forEach(function (o) { o.checked = false; });  /* unticking a service clears it */
    if (t.name === 'wrap_shape') clearErr('e-shape');
    if (t.name === 'service' || box || isBundle(t)) clearErr('e-services');
    var signOn = !!form.querySelector('input[name="welcome-signs-opt"][value="' + FREE.opt + '"]:checked'), wasMed = lastWrap === 'medium';
    changed();
    /* round 3 A4: Floor Wraps ticked next to a bundle with a wrap: said once, as the group's message */
    if (t.name === 'service' && t.value === 'floor-wraps' && t.checked && curBundle() && hasKind(curBundle(), 'wrap')) say(grpMsg('floor-wraps'), 'Picking a size replaces ' + curBundle().getAttribute('data-swap') + '.');
    /* round 3 A17: the small sign stops being free when the medium wrap goes */
    if (wasMed && signOn && !hasMedium() && FREE.off) say(t.name === 'floor-wraps-opt' ? grpMsg('floor-wraps') : grpMsg('welcome-signs'), FREE.off);
    /* round 3 A3: the ticked items hold exactly what a bundle holds */
    if (box && t.checked) { var same = sameAs(); if (same) offerSwitch(grpMsg(box.getAttribute('data-for')), same); }
  });
  /* Round 5 B5: a tap on the ticked "Suggested" bundle keeps it (no change event fires for a radio that is already ticked) */
  var bChanged = false;
  if (bBox) bBox.addEventListener('click', function (e) {
    var r = e.target.closest ? e.target.closest('label') : null; r = r ? r.querySelector('input[name=bundle]') : null;
    if (!r) return;
    bChanged = false;
    setTimeout(function () { if (!bChanged && suggested && r.checked && r.value !== 'none') { suggested = false; autoKept = false; sayQ3(''); changed(); } }, 0);
  });
  form.addEventListener('input', function (e) {
    if (e.target.name === 'email') { var sg0 = document.getElementById('email-sugg'); sg0.hidden = true; sg0.removeAttribute('data-full'); typoStop = false; }
    if (e.target.getAttribute('aria-invalid')) {
      e.target.removeAttribute('aria-invalid');
      var other = e.target.name === 'venue' ? f.city : (e.target.name === 'city' ? f.venue : null);
      if (other) other.removeAttribute('aria-invalid');
      clearErr(FIELD_ERR[e.target.name] || '');
    }
    paintSummary(); saveAnswers();
  });

  /* Errors shown at the field */
  var FIELD_ERR = { event_date: 'e-event_date', venue: 'e-venue', city: 'e-venue', services: 'e-services', wrap_shape: 'e-services', print_level: 'e-services', shape_notes: 'e-shape',
    monogram: 'e-mono', company: 'e-company', floor_size: 'e-fsize',
    name: 'e-name', email: 'e-email', phone: 'e-phone', notes: 'e-notes', consent_marketing: 'e-send', turnstile_token: 'e-send', _: 'e-send' };
  var FIELD_STEP = { event_date: 0, venue: 1, city: 1, services: 2, wrap_shape: 2, print_level: 2, monogram: 2 };
  if (SHAPE > -1) FIELD_STEP.shape_notes = SHAPE;
  function clearErr(id) { var e = document.getElementById(id); if (e) e.textContent = ''; }
  function setErr(field, msg) {
    var e = document.getElementById(FIELD_ERR[field] || 'e-send'); if (e) e.textContent = msg;
    var input = f[field]; if (input && input.setAttribute) input.setAttribute('aria-invalid', 'true');
    var dd = input && input.closest ? input.closest('details') : null; if (dd && !dd.open) dd.open = true;   /* round 3 A22: an error inside the folded wrap panel opens it */
    return false;
  }
  function clearStep(i) { steps[i].querySelectorAll('.err').forEach(function (e) { e.textContent = ''; }); steps[i].querySelectorAll('[aria-invalid]').forEach(function (x) { x.removeAttribute('aria-invalid'); }); }
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
  var NO_TAGS = 'Please remove < or > from this box.';
  function check(i) {
    clearStep(i);
    if (skip(i)) return true;
    if (i === 0) {
      var d = val('event_date');
      if (f.event_date.validity && f.event_date.validity.badInput) return setErr('event_date', 'Please check the year.');
      if (!d) return setErr('event_date', 'Please pick the date of your event.');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d > f.event_date.max) return setErr('event_date', 'Please check the year.');
      if (d < f.event_date.min) return setErr('event_date', 'Please pick a date from ' + (f.event_date.min === iso ? 'today' : f.event_date.getAttribute('data-from-words')) + ' on.');
    }
    if (i === 1 && /[<>]/.test(val('venue'))) return setErr('venue', NO_TAGS);
    if (i === 1 && /[<>]/.test(val('city'))) return setErr('city', NO_TAGS);
    if (i === 1 && !val('venue') && !val('city')) return setErr('city', 'Please add the venue name or the city.');
    if (i === 1 && val('city') && val('city').length < 2) return setErr('city', 'Please check the city.');
    if (i === 2 && !chosen().length) return setErr('services', 'Please pick a bundle or at least one item.');
    if (i === 2 && hasWrap() && /[<>]/.test(val('monogram'))) return setErr('monogram', NO_TAGS);   /* round 3 A6 */
    if (i === 2 && /[<>]/.test(val('floor_size'))) return setErr('floor_size', NO_TAGS);   /* round 5 V3 */
    if (i === SHAPE) {
      if (f.shape_notes.value.length > 300) return setErr('shape_notes', 'Please keep this under 300 characters.');
      if (/[<>]/.test(f.shape_notes.value)) return setErr('shape_notes', NO_TAGS);
    }
    if (i === LAST) {
      var ok = true;
      if (val('name').length < 2) ok = setErr('name', 'Please add your name.');
      else if (/[<>]/.test(val('name'))) ok = setErr('name', NO_TAGS);
      if (/[<>]/.test(val('company'))) ok = setErr('company', NO_TAGS);   /* round 3 A9 */
      if (!EMAIL_RE.test(val('email')) || /\.\./.test(val('email'))) ok = setErr('email', 'Please add an email address we can reply to, like name@example.com.');
      var ph = val('phone');
      if (ph && (!/^[0-9+()\-. ]+$/.test(ph) || ph.replace(/\D/g, '').length < 7 || ph.replace(/\D/g, '').length > 15)) ok = setErr('phone', 'Please check the phone number, or leave it empty.');
      if (f.notes.value.length > 1000) ok = setErr('notes', 'Please keep this under 1,000 characters.');
      else if (/[<>]/.test(f.notes.value)) ok = setErr('notes', NO_TAGS);
      return ok;
    }
    return true;
  }
  function firstBad(upto) { for (var k = 0; k <= upto; k++) if (!check(k)) return k; return -1; }

  /* Email typo hint. On Send it stops once (focus on "Use this"); a second tap sends the address as typed. */
  var typoStop = false;
  var TYPO = { 'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmail.co': 'gmail.com', 'gmail.con': 'gmail.com', 'gnail.com': 'gmail.com', 'hotmial.com': 'hotmail.com', 'hotmail.con': 'hotmail.com', 'hotmal.com': 'hotmail.com',
    'outlok.com': 'outlook.com', 'outlook.con': 'outlook.com', 'yahoo.con': 'yahoo.com', 'yaho.com': 'yahoo.com', 'icloud.con': 'icloud.com', 'iclod.com': 'icloud.com', 'rogers.con': 'rogers.com', 'roger.com': 'rogers.com' };
  function suggest() {
    var v = val('email'), at = v.lastIndexOf('@'), box = document.getElementById('email-sugg');
    if (at < 1) { box.hidden = true; return false; }
    var dom = v.slice(at + 1).toLowerCase(), fix = TYPO[dom] || (/\.(con|cmo|ocm)$/.test(dom) ? dom.replace(/\.(con|cmo|ocm)$/, '.com') : (/\.ca\.com$/.test(dom) ? dom.replace(/\.com$/, '') : ''));
    if (!fix) { box.hidden = true; return false; }
    var full = v.slice(0, at + 1) + fix;
    if (!box.hidden && box.getAttribute('data-full') === full) return true;   /* same hint: keep the node (and its focus and extra line) */
    box.setAttribute('data-full', full);
    box.innerHTML = 'Did you mean <b>' + esc(full) + '</b>? <button type="button" class="linkbtn">Use this</button>';
    box.hidden = false;
    box.querySelector('button').addEventListener('click', function () { f.email.value = full; box.hidden = true; box.removeAttribute('data-full'); typoStop = false; f.email.focus(); saveAnswers(); });
    return true;
  }
  /* Leaving the field shows the hint, except when the visitor is pressing Send: then the Send check below shows it
     (showing it on blur would push the button down mid-tap and the tap would be lost) */
  var pressingSend = false;
  function releaseSend() { setTimeout(function () { pressingSend = false; }, 0); }
  nextBtn.addEventListener('pointerdown', function () { pressingSend = true; setTimeout(function () { pressingSend = false; }, 800); });
  nextBtn.addEventListener('pointercancel', releaseSend); nextBtn.addEventListener('click', releaseSend);  /* click comes after the blur, with mouse and touch */
  /* Round 3 E1/F2: Enter or the phone's Go key focuses "Use this", which blurs the field: that blur must not rebuild the hint */
  f.email.addEventListener('blur', function (e) {
    var to = e.relatedTarget, box = document.getElementById('email-sugg');
    if (pressingSend || typoStop || to === nextBtn || (to && box.contains(to))) return;
    suggest();
  });

  function nextLabel(i) {
    if (i === 2 && onlySugg(chosen())) return (narrow.matches && form.getAttribute('data-keep-short')) || form.getAttribute('data-keep-label') || 'Next';   /* round 3 A0/A1: "Keep this bundle and continue" ("Keep it and continue" under 360 px) */
    return i === LAST ? (failedOnce ? 'Try again' : 'See my quotation') : (returnTo !== null && i < returnTo && nextIdx(i) !== SHAPE ? 'Back to my details' : 'Next');
  }
  function show(i, focus, fromHistory) {
    cur = i; reached = Math.max(reached, i);
    var n = qnum(i);
    steps.forEach(function (s, k) { s.hidden = k !== i; });
    setLabel(prog, 'Question ' + n + ' of ' + QN + (i === SHAPE ? ', shape' : ''));   /* round 1 A9 */
    fillBar.style.width = (n / QN * 100) + '%';
    dots.forEach(function (d, k) { d.classList.toggle('on', k < n); });
    backBtn.hidden = i === 0;
    if (i === LAST) returnTo = null;
    setLabel(nextBtn.querySelector('.bt'), nextLabel(i));
    form.querySelector('.q-last').hidden = i !== LAST;
    document.querySelectorAll('[data-goto]').forEach(function (b) { b.hidden = +b.getAttribute('data-goto') > reached || +b.getAttribute('data-goto') === i; });
    paintSummary(); paintSticky();
    if (!fromHistory) {
      try { history[focus ? 'pushState' : 'replaceState']({ q: i }, '', '#q' + n + (i === SHAPE ? '-shape' : '')); } catch (e) { /* file:// in some browsers */ }
    }
    if (focus) {   /* round 1 A14: the step title takes focus and the progress line sits just under the header */
      var top = prog.getBoundingClientRect().top, hh = (document.querySelector('.top') || { offsetHeight: 0 }).offsetHeight;
      if (top < hh || top > window.innerHeight * 0.4) prog.scrollIntoView({ block: 'start' });
      steps[i].querySelector('legend').focus({ preventScroll: true });
    }
    saveAnswers();
  }
  window.addEventListener('popstate', function (e) {
    if (!thanks.hidden) return;
    var t = e.state && e.state.q != null ? e.state.q : 0;
    if (t > reached) t = reached;
    if (skip(t)) t = prevIdx(t);
    var bad = firstBad(Math.max(t - 1, -1)); if (bad > -1 && bad < t) t = bad;
    show(t, true, true);
  });

  /* The thank-you after a send (round 1 A13): kept for this tab, so a reload of #sent shows it again and never sends twice */
  /* round 6 (2-4 #1, GA-2 R5/R6/R11): the quotation paints the backend's lines (name, amount, what a bundle holds, the wrap
     details with their own "price on request"), the same words the email carries; the page's own list is only the fallback */
  function linesHtml(q, auto) {
    return q.lines.map(function (l, k) {
      var rows = l.rows && l.rows.length ? '<small>' + l.rows.map(esc).join('<br>') + '</small>' : '';
      if (auto && k === 0 && /^Bundle: /.test(l.name)) rows += '<small class="auto-k">Suggested for you, kept with Next</small>';
      return '<li><span>' + esc(l.name.replace(/^Bundle: /, '')) + rows + '</span><em' + ((l.amount || '').length > 18 ? ' class="long"' : '') + '>' + esc(l.amount || '') + '</em></li>';
    }).join('');
  }
  function showThanks(r) {
    sent = true;
    document.querySelector('[data-thanks-name]').textContent = r.name ? ', ' + r.name : '';
    document.querySelector('[data-thanks-id]').textContent = r.id;
    document.querySelector('[data-thanks-email]').textContent = r.email;
    var em2 = document.querySelector('[data-thanks-email2]'); if (em2) em2.textContent = r.email;
    var tm = document.querySelector('[data-t-mail]'), tn = document.querySelector('[data-t-nomail]');
    if (tm && tn) { tm.hidden = r.client_sent === false; tn.hidden = r.client_sent !== false; }   /* round 6 (2-4 #8): only the lead went */
    document.title = 'Quotation ' + r.id + ' · ' + document.title.replace(/^.*· /, '');   /* round 6 (2-4 #11): the saved PDF is named by the quotation */
    var h1 = document.querySelector('main h1.sr'); if (h1) h1.textContent = 'Your quotation';
    /* 2026-12-25 customized quotations: the figures come from the backend (the same ones the email carries); an older
       backend without `quote` leaves the totals row hidden and the subtotal line stands */
    var q = r.quote, tb = document.querySelector('[data-recap-totals]');
    document.querySelector('[data-thanks-date]').textContent = q && q.date ? nice(q.date) : r.date;
    var nb = document.querySelector('[data-thanks-nb]'); if (nb && q && q.not_booking_line) nb.textContent = q.not_booking_line;
    var ma = document.querySelector('[data-mail-about]'); if (ma) ma.href = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent('Quotation ' + r.id);   /* round 6 persuasion #14 */
    var vd = document.querySelector('[data-qt="valid"]');
    if (vd && q && q.date) { var vp = q.date.split('-'), vdt = new Date(+vp[0], +vp[1] - 1, +vp[2] + 14); vd.textContent = 'Prices held until ' + vdt.toLocaleDateString('en-CA', { weekday: 'short', year: 'numeric', month: 'long', day: 'numeric' }) + ' (14 calendar days).'; }
    if (q && q.lines) { r.items = linesHtml(q, r.auto); r.total = ''; r.wrap = ''; r.shape = ''; }   /* the wrap details already sit under their line */
    if (q && q.priced) {
      setText('[data-qt="subtotal"]', money2(q.subtotal)); setText('[data-qt="hst"]', q.hst_line || money2(q.hst)); setText('[data-qt="total"]', money2(q.total));
      setText('[data-qt="total-label"]', q.total_label || 'Total');
      setText('[data-qt="open"]', q.open ? (q.open_line || OPEN_LINE.replace('{n}', q.open === 1 ? '1 item' : q.open + ' items').replace('{names}', (q.open_names || []).join(', '))) : '');
      tb.hidden = false;
      document.querySelector('[data-recap-totals] table').hidden = false;
    } else if (q && q.open && q.none_priced_line) {   /* round 6 (2-4 #13, GA-2 R8): nothing priced yet, one plain line instead of $0.00 totals */
      setText('[data-qt="open"]', q.none_priced_line);
      document.querySelector('[data-recap-totals] table').hidden = true;
      tb.hidden = false;
    } else tb.hidden = true;
    document.querySelector('[data-recap="date"]').textContent = r.date;
    document.querySelector('[data-recap="venue"]').textContent = r.venue;
    document.querySelector('[data-recap-items]').innerHTML = r.items;
    document.querySelector('[data-recap-total]').textContent = r.total;
    document.querySelector('[data-recap-items-wrap]').hidden = !r.items;
    document.querySelector('[data-recap="wrap"]').textContent = r.wrap;
    document.querySelector('[data-recap-wrap]').hidden = !r.wrap;
    document.querySelector('[data-recap="company"]').textContent = r.company || '';
    document.querySelector('[data-recap-co]').hidden = !r.company;
    [['shape', r.shape], ['phone', r.phone], ['notes', r.notes]].forEach(function (x) {   /* round 4 V5: a record of the whole request */
      var dd = document.querySelector('[data-recap="' + x[0] + '"]'), row = document.querySelector('[data-recap-' + x[0] + ']');
      if (dd) dd.textContent = x[1] || ''; if (row) row.hidden = !x[1];
    });
    document.querySelectorAll('.q-main').forEach(function (m) { m.hidden = true; });
    thanks.hidden = false;
  }
  if (location.hash === '#sent') {
    var was = null; try { was = JSON.parse(sessionStorage.getItem(SKEY)); } catch (e) { was = null; }
    if (was && was.id) { showThanks(was); return; }
  }

  /* Restore: this tab's saved answers, then the basket, then the link (?add, ?size, ?shape, a valid ?date) */
  var saved = loadAnswers();
  var linkDate = params.get('date'), badLink = false;
  if (saved.event_date) f.event_date.value = saved.event_date;
  if (linkDate && validDate(linkDate)) { f.event_date.value = linkDate; if (f.event_date.value !== linkDate && !saved.step) { badLink = true; f.event_date.value = ''; } }   /* round 5 Q9: a date the input rejects (2027-02-30) is said */
  else if (linkDate && !saved.step) {   /* round 3 F7 (first arrival only; a reload keeps this tab's answers): a past, far or broken date in the link is said, not dropped silently */
    badLink = true;
    f.event_date.value = /^\d{4}-\d{2}-\d{2}$/.test(linkDate) ? linkDate : '';
  }
  ['venue', 'city', 'name', 'email', 'phone', 'monogram', 'company', 'floor_size'].forEach(function (k) { if (saved[k] && f[k]) f[k].value = saved[k]; });
  autoKept = !!saved.auto_kept;
  suggOff = !!saved.sugg_off;   /* round 3 A21 */
  if (saved.notes) f.notes.value = saved.notes;
  if (saved.shape_notes && f.shape_notes) f.shape_notes.value = saved.shape_notes;
  ['shape_kind', 'wrap_shape', 'print_level'].forEach(function (k) {
    if (saved[k] && ID_RE.test(saved[k])) { var r = form.querySelector('input[name="' + k + '"][value="' + saved[k] + '"]'); if (r) r.checked = true; }
  });
  levelTouched = !!saved.level_touched; autoLevel = !!saved.auto_level;
  /* Round 3 F5: a service comes back only if the basket still holds it, or this tab left it "not sure yet" */
  (saved.svc || []).forEach(function (s) {
    if (state.items.some(function (i) { return i.service === s; }) || (saved.bare || []).indexOf(s) > -1 || (saved.unsure || []).indexOf(s + '-opt') > -1) pick(s);
  });
  (saved.unsure || []).forEach(function (n) { var u = ID_RE.test(n.replace(/-opt$/, '')) ? form.querySelector('input[name="' + n + '"][value=unsure]') : null; if (u) { u.checked = true; pick(n.replace(/-opt$/, '')); } });
  state.items.forEach(function (i) { pick(i.service, i.id.replace(i.service + '-', '')); });
  /* the link: ?add=<service or bundle>&size=<option>; ?size= alone is a floor wrap (A8); ?shape= pre-selects a custom shape (A9) */
  var addP = params.get('add'), sizeP = params.get('size'), shapeP = params.get('shape');
  if (shapeP && !(ID_RE.test(shapeP) && shapeP !== 'standard' && form.querySelector('input[name=wrap_shape][value="' + shapeP + '"]'))) shapeP = null;   /* round 5 Q9: only a real shape */
  if (!addP && (sizeP || shapeP)) addP = 'floor-wraps';
  var wasWrap = (function () { var r = form.querySelector('input[name="floor-wraps-opt"]:checked'); return r && r.value !== 'unsure' ? (r.getAttribute('data-swap') || '') : (curBundle() && hasKind(curBundle(), 'wrap') ? curBundle().getAttribute('data-swap') : ''); })();
  var linked = addP ? pick(addP, sizeP) : false;
  if (linked) {   /* what the link carries wins over the basket: one floor wrap per quote */
    var ab = bundleRadio(addP);
    if (ab && hasKind(ab, 'wrap')) dropWraps();
    else if (svcBox('floor-wraps') && svcBox('floor-wraps').checked && curBundle() && hasKind(curBundle(), 'wrap')) clearBundle();
    /* round 4 P1: the swap is said, never silent ("Swapped Small wrap for Medium wrap.") */
    var nowR = form.querySelector('input[name="floor-wraps-opt"]:checked'), nowW = nowR && nowR.value !== 'unsure' ? (nowR.getAttribute('data-swap') || '') : (curBundle() && hasKind(curBundle(), 'wrap') ? curBundle().getAttribute('data-swap') : '');
    if (wasWrap && nowW && wasWrap !== nowW) { try { sessionStorage.setItem(FKEY, JSON.stringify({ long: 'Swapped ' + wasWrap + ' for ' + nowW + '. One floor wrap per quote', short: 'Swapped' })); } catch (x) { /* ignore */ } }
  }
  var alsoP = params.get('also');   /* round 4 V8: "Add a small sign" on the small wrap card */
  if (linked && alsoP && ID_RE.test(alsoP)) pick(alsoP);
  if (shapeP && ID_RE.test(shapeP)) {
    var sr = form.querySelector('input[name=wrap_shape][value="' + shapeP + '"]'), ck = form.querySelector('input[name=shape_kind][value=custom]');
    if (sr && ck) { sr.checked = true; ck.checked = true; }
  }
  /* Round 2 A1: the link is applied once; then it leaves the address, so a reload keeps what the visitor changed */
  if (location.search) { try { history.replaceState(history.state, '', location.pathname + location.hash); } catch (e) { /* file:// */ } }
  if (isFull() && !levelTouched) { var l3 = form.querySelector('input[name=print_level][value="3"]'); if (l3 && !l3.checked) { l3.checked = true; autoLevel = true; } }   /* A10 */
  if (saved.bundle === 'none' && !curBundle()) { var nb0 = bundleRadio('none'); if (nb0) nb0.checked = true; }
  carried = optInputs().length > 0 || !!form.querySelector('input[name=service]:checked');
  if (carried) suggOff = true;   /* round 4 Q2 */
  if (!carried && saved.bundle !== 'none' && !suggOff && bBox) {   /* nothing carried in: Most popular is suggested, never saved until chosen (A1); never again once removed (round 3 A21) */
    var mp = bBox.querySelector('input[name=bundle]'); if (mp) { mp.checked = true; suggested = true; }
  }
  if (q3) q3.classList.toggle('carried', carried);
  lastBundle = curBundle() && !suggested ? curBundle().getAttribute('data-swap') : '';
  if (wdDisc && suggested) { wdDisc.open = !window.matchMedia('(max-width:479px)').matches; wdShut = true; }
  if (bDisc) { bDisc.classList.toggle("disc", carried); bDisc.open = !carried; }
  [['[data-lede-fresh]', !carried], ['[data-lede-pick]', carried], ['[data-or-fresh]', !carried], ['[data-or-pick]', carried]].forEach(function (x) { var el = form.querySelector(x[0]); if (el) el.hidden = !x[1]; });
  if (carried) form.querySelectorAll('.svc-grp').forEach(function (g) { var s = svcBox(g.getAttribute('data-svc')); if (s && s.checked) g.classList.add('first'); });   /* A3 */
  paintSubs(); paintOverlap(); syncBasket(); paintSummary();
  lastWrap = hasMedium() ? 'medium' : 'other';
  var fl = null; try { fl = JSON.parse(sessionStorage.getItem(FKEY)); sessionStorage.removeItem(FKEY); } catch (e) { fl = null; }
  if (fl && fl.long && qFlash) { qFlash.textContent = fl.long + '.'; qFlash.hidden = false; setTimeout(function () { qFlash.hidden = true; }, FLASH_MS); }

  /* Another tab changed the basket: tick what it holds, untick what it dropped (this tab's "not sure yet" stays) */
  repaintForm = function () {
    form.querySelectorAll('.sub-opts input:checked').forEach(function (o) { if (o.value !== 'unsure') o.checked = false; });
    if (!suggested) clearBundle();
    form.querySelectorAll('input[name=service]:checked').forEach(function (s) { if (!form.querySelector('input[name="' + s.value + '-opt"][value=unsure]:checked')) s.checked = false; });
    state.items.forEach(function (i) { pick(i.service, i.id.replace(i.service + '-', '')); });
    if (state.items.some(function (i) { return i.service === 'bundle'; })) suggested = false;
    paintSubs(); paintOverlap(); paintSummary(); saveAnswers();
  };

  var start = 0;
  if (saved.step) { reached = Math.min(saved.reached || saved.step, LAST); start = Math.min(saved.step, LAST); }
  else if (linkDate && validDate(linkDate) && !badLink) { start = 1; reached = 1; }
  if (skip(start)) start = prevIdx(start);
  var bad0 = firstBad(start - 1); if (bad0 > -1) start = bad0;
  steps.forEach(function (s, k) { if (k !== start) clearStep(k); });
  show(start, false);
  if (saved.failed && start === LAST) paintFail(saved.fail_msg);   /* round 2 A11: the fallback is still there after a reload */
  if (start === 1 && !saved.step && linkDate && validDate(linkDate) && !badLink) f.venue.focus({ preventScroll: true });   /* round 1 A14: from ?date= straight to the venue */
  if (badLink && start === 0) { if (f.event_date.value) check(0); else setErr('event_date', 'The date in the link could not be read. Please pick the day.'); }

  /* Sending */
  function busy(on) {
    sending = on;
    nextBtn.disabled = on; backBtn.disabled = on;
    document.querySelectorAll('[data-goto], .rm').forEach(function (b) { b.disabled = on; });  /* nothing changes while sending */
    form.querySelectorAll('input[type=text], input[type=email], input[type=tel], input[type=date], textarea').forEach(function (x) { x.readOnly = on; });   /* F9 */
    form.setAttribute('aria-busy', String(on));
    setLabel(nextBtn.querySelector('.bt'), on ? 'Sending…' : nextLabel(cur));
  }
  function payload() {
    var list = chosen(), ids = [], unsure = [];
    list.forEach(function (c) { if (c.api) { if (ids.indexOf(c.api) < 0) ids.push(c.api); } else unsure.push(c.name); });
    var notes = f.notes.value.trim();
    var fsz = val('floor_size');   /* round 5 V3/V4: the optional floor size or guest count goes inside the notes (no backend change) */
    if (fsz && svcBox('floor-wraps') && svcBox('floor-wraps').checked) notes = ((notes ? notes + '\n' : '') + 'Floor size or guests: ' + fsz).slice(0, 1000);
    if (unsure.length) {
      var extra = 'Also asking about: ' + unsure.join(', ') + '.';
      notes = (notes ? notes + '\n' : '') + extra;
      if (notes.length > 1000) notes = notes.slice(0, 1000);
    }
    var p = { name: val('name'), phone: val('phone'), email: val('email'), event_date: val('event_date'), venue: val('venue'), city: val('city'),
      services: ids, notes: notes, consent_marketing: !!f.consent_marketing.checked, website: f.website.value };
    if (val('company')) p.company = val('company');   /* round 3 A9 */
    if (hasWrap()) {   /* rebuild step 1: the floor wrap details (backend fields wrap_shape, shape_notes, print_level); round 3 A6 monogram */
      if (val('monogram') && !isFull()) p.monogram = val('monogram');   /* round 4 V3: a full-colour floor has no monogram field */
      p.wrap_shape = shapeCustom() ? (radio('wrap_shape') || 'custom') : (isStdShape() ? 'standard' : '');   /* round 3 A7: blank until a shape is ticked */
      if (needShape() && f.shape_notes.value.trim()) p.shape_notes = f.shape_notes.value.trim();
      p.print_level = radio('print_level') || '1';
    }
    var ts = form.querySelector('[name="cf-turnstile-response"]');  /* only when a Turnstile widget is on the page */
    if (ts && ts.value) p.turnstile_token = ts.value;
    return p;
  }
  /* The email fallback (no key yet: 503; network down; 5xx): every answer stays on the page, and one tap opens an email
     to us with the whole request written out, so nothing is lost */
  function mailBody() {
    var p = payload(), list = chosen(), wl = wrapLine();
    var lines = ['Event date: ' + p.event_date, 'Venue: ' + [p.venue, p.city].filter(Boolean).join(', '),
      'Options: ' + (list.length ? list.map(function (c) { return c.name + ' (' + each(c) + ')'; }).join('; ') : 'not chosen yet')];
    var bw = list.filter(function (c) { return c.wrapSize; })[0];   /* round 2 A11: the bundle's wrap size, as in the lead email */
    if (wl) lines.push((bw ? bw.wrapSize + ' · ' : 'Floor wrap: ') + wl + (p.shape_notes ? '. ' + p.shape_notes : ''));
    var tl = totalLine(list.concat(extras())); if (/^Subtotal/.test(tl)) lines.push(tl.replace(/\.$/, '') + ' (HST 13% is added on the quotation)');   /* round 6 (2-4 #10): the price they saw travels with the request */
    lines.push('Name: ' + p.name);
    if (p.company) lines.push('Company: ' + p.company);
    lines.push('Email: ' + p.email);
    if (p.phone) lines.push('Phone: ' + p.phone);
    if (p.notes) lines.push('Notes: ' + p.notes);
    return lines.join('\n').slice(0, 1800);
  }
  /* Round 2 A11: the fallback is kept in this tab's answers and painted again after a reload; one 44 px button, the address as text */
  var SOFT_FAIL = 'Online quotations are not switched on yet.';   /* round 6 (2-4 #10): 404, 405 and 503 are "not on yet", never "broken" */
  function paintFail(msg) {
    var e = document.getElementById('e-send'), body = mailBody();
    var href = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent('Quote request') + '&body=' + encodeURIComponent(body);
    failedOnce = true; failMsg = msg || '';   /* round 1 A12: the email is now the main way; "Send request" becomes the secondary "Try again" */
    var soft = msg === SOFT_FAIL;
    e.innerHTML = esc(msg || 'We could not send your request.') + (soft ? ' Tap below to email us your request; everything you typed is in it. Our address: ' : ' Your answers are still here. Email them to us with one tap, or try again. Our address: ') + esc(EMAIL) + '.' +
      '<span class="q-mail"><a class="btn pri" href="' + esc(href) + '">Email my request instead</a>' +
      (navigator.clipboard ? '<button type="button" class="btn" data-copy-req>Copy my request</button>' : '') + '</span>';
    var cp = e.querySelector('[data-copy-req]');
    if (cp) cp.addEventListener('click', function () {   /* a desktop with no mail app: the same text, ready to paste */
      navigator.clipboard.writeText('To: ' + EMAIL + '\nSubject: Quote request\n\n' + body).then(function () { setLabel(cp, 'Copied'); }, function () { setLabel(cp, 'Could not copy'); });
    });
    nextBtn.classList.remove('pri');
    setLabel(nextBtn.querySelector('.bt'), nextLabel(cur));
  }
  function failed(msg) {
    var e = document.getElementById('e-send');
    paintFail(msg);
    show(LAST, false);
    e.setAttribute('tabindex', '-1');
    e.scrollIntoView({ block: 'center' });
    e.focus({ preventScroll: true });
  }
  function done(id, p, q, clientSent) {
    /* Round 3 C3, F9: the recap shows what was sent (the payload), the whole name as typed, and can be printed */
    var list = chosen(), wl = wrapLine();
    var r = { id: id, email: p.email, name: p.name, date: nice(p.event_date), venue: [p.venue, p.city].filter(Boolean).join(', '), quote: q || null, auto: !!p.auto_kept, client_sent: clientSent,
      items: itemsHtml(list, false), total: /^Subtotal/.test(totalLine(list.concat(extras()))) ? totalLine(list.concat(extras())) : '',   /* round 5 Q8 */
      wrap: hasWrap() ? (val('monogram') && !isFull() ? 'Monogram: ' + val('monogram') + ' · ' : '') + levelText() : '', company: p.company || '',   /* round 5 G9: the shape has its own row */
      shape: hasWrap() && (shapeCustom() || p.shape_notes) ? [shapeCustom() ? shapeText() : '', p.shape_notes || ''].filter(Boolean).join('. ') : '', phone: p.phone || '', notes: p.notes || '' };   /* round 4 V5 */
    sent = true;  /* from here nothing writes the basket or the answers again */
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    showThanks(r);
    state.items = []; save(state);
    try { sessionStorage.removeItem(AKEY); sessionStorage.setItem(SKEY, JSON.stringify(r)); history.replaceState({ sent: true }, '', '#sent'); } catch (e) { /* ignore */ }
    window.scrollTo(0, 0);
    document.getElementById('thanks-h').focus();
  }
  function send() {
    busy(true);
    var endpoint = form.getAttribute('data-endpoint') || '/api/quote', body = payload();
    fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, j: j }; }); })
      .then(function (res) {
        busy(false);
        if (res.status >= 200 && res.status < 300 && res.j && res.j.ok) return done(res.j.id || '', body, res.j.quote, res.j.client_sent);
        if (res.status === 400 && res.j && res.j.errors && res.j.errors.length) {
          var go = LAST;
          res.j.errors.forEach(function (er) { setErr(er.field, er.message); if (FIELD_STEP[er.field] != null) go = Math.min(go, FIELD_STEP[er.field]); });
          show(go, false);
          var inv = steps[go].querySelector('[aria-invalid]');
          if (inv) inv.focus();
          else { var es = steps[go].querySelector('.err:not(:empty)') || document.getElementById('e-send'); es.setAttribute('tabindex', '-1'); es.focus(); }   /* F12 */
          return;
        }
        if (res.status === 429) return failed('Too many requests from this connection. Please wait a few minutes.');
        if (res.status === 404 || res.status === 405 || res.status === 503) return failed(SOFT_FAIL);
        failed();
      })
      .catch(function () { busy(false); failed(); });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (sending) return;
    if (cur < LAST) {
      if (!check(cur)) { var bad = steps[cur].querySelector('[aria-invalid]') || steps[cur].querySelector('input'); if (bad) bad.focus(); return; }
      if (cur === 2 && suggested) { suggested = false; changed(); autoKept = true; saveAnswers(); paintSummary(); }   /* round 1 A1: Next with the suggestion ticked keeps it; round 5 V1: marked on the recap */
      var nx = nextIdx(cur);
      if (returnTo !== null && cur < returnTo && nx !== SHAPE) { var gap = firstBad(returnTo - 1); show(gap > -1 ? gap : returnTo, true); return; }   /* F10 */
      show(nx, true); return;
    }
    var k = firstBad(LAST);   /* every step again before sending */
    if (k > -1) { show(k, true); var inv = steps[k].querySelector('[aria-invalid]'); if (inv) inv.focus(); return; }
    clearErr('e-send');
    if (suggest() && !typoStop) {   /* looks like a typo: stop once and offer the fix */
      typoStop = true;
      var sg = document.getElementById('email-sugg');
      sg.insertAdjacentHTML('beforeend', ' <span>Or tap See my quotation again to keep it as typed.</span>');
      sg.querySelector('button').focus();
      return;
    }
    send();
  });
  backBtn.addEventListener('click', function () { if (cur > 0) show(prevIdx(cur), true); });
  document.querySelectorAll('[data-goto]').forEach(function (b) {
    b.addEventListener('click', function () {
      var t = +b.getAttribute('data-goto');
      if (t <= reached) { if (reached === LAST && t < reached) returnTo = reached; show(t, true); }
    });
  });
  var pr = document.querySelector('[data-print]'); if (pr) pr.addEventListener('click', function () { window.print(); });

})();

(function () {
  /* 2026-12-26 (Zafar): the logo light follows the pointer; touch devices get the hover-less fade only. */
  document.querySelectorAll('.logo').forEach(function (lg) {
    lg.addEventListener('pointermove', function (e) {
      var r = lg.getBoundingClientRect(); lg.style.setProperty('--mx', Math.max(0, Math.min(100, (e.clientX - r.left) / r.width * 100)) + '%'); lg.classList.add('lit');
    });
    lg.addEventListener('pointerleave', function () { lg.classList.remove('lit'); });
  });
})();
