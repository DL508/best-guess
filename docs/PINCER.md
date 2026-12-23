# Deriving the pincer

Experiment III is the one with a real model behind it rather than a scoring rule, and it's the one that took the most iteration to get right. This document is the full account: what the circuit is supposed to capture, why the obvious first attempt was broken, and how the working version is built. If you want to modify the experiment, read this first.

All the numbers below come from the shipped engine (`src/pm-engine.js`, `PM.pincer`) and can be reproduced with `test/test.mjs` or the landscape sweep in the console.

## What the circuit has to capture

From Tao et al., three directed connections, measured with dynamic causal modelling on 7T fMRI:

- **insula → V1** — *excitatory*. The insula evaluates the relevance/reliability of information and, on a confident prediction, drives V1 directly.
- **insula ⊣ pulvinar** — *inhibitory*. The same insular signal suppresses the pulvinar.
- **pulvinar ⊣ V1** — *inhibitory*. The pulvinar normally gates how much sensory detail V1 forwards to higher areas.

The "pincer" is the coordination: by inhibiting the pulvinar, a confident prediction *lifts* the pulvinar's brake on V1 (disinhibition) at the same time as it *starves* the feedforward pipeline of sensory detail (the gate is the pulvinar). Prediction gets louder and evidence gets quieter, together, in one move.

A good interactive model of this must have a property that's easy to state and was surprisingly hard to achieve: **the healthy setting is in the interior.** Both extremes must be bad. If "turn every connection up" won, the experiment would be a slider you shove to the end, and it would teach the opposite of the lesson — that more top-down control is simply better.

## Why the naive model failed

The first implementation weighted prior and evidence linearly by precision and let V1 combine them. It failed three ways, all the same underlying bug:

1. **No interior optimum.** The best score sat in a corner of the parameter space. More prior gain monotonically helped or hurt; there was no trade-off with a peak in the middle.
2. **The hallucination regime was unreachable.** You couldn't actually drive the circuit to report things that weren't there, because the evidence term always got a proportional vote.
3. **A middling circuit never beat the extremes.** Which is the whole point.

The root cause: *the cue and the senses were never in genuine competition, and weighting the prior had no cost.* A model where more prior is free will always want more prior. For the trade-off to exist, buying prior gain has to cost you something — specifically, it has to cost you the evidence, and over-buying has to actively produce errors.

## The working model

Everything is in **log-odds** (the natural currency of evidence accumulation), and the three gains are wired so that each has a real and partly opposing effect. For one trial, with gains `insulaV1`, `insulaPulvinar`, `pulvinarV1`, a cue confidence `conf`, and a noisy sensory `sample`:

```
priorLogOdds    = 2.6 · insulaV1 · conf · (cued ? +1 : −1)
```
The insula→V1 edge is the **sole** carrier of top-down drive. More gain, or more cue confidence, means a stronger prior pushing toward the cued answer.

```
gate            = clamp01(1 − insulaPulvinar · conf)
```
`gate` is how open the pulvinar is. A confident prediction, through insula⊣pulvinar, **shuts** it (drives it toward 0).

```
evidenceLogOdds = (2 · sample / sigma²) · gate
```
The sensory evidence is admitted *in proportion to the gate*. Shut the gate and the senses stop contributing — this is the "starve the pipeline" half of the pincer, and it's what makes prior gain costly: you can't turn up the prior (via `conf`-coupled gating) without turning down the evidence.

```
v1Excitability  = 1 + pulvinarV1 · (1 − gate)
```
As the gate shuts, the pulvinar's brake on V1 lifts (disinhibition) — V1 becomes *more* excitable. This is the second half of the pincer.

```
v1Noise         = gauss(0, 0.35 · v1Excitability²)
```
And here is the price of disinhibition: a more excitable V1 is also **louder about its own noise**. A cortex with the brakes off doesn't just amplify the signal, it amplifies its internal fluctuations. This is the term that makes the hallucinating regime actually hallucinate.

```
total           = (priorLogOdds + evidenceLogOdds) · v1Excitability + v1Noise
```
The decision is the sign of `total`.

```
rt              = 250 + 300·gate + 420/(1 + |total|)
```
Reaction time: an open gate is slow (you're integrating sensory detail); shutting it is fast (you're going with the prior); and a confident posterior (large `|total|`) is fast regardless.

A **false percept** is recorded when the circuit reports something the senses plainly contradicted: a clear sample (`|sample| > 1.0`) pointing at the truth, but the choice goes the other way because the prior overrode it.

## The three worlds

One gain setting has to survive three environments, weighted into the final score. The weights make the honest-cue world dominant but force the setting to also cope with the adversarial one.

| World | Cue validity | Cue precision | Weight | What it is |
|-------|:---:|:---:|:---:|------------|
| **Honest cues** (`reliable`) | 0.90 | 1.00 | 0.6 | The cue looks precise and is precise. |
| **Hedged cues** (`vague`) | 0.55 | 0.35 | 0.2 | The cue admits it's guessing. |
| **Confident liars** (`misleading`) | 0.50 | 1.00 | 0.2 | The cue advertises precision it hasn't earned. |

The third world is the clinical case. A cue that *signals* high precision while being no better than chance is exactly the situation a prediction-weighting account points to when it talks about hallucination and delusion: the machinery trusts a prior it shouldn't, because the prior arrives flagged as reliable.

## Scoring and regimes

```
score  = 100·accuracy − 40·falsePerceptRate − (meanRT − 260)/32
```

Accuracy pays. False percepts are punished hard (they're the pathological failure). Slowness costs a little. The regime label is diagnostic, not scored:

- **prior-locked** if false-percept rate ≥ 0.25 — the prediction is running the show.
- **evidence-locked** if the cue is providing almost no benefit (≤ 0.08) — nothing is being predicted.
- **balanced** otherwise.

## What the three corners actually do

From the shipped engine, 2000 trials each (reproduce with `node test/test.mjs` or the console sweep):

| Gains (insula→V1 / insula⊣pulv / pulv⊣V1) | Accuracy | False percepts | Mean RT | Score | Regime |
|---|:---:|:---:|:---:|:---:|---|
| `0 / 0 / 0` | 0.774 | 0.000 | 746 ms | 62.2 | **evidence-locked** |
| `0.45 / 0.45 / 0.35` | 0.830 | 0.198 | 608 ms | 64.2 | **balanced** |
| `1 / 1 / 1` | 0.797 | 0.419 | 384 ms | 59.1 | **prior-locked** |

Read it top to bottom and the story is intact:

- **All zero** — no prediction at all. The circuit is accurate when there's signal and never makes a false percept, but it's slow (746 ms, laboriously integrating every sample) and it's helpless when the evidence is weak. This is a system that only ever transcribes.
- **Middle** — both prior and evidence get a vote. Highest accuracy (0.830), moderate false percepts, respectable speed. This is the healthy circuit.
- **All one** — the prediction dominates. Fast (384 ms — it barely looks at the evidence) and confident, but **42% false percepts**: it's reporting what it expected to see. This is the hallucinating circuit, and critically it scores *worse* than the middle despite being faster, because the false percepts are punished.

The interior setting wins. That's the result the experiment is built to let a player discover by hand.

## The optimum is genuinely interior

A grid search over the parameter space (`PM.pincer.bestTuning`) lands the optimum at roughly:

```
insula→V1 ≈ 0.2,  insula⊣pulvinar ≈ 0.4,  pulvinar⊣V1 ≈ 0.0,   score ≈ 69.6
```

— off every edge on the two axes that matter. The console's **landscape** panel renders the full 11×11 sweep as a heatmap (prior-locked in rose, evidence-locked in cyan, balanced in green) with the best cell boxed, and the console check asserts that the best cell is not on any boundary. That assertion is the automated guard against the original bug ever creeping back: if a change to the model pushed the optimum back into a corner, the test goes red.

## If you want to change it

- The three worlds live in `PM.pincer.WORLDS`. Adding a fourth, or reweighting, is safe as long as the interior-optimum test still passes.
- The per-trial model is `PM.pincer.simulateTrial`. The delicate part is the coupling between `gate`, `v1Excitability`, and `v1Noise` — that triangle is what creates the trade-off. If you simplify any one of them, re-run the landscape sweep and confirm the optimum hasn't fled to an edge.
- The scoring weights (the `40` on false percepts especially) set how sharply the regimes separate. Lowering it blurs the hallucination penalty and the lesson with it.
