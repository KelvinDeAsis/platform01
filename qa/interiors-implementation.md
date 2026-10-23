# LRT room interiors — implemented 2026-10-15

> Historical snapshot. Scope reviewed 23 October 2026: descriptions, counts, hashes, and statements labeled “current” or “latest” below apply to the recorded revision only. Use [current implementation](../docs/current-state.md) and [current verification](current-status.md) for today's behavior and evidence. Original results are retained rather than presented as rerun.

Implemented the approved room plan across all thirteen areas, including the longer platform and southern tunnel. The new `interiors.js` module generates static furniture geometry, room equipment, wall displays and infrastructure in metres. `world.js` installs these after legacy prop scaling; `build.mjs` embeds the module into the standalone game.

## Delivered design

- Staff: kitchenette with recessed sink, cabinet doors and handles, refrigerator, break table, upright and fallen chairs, cubbies, roster and hooks.
- Security: desk with separate monitor housings and stands, radio, operator chair, cabinet and key-register board.
- Maintenance/workshop: parts shelves, cylindrical cable reel, workshop storage and safety board around the existing bench and tools.
- Ticket office: desk, receipt printer, ledger and stock storage.
- Waiting: dark vending machine, bin, luggage, departures board and faded advertisement; original facing benches retained.
- Signal control: sloping physical console, operator chair, rack, line diagram and control-room board.
- Concourse/booth: short queue rail, information board and counter receipt tray. Original corpse, glass, counter, booth entrance and train preserved.
- Platform: timetable case, first-aid cabinet, speaker, safety markings and bin on the widened extension.
- Platform service: maintenance cart, cleaning supplies, shelf and recessed utility sink.
- Service aisle, main concourse, exit and tunnel: wall pipes, cable tray, shallow labels, two-sided overhead directions, exit conduit/markings and flush tunnel bands. No new floor clutter in the main spine or narrow train-side strips.
- Irregular translucent damp patches preserve the underlying floor pattern. Materials, displays, wear and grain are generated once and cached.

The final layout has 26 furniture assemblies rather than 25: a second staff chair makes the break area usable alongside the fallen chair. The queue rail was shortened from 1.5m to 1.0m within its approved area after the existing booth-approach regression exposed a conflict. No objective, doorway, map cell, note text, creature parameter or player-control setting was changed.

Furniture uses conservative collision envelopes matching its physical footprint. Separate tops, legs, backs, shelves, cases and handles retain visible gaps and depth; table undersides are not rendered as solid blocks. Wall and ceiling details do not add floor colliders. Overhead sign bottoms are at 2.38m, above the 2.30m creature.

## Verification

- Ten game/module/build syntax checks: passed.
- 75 regression tests, including six new interior checks: passed.
- 24 reporter checks: passed.
- Standalone build and embedded-module syntax: passed; no external module imports remain.
- All 42 player/creature route and approach checks: passed using the installed geometry.
- Automated escape using normal movement and interactions: won in **46.75 simulated seconds**, three fuses collected, power restored, north exit used. Creature AI was active for **26.75 seconds**. No teleporting, disabled AI or resource edits.
- Native Canvas matrix: **450 completed frames**, covering fifteen room/area viewpoints at FOV 60/85/110, flashlight on/off, power on/off, standing/crouched, plus up/down 80-degree views. No incomplete output frames or invalid camera positions were detected.
- Inspected saved approach, close, oblique and corner views across all areas, plus light/power comparison sheets. Inspected the final kitchenette, signal console and updated full-depth blueprint.
- A focused mathematical regression checks that fixture corners visible at pitch/FOV limits cannot be discarded by the new frustum culling.

Live browser play remains **unverified** because of the earlier browser-security block. No alternative browser or endpoint was used to bypass it. Native Canvas imagery, simulation and mock reporter checks do not establish browser FPS or perceptual acceptance on every device.

## Rendering cost

Comparison uses the saved pre-interior world and renderer versus the installed world and renderer, in the same native Canvas process. Each sample has the real creature and flashlight visible, pitch -0.13 radians, FOV 85. Eight warm-up frames, then 24 interleaved renders per variant; table shows median CPU milliseconds, not browser FPS.

| Scene | Internal resolution | Before | After | Difference |
| --- | --- | ---: | ---: | ---: |
| Security | 640 x 400 | 55.274 | 55.881 | +0.607 |
| Security | 352 x 220 | 18.629 | 18.063 | -0.566 |
| Workshop | 640 x 400 | 55.554 | 55.693 | +0.139 |
| Workshop | 352 x 220 | 19.353 | 18.184 | -1.169 |
| Signal control | 640 x 400 | 54.695 | 57.736 | +3.041 |
| Signal control | 352 x 220 | 19.212 | 21.073 | +1.861 |

Additional detail has a measurable cost, greatest in the close signal-console scene. Pitch-aware sphere culling skips off-screen boxes and meshes before constructing triangles. Existing cached textures, row bounds and adaptive resolution remain active. There are no added dynamic lights, animated screens, per-frame texture generation or changes to the creature atlas.

Geometry boxes increased from 225 to 469, including 26 non-rendered furniture collision envelopes. Static curved/sloping meshes handle the reel, control panel and damp stains.

## Artifacts and reproduction

- Playable: `Platform01.html`.
- Updated as-built blueprint: `LRT-map-blueprint.png`; copy in `artifacts/LRT-map-blueprint.png`.
- Full before/after comparison: `qa/evidence/interiors/comparison.png`.
- Three angle-review sheets and lighting review: `qa/evidence/interiors/`.
- Measurements: `qa/evidence/interiors/results.json`; build fingerprint: `standalone.json` in the same folder.
- Actual furniture bounds, routes and escape record: `artifacts/interior-as-built.json`.
- Original world, renderer, standalone and blueprint preserved in `artifacts/interiors-before/`.

Run `node qa/run-checks.mjs` for the complete regression/build sequence. Run `node qa/interiors-audit.mjs` for the native comparison (requires the preserved baseline and bundled Canvas). `node qa/export-interior-blueprint.mjs` exports the current routes/geometry; bundled Python `qa/draw-blueprint.py` generates and installs the updated blueprint.

Standalone: **5,350,010 bytes**. SHA-256: `99863210ad512e1ed46abe2b12641102b8eeb0409f2197634afab0cd930cfaaa`.
