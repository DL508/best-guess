# Contributing

Contributions are welcome, from a one-word fix to a new experiment. This is a teaching tool, so the bar for changes is less "is it clever" and more "does it keep the demonstration honest, legible, and accessible."

## Ground rules

Three invariants hold the project together. A change that breaks one of these will be asked to change:

1. **The engine stays pure.** `src/pm-engine.js` must not touch the DOM, audio, or any browser global. All the measurement logic lives there so the tests can assert on the exact code the games run. If your change needs the DOM, it belongs in a game module, not the engine.
2. **Anything that can be right or wrong gets a test.** New scoring, a new model, a new audio relationship — add an assertion to `src/spec.js`. If it can't be expressed as a test, that's usually a sign the logic is in the wrong layer.
3. **Sound and motion stay optional.** Every outcome that makes a sound must also make a visible change, and nothing may depend on animation. Respect `prefers-reduced-motion`. The smoke test enforces the sound/visual pairing; keep it green.

## Setup

No install needed to run the product. For development:

```bash
git clone https://github.com/DL508/best-guess.git
cd best-guess
node build/build.mjs      # rebuild dist/ from src/
```

Node 18+ is the only requirement. There are no npm dependencies for the product; the tests use `jsdom`, which you can install with `npm install jsdom` if you want to run the jsdom suites locally.

## Before you open a PR

Run the suites and keep them green:

```bash
cd test
node test.mjs           # must stay at 0 failures
node smoke.mjs          # all five games must finish
node render-audit.mjs   # must stay clean
node harness-check.mjs  # optimum must remain interior
```

If you changed the pincer model, re-read [docs/PINCER.md](docs/PINCER.md) and confirm the landscape sweep still finds an interior optimum — that test is the guard against the model's original degeneracy.

If you changed anything visible, say so in the PR and, if you can, attach a real screenshot (the build environment can't make them; your browser can).

## Good first contributions

- **Reword a debrief** to be clearer or better pitched for a grade level.
- **Add an object set or translation** — all player strings are in the game modules and HTML bodies.
- **Tighten a proof** in `spec.js`, or add an assertion for a case that isn't covered.
- **Add real end-to-end tests** with Playwright in CI — the biggest open gap, since nothing currently runs in a real browser (see [docs/TESTING.md](docs/TESTING.md)).
- **Improve accessibility** — ARIA on the game controls, a screen-reader pass, better focus order.

## Style

Plain ES5-compatible browser JavaScript, no build-time transforms, no new dependencies in the product. Match the surrounding code. Keep comments about *why*, not *what*. Commit messages in the imperative ("add", "fix", "clarify").

## Scope

This is a focused teaching demonstration, not a platform. Features that add accounts, tracking, a backend, or a build pipeline are probably out of scope — part of the point is that it's one auditable file with no server. If you're unsure whether something fits, open an issue first and ask.
