/* games-a.js — I. Drain the colour   II. Ghost in the grid */
(function () {
  'use strict';
  var el = App.el, svg = App.svg, clear = App.clear, kv = App.kv, slab = App.slab, meter = App.meter;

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

  /* ================================================================== I
     DRAIN THE COLOUR
     The audio aid is the whole point. Two oscillators beat against each
     other in proportion to remaining chroma, so silence marks true neutral.
     With sound on you can find zero exactly. With sound off almost everyone
     stops short on the familiar objects and not on the control — which is
     the memory-colour effect, measured on yourself, in about ninety seconds.
     ================================================================== */
  var SHAPES = {
    banana: function (c) {
      c.beginPath();
      c.moveTo(28, 128); c.bezierCurveTo(36, 44, 108, 8, 176, 22);
      c.bezierCurveTo(150, 40, 132, 74, 128, 112);
      c.bezierCurveTo(122, 160, 78, 174, 34, 158);
      c.bezierCurveTo(28, 150, 26, 138, 28, 128); c.closePath(); c.fill();
    },
    strawberry: function (c) {
      c.beginPath();
      c.moveTo(100, 176); c.bezierCurveTo(48, 148, 34, 96, 48, 62);
      c.bezierCurveTo(62, 30, 138, 30, 152, 62);
      c.bezierCurveTo(166, 96, 152, 148, 100, 176); c.closePath(); c.fill();
      c.beginPath();
      c.moveTo(100, 44); c.lineTo(70, 26); c.lineTo(88, 40); c.lineTo(66, 42);
      c.lineTo(92, 52); c.lineTo(76, 68); c.lineTo(100, 54); c.lineTo(124, 68);
      c.lineTo(108, 52); c.lineTo(134, 42); c.lineTo(112, 40); c.lineTo(130, 26);
      c.closePath(); c.fill();
    },
    leaf: function (c) {
      c.beginPath();
      c.moveTo(100, 18); c.bezierCurveTo(158, 52, 168, 124, 100, 180);
      c.bezierCurveTo(32, 124, 42, 52, 100, 18); c.closePath(); c.fill();
    },
    blob: function (c) {
      c.beginPath();
      c.moveTo(60, 42); c.bezierCurveTo(128, 18, 178, 62, 160, 116);
      c.bezierCurveTo(148, 158, 84, 182, 50, 150);
      c.bezierCurveTo(20, 120, 26, 62, 60, 42); c.closePath(); c.fill();
    }
  };

  App.games.colour = function (ctx) {
    var host = ctx.host, A = App.audio;
    var order = PM.util.rng(Date.now() % 9999).shuffle(PM.memoryColour.OBJECTS.slice());
    var settings = {}, i = 0, cv = null, current = null, setting = 0;
    var soundUsed = false;

    intro();

    function intro() {
      clear(host);
      host.appendChild(el('div', { class: 'split' }, [
        el('div', {}, [
          el('p', {}, ['Four shapes, one at a time. Each starts coloured. Drag the slider until the shape is ',
            el('b', { text: 'exactly neutral grey' }), ' \u2014 no colour left at all.']),
          el('p', {}, ['That is harder than it sounds, so you get an instrument. ',
            el('b', { style: 'color:var(--sense)', text: 'Two tones are playing.' }),
            ' They drift apart in proportion to the colour still on screen, and you hear that as a pulse. ',
            el('b', { text: 'When the pulsing stops, the colour is gone.' })]),
          el('p', { class: 'tiny' }, ['Try it by eye first, then check yourself against your ears. The gap between the two is the measurement.']),
          el('div', { class: 'btn-row', style: 'margin-top:18px' }, [
            el('button', { class: 'btn', onclick: begin }, ['Begin'])
          ])
        ]),
        slab('What is being measured', [
          el('p', { class: 'readout' }, ['How far past true grey you have to push a familiar object before it stops looking like its own colour \u2014 compared against a shape that has no remembered colour to supply.'])
        ])
      ]));
      if (ctx.demo) setTimeout(begin, 700);
    }

    function begin() {
      if (A) { A.unlock(); A.drone.start(200); }
      step();
    }

    function step() {
      if (i >= order.length) return done();
      current = order[i];
      setting = (PM.util.rng(i + 3)() < 0.5 ? -1 : 1) * (0.55 + Math.random() * 0.4);
      clear(host);

      var ap = App.aperture('neutral 18% \u00b7 reference');
      cv = canvas(null, 200, 200);
      ap.appendChild(cv.el);

      var slider = el('input', { type: 'range', min: -100, max: 100, step: 1, value: Math.round(setting * 100),
        'aria-label': 'Colour amount' });
      slider.addEventListener('input', function () { setting = (+slider.value) / 100; paint(); });

      var beatRead = el('div', { class: 'kv' }, [el('span', { text: 'pulse rate' }), el('span', { id: 'beat', text: '\u2014' })]);

      host.appendChild(el('div', { class: 'split' }, [
        el('div', { class: 'center' }, [
          ap,
          el('p', { class: 'readout', style: 'margin-top:14px' }, ['Shape ' + (i + 1) + ' of ' + order.length]),
          el('div', { style: 'max-width:420px;margin:10px auto 0' }, [slider]),
          el('div', { class: 'btn-row', style: 'justify-content:center;margin-top:14px' }, [
            el('button', { class: 'btn', onclick: lock }, ['Lock it in']),
            el('button', { class: 'btn btn--ghost', onclick: function () { soundUsed = true; pulse(); } }, ['Play the pulse'])
          ])
        ]),
        el('div', {}, [
          slab('Your instrument', [beatRead,
            el('p', { class: 'tiny', style: 'margin-top:8px' }, ['Silence means zero chroma. Anything you can hear is colour you can still see \u2014 or colour you have overshot into the opposite hue.'])]),
          slab('Locked so far', [el('div', { id: 'locked' })])
        ])
      ]));
      renderLocked();
      paint();

      if (ctx.demo) {
        // the bot stops where a person stops: short of neutral on familiar
        // shapes, near neutral on the control
        var targetErr = current.familiar ? 0.3 : 0.04;
        var t = setting > 0 ? targetErr : -targetErr;
        var n = 0;
        var iv = setInterval(function () {
          n++;
          setting += (t - setting) * 0.3;
          slider.value = Math.round(setting * 100);
          paint();
          if (n > 11) { clearInterval(iv); lock(); }
        }, 90);
      }
    }

    function paint() {
      var rgb = PM.memoryColour.rgbFor(current, setting);   // [r,g,b]
      var c = cv.ctx;
      c.clearRect(0, 0, cv.w, cv.h);
      c.fillStyle = PM.color.css(rgb);
      SHAPES[current.id](c);
      if (A) A.drone.set(Math.abs(setting));
      var b = document.getElementById('beat');
      if (b) {
        var hz = Math.abs(setting) * 14;
        b.textContent = hz < 0.35 ? 'silent \u2014 neutral' : hz.toFixed(1) + ' Hz';
        b.style.color = hz < 0.35 ? 'var(--good)' : 'var(--text)';
      }
    }

    function pulse() { if (A) { A.unlock(); A.drone.set(Math.abs(setting)); } }

    function renderLocked() {
      var box = document.getElementById('locked'); if (!box) return;
      clear(box);
      var any = false;
      order.forEach(function (o) {
        if (!(o.id in settings)) return;
        any = true;
        box.appendChild(kv(o.name, PM.util.round(settings[o.id], 2)));
      });
      if (!any) box.appendChild(el('p', { class: 'tiny', text: 'Nothing yet.' }));
    }

    function lock() {
      settings[current.id] = setting;
      var err = Math.abs(setting);
      var base = Math.round(360 * Math.max(0, 1 - err / 0.45));
      if (base > 0) App.award(cv.el, base);
      else App.penalise(cv.el, 0, 'way off');
      i++;
      setTimeout(step, 340);
    }

    function done() {
      if (A) A.drone.stop();
      var r = PM.memoryColour.score(settings);
      var frac = PM.util.clamp01(r.memoryShare * 2.2);
      clear(host);

      var rows = el('div', {});
      r.rows.forEach(function (row) {
        rows.appendChild(el('div', { class: 'axis-row', style: 'margin-bottom:8px' }, [
          el('div', { class: 'nm', text: row.name + (row.familiar ? '' : ' (control)') }),
          meter(Math.min(1, Math.abs(row.bias) / PM.memoryColour.MAX_CHROMA), row.familiar ? '--memory' : '--sense'),
          el('div', { class: 'vl', text: App.signed(row.bias, 1) })
        ]));
      });

      host.appendChild(el('div', { class: 'split' }, [
        el('div', {}, [
          el('h3', { style: 'font-size:20px;margin-bottom:12px', text: 'How far past grey you went' }),
          rows,
          el('p', { class: 'tiny', style: 'margin-top:12px', text: 'Positive means you pushed the shape into its opposite hue before calling it grey. The remembered colour was still being supplied after the light stopped supplying it.' })
        ]),
        el('div', {}, [
          slab('Result', [
            kv('familiar shapes', App.signed(r.familiarBias, 1)),
            kv('control shape', App.signed(r.controlBias, 1)),
            kv('net memory bias', App.signed(r.netBias, 1)),
            kv('verdict', r.verdict)
          ]),
          slab('Instrument', [kv('pulse used', soundUsed ? 'yes' : 'not once')])
        ])
      ]));

      App.finish('colour', r, {
        title: r.netBias > 3 ? 'Memory was painting.' : 'You tracked the light.',
        body: '<p>Net bias <b>' + App.signed(r.netBias, 1) + '</b> chroma units. The control shape is the check: ' +
          'it has no remembered colour, so any bias there is just noise in your judgement. The gap between the two ' +
          'is what memory contributed.</p><p>Barkasi and Colomina-Alminana disagree about what this proves. Both accept ' +
          'that memory <b>causes</b> the shift. The argument is whether the remembered yellow is <b>part of the experience</b> ' +
          'or merely bends a judgement made downstream of it. Your ears could find the zero your eyes could not \u2014 ' +
          'that gap is the effect, whichever way the argument goes.</p>'
      }, host, frac);
    }
  };

  /* ================================================================= II
     GHOST IN THE GRID
     Each pad is a note in a pentatonic scale, so the hidden order is a
     melody your hand plays. Motor learning and auditory learning reinforce
     each other, and people very often feel the phrase break in block 5
     before they can say a word about it.
     ================================================================= */
  App.games.grid = function (ctx) {
    var host = ctx.host, A = App.audio;
    var blocks = PM.srtt.buildBlocks({ seed: 1 + Math.floor(Math.random() * 900), trialsPerBlock: 16 });
    var trials = [], bi = 0, ti = 0, t0 = 0, live = false, timer = null, destroyed = false;
    var ITI = ctx.demo ? 70 : 200;
    var pads = [], seqSeen = 0;
    var KEYS = ['d', 'f', 'j', 'k'];

    intro();

    function intro() {
      clear(host);
      host.appendChild(el('div', { class: 'split' }, [
        el('div', {}, [
          el('p', {}, ['Four pads. One lights up; hit it as fast as you can. Keys ',
            el('b', { text: 'D F J K' }), ', or tap.']),
          el('p', {}, ['Each pad is a different note. ',
            el('b', { style: 'color:var(--sense)', text: 'Listen to what you are playing.' }),
            ' Some of these blocks are random. Some are not.']),
          el('p', { class: 'tiny', text: '96 trials, about a minute. Speed is scored, and a streak multiplies it.' }),
          el('div', { class: 'btn-row', style: 'margin-top:18px' }, [
            el('button', { class: 'btn', onclick: start }, ['Start'])
          ])
        ]),
        slab('What is being measured', [
          el('p', { class: 'readout', text: 'Whether your hands pick up an order that your report cannot retrieve. Two memory systems, one of which does not answer questions.' })
        ])
      ]));
      if (ctx.demo) setTimeout(start, 600);
    }

    function start() {
      if (A) A.unlock();
      clear(host);
      var grid = el('div', { class: 'pad-grid' });
      pads = [];
      for (var k = 0; k < 4; k++) (function (k) {
        var p = el('button', { class: 'pad', 'aria-label': 'Pad ' + KEYS[k].toUpperCase(),
          onclick: function () { respond(k + 1); } }, [el('span', { text: KEYS[k].toUpperCase() })]);
        pads.push(p); grid.appendChild(p);
      })(k);

      host.appendChild(el('div', { class: 'split' }, [
        el('div', { class: 'center' }, [
          (function () { var ap = App.aperture('response pads'); ap.appendChild(grid); return ap; })(),
          el('p', { class: 'readout', id: 'prog', style: 'margin-top:14px', text: '' })
        ]),
        el('div', {}, [
          slab('This run', [
            el('div', { id: 'live-stats' }),
            el('div', { class: 'combo' }, [
              el('div', { class: 'combo-bar' }, [el('i', { id: 'combo-i', style: 'width:0%' })]),
              el('div', { class: 'combo-x', id: 'combo-x', text: '\u00d71' })
            ])
          ]),
          slab('Block', [el('div', { id: 'block-map' })])
        ])
      ]));

      document.addEventListener('keydown', onKey);
      renderBlockMap();
      setTimeout(show, 600);
    }

    function onKey(e) {
      var idx = KEYS.indexOf(e.key.toLowerCase());
      if (idx >= 0) { e.preventDefault(); respond(idx + 1); }
    }

    function renderBlockMap() {
      var m = document.getElementById('block-map'); if (!m) return;
      clear(m);
      blocks.forEach(function (b, n) {
        var on = n < bi, now = n === bi;
        m.appendChild(el('div', { class: 'kv' }, [
          el('span', { text: 'block ' + (n + 1) + (now ? '  \u25c0' : '') }),
          el('span', { style: on || now ? '' : 'opacity:.35', text: on || now ? (b.kind === 'sequence' ? 'hidden order' : 'random') : '\u2014' })
        ]));
      });
    }

    function stats() {
      var s = document.getElementById('live-stats'); if (!s) return;
      var ok = trials.filter(function (t) { return t.correct; });
      clear(s);
      s.appendChild(kv('trials', trials.length + ' / 96'));
      s.appendChild(kv('accuracy', trials.length ? Math.round(ok.length / trials.length * 100) + '%' : '\u2014'));
      s.appendChild(kv('median RT', ok.length ? Math.round(PM.util.trimmedMean(ok.slice(-16).map(function (t) { return t.rt; }))) + ' ms' : '\u2014'));
      var ci = document.getElementById('combo-i'), cx = document.getElementById('combo-x');
      if (ci) ci.style.width = Math.min(100, (App.score.streak % 3) / 3 * 100 + (App.score.streak ? 8 : 0)) + '%';
      if (cx) cx.textContent = '\u00d7' + PM.scoring.mult(App.score);
    }

    function show() {
      if (destroyed) return;
      if (bi >= blocks.length) return recognition();
      if (ti >= blocks[bi].targets.length) { bi++; ti = 0; renderBlockMap(); return setTimeout(show, 420); }
      var target = blocks[bi].targets[ti];
      pads.forEach(function (p) { p.className = 'pad'; });
      pads[target - 1].classList.add('lit');
      var pr = document.getElementById('prog');
      if (pr) pr.textContent = 'block ' + (bi + 1) + ' of ' + blocks.length + '  \u00b7  trial ' + (ti + 1) + ' of ' + blocks[bi].targets.length;
      t0 = performance.now();
      live = true;
      if (ctx.demo) {
        var isSeq = blocks[bi].kind === 'sequence';
        var reps = isSeq ? seqSeen++ : 0;
        setTimeout(function () { if (!destroyed && live) respond(target); },
          isSeq ? Math.max(70, 190 - reps * 3) : 190);
      }
    }

    function respond(pressed) {
      if (!live || destroyed) return;
      live = false;
      var target = blocks[bi].targets[ti];
      var rt = performance.now() - t0;
      var correct = pressed === target;
      trials.push({ block: bi, kind: blocks[bi].kind, target: target, response: pressed, rt: rt, correct: correct });

      if (A) A.press(pressed - 1);
      pads[pressed - 1].classList.remove('lit');
      pads[pressed - 1].classList.add(correct ? 'hit' : 'err');

      if (correct) App.award(pads[pressed - 1], 40, rt, 260, 900);
      else App.penalise(pads[pressed - 1], 15);

      ti++;
      stats();
      timer = setTimeout(show, correct ? ITI : ITI + 260);
    }

    /* --------------------------------------------------------- recognition */
    function recognition() {
      document.removeEventListener('keydown', onKey);
      var items = PM.srtt.buildRecognitionItems(8, 7 + Math.floor(Math.random() * 500));
      var qi = 0, correct = 0;
      clear(host);
      var area = el('div', {});
      host.appendChild(el('div', { class: 'split' }, [
        area,
        slab('Now the other memory system', [
          el('p', { class: 'readout', text: 'Your hands have had their turn. This asks the part of you that can answer questions. Chance is 50%.' })
        ])
      ]));
      askQ();

      function fragRow(frag) {
        var row = el('div', { style: 'display:flex;gap:6px;align-items:center' });
        frag.forEach(function (p) {
          row.appendChild(el('span', { style: 'width:24px;height:24px;border-radius:6px;display:grid;place-items:center;' +
            'font-family:var(--mono);font-size:10px;background:var(--card-3);color:var(--dim)', text: KEYS[p - 1].toUpperCase() }));
        });
        return row;
      }

      function askQ() {
        clear(area);
        if (qi >= items.length) return finish();
        var it = items[qi];
        area.appendChild(el('h3', { style: 'font-size:19px;margin-bottom:6px', text: 'Which run of three did you play?' }));
        area.appendChild(el('p', { class: 'tiny', style: 'margin-bottom:14px', text: 'Question ' + (qi + 1) + ' of ' + items.length + '. Press hear to play it back as notes.' }));
        it.options.forEach(function (frag, oi) {
          var b = el('button', { class: 'opt', onclick: function () { pick(oi); } }, [
            el('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:12px' }, [
              fragRow(frag),
              el('span', { class: 'tiny', text: 'choose' })
            ])
          ]);
          var hear = el('button', { class: 'btn btn--ghost', style: 'padding:5px 11px;font-size:12px;margin:0 0 8px',
            onclick: function (e) { e.stopPropagation(); playFrag(frag); } }, ['\u266a hear']);
          area.appendChild(b);
          area.appendChild(hear);
        });
        if (ctx.demo) setTimeout(function () { pick(Math.random() < 0.5 ? 0 : 1); }, 260);
      }

      function playFrag(frag) {
        if (!A) return;
        A.unlock();
        frag.forEach(function (p, n) {
          setTimeout(function () { A.press(p - 1); }, n * 200);
        });
      }

      function pick(oi) {
        var it = items[qi];
        if (oi === it.answer) { correct++; App.award(area, 60); }
        else App.penalise(area, 0, 'no');
        qi++;
        setTimeout(askQ, 260);
      }

      function finish() {
        var r = PM.srtt.analyse(trials, { correct: correct, total: items.length });
        destroyed = true;
        clearTimeout(timer);
        var frac = PM.util.clamp01(r.implicitIndex / 90);
        clear(host);

        var chart = el('div', {});
        var maxRt = Math.max.apply(null, r.blocks.map(function (b) { return b.rt || 0; })) || 1;
        r.blocks.forEach(function (b) {
          chart.appendChild(el('div', { class: 'axis-row', style: 'margin-bottom:7px' }, [
            el('div', { class: 'nm', text: 'block ' + (b.index + 1) + ' \u00b7 ' + (b.kind === 'sequence' ? 'hidden order' : 'random') }),
            meter((b.rt || 0) / maxRt, b.kind === 'sequence' ? '--sense' : '--inhibit'),
            el('div', { class: 'vl', text: Math.round(b.rt || 0) })
          ]));
        });

        host.appendChild(el('div', { class: 'split' }, [
          el('div', {}, [
            el('h3', { style: 'font-size:20px;margin-bottom:12px', text: 'Reaction time per block' }),
            chart,
            el('p', { class: 'tiny', style: 'margin-top:12px', text: 'Cyan blocks carried the hidden order. Rose blocks were random. If a rose bar sticks out to the right, your hands had been relying on something.' })
          ]),
          el('div', {}, [
            slab('Hands', [
              kv('rebound', r.implicitIndex + ' ms'),
              kv('overall speed-up', r.generalSpeedUp + ' ms'),
              meter(frac, '--sense')
            ]),
            slab('Report', [
              kv('recognition', correct + ' / ' + items.length),
              kv('above chance', App.pct(r.recognition.aboveChance)),
              meter(r.explicitScore, '--memory')
            ]),
            slab('Verdict', [el('p', { class: 'readout', text: r.dissociation })])
          ])
        ]));

        App.finish('grid', r, {
          title: r.dissociation === 'implicit-only' ? 'Your hands knew. You did not.' : 'Two systems, partly agreeing.',
          body: '<p>Reaction time jumped <b>' + r.implicitIndex + ' ms</b> the moment the hidden order was pulled away, ' +
            'while your recognition scored <b>' + correct + ' of ' + items.length + '</b> against a chance of ' + (items.length / 2) + '.</p>' +
            '<p>That gap is the distinction the article turns on. Implicit memory runs on subcortical pathways and never ' +
            'reaches report. Explicit memory \u2014 hippocampus and medial temporal cortex \u2014 is the one that answers questions, ' +
            'and on Kok\u2019s account it is the only one whose retrieval produces conscious experience. You just ran both at once ' +
            'and got different answers out of them.</p>'
        }, host, frac);
      }
    }
  };
})();
