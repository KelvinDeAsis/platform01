# LRT creature: design and animation revision

Current game revision: 2026-10-15. The original bloated screamer remains the base character, with a narrower silhouette, longer legs, hunched shoulders, lowered arms, a tilted head, subdued grey-green skin and a darker mouth cavity. The source GLB and game atlas share the revised rig and materials.

## Geometry and rig

The GLB contains 17,784 triangles, nine mesh parts, seven materials and 23 skin joints. Walk and Idle clips include counter-swing arms, knee flexion, a planted resting stance, breathing, belly movement and head motion. The connected body remains watertight. Normals, tangents, UVs, inverse bind matrices and animation translations agree with the revised proportions. Three embedded 1024-square PNG maps preserve the existing texture detail.

## Game rendering

The game renders cached, depth-tested directional sprites baked from the skinned GLB. It does not load Three.js or animate a 3D mesh during gameplay.

- 12 viewing directions, 16 walking poses and 8 breathing poses: 288 tiles.
- Each tile is 112 x 160; the atlas is 2688 x 1920.
- Decoded RGBA pose buffers occupy 19.69 MiB, plus canvas storage.
- Visible creature height ranges from 2.25 to 2.29 metres across sampled poses.
- Walk cadence advances from actual travel at 0.635 metres per cycle, matching the baked planted-foot travel.
- The creature slows for sharp turns instead of skating sideways at full speed.
- Pausing freezes breathing and locomotion. Shadows use the selected pose silhouette.
- Face art, atlas and metadata are embedded in `creature-asset.js` and bundled into `Platform01.html`.

## Rebuild

`node tools/polish-creature.mjs` deterministically revises the preserved input `artifacts/creature/before-design-polish.glb`. `node tools/bake-game-creature.mjs` rasterizes the current GLB using the offline CPU baker. `node build.mjs` rebuilds the standalone game. No browser or local server is required for this pipeline.

The original sculpt/rig builders remain historical source tools; rerunning them directly replaces the polished GLB with its original proportions.

## Verification

See `qa/creature-polish.md` for the current 69-test result, 24 reporter checks, native scene views and matched render timings. The current GLB passes Khronos validation with zero errors/warnings and passes the independent final-byte topology, normals, tangents, UV and skin checks. The validator lists unused historical accessors and missing buffer-target hints; these are not import errors.

Earlier files in `validation/` include browser evidence for older assets. They do not verify this revision. Live browser playtesting was blocked by the inherited browser-security restriction. Current visual evidence uses native Canvas, and timings measure offline CPU rendering rather than browser FPS.
