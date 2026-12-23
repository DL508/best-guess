![Best Guess](docs/images/banner.png)

# Best Guess

Best Guess is a free, open-source set of five short experiments you play in a browser. Each one is built to catch your own visual system in the act of guessing — and to show, on your own responses, how much of what you "see" is supplied by memory rather than by the light.

**[Play it](https://DL508.github.io/best-guess/dist/best-guess-lab.html)** · **[Open the test console]((https://DL508.github.io/best-guess/dist/test-demo.html)** · **[For educators](docs/FOR-EDUCATORS.md)**

> **Never used GitHub before?** Open **[`START-HERE.txt`](START-HERE.txt)** — a plain-text, click-by-click guide that needs no programming experience. (Developers: see **[SETUP.md](SETUP.md)** for the command-line route, versions, and automation.)

[![License: MIT](https://img.shields.io/badge/License-MIT-f2b632?style=flat-square)](LICENSE)
![No build step](https://img.shields.io/badge/build-none%20required-35c8de?style=flat-square)
![Dependencies](https://img.shields.io/badge/runtime%20dependencies-0-58d68d?style=flat-square)
![Tests](https://img.shields.io/badge/checks-63%20spec%20%2B%204%20suites-9b7bf0?style=flat-square)

> These images are **mockups**, not live screenshots. The build environment has no browser, so they are faithful reconstructions drawn from the app's real design tokens, layout, and copy. See [Demo images](#demo-images) for how real screenshots get generated.

---

Open one HTML file and start playing. No account, no install, no build, no network — everything runs locally in the browser and nothing leaves your machine. Turn the sound on; in these experiments it carries information, not atmosphere.

Best Guess takes a piece of neuroscience — the idea that perception and memory share the same machinery — and turns each claim into something you do rather than read. You drain the colour out of a banana and watch yourself stop too early. You learn a pattern with your hands that you can't report with your mouth. You tune a real brain circuit until it hallucinates.

![The landing screen with the live insula–pulvinar–V1 circuit](docs/images/hero.png)

## Why this exists

Perception feels like a window. You open your eyes and the world is just *there*, delivered. The research says otherwise: what reaches awareness is a prediction your brain has already built from memory and is checking against the incoming light. The difference matters, but it's almost impossible to feel from the inside — which is exactly what makes it worth turning into a game.

Reading that "memory shapes perception" changes nothing. Pushing a banana past true grey with your own hand, hearing the tone that marks real neutral, and discovering you called it grey while it was still yellow — that lands. Best Guess was built so the demonstration happens *to the player*, measured on their own responses, instead of being asserted at them.

It is meant especially for **classrooms**. See [Why this belongs in a learning environment](#why-this-belongs-in-a-learning-environment).

## The five experiments

Each experiment isolates one strand of the underlying research. They're meant to be played in order — each sets up the next, and together they retrace the argument that perception and memory are the same system seen from two sides.

| # | Experiment | What you do | What it measures |
|---|------------|-------------|------------------|
| **I** | **Drain the colour** | Push a familiar object along its hue axis until it looks neutral grey | How far *past* true grey you go on familiar objects vs. an unnamed control — the memory-colour effect |
| **II** | **Ghost in the grid** | Hit pads as fast as you can; a hidden order is buried in them | The gap between what your hands learn (implicit) and what you can report (explicit) |
| **III** | **The pincer** | Run a cued task, then tune three brain connections yourself | How prediction and evidence trade off — and how to make a circuit hallucinate |
| **IV** | **Peel the percept** | Name what you see in a plain square, in the order it occurs to you | The hidden depth-ordering of a percept, and the causes you invent for static shapes |
| **V** | **Ignition** | See shapes through noise, before and after being shown the answer | Whether a stored model lets the same input resolve — Kok's "ignition" |

<table>
<tr>
<td width="50%"><img src="docs/images/game-1-colour.png" alt="Experiment I — Drain the colour"></td>
<td width="50%"><img src="docs/images/game-3-pincer.png" alt="Experiment III — The pincer"></td>
</tr>
<tr>
<td><img src="docs/images/game-4-gradient.png" alt="Experiment IV — Peel the percept"></td>
<td><img src="docs/images/game-2-grid.png" alt="Experiment II — Ghost in the grid"></td>
</tr>
</table>

At the end, your five results roll up into a single **construction index** from 0 to 100: low means you tracked the incoming light like a camera, high means memory did a lot of the painting. Most people land in the middle, which is the honest answer the research gives too.

## Sound is an instrument here

Every sound is generated in the browser with the Web Audio API — nothing is loaded, and none of it is decoration. In each experiment the audio carries a piece of information the eye is bad at holding onto:

- **I** — two tones beat against each other in proportion to the colour left on screen. At true neutral the beating *stops*, so your ears can find the zero your eyes overshoot.
- **II** — each pad is a note, so the hidden order is a melody your hand plays. People often feel the phrase break before they can name it.
- **III** — excitation rises, inhibition drops away, and the pulvinar gate is a filter sweep you can hear opening and closing.
- **IV** — each attribute sounds at a pitch set by its depth in the percept, so your reporting order becomes an audible contour.
- **V** — a bell cluster fires at the instant a shape resolves out of noise.

Muting loses no information — every audible cue has a visual twin (a particle burst, a score pop, a colour change). That pairing is deliberate, and it's one of the things the [test console](dist/test-demo.html) checks.

## Quick start

There is no build step and nothing to install. The whole suite is two self-contained HTML files.

```bash
# Clone
git clone https://github.com/DL508/best-guess.git
cd best-guess

# Just open the file — in a browser, or:
open dist/best-guess-lab.html        # macOS
xdg-open dist/best-guess-lab.html    # Linux
start dist/best-guess-lab.html       # Windows
```

> **New to GitHub?** If you downloaded this as a folder and want to publish it as your own repository, follow **[SETUP.md](SETUP.md)** — a complete, click-by-click guide that assumes no prior experience.

Or serve the folder if you prefer a local URL:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000/dist/best-guess-lab.html
```

To host it, drop `dist/best-guess-lab.html` on any static host (GitHub Pages, Netlify, a school intranet, a USB stick). It needs no server and makes no outbound requests except to Google Fonts; remove that one `<link>` and it is fully offline.

## Building from source

Only needed if you change the source in `src/`. The build inlines every module into the two standalone files.

```bash
node build/build.mjs        # writes dist/best-guess-lab.html and dist/test-demo.html
```

Node 18+ is the only requirement, and only for the build and tests — the product itself is plain browser JavaScript with zero runtime dependencies.

## Testing

The project ships its own verification, because a demo that quietly computes the wrong thing is worse than no demo. Four suites run against the *same* engine the games use:

```bash
cd test
node test.mjs           # 63 assertions: the science, the scoring, the audio semantics
node smoke.mjs          # a bot plays all five games to completion in jsdom
node render-audit.mjs   # scans ~500k canvas ops for NaN geometry and dead canvases
node harness-check.mjs  # boots the test console and runs every analysis section
```

There is also a visual, in-browser version of all of this: open **[`dist/test-demo.html`](dist/test-demo.html)**. It runs the specification, lets you play every sound, drives 120 synthetic participants to confirm the scoring separates a memory-driven player from an evidence-driven one, sweeps the full parameter space of experiment III to prove its optimum is a genuine interior solution, and mounts the real games with an optional bot at the controls.

Full methodology is in **[docs/TESTING.md](docs/TESTING.md)**.

## How it's built

```
best-guess/
├── dist/                      # the two shipped, self-contained HTML files
│   ├── best-guess-lab.html    #   the suite
│   └── test-demo.html         #   the verification + demo console
├── src/
│   ├── pm-engine.js           # pure logic: the five models, scoring, staircase, bots — no DOM
│   ├── pm-audio.js            # Web Audio synthesis; headless-testable event log
│   ├── pm-fx.js               # particles, score pops, screen shake (reduced-motion aware)
│   ├── app-core.js            # HUD, the shared feedback bus, the live circuit, router
│   ├── games-a.js             # experiments I and II
│   ├── games-b.js             # experiments III, IV, V
│   ├── spec.js                # the specification, runnable in Node and the browser
│   ├── harness.js             # the test-console UI
│   ├── styles.css             # the full "test card" design system
│   └── *.html                 # page bodies for the two targets
├── build/
│   ├── build.mjs              # inlines everything into dist/
│   └── mockups.py             # generates the README images (SVG → PNG)
├── test/                      # the four verification suites above
└── docs/                      # architecture, the science, the pincer derivation, testing, educators
```

The core design decision: **all five experiments run off one pure-logic engine with no DOM dependencies**, so the exact code the games play against is the code the tests assert on. Full detail in **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**.

## The science

Best Guess is built from [*Perception and memory share brain circuits*](https://dailyneuron.com/perception-and-memory-share-brain-circuits/) (Daily Neuron) and the research it covers. Every experiment maps to a specific claim, and every claim is sourced:

- **Explicit vs. implicit memory** — hippocampus and medial temporal cortex vs. subcortical pathways
- **Kok** — conscious experience as the retrieval of explicit long-term memory into short-term memory
- **Tao et al.** (7T fMRI, dynamic causal modelling) — the insula–pulvinar–V1 "pincer"
- **Pinna et al.** — the phenomenal gradient and the "visible invisibles"
- **Barkasi & Colomina-Alminana** — whether memory colour joins the experience or only bends a judgement

The full mapping from paper to mechanic, with the modelling choices spelled out, is in **[docs/SCIENCE.md](docs/SCIENCE.md)**. The derivation of experiment III's circuit — including why the naive version was degenerate and how it was fixed — is in **[docs/PINCER.md](docs/PINCER.md)**.

> **A note on scope.** This is a teaching demonstration, not a diagnostic instrument and not a replication of any study. The models are deliberately simplified to be playable and legible. Where a simplification departs from the literature, the docs say so.

## Why this belongs in a learning environment

Best Guess was made to be used in classrooms, and a few of its design choices only make sense in that light.

Science lands when a student's own prediction turns out to be wrong in front of them. A lecture slide that says "memory influences perception" is forgettable; draining the colour from a banana and catching yourself calling it grey while it's still visibly yellow is not. Every experiment here produces a measurement *on the student*, which converts a claim to be believed into a result to be explained.

It also doubles as a lesson in how the claims are known. The experiments are small, honest versions of real paradigms — a staircase, a serial reaction-time task, a cueing task, a forced-choice recognition test — with the controls left in and visible. A control condition that students can see and reason about ("why is there an unnamed shape in the colour task?") teaches experimental method more durably than a definition of it.

Practically, it fits a classroom: it runs from a single file with no install, no account, and no data leaving the room, so it works on locked-down school machines, shared tablets, a projector, or offline on a USB stick. It respects `prefers-reduced-motion`, keeps every outcome legible without sound, and keeps keyboard focus visible. And because it's MIT-licensed and dependency-free, a teacher can read every line, change the wording of a debrief, swap in a different object set, or lift one experiment into their own materials.

The companion **[docs/FOR-EDUCATORS.md](docs/FOR-EDUCATORS.md)** suggests where each experiment fits (intro psychology, neuroscience, research methods, philosophy of mind), what to ask before and after, and how to run it as a live demo or a lab.

## Demo images

The images in this README are mockups, generated by `build/mockups.py` with cairosvg — reconstructions from the real design tokens, because the environment that produced them has no browser to screenshot. They are accurate to colour, type, layout, and copy; what they can't show is live animation or the generated sound.

For **real** screenshots, the repo includes a GitHub Actions workflow ([`.github/workflows/screenshots.yml`](.github/workflows/screenshots.yml)) that installs a headless browser on GitHub's runners, opens both HTML files, and captures the five games plus the console. It runs on demand and commits the captures into `docs/images/`, replacing the mockups. GitHub's runners have the browser this build container lacked.

## Contributing

Contributions are welcome — a reworded debrief, a new object set, a cleaner proof, a translation. See **[CONTRIBUTING.md](CONTRIBUTING.md)**. In short: the engine stays pure and DOM-free, anything that can be right or wrong gets a test, and sound and motion stay optional.

## License

[MIT](LICENSE) — use it, change it, teach with it, ship it. Attribution appreciated, not required.

The underlying research belongs to its authors and is cited throughout; this project is an independent teaching demonstration, not affiliated with or endorsed by any of them.
