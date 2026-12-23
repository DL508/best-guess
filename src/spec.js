/* =========================================================================
   Shared specification. Runs identically under node (test.mjs) and in the
   browser (test-demo.html), against the same engine the games use.
   ========================================================================= */
(function (root, factory) {
  var S = factory();
  if (typeof module === 'object' && module.exports) module.exports = S;
  root.PMSpec = S;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  return {
    run: function (PM, Audio, FX) {
      var pass = 0, fail = 0, results = [];
      var started = Date.now();
      function t(group, name, fn) {
        var t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
        try {
          var info = fn();
          pass++; results.push({ group: group, name: name, ok: true, info: info || '', ms: (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0 });
        } catch (e) {
          fail++; results.push({ group: group, name: name, ok: false, info: e.message, ms: (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0 });
        }
      }
      var ok = function (c, m) { if (!c) throw new Error(m || 'assertion failed'); };
      var near = function (a, b, tol, m) { ok(Math.abs(a - b) <= tol, (m || '') + ' expected ' + b + '+/-' + tol + ', got ' + a); };
      var gt = function (a, b, m) { ok(a > b, (m || '') + ' expected > ' + b + ', got ' + a); };

      /* ---------------------------------------------------------------- util */
      t('util', 'rng is deterministic for a seed', () => {
        const a = PM.util.rng(9), b = PM.util.rng(9);
        const A = [a(), a(), a()], B = [b(), b(), b()];
        ok(A.join() === B.join(), 'streams diverged');
        return A.map(x => x.toFixed(4)).join(' ');
      });
      t('util', 'different seeds give different streams', () => {
        ok(PM.util.rng(1)() !== PM.util.rng(2)());
      });
      t('util', 'spearman: identical order = 1', () => {
        const c = PM.gradient.canonicalOrder();
        near(PM.util.spearman(c, c), 1, 1e-9);
      });
      t('util', 'spearman: reversed order = -1', () => {
        const c = PM.gradient.canonicalOrder();
        near(PM.util.spearman(c.slice().reverse(), c), -1, 1e-9);
      });
      t('util', 'trimmedMean discards outliers', () => {
        const clean = [300, 305, 310, 295, 300, 302, 298];
        const dirty = clean.concat([5000]);
        ok(Math.abs(PM.util.trimmedMean(dirty) - PM.util.trimmedMean(clean)) < 60);
      });

      /* -------------------------------------------------------------- colour */
      t('colour', 'Lab neutral maps to a grey RGB', () => {
        const [r, g, b] = PM.color.labToRgb(68, 0, 0);
        ok(Math.abs(r - g) <= 1 && Math.abs(g - b) <= 1, `not neutral: ${r},${g},${b}`);
        return `rgb(${r},${g},${b})`;
      });
      t('colour', 'positive banana setting is yellower than negative', () => {
        const ban = PM.memoryColour.byId('banana');
        const hi = PM.memoryColour.rgbFor(ban, 1);
        const lo = PM.memoryColour.rgbFor(ban, -1);
        gt(hi[0] - hi[2], lo[0] - lo[2], 'yellow-blue axis not ordered');
        return `+1 rgb(${hi}) / -1 rgb(${lo})`;
      });
      t('colour', 'all slider positions stay in gamut', () => {
        for (const o of PM.memoryColour.OBJECTS)
          for (let s = -1; s <= 1.0001; s += 0.1) {
            const c = PM.memoryColour.rgbFor(o, s);
            ok(c.every(v => v >= 0 && v <= 255 && Number.isFinite(v)), `out of range at ${o.id} ${s}`);
          }
      });

      /* -------------------------------------------------- game I: memory colour */
      t('game I', 'pushing past grey scores as memory bias', () => {
        const s = PM.memoryColour.score({ banana: -0.4, strawberry: -0.35, leaf: -0.3, blob: 0.0 });
        gt(s.netBias, 5); ok(s.verdict === 'memory-painted');
        return `net ${s.netBias} ΔC`;
      });
      t('game I', 'setting true grey scores as evidence-only', () => {
        const s = PM.memoryColour.score({ banana: 0, strawberry: 0, leaf: 0, blob: 0 });
        near(s.netBias, 0, 0.001); ok(s.verdict === 'evidence-only');
      });
      t('game I', 'control object is subtracted out', () => {
        const withDrift = PM.memoryColour.score({ banana: -0.4, strawberry: -0.4, leaf: -0.4, blob: -0.4 });
        near(withDrift.netBias, 0, 0.001, 'a uniform response bias should cancel');
      });
      t('game I', 'memoryShare is bounded 0..1', () => {
        const hi = PM.memoryColour.score({ banana: -1, strawberry: -1, leaf: -1, blob: 1 });
        ok(hi.memoryShare >= 0 && hi.memoryShare <= 1, `got ${hi.memoryShare}`);
      });

      /* ---------------------------------------------------------- game II: SRTT */
      t('game II', 'block plan gives a baseline, a probe and a recovery', () => {
        const b = PM.srtt.buildBlocks({ trialsPerBlock: 16, seed: 3 });
        const kinds = b.map(x => x.kind);
        ok(kinds[0] === 'random', 'must open on a random baseline');
        const firstSeq = kinds.indexOf('sequence');
        const probe = kinds.indexOf('random', firstSeq);
        ok(firstSeq > 0 && probe > firstSeq, 'no random probe after the sequence');
        ok(kinds.indexOf('sequence', probe) > probe, 'no recovery block after the probe');
        b.filter(x => x.kind === 'sequence').forEach(blk => {
          ok(blk.targets.slice(0, 8).join() === PM.srtt.SEQUENCE.join(), 'sequence block does not carry the sequence');
        });
        return kinds.map(k => k[0]).join('');
      });
      t('game II', 'no immediate repeats in random blocks', () => {
        const b = PM.srtt.buildBlocks({ trialsPerBlock: 40, seed: 12 });
        b.filter(x => x.kind === 'random').forEach(blk => {
          for (let i = 1; i < blk.targets.length; i++) ok(blk.targets[i] !== blk.targets[i - 1], 'repeat found');
        });
      });
      t('game II', 'recognition foils are never real fragments', () => {
        const items = PM.srtt.buildRecognitionItems(20, 8);
        items.forEach(it => {
          const foil = it.options[1 - it.answer];
          ok(!PM.srtt.containsRun(foil), `foil ${foil} is in the sequence`);
        });
        return `${items.length} items checked`;
      });
      t('game II', 'learner shows a reaction-time rebound, non-learner does not', () => {
        const L = PM.bots.playSrtt(PM.bots.PERSONAS[0], 21);
        const N = PM.bots.playSrtt(PM.bots.PERSONAS[2], 21);
        gt(L.implicitIndex, 40, 'learner');
        ok(N.implicitIndex < L.implicitIndex - 20, 'non-learner should be flatter');
        return `learner +${L.implicitIndex}ms vs flat +${N.implicitIndex}ms`;
      });
      t('game II', 'fast hands with an empty report = implicit-only', () => {
        ok(PM.srtt.classify(80, 0.05) === 'implicit-only');
        ok(PM.srtt.classify(80, 0.8) === 'implicit-and-explicit');
        ok(PM.srtt.classify(2, 0.05) === 'no-learning');
      });
      t('game II', 'chance-level recognition scores zero explicit knowledge', () => {
        const a = PM.srtt.analyse([{ block: 0, kind: 'random', target: 1, rt: 400, correct: true }], { correct: 4, total: 8 });
        near(a.explicitScore, 0, 1e-9);
      });

      /* ------------------------------------------------------- game III: pincer */
      t('game III', 'simulation is reproducible', () => {
        const a = PM.pincer.simulate({ seed: 77 }), b = PM.pincer.simulate({ seed: 77 });
        ok(JSON.stringify(a) === JSON.stringify(b));
      });
      t('game III', 'a reliable cue helps when the circuit listens to it', () => {
        const r = PM.pincer.simulate({ gains: { insulaV1: 0.5, insulaPulvinar: 0.4, pulvinarV1: 0.3 }, cueValidity: 0.85, trials: 600, seed: 4 });
        gt(r.cueBenefit, 0.05);
        return `benefit ${(r.cueBenefit * 100).toFixed(1)} pts`;
      });
      t('game III', 'closing the pulvinar gate starves the evidence', () => {
        const open = PM.pincer.simulate({ gains: { insulaV1: 0.3, insulaPulvinar: 0.0, pulvinarV1: 0.3 }, trials: 600, seed: 4 });
        const shut = PM.pincer.simulate({ gains: { insulaV1: 0.3, insulaPulvinar: 0.95, pulvinarV1: 0.3 }, trials: 600, seed: 4 });
        gt(open.meanGate, shut.meanGate);
        return `gate ${open.meanGate} -> ${shut.meanGate}`;
      });
      t('game III', 'more insula drive means more false percepts (monotonic)', () => {
        const pts = [0, 0.25, 0.5, 0.75, 1].map(g =>
          PM.pincer.simulate({ gains: { insulaV1: g, insulaPulvinar: g, pulvinarV1: 0.4 }, cueValidity: 0.7, trials: 800, seed: 9 }).falsePerceptRate);
        for (let i = 1; i < pts.length; i++) ok(pts[i] >= pts[i - 1] - 0.02, `not monotonic: ${pts.join(' ')}`);
        gt(pts[4], pts[0] + 0.2, 'top end should hallucinate more');
        return pts.map(p => p.toFixed(2)).join(' → ');
      });
      t('game III', 'the extreme prior-locked circuit is flagged', () => {
        const r = PM.pincer.evaluateTuning({ insulaV1: 1, insulaPulvinar: 1, pulvinarV1: 1 }, 5);
        ok(r.regime === 'prior-locked', `got ${r.regime}`);
        return `false percepts ${(r.falsePerceptRate * 100).toFixed(0)}%`;
      });
      t('game III', 'the deaf-to-cues circuit is flagged', () => {
        const r = PM.pincer.evaluateTuning({ insulaV1: 0, insulaPulvinar: 0, pulvinarV1: 0 }, 5);
        ok(r.regime === 'evidence-locked', `got ${r.regime}`);
      });
      t('game III', 'a middling circuit beats both extremes', () => {
        const mid = PM.pincer.evaluateTuning({ insulaV1: 0.45, insulaPulvinar: 0.4, pulvinarV1: 0.3 }, 5).score;
        const hot = PM.pincer.evaluateTuning({ insulaV1: 1, insulaPulvinar: 1, pulvinarV1: 1 }, 5).score;
        const cold = PM.pincer.evaluateTuning({ insulaV1: 0, insulaPulvinar: 0, pulvinarV1: 0 }, 5).score;
        gt(mid, hot); gt(mid, cold);
        return `mid ${mid} vs hot ${hot} / cold ${cold}`;
      });
      t('game III', 'a tuning optimum exists inside the slider range', () => {
        let best = null;
        for (let a = 0; a <= 1.0001; a += 0.25)
          for (let b = 0; b <= 1.0001; b += 0.25) {
            const s = PM.pincer.evaluateTuning({ insulaV1: a, insulaPulvinar: b, pulvinarV1: 0.35 }, 5).score;
            if (!best || s > best.s) best = { a, b, s };
          }
        ok(best.a > 0 && best.a < 1, `optimum on the boundary: ${JSON.stringify(best)}`);
        return `best insula→V1 ${best.a}, insula⊣pulv ${best.b}, score ${best.s}`;
      });
      t('game III', 'posterior stays a probability under any gains', () => {
        const rng = PM.util.rng(1);
        for (let i = 0; i < 400; i++) {
          const tr = PM.pincer.simulateTrial({
            gains: { insulaV1: rng(), insulaPulvinar: rng(), pulvinarV1: rng() },
            cueValidity: 0.8, cuePrecision: rng(), evidenceNoise: 0.1 + rng()
          }, rng);
          ok(tr.posterior >= 0 && tr.posterior <= 1, `posterior ${tr.posterior}`);
        }
      });

      /* ----------------------------------------------------- game IV: gradient */
      t('game IV', 'shape sits at the top of the published gradient', () => {
        ok(PM.gradient.canonicalOrder()[0] === 'shape');
      });
      t('game IV', 'reporting in gradient order scores high agreement', () => {
        const s = PM.gradient.scoreRanking(PM.gradient.canonicalOrder());
        near(s.rho, 1, 1e-9); ok(s.verdict === 'follows the gradient');
      });
      t('game IV', 'unreported attributes are counted as hidden', () => {
        const s = PM.gradient.scoreRanking(['shape', 'surface', 'contour']);
        ok(s.reported === 3 && s.hidden === 5, `${s.reported}/${s.hidden}`);
      });
      t('game IV', 'causal stories are separated from geometry reports', () => {
        const all = PM.gradient.scoreCausal({ cut: 'cause', shatter: 'agent', melt: 'cause' });
        const none = PM.gradient.scoreCausal({ cut: 'geom', shatter: 'flat', melt: 'geom' });
        near(all.narrationRate, 1, 1e-9); near(none.narrationRate, 0, 1e-9);
      });
      t('game IV', 'every damaged case offers both kinds of answer', () => {
        PM.gradient.CAUSAL_CASES.forEach(c => {
          ok(c.options.some(o => o.kind === 'cause') && c.options.some(o => o.kind === 'geometry'), c.id);
          ok(c.machineReport && c.machineReport.length > 10, 'missing machine report');
        });
        return `${PM.gradient.CAUSAL_CASES.length} cases`;
      });

      /* ---------------------------------------------------- game V: ignition */
      t('game V', 'seeing it through more noise afterwards counts as ignition', () => {
        const pre = [{ threshold: 0.42 }, { threshold: 0.26 }];
        const post = [{ threshold: 0.86 }, { threshold: 0.78 }];
        const s = PM.ignition.score(pre, post);
        gt(s.ignitionGain, 0.3); ok(s.verdict === 'ignited');
        return `+${s.ignitionGain} noise tolerated`;
      });
      t('game V', 'no change scores as no change', () => {
        const s = PM.ignition.score([{ threshold: 0.5 }], [{ threshold: 0.5 }]);
        ok(s.verdict === 'no change' && s.ignitionGain === 0);
      });
      t('game V', 'levels run hard to easy without duplicates', () => {
        const L = PM.ignition.LEVELS;
        for (let i = 1; i < L.length; i++) ok(L[i] < L[i - 1], 'not descending');
        return `${L.length} levels, ${L[0]} → ${L[L.length - 1]}`;
      });
      t('game V', 'retrievalShare is bounded', () => {
        const s = PM.ignition.score([{ threshold: 0.01 }], [{ threshold: 0.94 }]);
        ok(s.retrievalShare >= 0 && s.retrievalShare <= 1);
      });

      /* -------------------------------------------------------------- session */
      t('session', 'construction index is 0..100', () => {
        PM.bots.PERSONAS.forEach(p => {
          const s = PM.bots.playAll(p, 200).summary;
          ok(s.constructionIndex >= 0 && s.constructionIndex <= 100, `${p.id}: ${s.constructionIndex}`);
        });
      });
      t('session', 'game ids and model names summarise identically', () => {
        const byId = PM.session.summarise({ colour: { memoryShare: 0.4 }, grid: { implicitIndex: 60 } });
        const byName = PM.session.summarise({ memoryColour: { memoryShare: 0.4 }, srtt: { implicitIndex: 60 } });
        ok(byId.completed === 2, 'completed ' + byId.completed);
        ok(byId.constructionIndex === byName.constructionIndex,
          byId.constructionIndex + ' vs ' + byName.constructionIndex);
      });

      t('session', 'partial sessions still summarise', () => {
        const s = PM.session.summarise({ ignition: { retrievalShare: 0.5 } });
        ok(s.completed === 1 && s.constructionIndex === 50);
      });
      t('session', 'empty session does not divide by zero', () => {
        const s = PM.session.summarise({});
        ok(s.constructionIndex === 0 && s.completed === 0);
      });

      /* ------------------------------------------- construct validity of the set */
      t('validity', 'the five games separate Painter from Camera', () => {
        const P = PM.bots.playAll(PM.bots.PERSONAS[0], 300).summary;
        const B = PM.bots.playAll(PM.bots.PERSONAS[1], 300).summary;
        const C = PM.bots.playAll(PM.bots.PERSONAS[2], 300).summary;
        gt(P.constructionIndex, B.constructionIndex);
        gt(B.constructionIndex, C.constructionIndex);
        ok(P.band === 'painter' && C.band === 'camera', `${P.band}/${B.band}/${C.band}`);
        return `${P.constructionIndex} > ${B.constructionIndex} > ${C.constructionIndex}`;
      });
      t('validity', 'every axis orders Painter above Camera', () => {
        const P = PM.bots.playAll(PM.bots.PERSONAS[0], 301).summary.axes;
        const C = PM.bots.playAll(PM.bots.PERSONAS[2], 301).summary.axes;
        const bad = Object.keys(P).filter(k => P[k] <= C[k]);
        ok(bad.length === 0, `axes failed to separate: ${bad.join(', ')}`);
        return Object.keys(P).map(k => `${k} ${P[k].toFixed(0)}/${C[k].toFixed(0)}`).join('  ');
      });
      t('validity', 'separation holds across 30 random seeds', () => {
        let wins = 0;
        for (let s = 0; s < 30; s++) {
          const P = PM.bots.playAll(PM.bots.PERSONAS[0], 1000 + s * 7).summary.constructionIndex;
          const C = PM.bots.playAll(PM.bots.PERSONAS[2], 1000 + s * 7).summary.constructionIndex;
          if (P > C) wins++;
        }
        ok(wins === 30, `only ${wins}/30`);
        return '30/30';
      });
      t('validity', 'the suite exposes five games with sources', () => {
        ok(PM.GAMES.length === 5);
        PM.GAMES.forEach(g => ok(g.claim && g.source && g.title, g.id));
      });


      /* ------------------------------------------------- adaptive calibration */
      t('calibration', 'staircase converges on a hard-but-doable level', () => {
        // simulated observer: gets it right with probability (1 - noise)
        const s = PM.stair.create({ start: 0.5, maxTrials: 40, maxReversals: 8 });
        const rng = PM.util.rng(3);
        while (!PM.stair.done(s)) PM.stair.update(s, rng() < 1 - s.value);
        const th = PM.stair.threshold(s);
        ok(th > 0.2 && th < 0.85, 'threshold landed at ' + th);
        gt(s.reversals.length, 3, 'reversals: ');
        return 'threshold ' + th + ' after ' + s.trials + ' trials';
      });
      t('calibration', 'a better observer is measured at a harder level', () => {
        function runFor(skill) {
          const s = PM.stair.create({ start: 0.5, maxTrials: 60, maxReversals: 10 });
          const rng = PM.util.rng(11);
          while (!PM.stair.done(s)) PM.stair.update(s, rng() < 1 - s.value * (1 - skill));
          return PM.stair.threshold(s);
        }
        const weak = runFor(0), strong = runFor(0.6);
        gt(strong, weak, 'strong observer threshold: ');
        return weak.toFixed(2) + ' -> ' + strong.toFixed(2);
      });
      t('calibration', 'step size tightens as it homes in', () => {
        const s = PM.stair.create({ start: 0.5 });
        const first = s.step;
        // two right then one wrong forces a reversal on every cycle
        const pattern = [true, true, false];
        for (let i = 0; i < 15; i++) PM.stair.update(s, pattern[i % 3]);
        ok(s.step < first, 'step did not shrink');
        return first + ' -> ' + PM.util.round(s.step, 3);
      });
      t('calibration', 'game II is long enough to learn but not to bore', () => {
        const n = PM.srtt.buildBlocks({}).reduce((a, b) => a + b.targets.length, 0);
        ok(n >= 80 && n <= 110, n + ' trials');
        const seq = PM.srtt.PLAN.filter(k => k === 'sequence').length;
        gt(seq * 16 / PM.srtt.SEQUENCE.length, 5, 'sequence repetitions: ');
        return n + ' trials, ' + seq + ' sequence blocks';
      });
      t('calibration', 'the random probe comes after the sequence, not before', () => {
        const p = PM.srtt.PLAN;
        const lastSeqBefore = p.lastIndexOf('sequence');
        const probe = p.indexOf('random', 1);
        ok(probe > 0 && probe < lastSeqBefore, 'probe at ' + probe + ', last sequence at ' + lastSeqBefore);
        return p.join(' > ');
      });

      /* ------------------------------------------------------------- scoring */
      t('scoring', 'streaks multiply and misses reset', () => {
        const st = PM.scoring.create();
        for (let i = 0; i < 9; i++) PM.scoring.hit(st, 100, 0);
        const m = PM.scoring.mult(st);
        gt(m, 1, 'multiplier: ');
        PM.scoring.miss(st, 10);
        ok(st.streak === 0, 'streak survived a miss');
        ok(PM.scoring.mult(st) === 1, 'multiplier survived a miss');
        return 'peaked at x' + m;
      });
      t('scoring', 'multiplier is capped', () => {
        const st = PM.scoring.create();
        for (let i = 0; i < 400; i++) PM.scoring.hit(st, 10, 0);
        ok(PM.scoring.mult(st) === PM.scoring.MAX_MULT, 'got x' + PM.scoring.mult(st));
        return 'capped at x' + PM.scoring.MAX_MULT;
      });
      t('scoring', 'points never go negative', () => {
        const st = PM.scoring.create();
        for (let i = 0; i < 20; i++) PM.scoring.miss(st, 500);
        ok(st.points === 0, 'got ' + st.points);
      });
      t('scoring', 'speed bonus tapers, never inverts', () => {
        const a = PM.scoring.speed(100, 300, 1200), b = PM.scoring.speed(700, 300, 1200), c = PM.scoring.speed(5000, 300, 1200);
        ok(a === 100 && c === 0 && b > 0 && b < 100, [a, b, c].join('/'));
        return [a, b, c].join(' / ');
      });
      t('scoring', 'medals are ordered and exhaustive', () => {
        ok(PM.scoring.medal(1).id === 'gold' && PM.scoring.medal(0).id === 'none', 'endpoints wrong');
        ok(PM.scoring.medal(-5).id === 'none', 'no medal for a negative fraction');
      });

      /* --------------------------------------------------------------- audio
         The sounds are information, so they get asserted like any other
         output. These run headless: with no AudioContext the engine still
         records what it would have played. */
      if (Audio) {
        t('audio', 'runs headless without an AudioContext', () => {
          Audio.reset(); Audio.tone({ freq: 440 }); Audio.ok(); Audio.bad();
          gt(Audio.log.length, 2, 'events: ');
          return Audio.log.length + ' events recorded, available=' + Audio.available;
        });
        t('audio', 'each pad has its own pitch', () => {
          const f = [0, 1, 2, 3].map(i => Math.round(Audio.padNote(i)));
          ok(new Set(f).size === 4, 'pitches collided: ' + f.join());
          return f.join(' / ') + ' Hz';
        });
        t('audio', 'pad pitches are consonant, so any order sounds musical', () => {
          // every pad note must be a member of the pentatonic set
          const set = new Set(Audio.PENTATONIC.map(m => m % 12));
          const okAll = [0, 1, 2, 3].every(i => {
            const midi = Math.round(69 + 12 * Math.log2(Audio.padNote(i) / 440));
            return set.has(((midi % 12) + 12) % 12);
          });
          ok(okAll, 'a pad fell outside the scale');
        });
        t('audio', 'the drone beat tracks chroma, and stops at neutral', () => {
          Audio.reset();
          Audio.drone.set(1); Audio.drone.set(0.5); Audio.drone.set(0);
          const beats = Audio.log.filter(e => e.name === 'drone:set').map(e => e.detail.beat);
          ok(beats.length === 3, 'expected 3 updates');
          gt(beats[0], beats[1], 'full chroma should beat faster: ');
          gt(beats[1], beats[2], 'half chroma should beat faster than neutral: ');
          ok(beats[2] === 0, 'neutral must be silent, got ' + beats[2]);
          return beats.join(' -> ') + ' Hz';
        });
        t('audio', 'excitation rises and inhibition falls', () => {
          Audio.reset(); Audio.excite(1); Audio.inhibit(1);
          const t2 = Audio.log.filter(e => e.name === 'tone');
          ok(t2.length === 2, 'expected two tones');
          return 'excite ' + t2[0].detail.freq + 'Hz, inhibit ' + t2[1].detail.freq + 'Hz';
        });
        t('audio', 'a shut gate sounds duller than an open one', () => {
          Audio.reset(); Audio.gate(1); Audio.gate(0);
          const n = Audio.log.filter(e => e.name === 'noise');
          gt(n[0].detail.freq, n[1].detail.freq, 'open gate brightness: ');
          return n[0].detail.freq + 'Hz open vs ' + n[1].detail.freq + 'Hz shut';
        });
        t('audio', 'gradient depth maps to pitch, deeper = lower', () => {
          Audio.reset(); Audio.depth(0); Audio.depth(1);
          const t3 = Audio.log.filter(e => e.name === 'tone');
          gt(t3[0].detail.freq, t3[1].detail.freq, 'surface attribute pitch: ');
          return t3[0].detail.freq + 'Hz surface vs ' + t3[1].detail.freq + 'Hz deep';
        });
        t('audio', 'muting silences without breaking anything', () => {
          Audio.reset(); Audio.setMuted(true);
          Audio.ok(); Audio.ignite(); Audio.press(2);
          ok(Audio.isMuted(), 'mute flag not set');
          gt(Audio.log.length, 2, 'still logging while muted: ');
          Audio.setMuted(false);
          ok(!Audio.isMuted(), 'unmute failed');
        });
        t('audio', 'the log is bounded, so a long session cannot leak memory', () => {
          Audio.reset();
          for (let i = 0; i < 5000; i++) Audio.tick();
          ok(Audio.log.length <= 4000, 'log grew to ' + Audio.log.length);
          Audio.reset();
          return 'capped';
        });
      }

      return { results: results, pass: pass, fail: fail, ms: Date.now() - started };
    }
  };
});
