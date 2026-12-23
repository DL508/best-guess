# Testing

A demo that quietly computes the wrong thing is worse than no demo — it teaches something false, convincingly. So Best Guess ships its own verification, and more of it than a toy of this size would normally carry. This document explains what each suite checks and why.

There are four command-line suites plus a visual in-browser console. All of them run against the **same engine the games use** — there is no separate test implementation to drift out of sync.

## Running everything

```bash
cd test
node test.mjs           # the specification      — 63 assertions
node smoke.mjs          # bot playthrough          — all five games to completion
node render-audit.mjs   # geometry + colour audit  — ~500k canvas ops
node harness-check.mjs  # the console              — boots and runs every section
```

And the visual version: open `dist/test-demo.html` in a browser.

## 1. The specification — `test.mjs` → `spec.js`

63 assertions over the pure logic, grouped by concern. `spec.js` is a UMD module so the identical assertions run in Node here and inside the browser console. The groups:

- **util** — the seeded RNG is deterministic (same seed, same stream), and the stats helpers (`trimmedMean`, `spearman`, etc.) behave on edge cases like short arrays.
- **colour** — CIELAB→sRGB conversion round-trips sanely; the hue-axis ramp passes through true neutral; the familiar-vs-control contrast scores in the expected direction.
- **game II–V** — each model produces the dissociation or effect it's supposed to: the SRTT shows an implicit/explicit split, the gradient scores ranking against Pinna's order, ignition separates primed gain from control (practice) gain.
- **calibration** — the adaptive staircase converges on a hard-but-doable level, a *better* simulated observer is measured at a *harder* level (proving it tracks the player), the step size tightens as it homes in, and the SRTT block plan places the random probe after the sequence.
- **scoring** — streaks multiply and reset correctly, the multiplier is capped, points never go negative, the speed bonus tapers without inverting, medals are ordered and exhaustive.
- **audio** — this is unusual and worth calling out below.
- **session** — the roll-up handles partial sessions, empty sessions (no divide-by-zero), and keys results identically whether they arrive under a game id or a model name.
- **validity** — the three bot personas produce separated construction indices, and the separation holds across many random seeds.

### Testing sound without a speaker

`pm-audio.js` runs headless: with no `AudioContext`, every call is a no-op that still appends a structured record to `A.log`. That makes the *semantics* of the sound design assertable — and the sounds here carry information, so their semantics matter:

- the four response pads sound four **distinct** pitches, all within the pentatonic set (so any order the player produces is consonant);
- the chroma drone's beat rate is **monotonic in chroma and reaches exactly zero at neutral** (the whole point of experiment I's audio aid);
- a shut gate sounds **duller** than an open one (experiment III);
- deeper gradient attributes sound **lower** (experiment IV);
- muting silences without throwing, and the event log is bounded so a long session can't leak memory.

These run in `test.mjs` and again, interactively, in the console's audio bench where you can also click each cue and hear it.

## 2. The smoke test — `smoke.mjs`

Pure-logic tests can't catch a game that throws when it mounts, or a bot that stalls, or an outcome that fires sound but no visual. The smoke test loads the built `dist/best-guess-lab.html` in **jsdom** (with canvas, SVG geometry, and audio stubbed), turns on demo mode, and lets the bot play all five experiments to completion. It checks:

- the page boots, all five experiments register, the rail and hero circuit render;
- each game **finishes** within a time budget and produces a **finite** result with a debrief;
- across the whole run, sound fired, the drone drove experiment I, the pads sounded distinct notes, the gate swept, the ignition chime fired, all five medals sounded;
- **every outcome fired both an audio event and a visual event** — this is how the "muting loses no information" promise is enforced rather than merely intended;
- the construction index computes from all five and lands in range.

This suite is what caught the three real bugs during development: an undefined-colour fill (the colour conversion returns an array, was indexed as an object), the pincer demo recursing infinitely, and a field-name mismatch that threw on experiment IV's completion.

## 3. The render audit — `render-audit.mjs`

Without a browser there's no way to *see* the output, so this suite does the next best thing: it records every canvas and SVG operation across full bot playthroughs (~500,000 of them) and checks for the specific failure modes that produce blank or broken visuals.

- **No NaN or Infinity** in any canvas coordinate or SVG attribute — the usual cause of an invisible shape.
- **Every canvas gets drawn to** — a canvas that's created but never painted is a blank rectangle.
- **Every CSS variable used is declared** (minus the two set inline per-element).
- **Canvas colours resolve to literals** — no `rgb(undefined,...)`, no leaked `var(...)`.
- **The colour ramp passes through true neutral** — proving experiment I can actually reach the achromatic point its whole premise depends on.
- **Generated stimulus buffers carry real luminance structure** — the gratings and Mooney figures aren't flat grey; their pixel variance is measured and must exceed a threshold.

This establishes the drawing code is geometrically sound and the stimuli aren't invisible. It does **not** establish that anything looks good — see the limitation below.

## 4. The console check — `harness-check.mjs`

Boots `dist/test-demo.html` in jsdom and drives its UI: confirms the spec renders with zero failures, the audio bench runs, the persona sweep populates with all three personas, and the parameter landscape renders 121 cells with its optimum marked **in the interior** (the automated guard against the pincer's original corner-optimum bug).

## The visual console — `dist/test-demo.html`

Everything above, but in a browser and interactive. It runs the full specification with timings, gives you a pad of every sound to play plus a live chroma-drone slider, drives 40 synthetic sessions per persona to show the scores genuinely separate a memory-driven player from an evidence-driven one, sweeps experiment III's full parameter space into a heatmap, and mounts the real games with an optional bot. It's both the verification artifact and the demo.

## The honest limitation

**None of this has ever run in a real browser, and no sound has ever actually played.** The build environment has no browser — both Playwright's and Puppeteer's Chromium downloads are blocked by its network policy — so every check above runs in Node or jsdom, which stub canvas, audio, and layout.

What's verified: all the logic, the scoring, the audio *semantics* (via the event log), the geometry of every draw call, and that the stimulus buffers contain real contrast. What's **not** verified: that the particles look good, that the layout holds at 375 px, that the type is set well, or that a single beat of the drone sounds right to a human ear. Those need eyes and ears on the shipped file.

The GitHub Actions workflow in `.github/workflows/` closes part of this gap: GitHub's runners *do* have a browser, so the screenshot job renders the real pages. A natural extension is to run the four suites there too, and add Playwright assertions that exercise the live product — that's the obvious next contribution.
