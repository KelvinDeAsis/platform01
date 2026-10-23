# LRT QA bug report

> Historical snapshot. Scope reviewed 23 October 2026: descriptions, counts, hashes, and statements labeled “current” or “latest” below apply to the recorded revision only. This is the retained issue/round ledger, not the current release acceptance report. Use [current implementation](../docs/current-state.md) and [current verification](current-status.md) for today's behavior and evidence. Original results are retained rather than presented as rerun.

Curfew story revision (2026-10-15): five-shot 30-second opening, English-only PA/radio/tape dialogue, sealed attendant booth clues, censored maps and additional environmental records. All 84 tests, 24 reporter checks, 42 routes, 312 native rendering checks and the standalone build pass. Current browser playback/audio remains unverified; the previous draft's browser results are historical. Details: [curfew-intro.md](curfew-intro.md).

Furniture revision (2026-10-15): screenshot wall pipes/tray removed; cabinet/shelf openings and working chairs corrected; four furnishing assemblies and further desk/wall detail added. Workshop access corrected by moving the bench back 0.30m and relocating its crate. All 77 tests, 24 reporter checks, 42 route checks and 660 native scene-state checks pass. Seventeen cabinet/shelf fronts are reachable with both body sizes. Evidence, measured costs and verification limits: [furniture-revision.md](furniture-revision.md).

Interior implementation (2026-10-15): all thirteen areas furnished; 26 assemblies, room displays and infrastructure added. Initial queue-rail interference with the booth approach was fixed by shortening the rail. The new curved scene props are rendered separately from corpse meshes. All 75 tests, 24 reporter checks, 42 route/approach checks and 450 native scene-state checks pass. Automated escape succeeds in 46.75 simulated seconds with active AI. Rendering costs and browser-verification limits are recorded in [interiors-implementation.md](interiors-implementation.md).

Latest creature revision (2026-10-15): revised proportions, materials, posture, twelve directional views, sixteen walk frames and eight breathing frames. Corrected cadence and reduced sideways travel during sharp turns. All 69 regression tests and 24 reporter checks pass. Current evidence and limits: [creature-polish.md](creature-polish.md). Live browser play was blocked; this revision was visually inspected using native Canvas scenes.

Review date: 2026-10-13 (Asia/Manila).

Current status: **LRT-001–028 passed within the recorded checks and browser scenarios.** Round 6 completes the previously pending bench/plank visual review and the requested workbench, ticket booth, power control and locker fixes. The local preview server was restored and a normal HTTP preview became accessible. Final verification was performed by root; no independent final agent sign-off is claimed. No additional reproducible visual defect remained in the inspected views. This report does not claim every device or untested sequence is defect-free.

Roles: root operates the real browser; PLAYER (`/root/interface`) defines routes and reviews play evidence; BUG REPORTER (`/root/audio`) independently inspects implementation, runs Node/mock checks, and maintains this report; CODER (`/root/simulation`) changes game source and tests.

The child agents cannot access an enabled browser. Browser observations in this report must be attributed to root-operated play and supplied screenshots. Source checks, simulation tests, and mock DOM/canvas checks are independent of those browser observations.

## Status protocol

- **open**: reproduced or user-reported defect remains uncorrected.
- **fixed**: coder reports a correction, independent retest pending.
- **retest**: independent checks underway, or a failed check has been returned to the coder.
- **passed**: stated acceptance checks have passed within the recorded scope.

Severity: P1 blocks normal play or a required outcome; P2 violates a requirement or produces a repeatable control/render defect; P3 is a small presentation problem.

## Current issue register

| ID | Severity | Status | Issue | Evidence |
| --- | --- | --- | --- | --- |
| LRT-001 | P2 | passed | Train is not discoverable during normal play | Ordinary new-game screenshot shows recognizable train at arrival |
| LRT-002 | P2 | passed | Ticket booth is represented only by a flat ticket machine | Ordinary booth front plus labelled fixture diagonal shows counter/window/depth |
| LRT-003 | P2 | passed | Monster moves as a static cutout without articulated gait | Sequential fixture images show articulated limbs; simulation freeze checks pass |
| LRT-004 | P2 | passed | Shift sprint drains stamina, conflicting with required permanent stamina | Twelve-second full-speed simulation traversal, 100 stamina, updated UI/copy |
| LRT-005 | P2 | passed | Gameplay animation continues behind pause/note screens | Independent mocked actual main-module pause/note renderer-clock checks |
| LRT-006 | P2 | passed | Holding Escape can resume the game through key-repeat | Independent repeat/fresh-Escape mock checks |
| LRT-007 | P2 | passed | Cancelled fallback drag keeps rotating the camera on hover | Independent cancelled/lost/released/fresh-drag checks |
| LRT-008 | P2 | passed | Station wall signage reads backward | Actual renderer encoded texture-column checks, all four cardinal directions |
| LRT-009 | P2 | passed | New geometry prevents pursuit of legal points in partly obstructed cells | Booth/train endpoint navigation and capture independently retested |
| LRT-010 | P2 | passed | Oversized directions float in the player's sightline | HUD directions removed; fixed wall-sign screenshot and wall-backing check |
| LRT-011 | P2 | passed | Intercom/machines and other props can be walked through | Machine front/side screenshots; two sprint approaches stop at x=14.965 |
| LRT-012 | P2 | passed | Unrelated walls/doors receive MAINTENANCE labels | Signed random wall styles removed; actual broken and boarded-door screenshots |
| LRT-013 | P2 | passed | Close billboards pop/disappear and appear to snap the scene | Bounded swept collision; pixel-depth and low-furniture background checks |
| LRT-014 | P2 | passed | Cabinets/crates/other large props remain flat floating cards | Bulky billboards removed; solid cabinets, crates, benches, machines, doors and planks |
| LRT-015 | P2 | passed | Monster presents the same front-facing view regardless of heading | Eight-view renderer selection check; front/side/rear and gait screenshots |
| LRT-016 | P2 | passed | Through-wall noise keeps tracking/search alive indefinitely | Finite search and sound tests; browser returns to patrol then reacquires by sight |
| LRT-017 | P2 | passed | Four-corner body probes miss thin solid boxes | Thin-box collision counterexample passes the full-body and swept-path checks |
| LRT-018 | P2 | passed | Waiting bench looks like a solid barricade | Round 6 front/side views show seat, slats, legs and open space underneath |
| LRT-019 | P2 | passed | Platform planks look like one solid wall block | Round 6 front/side views show thin separate boards at floor level |

| LRT-020 | P2 | passed | Requested maintenance workbench lacks a recognizable structure | Wooden top, four supports, rail, vice and tools; normal/crouched browser views |
| LRT-021 | P2 | passed | Ticket booth is painted onto one cuboid | Separate base, counter, side walls, roof, recessed interior, glass and notices |
| LRT-022 | P2 | passed | Power control lacks physical sockets and power-state feedback | Three sockets, red/green indicator and lever; actual off/on renderer test and images |
| LRT-023 | P2 | passed | Lockers read as one generic slab | Three separate numbered doors, vents, handles, bodies and feet |
| LRT-024 | P2 | passed | Compressed camera height distorts prop proportions and pitch | Metre-based ceiling/eye/asset heights; projection-based pitch; human-scale browser views |
| LRT-025 | P2 | passed | Raised props omit underside faces; projected edges can gap | Top/bottom plane depth tests and consistent pixel-centre sampling |
| LRT-026 | P2 | passed | Notices float and intercom receives a ticket-machine label | Three wall-mounted papers; low fuse placement; distinct INTERCOM label |
| LRT-027 | P2 | passed | Darkness makes creature sprites transparent | Color brightness replaces global opacity; opaque walking creature browser image |
| LRT-028 | P2 | passed | Assembled props increase render work and cause a slow frame | Frustum culling, allocation reduction and wall-covered floor skipping; final 23.5/26.2 ms samples |


## Reproduction and acceptance

### LRT-001 — Train discoverability

Baseline reproduction: start and follow the main concourse/objective route. The user reported never seeing a train during gameplay. The baseline contains `abandoned-train` at `(3.5,21.5)`, in the west lower wing, with no route-facing train structure. This is a visibility/discoverability defect; source does not support claiming that no train object exists.

Root cause: the only train is a three-metre camera-facing sprite in an optional side room. Partitions, distance, and approach direction can hide it from the route used by the player.

Acceptance: normal movement from the initial area or platform route reveals a recognizable rail car with windows/doors and visible spatial depth. Correct occlusion remains in place; train collision does not seal access to notes or fuse routes. Root supplies a gameplay screenshot and route description, independently reviewed by PLAYER/BUG REPORTER.

### LRT-002 — Recognizable ticket booth

Baseline reproduction: enter the ticket concourse and inspect the object near `(9.5,19.5)`. It is a narrow `kiosk` labelled as a ticket machine. There is no booth with a counter, ticket window, and physical depth.

Root cause: the baseline renderer only has the machine billboard, while the requested station feature is a booth.

Acceptance: gameplay shows a distinct booth with counter/window/signage and side depth from at least two approach directions. Physical collision prevents walking through its solid shell without blocking the concourse route. A ticket machine may remain as an additional prop.

### LRT-003 — Monster walking animation

Baseline reproduction: watch an active monster change world position. `StationRenderer` always draws the same cached `enemy` sprite. Its legs and arms retain one pose.

Root cause: no gait state, travel-driven animation phase, or articulated/frame-based limb movement exists in the baseline.

Acceptance: consecutive gameplay images show alternating leg and opposing arm positions during actual monster travel; stationary/dormant and paused states stop the walk cycle. The animated monster remains depth-occluded by walls. Moving an unchanged cutout up/down does not satisfy this requirement.

### LRT-004 — Unlimited Shift sprint

Baseline reproduction: hold forward + Shift for several seconds. `movePlayer` subtracts `22 * dt`, sets exhaustion at zero, then prevents continuous sprint. The baseline resource test explicitly requires stamina to fall below 60 after two seconds.

Root cause: finite stamina was the earlier design and its rules, UI copy, and test remain in place after the changed requirement.

Acceptance: sprint remains available throughout a sustained traversal; stamina is always 100, including after sprinting, resting, and crouching. Crouching takes precedence over sprint. Sprint noise/detection and wall collision still work. HUD/menu/README must not tell players that sprint consumes stamina.

### LRT-005 — Pause animation clock

Baseline reproduction (mock DOM): start, hold W, run one frame, press Escape, then render at wall times 2 and 3 seconds. The renderer receives `{time:2,elapsed:0.1,moving:true}` and `{time:3,elapsed:0.1,moving:true}` while paused.

Root cause: `main.js` sends `now/1000` to gameplay rendering while simulation time is stopped. Camera bob and torch movement still use that time and the residual moving flag. The proposed monster gait must not inherit the same problem.

Acceptance: gameplay animation uses the frozen simulation clock during pause and note reading; state and rendered pose do not progress until resumed. The menu backdrop may use real time. Audio pauses and does not produce residual footsteps while paused or on endings.

### LRT-006 — Repeated Escape toggles pause

Baseline reproduction (mock DOM): dispatch a fresh Escape keydown while playing, followed by an Escape keydown with `repeat:true`. Screen changes `playing → pause → playing`.

Root cause: Escape handling toggles the screen before checking `event.repeat`.

Acceptance: holding Escape produces a single pause transition. Repeated Escape events do not resume. A new press or Resume click still resumes. Existing native pointer-lock loss also pauses normal gameplay.

### LRT-007 — Cancelled pointer drag

Baseline reproduction (mock DOM, no pointer-lock support): pointerdown on the canvas at `(0,0)` starts drag; pointercancel occurs; mousemove to `(100,0)` with `buttons:0` changes yaw by `0.2600` radians.

Root cause: fallback dragging is cleared only by window pointerup or screen changes. There is no cancellation/lost-capture handling, and hover movement does not reject `buttons:0`.

Acceptance: cancellation, lost capture, or released buttons end fallback drag; hover alone does not rotate. A fresh held drag still looks around. Escape/blur/visibility loss still clear movement and drag inputs. Touch pad cancellation remains functional.

### LRT-008 — Mirrored wall signage

Baseline reproduction: `qa/evidence/round1-train.png` shows the MAINTENANCE wall label in reverse. The reporter independently viewed the supplied screenshot. For the east-facing camera, screen-right rays increase hitY, then baseline wall sampling flips U and reverses that increase.

Root cause: the camera's right plane is `(-forwardY,+forwardX)`, but the texture-U flip tests use the opposite camera handedness. Current tests flip east-facing side-0 and north-facing side-1 walls. The correct cases for this camera are west-facing side-0 and south-facing side-1 walls.

Acceptance: wall text is readable from all four cardinal facing directions. Train/booth panel signage is not mirrored either. Texture grout and wall occlusion remain intact.

### LRT-009 — Pursuit freezes beside the new booth

Reproduction on the in-progress geometry fix: set elapsed to 30, player to `(9.5,19.8)`, enemy to `(9.5,21.5)`, flashlight on. Keep the player stationary for ten simulated seconds. The player is outside solid geometry, has 0.35 metres of clearance from the booth's y=19.45 edge, and clear sight from the enemy. `findPath` returns an empty path. The enemy stays at `(9.5,21.5)` in chase; the player survives 1.7 metres away.

Root cause: grid navigation rejects the player's cell because its centre `(9.5,19.5)` cannot accommodate the navigation radius. The actual target coordinate is valid and reachable, but no endpoint path is generated.

Acceptance: a visible stationary player at that position is pursued and caught. Check legal points beside the booth and train, including partially obstructed cells. Navigation and capture must retain solid-geometry collision and avoid crossing the booth/train shell. Include the reproduction as a regression check. This issue was discovered by the reporter during independent retest, not by the existing baseline tests.

### LRT-010 — Floating direction cards

Baseline: `sign-platform` sits at `(12.5,20.5)` and `sign-north` at `(14.5,15.5)`. The renderer treats them as camera-facing sprites 1.8 world units wide, not signs attached to station surfaces. Prior `round2-booth-diagonal.png` shows the SERVICE BAY card dominating the foreground; the user reports large directions obscuring their sightline.

Acceptance: remove directions from the HUD sightline and central floating-card pass. Any retained station sign is small enough to read in place, attached to a named wall/structure, remains in its physical orientation as the camera moves, and does not block the aisle or cover the booth/creature. Signs do not become collision obstacles.

### LRT-011 — Walk-through props

Frozen-standalone reproduction: `morgue-cabinet` / Platform intercom is at `(18.5,18.5)` and `isSolid` there is false. Set an isolated player to `(18.5,19.5)` facing north; 36 ordinary 1/60-second forward+sprint ticks move it to y=17.52, straight through the visible intercom.

Root cause: only train and booth have shared world geometry. Kiosk, shelf, crate, and bench objects are pictures with no physical volume.

Acceptance: retained non-pickup props use physical geometry shared by rendering, player/enemy collision, sight, and navigation; their solid bodies cannot be traversed. Objectives and notes remain reachable around them. Removed props are absent from both rendering and collision. Wall-mounted intercoms are anchored and have a bounded solid shell rather than a floor-standing generic TICKETS machine.

### LRT-012 — Random MAINTENANCE doors

Baseline source reproduction: wall type derives from `abs(cellX*7+cellY*13)`. A coordinate-hash style includes a MAINTENANCE sign, so arbitrary surfaces anywhere in the map appear to be maintenance doors. This is independent of room identity and real entrances.

Acceptance: station labels and doors are explicitly located by their actual function. Only the relevant maintenance entrance is labelled MAINTENANCE. Other openings retain their correct room names or remain ordinary station wall. Directional text is readable and orientation-correct.

### LRT-013 — Apparent collision snapping / near-plane pop

Baseline evidence: the intercom traversal above has a maximum per-tick displacement of 0.055 units, exactly normal 3.3-unit/second sprint at 1/60 second. No physical teleport is established by that reproduction. The renderer scales a close billboard dramatically, then skips it when camera-forward depth drops below 0.16. A player can cross its non-solid centre and make the large image vanish suddenly, giving an apparent scene snap.

Acceptance: collision never corrects the player by a remote position jump; each ordinary step stays within its input speed×dt displacement budget. Solid props stop approach before the camera enters their near-plane volume. Close geometry remains rendered and occluded correctly; no large non-pickup billboard disappears simply because the camera crosses its centre. Test frontal, glancing, diagonal, and crouched approaches, including during slow frames.

### LRT-014 — Flat cabinet/crate scenery

Baseline: staff lockers, signal relays, electrical cabinet, crates, benches, service equipment, and platform intercom are decorative sprite objects. The fallback crate texture carries generic LRT / MNT lettering. These remain flat camera-facing pictures even after the prior train/booth correction.

Acceptance: retain only intentional station props. Retained bulky furniture/cabinets/crates have distinct bounded depth, appropriate materials, and matching physical shells; unnecessary scattered cards are removed. Fuse and note pickup sprites may remain small billboards. Near/far props respect per-pixel depth rather than a broad transparent overlay.

### LRT-015 — Monster direction

Baseline: `getEnemyFrame` selects only gait phase, and the renderer uses one frontal articulated shape regardless of `enemy.yaw` or the viewer's bearing. A patrolling creature always looks at the camera even when walking away.

Acceptance: eight discrete heading-relative views distinguish front, rear, and side orientations, derived from actual enemy yaw and viewer position. The same world heading looks consistently different from different camera positions. Articulated gait remains visible and driven by movement, freezes with pause, and stays behind opaque geometry when occluded. Orientation changes must not require or force chase.

### LRT-016 — Bounded pursuit memory and forgetting

Isolated perception reproduction against the frozen standalone: enemy `(3.5,11.5)`, hidden player `(8.5,11.5)` across the x=5 wall, flashlight off, `noise=1`, prior chase/alert=1, searchTimer=7. Call the actual baseline `enemyGoal` with 3,600 ordinary 1/60-second perception ticks. There is no line of sight, but after 60 seconds the enemy is still in search with alert=1, searchTimer=7, and an exact lastKnown player coordinate. This isolates perception; it is not claimed as a 60-second real-browser route or full moving-body simulation.

Root cause: every heard footstep writes the live player coordinate and refreshes the search timer while alert rises. A continuous hidden running player can sustain the lock indefinitely.

Acceptance: after visual contact is broken, pursuit uses the last seen/investigated position for a documented bounded interval, then clears tracking/alert and returns to patrol. Repeated hidden footsteps do not keep an expired chase locked forever or continuously supply exact current coordinates through walls. After reset, an occluded target is not immediately reacquired; visible contact can reacquire normally. Check a hidden continuously running player, a silent hidden player, and return to visibility. Run full escape with active AI to retain playability.

### LRT-017 — Thin-box body overlap

Isolated counterexample: inject only into baseline VM test state a narrow solid box x=18.50…18.55, y=18.30…18.70. For body centre `(18.4,18.5)`, radius=0.18, all four corner probes return free. The nearest box point is 0.10 units from the centre, so the circular body overlaps the box. This does not claim that a particular old-world thin box existed; it demonstrates the actual method fails the thin geometry needed for mounted props.

Acceptance: use a proper body-versus-wall/AABB overlap test; thin geometry and corner contact cannot be missed by four samples. Player movement, enemy movement, path endpoints, and path-edge traversal use compatible clearance. Check the numeric counterexample, diagonally approaching corners, narrow intercom shells, and step displacement bounds. Touching versus overlap should use a consistent tolerance without wall snaps.

## Round history

### Round 0 — Baseline source/tests and independent controls reproduction

- Read `world.js`, `simulation.js`, `renderer.js`, `main.js`, `index.html`, `styles.css`, `README.md`, `build.mjs`, and `server.mjs`; audio API was implemented/reviewed in the earlier build.
- `npm test`: **13 passed, 0 failed**. The finite-stamina test passes the old design and must change for LRT-004.
- Prior regression checks remain present for same-cell enemy capture, hiding, flashlight detection, through-wall noise investigation, objective ordering, and full escape with active AI.
- Mock DOM reproduced LRT-005, LRT-006, and LRT-007 with the exact values above; implementation was not edited by the reporter.
- CODER acknowledged LRT-001–006 and is implementing train/booth geometry, articulated gait, permanent stamina, frozen gameplay animation time, and Escape-repeat protection. LRT-007 was sent after its independent reproduction.
- Root has browser access; PLAYER child reports no enabled browser. Baseline browser screenshots have not yet been supplied to this report.

### Round 0b — Supplied baseline browser evidence

- Root operated the real UI and supplied `qa/evidence/round1-ticket-machine.png` and `qa/evidence/round1-train.png`; PLAYER and BUG REPORTER independently viewed them.
- `round1-ticket-machine.png` confirms LRT-002: a close TICKETS / NO SIGNAL machine fills the view, without a booth counter/window/depth.
- `round1-train.png` remains labelled Ticket Concourse and contains no train in that view. It supports the reported discoverability problem, but does not prove the platform was reached or that the train object was absent. LRT-001 remains bounded accordingly.
- The latter screenshot confirms mirrored MAINTENANCE lettering (LRT-008), sent to CODER.
- Root reports a 6.2-second held Shift+W browser action showing stamina 86.8%, but the game clock still reads 02:17:00. Normal W holds also advance the clock far less than nominal wall duration. Input-tool timing / animation-frame throttling therefore prevents using nominal browser hold duration as sustained-sprint proof. The baseline Node resource test independently establishes stamina drain; revised simulation-time tests are required for unlimited sprint.
- No baseline real-browser walking creature sequence or complete escape has been recorded in this round.

### Round 1a — In-progress source review catches a geometry regression

- Source now contains physical train/booth boxes, collision-aware sight/navigation, travel-driven `enemy.walkCycle`, permanent stamina, simulation-time gameplay rendering, repeated-Escape protection, pointer cancellation/hover guards, and corrected wall-U conditions.
- These source changes are not yet marked passed; browser replay and independent final checks remain pending.
- Reporter ran the LRT-009 reproduction against the current source and obtained: `clearSight:true`, `playerSolid:false`, `pathLength:0`; after ten seconds, `phase:playing`, enemy `(9.5,21.5)`, `state:chase`, distance `1.7`.
- LRT-009 was returned to CODER and coordinator with its actual-coordinate reproduction and acceptance criteria.

### Round 1b — Coherent candidate independently retested

- CODER corrected LRT-009 by connecting legal partial-cell endpoints to safe cell centres and retaining a real-body approach node. The reporter did not modify production implementation.
- Coordinator ran `qa/run-checks.mjs`; `qa/checks.json` records syntax, **18 passing regression tests**, and successful standalone build.
- Reporter independently ran `npm test`: **18 passed, 0 failed**, including twelve seconds of continuous 3.3-unit/second Shift traversal, geometry collision, full escape with active AI, articulated gait state, correct wall orientation, and partial-cell pursuit.
- Reporter saved and executed `qa/reporter-checks.mjs`: **7 independent checks passed**. This runs the actual main-module control handlers in a mocked DOM; verifies pause/note renderer time freezes, repeated Escape, drag cancellation/lost capture/released buttons/fresh drag, and terminal audio input; checks both LRT-009 locations; checks travel-driven gait; and uses encoded texture columns to verify the actual renderer samples left-to-right from all four cardinal directions.
- LRT-009 independent retest confirms both booth `(9.5,19.8)` and train `(4.95,22.5)` endpoints are reachable as starts and goals, and a stationary player is caught within two simulated seconds without the creature entering solid geometry.
- LRT-004–009 passed within those automated/source scopes. LRT-001–003 remain in perceptual replay; no new-build visual acceptance is claimed yet.

### Round 2 — Root-operated browser replay and independent visual acceptance

The reporter directly opened and viewed the supplied images; root performed browser actions, and the PLAYER agent separately reviews the same evidence.

- **LRT-001 passed:** `qa/evidence/round2-train-spawn.png` is ordinary gameplay immediately after Enter. A substantial parked train with windows and doors appears directly in the arrival view. Platform guidance and the train/booth corridor are visible. Discovery no longer requires the failed optional-wing route from the baseline.
- **LRT-002 passed:** `round2-booth-gameplay.png` shows the ordinary-game ticket window, counter, CLOSED notice, and TICKET BOOTH label. `round2-booth-diagonal.png` is explicitly an isolated fixture; its two joined faces establish spatial depth. Geometry collision and all objective routes also pass automated checks.
- **LRT-003 passed:** `round2-monster-a.png` and `round2-monster-b.png` are isolated fixture captures using real `updateGame` movement. The creature advances from y=15.935 to y=16.370; simulation times 30.300/30.600, walkCycle 2.523/5.046, frames 6/12. The reporter sees different opposing arm and leg positions, beyond translation or camera bob. Travel-driven and stopped-simulation gait checks independently pass.
- **LRT-004 passed:** root reports normal Shift+W input on the coherent build kept stamina at 100 and the HUD says RUN UNLIMITED. Normal play reached clock 02:17:03 and stopped physically at the booth front. Twelve-second full-speed simulation traversal independently remains at 100, including beyond the former exhaustion threshold.
- **LRT-005 passed:** root reports the ordinary pause clock remains 02:17:03. Reporter viewed `round2-pause-a.png` and `round2-pause-b.png` showing the same paused screen; these image files are not byte-identical and are not claimed as a pixel-equality test. Independent actual-main-module mocked pause/note tests verify frozen simulation/render time and stopped audio movement.
- **Full objective replay:** `round2-autoplayer-pass.png` and `round2-autoplayer-result.txt` show the browser fixture completing three fuses, generator, exit with active AI: **won, 46.233 simulated seconds, 3/3 fuses, power ON, stamina 100, 2,779 control ticks**. The displayed 0.33 real seconds is accelerated fixture time, not a manually completed 46-second browser run. The final creature is searching/moving. Source review confirms position movement uses `updateGame`, aiming uses the normal relative mouse-look relationship, and objectives use `interact`.
- Root reports no new error/warning logs in ordinary gameplay or fixture. The reporter has no direct browser console access and attributes this observation to root.
- The reporter independently checked that `Platform01.html` contains the exact current bodies of all five game modules and current CSS, avoiding a stale standalone artifact.
- No additional reproducible defect was found in these acceptance replays. LRT-001–009 are passed. The concrete LRT-009 regression discovered during the first fix was corrected and independently retested before this closure.

### Round 4 — Coordinator completion and browser retest

The three helper agents stopped at the account usage limit. Root retained their source edits, finished renderer integration and materials, updated the hearing test to finite approximate investigation, added regression checks, and operated the real browser. No final independent agent review is claimed for this round.

- **LRT-010 passed:** `round4-gameplay.png` shows the ordinary-game HUD with centre startup directions and bottom fuse-location text removed. `round4-sign.png` shows NORTH EXIT attached to its wall. All five thin signs have fixed world faces and wall backing; none obstructs an aisle.
- **LRT-011 passed:** `round4-machine.png` and `round4-machine-side.png` show the same solid machine from two angles. Fixture forward + Shift input moves from `(12.600,23.900)` to `(14.965,23.900)` in one simulated second, stopping outside the x=15.15 face with a 0.18 body margin. A second second advances **0.000 m**. Readouts are saved as `round4-machine-collision-a.txt` / `-b.txt`. Automated tests also cover reachable faces of every retained solid prop.
- **LRT-012 passed:** random wall textures contain no PLATFORM or MAINTENANCE door labels. MAINTENANCE appears once on the actual room sign. `round4-door.png`, `round4-boarded-door.png`, and `round4-planks.png` show damaged glass, nailed wooden boards, and old stacked planks. These are physical scenery placed against walls without blocking objective routes.
- **LRT-013/014/017 passed:** player motion uses small swept steps and full body overlap against walls and prop rectangles, including a deliberately thin counterexample. No snap or coordinate recovery is applied. Retained scenery uses world-space front/side/top surfaces; bulky cabinet/crate/kiosk cards and random LRT/MNT textures are removed. Low furniture covers only its actual pixel rows, preserving the far wall and visible creature above it. `round4-cabinet.png` and the machine/door/boarded/plank images establish physical depth.
- **LRT-015 passed:** movement follows a clear direct path when available and updates heading from actual displacement. Tests cover eight travel directions and actual renderer selection of eight directional gait caches. `round4-creature-front.png`, `-side.png`, and `-back.png` show distinct silhouettes/faces. `round4-creature-walk-a.png` / `-b.png` show opposed limbs at gait frames 3 and 12 after normal updateGame travel, not an unchanged cutout bobbing.
- **LRT-016 passed:** a sighting expires after 2.7 seconds without sight. Hidden noise cannot update its remembered position or refresh this countdown. Sound alone starts a bounded 1.8-second investigation of an approximate nearby point, with a cooldown. Browser readouts `round4-search-before.txt` / `round4-forgotten.txt` show search at 31.000 seconds, then patrol, zero alert, and empty memory at 33.000. `round4-reacquired.txt` shows a visible player causing chase and a fresh sighting at 31.000 seconds in a separately initialised scenario. Continuous hidden-running and fixed sound-target regressions also pass.
- **Full objective replay passed:** `round4-autoplayer-result.txt` / `round4-autoplayer-pass.png` show **won, 46.833 simulated seconds, 3/3 fuses, power ON, stamina 100, 2,815 control ticks**. Creature AI is active and chasing at the finish. The 0.18 real seconds shown is accelerated fixture time, not a manual run duration. The route uses normal movement/sprint and interact rules, with relative camera aiming; position is never teleported by the controller.
- **Ordinary browser controls passed:** the final standalone accepts a 2.5-second Shift+W hold and reaches Platform 01 at clock 02:17:02; retreat and arrow-turn work, then Escape pauses at 02:17:09. The game remains paused for the user. No warning/error console logs were returned for either tab. One observed ordinary-render sample was 12.7 ms; this is not a long-session performance benchmark.
- **Checks:** `npm run qa` passes six module syntax checks, **23 regression tests**, **13 reporter checks**, and the single-file build. The wall-U sampling test isolates walls from the new exit surface; added actual-renderer tests cover low-prop depth and eight-view selection.
- **Final candidate:** `Platform01.html`, **111,922 bytes**, SHA-256 `d500145b01da7d99694b1c48bf9cbc4de7f74e47341495486e2d460515c374e2`. Browser replay uses this candidate. No new reproducible defect remained in these tested scenarios.

### Round 5 — Bench and plank shape correction

The user supplied two ordinary-game screenshots. The first shows a long dark rectangular block where a waiting bench should be. The second shows a tall continuous wooden block where old platform planks should be. Those appearances are reproducible from the previous source: each prop was one solid cuboid with a repeating face texture. These are LRT-018 and LRT-019.

The bench is now built from a thin seat, separated back slats, two front supports, back posts and a low footrail. The centre underside has open space in the rendered geometry. The plank pile is four thin boards with staggered widths, depths and heights. Each part retains a solid footprint, so movement cannot pass through visible material. Distinct wood and metal textures describe the parts. The fixed wall signs and boarded door remain separate scenery.

`npm run qa` passes six syntax checks, **25 regression tests**, **13 reporter checks**, and the standalone build. New tests assert open bench undersides, multiple slats and supports, thin distinct plank boards, walk blocking, and reachability. The full simulated escape test still passes. Current standalone: `Platform01.html`, **114,201 bytes**, SHA-256 `2a264d6824f61f32650638684e8b2aac5ea195b3473e750d21a6f20c2bc55fbb`.

Browser verification was attempted against the current local game but rejected by the browser tool's URL protocol policy, which explicitly prohibited retrying through another browser route. The structural fix and checks are complete; a fresh visual screenshot and playtest are still required before marking LRT-018–019 passed.

### Round 6 — Asset reconstruction and full visual inspection

Root restored the stopped local preview server. The first server process was restricted from accepting local connections; the approved local-server launch made the HTTP fixture and standalone accessible. Root used a fresh HTTP document rather than interacting with the old connection-error document. The round-5 browser limitation is historical and no longer blocks acceptance.

The requested five props and station seating were reviewed from front, oblique/side and close views. The workbench was additionally reviewed while crouching. Root opened every saved screenshot from disk. Evidence: `round6-workbench.png`, `-workbench-side.png` (close front view), `-workbench-crouch.png`, `-planks.png`, `-planks-side.png`, `-booth.png`, `-booth-side.png` (front view), `-power.png`, `-power-side.png`, `-power-on.png`, `-lockers.png`, `-lockers-side.png`, `-bench.png`, and `-bench-side.png`. These are explicitly labelled isolated fixtures, not manual gameplay routes.

Additional browser views cover the train, mounted notice, intercom, exit gate, supply crate, damaged door, boarded door and walking creature. Inspection exposed an incorrect repeated damage texture on thin door edges; it was replaced by an edge material and retested. The maintenance sign was raised above the power cabinet so the cabinet cannot cover its title. The ordinary standalone view `round6-gameplay.png` shows the rebuilt booth and wall-mounted closure notice. Start, turn, crouch and pause controls were exercised; the final game tab remains paused.

The renderer now uses a 2.65 m ceiling, 1.50 m standing eye and 0.95 m crouched eye, with corresponding tall-prop heights. Bench, plank and crate sizes remain physical rather than inheriting the old normalized height. Camera pitch shifts projection by focal length, allowing a useful downward view. Per-pixel wall/prop depth remains intact, both top and bottom planes are filled, translucent booth glass reveals its recess, and sprite lighting changes colors without making the creature see-through.

The power-state fixture deliberately toggles power to compare materials; it is not an objective completion claim. Full objective completion is separately verified by the automated player: **won, 46.833 simulated seconds, 3/3 fuses, power ON, stamina 100, 2,815 control ticks**, with the creature chasing at the finish. Saved as `round6-escape.txt` / `round6-escape.png`. The displayed 0.39 real seconds is accelerated fixture time, not a manual run duration.

`npm run qa` passes six syntax checks, **27 regression tests**, **15 reporter checks**, and the standalone build. New checks cover ceiling clearance, reachable assembled fixtures, raised undersides, low top-plane depth and actual power-state material selection. No warning/error logs were returned for either successful browser tab. One ordinary scene initially sampled 40.4 ms; after removing per-ray slab arrays, culling geometry outside the view and skipping wall-covered floor work, subsequent ordinary-view samples were **26.2 ms and 23.5 ms**. These are spot measurements, not an exhaustive performance benchmark.

Final standalone: `Platform01.html`, **123,541 bytes**, SHA-256 `e3345df8d55c8d834159865c438e596380acb29c01741b5a5a7c7bf632fa2827`. Historical round-4 and round-5 fingerprints remain recorded with their respective evidence. No further reproducible visual issue remained in this inspection scope; other devices, all possible camera/input states and long sessions are not exhaustively verified.

### Round 7 — Adjustable field of view

Added the requested horizontal field-of-view setting to the pause menu: **60°–110°, default 85°**, saved alongside sensitivity and sound settings. Camera plane, focal length and geometry culling all use the selected angle. Changing the slider while paused redraws the view without advancing gameplay.

Root checked the ordinary standalone at both range endpoints and inspected the saved screenshots from disk. The wider view reveals more of the train, booth and surrounding station. After reloading, the pause menu restored the saved 110° selection; it was then returned to 85°. Evidence: `round7-fov60.png`, `round7-fov110.png` and `round7-fov-setting.png`. The game remains paused. Browser warning/error logs were empty.

`npm run qa` passes six syntax checks, **27 regression tests**, **17 reporter checks** and the standalone build. Added checks cover live paused updates, saved selection, invalid-value handling and an actual rendered prop entering/leaving the view at different FOVs. Verification was performed by root; no independent agent sign-off is claimed.

### Round 8 — Rendering lag

The previous renderer recalculated screen-space flashlight falloff for each shaded pixel, allocated ray-column records every frame and continuously redrew frozen pause/note screens. Lighting lookup tables now retain the same beam shape, while wall/prop distance and ambient factors are calculated outside their pixel loops. Ray-column records are reused. Active play targets 60 fps; the menu targets 15 fps. Frozen screens redraw only on a screen/settings/resize change, and hidden documents skip rendering and simulation.

Automatic resolution responds to sustained rendering cost above 14 ms, with a 55% scale floor, a cooldown and a slower recovery threshold. It resizes at the start of the next rendered frame so changing quality does not erase the already-presented canvas. FOV, collision, AI and objective rules are preserved. Three new executable checks cover frozen/hidden rendering, the 60 fps scheduling budget and adaptive-quality hysteresis/bounds.

Root compared the original and optimized renderers in seven isolated browser scenes, each at **681 × 400**, with active flashlight, 10 warm-up frames and 24 measured frames per renderer. Adaptive scaling was excluded from this comparison. Median rendering times in milliseconds:

| Scene | Original | Optimized |
| --- | ---: | ---: |
| Train | 18.8 | 10.0 |
| Booth | 18.1 | 9.7 |
| Power control | 13.4 | 5.9 |
| Workbench | 13.2 | 6.1 |
| Floor/planks | 21.9 | 7.0 |
| Creature | 13.1 | 6.1 |
| Booth at 110° | 16.0 | 8.7 |

These short fixed-camera measurements show approximately 46–68% less rendering time. They are not a guarantee of sustained 60 fps on every device. Six scene comparisons were pixel-identical; the creature scene differed by at most one channel value (out of 255), with mean difference rounding to 0.000. Evidence: `round8-performance.txt`. Reproduce at `/qa/performance.html` using Compare original and optimized renderers; `qa/renderer-before-opt.js` is the retained pre-optimization renderer used only by this fixture.

The rebuilt ordinary standalone was opened with the user's saved 100° FOV. Start, flashlight/clock updates and pause were observed. Native sprint/turn inputs were issued; this brief check does not establish a full manual route or sustained frame rate. One ordinary-view render sampled 9.5 ms at **472 × 400**, scale 1.00. Root inspected `round8-gameplay.png` from disk. Browser warning/error logs were empty, and the game was left paused. `npm run qa` passes six syntax checks, **27 regression tests**, **20 reporter checks**, and the standalone build.

Final standalone: `Platform01.html`, **128,048 bytes**, SHA-256 `5d60f3270e3f4e006df71455b4a7b83a9b49270d2763f47881b9fdfa5c285f13`.

### Round 9 — Close objects and creature lag

The user's follow-up identifies a gap in round 8: its creature was 3 m away, so the expensive large-sprite case was not covered. The round-8 renderer still applied a Canvas brightness filter to hundreds of separate sprite strips. When the monster covered much of the screen, both draw-call count and filter area grew. Nearby props also shaded covered walls/floors and tested geometry that could not cross a particular ray.

Creature/fuse images are now decoded once and composited directly into the frame buffer with actual texture alpha and per-pixel occlusion. Directional views and gait selection remain intact. Opaque geometry renders nearest-first before floors/walls, which skip already-covered pixels. Conservative projected column bins reduce geometry tests. Glass blends after opaque geometry; this also corrects a close-booth ordering defect where a roof underside could overwrite nearer glass because the old sort used a box's side-entry distance rather than its cap's pixel depth.

Root compared the round-8 renderer (`qa/renderer-before-close-opt.js`) with the final renderer at **681 × 400**, 85° FOV, active flashlight, 10 warm-up and 24 measured frames. Unlike round 8, each timed frame finishes with a canvas readback to include pending filtered/GPU work. Adaptive scaling is excluded. Final median times in milliseconds (`round9-performance.txt`):

| Scene | Round 8 | Round 9 |
| --- | ---: | ---: |
| Close booth | 22.6 | 15.9 |
| Close power control | 10.6 | 7.6 |
| Close workbench | 11.5 | 9.4 |
| Close lockers | 17.2 | 8.2 |
| Creature at 3 m | 14.0 | 7.4 |
| Creature at 1.5 m | 21.1 | 8.1 |
| Creature at 0.75 m | 29.7 | 8.9 |
| Creature at 0.4 m | 44.2 | 11.4 |

These fixed-scene measurements show 18–52% less time for nearby objects and 47–74% less for the creature. They do not establish sustained frame rate on every device. Control/workbench/locker comparisons remain pixel-identical. Booth pixels change with corrected glass/cap ordering. Sprite edges use direct texture sampling rather than Canvas strip filtering, so they are slightly sharper; this is not claimed as pixel-identical output.

Root inspected close-booth before/after screenshots and complete creature poses at 3 m, gait phases 0 and 1.57, from disk. The latter are explicitly initialized rendering fixtures, not simulation-driven travel. Evidence: `round9-booth-before.png`, `round9-booth-after.png`, `round9-creature-a.png`, `round9-creature-b.png`. The independent executable travel/gait check still verifies that normal simulation drives the animation. Additional checks verify opaque/transparent sprite pixels without strip draws, all eight rendered walking views, low-prop occlusion, column-culling equivalence near edges/inside boxes, and glass/roof/foreground depth ordering.

`npm run qa` passes six syntax checks, **27 regression tests**, **23 reporter checks** and the standalone build. No warning/error logs were returned for the successful browser fixtures or rebuilt ordinary game. The actual game tab was reloaded, started and left paused with the saved 100° FOV. Verification was performed by root; no independent final agent sign-off is claimed.

Final standalone: `Platform01.html`, **130,037 bytes**, SHA-256 `ba632a8c2f1efe83c3d5a819b8d0acf57aeee49975e26a1a261f220b83df3dfd`. Reproduce the close-range comparison at `/qa/performance-close.html`.

## Round 10 — Longer train and tunnel (2026-10-13)

Replaced the 6.5 m single train box with two 10.8 m carriages, a 0.35 m ribbed connector and four inset wheel assemblies. Total train span is 21.95 m. Side textures add repeated windows and three door sets per carriage; roof and underside now have separate materials. The platform continues south to expose the joint, then narrows into a 15 m tunnel with five structural frames, rails, sleepers, dark concrete and no ceiling lamps. These are world-space surfaces with normal depth occlusion, not a flat tunnel billboard.

Verification by the main agent: six syntax checks, 28 regression tests, 23 reporter checks and standalone build pass. The new regression checks carriage collision, reachable extended platform and tunnel aisle, uninterrupted sight down the tunnel, and its closed outer boundary. Browser fixtures show the long side, connector and tunnel depth; screenshots are `round10-train-tunnel.png`, `round10-carriage-joint.png`, and `round10-tunnel-depth.png` under `qa/evidence/`.

The accelerated browser player completed all three fuses, power restoration and escape with active creature AI: 2,815 control ticks / 46.833 simulated seconds, saved in `qa/evidence/round10-autoplayer.txt`. This is an automated fixture, not a manual full playthrough. The rebuilt 132,275-byte standalone was opened, started and paused at the real spawn with saved 100-degree FOV. Both browser pages returned no warning/error logs. Existing adaptive resolution and direct creature-pixel rendering remain in place; no new sustained-frame-rate benchmark is claimed. Earlier blueprint images describe the previous station layout.

## Round 11 — Subagent optimization (2026-10-14)

Renderer, simulation and QA workers saved optimization changes and reproducible benchmarks. Workers then reached the account usage limit; root completed verification. Final acceptance and bounded measurements are recorded in `qa/round11-performance-review.md`. Six syntax checks, 29 regression tests, 23 reporter checks, standalone build and bundled-script syntax pass. Exact simulation parity covers 21,600 active-AI ticks. Final synthetic renderer timings show 5.9–15.3% less CPU time in nine scenes, with equal synthetic pixel buffers. Browser access was rejected by the browser security policy, so no live FPS or visual acceptance is claimed for this round.

## Round 12 — Camera, floor pickups and station modeling (2026-10-14)

Implemented the eight requested changes. Acceptance, performance and live-browser limits are recorded in `qa/round12-fixes.md`. Seven syntax checks, 36 regression tests, 24 reporter checks, standalone build and bundled-script syntax pass. Offline native-Canvas views establish the physical fuse/paper placement, read-note disappearance, new hand, opposing benches, modeled doors, booth figure and ±80-degree camera views. Live browser verification remains blocked by the browser tool's localhost policy; no browser FPS or intermittent mouse-device reset reproduction is claimed. The old blueprint depicts an earlier layout.

## Round 13 — Wall messages, booth body, grip and materials (2026-10-14)

Replaced repeated wall-message fragments with a fitted IT CAN HEAR YOU surface; rebuilt the rendered booth body with faceted human geometry and a dropped head; redrew the shared hand/torch grip; added distinct workbench materials, hollow boxes and three maintenance lockers; and rebuilt the double exit door with metal panels, frame, hinges and panic bars. Moving the bench 15 cm toward the rear wall opens the front navigation aisle. Existing objective ordering, creature behavior and booth/exit collision remain covered by checks.

Seven syntax checks, **39 regression tests**, **24 reporter checks**, standalone build and bundled-script syntax pass. Native Canvas evidence covers front/oblique booth occlusion, inside body pose, bench materials, hollow box interiors, storage, exit angles and portrait/wide hand proportions. Final native medians at the existing adaptive floor are 7.45 ms for the booth and 8.72 ms for the workbench. These are offline render costs, not browser FPS. Live browser verification remains blocked by the browser tool's localhost security policy. Full evidence and verification limits are in `qa/round13-fixes.md`.

## Round 14 — Reference flashlight grip (2026-10-14)

Replaced the upright torch and drawn grip with an embedded transparent reference-based PNG: horizontal black flashlight, curled right hand and bare forearm entering from the lower-right. It decodes once and uses cached lit/unlit images under one shared movement transform. Eight syntax checks, 40 regression tests, 24 reporter checks, standalone build and bundled-script syntax pass. Offline native Canvas views cover movement, pitch, both light states and portrait/wide framing; mean overlay draw cost is 0.1083–0.1746 ms. Live browser verification remains blocked by the browser tool's localhost policy. Exact generation prompt, asset path, measurements and limits are recorded in `assets/flashlight-hand-prompt.md` and `qa/round14-flashlight.md`.

## Round 15 — Hand and flashlight environment matching (2026-10-15)

Applied muted olive grading, reduced saturation, color steps, stable grain and lower texture resolution to the reference grip. Sixteen cached exposure variants follow nearby lighting, flashlight state, restored power and lamp flicker. The hand fades into deep-tunnel darkness while preserving its alpha and shared movement transform. Eight syntax checks, 40 regression tests, 24 reporter checks, standalone build and bundled-module syntax pass. Native render checks verify source-alpha preservation, lighting response and cell-boundary light sampling. Offline overlay draws averaged 0.0572–0.0701 ms. Live browser verification remains blocked by the localhost security policy. Evidence and limits are in `qa/round15-hand-environment.md`.

## Round 16 — Look controls and hand animation (2026-10-15)

Two agents reproduced input and renderer problems and independently reviewed the fixes. Corrected map-wall mirroring on the first vertical look, inconsistent ceiling/wall lighting, and long train/booth face lighting. Fixed stale pointer/touch state across pause/capture changes while preserving normal fast/coalesced input. Reduced the hand's filter, hid it when the flashlight is off or empty, and added equip, breathing, walking/running, crouch and turn motion under one shared transform. Eight syntax checks, 52 regression tests, 24 reporter checks, standalone build and bundled-module syntax pass. Independent native rendering found no blank/invalid-depth frames and exact full-turn pixel agreement; the largest level/tiny-pitch residual area was 0.182% of a tested frame. Adaptive native render medians ranged 5.971–9.625 ms across four scenes. Browser behavior/FPS remain unverified because localhost browser access is blocked. Complete evidence and limits are in `qa/round16-look-and-hand.md`.

## Walking, shadows and height polish (2026-10-15)

Fixed reversed left/right creature profiles that made lateral travel appear backward. Player gait now follows travelled distance, with gentler strafing bob and a directional hand lean. The creature's visible height is roughly 2.3 metres and all atlas poses are grounded. Flashlight shadows use the current pose's alpha shape, preserving gaps and complete silhouette bounds. Nine syntax checks, 65 regression tests, 24 reporter checks, standalone build and bundled-module syntax pass. Native views and performance costs are recorded in `qa/walk-shadow-polish.md`; live browser play was not inspected. The rebuilt standalone was launched in the default browser at the user's request.

## Repeatable checks and evidence

Historical round 2 standalone: `Platform01.html`, 102,425 bytes, SHA-256 `72865478f381dca8201c962b6646d68f5c927e92d7cd23789deea4e9a5e90f1c`.

### Subsequent round — New user findings, baseline isolated before fixes

- The earlier nine closures are retained as historical, bounded acceptance. The new user findings open LRT-010–017 and supersede the old overall approval for the next candidate.
- Baseline is the unchanged prior standalone with the fingerprint above. Reporter extracted its actual world/simulation wrappers into an isolated VM, avoiding source edits in progress.
- Confirmed LRT-011 intercom pass-through and LRT-013 normal bounded movement values. The reporter does not claim an actual physical teleport from the supplied complaint.
- Confirmed LRT-016 perpetual hidden-noise tracking using the baseline perception function, with its isolation limit stated in the issue.
- Confirmed LRT-017 analytically and against baseline point probes in a deliberately initialised thin-box fixture.
- Shared new IDs and concrete acceptance with the physics/AI coder, renderer coder, and coordinator. Production files remain outside reporter ownership.
- New candidate source, deterministic checks, ordinary-game screenshots, and explicitly labelled fixture evidence are pending before any of these issues can pass.
- Coordinator supplied `qa/evidence/round3-obstructing-sign.png`; reporter opened it from disk. It confirms the centre start-direction text, bottom fuse directions, and ordinary collectible closure note. The large physical direction board is not visible from that particular angle, so board billboarding is separately source-established. No stale first tool display is used as evidence.
- Reporter strengthened the mock DOM to return null for missing HTML IDs, preventing deleted directions from passing while a live handler still references a removed element.

- `node qa/run-checks.mjs` — coordinator syntax/regression/build checks, saved in `qa/checks.json` and `qa/checks.log`.
- `node qa/reporter-checks.mjs` — thirteen reporter checks (retained independent checks plus coordinator additions) covering mocked actual main controls, ending-audio inputs, partial-cell pursuit, travel-driven gait, and actual renderer texture sampling.
- `qa/round-1-playtest.md` / `qa/round-2-playtest.md` — PLAYER observations and route/fixture limits.
- `qa/evidence/round1-*.png` — baseline evidence.
- `qa/evidence/round2-*.png` / `round2-autoplayer-result.txt` — coherent-candidate replay evidence.

## Tested limits

Executable checks use isolated Node/mock state, not live browser input. Round 4 was completed and reviewed by root after the helper usage limit; independent final agent sign-off was unavailable. Root-operated ordinary gameplay establishes train discovery, the booth front, unlimited-run HUD, and pause/resume; separately labelled browser fixtures establish diagonal booth depth, visible creature gait, and accelerated full objective completion with active AI. A complete manual ordinary-game escape is not claimed.

Native pointer-lock event ordering was not exhaustively tested; fallback cancellation and repeat-Escape behavior were independently tested through actual main-module handlers in a mock DOM. Touch devices, cross-browser behavior, perceptual audio quality, long-session memory/frame pacing, and all possible routes/edge positions were not exhaustively verified. The baseline in-app-browser input/frame-throttling limitation remains historical evidence; root reports normal holds advanced the round-4 build as expected after a fresh tab. Round 5 acceptance was deferred; round 6 restored the HTTP preview and completed the bench/plank visual acceptance. The final root review is scoped to the recorded views and checks.
