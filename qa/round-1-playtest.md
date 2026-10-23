# LRT playtest — round 1 baseline

> Historical snapshot. Scope reviewed 23 October 2026: descriptions, counts, hashes, and statements labeled “current” or “latest” below apply to the recorded revision only. Use [current implementation](../docs/current-state.md) and [current verification](current-status.md) for today's behavior and evidence. Original results are retained rather than presented as rerun.

Date: 2026-10-13 (Asia/Manila)

Status: root-operated browser baseline in progress. The PLAYER agent directs normal-play steps and independently inspects screenshots. Direct PLAYER browser control is unavailable.

## Browser blocker

- Requested existing tab: `http://127.0.0.1:4178/Platform01.html`, browser `iab`.
- `cua.getTab` returned `Browser is not available: iab`.
- `cua.getState` then returned `{ "apps": [], "browsers": [] }`.
- Root and report agent were notified. Root successfully selected the existing browser tab using its own CUA session. No alternate browser automation or hidden-state mutation was used.
- Root performed the gameplay input. PLAYER independently reviewed the files listed below.

## Planned normal-play checks

1. Enter the station, verify the visible title and current-objective HUD.
2. Move normally, look around, and test collision against station walls.
3. Hold Shift while moving. Document baseline depletion, then verify the requested unlimited sprint/stamina behavior after the new version is built.
4. Explore the west ticket concourse and Platform 01, capture the booth and train during actual gameplay.
5. Read a station note, close it, and verify movement resumes.
6. Pause and resume. Verify the recording clock, movement, and active gameplay stop while paused.
7. Observe the creature's approach and animation; obtain consecutive views where normal play permits.
8. Let the creature catch the player, verify the ending, restart, and verify objectives/resources reset.
9. Follow station directions toward all three fuses, the north maintenance generator, and north exit. Record route readability problems and reproducible blockers.
10. Repeat affected checks after the coder rebuilds the standalone artifact.

## Route hints from current source

These are preparation notes, not browser-verified results.

- Spawn faces north from the main concourse. West and east doors branch from the concourse near the spawn.
- The closure notice is in the west ticket concourse and names the staff room, signal control, platform service bay, north maintenance room, and north exit.
- Platform 01 and the last train are west of the ticket concourse, across a partition opening.
- The generic ticket machine is in the ticket concourse. The ticket office lies farther north on the west side.
- Stamina consumption is implemented in the simulation; live input/UI behavior remains unverified.

## Verified screenshot findings

### 002 — Ticket booth represented by a flat machine

- Root repro: restart, hold W for 1,080 ms, then A for 2,700 ms; capture the actual gameplay view facing north in Ticket Concourse.
- Expected: recognisable ticket booth with a counter, window, and depth.
- Actual: a large flat ticket machine labelled `TICKETS` / `NO SIGNAL`; no booth counter or window is visible.
- Evidence: `qa/evidence/round1-ticket-machine.png`. Independently inspected by PLAYER.

### 001 — Train was not discovered during the attempted west route

- Root repro after the above: W 540 ms, A 2,160 ms, ArrowLeft 1,100 ms; capture, then pause.
- Expected: west Platform 01 and a recognisable parked train reached via the partition opening.
- Actual: screenshot still labels the location `Ticket Concourse` and shows a tiled room without a train.
- Limit: reaching Platform 01 is not established. This supports poor discoverability on the attempted route, not proof that the train is absent from gameplay.
- Evidence: `qa/evidence/round1-train.png`. Independently inspected by PLAYER.

### Navigation timing uncertainty

- The ticket machine screenshot clock reads 02:17:29; the later route screenshot reads 02:17:30 despite nominal held-input durations totalling 3.8 seconds.
- Root calibration: Shift+W held for a nominal 6,200 ms left the game clock at 02:17:00 and stamina at 86.8%; a nominal 1,100 ms W hold also left the clock at 02:17:00. The page reported visible / not hidden and a 7.7 ms render time.
- Effective simulated duration was much shorter than real tool-hold duration in this browser session. Route navigation cannot be inferred from hold duration alone.
- This appears related to the in-app browser's frame scheduling, but the cause is not established.

### 004 — Baseline sprint depletes stamina

- Root repro: restart; hold Shift+W using normal browser keyboard input, nominal 6,200 ms.
- Expected new requested behavior: continuous sprint with stamina staying at 100.
- Actual baseline observation reported by root: stamina fell to 86.8%.
- Limit: no sustained 6.2-second simulated run is claimed because the game clock had not advanced a full second. This proves depletion under actual input, not a measured long-run speed profile.

### 003 — Baseline creature has one static sprite (source-only)

- Current baseline renderer caches one `enemy` sprite. It does not select gait frames or articulate limbs while drawing the creature.
- The creature was not reached in this baseline browser pass. Static appearance is a source observation, not a live screenshot finding.

## Pending acceptance checks

- 001: train recognisable and discoverable during normal gameplay.
- 002: physical ticket booth with counter, window, and visible depth.
- 003: creature appearance and articulated walking cycle; stationary/paused gait stops.
- 004: continuous Shift run with stamina remaining at 100 in the new version.
- 005: gameplay view freezes behind pause/note.
- 006: holding Esc keeps the game paused until a fresh non-repeating press.
- 007: cancelled fallback dragging does not rotate the view on later hovering.
- Movement produced different actual gameplay views. Detailed collision, notes, death/restart, and route readability still need root-operated live results.

The report agent separately reproduced 005–007 using a mock harness. Those are not claimed as live browser results here.

Baseline review is complete within the available evidence. New-version normal-play inspection remains required.

## Evidence

- `qa/evidence/round1-ticket-machine.png` — actual gameplay; root input, PLAYER independent visual review.
- `qa/evidence/round1-train.png` — actual gameplay train-discovery attempt; root input, PLAYER independent visual review.
