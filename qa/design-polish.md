# Material design pass — 2026-10-22

> Historical snapshot. Scope reviewed 23 October 2026: descriptions, counts, hashes, and statements labeled “current” or “latest” below apply to the recorded revision only. Use [current implementation](../docs/current-state.md) and [current verification](current-status.md) for today's behavior and evidence. Original results are retained rather than presented as rerun.

The station's existing cached textures now have warmer cream/green tiles, softer grout and cracks, tile variation and damp runoff, worn metal edges, stitched upholstery, scratched worktops, separate counter materials, analog gauges and clearer enamel room labels. No generated images or runtime dependencies were added.

Changes are confined to three texture-generation routines and a direct-write path for fully opaque triangle pixels in `renderer.js`. Glass and partial-alpha creature pixels retain blending. `main.js`, `world.js`, `simulation.js`, collision, geometry, pickups, creature behavior, camera input and adaptive resolution are unchanged. Textures retain their original dimensions; there are 391 prop/sign surfaces (138,550,912 bytes) and five wall textures (327,680 bytes), the same as baseline commit `80ed12b`. No additional lights, mesh faces, render passes or per-frame texture generation were introduced.

## Verification

- `npm run qa`: 125 regression tests, 30 reporter checks, all syntax checks and standalone build passed.
- `node qa/deployment-check.mjs`: passed; release copies match and the embedded script parses.
- `git diff --check`: passed.
- New material-cache regression checks opacity, visible surface variation, immutable cached pixels and zero new canvas allocations when changing pitch/power after warmup.
- New raster regression covers opaque/partial/zero alpha, glass opacity, lit/unlit and emissive pixels, and depth occlusion. The optimized raster also matches the old raster byte-for-byte in 16 full native scene frames using the same updated materials.
- Native Canvas before/after scene comparisons cover arrival, booth, waiting area, workbench, a service wall, lockers, creature and tunnel at 640×400 and 384×240. Actual embedded hand and creature pixels were used. Native Canvas required removing non-pixel PNG provenance chunks from the hand in the benchmark only; the game asset is unchanged.

## Performance evidence

Final native tests alternated six batches of eight frames per renderer after 12 warmup frames. The mean of eight scene medians was 28.590 → 28.426 ms at full resolution and 9.520 → 9.459 ms at low resolution. A single initialization measured 601.28 → 653.14 ms; this is not a startup distribution. Raw measurements: [final native results](evidence/design-polish/native-final.json). Raster implementation swaps for pixel comparisons happen after all timings to preserve JIT warmup.

Browser tests include synchronous canvas readback and use fixed scenes, resolution, time, flashlight and creature pose. Separate baseline/current renderer instances showed small differences in both directions, including a slower full-resolution waiting view. Those initial results are retained in [first run](evidence/design-polish/browser-first-run.txt) and [larger sample](evidence/design-polish/browser-second-run.txt).

The [isolated material comparison](evidence/design-polish/browser-shared-materials.txt) used one warmed renderer with material-cache swaps. A slower full-resolution waiting view remained, so the final change also removes destination reads and alpha multiplication for opaque triangle pixels.

Final browser results use 64 frames per renderer per scene in alternating batches after warmup. Times are scene medians in milliseconds; [raw table](evidence/design-polish/browser-final.txt).

| Scene | 640×400 before | After | 384×240 before | After |
| --- | ---: | ---: | ---: | ---: |
| Arrival | 24.30 | 24.80 | 11.00 | 11.40 |
| Waiting area | 33.80 | 33.40 | 14.50 | 15.30 |
| Workbench | 42.90 | 40.60 | 18.20 | 16.90 |
| Close creature | 39.80 | 36.70 | 14.30 | 13.90 |
| Mean of scene medians | 35.20 | 33.88 | 14.50 | 14.38 |

Overall browser render cost improved approximately 3.8% at full resolution and 0.9% at low resolution. Individual scene differences include small increases; this does not establish zero variance or a universal speedup.

Browser visual inspection covered the waiting area, signal console, north-exit sign and booth. Glass/body/counter layering remains coherent; no warnings or errors were captured by the comparison page's browser log.

The rebuilt standalone also passed title → Play → intro skip → gameplay → pause in the local browser. Fuses, battery and stamina initialized correctly. No warnings or errors were captured in that smoke test; the updated preview was left paused.

These are rendering-cost measurements, not a promise of 60 FPS on every device. Physical low-spec phones, long thermal runs and sustained full-game FPS are not measured. The existing 60 FPS ceiling and automatic quality scaling remain in place. Release artifacts are rebuilt in both `Platform01.html` and `github-public/index.html`; production publication uses the Git-connected `main` branch.

## Appearance

[Before/after comparison](evidence/design-polish/comparison.png)

[Browser console view](evidence/design-polish/browser-console.png)
