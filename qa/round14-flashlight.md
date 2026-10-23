# Round 14 — Reference hand and flashlight

> Historical snapshot. Scope reviewed 23 October 2026: descriptions, counts, hashes, and statements labeled “current” or “latest” below apply to the recorded revision only. Use [current implementation](../docs/current-state.md) and [current verification](current-status.md) for today's behavior and evidence. Original results are retained rather than presented as rerun.

Date: 2026-10-14 (Asia/Manila). Completed by the main agent.

Replaced the upright procedural torch and drawn fingers with a transparent reference-based hand/flashlight overlay. The right hand grips the black cylindrical barrel from above, its thumb supports the underside, the head points diagonally away to the left, and the forearm leaves the lower-right edge. The PNG was produced by the built-in image generation tool; the saved asset and exact prompt are in `assets/flashlight-hand-prompt.md`.

The PNG is embedded in `torch-asset.js` and bundled into `Platform01.html`. Each renderer decodes it once and caches small lit/unlit versions. Rendering draws one cached image under one shared movement transform, keeping the hand and torch connected through walking, running, crouching and camera pitch changes. Asset readiness requests a redraw, including when the game is paused. The flashlight beam, battery, noise/light detection and gameplay rules retain their existing behavior.

## Verification

- Eight syntax checks, **40 regression tests**, **24 reporter checks** and standalone build passed.
- Focused checks cover both light states, one shared hand/torch transform across movement modes and viewport sizes, one embedded-image decode, cache reuse and the asset-ready redraw callback.
- A separate syntax parse of the standalone's embedded module passed; its image data is embedded rather than fetched from an external file.
- Actual native Canvas images were generated for standing, walking, running, crouching, switched-off, portrait and wide views. The main agent inspected the contact sheet and both viewport images. These are initialized offline render fixtures, not browser screenshots.
- Ten warm-up and 300 measured overlay draws per viewport/mode gave mean native Canvas overlay costs of **0.1083–0.1746 ms**. This measures only the cached overlay draw, not station rendering, image-decode latency or browser FPS. Evidence is in `qa/evidence/round14-overlay-timings.json`.
- Evidence: `qa/evidence/round14-contact-sheet.png` and `round14-hand-*.png`.

Live browser verification remains unavailable because the browser tool previously rejected localhost access under its security policy. No retry or alternative browser surface was used.

Final standalone: `Platform01.html`, **1,410,895 bytes**, SHA-256 `a0aa57b0702dd93600565bfab6deed6f69aa81e758f8e65e0b1c21a618d69042`.
