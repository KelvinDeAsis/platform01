# Platform 01: rendered lore opening

> Historical snapshot. Scope reviewed 23 October 2026: descriptions, counts, hashes, and statements labeled “current” or “latest” below apply to the recorded revision only. Use [current implementation](../docs/current-state.md) and [current verification](current-status.md) for today's behavior and evidence. Original results are retained rather than presented as rerun.

The Play button starts five scenes rendered from the game's world. Each requires at least five seconds before Next becomes available; pages remain visible until the player advances. The generated opening photograph is no longer referenced or embedded in the standalone game.

1. Curfew / maintenance order: establishes the player's role and the station erased from public maps.
2. Evacuation train: establishes the failed departure and abandoned luggage.
3. Attendant booth: establishes the murder, silent radio and maintenance notice.
4. Emergency circuit: identifies the three fuse locations and north civil-defence exit.
5. Containment: establishes the danger of opening the exit and containment locks together.

English captions, station ambience and static carry the story. No voiceover is used. Pause, inactive-tab pause and restart remain available. Skip unlocks only after all five pages are completed once and persists locally, with an in-session fallback if storage is unavailable. Player movement, enemy AI, detection, battery and simulation time stay frozen until gameplay begins.

Cinematic framing uses 70-degree FOV and a small eased pan without camera translation. Reduced-motion mode removes the pan. Gameplay restores the saved FOV. The opening uses the existing 15 FPS menu render budget and no bitmap scene backgrounds.

Verification: `node qa/run-checks.mjs`, `node qa/curfew-standalone.mjs`, and `node qa/render-cinematic-examples.mjs`. The last command writes native Canvas evidence to `qa/evidence/intro-lore`; it does not verify browser layout or audio listening. Browser verification is separate.
