# Round 12 — Camera and station asset fixes, 14 October 2026

> Historical snapshot. Scope reviewed 23 October 2026: descriptions, counts, hashes, and statements labeled “current” or “latest” below apply to the recorded revision only. Use [current implementation](../docs/current-state.md) and [current verification](current-status.md) for today's behavior and evidence. Original results are retained rather than presented as rerun.

## Implementation

1. `camera.js` defines radians, ±80-degree pitch limits, yaw wrapping and the pitched camera basis. Mouse look, keyboard yaw, projection and pitched interaction targeting use these conventions. Level views retain the optimized column renderer. Pitched views project real wall/prop faces with near-plane clipping, perspective-correct textures, row-scanned triangles and depth buffers. Floor/ceiling intersections remain an efficient row pass. Shared triangle edges use one coverage rule so glass does not blend twice.
2. Each fuse is a low physical assembly with a ceramic body, raised ridge, two metal end caps, contact shadow and nearby indicator. The original locations and objective IDs remain. Old camera-facing fuse/note sprites were removed.
3. Input rejects nonfinite mouse deltas, clears stale drag coordinates on pointer-lock changes and avoids requesting pointer lock again while locked. Yaw wrapping preserves heading across the boundary. Reporter tests exercise repeated clockwise/counterclockwise turns, pitch limits, pointer-lock loss, resume and fresh drag input. The original intermittent browser reset could not be reproduced live because browser access is blocked; these specific input failure paths are covered by executable checks.
4. Notes are thin horizontal papers at their existing reachable coordinates. Their nearby floor indicators obey depth occlusion. Related wall notices were removed. Reading hides all matching paper/indicator parts and removes the note from interaction targeting for the remainder of the run.
5. The torch has a gripping thumb, four fingers, palm and sleeve. It shares one transform with the hand during walking/running/crouching, remains visible when switched off and scales for narrow viewports.
6. The waiting benches face each other, with outward backrests, a three-metre clear aisle and open undersides. The original station connections remain reachable.
7. The damaged door uses separate lower/side/header panels around a real opening, plus a frame, handle and hinges. The boarded door uses separate physical boards and a frame. Lower door panels retain collision; overhead frame parts do not block navigation by their footprint alone.
8. The booth has a recessed interior, a usable side entrance and a slumped figure on a chair. Its torso, head, limbs and shoes occupy real depth behind the glass and counter. The roof is overhead scenery rather than a floor-plan blocker.

## Verification

- Seven syntax checks, **36 regression tests**, **24 reporter checks**, standalone build and separate bundled inline-script syntax check passed.
- New checks cover pitch limits, repeated turns, camera projection/target agreement, pickup through an intervening wall, looking away from the power panel, one-time note removal, proximity indicator visibility, physical fuse parts, bench orientation/routes, door collision, booth entrance, complete steep-view pixel coverage at 60/85/110 FOV and indicator occlusion.
- Existing active-creature escape, perception, pursuit forgetting, resource and collision regressions remain passing.
- `qa/render-round12.mjs` generates actual procedural textures and scene pixels using offline native Canvas. Nineteen initialized views cover fuse/paper angles, read-note disappearance, booth/body angles, benches, both door types, close creature and ±80-degree views at three FOV settings. Additional portrait/wide images check the gripping hand. Main agent inspected the saved images from disk.
- Evidence: `qa/evidence/round12-contact-sheet.png`, individual `round12-*.png` views and `round12-offline-timings.json`. The contact sheet is explicitly labelled as offline rendering.

## Performance and limits

The final offline native-Canvas timing run used five warm-up and twelve measured frames per scene. At 640 × 400, median render costs ranged from 7.27 ms for the fuse view to 28.98 ms for the boarded-door oblique view. The new pitched projection is more expensive than level column rendering, especially near detailed geometry. At the existing adaptive resolution floor, 352 × 220 and 100-degree FOV, booth and close-creature medians were 11.30 and 9.24 ms, with observed upper samples 13.20 and 10.79 ms. These are native Canvas render costs, not browser FPS or a sustained-frame-rate guarantee. Texture caching, sprite sampling, navigation caching, opaque/transparency passes and adaptive resolution remain in place.

Browser tool security policy previously rejected localhost access. No workaround or alternative browser surface was used. This round therefore does not claim live pointer-lock, mouse-device behavior, browser screenshots, console cleanliness or browser frame-rate acceptance. `qa/visual-check.html` now includes physical-fuse, booth-body, pitch, FOV, read/collect and full-turn controls for browser reproduction. Its accelerated active-AI player remains available.

Final standalone: `Platform01.html`, **154,092 bytes**, SHA-256 `258b9df088ad850ca07959769b99cac384154da76e3e5a24c073fac3189aef2c`.
