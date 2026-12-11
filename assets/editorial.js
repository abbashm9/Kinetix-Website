/* Kinetix EN homepage: editorial motion. IntersectionObserver + one rAF loop. transform/opacity/clip-path only. */
(function () {
  'use strict';
  var d = document, root = d.documentElement;
  root.classList.add('js');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── mobile menu ── */
  var burger = d.getElementById('burger'), menu = d.getElementById('menu');
  function setMenu(open) {
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    burger.setAttribute('aria-label', open ? (burger.getAttribute('data-label-close') || 'Close menu') : (burger.getAttribute('data-label-open') || 'Open menu'));
    root.classList.toggle('menu-open', open);
    if (open) {
      menu.hidden = false;
      requestAnimationFrame(function () { menu.classList.add('open'); });
      var first = menu.querySelector('a'); if (first) first.focus();
    } else {
      menu.classList.remove('open');
      setTimeout(function () { if (burger.getAttribute('aria-expanded') === 'false') menu.hidden = true; }, reduce ? 0 : 200);
    }
  }
  if (burger && menu) {
    burger.addEventListener('click', function () { setMenu(burger.getAttribute('aria-expanded') !== 'true'); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    d.addEventListener('keydown', function (e) {
      if (burger.getAttribute('aria-expanded') !== 'true') return;
      if (e.key === 'Escape') { setMenu(false); burger.focus(); return; }
      if (e.key === 'Tab') { /* keep focus inside menu + toggle */
        var f = [burger].concat([].slice.call(menu.querySelectorAll('a')));
        var i = f.indexOf(d.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    });
    matchMedia('(min-width:1020px)').addEventListener('change', function (m) { if (m.matches) setMenu(false); });
  }

  /* ── reveals (moves 1 + 2) ── */
  var targets = [].slice.call(d.querySelectorAll('[data-reveal],[data-unveil]'));
  [].forEach.call(d.querySelectorAll('[data-reveal]'), function (h) {
    [].forEach.call(h.querySelectorAll('.ln'), function (l, i) { l.firstElementChild.style.setProperty('--i', i); });
  });
  if (reduce || !('IntersectionObserver' in window)) {
    targets.forEach(function (t) { t.classList.add('in'); });
    return;
  }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  targets.forEach(function (t) { io.observe(t); });

  /* ── single rAF loop: parallax (3), index chip (4), process line (5) ── */
  var wide = matchMedia('(min-width:860px)');
  var fine = matchMedia('(hover:hover) and (pointer:fine)');
  var vh = innerHeight, sy = scrollY, dirty = true, raf = 0;

  var par = [].map.call(d.querySelectorAll('.par .px'), function (px) {
    return { px: px, frame: px.parentElement, top: 0, h: 0, vis: false, last: null };
  });
  var fill = d.getElementById('proc-fill'), steps = d.getElementById('proc-steps');
  var proc = { top: 0, h: 1 };

  function measure() { /* only on load / resize: the one place we read layout */
    vh = innerHeight; sy = scrollY;
    par.forEach(function (p) { var r = p.frame.getBoundingClientRect(); p.top = r.top + sy; p.h = r.height; });
    if (steps) { var r = steps.getBoundingClientRect(); proc.top = r.top + sy; proc.h = r.height; }
    dirty = true; req();
  }
  var pio = new IntersectionObserver(function (es) {
    es.forEach(function (e) { for (var i = 0; i < par.length; i++) if (par[i].frame === e.target) par[i].vis = e.isIntersecting; });
    dirty = true; req();
  }, { rootMargin: '10% 0px' });
  par.forEach(function (p) { pio.observe(p.frame); });

  /* chip */
  var chip = d.getElementById('chip'), rows = [].slice.call(d.querySelectorAll('.row[data-chip]'));
  var chipImgs = chip ? [].slice.call(chip.querySelectorAll('img')) : [];
  var cx = 0, cy = 0, tx = 0, ty = 0, chipOn = false, snap = false;
  var rtl = root.dir === 'rtl', chipW = 300; /* RTL: chip sits left of the cursor so it never leaves the viewport */
  if (chip && fine.matches) {
    rows.forEach(function (row) {
      row.addEventListener('pointerenter', function (e) {
        var i = +row.getAttribute('data-chip');
        chipImgs.forEach(function (im, k) { im.classList.toggle('on', k === i); });
        tx = e.clientX; ty = e.clientY;
        if (!chipOn) { cx = tx; cy = ty; }
        if (rtl) chipW = chip.offsetWidth || 300;
        chipOn = true; chip.classList.add('on'); req();
      });
      row.addEventListener('pointermove', function (e) { tx = e.clientX; ty = e.clientY; req(); });
      row.addEventListener('pointerleave', function () { chipOn = false; chip.classList.remove('on'); });
    });
  }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function tick() {
    raf = 0;
    var again = false;
    if (dirty) {
      dirty = false;
      if (wide.matches) {
        par.forEach(function (p) {
          if (!p.vis) return;
          var prog = ((sy + vh / 2) - (p.top + p.h / 2)) / (vh + p.h) * 2; /* -1..1 */
          var v = Math.round(clamp(prog, -1, 1) * -0.06 * p.h * 10) / 10;
          if (v !== p.last) { p.last = v; p.px.style.transform = 'translate3d(0,' + v + 'px,0)'; }
        });
      }
      if (fill) fill.style.transform = 'scaleY(' + clamp((sy + vh * 0.6 - proc.top) / proc.h, 0, 1).toFixed(4) + ')';
    }
    if (chip && chipOn || (chip && Math.abs(tx - cx) + Math.abs(ty - cy) > 0.5 && chip.classList.contains('on'))) {
      cx += (tx - cx) * 0.16; cy += (ty - cy) * 0.16;
      chip.style.transform = 'translate3d(' + (rtl ? Math.max(8, cx - 28 - chipW) : cx + 28).toFixed(1) + 'px,' + (cy - 100).toFixed(1) + 'px,0)';
      if (chipOn) again = true;
    }
    if (again) req();
  }
  function req() { if (!raf) raf = requestAnimationFrame(tick); }

  addEventListener('scroll', function () { sy = scrollY; dirty = true; req(); }, { passive: true });
  var rt;
  addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(measure, 120); });
  addEventListener('load', measure);
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(measure);
  measure();
})();
