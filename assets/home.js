(function () {
'use strict';
var docEl = document.documentElement;
docEl.classList.add('js-ready');

var reduced     = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var finePointer = window.matchMedia('(pointer: fine)').matches;
var hasGsap     = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
if (hasGsap) gsap.registerPlugin(ScrollTrigger);

/* ══ HERO START ══
   No preloader: hero text is visible at first paint; this only starts the
   decorative orbit/shard fade-in, immediately. */
(function () {
  var hero = document.getElementById('hero');
  if (hero) hero.classList.add('hero-in');
})();

/* ══ SMOOTH SCROLL (Lenis) ══ */
var lenis = null;
if (typeof window.Lenis !== 'undefined' && !reduced) {
  lenis = new Lenis({ duration: 1.1, smoothWheel: true });
  if (hasGsap) {
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
    gsap.ticker.lagSmoothing(0);
  } else {
    (function raf(time) { lenis.raf(time); requestAnimationFrame(raf); })(0);
  }
}

/* ══ NAV ══ */
var nav = document.getElementById('nav');
window.addEventListener('scroll', function () {
  nav.classList.toggle('scrolled', window.scrollY > 40);
}, { passive: true });

/* ══ MOBILE SIDEBAR ══ */
var hamburger = document.getElementById('hamburger');
var sidebar   = document.getElementById('mobileSidebar');
var backdrop  = document.getElementById('sidebarBackdrop');
var closeBtn  = document.getElementById('sidebarClose');
var sidebarOpen = false;

function openSidebar() {
  sidebarOpen = true;
  sidebar.classList.add('open');
  backdrop.classList.add('open');
  sidebar.setAttribute('aria-hidden', 'false');
  hamburger.setAttribute('aria-expanded', 'true');
  hamburger.classList.add('open');
  document.body.style.overflow = 'hidden';
  if (lenis) lenis.stop();
}
function closeSidebar() {
  sidebarOpen = false;
  sidebar.classList.remove('open');
  backdrop.classList.remove('open');
  sidebar.setAttribute('aria-hidden', 'true');
  hamburger.setAttribute('aria-expanded', 'false');
  hamburger.classList.remove('open');
  document.body.style.overflow = '';
  if (lenis) lenis.start();
}
hamburger.addEventListener('click', function () { sidebarOpen ? closeSidebar() : openSidebar(); });
closeBtn.addEventListener('click', closeSidebar);
backdrop.addEventListener('click', closeSidebar);
sidebar.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', closeSidebar); });
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && sidebarOpen) closeSidebar(); });

/* ══ ANCHOR SCROLL ══ */
document.querySelectorAll('a[href^="#"]').forEach(function (a) {
  a.addEventListener('click', function (e) {
    var sel = a.getAttribute('href');
    if (sel.length < 2) return;
    var target = document.querySelector(sel);
    if (!target) return;
    e.preventDefault();
    if (lenis) lenis.scrollTo(target, { offset: -70 });
    else target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
});

/* ══ SCROLL REVEAL (IntersectionObserver) ══ */
var observer = new IntersectionObserver(function (entries) {
  entries.forEach(function (e) {
    if (e.isIntersecting) { e.target.classList.add('visible'); observer.unobserve(e.target); }
  });
}, { threshold: 0.05 });
function bindReveals() {
  document.querySelectorAll('.reveal:not(.visible)').forEach(function (el) { observer.observe(el); });
}
bindReveals();
setTimeout(function () {
  document.querySelectorAll('.reveal:not(.visible)').forEach(function (el) {
    var r = el.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) el.classList.add('visible');
  });
}, 2600);

/* ══ WEBGL HERO - ATTENTION SWARM ══
   Thousands of glowing particles drift as chaos, obey the cursor (vortex +
   pull), and periodically condense into brand shapes (K mark → growth arrow
   → rising bars) before dissolving back. The metaphor is the pitch: attention
   is chaotic - Kinetix directs it into form. CPU-simulated into a dynamic
   buffer; same software-GL bail + quality governor as the old terrain. */
(function () {
  var canvas = document.getElementById('webgl-hero');
  if (!canvas) return;
  var gl = canvas.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'high-performance' });
  if (!gl) { canvas.style.display = 'none'; return; }
  var dbgInfo = gl.getExtension('WEBGL_debug_renderer_info');
  var rendererName = dbgInfo ? String(gl.getParameter(dbgInfo.UNMASKED_RENDERER_WEBGL)) : '';
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(rendererName)) {
    canvas.style.display = 'none';
    docEl.classList.add('low-gfx');
    return;
  }
  docEl.classList.add('swarm-on');

  var vsSrc = [
    'precision mediump float;',
    'attribute vec2 aPos; attribute float aSeed;',
    'uniform float uAspect; uniform float uDpr; uniform float uTime;',
    'varying float vSeed; varying float vTw;',
    'void main(){',
    '  gl_Position = vec4(aPos.x / uAspect, aPos.y, 0.0, 1.0);',
    '  vTw = 0.75 + 0.25 * sin(uTime * (1.2 + fract(aSeed * 7.31) * 1.6) + aSeed * 40.0);',
    '  gl_PointSize = (1.5 + fract(aSeed * 13.7) * 2.8) * uDpr;',
    '  vSeed = aSeed;',
    '}'
  ].join('\n');
  var fsSrc = [
    'precision mediump float;',
    'varying float vSeed; varying float vTw;',
    'void main(){',
    '  vec2 uv = gl_PointCoord - 0.5;',
    '  float m = smoothstep(0.5, 0.06, length(uv));',
    '  vec3 teal = vec3(0.353, 0.604, 0.671);',
    '  vec3 lime = vec3(0.773, 0.910, 0.541);',
    '  vec3 col = mix(teal, lime, fract(vSeed * 3.17));',
    '  float a = m * vTw * (0.30 + fract(vSeed * 5.71) * 0.55);',
    '  gl_FragColor = vec4(col * a, a);',
    '}'
  ].join('\n');
  function shader(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  }
  var vs = shader(gl.VERTEX_SHADER, vsSrc), fs = shader(gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) { canvas.style.display = 'none'; return; }
  var prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.style.display = 'none'; return; }
  gl.useProgram(prog);

  var isMobile = window.innerWidth < 860;
  var N = isMobile ? 2400 : 7000;
  var count = N;
  var pos = new Float32Array(N * 2);   /* world coords: x ±aspect, y ±1 */
  var vel = new Float32Array(N * 2);
  var seeds = new Float32Array(N);
  var slots = new Float32Array(N * 2);
  var k;
  for (k = 0; k < N; k++) seeds[k] = Math.random();

  var posBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
  gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW);
  var aPosL = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPosL);
  gl.vertexAttribPointer(aPosL, 2, gl.FLOAT, false, 0, 0);
  var seedBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, seedBuf);
  gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
  var aSeedL = gl.getAttribLocation(prog, 'aSeed');
  gl.enableVertexAttribArray(aSeedL);
  gl.vertexAttribPointer(aSeedL, 1, gl.FLOAT, false, 0, 0);

  var uTime = gl.getUniformLocation(prog, 'uTime');
  var uAspect = gl.getUniformLocation(prog, 'uAspect');
  var uDpr = gl.getUniformLocation(prog, 'uDpr');

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  /* ── shape targets sampled from rasterized silhouettes ── */
  var SC = 280;
  var shapeCanvas = document.createElement('canvas');
  shapeCanvas.width = SC; shapeCanvas.height = SC;
  var sctx = shapeCanvas.getContext('2d', { willReadFrequently: true });
  function samplePoints(draw) {
    sctx.clearRect(0, 0, SC, SC);
    sctx.fillStyle = '#fff'; sctx.strokeStyle = '#fff';
    draw(sctx);
    var data = sctx.getImageData(0, 0, SC, SC).data;
    var pts = [];
    for (var y = 0; y < SC; y++) {
      for (var x = 0; x < SC; x++) {
        if (data[(y * SC + x) * 4 + 3] > 40) pts.push([(x / SC - 0.5) * 2, (0.5 - y / SC) * 2]);
      }
    }
    if (pts.length < 40) return null;
    var out = new Float32Array(N * 2);
    for (var j = 0; j < N; j++) {
      var p = pts[(Math.random() * pts.length) | 0];
      out[j * 2] = p[0] + (Math.random() - 0.5) * 0.009;
      out[j * 2 + 1] = p[1] + (Math.random() - 0.5) * 0.009;
    }
    return out;
  }
  var shapes = [];
  /* growth arrow ↗ */
  var arrow = samplePoints(function (c) {
    c.lineWidth = 26; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(38, 186); c.lineTo(182, 42); c.stroke();
    c.beginPath(); c.moveTo(104, 38); c.lineTo(184, 38); c.lineTo(184, 118); c.stroke();
  });
  if (arrow) shapes.push(arrow);
  /* rising bars */
  var bars = samplePoints(function (c) {
    var bw = 30, gap = 17, x0 = 34, hs = [62, 100, 140, 178], b;
    for (b = 0; b < 4; b++) c.fillRect(x0 + b * (bw + gap), 198 - hs[b], bw, hs[b]);
  });
  if (bars) shapes.push(bars);
  /* real K mark (async - jumps the queue once loaded) */
  var kimg = new Image();
  kimg.onload = function () {
    var s = samplePoints(function (c) {
      var r = Math.min(SC / kimg.width, SC / kimg.height) * 0.96;
      var w = kimg.width * r, h = kimg.height * r;
      c.drawImage(kimg, (SC - w) / 2, (SC - h) / 2, w, h);
    });
    if (s) {
      shapes.unshift(s);
      if (phase === 0) shapeIdx = 0; /* K condenses next if we're still in chaos */
    }
  };
  kimg.src = '/images/brand/k-mark-gradient.png';

  var aspect = 1, shapeOffX = 0, shapeOffY = 0, shapeScale = 0.62, shapesOn = true;
  function layoutShape() {
    shapesOn = aspect > 1.05; /* phones: text-dominant hero - ambient drift only */
    if (shapesOn) { shapeOffX = aspect * 0.46; shapeOffY = 0.04; shapeScale = 0.62; }
    else { shapeOffX = 0; shapeOffY = 0.1; shapeScale = 0.5; }
  }
  var shapeIdx = 0;
  function retarget() {
    if (!shapes.length) return;
    var s = shapes[shapeIdx % shapes.length];
    for (var j = 0; j < N; j++) {
      slots[j * 2] = s[j * 2] * shapeScale + shapeOffX;
      slots[j * 2 + 1] = s[j * 2 + 1] * shapeScale + shapeOffY;
    }
  }

  var dpr = Math.min(window.devicePixelRatio || 1, 1.25);
  function resize() {
    var w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    aspect = canvas.width / Math.max(1, canvas.height);
    gl.uniform1f(uAspect, aspect);
    gl.uniform1f(uDpr, dpr);
    layoutShape();
    retarget();
  }
  resize();
  window.addEventListener('resize', resize, { passive: true });
  for (k = 0; k < N; k++) {
    var sa = Math.random() * 6.28318, sr = Math.sqrt(Math.random()) * 0.85;
    pos[k * 2] = shapeOffX + Math.cos(sa) * sr;
    pos[k * 2 + 1] = shapeOffY + Math.sin(sa) * sr;
  }

  var mx = 0, my = -2, mxT = 0, myT = -2, mstr = 0, tstr = 0;
  if (finePointer) {
    window.addEventListener('mousemove', function (e) {
      var r = canvas.getBoundingClientRect();
      if (r.height < 2) return;
      var nx = ((e.clientX - r.left) / r.width * 2 - 1) * aspect;
      var ny = -((e.clientY - r.top) / r.height * 2 - 1);
      tstr = Math.min(1, tstr + Math.abs(nx - mxT) * 0.8 + Math.abs(ny - myT) * 0.8);
      mxT = nx; myT = ny;
    }, { passive: true });
  }

  var running = true, inView = true;
  var io = new IntersectionObserver(function (en) { inView = en[0].isIntersecting; });
  io.observe(canvas);
  document.addEventListener('visibilitychange', function () { running = !document.hidden; });

  /* phase machine: 0 chaos → 1 condense → 2 hold → 3 release */
  var PH = [2.2, 1.6, 4.6, 1.1];
  var phase = 0, phaseT = 0, shapeAmt = 0;

  var quality = 2, warm = 0, accum = 0, samples = 0, frozen = false;
  function stepDown() {
    if (quality === 2) { dpr = 1; resize(); }
    else if (quality === 1) { count = Math.floor(count / 2); }
    else { frozen = true; docEl.classList.add('low-gfx'); }
    quality--;
  }

  var start = performance.now();
  var prev = start;
  function frame(now) {
    if (running && inView && !frozen) {
      var dt = now - prev;
      if (warm > 30 && dt < 250 && quality > -1) {
        accum += dt; samples++;
        if (samples >= 45) {
          if (accum / samples > 24) stepDown();
          accum = 0; samples = 0;
        }
      } else { warm++; }
      var dts = Math.min(dt, 50) / 1000;
      var tS = (now - start) / 1000;

      phaseT += dts;
      if (phaseT > PH[phase]) {
        phaseT = 0;
        phase = (phase + 1) % 4;
        if (phase === 1) retarget();
        if (phase === 0) shapeIdx++;
      }
      if (phase === 1) { var q = phaseT / PH[1]; shapeAmt = q * q * (3 - 2 * q); }
      else if (phase === 2) shapeAmt = 1;
      else if (phase === 3) { var q2 = 1 - phaseT / PH[3]; shapeAmt = q2 * q2; }
      else shapeAmt = 0;
      if (!shapes.length || !shapesOn) shapeAmt = 0;

      mx += (mxT - mx) * 0.1;
      my += (myT - my) * 0.1;
      tstr *= 0.95; mstr += (tstr - mstr) * 0.08;

      var dampF = Math.exp(-dts * 5.2);
      var driftA = 0.9 * (1 - shapeAmt * 0.85);
      var springK = 15 * shapeAmt;
      var curF = 0.55 + mstr * 3.2;
      for (k = 0; k < count; k++) {
        var ix = k * 2, iy = ix + 1;
        var px = pos[ix], py = pos[iy];
        var s1 = seeds[k] * 6.28318;
        var ax = Math.sin(py * 1.9 + tS * 0.55 + s1) * driftA - (px - shapeOffX) * 0.85 * (1 - shapeAmt);
        var ay = Math.cos(px * 1.5 - tS * 0.48 + s1) * driftA - (py - shapeOffY) * 0.95 * (1 - shapeAmt);
        if (springK > 0) {
          ax += (slots[ix] - px) * springK;
          ay += (slots[iy] - py) * springK;
        }
        var dx = px - mx, dy = py - my;
        var f = Math.exp(-(dx * dx + dy * dy) * 5.0) * curF;
        ax += (-dy * 1.7 - dx * 0.5) * f;
        ay += (dx * 1.7 - dy * 0.5) * f;
        vel[ix] = (vel[ix] + ax * dts) * dampF;
        vel[iy] = (vel[iy] + ay * dts) * dampF;
        pos[ix] = px + vel[ix] * dts * 8;
        pos[iy] = py + vel[iy] * dts * 8;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
      gl.uniform1f(uTime, tS);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.POINTS, 0, count);
    }
    prev = now;
    if (!reduced && !frozen) requestAnimationFrame(frame);
  }
  if (reduced) {
    for (k = 0; k < N; k++) {
      pos[k * 2] = (Math.random() * 2 - 1) * aspect;
      pos[k * 2 + 1] = Math.random() * 2 - 1;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
    gl.uniform1f(uTime, 8);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, count);
  } else {
    requestAnimationFrame(frame);
  }
})();

/* ══ HERO 3D CARD SCENE ══ */
(function () {
  var rot = document.getElementById('heroSceneRot');
  if (!rot || reduced) return;
  var pars = rot.querySelectorAll('.h3d-par');
  var depths = [];
  Array.prototype.forEach.call(pars, function (p) {
    depths.push(parseFloat(p.parentNode.getAttribute('data-depth') || '0.5'));
  });
  if (finePointer) {
    var sx = 0, sy = 0, txm = 0, tym = 0, heroVisible = true;
    var heroEl = document.getElementById('hero');
    var hio = new IntersectionObserver(function (en) { heroVisible = en[0].isIntersecting; });
    hio.observe(heroEl);
    window.addEventListener('mousemove', function (e) {
      txm = (e.clientX / window.innerWidth) * 2 - 1;
      tym = (e.clientY / window.innerHeight) * 2 - 1;
    }, { passive: true });
    (function loop() {
      if (heroVisible) {
        sx += (txm - sx) * 0.045;
        sy += (tym - sy) * 0.045;
        rot.style.transform = 'rotateY(' + (sx * 6).toFixed(3) + 'deg) rotateX(' + (-sy * 5).toFixed(3) + 'deg)';
        for (var i = 0; i < pars.length; i++) {
          pars[i].style.transform = 'translate3d(' + (sx * depths[i] * -36).toFixed(2) + 'px,' + (sy * depths[i] * -26).toFixed(2) + 'px,0)';
        }
      }
      requestAnimationFrame(loop);
    })();
  }
  if (hasGsap) {
    Array.prototype.forEach.call(rot.querySelectorAll('.h3d'), function (card, i) {
      var d = parseFloat(card.getAttribute('data-depth') || '0.5');
      gsap.to(card, {
        y: -(90 + d * 240),
        x: (i % 2 ? 60 : -60) * d,
        rotation: (i % 2 ? 40 : -40) * d,
        ease: 'none',
        scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true }
      });
    });
  }
})();

/* ══ CUSTOM CURSOR ══ */
(function () {
  if (!finePointer || reduced) return;
  var dot = document.getElementById('cursorDot');
  var ring = document.getElementById('cursorRing');
  var x = -100, y = -100, rx = -100, ry = -100, shown = false;
  window.addEventListener('mousemove', function (e) {
    x = e.clientX; y = e.clientY;
    if (!shown) { shown = true; dot.style.opacity = '1'; ring.style.opacity = '1'; rx = x; ry = y; }
    dot.style.transform = 'translate(' + (x - 3) + 'px,' + (y - 3) + 'px)';
  }, { passive: true });
  var half = 42; /* ring box is a fixed 84px - never read layout in the loop */
  (function loop() {
    rx += (x - rx) * 0.16;
    ry += (y - ry) * 0.16;
    ring.style.transform = 'translate(' + (rx - half) + 'px,' + (ry - half) + 'px)';
    requestAnimationFrame(loop);
  })();
  document.addEventListener('mouseover', function (e) {
    var view = e.target.closest('[data-cursor="view"]');
    var act  = e.target.closest('a, button, input, textarea, [data-cursor]');
    docEl.classList.toggle('cursor-view', !!view);
    docEl.classList.toggle('cursor-hover', !!act && !view);
  });
})();

/* ══ MAGNETIC BUTTONS ══ */
(function () {
  if (!finePointer || reduced) return;
  document.querySelectorAll('[data-magnetic]').forEach(function (el) {
    var strength = 0.32;
    el.addEventListener('mousemove', function (e) {
      var r = el.getBoundingClientRect();
      var dx = e.clientX - (r.left + r.width / 2);
      var dy = e.clientY - (r.top + r.height / 2);
      el.style.transform = 'translate(' + dx * strength + 'px,' + dy * strength + 'px)';
    });
    el.addEventListener('mouseleave', function () {
      el.style.transform = '';
    });
  });
})();

/* ══ SERVICE CHAPTERS - full-screen background swaps as you scroll ══ */
function bindChapters() {
  var wrap = document.getElementById('chapters');
  if (!wrap) return;
  var bgs = wrap.querySelectorAll('.ch-bg');
  var panels = wrap.querySelectorAll('.ch-panel');
  var dots = wrap.querySelectorAll('.ch-dot');
  var numEl = document.getElementById('chNum');
  var N = panels.length;
  if (!N) return;
  // each chapter owns ~88vh of scroll; +100vh so the last one holds a full screen
  wrap.style.height = (N * 88 + 100) + 'vh';

  var current = 0, ticking = false;
  function setActive(idx) {
    if (idx === current) return;
    var prev = current; current = idx;
    for (var i = 0; i < N; i++) {
      if (bgs[i]) {
        bgs[i].classList.toggle('on', i === idx);
        bgs[i].classList.toggle('was', i === prev);
      }
      panels[i].classList.toggle('on', i === idx);
      if (dots[i]) dots[i].classList.toggle('on', i === idx);
    }
    if (numEl) numEl.textContent = '0' + (idx + 1);
    if (window.__liquidGo) window.__liquidGo(idx);
  }
  function update() {
    ticking = false;
    var r = wrap.getBoundingClientRect();
    var total = r.height - window.innerHeight;
    if (total <= 0) return;
    var p = Math.min(Math.max(-r.top / total, 0), 0.999);
    setActive(Math.min(N - 1, Math.floor(p * N)));
  }
  function onScroll() {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  update();
}

/* ══ 3D TILT CARDS (pillars) ══ */
function bindTilt() {
  if (!finePointer || reduced) return;
  document.querySelectorAll('.pillar').forEach(function (card) {
    card.addEventListener('mousemove', function (e) {
      var r = card.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width - 0.5;
      var py = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = 'rotateY(' + (px * 10) + 'deg) rotateX(' + (-py * 10) + 'deg) translateZ(8px)';
    });
    card.addEventListener('mouseleave', function () {
      card.style.transform = '';
    });
  });
}

/* ══ FOOTER - giant wordmark drawn in contour lines that ripple under the cursor ══ */
function bindFooterLines() {
  var canvas = document.getElementById('footerLines');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  var img = new Image();
  var LINES = 30;
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var w = 0, h = 0, mask = null;
  var mx = -9999, my = -9999, energy = 0, raf = null;

  function draw(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    var grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, 'rgba(197,232,138,0.8)');
    grad.addColorStop(1, 'rgba(90,154,171,0.8)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.1;
    var gap = h / LINES;
    var R = Math.max(w * 0.13, 120);
    for (var i = 0; i < LINES; i++) {
      var y = gap * (i + 0.5);
      ctx.beginPath();
      for (var x = 0; x <= w; x += 8) {
        var dx = x - mx, dy = y - my;
        var d2 = dx * dx + dy * dy;
        var off = 0;
        if (energy > 0.001 && d2 < R * R) {
          var d = Math.sqrt(d2);
          var fall = 1 - d / R;
          off = Math.sin(d * 0.045 - t * 0.006) * 15 * fall * fall * energy;
        }
        if (x === 0) ctx.moveTo(x, y + off); else ctx.lineTo(x, y + off);
      }
      ctx.stroke();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(mask, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  }
  function loop(t) {
    raf = null;
    draw(t);
    energy *= 0.982;
    if (energy > 0.01) queue();
  }
  function queue() { if (!raf) raf = requestAnimationFrame(loop); }
  function size() {
    var rect = canvas.parentNode.getBoundingClientRect();
    w = Math.max(rect.width, 300);
    h = w * (img.naturalHeight / img.naturalWidth);
    canvas.style.height = h + 'px';
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    mask = document.createElement('canvas');
    mask.width = canvas.width; mask.height = canvas.height;
    mask.getContext('2d').drawImage(img, 0, 0, mask.width, mask.height);
    draw(0);
  }
  img.onload = function () {
    size();
    window.addEventListener('resize', size, { passive: true });
    if (finePointer && !reduced) {
      canvas.addEventListener('mousemove', function (e) {
        var r = canvas.getBoundingClientRect();
        mx = e.clientX - r.left;
        my = e.clientY - r.top;
        energy = 1;
        queue();
      }, { passive: true });
    }
  };
  img.src = '/images/brand/wordmark-white.png';
  if (img.complete && img.naturalWidth) img.onload();
}

/* ══ GSAP SCROLL FX ══ */
function bindScrollFX() {
  if (!hasGsap || reduced) {
    // graceful fallback: show process line + activate steps immediately
    var fill = document.getElementById('process-line-fill');
    if (fill) fill.style.transform = 'scaleY(1)';
    document.querySelectorAll('.process-step').forEach(function (s) { s.classList.add('active'); });
    return;
  }

  // Hero content parallax out
  gsap.to('.hero-frame', {
    yPercent: -14, opacity: 0.25, ease: 'none',
    scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom 30%', scrub: true }
  });

  // About statement - word-by-word ink-in
  var desc = document.getElementById('about-desc');
  if (desc && !desc.dataset.split) {
    desc.dataset.split = '1';
    var words = desc.textContent.trim().split(/\s+/);
    desc.innerHTML = words.map(function (w) { return '<span class="w">' + w + '</span>'; }).join(' ');
    gsap.to(desc.querySelectorAll('.w'), {
      opacity: 1, stagger: 0.045, ease: 'none',
      scrollTrigger: { trigger: desc, start: 'top 82%', end: 'top 32%', scrub: true }
    });
  }

  // Process progress line + step activation
  var fill2 = document.getElementById('process-line-fill');
  if (fill2) {
    gsap.to(fill2, {
      scaleY: 1, ease: 'none',
      scrollTrigger: { trigger: '#process-list', start: 'top 72%', end: 'bottom 45%', scrub: true }
    });
  }
  document.querySelectorAll('.process-step').forEach(function (step) {
    ScrollTrigger.create({
      trigger: step, start: 'top 62%',
      onEnter: function () { step.classList.add('active'); },
      onLeaveBack: function () { step.classList.remove('active'); }
    });
  });

  // Footer giant wordmark: static CSS offset only - the canvas ripple is the effect.
  // (GSAP drift removed: it measured before the canvas sized itself and mis-positioned the wordmark.)
}

/* ══ STATIC CONTENT HELPERS ══
   Services chapters and proof cards are static HTML in index.html (no runtime injection). */
/* Homepage: the three things the studio builds (studio repositioning 2026-11-18). */
var chapterOrder = ['apps','websites','ai-systems'];
var chapterImgs = {
  'apps': '/images/chapters/web-development.jpg',
  'websites': '/images/chapters/brand-identity.jpg',
  'ai-systems': '/images/chapters/ai-automation.jpg'
};
/* Phones get 820px image variants (-m.jpg) - ~80% lighter than the 1920px originals. */
var smallScreen = window.innerWidth < 860;
function imgSrc(src) {
  return smallScreen && /^\/images\/(chapters|work)\/.*\.jpg$/.test(src) ? src.replace(/\.jpg$/, '-m.jpg') : src;
}

/* Crossfade backdrop images while a case is on screen (skipped for reduced motion). */
function bindCaseFades() {
  if (reduced) return;
  document.querySelectorAll('.case-media').forEach(function (media) {
    var imgs = media.querySelectorAll('.cm-img');
    if (imgs.length < 2) return;
    var dots = media.querySelectorAll('.cm-dots i');
    var idx = 0, timer = null;
    var step = function () {
      imgs[idx].classList.remove('on'); if (dots[idx]) dots[idx].classList.remove('on');
      idx = (idx + 1) % imgs.length;
      imgs[idx].classList.add('on'); if (dots[idx]) dots[idx].classList.add('on');
    };
    new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting && !timer) timer = setInterval(step, 3600);
        else if (!en.isIntersecting && timer) { clearInterval(timer); timer = null; }
      });
    }, { threshold: 0.25 }).observe(media);
  });
}


/* ══ LIQUID CHAPTER STAGE - WebGL displacement engine ══
   Supersedes the CSS slat crossfade on machines with a real GPU: chapter
   images melt into each other, breathe with noise, bend with scroll
   velocity, and ripple around the cursor. Any failure (no GL, software
   renderer, shader error, sustained low fps) falls back to the untouched
   CSS pipeline, which setActive keeps driving in parallel. */
function initLiquid() {
  if (reduced || docEl.classList.contains('low-gfx')) return;
  var stage = document.querySelector('.chapters-stage');
  var bgsEl = document.getElementById('chBgs');
  if (!stage || !bgsEl) return;
  var urls = chapterOrder.map(function (s) { return imgSrc(chapterImgs[s]); });

  var canvas = document.createElement('canvas');
  canvas.className = 'ch-liquid';
  canvas.setAttribute('aria-hidden', 'true');
  bgsEl.parentNode.insertBefore(canvas, bgsEl.nextSibling);
  var dead = false;
  function bail() {
    dead = true;
    if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    stage.classList.remove('liquid-on');
    window.__liquidGo = null;
  }
  var gl = canvas.getContext('webgl', { alpha: false, antialias: false });
  if (!gl) return bail();
  var dbg = gl.getExtension('WEBGL_debug_renderer_info');
  var rn = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(rn)) return bail();

  var vsSrc = 'attribute vec2 aP; varying vec2 vUv; void main(){ vUv = aP * 0.5 + 0.5; gl_Position = vec4(aP, 0.0, 1.0); }';
  var fsSrc = [
    'precision mediump float;',
    'varying vec2 vUv;',
    'uniform sampler2D uT0; uniform sampler2D uT1;',
    'uniform vec2 uRes; uniform vec2 uSz0; uniform vec2 uSz1; uniform vec2 uMouse;',
    'uniform float uProg; uniform float uTime; uniform float uVel; uniform float uMStr;',
    'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
    'float noise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);',
    '  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }',
    'float fbm(vec2 p){ return noise(p) * 0.62 + noise(p * 2.3 + 5.2) * 0.26 + noise(p * 5.1 + 1.7) * 0.12; }',
    'vec2 cover(vec2 uv, vec2 img){',
    '  float sr = uRes.x / uRes.y; float ir = img.x / img.y;',
    '  vec2 s = sr > ir ? vec2(1.0, ir / sr) : vec2(sr / ir, 1.0);',
    '  return (uv - 0.5) * s + 0.5; }',
    'void main(){',
    '  vec2 uv = (vUv - 0.5) * 0.97 + 0.5;', /* slight over-zoom hides warp overshoot */
    '  float t = uTime;',
    '  vec2 warp = vec2(fbm(uv * 2.2 + t * 0.055), fbm(uv * 2.2 + 13.7 - t * 0.05)) - 0.5;',
    '  uv += warp * 0.007;',
    '  uv.y += sin(uv.x * 3.14159) * uVel;',
    '  uv.x += sin(uv.y * 6.2832) * uVel * 0.18;',
    '  vec2 asp = vec2(uRes.x / uRes.y, 1.0);',
    '  vec2 dm = (uv - uMouse) * asp;',
    '  float dd = length(dm);',
    '  uv += (dm / max(dd, 0.001)) * exp(-dd * dd * 16.0) * uMStr * 0.03 * sin(t * 3.2 - dd * 12.0);',
    '  float n = fbm(uv * 3.1 + t * 0.03);',
    '  vec2 disp = vec2(n, fbm(uv * 3.1 + 4.2 - t * 0.03)) - 0.5;',
    '  vec4 a = texture2D(uT0, cover(uv + disp * uProg * 0.22, uSz0));',
    '  vec4 b = texture2D(uT1, cover(uv - disp * (1.0 - uProg) * 0.22, uSz1));',
    '  float act = 1.0 - abs(uProg * 2.0 - 1.0);', /* noise edge only mid-transition so idle is pixel-clean */
    '  float m = smoothstep(0.12, 0.88, uProg + (n - 0.5) * 0.28 * act);',
    '  gl_FragColor = mix(a, b, m);',
    '}'
  ].join('\n');

  function sh(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  }
  var vs = sh(gl.VERTEX_SHADER, vsSrc), fs = sh(gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) return bail();
  var pg = gl.createProgram();
  gl.attachShader(pg, vs); gl.attachShader(pg, fs); gl.linkProgram(pg);
  if (!gl.getProgramParameter(pg, gl.LINK_STATUS)) return bail();
  gl.useProgram(pg);

  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var aP = gl.getAttribLocation(pg, 'aP');
  gl.enableVertexAttribArray(aP);
  gl.vertexAttribPointer(aP, 2, gl.FLOAT, false, 0, 0);

  var u = {};
  ['uT0','uT1','uRes','uSz0','uSz1','uMouse','uProg','uTime','uVel','uMStr'].forEach(function (nm) {
    u[nm] = gl.getUniformLocation(pg, nm);
  });
  gl.uniform1i(u.uT0, 0);
  gl.uniform1i(u.uT1, 1);

  var texs = [], sizes = [], loadedTex = [], from = 0, to = 0, p = 1, pending = -1, started = false;
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  /* Sequential lazy loading: don't compete with initial page load. Textures
     start loading only when the user nears the chapters, one at a time, with
     async decode + a yielded upload so no single long task hits the main thread. */
  function loadTex(i) {
    if (dead || i >= urls.length) return;
    var img = new Image();
    function upload() {
      if (dead) return;
      setTimeout(function () {
        if (dead) return;
        var tx = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tx);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
        texs[i] = tx; sizes[i] = [img.naturalWidth, img.naturalHeight]; loadedTex[i] = true;
        if (i === 0 && !started) start();
        if (pending === i) { var pi = pending; pending = -1; go(pi); }
        loadTex(i + 1);
      }, 40);
    }
    img.onload = function () {
      if (img.decode) img.decode().catch(function () {}).then(upload);
      else upload();
    };
    img.onerror = function () { loadTex(i + 1); };
    img.src = urls[i];
  }
  var lazyIO = new IntersectionObserver(function (en) {
    if (en[0].isIntersecting) { lazyIO.disconnect(); loadTex(0); }
  }, { rootMargin: '150% 0px' });
  lazyIO.observe(stage);

  function go(idx) {
    if (dead || idx === to || idx < 0 || idx >= urls.length) return;
    if (!loadedTex[idx]) { pending = idx; return; }
    from = to; to = idx; p = 0;
  }
  window.__liquidGo = go;

  /* cursor + scroll-velocity state */
  var mx = 0.5, my = 0.5, tmx = 0.5, tmy = 0.5, mstr = 0, tstr = 0;
  if (finePointer) {
    stage.addEventListener('mousemove', function (e) {
      var r = stage.getBoundingClientRect();
      var nx = (e.clientX - r.left) / r.width;
      var ny = 1 - (e.clientY - r.top) / r.height;
      tstr = Math.min(1, tstr + Math.abs(nx - tmx) * 6 + Math.abs(ny - tmy) * 6);
      tmx = nx; tmy = ny;
    }, { passive: true });
  }
  var lastY = window.scrollY, vel = 0;

  var inView = false;
  new IntersectionObserver(function (en) { inView = en[0].isIntersecting; }).observe(stage);
  var dpr = Math.min(window.devicePixelRatio || 1, 1.75);
  function resize() {
    canvas.width = Math.round(stage.clientWidth * dpr);
    canvas.height = Math.round(stage.clientHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  window.addEventListener('resize', resize, { passive: true });

  var warm = 0, accum = 0, samples = 0, prev = 0, t0 = 0;
  function start() {
    started = true;
    resize();
    stage.classList.add('liquid-on');
    t0 = prev = performance.now();
    requestAnimationFrame(frame);
  }
  function frame(now) {
    if (dead) return;
    var dt = now - prev; prev = now;
    if (inView && !document.hidden) {
      /* governor: sustained low fps → drop dpr, then hand back to CSS pipeline */
      if (warm > 40 && dt < 250) {
        accum += dt; samples++;
        if (samples >= 90) {
          if (accum / samples > 26) {
            if (dpr > 1) { dpr = 1; resize(); } else return bail();
          }
          accum = 0; samples = 0;
        }
      } else warm++;
      var y = window.scrollY;
      vel += (Math.max(-14, Math.min(14, y - lastY)) * 0.0022 - vel) * 0.075;
      lastY = y;
      mx += (tmx - mx) * 0.06; my += (tmy - my) * 0.06;
      tstr *= 0.94; mstr += (tstr - mstr) * 0.08;
      if (p < 1) p = Math.min(1, p + dt / 1400);
      var pe = 1 - Math.pow(1 - p, 3);
      gl.uniform1f(u.uTime, (now - t0) / 1000);
      gl.uniform1f(u.uProg, pe);
      gl.uniform1f(u.uVel, vel);
      gl.uniform1f(u.uMStr, mstr);
      gl.uniform2f(u.uMouse, mx, my);
      gl.uniform2f(u.uRes, canvas.width, canvas.height);
      gl.uniform2f(u.uSz0, sizes[from][0], sizes[from][1]);
      gl.uniform2f(u.uSz1, sizes[to][0], sizes[to][1]);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texs[from]);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texs[to]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else {
      lastY = window.scrollY;
    }
    requestAnimationFrame(frame);
  }
}

bindChapters();
bindTilt();
bindScrollFX();
bindFooterLines();
bindCaseFades();
initLiquid();
if (hasGsap) ScrollTrigger.refresh();
})();
