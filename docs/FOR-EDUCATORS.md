# For educators

Best Guess was built to be used in classrooms. This guide covers why it fits a learning environment, where each experiment lands in a curriculum, and how to run it as a demo or a lab.

## Why build this for schools

The gap this fills is a specific one. Students can be *told* that perception is constructed — that memory supplies much of what they experience as direct seeing — and it changes nothing, because the claim contradicts the most basic evidence they have: their eyes feel like windows. The construction is invisible from the inside. That's precisely what makes it a good target for an interactive demonstration: the only convincing proof is one that happens *to you*.

So every experiment here produces a measurement on the student. Draining the colour out of a banana and catching yourself calling it grey while it's still visibly yellow is not a fact to memorise; it's a result to explain. That shift — from a claim to be believed to a result to be accounted for — is where the learning is.

A second reason: the experiments double as a lesson in **how the claims are known**. Each one is a small, honest version of a real paradigm — an adaptive staircase, a serial reaction-time task, a cueing task, a forced-choice recognition test — with the experimental controls left in and visible. When a student asks "why is there an unnamed shape in the colour task?", the answer *is* the method: it's the control condition that separates memory's contribution from noise in your judgement. A control a student can see and reason about teaches experimental design more durably than a definition of one.

And the practical reasons it actually works in a room:

- **One file, no install, no account.** It runs from a single HTML file — on a locked-down school machine, a shared tablet, a projector, or offline from a USB stick.
- **Nothing leaves the room.** No network requests (bar one optional fonts link you can remove), no analytics, no data collection. Student responses stay in the browser and vanish on refresh.
- **Accessible by default.** It respects `prefers-reduced-motion`, keeps every outcome legible without sound (each audible cue has a visual twin), and keeps keyboard focus visible.
- **Fully open.** MIT-licensed and dependency-free, so a teacher can read every line, reword a debrief, swap in a different object set, translate it, or lift one experiment into their own materials without asking anyone.

## Where each experiment fits

| Experiment | Course | Core concept it anchors |
|---|---|---|
| **I — Drain the colour** | Intro psych, sensation & perception | Top-down influence on perception; the memory-colour effect; the role of a control condition |
| **II — Ghost in the grid** | Intro psych, cognitive psych | Implicit vs. explicit memory; the limits of introspection; the serial reaction-time paradigm |
| **III — The pincer** | Neuroscience, computational modelling | Predictive processing; thalamic gating; how a circuit can be driven to hallucinate; interior optima |
| **IV — Peel the percept** | Perception, philosophy of mind | The structure of a percept; amodal completion; seeing causes that aren't in the image |
| **V — Ignition** | Cognitive psych, consciousness studies | Prior knowledge reorganising perception; Kok's account of conscious experience as retrieval |

The suite also works as a single arc in a **research methods** class: five miniature paradigms, each with a control, each producing a number, ending in a composite score. "What is the control in each one, and what would happen without it?" is a full discussion on its own.

## Running it as a live demo (15–20 min)

1. Project the landing page. Point out the live circuit and the colour legend — gold is prediction, cyan is sensation, rose is inhibition. Don't explain the circuit yet; it reappears in experiment III.
2. Play **experiment I** yourself, out loud, with the sound on. Deliberately stop where it *looks* grey, then play the pulse and show the class you stopped short. Ask: *why did the unnamed shape behave differently?*
3. Jump to **experiment V**. Run a couple of noisy figures, fail to see one, then reveal it and run it again. The room will see it instantly the second time. Ask: *the pixels didn't change — what did?*
4. Close on the **construction index** and the one-line idea: perception is a best guess your brain checks against the light.

## Running it as a lab (45–60 min)

Have students play all five in order on their own machines, then regroup. Suggested prompts:

- **Before:** "Do you think you see the world as it is, or a version your brain builds? How would you tell the difference?"
- **After I:** "Where did you stop on the banana vs. the unnamed shape? What does the gap mean? Why was the control necessary?"
- **After II:** "Did your hands speed up? Could you report the pattern? What does it mean for your hands to know something you don't?"
- **After III:** "You could make the circuit hallucinate. What setting did that, and why didn't 'turn everything up' win?"
- **After IV:** "You saw a square get 'bitten.' Nothing happened to it. Where did the bite come from?"
- **After V:** "What changed between the first time and the second, if not the image?"
- **Synthesis:** "What's the control in each experiment? Pick one and describe what the result would look like if you removed its control."

The companion [SCIENCE.md](SCIENCE.md) gives the source and the honest simplifications for each, so you can pitch the limitations accurately — which is itself a teaching opportunity about the distance between a classroom demo and a published study.

## A note on honesty with students

Best Guess is a demonstration, not a diagnostic and not a replication. Its models are simplified to be playable, and [SCIENCE.md](SCIENCE.md) flags every place a mechanic trades fidelity for clarity. Being upfront with students that "this shows you the *shape* of an effect that real studies establish rigorously" is not a caveat to bury — it's the most important thing the tool can teach about how science actually works.

## Adapting it

Because it's MIT-licensed and the engine is plain, documented JavaScript, common classroom changes are easy:

- **Reword a debrief** — the text lives in each game's `App.finish(...)` call in `src/games-a.js` / `src/games-b.js`.
- **Change the object set** in experiment I — `PM.memoryColour.OBJECTS` in `src/pm-engine.js`.
- **Translate it** — all player-facing strings are in the game modules and the HTML bodies.
- **Use one experiment alone** — append `?game=colour` (or `grid`, `pincer`, `gradient`, `ignition`) to the URL to open straight into one.
- **Show the bot** — append `?demo=1` to let it play itself, useful for a hands-off projection.

If you build something on top of this for your classroom, a note back via the repo is welcome — it helps show the project is earning its keep where it was meant to.
