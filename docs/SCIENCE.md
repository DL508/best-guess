# The science

Best Guess turns a set of research claims into things you do. This document is the bridge: for each experiment, the claim it illustrates, the source, how the mechanic maps onto it, and — importantly — where the demonstration simplifies or departs from the literature.

The suite is built from [*Perception and memory share brain circuits*](https://dailyneuron.com/perception-and-memory-share-brain-circuits/) (Daily Neuron) and the primary work it surveys. The through-line of all five is one idea: **perception and memory are not separate faculties that hand things to each other; they are the same predictive machinery seen from two sides.** What you perceive is a model your brain retrieves and checks against the light.

> **Scope.** This is a teaching demonstration. The models are simplified to be playable in ninety seconds and legible to a newcomer. None of the five is a replication, and none should be read as evidence for the underlying claims — they are illustrations *of* claims that the cited studies support. Where a mechanic trades fidelity for clarity, it is flagged with **⚠ Simplification**.

---

## The organising distinction: explicit vs. implicit memory

Two memory systems run underneath the whole suite.

**Explicit (declarative) memory** is consciously accessible — facts and events you can report. It depends on the hippocampus and surrounding medial temporal cortex. **Implicit memory** is everything your behaviour absorbs without your being able to report it: skills, priming, conditioned responses. It runs largely on subcortical pathways and does not answer questions.

The reason this distinction matters for *perception* is Kok's proposal (below): if conscious experience is tied specifically to the retrieval of **explicit** representations, then the implicit system can shape behaviour — even visual behaviour — entirely outside awareness. Experiment II is the clean demonstration of the two coming apart; the others each lean on one side of the split.

---

## Experiment I — Drain the colour

**Claim.** A familiar object carries its remembered colour into perception. Asked to make a banana neutral grey, people overshoot — they push it slightly past true grey into blue before it stops looking "not yellow" — because memory keeps supplying the yellow.

**Sources.** The memory-colour effect (Hansen et al. and successors). The philosophical stakes are drawn from **Barkasi** and **Colomina-Alminana**, who agree that memory *causes* the shift but disagree on what that proves: is the remembered yellow literally part of the visual experience, or does it only bias a judgement made downstream of an unchanged percept?

**The mechanic.** You drive an object along its own hue axis in CIELAB space (perceptually even, so equal slider steps are roughly equal perceived steps) until it looks neutral. The app records how far past L\*a\*b\* neutral you land. A familiar object (banana, strawberry, leaf) is compared against an **unnamed control shape** with no associated colour. The control is the whole experiment: it subtracts out any bias in your judgement that isn't about memory. Net bias = familiar overshoot − control overshoot.

**The audio aid.** Two oscillators beat against each other at a rate proportional to the chroma still on screen. At true neutral the beat rate is zero and the sound goes silent. So the task has a ground-truth signal your ears can find even when your eyes can't — and the gap between where you *stop by eye* and where the *sound says neutral* is the memory-colour effect, measured live.

**⚠ Simplification.** Real memory-colour studies use careful achromatic adjustment on calibrated displays with controlled surrounds. Here the "neutral" surround is the 18% grey aperture (the design is literally built around this requirement), but a consumer screen isn't colorimetrically calibrated, so the absolute numbers are indicative, not publishable. The *direction and the familiar-vs-control contrast* are what carry the lesson.

---

## Experiment II — Ghost in the grid

**Claim.** You can learn a regularity with your motor system that your declarative system cannot report. Hands speed up on a hidden sequence; recognition of that sequence stays at chance.

**Source.** The serial reaction-time task (SRTT; Nissen & Bullemer and a large subsequent literature). It is the workhorse demonstration of implicit sequence learning and the explicit/implicit dissociation.

**The mechanic.** Four pads; one lights, you hit it. Blocks alternate between a random order and a fixed 8-element sequence. The plan is `random → sequence → sequence → sequence → random → sequence`: a baseline, a stretch of hidden structure, a **probe** (the sequence is yanked back to random — reaction time rebounds if your hands had been relying on it), and a **recovery** block. Then a two-alternative forced-choice recognition test asks you to pick which three-step fragment you actually played. The dissociation is the headline: a large RT rebound (implicit learning present) alongside near-chance recognition (explicit knowledge absent).

**The audio aid.** Each pad is a note in a pentatonic scale, so the hidden sequence is a short melody your hand plays. Motor and auditory learning reinforce each other, and players frequently report *feeling* the phrase break at the probe block before they can say anything about it — the subjective side of the objective rebound.

**⚠ Simplification.** Real SRTT studies run hundreds of trials and use process-dissociation or generation tasks to rule out partial explicit knowledge. This version uses 96 trials and a short recognition test, enough to show the effect in one sitting but not enough to *prove* the knowledge was purely implicit in any one player. The debrief says so.

---

## Experiment III — The pincer

**Claim.** A high-precision prediction doesn't just bias perception gently; it mounts a two-pronged attack. The insular cortex (which evaluates how relevant/reliable information is) sends an **excitatory** signal straight to primary visual cortex V1, *and simultaneously* an **inhibitory** signal to the pulvinar — the thalamic nucleus that gates how much sensory detail V1 passes upward. The pulvinar in turn inhibits V1. Confidence therefore amplifies the prediction while starving the senses, in one coordinated movement — a neural pincer.

**Source.** **Tao et al.**, 7-tesla fMRI with dynamic causal modelling, as surveyed in the Daily Neuron article. The three directed connections — insula→V1 (excitatory), insula⊣pulvinar (inhibitory), pulvinar⊣V1 (inhibitory) — are the measured edges.

**The mechanic.** Two phases. First *you* are the subject: a cue predicts which way a noisy grating will tilt, and you call it. Some cues are reliable; some are confident and wrong. Then you become the experimenter and tune the three connection strengths yourself, running hundreds of simulated trials across three "worlds" (reliable cues, hedged cues, and — the clinical case — cues that advertise precision they haven't earned). One setting has to survive all three. Crank the gains up and you get a circuit that reports what it predicted, with a high false-percept rate: a hallucinating circuit. Zero them and you get one that never guesses and is slow. The lesson is that the healthy setting is an **interior** optimum — neither extreme works — which is exactly why "turn it up" is the wrong intuition.

**The audio aid.** The three edges are audible: a rising tone for insula→V1 excitation, a falling tone for inhibition, and a filter sweep for the pulvinar gate whose brightness is how much sensory detail is getting through. Dull sweep = gate shut = evidence starved.

**⚠ Simplification.** The underlying model is a one-dimensional signal-detection problem in log-odds, not a biophysical simulation. It reproduces the *functional logic* of the pincer — prediction gain, sensory gating, and the disinhibition of V1 — and the two failure modes it predicts (prior-locked hallucination; evidence-locked sluggishness), but it is a caricature of the circuit, not a model of it. The full derivation, including why the first naive version had no interior optimum and how it was fixed, is in [PINCER.md](PINCER.md). The link to hallucination and psychosis is presented as the shape the clinical literature points at, not as a claim this toy establishes.

---

## Experiment IV — Peel the percept

**Claim (two parts).** First, a percept has *depth*: its attributes are not equally available to report. "It's a square" volunteers itself; "something invisible is holding it up" almost never gets said, though it's doing real perceptual work. There is a phenomenal gradient from what reports itself to what has to be dug for. Second — the "visible invisibles" — the visual system routinely shows you things that aren't in the image: a damaged square *looks* bitten or broken or melting, as though something happened to it, when nothing is on the page but static lines.

**Source.** **Pinna et al.** on the phenomenal gradient and the visible invisibles.

**The mechanic.** You're shown a plain square and you click its attributes **in the order they occur to you** — not the order you think is correct, the order they actually arrive. The app correlates your order against Pinna's published depth gradient (rank correlation). Then you're shown damaged squares (a bite taken out, shattered into pieces, sagging) and asked what happened — with a causal reading ("something bit it") and a geometric reading ("a six-sided outline") offered each time. Choosing the causal reading is choosing to see an event that the static image does not contain.

**The audio aid.** Each attribute sounds at a pitch set by its depth in the gradient — surface attributes high, buried ones low — so the order you report becomes an audible contour. Report shallow-to-deep and you play a descending line.

**⚠ Simplification.** The depth gradient is treated as a fixed canonical ordering; in reality it varies with task and context, and Pinna's work is richer than an eight-item rank. The causal/geometric forced choice is a clean teaching version of a subtler phenomenon.

---

## Experiment V — Ignition

**Claim.** Conscious experience arises specifically when an encoded representation in explicit long-term memory is **retrieved and activated in short-term memory**. Perception "ignites" when the stored model catches: the same ambiguous input that was meaningless becomes a clear object the moment you have the model to retrieve. This is where Kok locates the felt quality of seeing — not in the sensory input, but in the retrieval.

**Source.** **Kok**, on conscious experience as retrieval of explicit LTM into STM. The stimuli are Mooney-style two-tone figures, the classic demonstration that prior knowledge reorganises an ambiguous image.

**The mechanic.** You see shapes buried in visual noise and name them. The noise level is set by an **adaptive staircase** (2-down-1-up), so it homes in on *your* threshold rather than a fixed one. Halfway through, you're shown what two of the objects actually were — handed the model to store. Then the same noise comes back. If your threshold for the primed objects jumps (you now see them through more noise), the model "ignited." Two objects you're **never shown** act as controls: any improvement on them is just practice at the task, and it gets subtracted, so what's left is the effect of the stored model specifically.

**The audio aid.** A rising bell cluster fires at the instant a figure resolves — the moment being described, made audible.

**⚠ Simplification.** True Mooney experiments counterbalance exposure, use many images, and separate priming from practice with careful designs. The control objects here do the practice-subtraction honestly, but with four objects total the per-player estimate is noisy; the debrief frames the net-of-control number, not the raw jump.

---

## How the five add up

Played in order, the experiments retrace the argument:

1. **Colour** — memory reaches *into* a percept (or at least bends the judgement of one). Perception isn't a clean readout of the light.
2. **Grid** — there's a whole memory system shaping your behaviour that you can't introspect. Perception-adjacent learning happens off-stage.
3. **Pincer** — here's the *mechanism* by which top-down prediction overrides bottom-up evidence, measured in a real circuit, with a failure mode that looks like hallucination.
4. **Gradient** — a percept is structured and selective: showing you one thing requires hiding others, and it will show you things that aren't there.
5. **Ignition** — and the thing that makes any of it *conscious* is the retrieval of a stored model into working memory.

The final **construction index** scores how much of your perceiving was construction (memory-driven) versus transcription (light-driven), across all five axes. The point isn't to score high. Most people land in the middle, and the middle is the honest answer: perception is neither a camera nor a hallucination, but a prediction continuously corrected by the light.

## References as used here

The suite cites these as the sources of the *claims it illustrates*. Consult the originals for the actual evidence; the Daily Neuron article is the accessible survey that ties them together.

- Daily Neuron — *Perception and memory share brain circuits* (survey)
- Kok — conscious experience as retrieval of explicit LTM into STM
- Tao et al. — 7T fMRI + DCM, the insula–pulvinar–V1 pincer
- Pinna et al. — the phenomenal gradient and the visible invisibles
- Barkasi; Colomina-Alminana — the interpretation of memory colour
- Nissen & Bullemer and the SRTT literature — implicit sequence learning
- Hansen et al. and the memory-colour literature — the colour effect in experiment I
