# Round 13 — Wall text, booth body and station materials

> Historical snapshot. Scope reviewed 23 October 2026: descriptions, counts, hashes, and statements labeled “current” or “latest” below apply to the recorded revision only. Use [current implementation](../docs/current-state.md) and [current verification](current-status.md) for today's behavior and evidence. Original results are retained rather than presented as rerun.

Date: 2026-10-14 (Asia/Manila). Verification completed by the main agent.

## Changes

- Replaced repeated wall-message fragments with one fixed, readable surface: **IT CAN HEAR YOU**. Direction signs fit their text to their physical proportions.
- Replaced the booth's rendered block figure with cached, faceted body geometry: tapered limbs, curved torso, hands, shoes and a head dropped forward. The figure occupies the booth interior. Both level and pitched rendering use scene depth; the counter hides its legs, opaque walls hide the figure, and the glass blends over it. The existing booth collision and side entrance remain usable.
- Redrew the flashlight grip with a palm, wrist, sleeve, thumb and four curled fingers. Hand and torch share one movement transform. The anchor and size keep the grip visible in portrait and wide viewports.
- Added distinct wood, steel, cloth and cardboard materials to the workbench. Added a hollow tabletop box, two hollow floor boxes and three numbered maintenance lockers. Cardboard labels appear on exterior faces. Tall locker textures use their actual proportions rather than stretching a square texture.
- Moved the workbench 15 cm toward the rear wall to leave a navigable front aisle. Body collision and navigation checks cover the bench approaches, storage, booth entrance and all objective routes.
- Rebuilt the exit as two separate metal leaves with a coherent frame, hinges, panic bars and a fitted EXIT sign. The centre seam still blocks player movement; the existing powered-exit interaction remains intact.

The three-fuse sequence, camera limits, FOV control, creature perception, navigation caching, texture caching and adaptive resolution remain covered by passing regressions.

## Verification

- Seven module/build syntax checks passed.
- **39 regression tests** and **24 reporter checks** passed, including the complete escape with active creature AI.
- The standalone build and a separate syntax check of its embedded module passed.
- New focused checks verify reachable storage/bench approaches, unobstructed objective routes, exit collision, body mesh bounds, actual body/glass/counter render sampling, and the shared hand/torch transform across movement modes and viewport sizes.
- `qa/render-round13.mjs` generated 17 initialized scene views plus portrait and wide grip views using actual procedural textures and the native Canvas renderer. The main agent inspected the wall, body through glass, body from inside, booth side/wall occlusion, workbench from two approaches, open box interiors, locker fronts, exit from two angles, and both grip viewport images.
- Saved evidence: `qa/evidence/round13-contact-sheet.png`, individual `round13-*.png` images and `round13-offline-timings.json`.

## Measured render costs and limits

The final offline native-Canvas run used five warm-up and ten measured frames per scene. These measurements exclude browser input, browser presentation and sustained play.

| Initialized view | Internal resolution | Median render time | Highest measured sample |
| --- | --- | ---: | ---: |
| Wall message | 640 × 400 | 5.65 ms | 7.23 ms |
| Booth front | 640 × 400 | 20.26 ms | 24.55 ms |
| Booth pitched | 640 × 400 | 24.23 ms | 33.67 ms |
| Workbench | 640 × 400 | 29.20 ms | 32.57 ms |
| Workshop storage | 640 × 400 | 29.29 ms | 31.09 ms |
| Exit oblique | 640 × 400 | 36.74 ms | 38.68 ms |
| Booth at adaptive floor | 352 × 220 | 7.45 ms | 11.46 ms |
| Workbench at adaptive floor | 352 × 220 | 8.72 ms | 11.88 ms |

Detailed pitched views remain more expensive than level column rendering. The existing adaptive resolution mechanism remains enabled. No browser FPS or guaranteed 60 fps result is claimed.

The browser tool's security policy previously rejected localhost access. No retry, workaround or alternative browser surface was used. Live browser screenshots, pointer-lock behavior, console output, movement continuity on a physical mouse and live frame rate could not be verified in this round. Native render images and executable control checks are explicitly separate evidence.

Final standalone: `Platform01.html`, **165,724 bytes**, SHA-256 `2ad9634c503a6ef853fe698a1984b12130a971354fdb459367af349c84522b09`.
