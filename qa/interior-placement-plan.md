# LRT interior placement plan

> Historical snapshot. Scope reviewed 23 October 2026: descriptions, counts, hashes, and statements labeled “current” or “latest” below apply to the recorded revision only. Use [current implementation](../docs/current-state.md) and [current verification](current-status.md) for today's behavior and evidence. Original results are retained rather than presented as rerun.

Approved and implemented on 2026-10-15. Original placement specification is retained below; final adjustments and verification are in [interiors-implementation.md](interiors-implementation.md). The blueprint is now located at [docs/LRT-map-blueprint.png](../docs/LRT-map-blueprint.png); consult `world.js` and `interiors.js` for exact current geometry and objectives.

Source map: 29 x 48m. Existing blueprint: 29 x 27m. This plan includes the extension. Player radius 0.18m; creature radius 0.40m.

## Area design

### 01 — Staff room

Interrupted break; worn wood, faded cream appliances, scattered personal belongings.

Duty roster and coat hooks on the partition; cups on the table, one fallen chair within the furniture group; fuse remains isolated from clutter.

Lighting: Reuse ambient light; one proposed weak static kitchenette pool, subject to timing review.

Preserved route: Security doorway at (6.5,5.5) to fuse (3.5,2.5); leave the centre and doorway clear.

### 02 — Security

Abandoned surveillance post; charcoal equipment and muted green cabinets.

Two dark monitor housings, radio and incident folders on desk; shallow wall key board. Retain existing east lockers.

Lighting: Existing security light; tiny static standby indicator, no animated screens.

Preserved route: Main entrance (12.5,4.5) to staff doorway (6.5,5.5); retain a central turning space.

### 03 — Maintenance / workshop

Electrical repair workspace; rusted steel, cable insulation and stained worktops.

Spare parts on shelving, cable reel near south wall; shallow pegboard above existing workbench. Retain tools, empty boxes and lockers.

Lighting: Existing maintenance source; restrained static power-status indicators.

Preserved route: Keep (16.5,4.5), workshop doorway (21.5,5.5), bench frontage and generator approach (26.5,2.5) open.

### 04 — Ticket office

Back-office accounting area; ledgers, ticket stock and interrupted paperwork.

Receipt printer and cash tray on desk, ledger storage at south wall; distinguish from public booth.

Lighting: Dim static desk-side accent, no flickering light added in first pass.

Preserved route: Preserve creature spawn (3.5,11.5), its departure to doorway (5.5,13.5), and warning-note access.

### 05 — Waiting area

Public waiting room; faded advertisements, abandoned luggage and scuffed tile.

Timetable and poster frames against walls; luggage in southwest corner. Retain facing benches and open undersides.

Lighting: Existing room spill; vending display remains dark.

Preserved route: Keep aisle between opposing benches and passage between ticket-office doorway and main concourse.

### 06 — Signal control

Rail operations equipment; dark control surfaces, oxidised metal and aged labels.

Sloped console, physical switches, restrained status lamps and wall line diagram; cable trays lead to equipment.

Lighting: Existing signal light; no monitor video or additional dynamic sources.

Preserved route: Preserve main doorway (16.5,12.5), inner opening (25.5,12.5), and second fuse (26.5,10.5).

### 07 — Ticket concourse / booth

Public fare area with abandoned staffed booth.

One short queue rail with routes around both ends, wall information board, receipt tray on existing booth counter. Keep slumped body and entrance intact.

Lighting: Existing concourse and booth sources; preserve glass transparency and counter occlusion.

Preserved route: Do not obstruct spawn (10.8,23.4), patrol point (9.5,22.5), station note, booth side entrance, or central concourse connection.

### 08 — Platform 01 / extension

Rail platform, not a bus bay; repeated station fixtures and a long clear view of the train.

Platform signs, timetable cases, speakers, safety line and emergency equipment; one bin on widened platform, no new freestanding furniture in narrow tunnel.

Lighting: Reuse platform light; tunnel remains dark.

Preserved route: Preserve clear east-side platform and existing side clearances beside both carriages.

### 09 — Platform service

Utility bay; cleaning supplies, old equipment and a stained sink.

Compact maintenance cart, east-wall shelf and south-wall sink; small containers remain on shelves.

Lighting: Existing blue-green service-room source.

Preserved route: Preserve opening (22.5,22.5), bench approach and fuse (25.5,24.5).

### 10 — Service aisle

Exposed infrastructure; damp wall bases, pipes and electrical labels.

Wall-adjacent pipes and ceiling cable tray only; localized stains stay shallow, with no floor obstacles.

Lighting: Reuse existing spill; no new pulsing sources.

Preserved route: Retain full existing floor width from (16.5,21.5) to (22.5,22.5).

### 11 — Main concourse

Consistent station wayfinding and readable escape circulation.

Three overhead signs at y=8.5,16.5,20; bottoms at least 2.38m, tops below 2.65m ceiling. Shallow wall map and ceiling fixtures.

Lighting: Reuse existing light positions and baked lightmap.

Preserved route: No new floor furniture in x=13..16; keep branch mouths at y=4,12,21 clear.

### 12 — North exit

Clearly identifiable emergency exit; aged evacuation markings and robust hardware.

Existing gate receives conduit, wall emergency fixture and worn floor markings. Keep panic bars and gate faces coherent.

Lighting: Reuse current exit and power-state response.

Preserved route: No floor additions in exit bay; final gate approach remains open.

### 13 — Southern tunnel

Repeating railway infrastructure fading into darkness.

Flush structural bands, rail continuation, cable runs and shallow service-recess treatment. No narrowing of existing train-side passages.

Lighting: Retain dark tunnel falloff; no new lights revealing its distant end.

Preserved route: Protect existing usable side strips; no new solid supports between train and wall.

## Proposed major furniture footprints

Envelopes are conservative collision footprints for planning; final furniture will have physical supports, gaps, sides and tops. Heights are in metres. High wall and ceiling fixtures are listed above and are not floor obstacles.

| ID | Area | Furniture | X range | Y range | Height |
| --- | --- | --- | --- | --- | --- |
| A1 | 01 | Kitchen counter | 1.15–1.80 | 1.30–3.70 | 0.90 |
| A2 | 01 | Refrigerator | 1.15–1.85 | 6.30–7.35 | 1.75 |
| A3 | 01 | Break table | 2.35–4.45 | 6.30–7.15 | 0.76 |
| A4 | 01 | Chair group | 2.35–3.00 | 5.55–6.00 | 0.85 |
| A5 | 01 | Employee cubbies | 4.45–5.80 | 1.15–1.60 | 1.65 |
| B1 | 02 | Security desk | 7.30–9.75 | 1.30–2.05 | 0.76 |
| B2 | 02 | Operator chair | 8.20–8.80 | 2.30–2.90 | 0.95 |
| B3 | 02 | Filing cabinet | 7.20–7.85 | 6.00–7.40 | 1.25 |
| C1 | 03 | Parts shelf | 17.20–19.50 | 3.10–3.65 | 1.80 |
| C2 | 03 | Cable reel | 25.00–25.65 | 4.10–4.75 | 0.65 |
| C3 | 03 | Workshop shelf | 27.05–27.70 | 7.05–7.80 | 1.65 |
| D1 | 04 | Ticket office desk | 1.20–2.90 | 9.25–10.00 | 0.76 |
| D2 | 04 | Ledger cabinet | 1.20–1.80 | 12.00–13.25 | 1.35 |
| D3 | 04 | Ticket stock shelves | 3.20–4.65 | 15.20–15.75 | 1.65 |
| E1 | 05 | Vending machine | 10.90–11.60 | 9.30–10.15 | 1.85 |
| E2 | 05 | Waiting room bin | 10.80–11.40 | 14.90–15.50 | 0.75 |
| E3 | 05 | Luggage group | 6.30–6.90 | 14.80–15.45 | 0.50 |
| F1 | 06 | Control console | 23.15–24.90 | 9.25–9.95 | 1.10 |
| F2 | 06 | Control chair | 23.80–24.35 | 10.25–10.80 | 0.90 |
| F3 | 06 | Equipment rack | 27.10–27.70 | 13.40–14.80 | 1.90 |
| G1 | 07 | Queue rail | 8.00–9.50 | 20.50–20.58 | 1.00 |
| H1 | 08 | Extension bin | 7.90–8.45 | 30.20–30.75 | 0.75 |
| I1 | 09 | Maintenance cart | 26.30–27.15 | 18.50–19.20 | 0.90 |
| I2 | 09 | Utility shelf | 27.20–27.80 | 21.70–23.40 | 1.75 |
| I3 | 09 | Utility sink | 23.15–24.25 | 25.15–25.75 | 0.90 |

## Clearance and route audit

42/42 proposed anchor/approach checks passed using the current navigation code in memory, with both body radii. This verifies proposed conservative envelopes, not final render geometry.

Main circulation should retain at least 1.3m clear width where the existing room permits. Existing one-cell doorways are preserved rather than claiming wider clearances. Keep at least 0.65m free around fuse centres and preserve direct pickup sightlines. New clutter stays within furniture groups.

## Implementation sequence after approval

1. Add major furnishings in staff, security and ticket office; verify clearance before adding detail.
2. Add maintenance, signal and platform-service equipment using shared cached materials.
3. Add waiting/concourse/platform furnishings and shallow signage; retain existing benches, train, booth body and doors.
4. Add localized wear, wall services and tunnel repetition without narrowing passageways.
5. Verify each area from entrances, corners, close/oblique and crouched/steep views, at FOV 60/85/110, flashlight on/off and power on/off.
6. Run syntax, regression, reporter and standalone checks; verify all objectives, pursuit routes and full escape. Compare dense-room rendering with the current build using matched scenes.
7. Rebuild standalone and update the official blueprint only after implementation. Deliver before/after evidence and measured costs.

## Performance and verification limits

Reuse material atlases and existing light sources. Proposed desk/kitchen accents are static and may be omitted if they add measurable cost without useful visibility. No per-frame texture generation, animated screens or additional real-time shadow lights. Group small props into static assemblies, and retain renderer culling and adaptive resolution.

Browser security previously blocked live play. If still blocked at implementation time, report that limitation and distinguish native render checks and deterministic simulation from browser play. Do not use a different browser/endpoint to bypass the restriction.

Approval checkpoint comes from the pasted request: “Then implement and verify the approved plan.” This artifact completes the reviewable planning stage.
