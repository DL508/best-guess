/* pm-fx.js — the visual half of the feedback pair. Particles and pops are
   tied to the same events as the audio so that every outcome is signalled
   twice, once for the eye and once for the ear. Anyone who cannot hear the
   suite loses no information, and neither does anyone who mutes it.
   Everything here degrades to nothing under prefers-reduced-motion. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PMFX = factory();
}(typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var FX = {};
  var cv = null, cx = null, parts = [], raf = null, dpr = 1;
  var reduced = false;

  FX.log = [];
  function rec(n, d) { FX.log.push({ n: n, d: d || {} }); if (FX.log.length > 2000) FX.log.splice(0, 1000); }

  FX.init = function (host) {
    if (typeof document === 'undefined') return false;
    try {
      reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (e) { reduced = false; }
    if (cv) return true;
    cv = document.createElement('canvas');
    cv.className = 'fx-layer';
    cv.setAttribute('aria-hidden', 'true');
    (host || document.body).appendChild(cv);
    cx = cv.getContext('2d');
    FX.resize();
    window.addEventListener('resize', FX.resize);
    rec('init');
    return true;
  };

  FX.resize = function () {
    if (!cv) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.floor(window.innerWidth * dpr);
    cv.height = Math.floor(window.innerHeight * dpr);
    cv.style.width = window.innerWidth + 'px';
    cv.style.height = window.innerHeight + 'px';
  };

  function centreOf(elm) {
    if (!elm || !elm.getBoundingClientRect) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    var r = elm.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  function loop() {
    if (!cx) return;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.clearRect(0, 0, cv.width, cv.height);
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.vy += p.g; p.x += p.vx; p.y += p.vy; p.life -= 1;
      p.vx *= p.drag; p.vy *= p.drag;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      var a = Math.max(0, p.life / p.max);
      cx.globalAlpha = a;
      cx.fillStyle = p.color;
      if (p.shape === 'line') {
        cx.strokeStyle = p.color; cx.lineWidth = p.r;
        cx.beginPath(); cx.moveTo(p.x, p.y);
        cx.lineTo(p.x - p.vx * 2.5, p.y - p.vy * 2.5); cx.stroke();
      } else {
        cx.beginPath(); cx.arc(p.x, p.y, p.r * a, 0, 6.2832); cx.fill();
      }
    }
    cx.globalAlpha = 1;
    if (parts.length) raf = requestAnimationFrame(loop);
    else { raf = null; }
  }

  function spawn(n, x, y, opts) {
    if (reduced || !cx) return;
    opts = opts || {};
    for (var i = 0; i < n; i++) {
      var ang = opts.angle != null ? opts.angle + (Math.random() - 0.5) * (opts.spread || 6.2832)
        : Math.random() * 6.2832;
      var spd = (opts.speed || 3) * (0.4 + Math.random());
      var life = (opts.life || 40) * (0.6 + Math.random() * 0.7);
      parts.push({
        x: x, y: y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
        g: opts.gravity == null ? 0.12 : opts.gravity,
        drag: opts.drag == null ? 0.97 : opts.drag,
        r: (opts.size || 3) * (0.5 + Math.random()),
        color: Array.isArray(opts.color) ? opts.color[Math.floor(Math.random() * opts.color.length)] : (opts.color || '#ffc233'),
        shape: opts.shape || 'dot', life: life, max: life
      });
    }
    if (!raf) raf = requestAnimationFrame(loop);
  }

  FX.burst = function (target, opts) {
    var c = target && target.x != null ? target : centreOf(target);
    rec('burst', { n: (opts && opts.count) || 24 });
    spawn((opts && opts.count) || 24, c.x, c.y, opts);
  };

  FX.ignite = function (target) {
    var c = target && target.x != null ? target : centreOf(target);
    rec('ignite');
    spawn(46, c.x, c.y, { color: ['#ffc233', '#fff3c4', '#3ddbe8'], speed: 6, size: 3.4, life: 52, gravity: 0.03, shape: 'line' });
    spawn(18, c.x, c.y, { color: '#ffffff', speed: 2, size: 2, life: 30, gravity: 0 });
  };

  FX.fail = function (target) {
    var c = target && target.x != null ? target : centreOf(target);
    rec('fail');
    spawn(14, c.x, c.y, { color: ['#ff4d6d', '#8d2f42'], speed: 2.4, size: 2.6, life: 26, gravity: 0.28 });
  };

  /* score pops -------------------------------------------------------- */
  FX.pop = function (target, text, kind) {
    rec('pop', { text: text, kind: kind });
    if (typeof document === 'undefined') return;
    var c = target && target.x != null ? target : centreOf(target);
    var d = document.createElement('div');
    d.className = 'fx-pop' + (kind ? ' fx-pop--' + kind : '');
    d.textContent = text;
    d.style.left = c.x + 'px';
    d.style.top = c.y + 'px';
    document.body.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 1100);
  };

  /* screen shake ------------------------------------------------------ */
  FX.shake = function (strength) {
    rec('shake', { strength: strength || 1 });
    if (reduced || typeof document === 'undefined') return;
    var b = document.querySelector('.shell') || document.body;
    b.classList.remove('shake-1', 'shake-2');
    void b.offsetWidth;
    b.classList.add((strength || 1) > 1 ? 'shake-2' : 'shake-1');
    setTimeout(function () { b.classList.remove('shake-1', 'shake-2'); }, 420);
  };

  FX.flash = function (color) {
    rec('flash', { color: color });
    if (reduced || typeof document === 'undefined') return;
    var d = document.createElement('div');
    d.className = 'fx-flash';
    d.style.background = color || 'rgba(255,255,255,.16)';
    document.body.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 320);
  };

  FX.clear = function () { parts.length = 0; };
  FX.count = function (n) { return FX.log.filter(function (e) { return e.n === n; }).length; };
  FX.reset = function () { FX.log.length = 0; };
  FX.reduced = function () { return reduced; };

  return FX;
}));
