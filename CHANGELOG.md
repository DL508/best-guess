# Changelog

## 2.0.0

The re-architecture and calibration release.

### Added
- **Unified feedback bus** — every outcome in all five experiments routes through one place (`App.award` / `App.penalise` / `App.reveal`), so scoring, sound, and visuals stay consistent and are tested as a unit.
- **Generated audio** (`pm-audio.js`) — Web Audio synthesis where sound carries information: a chroma-beat drone, per-pad musical notes, audible circuit gating, depth-mapped tones, an ignition chime. Headless-testable via an event log.
- **Visual feedback layer** (`pm-fx.js`) — particles, score pops, screen shake, flashes; respects `prefers-reduced-motion`. Paired to the same events as the audio so muting loses no information.
- **Adaptive staircase** — experiment V now measures each player at their own threshold (2-down-1-up) rather than a fixed ladder.
- **Shared scoring model** — points, streak multipliers, speed bonus, medals, applied uniformly.
- **Audio specification** — the sound design's semantics are now asserted (beat reaches zero at neutral, shut gate is duller, deeper attributes sound lower, etc.).
- **Test console** (`dist/test-demo.html`) — spec runner, playable audio bench, 120-participant sweep, pincer landscape heatmap, live bot bench.
- Full documentation set: architecture, the research mapping, the pincer derivation, testing methodology, and an educators' guide.

### Changed
- **Complete visual redesign** to a broadcast "test card" system — colour bars with fixed semantic meaning, neutral stimulus apertures, the live insula–pulvinar–V1 circuit as the signature element.
- Experiment II's block plan now shows rebound *and* recovery.
- Experiment III's pincer model rebuilt in log-odds with three weighted worlds and a genuine interior optimum (see docs/PINCER.md).

### Fixed
- Experiment I painted with an undefined colour (array indexed as an object).
- The pincer demo recursed infinitely and re-scored the game.
- Experiment IV threw on completion from a field-name mismatch.
- Two spec assertions that tested stale behaviour rather than intent.

## 1.0.0

Initial build: five experiments on a pure-logic engine, a 43-assertion specification, and a verification console.
