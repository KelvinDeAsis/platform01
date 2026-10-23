# Platform 01 — opening story and booth scene

> Historical snapshot. Scope reviewed 23 October 2026: descriptions, counts, hashes, and statements labeled “current” or “latest” below apply to the recorded revision only. Use [current implementation](../docs/current-state.md) and [current verification](current-status.md) for today's behavior and evidence. Original results are retained rather than presented as rerun.

Historical verification of the initial four-shot draft. The current five-shot, English-only implementation and additional environmental records supersede this draft; see [curfew-intro.md](curfew-intro.md). Browser results below apply to that earlier build.

The current canon follows the maintenance worker sent during curfew. The old waking-up opening is removed from the storyboard. The worker is trapped when the entrance seals. The creature already roams the station; the emergency circuit releases the perimeter locks and makes escape into the city possible. This explains the radio’s containment order without implying that restoring power creates the first monster encounter.

## Delivered

- Four seven-second camera shots after Play: dispatch, evacuation train, sealed entrance, assignment. There is no creature reveal in the cutscene.
- Pause/resume, skip, restart, keyboard controls and mobile layout. Inactive tabs pause the intro. Simulation time, AI and battery stay frozen until play begins.
- Electrical hum at 50 Hz, ventilation and intermittent water drips. Public-address messages rotate English, German and French, with captions. Local browser speech voices are used where available. Missing language voices fall back to captions; speech availability and pronunciation depend on the installed voices. These are not studio recordings.
- The booth radio repeats “Containment failure… Platform zero one… seal all exits.” near the attendant, with a cooldown to prevent overlapping repetitions.
- Sealed booth service door, visible bloodied attendant, pointing index finger, and mounted maintenance notice on the glass. The notice is readable from the concourse and identifies the three fuses plus the northeast generator room. Its placement leaves the attendant’s face visible.
- The former wall warning is replaced by a torn family poster reading “ORDER IS SAFETY”. Runtime signs, title, HUD and note branding use Platform 01 / Civil Transit.

## Evidence

`qa/checks.json`: 81 regression tests and 24 independent reporter checks passed, plus syntax and standalone build. The new tests exercise the real main-module state flow and check intro simulation freezing, automatic completion, replay, tab pause, booth access, mounted notice targeting, announcement rotation and radio cooldown.

`qa/evidence/platform-story-browser.json`: Chrome verified Play → intro, all four shots, pause/resume, skip, automatic completion, restart, mobile layout and cold offline start, with no JavaScript page errors. QA-only instrumentation is applied to an in-memory HTML copy; it is absent from the delivered game.

Screenshots in `qa/evidence/`:

- `platform-intro-dispatch.png`
- `platform-intro-mobile.png`
- `platform-booth-notice.png`
- `platform-order-poster.png`

Speech messages, language selection, captions and timing were checked in automated tests. A human listening review of every installed speech voice was not performed. The city escape and perimeter-lock consequences are narrative framing; the playable map remains the underground station.
