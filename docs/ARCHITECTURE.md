# Architecture

Best Guess is deliberately small and old-fashioned: plain browser JavaScript, no framework, no bundler, no runtime dependencies. This document explains how it's organised and why, so you can change it with confidence.

## The one decision everything follows from

**All five experiments run on a single pure-logic engine (`pm-engine.js`) that never touches the DOM.** The games are a thin presentation layer on top of it. The tests assert against the same engine.

This matters because the product is a *measurement* instrument dressed as a game. If the scoring quietly computed the wrong thing, the demonstration would be worse than useless — it would teach something false, convincingly. Keeping all the logic in a DOM-free module means the exact code that decides your result is the exact code the 63-assertion specification checks, in Node, with no browser in the loop. There is no second implementation to drift.

Everything else — the look, the sound, the particles — is layered so that it can fail or be switched off without affecting what's measured.

## Module map

```
pm-engine.js   pure logic. The five models, the adaptive staircase, the scoring
               system, the session roll-up, and the synthetic "bot" personas.
               No DOM, no audio, no globals beyond the exported PM object.

pm-audio.js    Web Audio synthesis. Generates every sound at runtime. Runs
               headless: with no AudioContext, every call is a no-op that still
               appends to an event log, so sound can be tested without a speaker.

pm-fx.js       Visual feedback: particles, score pops, screen shake, flashes.
               Honours prefers-reduced-motion. Also keeps an event log for tests.

app-core.js    The shell. HUD, the shared feedback bus (award / penalise /
               reveal), the live insula–pulvinar–V1 circuit component, and the
               router that mounts experiments into the stage.

games-a.js     Experiments I (colour) and II (grid).
games-b.js     Experiments III (pincer), IV (gradient), V (ignition).

spec.js        The specification. A UMD module that runs identically in Node
               (via test/test.mjs) and in the browser (inside the console).

harness.js     The test-console UI: renders the spec, the audio bench, the
               persona sweep, the parameter landscape, and the live bench.

styles.css     The complete "test card" design system.
harness.css    Console-only additions (spec tables, the heatmap, logs).
```

## The dependency direction

```
            ┌─────────────┐
            │  pm-engine  │   pure logic, depends on nothing
            └──────┬──────┘
                   │ (reads)
     ┌─────────────┼─────────────┐
     │             │             │
┌────┴────┐  ┌─────┴─────┐  ┌────┴────┐
│ pm-audio│  │  app-core │  │  spec   │
│  pm-fx  │  │  (uses    │  │ (asserts│
│         │  │  all 3)   │  │ engine +│
└────┬────┘  └─────┬─────┘  │  audio) │
     │             │        └─────────┘
     └──────┬──────┘
            │
      ┌─────┴─────┐
      │ games-a/b │   presentation; call the engine, the bus, audio, fx
      └───────────┘
```

Nothing below the engine ever reaches up into it. The games know about the engine; the engine knows nothing about the games. This is what makes the engine testable in isolation and keeps the models honest.

## The shared feedback bus

The biggest structural change from the first prototype was collapsing five hand-rolled feedback paths into one. Every outcome in every game now goes through three methods on `app-core`:

- **`App.award(target, base, rt, fast, slow)`** — a correct/good outcome. Adds points (with the streak multiplier and an optional speed bonus), fires the "correct" sound, and bursts particles at `target`. Returns the scoring delta.
- **`App.penalise(target, amount, label)`** — a wrong/poor outcome. Resets the streak, deducts points, fires the "wrong" sound, shows a miss.
- **`App.reveal(target)`** — the special "it resolved / ignited" moment. Fires the ignition chime, particle burst, and a screen flash.

Because scoring, sound, and visuals all live behind these three calls, they stay consistent across all five games and — crucially — they can be tested as a unit. The smoke test asserts that every outcome fires both an audio event and a visual event, which is how the "muting loses no information" guarantee is actually enforced rather than merely intended.

## The engine's public surface

`pm-engine.js` is a UMD module exporting a single `PM` object:

| Namespace | What it holds |
|-----------|---------------|
| `PM.util` | seeded RNG (`rng`), stats (`mean`, `sd`, `trimmedMean`, `spearman`), `clamp`, `round` |
| `PM.color` | CIELAB → sRGB conversion (D65) for the colour experiment |
| `PM.memoryColour` | object set, hue-axis ramp, scoring for experiment I |
| `PM.srtt` | block plan, trial analysis, recognition items for experiment II |
| `PM.pincer` | the log-odds trial model, the three worlds, tuning evaluation and grid search for III |
| `PM.gradient` | attribute depths, ranking and causal scoring for IV |
| `PM.ignition` | noise levels, threshold scoring with practice-subtraction for V |
| `PM.stair` | the reusable 2-down-1-up adaptive staircase |
| `PM.scoring` | points, streak multiplier, speed bonus, medals |
| `PM.session` | rolls five results into the construction index and its bands |
| `PM.bots` | three personas (painter / bayesian / camera) that play all five, for testing |
| `PM.GAMES` | the manifest: id, numeral, title, subtitle, claim, source |

The determinism of `PM.util.rng` (a seeded mulberry32) is load-bearing: it's what lets the tests reproduce a bot's exact session and lets the parameter sweep be stable across runs.

## The live circuit

`App.Circuit()` in `app-core.js` is the signature UI element: an animated SVG of the insula–pulvinar–V1 wiring where packet-flow rate and edge thickness both track the current connection strengths. It appears three times — drifting through regimes on the landing page (so the colour semantics teach themselves), and live under your hands in both phases of experiment III. Inhibitory terminals are drawn as bars, excitatory as arrowheads, matching the convention in the neuroscience figures.

It reads SVG path geometry (`getTotalLength`, `getPointAtLength`) to place the moving packets, which is the one place the UI depends on real browser layout — and the one thing the headless tests stub.

## Build

`build/build.mjs` concatenates the modules in dependency order, inlines the CSS, adds the Google Fonts link, and writes two self-contained HTML files to `dist/`. The arcade gets `[engine, audio, fx, core, games-a, games-b, boot]`; the console gets the same plus `spec` and `harness`. There is no minification, no transpilation, no tree-shaking — the source is already browser-ready, and keeping the build trivial means the shipped file is auditable: you can read `dist/best-guess-lab.html` top to bottom and it is exactly the source.

## Why no framework

Three reasons, all in service of the project's purpose:

1. **Auditability.** A teacher or student can open the one HTML file and read every line that runs. No build artifacts, no `node_modules`, no sourcemaps to a minified blob.
2. **Longevity.** Plain browser JS with zero dependencies doesn't rot. There's no framework version to chase, no supply chain to patch. The file that works today works in ten years.
3. **Portability.** It runs from a file:// URL, a USB stick, a locked-down school machine, or any static host, with no server and (bar one optional fonts link) no network.

The cost is that the UI code is more manual than a React version would be. That trade — more verbose presentation code in exchange for a dependency-free, auditable, permanent artifact — is the right one for a teaching tool.
