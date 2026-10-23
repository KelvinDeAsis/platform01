# Platform 01 cleanup and controls

> Historical snapshot. Scope reviewed 23 October 2026: descriptions, counts, hashes, and statements labeled “current” or “latest” below apply to the recorded revision only. Later booth/line cleanup and the filename/folder update bring the current regression suite to 152. Use [current implementation](../docs/current-state.md) and [current verification](current-status.md) for today's behavior and evidence. Original results are retained rather than presented as rerun.

Implemented the approved cleanup: containment label and its interaction removed; collectible outlines and spare-fuse floor labels removed; scripted crossing shadow removed. Station safety markings, physical pickups and the pursuing creature remain. Station lighting transitions smoothly at startup and is steady thereafter, including evidence pickup and final hunt. Reduced Flicker is no longer a setting; older saved settings remain readable.

The battery is 60% of its previous dimensions, grounded on the counter. Picking it up stores one spare even at full charge. R or mobile Reload consumes one spare for up to 50 percentage points. Full charge, empty inventory, paused screens and repeated keydown events cannot consume a spare. Passive recovery remains. Inventory resets on restart. The generator lever and interaction height are raised together.

Pause settings use keyboard-accessible Graphics, Sounds and Controls tabs, retaining the existing visual theme and persistent preferences. Objective, progress and session actions remain outside the panels. Automatic rendering starts at its existing scale and can climb to 1.15 only with sustained headroom; Low keeps its .6 ceiling and 30 FPS target. Existing overload thresholds remain.

## Verification

- `npm run qa`: 151 regression tests, 30 independent checks, syntax and both standalone builds pass.
- `node qa/platform-update-browser.mjs`: both standalone builds, desktop/mobile progression, battery inventory, persistent settings, retry and offline boots pass with no page errors.
- `node qa/cleanup-browser.mjs`: keyboard repeat protection, simultaneous touch movement/reload, paused input, tabs, keyboard navigation and inventory reset pass. Screenshots cover 1280x720, 390x780 and 667x320.
- `node qa/mobile-immersive-browser.mjs`: four mobile viewport sizes, joystick, multiple pointers, cancellation, fullscreen and reset-screen pass.
- `node qa/deployment-check.mjs`: embedded standalone assets, matching release copies and script parsing pass. No deployment performed.

## Render-cost comparison

Headless Chromium, 1280x720 viewport, 8 warmup renders and 30 measured renders per scene. Fixed scale for comparison; the normal adaptive controller was deliberately bypassed in this benchmark. Raw results: `evidence/cleanup/timings.json`.

| Scene | Before 711x400 median ms | After 711x400 median ms | After 818x460 median ms |
|---|---:|---:|---:|
| Booth | 54.0 | 40.9 | 72.0 |
| Generator | 55.3 | 58.7 | 77.5 |
| Concourse | 18.1 | 19.0 | 26.9 |

These synthetic timings vary and do not establish unchanged device FPS. Higher resolution costs more; none of these fixed full-resolution scenes meets the controller's under-6-ms upscaling threshold. Normal gameplay therefore backs down in this environment. The regression suite verifies the higher ceiling, sustained-headroom gating, overload reduction and unchanged Low limit. Physical phones, thermal behavior and sustained hardware FPS remain unverified.
