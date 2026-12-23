/* Kinetix EN homepage v4: tabs, rise-in, proof-panel entrance + pointer parallax. transform/opacity only. */
(function () {
  'use strict';
  var d = document;
  d.documentElement.classList.add('v4js');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── tabs (WAI-ARIA tablist, automatic activation) ── */
  [].forEach.call(d.querySelectorAll('[data-tabs]'), function (root) {
    var list = root.querySelector('[role=tablist]');
    var tabs = [].slice.call(root.querySelectorAll('[role=tab]'));
    var panels = tabs.map(function (t) { return d.getElementById(t.getAttribute('aria-controls')); });
    if (!list || !tabs.length) return;
    list.hidden = false;
    panels.forEach(function (p, k) { p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', tabs[k].id); p.tabIndex = 0; });
    function select(i, focus) {
      tabs.forEach(function (t, k) {
        var on = k === i;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        panels[k].classList.toggle('is-active', on);
      });
      var t = tabs[i];
      if (focus) t.focus();
      if (list.scrollWidth > list.clientWidth) {
        var left = t.offsetLeft - (list.clientWidth - t.offsetWidth) / 2;
        list.scrollTo({ left: Math.max(0, left), behavior: reduce ? 'auto' : 'smooth' });
      }
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(i, false); });
      t.addEventListener('keydown', function (e) {
        var n = tabs.length, j = -1;
        if (e.key === 'ArrowRight') j = (i + 1) % n;
        else if (e.key === 'ArrowLeft') j = (i - 1 + n) % n;
        else if (e.key === 'Home') j = 0;
        else if (e.key === 'End') j = n - 1;
        if (j < 0) return;
        e.preventDefault();
        select(j, true);
      });
    });
    select(0, false);
  });

  /* ── rise-in + proof entrance ── */
  var rise = [].slice.call(d.querySelectorAll('[data-rise]'));
  var pf = d.getElementById('proof');
  var all = pf ? rise.concat([pf]) : rise;
  if (reduce || !('IntersectionObserver' in window)) {
    all.forEach(function (t) { t.classList.add('in'); });
  } else {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.12 });
    all.forEach(function (t) { io.observe(t); });
  }

  /* ── pointer parallax on phone + card (desktop, fine pointer only) ── */
  if (pf && !reduce && matchMedia('(hover:hover) and (pointer:fine)').matches) {
    var lays = [].slice.call(pf.querySelectorAll('[data-depth]')), raf = 0, nx = 0, ny = 0;
    function apply() {
      raf = 0;
      lays.forEach(function (l) {
        var k = +l.getAttribute('data-depth') * 7;
        l.style.setProperty('--mx', (nx * k).toFixed(1) + 'px');
        l.style.setProperty('--my', (ny * k).toFixed(1) + 'px');
      });
    }
    pf.addEventListener('pointermove', function (e) {
      var r = pf.getBoundingClientRect();
      nx = (e.clientX - r.left) / r.width * 2 - 1;
      ny = (e.clientY - r.top) / r.height * 2 - 1;
      if (!raf) raf = requestAnimationFrame(apply);
    });
    pf.addEventListener('pointerleave', function () { nx = 0; ny = 0; if (!raf) raf = requestAnimationFrame(apply); });
  }
})();
