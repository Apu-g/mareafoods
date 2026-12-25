/* Marea: one transparent, directional stream of glass bubbles for an explicit
 * Home -> Sea Shop navigation. Tokens carry the visual phase across documents.
 * Normal links, modified clicks, direct visits, history and reduced motion
 * remain native. No canvas, WebGL, layout animation, backdrop or hidden content.
 */
(function () {
  'use strict';
  if (window.__mareaOceanTransition) return;
  window.__mareaOceanTransition = true;
  var KEY = 'marea-ocean-arrival-v1';
  var motion = matchMedia('(prefers-reduced-motion: reduce)');
  var overlay = null, navTimer = 0, removeTimer = 0, destination = null, startedAt = 0;
  function reduced() {
    try { return motion.matches && sessionStorage.getItem('marea-motion') !== 'on'; }
    catch (_) { return motion.matches; }
  }
  function clearToken() { try { sessionStorage.removeItem(KEY); } catch (_) {} }
  function saveToken(url) {
    try { sessionStorage.setItem(KEY, JSON.stringify({ path: url.pathname + url.search, at: Date.now(), started: startedAt })); }
    catch (_) {}
  }
  function isHome() { return /^\/(?:landing\/?)?$/.test(location.pathname); }
  function isShop(path) { return path.replace(/\/+$/, '') === '/shop'; }
  function cleanup() {
    clearTimeout(navTimer); clearTimeout(removeTimer); navTimer = removeTimer = 0;
    overlay?.remove();
    overlay = null; destination = null;
  }
  function rand(n) { return ((Math.sin(n * 127.1 + 311.7) * 43758.5453) % 1 + 1) % 1; }
  function splash(phase, elapsed) {
    if (overlay) overlay.remove();
    var vertical = matchMedia('(max-width: 760px)').matches;
    var node = document.createElement('div');
    node.id = 'marea-water-loader';
    node.className = 'bubble-transition bubble-transition--' + phase + ' bubble-transition--' + (vertical ? 'vertical' : 'horizontal');
    node.setAttribute('aria-hidden', 'true');
    node.dataset.direction = vertical ? 'bottom-top' : 'left-right';
    // More of the original small, clear glass bubbles, not larger or
    // brighter particles. Keep their size/opacity distribution unchanged.
    var count = vertical ? 104 : 168;
    for (var i=0; i<count; i++) {
      var bubble = document.createElement('i');
      bubble.className = 'bubble-transition__bubble';
      var depth = rand(i+7);
      var size = depth < .57 ? 12 + rand(i+17)*22 : depth < .88 ? 32 + rand(i+17)*30 : 64 + rand(i+17)*40;
      if (vertical) size *= .74;
      var lane = 2 + ((i + rand(i+39)) / count) * 96;
      var duration = 1280 + rand(i+61)*360;
      // Spread the original bubbles both across lanes and along the
      // direction of travel. The seed keeps both documents in phase.
      var progress = .04 + ((i * .61803398875) % 1) * .92;
      var delay = 420 - duration * progress - elapsed;
      bubble.style.setProperty('--lane', lane.toFixed(2)+'%');
      bubble.style.setProperty('--size', size.toFixed(1)+'px');
      bubble.style.setProperty('--drift', ((rand(i+107)-.5)*(vertical?52:82)).toFixed(1)+'px');
      bubble.style.setProperty('--duration', duration.toFixed(0)+'ms');
      bubble.style.setProperty('--delay', delay.toFixed(0)+'ms');
      bubble.style.setProperty('--opacity', (.55 + depth*.35).toFixed(2));
      bubble.style.setProperty('--shine', ((rand(i+140) - .5) * 26).toFixed(0)+'deg');
      node.appendChild(bubble);
    }
    document.body.appendChild(node); overlay = node;
    // A bounded lifetime even if the network or CSS fails; never hold the UI.
    removeTimer = setTimeout(function(){if(overlay===node)cleanup();}, Math.max(650, 2030 - elapsed));
  }
  function navigate(skip) {
    if (!destination) return;
    var url = destination;
    destination = null; clearTimeout(navTimer); navTimer = 0;
    if (skip) clearToken(); else saveToken(url);
    location.assign(url.href);
  }
  document.addEventListener('click', function (event) {
    if (!isHome() || reduced() || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var a = event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (!a || a.hasAttribute('download') || (a.target && a.target !== '_self')) return;
    var url; try { url = new URL(a.href, location.href); } catch (_) { return; }
    if (url.origin !== location.origin || !isShop(url.pathname)) return;
    event.preventDefault();
    destination = url;
    if (navTimer) return;
    startedAt = Date.now();
    splash('departure',0);
    // Brief lead-in only. Navigation never waits for a visual effect/network.
    navTimer = setTimeout(function(){navigate(false);}, 420);
  }, true);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && overlay) { if(destination)navigate(true); cleanup(); }
  });
  function handleMotion() {
    if (!reduced()) return;
    if (destination) navigate(true);
    cleanup(); clearToken();
  }
  motion.addEventListener('change',handleMotion);
  window.addEventListener('pagehide', cleanup);
  window.addEventListener('pageshow', function (e) { if(e.persisted){ cleanup(); clearToken(); } });
  function boot() {
    // Remove stale markers from older deployments without applying any cover.
    document.documentElement.classList.remove('marea-loading');
    document.documentElement.removeAttribute('data-water-arrival');
    if (reduced() || !isShop(location.pathname)) { cleanup(); clearToken(); return; }
    var token;
    try { token = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (_) {}
    clearToken();
    var nav = performance.getEntriesByType('navigation')[0];
    if(!token || token.path !== location.pathname + location.search ||
       Date.now() - token.at < 0 || Date.now() - token.at > 9000 ||
       nav?.type === 'back_forward') return;
    // Carry the same deterministic stream into the destination rather than
    // restarting it; cap elapsed progress on slow navigation so arrival remains visible.
    var elapsed = Math.max(420, Math.min(540, Date.now() - (token.started || token.at)));
    splash('arrival',elapsed);
  }
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot,{once:true});
  else boot();
})();
