/* Marea water splash loader — boot, GSAP timeline, routing hooks, fallback.
   Works on the static Astro landing page and inside the Next.js shop. */
(function () {
  'use strict';
  var DONE = 'marea-water-done', PENDING = 'marea-water-pending', PHASE = 'marea-water-phase', START = 'marea-water-start';
  var loader = null, root = null, ui = null, engine = null, tl = null, fallbackRaf = 0;
  var started = false, finished = false, startedTimeline = false, safety = 0, bootTimer = 0, loadingGsap = false;
  var progressObj = { p: 0 };
  var lastMove = 0;
  var prefersReduced = false, optedIn = false;
  try { prefersReduced = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  function storage(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function store(k, v) { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) {} }
  optedIn = storage('marea-motion') === 'on';
  function isReduced() { return prefersReduced && !optedIn; }
  function isShop() { return location.pathname.replace(/\/+$/, '') === '/shop'; }

  var CSS = [
    '#marea-water-loader{position:fixed;inset:0;z-index:9999;overflow:hidden;background:#04151d;opacity:0;transition:opacity .32s ease;pointer-events:auto;font-family:"Manrope",Arial,Helvetica,sans-serif;color:#f6f3e8;-webkit-font-smoothing:antialiased}',
    '#marea-water-loader.is-on{opacity:1}',
    '#marea-water-loader.is-out{opacity:0;pointer-events:none}',
    '#marea-water-loader canvas{position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0;transition:opacity .35s ease}',
    '#marea-water-loader.is-webgl canvas{opacity:1}',
    '#marea-water-loader .mwl-fallback{position:absolute;inset:0;overflow:hidden;background:radial-gradient(120% 90% at 28% 70%,#0d4d5d 0%,#082b39 55%,#04151d 100%);transition:opacity .35s ease}',
    '#marea-water-loader.is-webgl .mwl-fallback{opacity:0}',
    '#marea-water-loader .mwl-fallback i{position:absolute;inset:-15% -35%;display:block;background:radial-gradient(60% 70% at 30% 60%,#9fe6ea88 0%,#2b8e9f88 30%,#0a3c4c00 68%),radial-gradient(45% 60% at 62% 42%,#ffffff66 0%,#7ed3d955 22%,#0a3c4c00 60%);animation:mwl-sweep 1.5s cubic-bezier(.3,.6,.3,1) infinite alternate;will-change:transform}',
    '#marea-water-loader .mwl-fallback i:nth-child(2){animation-delay:-.7s;opacity:.8;inset:-20% -45%}',
    '@keyframes mwl-sweep{0%{transform:translate3d(-38%,4%,0) scale(1.05) rotate(-6deg)}100%{transform:translate3d(34%,-3%,0) scale(1.15) rotate(5deg)}}',
    '#marea-water-loader .mwl-brand{position:absolute;left:clamp(16px,3vw,38px);top:clamp(16px,3vw,34px);z-index:2;font-size:.72rem;letter-spacing:.26em;text-transform:uppercase;font-weight:700;color:#f1e3bd;opacity:.92}',
    '#marea-water-loader .mwl-ui{position:absolute;inset:0;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:84px 24px;pointer-events:none}',
    '#marea-water-loader .mwl-kicker{display:inline-block;margin:0 0 22px;padding:7px 0;border-top:1px solid #ffffff70;border-bottom:1px solid #ffffff70;font-size:.7rem;letter-spacing:.26em;text-transform:uppercase;font-weight:700;color:#f1e3bd}',
    '#marea-water-loader .mwl-title{margin:0;font-family:"Fraunces",Georgia,"Times New Roman",serif;font-weight:380;font-size:clamp(2.7rem,7.2vw,5.8rem);line-height:.94;letter-spacing:-.045em;color:#f8f6ee;text-shadow:0 10px 44px #001018aa}',
    '#marea-water-loader .mwl-title em{font-style:italic;font-weight:320;color:#f3dca8}',
    '#marea-water-loader .mwl-sub{margin:20px 0 0;font-size:.96rem;line-height:1.6;color:#e2efec;letter-spacing:.015em;text-shadow:0 2px 12px #001018b3}',
    '#marea-water-loader .mwl-skip{position:absolute;right:clamp(14px,3vw,36px);top:clamp(14px,3vw,32px);z-index:3;pointer-events:auto;border:1px solid #ffffff66;background:#0624318c;color:#f6f3e8;border-radius:999px;padding:10px 18px;font:inherit;font-size:.8rem;font-weight:700;letter-spacing:.04em;cursor:pointer;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}',
    '#marea-water-loader .mwl-skip:hover{border-color:#dfc07a;color:#ffe6b0}',
    '#marea-water-loader .mwl-bar{position:absolute;left:0;right:0;bottom:0;height:3px;background:#ffffff1f;z-index:3}',
    '#marea-water-loader .mwl-bar i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#dfc07a,#fff3cf);transform-origin:left center;transform:scaleX(0)}',
    'html.marea-loading #main,html.marea-loading body>header,html.marea-loading body>footer{opacity:0!important}',
    '@media(prefers-reduced-motion:reduce){#marea-water-loader .mwl-fallback i{animation:none}}'
  ].join('');
  function injectCss() {
    if (document.getElementById('marea-water-css')) return;
    var st = document.createElement('style');
    st.id = 'marea-water-css';
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  function buildDom() {
    if (root) return;
    loader = document.createElement('div');
    loader.id = 'marea-water-loader';
    loader.setAttribute('role', 'status');
    loader.setAttribute('aria-live', 'polite');
    loader.setAttribute('aria-label', 'Opening the Marea sea market');
    loader.innerHTML =
      '<div class="mwl-fallback" aria-hidden="true"><i></i><i></i></div>' +
      '<span class="mwl-brand">Marea Foods</span>' +
      '<div class="mwl-ui">' +
        '<span class="mwl-kicker">The sea market</span>' +
        '<h2 class="mwl-title">Diving into the <em>catch.</em></h2>' +
        '<p class="mwl-sub">Opening today&rsquo;s frozen seafood selection&hellip;</p>' +
      '</div>' +
      '<button type="button" class="mwl-skip">Skip</button>' +
      '<div class="mwl-bar" aria-hidden="true"><i></i></div>';
    (document.body || document.documentElement).appendChild(loader);
    root = loader;
    ui = root.querySelector('.mwl-ui');
    root.querySelector('.mwl-skip').addEventListener('click', function (e) { e.stopPropagation(); skip(); });
    root.addEventListener('pointerdown', function (e) {
      if (e.target && e.target.closest && e.target.closest('.mwl-skip')) return;
      pulse(e, 1.35);
    }, { passive: true });
    root.addEventListener('pointermove', function (e) {
      var now = performance.now();
      if (now - lastMove < 48) return;
      lastMove = now;
      pulse(e, 0.62);
    }, { passive: true });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') skip();
    });
    requestAnimationFrame(function () { if (root) root.classList.add('is-on'); });
  }

  function pulse(e, strength) {
    if (!root) return;
    if (!engine) return;
    var r = root.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var nx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    var ny = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    engine.setPointer(nx, 1 - ny, strength);
  }

  function loadScript(src, cb) {
    var s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = cb;
    s.onerror = cb;
    (document.head || document.documentElement).appendChild(s);
  }

  function mountEngine() {
    if (engine || !root || !window.MareaWaterEngine) return;
    var canvas = root.querySelector('canvas');
    if (!canvas) {
      var probe = document.createElement('canvas');
      var ok = false;
      try { ok = !!(probe.getContext('webgl2')); } catch (e) { ok = false; }
      if (!ok) return;
      canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      root.insertBefore(canvas, root.querySelector('.mwl-ui'));
    }
    try {
      engine = window.MareaWaterEngine.mount(canvas, { onLost: function () { engine = null; if (root) root.classList.remove('is-webgl'); } });
    } catch (e) { engine = null; }
    if (engine) {
      root.classList.add('is-webgl');
      engine.setProgress(progressObj.p);
    } else if (canvas.parentNode) {
      canvas.parentNode.removeChild(canvas);
    }
  }

  function ensureScripts() {
    if (window.MareaWaterEngine) { mountEngine(); return; }
    if (window.gsap) { loadScript('/water-loader.js', function () { mountEngine(); }); return; }
    if (loadingGsap) return;
    loadingGsap = true;
    loadScript('/vendor/gsap.min.js', function () {
      loadScript('/water-loader.js', function () { mountEngine(); beginTimeline(); });
    });
  }

  function apply() {
    if (engine) engine.setProgress(progressObj.p);
  }

  function finishNow() {
    if (finished) return;
    finished = true;
    clearTimeout(safety); clearTimeout(bootTimer);
    if (fallbackRaf) cancelAnimationFrame(fallbackRaf);
    if (tl && window.gsap && tl.kill) { try { tl.kill(); } catch (e) {} }
    store(DONE, '1'); store(PENDING, null); store(PHASE, null); store(START, null);
    document.documentElement.classList.remove('marea-loading');
    var node = root;
    root = null; ui = null;
    if (node) {
      node.classList.add('is-out');
      setTimeout(function () {
        if (node.parentNode) node.parentNode.removeChild(node);
      }, 380);
    }
    if (engine) { try { engine.destroy(); } catch (e) {} engine = null; }
  }

  function skip() {
    if (finished) return;
    if (tl && window.gsap && tl.progress) { try { tl.progress(1); return; } catch (e) {} }
    finishNow();
  }

  function beginTimeline() {
    if (startedTimeline || finished || !root) return;
    startedTimeline = true;
    clearTimeout(bootTimer);
    var mode = progressObj.mode || 'page';
    var startP = typeof progressObj.p === 'number' ? progressObj.p : (mode === 'click' ? 0.18 : 0);
    var resumed = (progressObj.resume || 0) > 0;
    var dur = 2.35;
    var remain = Math.max(0.35, dur * (1 - startP));
    var bar = root.querySelector('.mwl-bar i');
    var title = root.querySelector('.mwl-title');
    var sub = root.querySelector('.mwl-sub');
    var kicker = root.querySelector('.mwl-kicker');
    if (window.gsap) {
      tl = window.gsap.timeline({ onUpdate: apply, onComplete: finishNow });
      tl.to(progressObj, { p: 1, duration: remain, ease: 'none' }, 0);
      if (resumed) {
        /* The splash started on the landing page. Keep its text in place and only finish the run here. */
        if (kicker) tl.set(kicker, { opacity: 1, y: 0 }, 0);
        if (title) tl.set(title, { opacity: 1, y: 0 }, 0);
        if (sub) tl.set(sub, { opacity: 1, y: 0 }, 0);
        if (bar) tl.fromTo(bar, { scaleX: startP }, { scaleX: 1, duration: remain, ease: 'none' }, 0);
      } else {
        if (bar) tl.fromTo(bar, { scaleX: startP }, { scaleX: 1, duration: remain, ease: 'none' }, 0);
        if (kicker) tl.fromTo(kicker, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: .5, ease: 'power2.out' }, .02);
        if (title) tl.fromTo(title, { y: 28, opacity: 0 }, { y: 0, opacity: 1, duration: .78, ease: 'power3.out' }, .04);
        if (sub) tl.fromTo(sub, { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: .55, ease: 'power2.out' }, .17);
      }
      if (ui) tl.to(ui, { opacity: 0, duration: .42, ease: 'power2.in' }, Math.max(resumed ? .12 : .22, remain - .52));
    } else {
      var t0 = performance.now(), base = startP, span = remain * 1000;
      (function step(now) {
        if (finished || window.gsap) return;
        var k = Math.min(1, (now - t0) / span);
        progressObj.p = base + (1 - base) * k;
        if (bar) bar.style.transform = 'scaleX(' + progressObj.p.toFixed(4) + ')';
        if (k > .72 && ui) ui.style.opacity = String(Math.max(0, 1 - (k - .72) / .18));
        apply();
        if (k >= 1) finishNow();
        else fallbackRaf = requestAnimationFrame(step);
      })(performance.now());
    }
  }

  function open(mode) {
    if (finished) return;
    if (started) { ensureScripts(); return; }
    if (isReduced()) {
      document.documentElement.classList.remove('marea-loading');
      store(PENDING, null);
      return;
    }
    started = true;
    var phase = null, resumedAt = 0;
    if (isShop()) {
      phase = storage(PHASE);
      var clickedAt = Number(storage(START) || 0);
      store(PHASE, null);
      if (phase === 'click' && clickedAt) {
        /* Continue the splash that began on the landing page; do not play it again. */
        var elapsed = Math.max(0, Date.now() - clickedAt);
        resumedAt = Math.min(0.92, 0.18 + (1 - 0.18) * (elapsed / 1930));
      }
      store(START, null);
    }
    progressObj.mode = (phase === 'click' || mode === 'click') ? 'click' : 'page';
    progressObj.resume = resumedAt;
    progressObj.p = resumedAt || (progressObj.mode === 'click' ? 0.18 : 0);
    document.documentElement.classList.add('marea-loading');
    injectCss();
    buildDom();
    ensureScripts();
    bootTimer = setTimeout(beginTimeline, 140);
    safety = setTimeout(skip, 6500);
  }

  /* Intercept shop links on the static landing page so the splash starts at once. */
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    if (a.target && a.target !== '_self') return;
    var href = a.getAttribute('href') || '';
    if (!href || href.indexOf('basket=open') > -1) return;
    var url;
    try { url = new URL(href, location.href); } catch (err) { return; }
    if (url.origin !== location.origin) return;
    if (url.pathname.replace(/\/+$/, '') !== '/shop') return;
    if (isShop()) return;
    if (isReduced() || storage(DONE) === '1') return;
    e.preventDefault();
    store(PENDING, '1'); store(PHASE, 'click'); store(START, String(Date.now()));
    open('click');
    var to = url.pathname + url.search + url.hash;
    setTimeout(function () { location.assign(to); }, 460);
  }, true);

  /* Client-side route changes inside Next.js: shop detail -> shop index. */
  function onRoute() {
    if (!isShop()) return;
    if (isReduced() || storage(DONE) === '1' || started) return;
    store(PENDING, '1');
    open('page');
  }
  /* Back/forward cache: remove a splash left open when the visitor came back from /shop. */
  addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    if (storage(DONE) !== '1') return;
    clearTimeout(safety); clearTimeout(bootTimer);
    if (tl && window.gsap && tl.kill) { try { tl.kill(); } catch (err) {} }
    if (fallbackRaf) cancelAnimationFrame(fallbackRaf);
    if (engine) { try { engine.destroy(); } catch (err) {} engine = null; }
    var node = root;
    root = null; ui = null; tl = null;
    if (node) {
      node.classList.add('is-out');
      setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 20);
    }
    document.documentElement.classList.remove('marea-loading');
    started = false; finished = false; startedTimeline = false; loadingGsap = false;
  });
  try {
    ['pushState', 'replaceState'].forEach(function (name) {
      var orig = history[name];
      if (typeof orig !== 'function') return;
      history[name] = function () {
        var out = orig.apply(this, arguments);
        setTimeout(onRoute, 0);
        return out;
      };
    });
  } catch (e) {}
  addEventListener('popstate', onRoute);

  /* First load. */
  function boot() {
    var loading = document.documentElement.classList.contains('marea-loading');
    if (isReduced()) {
      document.documentElement.classList.remove('marea-loading');
      store(PENDING, null);
      return;
    }
    if (loading || (isShop() && storage(DONE) !== '1')) {
      if (storage(DONE) !== '1') { store(PENDING, '1'); open('page'); }
      else document.documentElement.classList.remove('marea-loading');
    } else if (!isShop() && storage(PENDING) === '1') {
      store(PENDING, null); store(PHASE, null);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
