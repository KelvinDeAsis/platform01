# Platform 01: curfew opening and environmental records

> Historical snapshot. Scope reviewed 23 October 2026: descriptions, counts, hashes, and statements labeled “current” or “latest” below apply to the recorded revision only. Use [current implementation](../docs/current-state.md) and [current verification](current-status.md) for today's behavior and evidence. Original results are retained rather than presented as rerun.

Implemented 15 October 2026. This supersedes the four-shot multilingual draft recorded in `platform-story.md`.

## Delivered behavior

Play starts a 30-second cinematic made from five six-second views: the curfew work order, evacuation train and tunnel, murdered attendant, north maintenance generator, and sealed entrance. Each shot has English story text and a short fade. The film has pause/resume and skip buttons; Escape pauses it, and hiding the tab pauses it. Restart replays it. Gameplay input, battery use, enemy updates and the 20-second creature grace period stay frozen until the film ends. Camera sway respects reduced-motion preferences. Automatic completion tolerates a rejected pointer-lock request by retaining drag/keyboard look.

The booth remains sealed. Its service door blocks entry. Through the glass, the uniformed body has blood on the chest, head and hands, an irregular dark floor pool, and an extended arm pointing toward the maintenance notice. The radio sits clear of that notice. Read the notice from the concourse to obtain the three fuse locations and the northeast generator-room directions. There is no new required objective or fuse relocation.

The new story dressing consists of censored transit maps, district-name redactions, a curfew order stamped over an old commercial advert, ration and identity documents with a transport tag, luggage marked `ZONE 12`, surveillance photographs, and a restricted containment appendix disguised as a maintenance report. An analog clock is stopped at 02:17. A reel recorder in signal control provides an English supervisor transcript identifying the creature as a former detainee. Its one-time interaction also plays the supervisor's line where local speech is supported.

The core creature asset and its light, movement, noise, search and forgetting behavior are retained. The story distinguishes a creature already roaming inside the sealed station from the perimeter locks released by the emergency circuit. Power restoration names the civil-defence exit and warns that containment locks have released.

## Audio and language

All runtime written and spoken content is English. Ambience combines mains hum, ventilation, muffled rain, water drips, and existing station creaks. English public-address notices rotate with a 25-second cooldown. Near the booth, static accompanies the repeated message: “Containment failure… Platform zero one… seal all exits.” The booth cue has a 21-second cooldown and is also triggered during its intro shot.

Speech uses the browser's locally installed English speech voice. No remote speech service or downloaded voice is requested. A machine without a suitable voice receives captions and the complete supervisor transcript. These are synthesized lines, not prerecorded performances. Mute, zero volume, pause, skip, closing the record, tab hiding and restart cancel owned speech. A supervisor tape may play over its paused transcript screen; normal gameplay remains paused there.

## Verification

- `node qa/run-checks.mjs`: 10 syntax checks, **84 regression tests**, **24 reporter checks**, and the standalone build pass.
- Intro checks exercise actual main-module input and screen flow: frozen simulation, no pointer lock during the film, skip, automatic completion, pause, hidden tabs, restart and collision-safe reachable camera positions.
- Story checks cover the sealed booth, readable mounted notice, all four additional record approaches, one-time reading, transcript/audio event data, English-only announcement rotation, radio cooldown, voice selection and cancellation.
- `qa/export-interior-blueprint.mjs`: **42/42 routes pass**; ordinary simulated inputs collect all three fuses, power the generator and escape in **46.75 seconds**, including **26.75 seconds with active AI**.
- `node qa/curfew-audit.mjs`: **13 native Canvas views / 312 rendering state checks**, with no incomplete frames or invalid camera placements. The state matrix covers FOV 60/85/110, torch off/on, power off/on and standing/crouching. Saved front and oblique booth views preserve depth and occlusion. All changed material previews and scene images were visually inspected.
- Blueprint coverage includes all **543 geometry pieces and 28 meshes** exactly once. Existing callout IDs are now reused by source component, including S23; new props are P53 (recorder), P54 (clock), and P55 (radio). S23's plaque is thin and now stops before the doorway edge.

Native matched CPU medians, 8 warmups and 20 interleaved samples, with the real creature visible in front of the booth:

| Render resolution | Prior draft | Current | Change |
| --- | ---: | ---: | ---: |
| 640 × 400 | 35.766 ms | 37.385 ms | +1.619 ms |
| 352 × 220 | 12.484 ms | 12.901 ms | +0.417 ms |

These are CPU renderer timings, not browser FPS. Textures are generated once and cached. The cutscene renders at 15 Hz while gameplay keeps its existing adaptive rendering budget.

Current live browser playback, responsive DOM appearance and audible voice quality were **not verified** in this revision. The earlier draft's browser report does not establish those results for this build. Native Canvas could not decode the unchanged embedded flashlight PNG; this audit omits hand preparation and uses cinematic/audit views. No torch asset was changed here.

## Outputs

- `Platform01.html`: **5,377,460 bytes**, SHA-256 `9de1218c5fd657ca4d4eebb98b36f2545405734f9aad59b581674297aa7e5404`. Embedded script parses and no project module imports remain; recorded by `qa/curfew-standalone.mjs`.
- `qa/evidence/curfew/comparison.png`: prior draft/current scene comparisons.
- `qa/evidence/curfew/story-materials.png`: cached material preview sheet.
- `qa/evidence/curfew/results.json`: native state checks and measured timings.
- `LRT-map-blueprint.png`, `artifacts/interior-artifact-index.json`, and `.csv`: current scene layout and stable callouts.

The longer storyboard contains concept scenes beyond the delivered opening and records. It does not describe additional implemented cinematics, escalators, scripted cabinet scares or outdoor level geometry.
