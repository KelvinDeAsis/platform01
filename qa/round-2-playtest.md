# LRT playtest — round 2 revised version

> Historical snapshot. Scope reviewed 23 October 2026: descriptions, counts, hashes, and statements labeled “current” or “latest” below apply to the recorded revision only. Use [current implementation](../docs/current-state.md) and [current verification](current-status.md) for today's behavior and evidence. Original results are retained rather than presented as rerun.

Date: 2026-10-13 (Asia/Manila)

Status: revised-version browser evidence independently reviewed. No new reproducible gameplay failure was found in the reviewed checks.

## Roles and evidence limits

- Root operates the available CUA browser. PLAYER independently reviews saved screenshots and directs reproduction steps.
- `qa/visual-check.html` is an explicitly labelled, isolated QA webpage. It imports the current renderer, world, and simulation modules directly.
- Fixture scenes initialise camera/creature locations to inspect graphics. They are not evidence of ordinary gameplay discovery.
- The automated escape starts from `createGame()` / the real spawn. The normal flashlight action switches the torch off before navigation. Relative mouse-look changes camera heading; player position advances only through `updateGame` forward/sprint controls. Objectives use `interact`. Creature AI and resources remain active.
- Automated simulation runs 240 normal 1/60-second control ticks per rendered frame. Simulated and real elapsed time are labelled separately.

## Automated player verification

The exact `RoutePlayer` class was extracted from the fixture and run against the current world/simulation modules before browser use.

- Result: PASS / game phase `won`.
- Simulated elapsed time: 46.233333 seconds.
- Fuses: 3/3. Generator power: on. Stamina: 100.
- Creature remained active: final state `search`, moving true.
- Controller calls: 2,779 including stage interactions.
- Route: signal control fuse → platform fuse → staff room fuse → generator → north exit.
- All five objective interactions returned the expected pickup/power/won events.
- Fixture module syntax also passed a parser check.

An initial controller using slow arrow-key turn rates was caught by the active creature. It was replaced with the normal relative mouse-look adapter used in gameplay; the fixture exposes its control strategy. This was a controller change, not a game/AI change.

## Browser inspection plan

1. Reload the standalone game and enter normally. Capture the new arrival view showing the parked train.
2. Observe the physical ticket booth from more than one actual gameplay angle.
3. Apply normal Shift movement and verify stamina remains 100.
4. Verify notes, pause/resume, death/restart, collision, and route guidance through normal gameplay where browser frame scheduling permits.
5. Open the isolated fixture, inspect train and booth views, then Creature / reset and Advance 0.15 s twice. Compare visible limb poses and status movement/frame values.
6. Stop / freeze; verify repeated captures retain the same creature pose and elapsed time.
7. Run automated escape using the visible button and capture the PASS status/log. Keep this evidence distinct from a manual full escape.

## Root-operated browser results independently reviewed by PLAYER

### 001 — Train discovery: PASS

- Normal standalone-game action: enter the station from the title screen.
- `qa/evidence/round2-train-spawn.png` shows a recognisable long parked train immediately in the actual gameplay arrival view. The booth is also visible at the right.
- No isolated camera initialisation was needed for this discovery evidence.

### 002 — Physical ticket booth: PASS

- Normal standalone-game action: rotate from the arrival view toward the booth.
- `qa/evidence/round2-booth-gameplay.png` shows the `TICKET BOOTH` header, glazed window, closed sign, and counter.
- `qa/evidence/round2-booth-diagonal.png` is explicitly isolated fixture evidence and shows two perpendicular booth faces, establishing visible depth.

### 003 — Articulated creature gait: PASS in the isolated visual scenario

- Fixture action: Creature / reset, followed by normal simulation advances.
- `qa/evidence/round2-monster-a.png`: simulation 30.300 s; creature (14.500, 15.935); walkCycle 2.523; selected frame 6; chase; moving true.
- `qa/evidence/round2-monster-b.png`: simulation 30.600 s; creature (14.500, 16.370); walkCycle 5.046; selected frame 12; chase; moving true.
- Independently reviewed images show distinct opposing arm and leg poses, creature travel, and a detailed pale face/uniform.
- This establishes actual renderer/simulation animation in the fixture. It does not claim a manually encountered creature in the standalone game.

### 004 — Unlimited sprint: PASS in reported normal input and automated simulation

- Root reported normal Shift+W for nominal 2,500 ms in the standalone game; the game clock reached 02:17:03 and stamina remained 100, with `RUN UNLIMITED` in the HUD.
- The full automated route also retained stamina 100 after 46.233 simulated seconds.

### 005 — Paused gameplay view: PASS within reviewed evidence

- Root paused the standalone game at clock 02:17:03 and captured `qa/evidence/round2-pause-a.png` and `qa/evidence/round2-pause-b.png`.
- PLAYER independently reviewed both images: station camera and blurred world remained visually stable. Root reported the clock stayed frozen.
- The screenshots are not byte-identical; timed interface hints can expire. Exact canvas-time freeze is additionally covered by the report agent's renderer/control harness, rather than inferred solely from whole-image hashes.

### Full automated escape: PASS in the real browser fixture

- Root clicked the visible `Run automated escape` button.
- `qa/evidence/round2-autoplayer-pass.png` and `qa/evidence/round2-autoplayer-result.txt` show: game phase won; simulation 46.233 s; fuses 3/3; power on; stamina 100; active creature in search state and moving; 2,779 control calls; real elapsed 0.33 s.
- The log records all three pickups, generator power, and successful north-exit interaction.
- This is accelerated automated browser-fixture evidence, not a claim of a manual 46-second escape.

### Station note: visible in the normal game

- PLAYER independently reviewed `qa/evidence/round2-note.png` after the acceptance images.
- The station closure notice opens in the normal game's paper overlay and provides the three fuse locations, north maintenance generator instructions, north exit goal, and noise warning.
- Text and the Close Record / E control are readable in the supplied viewport. The screenshot alone does not establish the later close/resume transition.

## Remaining scope limits

- Direct PLAYER control was unavailable; every browser action was operated by root.
- Note opening is pictured; detailed note close/resume, death/restart, and collision regressions are additionally covered by the root/report agent's simulation/control checks. They are not claimed as separately completed manual routes by PLAYER.
- The report agent also reports the repeat-Esc and cancelled-drag cases passing its independent controls harness.
- The initial throttled in-app browser timing made key duration an unreliable route-distance measure. Later normal gameplay evidence was gathered after the browser viewport changed.

No claim that all bugs are absent is made. Acceptance is limited to the reported checks and evidence.
