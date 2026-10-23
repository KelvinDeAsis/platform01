# Platform 01

Open **Platform01.html** to play offline. `Start Game.bat` launches the editable version through the local server.

Folder guide: `assets/` contains media, `docs/` contains the storyboard and station blueprint, `qa/` contains verification scripts and evidence, `tests/` contains regression checks, and `github-public/` contains the hosted build. Temporary files and previous local output are preserved in `artifacts/local-work/`.

Current revision (2026-10-23): collect the three randomized room fuses, install them in the generator panel, pull the separate lever, return to the ticket booth for the cassette in the red evidence pouch, then escape north. The stronger hunt begins only after securing the tape. The widened metal counter supports the radio and an exterior one-use battery (+50 percentage points, capped at 100%). Mobile movement uses a 20% larger joystick with sprint in its outer 10%, bright sprint feedback and an exhaustion state. Pause shows progression, reduced flicker and separate ambience/effects volumes. First-attempt control hints persist locally with a session fallback. 150 regression tests and 30 independent reporter checks pass. Both regenerated standalone builds pass desktop and mobile Chromium emulation. See [update verification](qa/platform-update.md).

Previous release audit (2026-10-17): 108 regression tests, 26 reporter checks, 734 native scene frames and 42 navigation checks passed. Suitable for staging; live browser/device and asset permission checks remain open. See [deployment readiness](qa/deployment-readiness.md). Revision-specific counts and descriptions further below are historical.

During curfew in a decaying European city, a maintenance worker enters a station erased from public maps. The entrance seals behind them. Restoring the emergency circuit opens the evidence compartment and powers the civil-defence exit; recovering the booth tape enables escape. It also releases the station’s perimeter containment locks as well. The creature already roams inside; power risks letting it reach the city.

Play begins with a five-page in-engine introduction, with an five-second minimum per page (25 seconds total): curfew work order, stranded evacuation train, murdered attendant, emergency generator and sealed entrance. Use Next when finished reading each page; the final button enters the station. Pause remains available, and Escape pauses/resumes. Skipping (button or Enter) unlocks only after completing all five pages once. Completion persists in this browser; when storage is unavailable it lasts for the current session. Gameplay time, creature detection, movement and battery use begin after it ends. The sealed booth has a bloodied attendant slumped beside a readable notice identifying all three fuse locations and the northeast generator room.

Ambience includes transformer hum, ventilation, rain, water drips and radio static. There are no voiceovers. The supervisor recorder retains its written transcript; the creature uses embedded breathing and jumpscare recordings with spatial footsteps.

The rooms now contain censored transit maps, curfew stamps over commercial posters, ration/identity documents and transport tags, destination-zone luggage, surveillance photographs, a maintenance report concealing the failed containment programme, an analog clock and a supervisor reel recording identifying the creature as a former detainee. Power restoration announces the release of the perimeter locks. See the [current implementation and verification](qa/curfew-intro.md); the [storyboard](docs/platform-01-storyboard.md) also contains concept scenes beyond this implementation.

All thirteen station areas have room-specific furniture, equipment, signage and wear, with 30 furnishing assemblies. The service-aisle wall pipes/tray were removed, furniture openings corrected and more storage and desk detail added. The full-depth blueprint includes opening-direction arrows and preserved routes. Current verification: **77 tests, 24 reporter checks, 660 native scene-state checks and a complete escape with active AI**. See the [furniture revision report](qa/furniture-revision.md) for comparisons, CPU rendering costs and the live-browser verification limitation.

The creature retains its hunched posture, longer legs, twelve viewing angles, sixteen walk poses, eight breathing poses and cornering slowdown. Earlier evidence is in the [creature revision report](qa/creature-polish.md).

A first-person survival horror game in a sealed European underground station. Find three fuses, restore emergency power, and escape through the north civil-defence exit. The creature patrols, sees light, and investigates noise. Break line of sight: it searches its last sighting for 4 seconds, then forgets you and returns to patrol. Hidden footsteps trigger a brief investigation of an approximate sound location; they cannot sustain pursuit or reveal your exact position.

## Play

Open **Platform01.html** in a desktop browser. The complete game is inside that file; it needs no internet connection, downloads, or installation. Click **Enter the station** to begin.

For the editable project, open **Start Game.bat** on Windows, or run `npm start` and visit **http://127.0.0.1:4178**. The project server requires Node.js. Keep its window open while playing.

## Controls

| Control | Action |
| --- | --- |
| W A S D | Move |
| Mouse | Look |
| E | Collect fuse, read note, activate power, use exit |
| Shift | Sprint for up to eight seconds; footsteps attract the creature |
| Hold C | Crouch; move quietly |
| F | Toggle flashlight; battery recovers while off |
| Esc | Pause / resume |
| Arrow keys | Move forward/backward and turn |

If the browser cannot capture the mouse, **drag the view to look**. On touch screens, use the left joystick to move and swipe the right side to look. RUN toggles sprint while moving; CROUCH toggles crouching. Stopping, crouching, or exhaustion cancels mobile sprint. Stamina refills while not sprinting, taking ten seconds from empty to full. After exhaustion, recover at least 25% and activate sprint again. The pause menu includes MAIN MENU with a confirmation that discards the current run; ending screens return directly. Preferences remain saved. Sensitivity, field of view and volume can be adjusted while paused. Press **Esc → Field of view** to choose 60°–110° (default 85°); the selection saves automatically. Reading a note pauses the game. Switching tabs pauses the game.

## The station

Fuses are in the **staff room**, **signal control**, and **platform maintenance** areas. Bring all three to the generator in the northeast maintenance room. The north gate opens when emergency power is restored. Station notes explain the route and the creature's behavior.

The game includes a live title-screen backdrop, station corridors, a physical train with windows and doors, a glazed ticket booth, rails, fixed wall signs, solid ticket machines and cabinets, broken and boarded doors, old planks, benches, collectible notes, flashlight lighting, limited sprint stamina, a rechargeable battery, an articulated creature with eight directional views, synthesized station audio, and escape/death endings. The graphics use a software raycaster with a deliberate retro horror appearance. Scenery has matching rendered faces and collision boundaries; low props retain the background above them.

Rendering targets 60 fps during play and automatically lowers internal resolution when frames become expensive. It restores detail gradually when performance allows. Paused scenes redraw only when changed, and hidden tabs stop rendering. Lighting calculations and ray buffers are reused to reduce frame cost. Actual frame rate depends on the device and scene.

The platform train consists of two 10.8-metre carriages with a ribbed connector and four wheel assemblies. An extended platform exposes the joint before the rear carriage enters Tunnel 01. Rails, sleepers, repeated structural supports, dark concrete and an unlit ceiling continue into the tunnel. The original station objectives and connections remain in place.

Creature frames are decoded once and blended directly into the view, avoiding filtered canvas draws for every column. Solid objects render before covered floors and walls; ray tests only include objects crossing each screen column. Glass retains its separate transparency pass.

The creature is restored to its original bloated, wide-mouthed design. Its
17,784-triangle GLB includes 23 bones and verified Walk/Idle clips. The game
uses eight directions, twelve rig-baked walk poses and a separate idle pose,
embedded in `creature-asset.js` and `Platform01.html`. Its pixel cache is 9.94 MiB;
gameplay loads no GLB or 3D library. Movement now has a body-sized footprint,
swept collision, acceleration, braking, gradual turning, gravity and ground
contact. Gait follows actual distance travelled and freezes on pause. Contact
and flashlight cast shadows work in level and pitched views. The ticket booth
guard has blood-stained clothing and skin, with an irregular floor pool.
See `assets/creature/README.md` and `qa/restored-monster.md` for verified
specifications, physics scope and rendering details.

Sprite rows now skip transparent margins and reuse texture samples. Station geometry bounds and material keys are cached. Navigation reuses cell and edge checks while detecting changes to walls or solid bounds. Round 11 measured reduced CPU work in isolated benchmarks; details and browser verification limits are recorded in `qa/round11-performance-review.md`.

The station now uses consistent human proportions. The booth has a recessed window and separate counter, lockers have individual numbered doors, and the maintenance workbench has a vice and supports. The generator shows installed fuses, a green indicator and a lowered lever after power restoration. Props have visible tops and undersides where appropriate.

The camera now uses a true pitched projection up to 80 degrees in either direction. Fuses are physical floor assemblies. Readable papers lie flat on the floor and show nearby indicators. N1, N4 and the N8 recorder remain available after reading; other collectible notes disappear. The torch has a gripping hand, waiting benches face each other, doors have separate panels/frames/planks, and a slumped body sits inside the ticket booth. Verification and offline timing results are recorded in `qa/round12-fixes.md`.

The wall warning is now a single readable sign. The booth body uses faceted human geometry behind its glass and counter. The flashlight has a visible curled grip, and the maintenance room has distinct tabletop materials, hollow cardboard boxes and three numbered lockers. The exit has separate metal leaves, a frame and panic bars. Verification, native render views and browser-access limits are recorded in `qa/round13-fixes.md`.

## Project checks

Side-facing creature views now match travel direction. Player strafing uses a quieter vertical bob and directional hand lean. The creature stands roughly 2.3 metres tall, and its grounded pose supplies the flashlight shadow silhouette. Verification and measured render costs are recorded in `qa/walk-shadow-polish.md`.

`npm test` verifies reachability, collision, movement speed, fuse/power/exit ordering, resource limits, enemy pathfinding, hiding, close pursuit, and a full escape with the enemy active.

`npm run check` checks JavaScript syntax. `npm run build` rebuilds the standalone **Platform01.html** after source changes.

No runtime dependencies or external asset downloads. Source modules: `camera.js` (angles and projection), `world.js` (station), `simulation.js` (rules and AI), `renderer.js` (first-person view), `torch-asset.js` (embedded reference hand/flashlight), `audio.js` (sound), `main.js` (input and interface). The reference grip, cache checks and offline render views are recorded in `qa/round14-flashlight.md`.

The hand and torch use the station's muted olive palette and coarse, grainy rendering. Their cached shading follows nearby light, flashlight state and restored power. Environment-matching verification and offline views are recorded in `qa/round15-hand-environment.md`.

The hand has a gentler color treatment and animated equip, breathing, movement and turning poses. Switching off the flashlight or exhausting its battery hides both hand and torch. Vertical look now preserves wall texture direction and station lighting; input cleanup prevents stale drag/touch movement after pause or capture loss. Two-agent investigation and final checks are recorded in `qa/round16-look-and-hand.md`.

## Automated player and bug reports

With the local server running, open **http://127.0.0.1:4178/qa/visual-check.html** and click **Run automated escape**. The player starts at the real spawn, navigates using mouse-look and movement inputs, collects three fuses, restores power, and uses the north gate. Creature AI stays active. Simulation runs faster for testing; the page labels simulated and real time separately.

The same page has isolated train, booth, machine, locker, workbench, power-control, damaged-door, waiting-bench, loose-plank, wall-sign, mounted-notice, and creature views. **Next asset angle**, **Crouch view**, and **Power state on / off** inspect scenery. **Run forward 1 s** checks prop collision using normal Shift movement. Creature heading controls check its eight views; pursuit controls show memory expiring and sight reacquisition. These are clearly labelled test scenarios, separate from normal gameplay.

`npm run qa` checks module syntax, regression tests, independent reporter checks, and the standalone build. Results are saved in `qa/checks.json` and `qa/checks.log`.

The requested player → reporter → coder → reporter loop and its evidence are recorded in `qa/WORKFLOW.md`, `qa/BUG_REPORT.md`, and the round playtest reports. The final report states which issues passed and the limits of verification. The helpers reached the usage limit during the latest round; the main agent completed the saved edits and verified the final result. The automated player and checks remain reusable local tools.

Default gameplay FOV is 100 degrees; saved preferences are retained. Mobile RUNNING feedback indicates actual sprint, and RECOVER indicates exhaustion. Double-tap zoom is suppressed while menus remain scrollable. On iPhone browsers without fullscreen support, use Share → Add to Home Screen → Open as Web App → Add, then launch the Home Screen icon for app mode.

Mobile Pause settings include Reset Screen to restore browser zoom and redraw the game without reloading or changing progress or FOV. If a browser retains its zoom, the game displays manual zoom-out instructions.
