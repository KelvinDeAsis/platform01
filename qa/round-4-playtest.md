# Round 4 playtest — current user fixes

> Historical snapshot. Scope reviewed 23 October 2026: descriptions, counts, hashes, and statements labeled “current” or “latest” below apply to the recorded revision only. Use [current implementation](../docs/current-state.md) and [current verification](current-status.md) for today's behavior and evidence. Original results are retained rather than presented as rerun.

Date: 13 October 2026, Asia/Manila. Operator and reviewer: root. The helper agents reached the account usage limit before final integration; this round has no completed independent agent sign-off.

Candidate: `Platform01.html`, 111,922 bytes, SHA-256 `d500145b01da7d99694b1c48bf9cbc4de7f74e47341495486e2d460515c374e2`. Ordinary game: `http://127.0.0.1:4178/Platform01.html`. Labelled fixture: `/qa/visual-check.html`.

## Ordinary gameplay

Loaded the standalone, clicked Enter, held W + Shift for 2.5 seconds, retreated with S, turned with Right, and paused with Escape. The room changed from Ticket Concourse to Platform 01; the clock advanced to 02:17:09. The HUD retained the objective and resource indicators while centre startup directions and fuse-location directions were absent. The train, tactile edge, booth, and solid scenery remained visible. The game was left paused.

Evidence: `evidence/round4-gameplay.png`, `round4-normal-run.png`, `round4-final-gameplay.png`. The last image has the narrow browser viewport present at capture time; it is not a desktop layout benchmark.

## Prop and sign checks

Inspected ticket machine from front and diagonal approaches, station cabinet, damaged door, boarded storeroom door, old stacked planks, and a NORTH EXIT wall sign. Panels remain fixed to physical world faces. Bulky scenery is no longer rendered as freely rotating cards. The sign stays on its wall. The damaged and boarded doors replace generic labelled panels without sealing any objective route.

In the machine fixture, normal forward + Shift input advances from `(12.600,23.900)` to `(14.965,23.900)` and stops outside its face. A second simulated second advances 0.000 m. Screenshots and text readouts are in `evidence/round4-machine*`. All reachable solid-prop faces and a deliberately thin blocker also pass automated collision checks; per-tick displacement stays bounded by input speed.

## Creature checks

Inspected front, side, and back views by changing heading in a labelled fixture. Actual-renderer checks cover all eight view caches. Subsequent `updateGame` travel changes opposing limbs: frame 3 at 30.150 simulated seconds and frame 12 at 30.600. A dormant or stopped simulation retains its pose.

Lost-sight fixture: at 31.000 seconds the creature searches the last sighting with 1.70 seconds remaining. At 33.000 it patrols with zero alert and empty memory. A separate visible-player fixture then produces chase, fresh memory, and a 2.70-second countdown. Continuous hidden running cannot refresh sight memory in the regression test. Sound has its own fixed investigation target and duration.

Evidence: `evidence/round4-creature-*.png`, `round4-search-before.txt`, `round4-forgotten.txt`, `round4-reacquired.txt`.

## Full escape

Clicked Run automated escape. Controller uses normal movement/sprint rules, relative camera aiming, and interaction; it does not teleport or disable the creature. Result: **PASS**, won, 3/3 fuses, power ON, stamina 100, **46.833 simulated seconds**, **2,815 control ticks**. The creature is actively chasing at the finish. The 0.18 real seconds displayed is accelerated fixture time. This is not a full manual escape claim.

Evidence: `evidence/round4-autoplayer-pass.png`, `round4-autoplayer-result.txt`.

## Result and limits

Six syntax checks, 23 regression tests, 13 reporter checks, and the standalone build pass. Neither browser tab returned warning or error logs during this replay. No new reproducible defect remained in the tested scenarios. LRT-010–017 pass the coordinator checks recorded in `BUG_REPORT.md`.

Native pointer lock, touch devices, cross-browser behavior, every possible route, long-session performance, and subjective audio quality are not exhaustively tested. Final independent agent review was unavailable after the usage limit. The prior independent checks and their history remain recorded separately.
