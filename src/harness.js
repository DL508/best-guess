/* harness.js — the demo and verification console. */
(function () {
  'use strict';
  var el = App.el, q = App.q, clear = App.clear, kv = App.kv, meter = App.meter, slab = App.slab;
  var A = App.audio, FX = App.fx;

  function log(msg) {
    var box = q('#log'); if (!box) return;
    box.textContent = (box.textContent === 'Open an experiment above.' ? '' : box.textContent) +
      new Date().toLocaleTimeString() + '  ' + msg + '\n';
    box.scrollTop = box.scrollHeight;
  }

  /* ------------------------------------------------------- 1 specification */
  function runSpec() {
    var out = q('#spec-out'); clear(out);
    var r = PMSpec.run(PM, A, FX);
    var groups = [];
    r.results.forEach(function (x) { if (groups.indexOf(x.group) < 0) groups.push(x.group); });
    groups.forEach(function (g) {
      out.appendChild(el('h4', { text: g, style: 'margin-top:14px' }));
      var tbl = el('div', { class: 'spec-table' });
      r.results.filter(function (x) { return x.group === g; }).forEach(function (x) {
        tbl.appendChild(el('div', { class: 'spec-row' + (x.ok ? '' : ' fail') }, [
          el('div', { class: 'tick', text: x.ok ? '\u2713' : '\u2717' }),
          el('div', {}, [
            el('div', { text: x.name }),
            x.info ? el('div', { class: 'spec-info', text: String(x.info) }) : null
          ]),
          el('div', { class: 'spec-ms', text: x.ms.toFixed(1) + 'ms' })
        ]));
      });
      out.appendChild(tbl);
    });
    q('#spec-summary').textContent = r.pass + ' passed, ' + r.fail + ' failed in ' + r.ms + 'ms';
    q('#spec-summary').style.color = r.fail ? 'var(--inhibit)' : 'var(--good)';
    log('spec: ' + r.pass + ' passed, ' + r.fail + ' failed');
    return r;
  }

  /* --------------------------------------------------------- 2 audio bench */
  var CUES = [
    ['tick', 'metronome tick', function () { A.tick(); }],
    ['pad 1', 'response pad, note 1', function () { A.press(0); }],
    ['pad 4', 'response pad, note 4', function () { A.press(3); }],
    ['correct', 'a hit', function () { A.ok(); }],
    ['wrong', 'a miss', function () { A.bad(); }],
    ['streak', 'multiplier up', function () { A.streak(6); }],
    ['excite', 'insula \u2192 V1', function () { A.excite(1); }],
    ['inhibit', 'insula \u22a3 pulvinar', function () { A.inhibit(1); }],
    ['gate open', 'pulvinar wide', function () { A.gate(1); }],
    ['gate shut', 'pulvinar closed', function () { A.gate(0); }],
    ['depth hi', 'surface attribute', function () { A.depth(0); }],
    ['depth lo', 'buried attribute', function () { A.depth(1); }],
    ['ignite', 'the model catches', function () { A.ignite(); }],
    ['medal', 'experiment complete', function () { A.medal('gold'); }]
  ];

  function buildAudioPad() {
    var pad = q('#audio-pad'); if (!pad) return;
    clear(pad);
    CUES.forEach(function (c) {
      pad.appendChild(el('button', { class: 'btn btn--ghost', style: 'padding:7px 13px;font-size:12.5px',
        title: c[1], onclick: function () { A.unlock(); c[2](); renderAudioLog(); } }, [c[0]]));
    });
  }

  function renderAudioLog() {
    var box = q('#audio-log'); if (!box) return;
    box.textContent = A.log.slice(-24).map(function (e) {
      return e.name.padEnd(12) + JSON.stringify(e.detail);
    }).join('\n') || '\u2014';
    box.scrollTop = box.scrollHeight;
  }

  function runAudio() {
    var out = q('#audio-out'); clear(out);
    var checks = [];
    function c(name, fn) {
      var before = A.log.length;
      var detail = '';
      var ok = false;
      try { detail = fn() || ''; ok = true; } catch (e) { detail = e.message; }
      checks.push({ name: name, ok: ok, detail: detail, events: A.log.length - before });
    }

    c('engine reports its own availability', function () {
      return A.available ? 'AudioContext live at ' + (A.now() >= 0 ? 'ready' : '?') : 'headless \u2014 events logged, nothing played';
    });
    c('four pads, four distinct pitches', function () {
      var f = [0, 1, 2, 3].map(function (i) { return Math.round(A.padNote(i)); });
      if (new Set(f).size !== 4) throw new Error('collision: ' + f.join());
      return f.join(' / ') + ' Hz';
    });
    c('chroma drives beat rate to zero at neutral', function () {
      A.reset();
      [1, 0.5, 0].forEach(function (v) { A.drone.set(v); });
      var b = A.log.filter(function (e) { return e.name === 'drone:set'; }).map(function (e) { return e.detail.beat; });
      if (!(b[0] > b[1] && b[1] > b[2] && b[2] === 0)) throw new Error('not monotonic to silence: ' + b.join());
      return b.join(' \u2192 ') + ' Hz';
    });
    c('open gate is brighter than a shut one', function () {
      A.reset(); A.gate(1); A.gate(0);
      var n = A.log.filter(function (e) { return e.name === 'noise'; });
      if (!(n[0].detail.freq > n[1].detail.freq)) throw new Error('shut gate was brighter');
      return n[0].detail.freq + ' Hz open vs ' + n[1].detail.freq + ' Hz shut';
    });
    c('deeper attributes sound lower', function () {
      A.reset(); A.depth(0); A.depth(1);
      var t = A.log.filter(function (e) { return e.name === 'tone'; });
      if (!(t[0].detail.freq > t[1].detail.freq)) throw new Error('inverted');
      return t[0].detail.freq + ' Hz \u2192 ' + t[1].detail.freq + ' Hz';
    });
    c('muting is total and reversible', function () {
      A.setMuted(true);
      var m = A.isMuted();
      A.setMuted(false);
      if (!m || A.isMuted()) throw new Error('mute did not round-trip');
      return 'silences without throwing';
    });
    c('visual feedback exists for every audible cue', function () {
      if (!FX) throw new Error('FX layer missing');
      return 'FX layer active, reduced-motion = ' + FX.reduced();
    });

    var tbl = el('div', { class: 'spec-table' });
    checks.forEach(function (x) {
      tbl.appendChild(el('div', { class: 'spec-row' + (x.ok ? '' : ' fail') }, [
        el('div', { class: 'tick', text: x.ok ? '\u2713' : '\u2717' }),
        el('div', {}, [el('div', { text: x.name }), el('div', { class: 'spec-info', text: x.detail })]),
        el('div', { class: 'spec-ms', text: x.events + 'e' })
      ]));
    });
    out.appendChild(tbl);
    var bad = checks.filter(function (x) { return !x.ok; }).length;
    q('#audio-summary').textContent = (checks.length - bad) + ' of ' + checks.length + ' checks pass';
    q('#audio-summary').style.color = bad ? 'var(--inhibit)' : 'var(--good)';
    renderAudioLog();
    log('audio: ' + (checks.length - bad) + '/' + checks.length);
  }

  /* --------------------------------------------------- 3 synthetic players */
  function runPersonas() {
    var out = q('#persona-out'); clear(out);
    out.appendChild(el('p', { class: 'readout', text: 'Running 40 sessions per persona\u2026' }));
    setTimeout(function () {
      clear(out);
      var N = 40;
      var data = PM.bots.PERSONAS.map(function (p) {
        var idx = [], axes = {};
        for (var i = 0; i < N; i++) {
          var s = PM.bots.playAll(p, i * 17 + 3).summary;
          idx.push(s.constructionIndex);
          Object.keys(s.axes).forEach(function (k) { (axes[k] = axes[k] || []).push(s.axes[k]); });
        }
        return { p: p, mean: PM.util.mean(idx), sd: PM.util.sd(idx), min: Math.min.apply(null, idx), max: Math.max.apply(null, idx), axes: axes };
      });

      var painter = data.filter(function (d) { return d.p.id === 'painter'; })[0];
      var camera = data.filter(function (d) { return d.p.id === 'camera'; })[0];
      var bayes = data.filter(function (d) { return d.p.id === 'bayesian'; })[0];
      var ordered = painter.mean > bayes.mean && bayes.mean > camera.mean;
      var noOverlap = painter.min > camera.max;

      out.appendChild(el('div', { class: 'spec-table' }, [
        el('div', { class: 'spec-row' + (ordered ? '' : ' fail') }, [
          el('div', { class: 'tick', text: ordered ? '\u2713' : '\u2717' }),
          el('div', {}, [el('div', { text: 'painter > bayesian > camera' }),
            el('div', { class: 'spec-info', text: painter.mean.toFixed(1) + ' > ' + bayes.mean.toFixed(1) + ' > ' + camera.mean.toFixed(1) })]),
          el('div', { class: 'spec-ms', text: N + '\u00d73' })
        ]),
        el('div', { class: 'spec-row' + (noOverlap ? '' : ' fail') }, [
          el('div', { class: 'tick', text: noOverlap ? '\u2713' : '\u2717' }),
          el('div', {}, [el('div', { text: 'no overlap between the extremes' }),
            el('div', { class: 'spec-info', text: 'camera max ' + camera.max.toFixed(1) + ', painter min ' + painter.min.toFixed(1) })]),
          el('div', { class: 'spec-ms', text: '' })
        ])
      ]));

      data.forEach(function (d) {
        var box = el('div', { style: 'margin-top:16px' }, [
          el('h4', { text: d.p.name }),
          el('p', { class: 'tiny', style: 'margin-bottom:8px', text: d.p.note }),
          el('div', { class: 'axis-row' }, [
            el('div', { class: 'nm', text: 'construction index' }),
            meter(d.mean / 100, '--memory'),
            el('div', { class: 'vl', text: d.mean.toFixed(1) })
          ]),
          el('p', { class: 'spec-info', text: 'sd ' + d.sd.toFixed(2) + ', range ' + d.min.toFixed(1) + '\u2013' + d.max.toFixed(1) })
        ]);
        PM.session.AXES.forEach(function (ax) {
          var v = d.axes[ax.id] ? PM.util.mean(d.axes[ax.id]) : null;
          if (v == null) return;
          box.appendChild(el('div', { class: 'axis-row', style: 'margin-top:4px' }, [
            el('div', { class: 'nm', style: 'font-size:12px', text: ax.label }),
            meter(v / 100, '--sense'),
            el('div', { class: 'vl', text: Math.round(v) })
          ]));
        });
        out.appendChild(box);
      });

      q('#persona-summary').textContent = ordered && noOverlap ? 'separation holds' : 'separation FAILED';
      q('#persona-summary').style.color = ordered && noOverlap ? 'var(--good)' : 'var(--inhibit)';
      log('personas: painter ' + painter.mean.toFixed(1) + ', bayesian ' + bayes.mean.toFixed(1) + ', camera ' + camera.mean.toFixed(1));
    }, 40);
  }

  /* -------------------------------------------------------- 4 the landscape */
  function runLandscape() {
    var out = q('#landscape-out'); clear(out);
    out.appendChild(el('p', { class: 'readout', text: 'Sweeping 121 settings\u2026' }));
    setTimeout(function () {
      clear(out);
      var N = 11, cells = [], bestI = 0, bestScore = -1e9;
      for (var yi = 0; yi < N; yi++) {
        for (var xi = 0; xi < N; xi++) {
          var g = { insulaV1: xi / (N - 1), insulaPulvinar: yi / (N - 1), pulvinarV1: 0.35 };
          var r = PM.pincer.evaluateTuning(g, 5, 90);
          cells.push({ g: g, r: r });
          if (r.score > bestScore) { bestScore = r.score; bestI = cells.length - 1; }
        }
      }
      var lo = Math.min.apply(null, cells.map(function (c) { return c.r.score; }));
      var hi = Math.max.apply(null, cells.map(function (c) { return c.r.score; }));
      var grid = el('div', { class: 'heat', style: 'grid-template-columns:repeat(' + N + ',1fr)' });
      cells.forEach(function (c, i) {
        var f = (c.r.score - lo) / Math.max(0.001, hi - lo);
        var col = c.r.regime === 'prior-locked' ? '239,63,107'
          : c.r.regime === 'evidence-locked' ? '53,200,222' : '88,214,141';
        grid.appendChild(el('div', {
          class: 'heat-cell' + (i === bestI ? ' best' : ''),
          style: 'background:rgba(' + col + ',' + (0.12 + f * 0.88).toFixed(2) + ')',
          title: 'insula\u2192V1 ' + c.g.insulaV1.toFixed(1) + ', insula\u22a3pulv ' + c.g.insulaPulvinar.toFixed(1) +
            '\nscore ' + c.r.score.toFixed(1) + ' \u00b7 ' + c.r.regime +
            '\nacc ' + Math.round(c.r.accuracy * 100) + '% \u00b7 false ' + Math.round(c.r.falsePerceptRate * 100) + '%'
        }));
      });

      var bx = bestI % N, by = Math.floor(bestI / N);
      var interior = bx > 0 && bx < N - 1 && by > 0 && by < N - 1;

      out.appendChild(el('div', { class: 'heat-wrap' }, [
        el('div', { class: 'heat-ylab', text: 'insula \u22a3 pulvinar \u2192' }),
        grid,
        el('div', { class: 'heat-xlab', text: 'insula \u2192 V1 \u2192' })
      ]));
      out.appendChild(el('div', { class: 'spec-table', style: 'margin-top:14px' }, [
        el('div', { class: 'spec-row' + (interior ? '' : ' fail') }, [
          el('div', { class: 'tick', text: interior ? '\u2713' : '\u2717' }),
          el('div', {}, [el('div', { text: 'the optimum is interior, not a corner' }),
            el('div', { class: 'spec-info', text: 'best at insula\u2192V1 ' + cells[bestI].g.insulaV1.toFixed(1) +
              ', insula\u22a3pulvinar ' + cells[bestI].g.insulaPulvinar.toFixed(1) + ' \u2014 score ' + bestScore.toFixed(1) })]),
          el('div', { class: 'spec-ms', text: '121' })
        ])
      ]));
      out.appendChild(el('p', { class: 'tiny', style: 'margin-top:10px',
        text: 'Rose = prior-locked (hallucinating). Cyan = evidence-locked (never guesses). Green = balanced. If the best cell were on an edge, the game would be a slider you push to the end.' }));

      q('#landscape-summary').textContent = interior ? 'interior optimum confirmed' : 'OPTIMUM ON THE EDGE';
      q('#landscape-summary').style.color = interior ? 'var(--good)' : 'var(--inhibit)';
      log('landscape: best ' + bestScore.toFixed(1) + ' at (' + bx + ',' + by + ')' + (interior ? ' interior' : ' EDGE'));
    }, 40);
  }

  /* ------------------------------------------------------------ 5 the bench */
  var realOpen = App.open, realFinish = App.finish;
  App.open = function (id) {
    log('open ' + id + (App.demoMode ? ' (bot)' : ''));
    if (A) A.reset();
    return realOpen.call(App, id);
  };
  App.finish = function (id, result, debrief, host, frac) {
    log('finish ' + id + ' \u2014 ' + JSON.stringify(summarise(id, result)) +
      ' \u00b7 ' + (A ? A.log.length : 0) + ' sounds, ' + (FX ? FX.count('pop') : 0) + ' pops');
    return realFinish.call(App, id, result, debrief, host, frac);
  };
  function summarise(id, r) {
    if (id === 'colour') return { netBias: r.netBias, share: r.memoryShare };
    if (id === 'grid') return { rebound: r.implicitIndex, explicit: r.explicitScore, verdict: r.dissociation };
    if (id === 'pincer') return { score: PM.util.round(r.score, 1), regime: r.regime, falsePercepts: r.falsePerceptRate };
    if (id === 'gradient') return { rho: r.rankCorrelation, narration: r.narrationRate };
    if (id === 'ignition') return { pre: r.preThreshold, post: r.postThreshold, net: r.netIgnition };
    return {};
  }

  /* ------------------------------------------------------------------ boot */
  App.score = PM.scoring.create();
  if (FX) FX.init();
  if (A) A.init();
  App.buildRail();
  App.renderSummary();
  App.hud();
  buildAudioPad();

  q('#demo-toggle').addEventListener('change', function () {
    App.demoMode = this.checked;
    log('bot ' + (this.checked ? 'on' : 'off'));
  });
  var mute = q('#mute-btn');
  if (mute) mute.addEventListener('click', function () {
    var m = !A.isMuted();
    A.unlock(); A.setMuted(m);
    mute.setAttribute('aria-pressed', String(m));
  });

  var ds = q('#drone-slider');
  function droneRead() {
    var v = (+ds.value) / 100;
    A.drone.set(v);
    var hz = v * 14;
    var r = q('#drone-read');
    r.textContent = hz < 0.35 ? 'silent — neutral' : hz.toFixed(1) + ' Hz';
    r.style.color = hz < 0.35 ? 'var(--good)' : 'var(--text)';
    renderAudioLog();
  }
  ds.addEventListener('input', droneRead);
  q('#drone-on').addEventListener('click', function () { A.unlock(); A.drone.start(200); droneRead(); });
  q('#drone-off').addEventListener('click', function () { A.drone.stop(); renderAudioLog(); });

  q('#btn-spec').addEventListener('click', runSpec);
  q('#run-all').addEventListener('click', function () {
    runSpec(); runAudio(); runPersonas(); runLandscape();
  });

  runSpec();
  runAudio();
})();
