# Round 16 — Look controls and flashlight motion

> Historical snapshot. Scope reviewed 23 October 2026: descriptions, counts, hashes, and statements labeled “current” or “latest” below apply to the recorded revision only. Use [current implementation](../docs/current-state.md) and [current verification](current-status.md) for today's behavior and evidence. Original results are retained rather than presented as rerun.

Date: 2026-10-15 (Asia/Manila).

Two agents investigated independently: `look_controls` handled input reproduction/fixes and reviewed the hand animation; `camera_reporter` reproduced rendering discontinuities, added checks, and rechecked the renderer after fixes. The main agent implemented renderer and hand changes, inspected saved views and ran the final combined checks.

## Fixed behavior

- Vertical looking previously changed to a renderer with reversed map-wall U coordinates. Cracks and other wall details flipped horizontally on the first small vertical movement. Both rendering paths now agree on wall orientation.
- Ceiling lamps and wall lighting previously used different light calculations in the two paths. Ceiling emission and open-side wall light sampling now agree. Long train and booth faces are split at light-cell boundaries once and cached, preserving full-face texture coordinates and local brightness. This avoids expensive per-pixel world-light lookups.
- Input cleanup now handles pause, capture loss and late mouse-lock acquisition. Dragging follows the active primary pointer; touch look clears stale capture state. Non-finite values and coordinate jumps beyond two full viewport dimensions are rejected. Ordinary fast movement remains immediate: tests preserve a 600-pixel coalesced drag and an 800-pixel first locked packet on a wide viewport. Synthetic 10,000-pixel jumps are rejected. No small fixed input cutoff is used.
- The hand has less desaturation, a weaker green cast, finer color steps and lighter grain. Its scene-light response remains enabled.
- Both the hand and flashlight disappear immediately when the flashlight is off or its battery is empty.
- Equipping raises and settles the hand. Idle breathing, eased walking/running sway, a lower sprint/crouch pose and modest turn/pitch inertia share one transform. Turning across the yaw boundary does not kick the hand. Animation follows the game clock and freezes during pause or note reading.

The original FOV range, ±80-degree pitch, three-fuse objective, collision, creature behavior and existing adaptive-resolution/caching optimizations remain covered by passing regressions.

## Verification

- Eight syntax checks, **52 regression tests**, **24 reporter checks**, standalone build and a separate parse of the bundled module passed.
- New focused coverage includes seven actual main-handler input checks, four rendering continuity checks and one hand-motion check. Existing hand tests now enforce immediate off-state hiding.
- The independent native Canvas audit covers four scenes, 60/85/110-degree FOV, level and tiny positive/negative pitch, normal upward pitch, both 80-degree limits and yaw plus a full revolution. All sixty measured pitch cases retained fully opaque pixels and finite positive depth. Every full-revolution comparison produced identical scene pixels.
- At 85-degree FOV, moving from level to a tiny positive pitch previously changed 44,574 concourse pixels by more than 12 channel values; the final result changes 60 pixels. The mean maximum-channel difference fell from 7.4151 to 0.0101. Remaining differences above that threshold covered at most 0.182% of a tested frame, chiefly silhouette/texture sampling at subpixel boundaries. This is a bounded continuity check, not a claim of perfect equality at different camera pitches.
- Independent before/after images are `qa/evidence/round16-baseline-*` and `round16-complete-*`. Audit data is `round16-camera-baseline.json` and `round16-camera-complete.json`; reproduce with `node qa/round16-camera-audit.mjs <label>`.
- The main agent inspected final concourse and spawn level/tiny-pitch pairs, the hand motion contact sheet, and portrait/wide hand views. `qa/round16-hand-check.mjs` verifies identical off-state/empty-battery images and records equip, running, crouching and re-equip poses. Evidence is `qa/evidence/round16-hand-*`.

## Measured costs and limits

At the existing adaptive floor of 352 × 220 and 0.4-radian pitch, independent native Canvas median scene-render costs were **9.625 ms spawn, 9.325 ms booth, 6.647 ms workbench and 5.971 ms concourse**. Near-level pitched rendering at 640 × 400 still costs roughly 18–34 ms across the tested views. The fast level path remains in place. The final hand fixture measured a mean cached-overlay cost of 0.0495 ms over 300 draws, excluding station rendering.

These are initialized offline measurements, not browser FPS. The browser tool previously rejected localhost access under its security policy; no retry or alternative surface was used. Physical mouse behavior, live browser frame pacing and live visual acceptance remain unverified. The agents found no remaining concrete projection failure in the tested scenarios.

Standalone: `Platform01.html`, **1,416,896 bytes**, SHA-256 `7914429957bd41d30b76605b04ab13e07b416d11f9a8660285d8b2fea63baf3b`.
