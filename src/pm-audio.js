/* pm-audio.js — every sound in this suite is generated, never loaded.
   The point is not decoration. In each experiment the audio carries a piece
   of information the eye is bad at holding:

     I    two detuned oscillators beat against each other in proportion to
          how much chroma is left. At true neutral the beating stops. You can
          hear the zero point your eyes will insist on overshooting.
     II   each pad is a note. The hidden order is therefore a melody, and
          people very often feel the phrase break before they can report it.
     III  excitation rises, inhibition thuds, and the pulvinar gate is a
          filter sweep you can hear opening and closing.
     IV   attributes sound at a pitch set by their depth in the gradient, so
          the order you report becomes an audible contour.
     V    a bell cluster fires at the instant the figure resolves.

   Runs headless: with no AudioContext every call is a no-op that still
   records to `A.log`, so the console can assert on sound it cannot play. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PMAudio = factory();
}(typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var A = {};
  var ctx = null, master = null, comp = null;
  var muted = false, started = false;

  A.log = [];             // {t, name, detail} — the harness reads this
  A.logging = true;
  A.available = false;

  function rec(name, detail) {
    if (!A.logging) return;
    A.log.push({ t: Date.now(), name: name, detail: detail || {} });
    if (A.log.length > 4000) A.log.splice(0, 2000);
  }

  var Ctor = (typeof window !== 'undefined') &&
    (window.AudioContext || window.webkitAudioContext);

  /* ------------------------------------------------------------- lifecycle */
  A.init = function () {
    if (started || !Ctor) { A.available = !!ctx; return A.available; }
    started = true;
    try {
      ctx = new Ctor();
      comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 22;
      comp.ratio.value = 10; comp.attack.value = 0.004; comp.release.value = 0.2;
      master = ctx.createGain();
      master.gain.value = 0.55;
      master.connect(comp); comp.connect(ctx.destination);
      A.available = true;
      rec('init', { rate: ctx.sampleRate });
    } catch (e) { ctx = null; A.available = false; rec('init-failed', { error: String(e) }); }
    return A.available;
  };

  // Browsers refuse to make noise until the user has interacted.
  A.unlock = function () {
    if (!ctx) A.init();
    if (ctx && ctx.state === 'suspended') ctx.resume();
    rec('unlock', { state: ctx ? ctx.state : 'none' });
  };

  A.setMuted = function (m) { muted = !!m; if (master) master.gain.value = muted ? 0 : 0.55; rec('mute', { muted: muted }); };
  A.isMuted = function () { return muted; };
  A.now = function () { return ctx ? ctx.currentTime : 0; };

  /* ----------------------------------------------------------------- notes */
  A.midi = function (m) { return 440 * Math.pow(2, (m - 69) / 12); };
  // A minor pentatonic: any subset played in any order stays consonant, which
  // matters because the player generates the melody by pressing pads.
  A.PENTATONIC = [57, 60, 62, 64, 67, 69, 72, 74];
  A.padNote = function (i) { return A.midi(A.PENTATONIC[(i + 1) % A.PENTATONIC.length] + 12); };

  /* ----------------------------------------------------------------- voices */
  function env(g, t0, a, d, peak) {
    g.gain.cancelScheduledValues(t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
  }

  A.tone = function (o) {
    o = o || {};
    var freq = o.freq || 440, dur = o.dur || 0.18, type = o.type || 'sine';
    rec('tone', { freq: Math.round(freq), dur: dur, type: type });
    if (!ctx || muted) return;
    var t0 = ctx.currentTime + (o.delay || 0);
    var osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (o.glideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.glideTo), t0 + dur);
    if (o.detune) osc.detune.setValueAtTime(o.detune, t0);
    env(g, t0, o.attack || 0.008, dur, (o.gain == null ? 0.22 : o.gain));
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.08);
  };

  A.noise = function (o) {
    o = o || {};
    var dur = o.dur || 0.2;
    rec('noise', { dur: dur, freq: o.freq || 900, sweepTo: o.sweepTo || null });
    if (!ctx || muted) return;
    var t0 = ctx.currentTime + (o.delay || 0);
    var n = Math.max(1, Math.floor(ctx.sampleRate * dur));
    var buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var src = ctx.createBufferSource(); src.buffer = buf;
    var f = ctx.createBiquadFilter();
    f.type = o.type || 'lowpass';
    f.frequency.setValueAtTime(o.freq || 900, t0);
    if (o.sweepTo) f.frequency.exponentialRampToValueAtTime(Math.max(60, o.sweepTo), t0 + dur);
    f.Q.value = o.q || 1;
    var g = ctx.createGain();
    env(g, t0, 0.005, dur, o.gain == null ? 0.18 : o.gain);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0); src.stop(t0 + dur + 0.02);
  };

  A.chord = function (freqs, dur, o) {
    o = o || {};
    rec('chord', { n: freqs.length, dur: dur });
    freqs.forEach(function (f, i) {
      A.tone({ freq: f, dur: dur, type: o.type || 'triangle', gain: (o.gain || 0.14),
        delay: (o.spread || 0) * i, attack: 0.01 });
    });
  };

  /* ------------------------------------------------------ beating drone (I)
     Two oscillators a few Hz apart produce an audible pulse at the difference
     frequency. Tie that difference to chroma and silence becomes the target. */
  var drone = null;
  A.drone = {
    start: function (baseFreq) {
      rec('drone:start', { base: baseFreq || 220 });
      if (!ctx || drone) return;
      var base = baseFreq || 220;
      var a = ctx.createOscillator(), b = ctx.createOscillator();
      var g = ctx.createGain();
      a.type = b.type = 'sine';
      a.frequency.value = base; b.frequency.value = base;
      g.gain.value = 0.0001;
      a.connect(g); b.connect(g); g.connect(master);
      a.start(); b.start();
      g.gain.exponentialRampToValueAtTime(0.10, ctx.currentTime + 0.25);
      drone = { a: a, b: b, g: g, base: base };
    },
    // chroma 0..1 -> beat rate 0..14 Hz
    set: function (chroma) {
      var beat = Math.max(0, chroma) * 14;
      rec('drone:set', { chroma: Math.round(chroma * 1000) / 1000, beat: Math.round(beat * 10) / 10 });
      if (!drone || !ctx) return;
      drone.b.frequency.setTargetAtTime(drone.base + beat, ctx.currentTime, 0.05);
    },
    stop: function () {
      rec('drone:stop', {});
      if (!drone || !ctx) { drone = null; return; }
      var d = drone; drone = null;
      d.g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
      setTimeout(function () { try { d.a.stop(); d.b.stop(); } catch (e) {} }, 400);
    },
    running: function () { return !!drone; }
  };

  /* ------------------------------------------------------- semantic effects */
  A.tick = function () { A.noise({ dur: 0.03, freq: 2600, gain: 0.07, type: 'highpass' }); };
  A.press = function (i) { A.tone({ freq: A.padNote(i || 0), dur: 0.14, type: 'triangle', gain: 0.2 }); };
  A.ok = function () { A.chord([A.midi(72), A.midi(76), A.midi(79)], 0.22, { spread: 0.012, gain: 0.11 }); };
  A.bad = function () { A.tone({ freq: 150, dur: 0.2, type: 'sawtooth', gain: 0.11, glideTo: 90 }); };
  A.streak = function (n) {
    rec('streak', { n: n });
    var base = 72 + Math.min(12, n);
    A.chord([A.midi(base), A.midi(base + 7), A.midi(base + 12)], 0.3, { spread: 0.03, gain: 0.1 });
  };
  A.excite = function (strength) {
    A.tone({ freq: 300, glideTo: 300 + 500 * (strength == null ? 1 : strength),
      dur: 0.22, type: 'sawtooth', gain: 0.09 });
  };
  A.inhibit = function (strength) {
    A.tone({ freq: 190, glideTo: 60, dur: 0.26, type: 'sine', gain: 0.13 * (strength == null ? 1 : strength) });
  };
  // gate 1 = wide open (bright), 0 = shut (dull)
  A.gate = function (openness) {
    A.noise({ dur: 0.3, freq: 240 + 4200 * openness, sweepTo: 240 + 300 * openness, gain: 0.1, q: 4, type: 'bandpass' });
  };
  A.ignite = function () {
    rec('ignite', {});
    [76, 83, 88, 91].forEach(function (m, i) {
      A.tone({ freq: A.midi(m), dur: 0.5 - i * 0.06, type: 'sine', gain: 0.13, delay: i * 0.035, attack: 0.004 });
    });
  };
  A.reveal = function () { A.noise({ dur: 0.5, freq: 300, sweepTo: 5000, gain: 0.09, type: 'bandpass', q: 2 }); };
  // depth 0 (surface) .. 1 (deep) -> high .. low
  A.depth = function (d) { A.tone({ freq: A.midi(84 - Math.round(d * 22)), dur: 0.2, type: 'triangle', gain: 0.17 }); };
  A.medal = function (kind) {
    rec('medal', { kind: kind });
    var sets = { gold: [72, 76, 79, 84], silver: [69, 72, 76], bronze: [65, 69], none: [60] };
    (sets[kind] || sets.none).forEach(function (m, i) {
      A.tone({ freq: A.midi(m), dur: 0.55, type: 'triangle', gain: 0.12, delay: i * 0.1 });
    });
  };
  A.whoosh = function () { A.noise({ dur: 0.36, freq: 1800, sweepTo: 260, gain: 0.08 }); };

  A.reset = function () { A.log.length = 0; };
  A.count = function (name) {
    return A.log.filter(function (e) { return e.name === name; }).length;
  };

  return A;
}));
