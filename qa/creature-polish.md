# Creature design and animation revision — 2026-10-15

> Historical snapshot. Scope reviewed 23 October 2026: descriptions, counts, hashes, and statements labeled “current” or “latest” below apply to the recorded revision only. Use [current implementation](../docs/current-state.md) and [current verification](current-status.md) for today's behavior and evidence. Original results are retained rather than presented as rerun.

The request was to play LRT and fix the creature's overall design and animations. Live browser operation was not performed: an earlier browser security restriction blocks game access. No alternate browser, endpoint or automation route was used to bypass it. Current evidence is source inspection, actual simulation tests and offline native Canvas renders.

## Changes

- Revised the existing skinned character: narrower body, longer legs, hunched upper body, lowered arms, tilted head, grey-green skin, darker mouth and restrained eye material.
- Updated vertex positions, normals, tangents, bind matrices and animation translations together. Original GLB: `artifacts/creature/before-design-polish.glb`.
- Replaced eight directions / twelve walk frames / one idle frame with twelve directions / sixteen walk frames / eight breathing frames. All 288 poses are cached; no mesh deformation runs during gameplay.
- Idle keeps bent, planted legs instead of snapping to straight bind-pose knees. Both clips share the hunch and arm posture.
- Matched locomotion cadence to baked stance travel: 0.635 metres per cycle. Route turns ease speed while the torso rotates, limiting sideways skating. Existing collision, navigation and omnidirectional movement remain active.
- Breathing uses simulation time and freezes with pause, death and victory. Walking uses actual distance. Shadows use the selected pose's alpha silhouette.
- The canonical atlas build now uses an offline CPU triangle baker.

## Verification

- Nine game syntax checks, 69 regression tests, 24 independent reporter checks and standalone build: passed.
- All three model build scripts parse. Embedded standalone module syntax: passed.
- Khronos GLB validation: zero errors and warnings. Historical unused accessors and vertex-buffer target hints remain informational.
- Independent GLB byte inspection: one watertight connected body, zero boundary/nonmanifold edges, zero degenerate UV triangles; normals, tangents, skin weights, embedded maps and clips passed.
- All 288 tiles have transparent side margins. Visible height ranges from 2.2525 to 2.285625 metres; every pose uses the shared floor anchor and stays below the ceiling.
- Focused checks cover every direction/frame, distinct breathing poses, loop boundaries, pause freezing, bounded turning, stride agreement and the existing collision and full escape regressions.
- Inspected front, three-quarter, profile, back, flashlight-off and idle scene renders, plus sixteen walk and eight idle poses.

The initial turn test used an invalid chase fixture with no retained sighting; it was corrected to include lastSeen and a live search timer. The initial hunched model fell below the intended height; display scale was corrected rather than relaxing the height test. The topology checker needed bundled Python 3.12; system Python 3.13 could not load the existing binary mesh dependencies.

## Measured render cost

Same process, scene and renderer, original versus revised atlas. Twelve warm-up renders then forty interleaved samples per variant. These are offline CPU times, not browser FPS.

| Internal size | Pitch | Original median | Revised median |
| --- | ---: | ---: | ---: |
| 640 x 400 | 0 | 20.630 ms | 21.297 ms |
| 640 x 400 | 0.2 rad | 32.105 ms | 32.643 ms |
| 352 x 220 | 0 | 6.659 ms | 6.571 ms |
| 352 x 220 | 0.2 rad | 10.708 ms | 12.018 ms |

Largest measured increase: 1.31 ms. The decoded RGBA pose cache increased from 9.94 to 19.69 MiB, plus canvas storage. Existing row bounds, texture caching and adaptive resolution remain active. This does not establish browser performance or absence of lag.

Evidence: `qa/evidence/creature-polish-scenes.png`, `creature-polish-gait.png`, individual scene PNGs and `creature-polish-results.json`. Historical browser evidence applies to older revisions.

Standalone: 5,326,843 bytes. SHA-256: `c9913ad3a4ac35a175801a3cfc4075e0f8e2ab6ae56a953e6123797fc59965a5`.
