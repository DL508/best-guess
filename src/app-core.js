/* app-core.js — shell, HUD, and the shared feedback bus.

   The architectural change from the first build: every experiment now routes
   its outcomes through one place (App.award / App.penalise / App.reveal), so
   pacing, scoring, sound and particles are consistent across all five and can
   be tested as a unit. Games no longer hand-roll their own feedback. */
var App = (function () {
  'use strict';

  var reduced = false;
  try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  /* ------------------------------------------------------------ helpers */
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null) return;
      if (k === 'text') n.textContent = v;
      else if (k === 'html') n.innerHTML = v;
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'style') n.setAttribute('style', v);
      else n.setAttribute(k, v);
    });
    (kids || []).forEach(function (c) { if (c != null) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function svg(tag, attrs, kids) {
    var n = document.createElementNS('http://www.w3.org/2000/svg', tag);
    attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) { if (attrs[k] != null) n.setAttribute(k, attrs[k]); });
    (kids || []).forEach(function (c) { n.appendChild(c); });
    return n;
  }
  var q = function (s) { return document.querySelector(s); };
  function clear(n) { while (n && n.firstChild) n.removeChild(n.firstChild); return n; }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, reduced ? Math.min(ms, 90) : ms); }); }
  var pct = function (x) { return Math.round(x * 100) + '%'; };
  var signed = function (x, d) { return (x >= 0 ? '+' : '') + x.toFixed(d == null ? 2 : d); };

  function kv(k, v) { return el('div', { class: 'kv' }, [el('span', { text: k }), el('span', { text: String(v) })]); }
  function meter(frac, colorVar) {
    return el('div', { class: 'meter', style: '--c:var(' + (colorVar || '--sense') + ')' },
      [el('i', { style: 'width:' + Math.round(Math.max(0, Math.min(1, frac)) * 100) + '%' })]);
  }
  function slab(title, kids) { return el('div', { class: 'slab' }, [el('h4', { text: title })].concat(kids || [])); }
  function ctl(label, valueText, input) {
    return el('div', { class: 'ctl' }, [
      el('label', {}, [el('span', { text: label }), el('b', { text: valueText })]),
      input
    ]);
  }
  // A neutral 18% grey viewing window. Stimuli must never sit on a tinted field.
  function aperture(tag) { return el('div', { class: 'aperture aperture--open', 'data-tag': tag || 'neutral 18%' }); }

  /* -------------------------------------------------------------- state */
  var App = {
    games: {}, results: {}, meta: {},
    demoMode: false,
    score: null,
    el: el, svg: svg, q: q, clear: clear, sleep: sleep, pct: pct, signed: signed,
    kv: kv, meter: meter, slab: slab, ctl: ctl, aperture: aperture, reduced: reduced
  };

  var COLORS = { colour: '--memory', grid: '--sense', pincer: '--inhibit', gradient: '--deep', ignition: '--warn' };
  App.colorOf = function (id) { return COLORS[id] || '--sense'; };

  /* -------------------------------------------------- audio + FX plumbing */
  var A = (typeof PMAudio !== 'undefined') ? PMAudio : null;
  var FX = (typeof PMFX !== 'undefined') ? PMFX : null;
  App.audio = A; App.fx = FX;

  App.sound = function (name, arg) {
    if (!A || typeof A[name] !== 'function') return;
    try { A[name](arg); } catch (e) {}
  };

  /* --------------------------------------------------------- the HUD bus
     Everything that can be right or wrong goes through here, so an outcome
     always fires the same triple: score, sound, particles. */
  App.hud = function () {
    var s = App.score;
    if (!s) return;
    var sc = q('#hud-score'); if (sc) sc.textContent = s.points.toLocaleString();
    var st = q('#hud-streak'), sn = q('#hud-streak-n');
    if (st) st.setAttribute('data-on', s.streak > 0 ? '1' : '0');
    if (sn) sn.textContent = s.streak;
  };

  App.award = function (target, base, rt, fast, slow) {
    var bonus = rt != null ? PM.scoring.speed(rt, fast || 300, slow || 1200) : 0;
    var r = PM.scoring.hit(App.score, base, bonus);
    App.hud();
    if (FX) {
      FX.pop(target, '+' + r.points, 'good');
      FX.burst(target, { color: ['#58d68d', '#35c8de'], count: 14, speed: 3.4, size: 2.6 });
    }
    if (r.streak > 1 && r.streak % 3 === 0) {
      App.sound('streak', r.streak);
      if (FX) { FX.pop(target, '\u00d7' + r.mult, 'big'); FX.shake(1); }
    } else {
      App.sound('ok');
    }
    return r;
  };

  App.penalise = function (target, amount, label) {
    var r = PM.scoring.miss(App.score, amount || 0);
    App.hud();
    App.sound('bad');
    if (FX) { FX.pop(target, label || (amount ? '-' + amount : 'miss'), 'bad'); FX.fail(target); }
    return r;
  };

  App.reveal = function (target) {
    App.sound('ignite');
    if (FX) { FX.ignite(target); FX.flash('rgba(242,182,50,.10)'); }
  };

  /* ---------------------------------------------------- circuit (signature)
     Live diagram of the Tao et al. pincer. Packet flow rate and edge weight
     both track the current gains, so the mechanism reads at a glance. */
  function Circuit(host, opts) {
    opts = opts || {};
    var W = 460, H = 300;
    var s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img' });
    var NODES = {
      retina:  { x: 46,  y: 250, r: 17, label: 'retina',   c: '#8d97a6' },
      v1:      { x: 168, y: 196, r: 30, label: 'V1',       c: '#35c8de' },
      pulv:    { x: 168, y: 78,  r: 25, label: 'pulvinar', c: '#ef3f6b' },
      insula:  { x: 336, y: 78,  r: 27, label: 'insula',   c: '#f2b632' },
      higher:  { x: 336, y: 232, r: 24, label: 'higher',   c: '#9b7bf0' }
    };
    var EDGES = [
      { id: 'feed',    from: 'retina', to: 'v1',     kind: 'exc', c: '#8d97a6', fixed: 0.6 },
      { id: 'out',     from: 'v1',     to: 'higher', kind: 'exc', c: '#35c8de', gate: true },
      { id: 'insulaV1',      from: 'insula', to: 'v1',   kind: 'exc', c: '#f2b632' },
      { id: 'insulaPulvinar',from: 'insula', to: 'pulv', kind: 'inh', c: '#ef3f6b' },
      { id: 'pulvinarV1',    from: 'pulv',   to: 'v1',   kind: 'inh', c: '#ef3f6b' }
    ];

    var defs = svg('defs');
    var glow = svg('filter', { id: 'cg' + (opts.uid || ''), x: '-50%', y: '-50%', width: '200%', height: '200%' });
    glow.appendChild(svg('feGaussianBlur', { stdDeviation: '3.2', result: 'b' }));
    var mg = svg('feMerge'); mg.appendChild(svg('feMergeNode', { in: 'b' })); mg.appendChild(svg('feMergeNode', { in: 'SourceGraphic' }));
    glow.appendChild(mg); defs.appendChild(glow); s.appendChild(defs);

    function path(a, b, bow) {
      var A0 = NODES[a], B0 = NODES[b];
      var mx = (A0.x + B0.x) / 2, my = (A0.y + B0.y) / 2;
      var dx = B0.x - A0.x, dy = B0.y - A0.y, len = Math.hypot(dx, dy) || 1;
      var nx = -dy / len, ny = dx / len, k = (bow || 0);
      var ax = A0.x + dx / len * A0.r, ay = A0.y + dy / len * A0.r;
      var bx = B0.x - dx / len * (B0.r + 7), by = B0.y - dy / len * (B0.r + 7);
      return { d: 'M' + ax + ',' + ay + ' Q' + (mx + nx * k) + ',' + (my + ny * k) + ' ' + bx + ',' + by,
        ex: bx, ey: by, dx: dx / len, dy: dy / len };
    }

    var edgeEls = {};
    EDGES.forEach(function (e) {
      var p = path(e.from, e.to, e.id === 'insulaV1' ? -46 : 0);
      var line = svg('path', { d: p.d, fill: 'none', stroke: e.c, 'stroke-width': 2,
        'stroke-opacity': .45, 'stroke-linecap': 'round' });
      s.appendChild(line);
      // inhibitory endings are drawn as a bar, excitatory as an arrowhead
      var cap;
      if (e.kind === 'inh') {
        cap = svg('line', { x1: p.ex - p.dy * 7, y1: p.ey + p.dx * 7, x2: p.ex + p.dy * 7, y2: p.ey - p.dx * 7,
          stroke: e.c, 'stroke-width': 3, 'stroke-linecap': 'round' });
      } else {
        var a1 = p.ex - p.dx * 8 - p.dy * 4.5, b1 = p.ey - p.dy * 8 + p.dx * 4.5;
        var a2 = p.ex - p.dx * 8 + p.dy * 4.5, b2 = p.ey - p.dy * 8 - p.dx * 4.5;
        cap = svg('polygon', { points: p.ex + ',' + p.ey + ' ' + a1 + ',' + b1 + ' ' + a2 + ',' + b2, fill: e.c });
      }
      s.appendChild(cap);
      var dot = svg('circle', { r: 3, fill: e.c, opacity: 0, filter: 'url(#cg' + (opts.uid || '') + ')' });
      s.appendChild(dot);
      edgeEls[e.id] = { line: line, dot: dot, cap: cap, spec: e, geo: p, phase: Math.random() };
    });

    Object.keys(NODES).forEach(function (k) {
      var n = NODES[k];
      s.appendChild(svg('circle', { cx: n.x, cy: n.y, r: n.r, fill: '#191d24', stroke: n.c, 'stroke-width': 2 }));
      var t = svg('text', { x: n.x, y: n.y + n.r + 15, 'text-anchor': 'middle', fill: n.c,
        'font-family': 'IBM Plex Mono, monospace', 'font-size': 10.5, 'letter-spacing': '.06em' });
      t.textContent = n.label; s.appendChild(t);
    });

    host.appendChild(s);

    var gains = opts.gains || { insulaV1: .4, insulaPulvinar: .4, pulvinarV1: .35 };
    var raf = null, t = 0, alive = true;

    function strengthOf(id) {
      if (id === 'feed') return 0.6;
      if (id === 'out') return Math.max(0.05, 1 - gains.insulaPulvinar * 0.9) * (1 - gains.pulvinarV1 * 0.5);
      return gains[id] != null ? gains[id] : 0.4;
    }

    function frame() {
      if (!alive) return;
      t += 0.016;
      EDGES.forEach(function (e) {
        var g = edgeEls[e.id], str = strengthOf(e.id);
        g.line.setAttribute('stroke-width', (1 + str * 3.6).toFixed(2));
        g.line.setAttribute('stroke-opacity', (0.22 + str * 0.6).toFixed(2));
        var speed = 0.16 + str * 0.75;
        g.phase = (g.phase + speed * 0.016) % 1;
        var L = 0; try { L = g.line.getTotalLength(); } catch (err) { L = 0; }
        if (L > 0) {
          var pt = g.line.getPointAtLength(g.phase * L);
          g.dot.setAttribute('cx', pt.x); g.dot.setAttribute('cy', pt.y);
          g.dot.setAttribute('opacity', str > 0.06 ? (0.35 + str * 0.65).toFixed(2) : 0);
          g.dot.setAttribute('r', (2 + str * 2.4).toFixed(2));
        }
      });
      raf = requestAnimationFrame(frame);
    }
    if (!reduced) raf = requestAnimationFrame(frame);
    else frame(), (raf && cancelAnimationFrame(raf));

    return {
      el: s,
      set: function (g) { gains = g; },
      stop: function () { alive = false; if (raf) cancelAnimationFrame(raf); }
    };
  }
  App.Circuit = Circuit;

  /* -------------------------------------------------------------- router */
  App.buildRail = function () {
    var rail = q('#rail'); if (!rail) return;
    clear(rail);
    PM.GAMES.forEach(function (g) {
      var done = !!App.results[g.id];
      var c = el('button', { class: 'card' + (done ? ' is-done' : ''), style: '--c:var(' + App.colorOf(g.id) + ')',
        onclick: function () { App.open(g.id); } }, [
        el('div', { class: 'num', text: g.n }),
        el('h3', { text: g.title }),
        el('div', { class: 'sub', text: g.sub })
      ]);
      if (done) c.appendChild(el('div', { class: 'done', text: '\u2713 done' }));
      rail.appendChild(c);
    });
    App.buildBars();
  };

  App.buildBars = function () {
    var bars = q('#bars'); if (!bars) return;
    clear(bars);
    PM.GAMES.forEach(function (g) {
      var done = !!App.results[g.id];
      var b = el('button', { class: 'bar' + (done ? ' on' : '') + (App.current === g.id ? ' active' : ''),
        style: '--c:var(' + App.colorOf(g.id) + ');--fill:' + (done ? 1 : 0),
        title: g.n + ' — ' + g.title, 'aria-label': g.n + ' ' + g.title,
        onclick: function () { App.open(g.id); } }, [el('span', { class: 'bar-n', text: g.n })]);
      bars.appendChild(b);
    });
  };

  App.open = function (id) {
    var g = PM.GAMES.filter(function (x) { return x.id === id; })[0];
    if (!g || !App.games[id]) return;
    App.current = id;
    if (A) A.unlock();
    App.sound('whoosh');
    var stage = q('#stage'); clear(stage);
    var host = el('section', { class: 'panel fade-in', style: '--c:var(' + App.colorOf(id) + ')' }, [
      el('div', { class: 'panel-head' }, [
        el('p', { class: 'eyebrow', text: 'Experiment ' + g.n + ' \u00b7 ' + g.sub }),
        el('h2', { text: g.title }),
        el('p', { class: 'claim', text: g.claim })
      ]),
      el('div', { class: 'panel-body' })
    ]);
    stage.appendChild(host);
    App.buildBars();
    try { host.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }); } catch (e) {}
    App.games[id]({ host: host.querySelector('.panel-body'), game: g, demo: App.demoMode });
  };

  App.finish = function (id, result, debrief, host, frac) {
    App.results[id] = result;
    App.buildRail();
    App.renderSummary();

    var g = PM.GAMES.filter(function (x) { return x.id === id; })[0];
    var medal = PM.scoring.medal(frac == null ? 0.5 : frac);
    App.sound('medal', medal.id);
    if (FX) FX.burst(q('#hud-score'), { color: ['#f2b632', '#58d68d', '#35c8de'], count: 30, speed: 5, life: 55 });

    var idx = PM.GAMES.map(function (x) { return x.id; }).indexOf(id);
    var next = PM.GAMES[idx + 1];

    var box = el('div', { class: 'debrief fade-in', style: '--c:var(' + App.colorOf(id) + ')' }, [
      el('div', { class: 'medal medal--' + medal.id }, [
        el('span', { text: medal.id === 'none' ? '\u25cf' : '\u2605' }),
        el('span', { text: medal.label })
      ]),
      el('h4', { text: debrief.title }),
      el('div', { html: debrief.body }),
      el('div', { class: 'src', text: g.source }),
      el('div', { class: 'debrief-actions' }, [
        next
          ? el('button', { class: 'btn', onclick: function () { App.open(next.id); } }, ['Next: ' + next.title])
          : el('button', { class: 'btn', onclick: function () { q('#summary-panel').scrollIntoView({ behavior: 'smooth' }); } }, ['See your index']),
        el('button', { class: 'btn btn--ghost', onclick: function () { App.open(id); } }, ['Run it again'])
      ])
    ]);
    host.appendChild(box);
    try { box.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' }); } catch (e) {}
  };

  App.renderSummary = function () {
    var body = q('#summary-body'); if (!body) return;
    clear(body);
    var s = PM.session.summarise(App.results);
    if (!s.completed) {
      body.appendChild(el('p', { class: 'readout', text: 'Nothing measured yet. Run an experiment and this fills in.' }));
      return;
    }
    var rows = el('div', { class: 'summary' });
    PM.session.AXES.forEach(function (ax) {
      var v = s.axes[ax.id];
      rows.appendChild(el('div', { class: 'axis-row' }, [
        el('div', { class: 'nm', text: ax.label }),
        v == null ? el('div', { class: 'readout', text: 'not run' }) : meter(v / 100, App.colorOf(
          { memoryColour: 'colour', implicit: 'grid', priorWeight: 'pincer', narration: 'gradient', retrieval: 'ignition' }[ax.id])),
        el('div', { class: 'vl', text: v == null ? '\u2014' : Math.round(v) })
      ]));
    });
    body.appendChild(el('div', { class: 'split' }, [
      rows,
      el('div', {}, [
        el('div', { class: 'index-big', text: String(Math.round(s.constructionIndex)) }),
        el('div', { class: 'band', style: 'color:var(--memory)', text: s.band }),
        el('p', { class: 'readout', style: 'margin-top:12px', text: s.caption }),
        el('p', { class: 'tiny', style: 'margin-top:10px', text: s.completed + ' of 5 experiments contributing. Score ' + (App.score ? App.score.points.toLocaleString() : 0) + ', best streak ' + (App.score ? App.score.best : 0) + '.' })
      ])
    ]));
  };

  /* ---------------------------------------------------------------- boot */
  App.boot = function () {
    App.score = PM.scoring.create();

    if (FX) FX.init();
    if (A) A.init();

    var legend = q('#legend');
    if (legend) ['--memory', '--sense', '--inhibit', '--good', '--warn', '--deep'].forEach(function (c) {
      legend.appendChild(el('div', { style: 'background:var(' + c + ')' }));
    });

    var mute = q('#mute-btn');
    if (mute) mute.addEventListener('click', function () {
      var m = !(A && A.isMuted());
      if (A) { A.unlock(); A.setMuted(m); }
      mute.setAttribute('aria-pressed', String(m));
      mute.title = m ? 'Unmute sound' : 'Mute sound';
    });

    var hero = q('#hero-circuit');
    if (hero) {
      var c = Circuit(hero, { uid: 'hero' });
      if (!reduced) {
        var t = 0;
        setInterval(function () {
          t += 0.02;
          var a = (Math.sin(t) + 1) / 2;
          c.set({ insulaV1: 0.12 + a * 0.8, insulaPulvinar: 0.1 + a * 0.85, pulvinarV1: 0.1 + a * 0.7 });
        }, 60);
      }
    }

    var start = q('#start-btn');
    if (start) start.addEventListener('click', function () { App.open('colour'); });
    var demo = q('#demo-btn');
    if (demo) demo.addEventListener('click', function () { App.demoMode = true; App.open('colour'); });

    App.buildRail();
    App.renderSummary();
    App.hud();

    try {
      var p = new URLSearchParams(location.search);
      if (p.get('demo') === '1') App.demoMode = true;
      if (p.get('game')) App.open(p.get('game'));
      else if (App.demoMode) App.open('colour');
    } catch (e) {}
  };

  return App;
})();
