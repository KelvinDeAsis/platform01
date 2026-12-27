# Hiding places and noise makers

Status: Built on `feat/hiding-and-lures`, not merged. Built on Kelvin's "improve the game" go-ahead; approval section not yet reviewed by him
Scope size: balanced

## For Kelvin's approval (plain language)

- **Outcome:** a player who is chased has somewhere to go and something to try, in every part of the station.
- **What changes:** station lockers can be entered. Three objects can be set off to draw the creature away. Prompts, sounds, the guard's note and the death screen explain both.
- **Not included:** new rooms, new art, changes to creature speed or senses, the mobile redesign, new story scenes.
- **Cost:** no ongoing cost. Seven lockers are added using the existing locker model.
- **Risks:** the game may become too easy. Limits: lockers refuse entry while the creature sees you, and each noise maker works once per run.
- **Upkeep:** a new locker needs one line in `world.js`; tests check that it is reachable and does not block the creature.
- **Decisions needed:** none to run it. Difficulty is a taste call after a playtest.
- **Done when:**
  1. As a player, I can hide in a locker in every wing, look out through the door, and leave.
  2. As a player, I am told why I cannot hide when the creature is looking at me.
  3. As a player, I can set off a noise and see the creature leave to check it.
  4. As a player who is hiding, I cannot be caught, even with the creature at the door.
  5. As a touch player, I can do all of this with the existing USE button.

## Standards applied

| Field | Standard | Source | How it applies here |
|---|---|---|---|
| Testing | Tests written first, at the highest stable seam | Standards library: Software testing | `createGame` / `updateGame` / `interact` / `getTarget` |
| Accessibility | Status is announced without stealing focus | WCAG 2.2, 4.1.3 | Every sound cue also has text in the live notice area |
| Microcopy | Say what happened and what to do next | Standards library: UX writing and microcopy | "It can see you. Break its line of sight first." |
| Game design | No sheet exists in the library yet | Not available | Design choices rest on the measured simulations below |

## Agent section (technical)

**Evidence before the change.** A scripted player that dodges, waits out nearby footsteps and circles furniture won 12 of 48 runs, was caught in 24 and timed out in 12 (600 simulated seconds). All 24 deaths were in dead-end corners of the east wings (x ≈ 27.2–27.5). Later scripted players also died in other places.

**Evidence after the change.** A more cautious scripted player, 36 runs each at 420 seconds: before, 4 won, 10 caught, 22 timed out; after, 5 won, 2 caught, 29 timed out. Being caught drops; winning does not clearly rise, because the script stalls. It rarely used noise makers. Real difficulty needs a human playtest.

**Rules**

- `game.hiding` is `null` or `{id,yaw}`. Hidden: no movement, noise, sprint or crouch; light forced off; camera fixed (see Revisions); stamina and battery recover at existing rates.
- `enemySight` is the single visibility check, used by both the AI and the locker refusal. Hidden players are never seen or caught.
- Leaving is refused while the creature overlaps the exit position.
- `game.lure` rings 4 s after use for 8 s. The creature walks to it, inspects for 4 s, then resumes its patrol. Sight of the player always wins.

- Prompts for these props are judged against the surface they are on, so pressing up to one off-centre works and one behind the player never takes the prompt.

**Test seam:** `simulation.js` exports, plus the existing page harness for input and HUD state.

## Slices

| # | Slice (works end to end) | Done check | Status | Commit |
|---|---|---|---|---|
| 1 | Lockers: rules, placement, prompt, view, sound | `tests/hiding.test.js`, browser check | done | see branch |
| 2 | Noise makers: rules, prompt, sound | `tests/hiding.test.js`, browser check | done | see branch |
| 3 | Measure difficulty, update docs, full QA | simulations, `npm run qa`, deployment check | done; human playtest still needed | see branch |

## Revisions

**28 December 2026, after Kelvin's playtest.** He called the locker part bad and asked for a static camera, an alarm in place of the ringing, an assets folder, and a more polished look at little performance cost.

- The camera is fixed while hiding. It was ±0.9 rad sideways and ±0.35 rad up and down.
- The three noise makers set off one station alarm (`assets/audio/station-alarm.mp3`), labelled "Set off alarm".
- New station art and lighting, which the original scope excluded. See the [asset index](../../../assets/README.md) and [verification](../../../qa/current-status.md).
