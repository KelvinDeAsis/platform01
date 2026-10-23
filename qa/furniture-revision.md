# Furniture orientation and additional interiors — 2026-10-15

> Historical snapshot. Scope reviewed 23 October 2026: descriptions, counts, hashes, and statements labeled “current” or “latest” below apply to the recorded revision only. Use [current implementation](../docs/current-state.md) and [current verification](current-status.md) for today's behavior and evidence. Original results are retained rather than presented as rerun.

Removed the two long wall pipes, overhead cable tray and obsolete utility label in the supplied screenshot's service-aisle area. Rebuilt the standalone game and refreshed the as-built blueprint, which now shows arrows for furniture openings.

## Orientation corrections

The furniture helpers originally gave every upright chair a southern-facing seat, inferred shelf openings from footprint shape and only generated east/south cabinet fronts. This left some fronts pointing into walls or away from their working surfaces.

- Security and signal-control chairs now face north toward their desks/consoles.
- Ticket-stock shelves open north into the office, with their closed back against the southern wall.
- Signal equipment rack opens west into the room.
- Waiting and platform bins face north toward their approach areas.
- Refrigerator faces north, avoiding the cramped gap beside the break table.
- Cabinet generation supports all four directions, and opening directions are recorded on furnishing groups.

Front-access checks exposed a previously inaccessible workshop shelf. The workbench and its tabletop props moved 0.30m toward the back wall to leave a full metre in front. The existing workshop crate moved to the southwest side of the bench. Both body sizes can now reach the shelf front. New service storage was placed farther south after an initial trial position obstructed the narrow concourse doorway; the final position preserves that route.

## Added detail

Four new furnishing assemblies: electrical-spares cabinet, ticket-office operator chair, lost-property stand and service-aisle storage. Added keyboard, desk drawers, physical key hooks/tags, security wall diagram, hanging staff coat, divided cash tray, cleaning bottle and service shift board. Total furnishing assemblies: **30**. Geometry boxes increased from **469 to 523**; existing cached materials and renderer culling are reused. No dynamic lights or animated screens were added.

## Verification

- Ten syntax checks, **77 regression tests**, **24 reporter checks**, standalone build and embedded-module parse: passed.
- New checks confirm screenshot props are absent, chair backrests align with northern desks, shelf backs face the correct wall and all **17 cabinet/shelf fronts** are reachable with both 0.18m and 0.40m body radii.
- All **42 objective/room approach checks** pass.
- Full escape through normal movement and interactions succeeds in **46.75 simulated seconds**, with AI active for 26.75 seconds. Three fuses, power and exit behavior remain intact.
- **660 native Canvas scene-state checks** pass across 22 viewpoints: FOV 60/85/110, torch/power on and off, standing/crouched, and steep up/down views.
- Reviewed 66 saved close/oblique/corner images, including explicit front views of the corrected shelves and rack, new storage, and the cleared screenshot wall.

Live browser play remains unverified under the earlier browser-security restriction. These are offline renders, deterministic simulation and reporter checks; no alternative browser or endpoint was used to bypass that restriction.

## Matched native rendering cost

Saved pre-revision world/renderer versus revised world/renderer; same initialized scene, creature and flashlight, FOV 85, pitch -0.13. Eight warm-ups followed by 24 interleaved samples per variant. CPU milliseconds, not browser FPS.

| Scene | Internal resolution | Before median | After median |
| --- | --- | ---: | ---: |
| Security | 640 x 400 | 52.766 | 53.289 |
| Security | 352 x 220 | 19.867 | 19.589 |
| Workshop | 640 x 400 | 55.688 | 53.338 |
| Workshop | 352 x 220 | 20.320 | 21.221 |
| Signal control | 640 x 400 | 59.541 | 62.403 |
| Signal control | 352 x 220 | 23.609 | 24.147 |

The largest measured increase is 2.862ms in the full-resolution signal scene. Results do not establish live-browser frame rate or guarantee absence of lag.

## Files

- Game: `Platform01.html`.
- Updated blueprint: `LRT-map-blueprint.png`, with opening-direction arrows.
- Native evidence, comparisons and measurements: `qa/evidence/furniture-revision/`.
- Previous furnished version preserved under `artifacts/interior-orientation-before/`.
- Re-run comparison with `LRT_QA_BASELINE=artifacts/interior-orientation-before` and `LRT_QA_EVIDENCE=qa/evidence/furniture-revision`, then `node qa/interiors-audit.mjs`.

Standalone: **5,351,972 bytes**. SHA-256: `3ba1b5a6acc46200dd94f48b1e24505e67a89630eca7f4136ba1bf415e9ec8da`.
