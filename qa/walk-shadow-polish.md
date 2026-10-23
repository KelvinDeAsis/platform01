# Walking, shadows and taller creature

> Historical snapshot. Scope reviewed 23 October 2026: descriptions, counts, hashes, and statements labeled “current” or “latest” below apply to the recorded revision only. Use [current implementation](../docs/current-state.md) and [current verification](current-status.md) for today's behavior and evidence. Original results are retained rather than presented as rerun.

Date: 2026-10-15 (Asia/Manila).

## Changes

- Corrected the handedness of directional creature view selection. The atlas camera rotates in the opposite direction from world yaw. The old selection swapped left/right profiles, so a creature moving across the screen faced backward. Front/back selection, the existing rigged walk frames, distance-driven gait, acceleration, pathfinding and pursuit behavior remain intact.
- Player walking now uses actual travelled distance for gait phase. Strafing has 55% less vertical bob, a modest directional hand lean and eased motion. Stopping against a wall stops the gait; diagonal movement retains normal speed and the same stride rate. Pausing freezes the motion state.
- Increased the sprite's world height from 2.0 to 2.5 metres while retaining its width. Transparent image margins make its visible body roughly 2.3 metres tall, matching the updated body-height setting and fitting below the 2.65-metre ceiling. Each pose is grounded from its actual opaque bottom row, 3 mm above the floor. The footfall spacing remains unchanged because horizontal scale and the authored stride remain unchanged.
- Flashlight cast shadows now sample the current pose's alpha silhouette, including limb gaps and head/arm shape. Four alpha samples soften edges; the receiver must lie behind the creature. The short ambient contact shadow is smaller, and shadow bounds cover the complete sprite width/height. Shadow pose, size and grounding use the same selected frame as the visible body. Existing direct-light-only cast shading and transparent-scene occlusion remain in place.

The original creature atlas, rig and appearance are retained. The metadata and future bake settings now carry the taller game size; no browser or GLB rebake was required.

## Verification

- Nine syntax checks, **65 regression tests**, **24 reporter checks**, standalone build and a separate parse of the embedded module passed.
- Four focused checks cover side-facing direction, travelled-distance strafing/stopped gait, alpha-shaped cast shadows, and all 104 taller atlas poses resting on the floor below the ceiling.
- Existing active-creature escape, extended patrol, collision, footprint navigation, animation, FOV and camera continuity checks remain passing.
- `qa/walk-shadow-polish.mjs` saved baseline/final native Canvas views for the front, side, downward look, flashlight off, rear and a six-frame side-gait sheet. The main agent inspected the final images. Data and images are `qa/evidence/walk-{baseline,final}-*`.
- In the controlled side view, all twelve final walk poses have a measured bottom at 0.003 metres. Player strafing and forward walking each travelled 0.925 metres over 0.5 seconds; measured sideways bob is less than half the forward bob in the sampled pose.

## Performance and launch limits

Final native Canvas render medians in the controlled creature scene were **16.287 ms level / 24.142 ms pitched at 640 × 400**, and **5.798 ms level / 8.724 ms pitched at 352 × 220**. Baseline medians were 11.822 / 21.363 ms and 3.896 / 7.386 ms respectively. The larger creature and pose-shaped soft shadows add CPU work. Existing adaptive resolution, decoded sprite caches and projected shadow bounds remain enabled. These costs are initialized native renders, not browser FPS.

The user requested a launch after these edits. The final standalone was rebuilt and launched through Windows in the default browser. Live play, physical mouse input and browser FPS were not inspected in this round; the earlier browser-tool security restriction was not bypassed for verification.

Standalone: `Platform01.html`, **3,760,713 bytes**, SHA-256 `8cdc5b27c21bfe0958c7cdf420c60194bc4be9986a20abb84ac42a279f65326a`.
