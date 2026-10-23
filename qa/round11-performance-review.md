# Round 11 optimization review — 14 October 2026

> Historical snapshot. Scope reviewed 23 October 2026: descriptions, counts, hashes, and statements labeled “current” or “latest” below apply to the recorded revision only. Use [current implementation](../docs/current-state.md) and [current verification](current-status.md) for today's behavior and evidence. Original results are retained rather than presented as rerun.

The user requested subagents to optimize LRT. Three workers handled renderer optimization, simulation optimization and performance QA. Their edits and benchmark fixtures were saved before the workers hit the account usage limit. The coordinator completed the remaining reporter repair, final benchmark, build and acceptance checks. A completed independent final agent sign-off is not claimed.

## Changes

- Renderer: precomputed nontransparent sprite row bounds, reused horizontal source samples, moved texture scale divisions outside pixel loops, and cached geometry bounds/material keys. Powered materials and test texture replacements retain their correct surface references.
- Simulation: cached static cell occupancy and navigation edges, checked exact map rows and solid bounds before reusing the graph, avoided collision slab arrays and stationary movement sweeps.
- QA: added fixed-resolution interleaved browser and synthetic Node benchmark fixtures. Repaired missing mock Canvas arc support, updated synthetic sprite cache injection, and corrected the low-prop top probe from row 160 to row 315. The old probe sampled the far wall in both saved and optimized renderers; this was not a new rendering failure.

## Final renderer measurements

Source: `evidence/round11-node-performance.json`, generated from the final source using `node qa/performance-round11-node.mjs`. Resolution 711 × 400, FOV 85, 12 warm-up frames and four alternating batches of 12 samples per implementation. These are CPU-only Node measurements with synthetic position-encoded textures and no-op Canvas painting. They exclude real texture rasterization, Canvas overlays, GPU work and browser scheduling, so they do not establish browser FPS.

| Scene | Saved median ms | Optimized median ms | CPU reduction |
|---|---:|---:|---:|
| Spawn | 12.111 | 10.319 | 14.8% |
| Close booth | 25.375 | 23.250 | 8.4% |
| Close lockers | 12.107 | 10.596 | 12.5% |
| Creature 0.75 m | 8.940 | 7.609 | 14.9% |
| Creature 0.4 m | 10.239 | 8.673 | 15.3% |
| Extended train | 10.669 | 9.529 | 10.7% |
| Tunnel approach | 9.786 | 9.051 | 7.5% |
| Tunnel interior | 8.096 | 7.615 | 5.9% |
| Moving creature | 8.562 | 7.351 | 14.1% |

All nine scenes and four moving poses produced equal synthetic pixel buffers. An additional 12 comparisons passed at FOV 60/110, power on/off and partly offscreen close-creature views. This verifies sampling equivalence in the synthetic fixtures, not full visual appearance.

## Simulation measurements

Source: `evidence/round11-simulation-performance.txt`; reproducible with `node qa/simulation-performance-round11.mjs`. Seven repetitions, median, navigation cache warm:

- 441 navigation searches: 1768.61 → 134.43 ms, 92.4% less CPU time.
- 21,600 active AI ticks: 1272.18 → 771.37 ms, 39.4% less CPU time.
- Collision-only microbenchmark was noisy and did not improve; no isolated collision speed claim.

Exact parity passed for 441 routes, 10,000 collision segments and all 21,600 complete game states across three scenarios. Mutation regression covers blocker insertion, in-place bounds edits, solidity toggle, removal and map-row edits.

## Final acceptance and limits

The coordinator ran six module syntax checks, 29 regression tests, 23 reporter checks, standalone build and a separate syntax check of the bundled inline script. All passed. The active-AI escape regression remains passing.

Final `Platform01.html`: 137,153 bytes; SHA-256 `a8bd5bdd275bc82c18afff558b0e28bc42db3fee005fb726c9e47d1fffee550e`.

The browser tool rejected access to the localhost game under its security policy. No alternate browser surface or workaround was attempted. This round has no live-browser timing, screenshot, console, input or appearance acceptance. `/qa/performance-round11.html` remains available as a reproducible browser benchmark fixture. Renderer bounds/material caches assume the station geometry is static after construction, which matches current gameplay; future movable or added scenery requires cache refresh support.
