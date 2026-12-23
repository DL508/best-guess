/* =========================================================================
   BEST GUESS — perception/memory engine
   Pure logic. No DOM. Shared by the arcade and the test harness.
   Every scoring rule that a test can check lives in here.
   ========================================================================= */
(function (root, factory) {
  var PM = factory();
  if (typeof module === 'object' && module.exports) module.exports = PM;
  root.PM = PM;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ---------------------------------------------------------------- util */
  var U = {};

  U.clamp = function (v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; };
  U.clamp01 = function (v) { return U.clamp(v, 0, 1); };

  // mulberry32 — deterministic, seedable
  U.rng = function (seed) {
    var a = (seed >>> 0) || 1;
    var f = function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.gauss = function (mu, sd) {
      var u = 1 - f(), v = f();
      return (mu || 0) + (sd == null ? 1 : sd) * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    };
    f.pick = function (arr) { return arr[Math.floor(f() * arr.length)]; };
    f.shuffle = function (arr) {
      var a2 = arr.slice();
      for (var i = a2.length - 1; i > 0; i--) {
        var j = Math.floor(f() * (i + 1));
        var t = a2[i]; a2[i] = a2[j]; a2[j] = t;
      }
      return a2;
    };
    return f;
  };

  U.mean = function (a) { return a.length ? a.reduce(function (s, x) { return s + x; }, 0) / a.length : 0; };
  U.sd = function (a) {
    if (a.length < 2) return 0;
    var m = U.mean(a);
    return Math.sqrt(a.reduce(function (s, x) { return s + (x - m) * (x - m); }, 0) / (a.length - 1));
  };
  // drop the fastest/slowest tail — standard practice for reaction-time data
  U.trimmedMean = function (a, frac) {
    if (a.length < 5) return U.mean(a);
    var f = frac == null ? 0.1 : frac;
    var s = a.slice().sort(function (x, y) { return x - y; });
    var k = Math.max(a.length >= 8 ? 1 : 0, Math.floor(s.length * f));
    return U.mean(s.slice(k, s.length - k));
  };
  U.round = function (v, dp) { var p = Math.pow(10, dp || 0); return Math.round(v * p) / p; };

  // Spearman rank correlation between two equal-length orderings of the same items
  U.spearman = function (orderA, orderB) {
    var n = orderA.length;
    if (n < 2 || n !== orderB.length) return 0;
    var rankB = {};
    orderB.forEach(function (id, i) { rankB[id] = i; });
    var d2 = 0, valid = 0;
    orderA.forEach(function (id, i) {
      if (!(id in rankB)) return;
      valid++;
      var d = i - rankB[id];
      d2 += d * d;
    });
    if (valid < 2) return 0;
    return 1 - (6 * d2) / (valid * (valid * valid - 1));
  };

  /* --------------------------------------------------------------- color */
  // CIELAB -> sRGB (D65). Used so the memory-colour demo runs in a
  // perceptually even space rather than in raw RGB.
  var COLOR = {};
  COLOR.labToRgb = function (L, a, b) {
    var fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
    var f = function (t) { return t > 6 / 29 ? t * t * t : 3 * Math.pow(6 / 29, 2) * (t - 4 / 29); };
    var X = 0.95047 * f(fx), Y = 1.0 * f(fy), Z = 1.08883 * f(fz);
    var r = X * 3.2406 + Y * -1.5372 + Z * -0.4986;
    var g = X * -0.9689 + Y * 1.8758 + Z * 0.0415;
    var bl = X * 0.0557 + Y * -0.2040 + Z * 1.0570;
    var gam = function (c) {
      c = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(Math.max(c, 0), 1 / 2.4) - 0.055;
      return Math.round(U.clamp01(c) * 255);
    };
    return [gam(r), gam(g), gam(bl)];
  };
  COLOR.css = function (rgb) { return 'rgb(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ')'; };

  /* ============================================================= GAME 1
     DRAIN THE COLOUR — the memory-colour effect (the banana problem).
     The player pushes an object along its own hue axis until it looks
     achromatic. With a familiar object they overshoot past true grey,
     into the complement, because memory keeps repainting it.
     ============================================================= */
  var memoryColour = {};

  memoryColour.MAX_CHROMA = 34;   // Lab chroma at slider = ±1
  memoryColour.LIGHTNESS = 68;

  memoryColour.OBJECTS = [
    { id: 'banana',     name: 'Banana',      hue: 96,  familiar: true,  typical: 'yellow' },
    { id: 'strawberry', name: 'Strawberry',  hue: 32,  familiar: true,  typical: 'red' },
    { id: 'leaf',       name: 'Leaf',        hue: 142, familiar: true,  typical: 'green' },
    { id: 'blob',       name: 'Unnamed form', hue: 96,  familiar: false, typical: 'none' }
  ];

  memoryColour.byId = function (id) {
    return memoryColour.OBJECTS.filter(function (o) { return o.id === id; })[0] || null;
  };

  // slider s in [-1,1]; 0 is true neutral grey, +1 is the object's typical colour
  memoryColour.labFor = function (obj, s) {
    var rad = obj.hue * Math.PI / 180;
    var C = memoryColour.MAX_CHROMA * s;
    return { L: memoryColour.LIGHTNESS, a: C * Math.cos(rad), b: C * Math.sin(rad) };
  };
  memoryColour.rgbFor = function (obj, s) {
    var lab = memoryColour.labFor(obj, s);
    return COLOR.labToRgb(lab.L, lab.a, lab.b);
  };

  // Positive bias = the player had to push the object *past* grey into its
  // complement before it stopped looking like its remembered colour.
  memoryColour.biasFor = function (setting) { return -setting * memoryColour.MAX_CHROMA; };

  memoryColour.score = function (settings) {
    var rows = [];
    memoryColour.OBJECTS.forEach(function (o) {
      if (!(o.id in settings)) return;
      rows.push({ id: o.id, name: o.name, familiar: o.familiar, setting: settings[o.id], bias: memoryColour.biasFor(settings[o.id]) });
    });
    var fam = rows.filter(function (r) { return r.familiar; }).map(function (r) { return r.bias; });
    var ctl = rows.filter(function (r) { return !r.familiar; }).map(function (r) { return r.bias; });
    var familiarBias = U.mean(fam);
    var controlBias = U.mean(ctl);
    var net = familiarBias - controlBias;
    return {
      rows: rows,
      familiarBias: U.round(familiarBias, 2),
      controlBias: U.round(controlBias, 2),
      netBias: U.round(net, 2),
      // how much of the percept memory supplied, as a share of full chroma
      memoryShare: U.round(U.clamp01(net / memoryColour.MAX_CHROMA), 3),
      verdict: net > 3 ? 'memory-painted' : net < -3 ? 'inverted' : 'evidence-only'
    };
  };

  /* ============================================================= GAME 2
     GHOST IN THE GRID — serial reaction time. A repeating order hides in
     the trials. Hands learn it (implicit, subcortical). The report of it
     usually stays empty (explicit, hippocampus + medial temporal cortex).
     ============================================================= */
  var srtt = {};

  srtt.SEQUENCE = [1, 3, 2, 4, 3, 1, 4, 2];  // positions 1..4, no immediate repeats
  // block 5 pulls the sequence away (rebound), block 6 gives it back (recovery).
  // Showing both is a far stronger demonstration than the rebound alone.
  srtt.PLAN = ['random', 'sequence', 'sequence', 'sequence', 'random', 'sequence'];

  srtt.buildBlocks = function (opts) {
    opts = opts || {};
    var per = opts.trialsPerBlock || 16;
    var rng = U.rng(opts.seed || 7);
    return srtt.PLAN.map(function (kind, bi) {
      var targets = [];
      for (var i = 0; i < per; i++) {
        if (kind === 'sequence') {
          targets.push(srtt.SEQUENCE[i % srtt.SEQUENCE.length]);
        } else {
          var t, guard = 0;
          do { t = 1 + Math.floor(rng() * 4); guard++; } while (targets.length && t === targets[targets.length - 1] && guard < 30);
          targets.push(t);
        }
      }
      return { index: bi, kind: kind, targets: targets };
    });
  };

  // trials: [{block, kind, target, response, rt, correct}]
  srtt.analyse = function (trials, recognition) {
    var blocks = [];
    var maxB = 0;
    trials.forEach(function (t) { if (t.block > maxB) maxB = t.block; });
    for (var b = 0; b <= maxB; b++) {
      var inB = trials.filter(function (t) { return t.block === b && t.correct; });
      var all = trials.filter(function (t) { return t.block === b; });
      blocks.push({
        index: b,
        kind: all.length ? all[0].kind : srtt.PLAN[b],
        n: all.length,
        rt: U.round(U.trimmedMean(inB.map(function (t) { return t.rt; })), 1),
        accuracy: all.length ? U.round(inB.length / all.length, 3) : 0
      });
    }
    var lastSeq = blocks.filter(function (b) { return b.kind === 'sequence'; }).slice(-1)[0];
    var probe = blocks.filter(function (b) { return b.kind === 'random'; }).slice(-1)[0];
    var firstRandom = blocks.filter(function (b) { return b.kind === 'random'; })[0];
    // The tell: reaction time jumps back up the moment the hidden order stops.
    var implicitIndex = (lastSeq && probe) ? probe.rt - lastSeq.rt : 0;
    var overallSpeedUp = (firstRandom && probe) ? firstRandom.rt - probe.rt : 0;

    var rec = recognition || { correct: 0, total: 0 };
    var chance = rec.total ? rec.total / 2 : 0;
    var explicitScore = rec.total ? (rec.correct - chance) / (rec.total - chance) : 0; // 0 = chance, 1 = perfect

    return {
      blocks: blocks,
      implicitIndex: U.round(implicitIndex, 1),
      generalSpeedUp: U.round(overallSpeedUp, 1),
      recognition: { correct: rec.correct, total: rec.total, aboveChance: U.round(explicitScore, 3) },
      explicitScore: U.round(U.clamp01(explicitScore), 3),
      dissociation: srtt.classify(implicitIndex, U.clamp01(explicitScore))
    };
  };

  srtt.classify = function (implicitIndex, explicitScore) {
    var learned = implicitIndex >= 25;
    var knows = explicitScore >= 0.4;
    if (learned && !knows) return 'implicit-only';       // the textbook result
    if (learned && knows) return 'implicit-and-explicit';
    if (!learned && knows) return 'explicit-only';
    return 'no-learning';
  };

  // 2-alternative forced choice: which fragment came from the hidden order?
  srtt.buildRecognitionItems = function (n, seed) {
    var rng = U.rng(seed || 42);
    var items = [];
    var L = srtt.SEQUENCE.length;
    for (var i = 0; i < (n || 8); i++) {
      var start = Math.floor(rng() * L);
      var real = [0, 1, 2].map(function (k) { return srtt.SEQUENCE[(start + k) % L]; });
      var foil, guard = 0;
      do {
        foil = [0, 0, 0].map(function () { return 1 + Math.floor(rng() * 4); });
        guard++;
      } while (guard < 50 && (foil.join() === real.join() || srtt.containsRun(foil) || foil[0] === foil[1] || foil[1] === foil[2]));
      items.push(rng() < 0.5 ? { options: [real, foil], answer: 0 } : { options: [foil, real], answer: 1 });
    }
    return items;
  };
  srtt.containsRun = function (frag) {
    var s = srtt.SEQUENCE.concat(srtt.SEQUENCE).join(',');
    return s.indexOf(frag.join(',')) !== -1;
  };

  /* ============================================================= GAME 3
     THE PINCER — Tao et al., dynamic causal modelling.
       insula --(+)--> V1
       insula --(-)--> pulvinar
       pulvinar --(-)--> V1
     Close the pulvinar gate and you starve the feedforward pipeline while
     lifting inhibition on V1: the prediction gets louder as the evidence
     gets quieter. Push it far enough and the circuit sees what it expected.
     ============================================================= */
  var pincer = {};

  pincer.DEFAULT_GAINS = { insulaV1: 0.45, insulaPulvinar: 0.45, pulvinarV1: 0.35 };

  pincer.EDGES = [
    { id: 'insulaV1', from: 'insula', to: 'v1', sign: '+', label: 'insula \u2192 V1',
      note: 'Excitatory. Drives the prediction into visual cortex. Too much and the cue overwrites what is actually there.' },
    { id: 'insulaPulvinar', from: 'insula', to: 'pulvinar', sign: '\u2212', label: 'insula \u22A3 pulvinar',
      note: 'Inhibitory. Closes the gate on the feedforward sensory pipeline. Fast, but the evidence stops arriving.' },
    { id: 'pulvinarV1', from: 'pulvinar', to: 'v1', sign: '\u2212', label: 'pulvinar \u22A3 V1',
      note: 'Inhibitory. As the insula shuts the pulvinar down, this brake comes off V1 and whatever V1 believes gets louder.' }
  ];

  // Three environments. One set of connection strengths has to survive all
  // three, which is the whole problem the circuit is solving.
  pincer.WORLDS = {
    reliable:   { id: 'reliable',   label: 'Honest cues',     blurb: 'The cue looks precise and is precise.',
                  cueValidity: 0.90, cuePrecision: 1.00, evidenceNoise: 1.3, weight: 0.6 },
    vague:      { id: 'vague',      label: 'Hedged cues',     blurb: 'The cue admits it is guessing.',
                  cueValidity: 0.55, cuePrecision: 0.35, evidenceNoise: 1.3, weight: 0.2 },
    misleading: { id: 'misleading', label: 'Confident liars', blurb: 'The cue advertises precision it has not earned.',
                  cueValidity: 0.50, cuePrecision: 1.00, evidenceNoise: 1.3, weight: 0.2 }
  };

  // One trial of the cued match / mismatch task, pushed through the circuit.
  // Everything is in log-odds, so prior and evidence combine by addition and
  // nothing has to be clamped into place by hand.
  pincer.simulateTrial = function (cfg, rng) {
    var g = cfg.gains;
    var conf = U.clamp01(cfg.cuePrecision);         // precision the cue advertises
    var truth = rng() < 0.5 ? 1 : 0;                 // 1 = the two patterns match
    var valid = rng() < cfg.cueValidity;
    var cued = valid ? truth : 1 - truth;
    var sigma = cfg.evidenceNoise;

    var sample = (truth ? 1 : -1) + rng.gauss(0, sigma);   // what the retina delivers

    // insula -> V1, excitatory: the prediction gets louder, but only when precise
    var priorLogOdds = 2.6 * g.insulaV1 * conf * (cued ? 1 : -1);
    // insula -| pulvinar, inhibitory: the feedforward gate closes
    var gate = U.clamp01(1 - g.insulaPulvinar * conf);
    var evidenceLogOdds = (2 * sample / (sigma * sigma)) * gate;
    // pulvinar -| V1, inhibitory: brake lifts as the gate shuts
    var v1Excitability = 1 + g.pulvinarV1 * (1 - gate);
    // A disinhibited cortex is a louder cortex, and it is louder about its own
    // spontaneous activity too. Noise grows faster than signal.
    var v1Noise = rng.gauss(0, 0.35 * v1Excitability * v1Excitability);

    var total = (priorLogOdds + evidenceLogOdds) * v1Excitability + v1Noise;
    var posterior = 1 / (1 + Math.exp(-U.clamp(total, -40, 40)));
    var choice = posterior >= 0.5 ? 1 : 0;

    // An open gate means waiting for the pipeline. Shutting it is fast.
    var rt = 250 + 300 * gate + 420 / (1 + Math.abs(total));

    return {
      truth: truth, cued: cued, valid: valid, sample: sample,
      priorLogOdds: priorLogOdds, evidenceLogOdds: evidenceLogOdds,
      gate: gate, v1Excitability: v1Excitability, total: total,
      posterior: posterior, choice: choice, correct: choice === truth,
      confidence: Math.abs(posterior - 0.5) * 2, rt: rt,
      v1Noise: v1Noise,
      // Reported something the senses plainly contradicted. "Plainly" matters:
      // overriding weak evidence is good inference, not a false percept. This
      // catches both cue-driven overrides and percepts made of cortical noise.
      falsePercept: Math.abs(sample) > 1.0 && ((sample > 0) === (truth === 1)) && choice !== truth
    };
  };

  pincer.simulate = function (opts) {
    opts = opts || {};
    var cfg = {
      gains: Object.assign({}, pincer.DEFAULT_GAINS, opts.gains || {}),
      cueValidity: opts.cueValidity != null ? opts.cueValidity : 0.80,
      cuePrecision: opts.cuePrecision != null ? opts.cuePrecision : 1,
      evidenceNoise: opts.evidenceNoise != null ? opts.evidenceNoise : 1.3
    };
    var n = opts.trials || 240;
    var rng = U.rng(opts.seed || 11);
    var out = [];
    for (var i = 0; i < n; i++) out.push(pincer.simulateTrial(cfg, rng));

    var validT = out.filter(function (t) { return t.valid; });
    var invalidT = out.filter(function (t) { return !t.valid; });
    var m = function (arr, f) { return arr.length ? U.mean(arr.map(f)) : 0; };
    var accuracy = m(out, function (t) { return t.correct ? 1 : 0; });
    var accValid = m(validT, function (t) { return t.correct ? 1 : 0; });
    var accInvalid = m(invalidT, function (t) { return t.correct ? 1 : 0; });
    var fp = m(invalidT, function (t) { return t.falsePercept ? 1 : 0; });
    var errs = out.filter(function (t) { return !t.correct; });

    return {
      trials: n, config: cfg,
      accuracy: U.round(accuracy, 4),
      accuracyValid: U.round(accValid, 4),
      accuracyInvalid: U.round(accInvalid, 4),
      cueBenefit: U.round(accValid - accInvalid, 4),
      falsePerceptRate: U.round(fp, 4),
      meanRT: U.round(m(out, function (t) { return t.rt; }), 1),
      meanConfidence: U.round(m(out, function (t) { return t.confidence; }), 4),
      confidenceWhenWrong: U.round(m(errs, function (t) { return t.confidence; }), 4),
      meanGate: U.round(m(out, function (t) { return t.gate; }), 4),
      regime: pincer.regime(fp, accValid - accInvalid)
    };
  };

  pincer.regime = function (falsePerceptRate, cueBenefit) {
    if (falsePerceptRate >= 0.25) return 'prior-locked';
    if (cueBenefit <= 0.08) return 'evidence-locked';
    return 'balanced';
  };

  // A mixed world: reliable cues half the time, unreliable the rest, and a
  // clock running. Good tuning has to survive all three pressures.
  pincer.evaluateTuning = function (gains, seed, trials) {
    var s = seed || 5, n = trials || 400, i = 0, runs = {};
    Object.keys(pincer.WORLDS).forEach(function (k) {
      runs[k] = pincer.simulate(Object.assign({ gains: gains, trials: n, seed: s + (i++) }, pincer.WORLDS[k]));
    });
    var keys = Object.keys(runs);
    var wTotal = keys.reduce(function (t, k) { return t + pincer.WORLDS[k].weight; }, 0);
    var avg = function (f) {
      return keys.reduce(function (t, k) { return t + pincer.WORLDS[k].weight * f(runs[k]); }, 0) / wTotal;
    };
    var acc = avg(function (r) { return r.accuracy; });
    var fp = avg(function (r) { return r.falsePerceptRate; });
    var rt = avg(function (r) { return r.meanRT; });
    var score = 100 * acc - 40 * fp - (rt - 260) / 32;
    return {
      worlds: runs, reliable: runs.reliable, unreliable: runs.misleading, gains: gains,
      meanAccuracy: U.round(acc, 4),
      falsePerceptRate: U.round(fp, 4),
      meanRT: U.round(rt, 1),
      score: U.round(score, 1),
      regime: pincer.regime(fp, runs.reliable.cueBenefit)
    };
  };

  // Coarse grid search — used by the harness to prove the game is winnable
  // and by the arcade to show the player how close they got.
  pincer.bestTuning = function (step, seed) {
    var st = step || 0.1, best = null;
    for (var a = 0; a <= 1.0001; a += st)
      for (var b = 0; b <= 1.0001; b += st)
        for (var c = 0; c <= 1.0001; c += st * 2) {
          var gains = { insulaV1: U.round(a, 3), insulaPulvinar: U.round(b, 3), pulvinarV1: U.round(c, 3) };
          var r = pincer.evaluateTuning(gains, seed || 5, 300);
          if (!best || r.score > best.score) best = { gains: gains, score: r.score, regime: r.regime };
        }
    return best;
  };

  /* ============================================================= GAME 4
     PEEL THE PERCEPT — Pinna's phenomenal gradient. Shape is announced
     first and everything else is buried underneath it. To show something,
     something else has to be hidden.
     ============================================================= */
  var gradient = {};

  gradient.ATTRIBUTES = [
    { id: 'shape',      label: 'A square',                    depth: 1, hint: 'Shape reports itself first, before anyone asks.' },
    { id: 'surface',    label: 'Its surface is white',        depth: 2, hint: 'Surface colour arrives on request, not before.' },
    { id: 'contour',    label: 'Its outline is black',        depth: 3, hint: 'The contour is doing all the work and takes none of the credit.' },
    { id: 'background', label: 'It sits on a white ground',   depth: 4, hint: 'The ground is what the figure is subtracted from.' },
    { id: 'size',       label: 'It is about palm-sized',      depth: 5, hint: 'Size needs a comparison to become sayable.' },
    { id: 'orientation',label: 'It is upright, not tilted',   depth: 6, hint: 'Orientation is only noticed once it is wrong.' },
    { id: 'material',   label: 'It is made of something flat',depth: 7, hint: 'Material is inferred, never sensed, in a line drawing.' },
    { id: 'support',    label: 'Something invisible holds it up', depth: 8, hint: 'An implied horizontal surface nobody drew.' }
  ];

  gradient.canonicalOrder = function () {
    return gradient.ATTRIBUTES.slice().sort(function (a, b) { return a.depth - b.depth; })
      .map(function (a) { return a.id; });
  };

  gradient.scoreRanking = function (userOrder) {
    var canon = gradient.canonicalOrder();
    var rho = U.spearman(userOrder, canon);
    var reported = userOrder.length;
    var deep = userOrder.filter(function (id) {
      var a = gradient.ATTRIBUTES.filter(function (x) { return x.id === id; })[0];
      return a && a.depth >= 6;
    }).length;
    return {
      rho: U.round(rho, 3),
      reported: reported,
      hidden: gradient.ATTRIBUTES.length - reported,
      deepReported: deep,
      // agreement with the published gradient, rescaled to 0..1
      gradientMatch: U.round(U.clamp01((rho + 1) / 2), 3),
      verdict: rho > 0.6 ? 'follows the gradient' : rho < -0.2 ? 'inverted gradient' : 'idiosyncratic order'
    };
  };

  // Visible invisibles: damage the square and people narrate a cause that
  // was never in the picture. Machine vision reports the geometry instead.
  gradient.CAUSAL_CASES = [
    {
      id: 'cut',
      title: 'One corner missing, clean edges',
      options: [
        { id: 'cause', text: 'Someone cut the corner off with scissors', kind: 'cause' },
        { id: 'agent', text: 'A blade passed through it, left to right', kind: 'cause' },
        { id: 'geom',  text: 'A pentagon with one edge at 45 degrees', kind: 'geometry' },
        { id: 'flat',  text: 'A five-sided closed black outline', kind: 'geometry' }
      ],
      machineReport: 'Closed polygon, 5 vertices, one interior angle of 135°, area 0.87 of bounding box.'
    },
    {
      id: 'shatter',
      title: 'One side jagged and splintered',
      options: [
        { id: 'cause', text: 'It was struck and shattered', kind: 'cause' },
        { id: 'agent', text: 'Something brittle broke along that edge', kind: 'cause' },
        { id: 'geom',  text: 'An irregular polyline replacing one edge', kind: 'geometry' },
        { id: 'flat',  text: 'Eleven vertices along the right boundary', kind: 'geometry' }
      ],
      machineReport: 'Closed polygon, 14 vertices, high curvature variance on right boundary segment.'
    },
    {
      id: 'melt',
      title: 'One side sagging and rounded',
      options: [
        { id: 'cause', text: 'Heat softened it and it slumped', kind: 'cause' },
        { id: 'agent', text: 'It is made of something that gives under weight', kind: 'cause' },
        { id: 'geom',  text: 'One edge replaced by a convex curve', kind: 'geometry' },
        { id: 'flat',  text: 'A quadrilateral with one Bézier boundary', kind: 'geometry' }
      ],
      machineReport: 'Closed region, 3 line segments, 1 curved segment, radius of curvature 0.4 of edge length.'
    }
  ];

  gradient.scoreCausal = function (choices) {
    var total = 0, causal = 0;
    gradient.CAUSAL_CASES.forEach(function (c) {
      var picked = choices[c.id];
      if (!picked) return;
      total++;
      var opt = c.options.filter(function (o) { return o.id === picked; })[0];
      if (opt && opt.kind === 'cause') causal++;
    });
    return {
      answered: total,
      causal: causal,
      geometry: total - causal,
      narrationRate: total ? U.round(causal / total, 3) : 0
    };
  };

  /* ============================================================= GAME 5
     IGNITION — Kok. A stored model gets retrieved into short-term memory
     and the noise suddenly resolves. Measured as the noise level you can
     tolerate before and after the model is handed to you.
     ============================================================= */
  var ignition = {};

  ignition.LEVELS = [0.94, 0.86, 0.78, 0.68, 0.56, 0.42, 0.26, 0.10]; // noise density, hard -> easy
  ignition.OBJECTS = ['fish', 'cup', 'key', 'tree', 'house', 'umbrella', 'boat', 'bird'];

  // threshold = noise density tolerated (higher = saw it through more noise)
  ignition.thresholdFromLevel = function (levelIndex) {
    if (levelIndex == null || levelIndex < 0) return 0;
    return ignition.LEVELS[U.clamp(levelIndex, 0, ignition.LEVELS.length - 1)];
  };

  // `controls` are objects seen for the first time in the second half. They
  // separate the effect of the stored model from plain practice at the task.
  ignition.score = function (pre, post, controls) {
    var preT = U.mean(pre.map(function (r) { return r.threshold; }));
    var postT = U.mean(post.map(function (r) { return r.threshold; }));
    var gain = postT - preT;
    var extra = {};
    if (controls && controls.length) {
      var ctlT = U.mean(controls.map(function (r) { return r.threshold; }));
      extra.controlThreshold = U.round(ctlT, 3);
      extra.practiceGain = U.round(ctlT - preT, 3);
      extra.netIgnition = U.round(postT - ctlT, 3);
    }
    return Object.assign(extra, {
      preThreshold: U.round(preT, 3),
      postThreshold: U.round(postT, 3),
      ignitionGain: U.round(gain, 3),
      // the share of the finished percept that arrived from storage
      retrievalShare: U.round(U.clamp01(gain / Math.max(postT, 0.001)), 3),
      verdict: gain > 0.08 ? 'ignited' : gain < -0.08 ? 'degraded' : 'no change'
    });
  };

  /* ----------------------------------------------------------- staircase
     A 2-down-1-up rule converges on the level a player gets right about 71%
     of the time, so every participant is measured at the edge of their own
     ability instead of against a fixed ladder. Higher value = harder.
     ------------------------------------------------------------------- */
  var stair = {};

  stair.create = function (o) {
    o = o || {};
    return {
      value: o.start != null ? o.start : 0.45,
      min: o.min != null ? o.min : 0.05,
      max: o.max != null ? o.max : 0.95,
      step: o.step != null ? o.step : 0.14,
      minStep: o.minStep != null ? o.minStep : 0.035,
      down: o.down || 2, up: o.up || 1,
      run: 0, lastDir: 0, reversals: [], history: [],
      trials: 0, maxTrials: o.maxTrials || 18, maxReversals: o.maxReversals || 6
    };
  };

  stair.update = function (s, correct) {
    s.trials++;
    s.history.push({ value: U.round(s.value, 3), correct: !!correct });
    var dir = 0;
    if (correct) {
      s.run++;
      if (s.run >= s.down) { dir = 1; s.run = 0; }   // harder
    } else {
      s.run = 0; dir = -1;                            // easier
    }
    if (dir) {
      if (s.lastDir && dir !== s.lastDir) {
        s.reversals.push(s.value);
        s.step = Math.max(s.minStep, s.step * 0.7);   // tighten after each reversal
      }
      s.lastDir = dir;
      s.value = U.clamp(s.value + dir * s.step, s.min, s.max);
    }
    return stair.done(s);
  };

  stair.done = function (s) {
    return s.reversals.length >= s.maxReversals || s.trials >= s.maxTrials;
  };

  // Threshold = mean of the reversal points, dropping the first two (still coarse).
  stair.threshold = function (s) {
    var r = s.reversals.length > 3 ? s.reversals.slice(2) : s.reversals;
    if (!r.length) return U.round(s.value, 3);
    return U.round(U.mean(r), 3);
  };

  /* ------------------------------------------------------------- scoring
     One points model for all five experiments so the HUD means the same
     thing everywhere: accuracy pays, streaks multiply, dithering costs.
     ------------------------------------------------------------------- */
  var scoring = {};

  scoring.MAX_MULT = 5;

  scoring.create = function () {
    return { points: 0, streak: 0, best: 0, hits: 0, misses: 0 };
  };

  scoring.mult = function (st) {
    return Math.min(scoring.MAX_MULT, 1 + Math.floor(st.streak / 3));
  };

  scoring.hit = function (st, base, speedBonus) {
    st.streak++; st.hits++;
    if (st.streak > st.best) st.best = st.streak;
    var m = scoring.mult(st);
    var pts = Math.round((base + (speedBonus || 0)) * m);
    st.points += pts;
    return { points: pts, mult: m, streak: st.streak, total: st.points };
  };

  scoring.miss = function (st, penalty) {
    st.streak = 0; st.misses++;
    st.points = Math.max(0, st.points - (penalty || 0));
    return { points: -(penalty || 0), mult: 1, streak: 0, total: st.points };
  };

  // Bonus for answering fast, tapering to zero at `slow` ms.
  scoring.speed = function (rt, fast, slow) {
    if (rt <= fast) return 100;
    if (rt >= slow) return 0;
    return Math.round(100 * (slow - rt) / (slow - fast));
  };

  scoring.MEDALS = [
    { id: 'gold',   label: 'Gold',   at: 0.85 },
    { id: 'silver', label: 'Silver', at: 0.65 },
    { id: 'bronze', label: 'Bronze', at: 0.40 },
    { id: 'none',   label: 'Logged', at: 0 }
  ];

  scoring.medal = function (frac) {
    for (var i = 0; i < scoring.MEDALS.length; i++) {
      if (frac >= scoring.MEDALS[i].at) return scoring.MEDALS[i];
    }
    return scoring.MEDALS[scoring.MEDALS.length - 1];
  };

  /* ------------------------------------------------------------- session */
  var session = {};

  // Every axis: 0 = the percept came from the world, 100 = you built it.
  session.AXES = [
    { id: 'memoryColour', label: 'Colour from memory', game: 'Drain the colour' },
    { id: 'implicit',     label: 'Learning without knowing', game: 'Ghost in the grid' },
    { id: 'priorWeight',  label: 'Trust in prediction', game: 'The pincer' },
    { id: 'narration',    label: 'Causes invented', game: 'Peel the percept' },
    { id: 'retrieval',    label: 'Percept from storage', game: 'Ignition' }
  ];

  // The games are stored under their id ('colour', 'grid'); the bots build the
  // same payloads under the model names. Accept either.
  session.ALIAS = { colour: 'memoryColour', grid: 'srtt' };

  session.summarise = function (raw) {
    var results = {};
    Object.keys(raw || {}).forEach(function (k) {
      results[session.ALIAS[k] || k] = raw[k];
    });
    var axes = {};
    if (results.memoryColour) axes.memoryColour = U.clamp(results.memoryColour.memoryShare * 100 * 1.8, 0, 100);
    if (results.srtt) axes.implicit = U.clamp((results.srtt.implicitIndex / 120) * 100, 0, 100);
    if (results.pincer) {
      var r = results.pincer;
      var reliance = (r.gains ? r.gains.insulaV1 * 0.5 + r.gains.insulaPulvinar * 0.5 : 0) * 100;
      axes.priorWeight = U.clamp(reliance, 0, 100);
    }
    if (results.gradient) axes.narration = U.clamp(results.gradient.narrationRate * 100, 0, 100);
    if (results.ignition) axes.retrieval = U.clamp(results.ignition.retrievalShare * 100, 0, 100);

    var vals = Object.keys(axes).map(function (k) { return axes[k]; });
    var index = vals.length ? U.mean(vals) : 0;
    return {
      axes: axes,
      completed: vals.length,
      constructionIndex: U.round(index, 1),
      band: index >= 66 ? 'painter' : index >= 38 ? 'mixed' : 'camera',
      caption: index >= 66
        ? 'Most of what you reported, you supplied.'
        : index >= 38
          ? 'Roughly half the percept came from storage, half from the light.'
          : 'You leaned on the incoming signal more than most.'
    };
  };

  /* ---------------------------------------------------------------- bots
     Synthetic participants. The harness uses these to check that each game
     actually separates a memory-driven player from an evidence-driven one.
     ------------------------------------------------------------------- */
  var bots = {};

  bots.PERSONAS = [
    { id: 'painter', name: 'The Painter', note: 'Weights priors heavily. Memory does the work.',
      colourBias: 0.42, learnRate: 1.0, awareness: 0.05, gains: { insulaV1: 0.9, insulaPulvinar: 0.9, pulvinarV1: 0.8 },
      causalRate: 1.0, sensitivity: 3, ignitionBoost: 3, orderNoise: 0.15 },
    { id: 'bayesian', name: 'The Bayesian', note: 'Balances cue and evidence trial by trial.',
      colourBias: 0.22, learnRate: 0.65, awareness: 0.35, gains: { insulaV1: 0.5, insulaPulvinar: 0.45, pulvinarV1: 0.35 },
      causalRate: 0.66, sensitivity: 4, ignitionBoost: 2, orderNoise: 0.3 },
    { id: 'camera', name: 'The Camera', note: 'Takes the retina at its word. Rare, and slow.',
      colourBias: 0.03, learnRate: 0.15, awareness: 0.1, gains: { insulaV1: 0.08, insulaPulvinar: 0.05, pulvinarV1: 0.05 },
      causalRate: 0.15, sensitivity: 5, ignitionBoost: 0, orderNoise: 0.6 }
  ];

  bots.playMemoryColour = function (p, seed) {
    var rng = U.rng(seed || 3);
    var settings = {};
    memoryColour.OBJECTS.forEach(function (o) {
      var bias = o.familiar ? p.colourBias : 0;
      settings[o.id] = U.clamp(-bias + rng.gauss(0, 0.04), -1, 1);
    });
    return memoryColour.score(settings);
  };

  bots.playSrtt = function (p, seed) {
    var rng = U.rng(seed || 4);
    var blocks = srtt.buildBlocks({ trialsPerBlock: 24, seed: (seed || 4) + 1 });
    var trials = [];
    var exposure = 0;
    blocks.forEach(function (b) {
      b.targets.forEach(function (t, i) {
        var base = 520 - 18 * b.index;                 // everyone speeds up a bit
        var pred = 0;
        if (b.kind === 'sequence') { exposure++; pred = 150 * p.learnRate * U.clamp01(exposure / 45); }
        var rt = Math.max(180, base - pred + rng.gauss(0, 45));
        trials.push({ block: b.index, kind: b.kind, target: t, response: t, rt: rt, correct: rng() > 0.03 });
      });
    });
    var items = srtt.buildRecognitionItems(8, (seed || 4) + 2);
    var correct = 0;
    items.forEach(function (it) {
      var pKnow = 0.5 + 0.5 * p.awareness;
      if (rng() < pKnow) correct++;
    });
    return srtt.analyse(trials, { correct: correct, total: items.length });
  };

  bots.playPincer = function (p, seed) {
    var res = pincer.evaluateTuning(p.gains, seed || 5);
    res.gains = p.gains;
    return res;
  };

  bots.playGradient = function (p, seed) {
    var rng = U.rng(seed || 6);
    var canon = gradient.canonicalOrder();
    // shallow attributes come out first; noisier players scramble the order
    var order = canon.map(function (id, i) { return { id: id, k: i + rng.gauss(0, p.orderNoise * 6) }; })
      .sort(function (a, b) { return a.k - b.k; }).map(function (x) { return x.id; });
    var reported = Math.max(3, Math.round(4 + rng() * 3));
    order = order.slice(0, reported);
    var choices = {};
    gradient.CAUSAL_CASES.forEach(function (c) {
      choices[c.id] = rng() < p.causalRate ? 'cause' : 'geom';
    });
    var rank = gradient.scoreRanking(order);
    var causal = gradient.scoreCausal(choices);
    return Object.assign({}, rank, causal);
  };

  bots.playIgnition = function (p, seed) {
    var rng = U.rng(seed || 7);
    var objs = ignition.OBJECTS.slice(0, 4);
    var pre = objs.map(function (o) {
      var idx = U.clamp(Math.round(p.sensitivity + rng.gauss(0, 0.6)), 0, ignition.LEVELS.length - 1);
      return { object: o, levelIndex: idx, threshold: ignition.thresholdFromLevel(idx) };
    });
    var post = objs.map(function (o, i) {
      var idx = U.clamp(pre[i].levelIndex - Math.round(p.ignitionBoost + rng.gauss(0, 0.4)), 0, ignition.LEVELS.length - 1);
      return { object: o, levelIndex: idx, threshold: ignition.thresholdFromLevel(idx) };
    });
    return ignition.score(pre, post);
  };

  bots.playAll = function (persona, seed) {
    var s = seed || 100;
    var results = {
      memoryColour: bots.playMemoryColour(persona, s),
      srtt: bots.playSrtt(persona, s + 10),
      pincer: bots.playPincer(persona, s + 20),
      gradient: bots.playGradient(persona, s + 30),
      ignition: bots.playIgnition(persona, s + 40)
    };
    results.summary = session.summarise(results);
    return results;
  };

  /* --------------------------------------------------------------- games */
  var GAMES = [
    { id: 'colour',   n: 'I',   title: 'Drain the colour', sub: 'The banana problem',
      claim: 'A familiar object keeps its remembered colour after the light stops supplying it.',
      source: 'Memory-colour effects; Barkasi vs Colomina-Alminana on whether memory joins the experience or only shapes it.' },
    { id: 'grid',     n: 'II',  title: 'Ghost in the grid', sub: 'Learning you cannot report',
      claim: 'Your hands can learn an order your report knows nothing about.',
      source: 'Explicit memory (hippocampus, medial temporal cortex) vs implicit memory on subcortical pathways — Kok.' },
    { id: 'pincer',   n: 'III', title: 'The pincer', sub: 'Insula, pulvinar, V1',
      claim: 'Confidence in a prediction amplifies it and shuts the gate on the senses at the same time.',
      source: 'Tao et al., Human Brain Mapping — 7T fMRI with dynamic causal modelling.' },
    { id: 'gradient', n: 'IV',  title: 'Peel the percept', sub: 'What you saw but never said',
      claim: 'To show something, the visual system has to hide something else.',
      source: 'Pinna et al., Brain Sciences — the phenomenal gradient and the visible invisibles.' },
    { id: 'ignition', n: 'V',   title: 'Ignition', sub: 'The moment the model catches',
      claim: 'Hand the system a stored model and the same noise resolves into an object.',
      source: 'Kok, Frontiers in Cognition — conscious experience as retrieval of explicit long-term memory into short-term memory.' }
  ];

  return {
    version: '2.0.0',
    util: U, color: COLOR,
    memoryColour: memoryColour,
    srtt: srtt,
    pincer: pincer,
    gradient: gradient,
    ignition: ignition,
    stair: stair,
    scoring: scoring,
    session: session,
    bots: bots,
    GAMES: GAMES
  };
});
