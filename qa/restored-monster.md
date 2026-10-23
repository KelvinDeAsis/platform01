# Restored monster, walking, physics, shadows and guard blood

> Historical snapshot. Scope reviewed 23 October 2026: descriptions, counts, hashes, and statements labeled “current” or “latest” below apply to the recorded revision only. Use [current implementation](../docs/current-state.md) and [current verification](current-status.md) for today's behavior and evidence. Original results are retained rather than presented as rerun.

The original bloated monster is restored from the saved procedural source.
The photograph face is replaced by the original modeled gape, teeth, tongue,
claws, amber eyes, pale damaged skin and torn black clothes. Previous files
are preserved under `artifacts/before-physics/`.

## Implementation

- `tools/build-creature.py` restores and reduces the original body topology.
- `tools/rig-creature.py` adds 23 glTF joints, skin weights and Walk/Idle clips.
- `assets/creature/inspect.html` renders PBR self-shadows and real skeleton poses.
- `tools/bake-game-creature.mjs` bakes eight views and twelve walk poses plus idle.
- `simulation.js` supplies footprint collision, acceleration/braking, gradual
  turning, gravity, player separation and distance-driven gait.
- `world.js` caches navigation separately for each body radius and adds the
  noncolliding guard blood pool mesh.
- `renderer.js` selects idle/walk frames and projects simplified body cast
  shadows and contact shading onto the scene; it textures blood on the guard.

## Verification

`qa/checks.json`: 61 tests and 24 independent reporter checks passed; source
syntax and standalone build passed. Tests include full escape, all patrol
connections at 0.40 m footprint radius, thin blockers, independent radius
caches, contact separation, grounded movement, acceleration, gait distance,
a 160-second patrol, shadow direction and actual blood texture pixels.

`artifacts/creature/export-validation.json`: final GLB contains 17,784 triangles,
three 1024 x 1024 maps, one 23-joint skin and two clips. No external texture
references, UV degenerates, body boundary/nonmanifold edges, cameras or lights.
`gltf-validation.json`: zero errors and zero warnings.

`deformation-validation.json`: 64 actual Chrome skinning samples, finite
vertices, bind-pose error 0.000000127 m, stance-ankle error 0.0000000335 m,
minimum animated vertex height 0.02831 m. Analytical IK is checked separately.
The body is connected after welding material UV boundaries. Hair and clothing
are intentionally open; the rig is authored for these clips rather than
universal retargeting or articulated rigid-body simulation.

`qa/evidence/creature-browser-validation.json`: movement, pause/resume, frozen
gait, directional/close/pitched views, death screen, guard blood, floor pool,
ground shadow, mobile viewport and cold offline load passed. No JavaScript
errors, failed requests or runtime GLB/Three.js requests were observed.

The CPU render benchmark measures isolated native Canvas rendering at 640 x
400. With the restored monster and shadows, medians were 15.78 ms level and
29.72 ms pitched. Earlier narrow-asset medians were 7.98 ms and 19.55 ms in the
same audit. Shadows add work; adaptive resolution remains active. These are
not browser frame-rate guarantees. The 104-tile decoded atlas occupies
9.94 MiB; the current game remains an offline Canvas renderer.

Screenshots: `guard-front.png`, `guard-pool.png`, `monster-ground-shadow.png`,
and `creature-browser-{front,walk,side,back,pitch,close,off,mobile,death}.png`
under `qa/evidence/`.
