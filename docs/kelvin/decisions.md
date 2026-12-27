# Decisions

Labels: **Locked by Kelvin** (do not change; argue and wait) · **Decided on delegation** (working answer; propose changes with a reason) · **Open** (options with costs and a recommendation; never invent an answer).

| Date | Decision | Label | Why | Revisit if |
|---|---|---|---|---|
| 2026-12-28 | First enhancement is hiding places and noise makers, ahead of scares, creature art and mobile controls | Decided on delegation | Kelvin asked to "improve the game" after seeing four options; this was the recommended one. In the first simulations every death was in a dead-end room; later runs also showed deaths elsewhere | A playtest shows chases are now too easy, or another area matters more |
| 2026-12-28 | Creature speeds, senses, memory and the final hunt stay as they were | Decided on delegation | Earlier sessions tuned them and regression tests pin them; the gap was having nowhere to go | Hiding makes the final hunt feel safe |
| 2026-12-28 | A locker is refused while the creature can see the player | Decided on delegation | One clear rule the player can learn, with no hidden dice roll | Playtesters find the refusal frustrating |
| 2026-12-28 | The camera is static inside a locker | Locked by Kelvin | "the locker part was bad, make the camera static" | Kelvin says so |
| 2026-12-28 | Noise makers sound an alarm, not a ring | Locked by Kelvin | "make the ringing sound an alarm sound" | Kelvin says so |
| 2026-12-28 | Art and sound live in `assets/`, and visual polish must not cost much performance | Locked by Kelvin | "make an assets folder and polished the overall look without sacrificing much performance" | Kelvin says so |
| 2026-12-28 | Look: small glazed tiles, worn terrazzo, perforated ceiling, soft corner shadow, faint lamp reflections, slightly warm flashlight. Colours stay close to the earlier green, cream and ochre | Decided on delegation | Kelvin asked for polish without naming a style; baked art adds detail at almost no cost per frame | He wants a different mood, or a slow device struggles |
| 2026-12-28 | All three noise makers share one alarm sound | Decided on delegation | One sound teaches one rule | They should sound different from each other |
| 2026-12-28 | UI repair keeps the look (olive, cream and amber, recording theme, serif titles) and changes legibility, layout and clutter | Decided on delegation | "fix the overall UI", no style named. Sizes, 4.5:1 contrast, focus and names follow the Visual design and typography, Web accessibility, and UX writing standards sheets | He wants a new look rather than a repaired one |
| 2026-12-28 | HUD: what to do at top left, what you have at bottom left, nothing over the flashlight hand | Decided on delegation | The meters were drawn over the hand and the objective was far from its tip | A playtest shows players miss the meters |
| 2026-12-28 | Removed small captions that repeated something nearby: the lines above the pause and confirm titles, the menu's corner label, "Field tips" | Decided on delegation | They cost space on phones and said nothing new | He misses one of them |
| 2026-12-28 | Should Restart From The Beginning ask first, as Main Menu does? | Open | It wipes the run at once. A) Ask first: one extra press, no lost runs (recommended). B) Leave it: faster retries, and existing tests expect it | Kelvin decides |
