/* games-b.js — III. The pincer   IV. Peel the percept   V. Ignition */
(function () {
  'use strict';
  var el = App.el, svg = App.svg, clear = App.clear, kv = App.kv, slab = App.slab, meter = App.meter, ctl = App.ctl;

  function canvas(host, w, h) {
    var c = document.createElement('canvas');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = w * dpr; c.height = h * dpr;
    c.style.width = w + 'px'; c.style.height = h + 'px';
    var ctx = c.getContext('2d');
    ctx.scale(dpr, dpr);
    if (host) host.appendChild(c);
    return { el: c, ctx: ctx, w: w, h: h, dpr: dpr };
  }

  /* ================================================================ III
     THE PINCER
     Phase 1 you are the circuit. Phase 2 you tune it. The audio makes the
     three edges audible: excitation rises, inhibition drops away, and the
     pulvinar gate is a filter sweep whose brightness is how much sensory
     detail is getting through.
     ================================================================ */
  function drawGrating(cv, orientation, noise, seed) {
    var c = cv.ctx, w = cv.w, h = cv.h;
    var img = c.createImageData(w, h);
    var d = img.data, rng = PM.util.rng(seed);
    var th = orientation * Math.PI / 180, cos = Math.cos(th), sin = Math.sin(th);
    var freq = 0.13, cx = w / 2, cy = h / 2, sig = w * 0.31;
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var dx = x - cx, dy = y - cy;
        var proj = dx * cos + dy * sin;
        var gauss = Math.exp(-(dx * dx + dy * dy) / (2 * sig * sig));
        var wave = Math.sin(proj * freq * 2 * Math.PI / 4);
        var v = 128 + 118 * wave * gauss * (1 - noise) + (rng() - 0.5) * 255 * noise;
        v = Math.max(0, Math.min(255, v));
        var i = (y * w + x) * 4;
        d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
      }
    }
    c.putImageData(img, 0, 0);
  }

  App.games.pincer = function (ctx) {
    var host = ctx.host, A = App.audio;
    var phase = 'intro';
    var human = { trials: [], i: 0, n: 14 };
    var gains = { insulaV1: 0.35, insulaPulvinar: 0.4, pulvinarV1: 0.3 };
    var circuit = null, best = null;

    intro();

    function intro() {
      clear(host);
      host.appendChild(el('div', { class: 'split' }, [
        el('div', {}, [
          el('p', {}, ['A cue tells you which way the stripes will tilt. Then the stripes appear, buried in noise. Call the tilt.']),
          el('p', {}, ['Sometimes the cue is worth trusting. Sometimes it is confident and wrong. ',
            el('b', { style: 'color:var(--memory)', text: 'A rising tone is the insula exciting V1.' }), ' ',
            el('b', { style: 'color:var(--inhibit)', text: 'A falling tone is inhibition.' }),
            ' The bright sweep is the pulvinar gate \u2014 dull means shut.']),
          el('p', { class: 'tiny', text: '14 trials. Then you get the controls and have to tune the circuit yourself.' }),
          el('div', { class: 'btn-row', style: 'margin-top:18px' }, [
            el('button', { class: 'btn', onclick: runHuman }, ['Take the task'])
          ])
        ]),
        (function () { var d = el('div', {}); circuit = App.Circuit(d, { uid: 'p0', gains: gains }); return d; })()
      ]));
      if (ctx.demo) setTimeout(runHuman, 700);
    }

    /* ------------------------------------------------------ phase 1: you */
    function runHuman() {
      phase = 'human';
      clear(host);
      var ap = App.aperture('stimulus');
      var cv = canvas(null, 240, 240);
      ap.appendChild(cv.el);
      var cueBox = el('div', { class: 'notice', style: 'min-height:26px', id: 'cue' });
      var answers = el('div', { class: 'btn-row', style: 'justify-content:center;margin-top:14px', id: 'answers' });

      host.appendChild(el('div', { class: 'split' }, [
        el('div', { class: 'center' }, [
          cueBox, ap,
          el('p', { class: 'readout', id: 'pprog', style: 'margin-top:12px' }),
          answers
        ]),
        el('div', {}, [
          slab('Trial', [el('div', { id: 'pstats' })]),
          slab('Reading the sounds', [
            el('p', { class: 'readout', text: 'Rising = insula exciting V1. Falling = inhibition. Bright sweep = the gate is open and detail is getting through.' })
          ])
        ])
      ]));
      nextTrial(cv);
    }

    function nextTrial(cv) {
      if (human.i >= human.n) return tuning();
      var rng = PM.util.rng(human.i * 91 + 5);
      var truth = rng() < 0.5 ? -1 : 1;
      var valid = rng() < 0.75;
      var cued = valid ? truth : -truth;
      var conf = rng() < 0.5 ? 1.0 : 0.45;
      var noise = 0.62;

      var cue = document.getElementById('cue');
      cue.textContent = (conf > 0.7 ? 'CERTAIN: ' : 'maybe: ') + (cued > 0 ? 'tilted right \u2197' : 'tilted left \u2196');
      cue.style.color = conf > 0.7 ? 'var(--memory)' : 'var(--dim)';
      if (A) { A.excite(conf); setTimeout(function () { A.gate(1 - conf * 0.7); }, 220); }

      var p = document.getElementById('pprog');
      if (p) p.textContent = 'trial ' + (human.i + 1) + ' of ' + human.n;

      var ans = document.getElementById('answers');
      clear(ans);
      cv.ctx.clearRect(0, 0, cv.w, cv.h);

      setTimeout(function () {
        drawGrating(cv, truth > 0 ? 45 : 135, noise, human.i * 7 + 3);
        var t0 = performance.now();
        [['\u2196 left', -1], ['\u2197 right', 1]].forEach(function (o) {
          ans.appendChild(el('button', { class: 'btn btn--ghost', onclick: function () { answer(o[1]); } }, [o[0]]));
        });
        function answer(choice) {
          var rt = performance.now() - t0;
          var correct = choice === truth;
          human.trials.push({ truth: truth, cued: cued, conf: conf, choice: choice, correct: correct, rt: rt, valid: valid });
          if (correct) App.award(cv.el, 70, rt, 400, 2000);
          else App.penalise(cv.el, 20);
          if (!correct && choice === cued && conf > 0.7) {
            if (App.fx) App.fx.pop(cv.el, 'cue led you', 'bad');
          }
          human.i++;
          stats();
          setTimeout(function () { nextTrial(cv); }, 320);
        }
        stats();
      }, ctx.demo ? 120 : 620);

      if (ctx.demo) {
        setTimeout(function () {
          var b = document.querySelector('#answers .btn');
          if (b) b.parentNode.children[Math.random() < 0.72 ? (cued > 0 ? 1 : 0) : (cued > 0 ? 0 : 1)].click();
        }, 430);
      }
    }

    function stats() {
      var s = document.getElementById('pstats'); if (!s) return;
      clear(s);
      var ok = human.trials.filter(function (t) { return t.correct; }).length;
      var misled = human.trials.filter(function (t) { return !t.valid && t.choice === t.cued; }).length;
      s.appendChild(kv('done', human.trials.length + ' / ' + human.n));
      s.appendChild(kv('correct', human.trials.length ? Math.round(ok / human.trials.length * 100) + '%' : '\u2014'));
      s.appendChild(kv('followed a bad cue', misled));
    }

    /* -------------------------------------------------- phase 2: the knobs */
    function tuning() {
      phase = 'tuning';
      clear(host);
      var yourAcc = human.trials.length
        ? human.trials.filter(function (t) { return t.correct; }).length / human.trials.length : 0;
      var yourMisled = human.trials.filter(function (t) { return !t.valid && t.choice === t.cued; }).length;

      var circHost = el('div', {});
      var out = el('div', { id: 'tune-out' });

      var sliders = PM.pincer.EDGES.map(function (e) {
        var input = el('input', { type: 'range', min: 0, max: 100, value: Math.round(gains[e.id] * 100),
          'aria-label': e.label });
        var box = ctl(e.label, gains[e.id].toFixed(2), input);
        input.addEventListener('input', function () {
          gains[e.id] = (+input.value) / 100;
          box.querySelector('b').textContent = gains[e.id].toFixed(2);
          if (circuit) circuit.set(gains);
          if (A) {
            if (e.kind === 'inh') A.inhibit(gains[e.id]);
            else A.excite(gains[e.id]);
          }
        });
        return box;
      });

      host.appendChild(el('div', { class: 'split' }, [
        el('div', {}, [
          el('p', {}, ['You ran ', el('b', { text: Math.round(yourAcc * 100) + '% correct' }), ' and followed a confidently wrong cue ',
            el('b', { text: String(yourMisled) }), ' times. Now set the three connections Tao and colleagues measured, and see if you can beat yourself.']),
          el('p', { class: 'tiny', style: 'margin-bottom:16px', text: 'One setting has to survive all three worlds, including one where the cue is certain and lying. Cranking everything up is a trap.' })
        ].concat(sliders).concat([
          el('div', { class: 'btn-row' }, [
            el('button', { class: 'btn', onclick: run }, ['Run 600 trials']),
            el('button', { class: 'btn btn--ghost', onclick: solve }, ['Show me the optimum'])
          ]),
          out
        ])),
        el('div', {}, [
          circHost,
          slab('The three edges', PM.pincer.EDGES.map(function (e) {
            return el('p', { class: 'readout', style: 'margin-bottom:8px', text: e.label + ' \u2014 ' + e.note });
          }))
        ])
      ]));
      circuit = App.Circuit(circHost, { uid: 'p1', gains: gains });
      run();
      if (ctx.demo && !tuning.armed) {
        tuning.armed = true;
        setTimeout(function () { solve(); setTimeout(finish, 700); }, 800);
      }
    }

    function run() {
      var r = PM.pincer.evaluateTuning(gains, 11, 200);
      best = r;
      var out = document.getElementById('tune-out'); if (!out) return;
      clear(out);
      if (A) A.gate(PM.util.clamp01(1 - gains.insulaPulvinar));
      out.appendChild(slab('Across all three worlds', [
        kv('accuracy', App.pct(r.accuracy)),
        kv('false percepts', App.pct(r.falsePerceptRate)),
        kv('mean RT', Math.round(r.rt) + ' ms'),
        kv('score', r.score.toFixed(1)),
        kv('regime', r.regime),
        meter(PM.util.clamp01(r.score / 80), r.regime === 'balanced' ? '--good' : '--inhibit')
      ]));
      var note = { 'prior-locked': 'The prediction is running the show. Fast, confident, and hallucinating.',
        'evidence-locked': 'Nothing is being predicted. Accurate when there is signal, slow and helpless when there is not.',
        'balanced': 'Prediction and evidence are both getting a vote.' }[r.regime];
      out.appendChild(el('p', { class: 'notice', style: 'margin-top:10px', text: note }));
      var fb = el('div', { class: 'btn-row', style: 'margin-top:12px' }, [
        el('button', { class: 'btn btn--cyan', onclick: finish }, ['Lock this circuit in'])
      ]);
      out.appendChild(fb);
    }

    function solve() {
      var b = PM.pincer.bestTuning(0.1, 11);
      PM.pincer.EDGES.forEach(function (e) { gains[e.id] = b.gains[e.id]; });
      if (circuit) circuit.set(gains);
      // move the live controls to match rather than rebuilding the panel
      var inputs = host.querySelectorAll('.ctl input[type=range]');
      PM.pincer.EDGES.forEach(function (e, n) {
        if (!inputs[n]) return;
        inputs[n].value = Math.round(gains[e.id] * 100);
        var b2 = inputs[n].parentNode.querySelector('b');
        if (b2) b2.textContent = gains[e.id].toFixed(2);
      });
      App.reveal(document.getElementById('tune-out'));
      run();
    }

    function finish() {
      if (finish.done) return;
      finish.done = true;
      var r = PM.pincer.evaluateTuning(gains, 21, 400);
      r.gains = { insulaV1: gains.insulaV1, insulaPulvinar: gains.insulaPulvinar, pulvinarV1: gains.pulvinarV1 };
      r.human = { accuracy: human.trials.length ? human.trials.filter(function (t) { return t.correct; }).length / human.trials.length : 0 };
      var frac = PM.util.clamp01(r.score / 72);
      App.finish('pincer', r, {
        title: r.regime === 'balanced' ? 'You found the middle.' : r.regime === 'prior-locked' ? 'You built a hallucinating circuit.' : 'You built a circuit that never guesses.',
        body: '<p>Final setting: insula\u2192V1 <b>' + gains.insulaV1.toFixed(2) + '</b>, insula\u22a3pulvinar <b>' +
          gains.insulaPulvinar.toFixed(2) + '</b>, pulvinar\u22a3V1 <b>' + gains.pulvinarV1.toFixed(2) + '</b>. ' +
          'Accuracy ' + App.pct(r.accuracy) + ', false percepts ' + App.pct(r.falsePerceptRate) + ', ' + Math.round(r.rt) + ' ms.</p>' +
          '<p>The pincer is the point. The insula excites V1 <em>and</em> inhibits the pulvinar, and the pulvinar inhibits V1 in turn. ' +
          'Shutting the gate does two things at once: it starves the feedforward pipeline of sensory detail, and it lifts inhibition off V1 ' +
          'so the prediction is the loudest thing left. Turn both up too far and the system reports what it expected to see. ' +
          'That is not a bug in the model \u2014 it is the shape clinicians point at when they talk about hallucination.</p>'
      }, host, frac);
    }
  };

  /* ================================================================= IV
     PEEL THE PERCEPT
     Attributes sound at a pitch set by their depth in Pinna's gradient, so
     the order you report becomes an audible contour: report shallow-to-deep
     and you play a descending line.
     ================================================================= */
  var SQUARES = {
    plain:   'M40,40 L160,40 L160,160 L40,160 Z',
    cut:     'M40,40 L160,40 L160,100 L120,100 L120,160 L40,160 Z',
    shatter: 'M40,40 L160,40 L160,160 L40,160 Z',
    melt:    'M40,40 L160,40 L160,120 Q140,168 100,150 Q60,132 40,160 Z'
  };

  App.games.gradient = function (ctx) {
    var host = ctx.host, A = App.audio;
    var picked = [], causal = {};
    phase1();

    function phase1() {
      clear(host);
      var ap = App.aperture('figure');
      var s = svg('svg', { viewBox: '0 0 200 200', width: 220, height: 220 });
      s.appendChild(svg('rect', { x: 0, y: 0, width: 200, height: 200, fill: '#e9e6de' }));
      s.appendChild(svg('path', { d: SQUARES.plain, fill: '#ffffff', stroke: '#14161a', 'stroke-width': 3 }));
      ap.appendChild(s);

      var bank = el('div', { class: 'attr-bank' });
      var list = el('div', { class: 'picked-list' });

      PM.gradient.ATTRIBUTES.forEach(function (a) {
        var b = el('button', { class: 'attr', onclick: function () {
          if (picked.indexOf(a.id) >= 0) return;
          picked.push(a.id);
          b.classList.add('picked'); b.disabled = true;
          if (A) A.depth((a.depth - 1) / 7);      // deeper attribute, lower note
          App.award(b, 30);
          renderList();
          if (picked.length === PM.gradient.ATTRIBUTES.length) setTimeout(phase2, 500);
        } }, [a.label]);
        bank.appendChild(b);
      });

      function renderList() {
        clear(list);
        picked.forEach(function (id, n) {
          var a = PM.gradient.ATTRIBUTES.filter(function (x) { return x.id === id; })[0];
          list.appendChild(el('span', { text: (n + 1) + '. ' + a.label }));
        });
      }

      host.appendChild(el('div', { class: 'split' }, [
        el('div', { class: 'center' }, [ap]),
        el('div', {}, [
          el('h3', { style: 'font-size:19px;margin-bottom:6px', text: 'Say what you see' }),
          el('p', { class: 'tiny', style: 'margin-bottom:12px', text: 'Click these in the order they occur to you. Not the order you think is correct \u2014 the order they actually arrive. Each one sounds a note: the deeper into the percept, the lower the pitch.' }),
          bank,
          el('div', { class: 'slab', style: 'margin-top:14px' }, [el('h4', { text: 'Your order' }), list])
        ])
      ]));
      renderList();

      if (ctx.demo) {
        var order = PM.gradient.canonicalOrder();
        order.forEach(function (id, n) {
          setTimeout(function () {
            var idx = PM.gradient.ATTRIBUTES.map(function (x) { return x.id; }).indexOf(id);
            var btns = bank.querySelectorAll('.attr');
            if (btns[idx] && !btns[idx].disabled) btns[idx].click();
          }, 160 + n * 130);
        });
      }
    }

    /* --------------------------------------------- the visible invisibles */
    function phase2() {
      clear(host);
      var kinds = ['cut', 'shatter', 'melt'];
      var qi = 0;
      var ap = App.aperture('figure');
      var wrap = el('div', {});
      var opts = el('div', {});
      host.appendChild(el('div', { class: 'split' }, [
        el('div', { class: 'center' }, [ap, wrap]),
        el('div', {}, [
          el('h3', { style: 'font-size:19px;margin-bottom:6px', text: 'What happened to it?' }),
          el('p', { class: 'tiny', style: 'margin-bottom:12px', text: 'Nothing happened to it. These are static line drawings. Pick whichever description fits what you see anyway.' }),
          opts
        ])
      ]));
      ask();

      function ask() {
        if (qi >= kinds.length) return finish();
        var kind = kinds[qi];
        clear(ap); clear(opts);
        var s = svg('svg', { viewBox: '0 0 200 200', width: 220, height: 220 });
        s.appendChild(svg('rect', { x: 0, y: 0, width: 200, height: 200, fill: '#e9e6de' }));
        if (kind === 'shatter') {
          [[40, 40, 70, 66], [110, 40, 160, 78], [40, 96, 84, 160], [96, 92, 160, 160]].forEach(function (r) {
            s.appendChild(svg('path', {
              d: 'M' + r[0] + ',' + r[1] + ' L' + r[2] + ',' + r[1] + ' L' + r[2] + ',' + r[3] + ' L' + r[0] + ',' + r[3] + ' Z',
              fill: '#ffffff', stroke: '#14161a', 'stroke-width': 3 }));
          });
        } else {
          s.appendChild(svg('path', { d: SQUARES[kind], fill: '#ffffff', stroke: '#14161a', 'stroke-width': 3 }));
        }
        ap.appendChild(s);

        var CHOICES = {
          cut:     [['Something took a bite out of it', 'causal'], ['A six-sided outline', 'geometric']],
          shatter: [['It broke apart', 'causal'], ['Four separate rectangles', 'geometric']],
          melt:    [['It is sagging or melting', 'causal'], ['A shape with one curved edge', 'geometric']]
        };
        PM.util.rng(qi + 4).shuffle(CHOICES[kind].slice()).forEach(function (c) {
          opts.appendChild(el('button', { class: 'opt', onclick: function () { pick(kind, c[1]); } }, [c[0]]));
        });
        if (ctx.demo) setTimeout(function () {
          var b = opts.querySelectorAll('.opt');
          if (b.length) b[0].click();
        }, 400);
      }

      function pick(kind, type) {
        causal[kind] = type;
        if (type === 'causal') { App.award(ap, 50); if (A) A.reveal(); }
        else { App.award(ap, 50); if (A) A.tick(); }
        qi++;
        setTimeout(ask, 300);
      }

      function finish() {
        var rank = PM.gradient.scoreRanking(picked);
        var caus = PM.gradient.scoreCausal(causal);
        var r = {
          order: picked, rankCorrelation: rank.rho, depthScore: rank.gradientMatch,
          narrationRate: caus.narrationRate, choices: causal,
          reported: rank.reported, deepReported: rank.deepReported, verdict: rank.verdict
        };
        var frac = PM.util.clamp01((rank.gradientMatch + caus.narrationRate) / 2);
        clear(host);

        var rows = el('div', {});
        picked.forEach(function (id, n) {
          var a = PM.gradient.ATTRIBUTES.filter(function (x) { return x.id === id; })[0];
          rows.appendChild(el('div', { class: 'axis-row', style: 'margin-bottom:7px' }, [
            el('div', { class: 'nm', text: (n + 1) + '. ' + a.label }),
            meter(a.depth / 8, '--deep'),
            el('div', { class: 'vl', text: 'depth ' + a.depth })
          ]));
        });

        host.appendChild(el('div', { class: 'split' }, [
          el('div', {}, [
            el('h3', { style: 'font-size:20px;margin-bottom:12px', text: 'Your order against the gradient' }),
            rows,
            el('p', { class: 'tiny', style: 'margin-top:12px', text: 'Pinna\u2019s claim is that these are not equally available. Shape volunteers itself. The invisible surface holding the square up is doing real work and is almost never mentioned.' })
          ]),
          el('div', {}, [
            slab('Ranking', [
              kv('rank correlation', r.rankCorrelation.toFixed(2)),
              kv('match to gradient', App.pct(r.depthScore)),
              meter(r.depthScore, '--deep')
            ]),
            slab('Narration', [
              kv('causal readings', Math.round(r.narrationRate * 3) + ' / 3'),
              kv('rate', App.pct(r.narrationRate)),
              meter(r.narrationRate, '--warn')
            ])
          ])
        ]));

        App.finish('gradient', r, {
          title: r.narrationRate >= 0.66 ? 'You saw events in still drawings.' : 'You read them as geometry.',
          body: '<p>Rank correlation with Pinna\u2019s gradient: <b>' + r.rankCorrelation.toFixed(2) + '</b>. ' +
            'Causal readings: <b>' + Math.round(r.narrationRate * 3) + ' of 3</b>.</p>' +
            '<p>Nothing bit, broke or melted. They are static arrangements of lines. If you saw a history in them, ' +
            'your visual system supplied a cause that the image did not contain \u2014 Pinna\u2019s <em>visible invisibles</em>. ' +
            'And the ordering matters as much: to show you a square, the system has to hide the ground, the support, ' +
            'and the contour doing the work. Showing is subtraction.</p>'
        }, host, frac);
      }
    }
  };

  /* ================================================================== V
     IGNITION
     Adaptive staircase rather than a fixed ladder, so each player is
     measured at their own threshold. Controls appear only in round two
     and separate the stored model from plain practice.
     ================================================================== */
  var SIL = {
    fish: function (c) { c.beginPath(); c.moveTo(30,112); c.bezierCurveTo(60,58,150,58,186,112); c.bezierCurveTo(150,166,60,166,30,112); c.closePath(); c.moveTo(186,112); c.lineTo(216,80); c.lineTo(216,144); c.closePath(); c.fill(); },
    cup:  function (c) { c.beginPath(); c.moveTo(56,60); c.lineTo(160,60); c.lineTo(148,178); c.lineTo(68,178); c.closePath(); c.fill(); c.beginPath(); c.moveTo(160,80); c.bezierCurveTo(206,80,206,140,158,140); c.lineTo(160,124); c.bezierCurveTo(188,124,188,96,158,96); c.closePath(); c.fill(); },
    key:  function (c) { c.beginPath(); c.arc(66,112,38,0,7); c.fill(); c.beginPath(); c.arc(66,112,15,0,7); c.fillStyle='#e9e6de'; c.fill(); c.fillStyle='#14161a'; c.beginPath(); c.rect(96,100,110,24); c.fill(); c.beginPath(); c.rect(176,124,12,26); c.fill(); c.beginPath(); c.rect(150,124,12,20); c.fill(); },
    tree: function (c) { c.beginPath(); c.rect(100,130,24,66); c.fill(); c.beginPath(); c.arc(112,96,58,0,7); c.fill(); },
    house:function (c) { c.beginPath(); c.moveTo(112,42); c.lineTo(196,110); c.lineTo(28,110); c.closePath(); c.fill(); c.beginPath(); c.rect(52,110,120,84); c.fill(); },
    umbrella: function (c) { c.beginPath(); c.arc(112,110,74,Math.PI,0); c.closePath(); c.fill(); c.beginPath(); c.rect(106,110,12,72); c.fill(); c.beginPath(); c.arc(94,182,14,0,Math.PI); c.fill(); },
    boat: function (c) { c.beginPath(); c.moveTo(32,140); c.lineTo(192,140); c.lineTo(164,186); c.lineTo(60,186); c.closePath(); c.fill(); c.beginPath(); c.moveTo(108,36); c.lineTo(108,132); c.lineTo(170,132); c.closePath(); c.fill(); },
    bird: function (c) { c.beginPath(); c.ellipse(110,120,58,34,0,0,7); c.fill(); c.beginPath(); c.arc(168,96,22,0,7); c.fill(); c.beginPath(); c.moveTo(186,92); c.lineTo(216,100); c.lineTo(186,108); c.closePath(); c.fill(); c.beginPath(); c.moveTo(70,108); c.lineTo(120,68); c.lineTo(118,112); c.closePath(); c.fill(); }
  };

  function renderMooney(cv, name, noise, seed) {
    var c = cv.ctx, w = cv.w, h = cv.h;
    c.save();
    c.setTransform(cv.dpr, 0, 0, cv.dpr, 0, 0);
    c.fillStyle = '#e9e6de'; c.fillRect(0, 0, w, h);
    c.save();
    c.translate((w - 224) / 2, (h - 224) / 2);
    c.filter = 'blur(2.5px)';
    c.fillStyle = '#14161a';
    SIL[name](c);
    c.restore();
    c.filter = 'none';
    var r = PM.util.rng(seed), cell = 7;
    for (var y = 0; y < h; y += cell) {
      for (var x = 0; x < w; x += cell) {
        if (r() < noise) {
          c.fillStyle = r() < 0.5 ? '#e9e6de' : '#14161a';
          c.fillRect(x, y, cell, cell);
        }
      }
    }
    c.restore();
  }

  App.games.ignition = function (ctx) {
    var host = ctx.host, A = App.audio;
    var rng = PM.util.rng(Date.now() % 7777);
    var pool = rng.shuffle(PM.ignition.OBJECTS.slice());
    var PRIMED = pool.slice(0, 2), CONTROLS = pool.slice(2, 4);
    var pre = [], post = [], controls = [];

    intro();

    function intro() {
      clear(host);
      host.appendChild(el('div', { class: 'split' }, [
        el('div', {}, [
          el('p', {}, ['Shapes buried in visual noise. Name what you see. The noise adapts: get it right and it gets harder, get it wrong and it eases off, so it closes in on ', el('b', { text: 'your' }), ' threshold rather than a fixed one.']),
          el('p', {}, ['Halfway through you will be shown what two of them actually are. ',
            el('b', { style: 'color:var(--memory)', text: 'Then the same noise is put back.' })]),
          el('p', { class: 'tiny', text: 'Two objects you are never shown act as controls, so practice can be subtracted from the effect.' }),
          el('div', { class: 'btn-row', style: 'margin-top:18px' }, [
            el('button', { class: 'btn', onclick: function () { roundOne(); } }, ['Begin'])
          ])
        ]),
        slab('What is being measured', [
          el('p', { class: 'readout', text: 'Whether handing the system a stored model lets the same sensory input resolve into an object \u2014 Kok\u2019s retrieval into short-term memory, which is where he locates conscious experience.' })
        ])
      ]));
      if (ctx.demo) setTimeout(roundOne, 600);
    }

    function roundOne() { runSet(PRIMED, pre, 'Round one', 'You have not been told what any of these are.', showModels); }

    /* one adaptive staircase per object */
    function runSet(names, sink, title, blurb, then) {
      var idx = 0;
      next();
      function next() {
        if (idx >= names.length) return then();
        var name = names[idx++];
        stairFor(name, function (threshold) {
          sink.push({ object: name, threshold: threshold });
          next();
        }, title, blurb);
      }
    }

    function stairFor(name, done, title, blurb) {
      var s = PM.stair.create({ start: 0.55, min: 0.05, max: 0.95, step: 0.14, maxTrials: 10, maxReversals: 4 });
      var seedN = 0;
      clear(host);
      var ap = App.aperture('stimulus');
      var cv = canvas(null, 260, 260);
      ap.appendChild(cv.el);
      var opts = el('div', {});
      host.appendChild(el('div', { class: 'split' }, [
        el('div', { class: 'center' }, [
          el('p', { class: 'eyebrow', text: title }),
          ap,
          el('p', { class: 'readout', id: 'ig-prog', style: 'margin-top:12px' })
        ]),
        el('div', {}, [
          el('p', { class: 'tiny', style: 'margin-bottom:10px', text: blurb }),
          el('div', { class: 'slab' }, [el('h4', { text: 'Name it' }), opts]),
          slab('Noise level', [el('div', { id: 'ig-noise' })])
        ])
      ]));
      trial();

      function trial() {
        renderMooney(cv, name, s.value, 100 + (seedN++) * 13);
        var pr = document.getElementById('ig-prog');
        if (pr) pr.textContent = 'trial ' + (s.trials + 1) + '  \u00b7  noise ' + Math.round(s.value * 100) + '%';
        var nz = document.getElementById('ig-noise');
        if (nz) { clear(nz); nz.appendChild(kv('current', Math.round(s.value * 100) + '%')); nz.appendChild(meter(s.value, '--warn')); nz.appendChild(kv('reversals', s.reversals.length + ' / 4')); }

        clear(opts);
        var choices = PM.util.rng(seedN * 31).shuffle([name].concat(
          PM.ignition.OBJECTS.filter(function (o) { return o !== name; }).slice(0, 3)));
        choices.forEach(function (c) {
          opts.appendChild(el('button', { class: 'opt', onclick: function () { answer(c === name); } }, [c]));
        });
        if (ctx.demo) setTimeout(function () {
          // the bot sees through more noise once it has the model
          var skill = (s.__primed ? 0.72 : 0.5);
          answer(Math.random() < skill * (1 - s.value) * 1.9);
        }, 150);
      }

      function answer(correct) {
        if (correct) App.award(cv.el, 80);
        else App.penalise(cv.el, 10);
        var fin = PM.stair.update(s, correct);
        if (fin) return done(PM.stair.threshold(s));
        setTimeout(trial, ctx.demo ? 60 : 340);
      }
      s.__primed = PRIMED.indexOf(name) >= 0 && pre.length >= PRIMED.length;
    }

    /* the moment the model is handed over */
    function showModels() {
      clear(host);
      var strip = el('div', { style: 'display:flex;gap:16px;flex-wrap:wrap;justify-content:center' });
      PRIMED.forEach(function (n) {
        var ap = App.aperture(n);
        var cv = canvas(null, 170, 170);
        ap.appendChild(cv.el);
        renderMooney(cv, n, 0, 1);
        strip.appendChild(el('div', { class: 'center' }, [ap, el('p', { class: 'notice', style: 'margin-top:8px', text: n })]));
      });
      host.appendChild(el('div', {}, [
        el('h3', { style: 'font-size:22px;margin-bottom:8px', text: 'Here is what two of them were.' }),
        el('p', { class: 'tiny', style: 'margin-bottom:16px', text: 'Look properly. You are being handed a model to store. In a moment the noise comes back.' }),
        strip,
        el('div', { class: 'btn-row', style: 'justify-content:center;margin-top:22px' }, [
          el('button', { class: 'btn', onclick: roundTwo }, ['Put the noise back'])
        ])
      ]));
      App.reveal(strip);
      if (ctx.demo) setTimeout(roundTwo, 1200);
    }

    function roundTwo() {
      var order = PM.util.rng(Math.floor(Math.random() * 999)).shuffle(PRIMED.concat(CONTROLS));
      var sinkFor = function (n) { return PRIMED.indexOf(n) >= 0 ? post : controls; };
      var qi = 0;
      (function chain() {
        if (qi >= order.length) return finish();
        var n = order[qi++];
        runSet([n], sinkFor(n), 'Round two', 'Two of these four you have been shown. Two you have not.', chain);
      })();
    }

    function finish() {
      var r = PM.ignition.score(pre, post, controls);
      var frac = PM.util.clamp01(r.retrievalShare * 2);
      clear(host);
      host.appendChild(el('div', { class: 'split' }, [
        el('div', {}, [
          el('h3', { style: 'font-size:20px;margin-bottom:12px', text: 'Noise you could see through' }),
          el('div', { class: 'axis-row', style: 'margin-bottom:8px' }, [
            el('div', { class: 'nm', text: 'Before the model' }), meter(r.preThreshold, '--sense'),
            el('div', { class: 'vl', text: App.pct(r.preThreshold) })
          ]),
          el('div', { class: 'axis-row', style: 'margin-bottom:8px' }, [
            el('div', { class: 'nm', text: 'After the model' }), meter(r.postThreshold, '--memory'),
            el('div', { class: 'vl', text: App.pct(r.postThreshold) })
          ]),
          el('div', { class: 'axis-row', style: 'margin-bottom:8px' }, [
            el('div', { class: 'nm', text: 'Never shown (control)' }), meter(r.controlThreshold || 0, '--dim'),
            el('div', { class: 'vl', text: App.pct(r.controlThreshold || 0) })
          ]),
          el('p', { class: 'tiny', style: 'margin-top:12px', text: 'The control bar is the honest one. Any rise there is practice at the task, not the stored model, and it gets subtracted.' })
        ]),
        el('div', {}, [
          slab('Result', [
            kv('raw gain', App.signed(r.ignitionGain, 2)),
            kv('practice gain', App.signed(r.practiceGain || 0, 2)),
            kv('net ignition', App.signed(r.netIgnition == null ? r.ignitionGain : r.netIgnition, 2)),
            kv('verdict', r.verdict),
            meter(r.retrievalShare, '--memory')
          ])
        ])
      ]));

      App.finish('ignition', r, {
        title: r.verdict === 'ignited' ? 'The model caught.' : 'No ignition this time.',
        body: '<p>Threshold moved from <b>' + App.pct(r.preThreshold) + '</b> to <b>' + App.pct(r.postThreshold) +
          '</b> noise on the objects you were shown, against <b>' + App.pct(r.controlThreshold || 0) + '</b> on the ones you were not.</p>' +
          '<p>The light hitting your eye did not change. What changed is that you had something in storage to retrieve. ' +
          'On Kok\u2019s proposal that retrieval is not a detail of perception but the thing that makes it conscious at all: ' +
          'an encoded representation pulled out of explicit long-term memory and lit up in short-term memory. ' +
          'The moment the shape snapped into place is the moment being described.</p>'
      }, host, frac);
    }
  };
})();
