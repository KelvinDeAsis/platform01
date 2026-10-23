# Round 15 — Hand and flashlight environment matching

> Historical snapshot. Scope reviewed 23 October 2026: descriptions, counts, hashes, and statements labeled “current” or “latest” below apply to the recorded revision only. Use [current implementation](../docs/current-state.md) and [current verification](current-status.md) for today's behavior and evidence. Original results are retained rather than presented as rerun.

Date: 2026-10-15 (Asia/Manila). Completed by the main agent.

The existing reference hand and flashlight now receive the station's muted olive color treatment, reduced saturation, limited color steps and fine fixed grain. The cached overlay resolution is 192 × 173 with nearest-neighbor drawing, bringing its surface detail closer to the software-rendered scene. The reference pose and shared movement transform remain intact.

Sixteen exposure variants are prepared once after the embedded image decodes. Each frame selects one variant from nearby station lighting, flashlight state, power state and the existing lamp flicker. Light-cell values are blended at cell boundaries. Dark tunnel views now dim the hand along with the surroundings; restored power brightens it. Pixel grading, image decoding and Canvas filters are absent from the frame loop. Every cached variant retains the source alpha, so shadowing does not make the hand translucent. The normal vignette and film-grain overlays continue to cover both the scene and the hand.

## Verification

- Eight syntax checks, **40 regression tests**, **24 reporter checks**, standalone build and a separate syntax parse of the bundled module passed.
- The existing cache check now verifies the smaller texture dimensions and all sixteen cached variants. Existing shared-transform checks cover movement and portrait/wide viewports.
- `qa/render-round15.mjs` checks every source/cached alpha value, verifies flashlight and restored-power brightness responses, and checks continuous light-cell sampling. All checks passed.
- Actual native Canvas evidence covers normal light, flashlight off, restored power, running with upward pitch, crouching with downward pitch, tunnel light, dark tunnel, portrait and wide views. The main agent inspected the comparison sheet, the normal/wide/portrait views and the deep-tunnel view. Evidence is under `qa/evidence/round15-*`.
- One-time grading/cache preparation took **28.03 ms** in the final native Canvas run. After ten warm-up draws, 300 measured overlay draws per scene averaged **0.0572–0.0701 ms**, including light lookup and cached image selection. These values measure only the overlay, not the station render or browser FPS. Detailed values are in `qa/evidence/round15-grading-checks.json`.

The browser tool previously rejected localhost access under its security policy. No retry or alternative browser surface was used. The saved images are initialized offline renders; live browser visual acceptance and FPS were not verified.

Standalone: `Platform01.html`, **1,412,428 bytes**, SHA-256 `c74e5e7a54ca5f41d7e9a302b259461928ef7c581e9800e16d2a3b82f96b4a6c`.
