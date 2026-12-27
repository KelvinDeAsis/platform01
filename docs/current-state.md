# Current implementation

Reviewed 23 October 2026 against the source at `d9df172` (documentation updates follow that commit). Hiding places and noise makers were added on 28 December 2026. This is the current behavior reference. Historical reports and concept images do not override it.

## Gameplay and station cleanup

- Three room fuses, with three candidates each: 27 possible complete layouts. Consecutive attempts avoid repeating the complete layout. Room assignments, collision checks, and reachable routes remain intact.
- Progression: recover three → install → pull lever → finish startup → collect booth cassette → north exit. Power alone cannot complete the run. Tape pickup is immediate and does not open a transcript or pause gameplay.
- Tape collection starts the final hunt: hearing ×1.2, visual alert buildup ×1.25, pursuit memory 6 seconds instead of 4, investigation 3.5 seconds instead of 2.5, pursuit route refresh 0.2 seconds instead of 0.3. Maximum chase speed remains 3.21875 world units/second, below the player's 3.3 sprint.
- Removed: floating containment label and its Read interaction; collectible yellow outlines and SPARE FUSE floor labels; scripted crossing shadow and trigger; floor drag marks; remaining floating containment scratches beside the booth. Floor tile seams, rails, and station safety markings remain.
- Lighting has one smooth generator startup transition, then stays steady. No tape-pickup dimming or hunt fluctuations. Direction and exit signs no longer use distracting emissive glow. Reduced Flicker is absent from settings.
- The booth maintenance notice sits to the right of the evidence compartment so the closed/open compartment does not cover it. Its interaction target follows the moved notice. The radio is supported on the metal counter assembly.
- The generator lever is raised with its interaction target at height 1.42. Installation visibly fills the three sockets and shows READY before lever activation.
- Player-facing instructions use “flashlight.” Internal legacy names such as `torch-asset.js` remain valid identifiers.

## Hiding places and noise makers

| Rule | Implemented behavior |
| --- | --- |
| Lockers | 13 can be entered: three in the staff room, three in maintenance, and one each by the generator, in the waiting area, on the concourse; two in signal control; two in platform service |
| Entering | Refused while the creature can see the player, using the same sight check as the AI. Always allowed in the opening 20 seconds |
| Inside | Never seen or caught. No movement, noise, sprint or crouch; flashlight forced off; camera fixed straight out through the door, ignoring mouse, keys and touch; stamina recovers |
| Leaving | Refused while the creature is against the door. Otherwise returns the player to the floor in front of it |
| Noise makers | Security desk radio, emergency intercom, ticket machine. Each sets off the same station alarm, once per run, heard from where the prop stands. Pause, mute and death stop it; resuming picks it up in place |
| Timing | Sounds 4 seconds after use, for 8 seconds. The creature walks to it at 1.3 base speed (patrol is 0.73), inspects for 4 seconds, then resumes patrol |
| Priority | Seeing the player always overrides a noise maker. Pulling the generator lever also replaces it |

Creature chase speed, senses, pursuit memory and the final hunt are unchanged. Lockers and noise makers live in `WORLD.fixtures`, not `WORLD.objects`, because their targets sit on solid surfaces; `stand` gives the floor position. The door view is a CSS overlay (`#hide-overlay`, art in `assets/ui/locker-view.webp`), and the scene is brightened while hidden so an unlit creature stays readable. The [station blueprint](LRT-map-blueprint.png) predates the seven added lockers.

## Battery and stamina

| Rule | Implemented behavior |
| --- | --- |
| Battery model | 60% of previous dimensions; remains on the counter |
| Collection | Adds one spare, including at 100% charge; does not recharge |
| Reload | R or RELOAD; consumes one spare; adds min(50, 100 − current charge) percentage points |
| Full / no spare | Brief message; consumes nothing |
| Repeated/paused input | Key repetition rejected; reload only in active gameplay |
| Passive charge | Light on: −0.28 points/second; off: +0.4 points/second |
| Empty charge | Light turns off; at least 2% needed to switch it back on |
| Restart | Charge resets to 100%, spares to zero; run state resets |
| Sprint stamina | −12.5 points/second while sprinting; +10 while not sprinting; exhaustion recovery threshold 25% |

## Interface

One type scale runs through every screen: labels 13 px (12 px on phones, 11 px on touch buttons), sentences 15–17 px, nothing smaller than 11 px. Labels and readouts are typewriter, sentences are sans, titles are serif, notes are handwritten. Text passes 4.5:1 against the dark screens and the note paper. Buttons and sliders are at least 44 px tall.

- **HUD, desktop:** location, objective, fuse count and a standing tip at top left; flashlight, spares and stamina at bottom left; clock at top right. The centre and the flashlight hand stay clear. A fixed shade behind the readouts keeps them legible against lit walls. A standing tip that would only repeat the objective is hidden.
- **Notices** (warnings, pickups) appear in a centred box, separate from standing tips. The crosshair ring widens when something can be used. Below 20% charge with a spare in hand, the spares line turns amber and says PRESS R.
- **Pause:** progress checklist, Resume, Restart and Main Menu on the left, settings on the right; one column on upright phones. Sliders show their value. Restart still acts at once, without a confirmation.
- **Notes** open at the first line. Only the writing scrolls, so the title and Close stay on screen; the footer reads SCROLL DOWN FOR MORE until the end is visible. Arrow and Page keys scroll.

## Current mobile UI

These are CSS/input dimensions, not pixels inferred from a scaled screenshot.

- Left half accepts movement; right half accepts looking. Independent pointers support simultaneous movement, looking, and actions.
- Joystick appears during contact. Ring diameter 148.8 CSS px, thumb diameter 48 px, travel radius 52.8 px. Extent ≥0.9 (47.52 px) requests sprint. Bright feedback follows actual sprinting; exhaustion uses a dashed state and requires leaving the edge before restarting.
- Action buttons are 56 × 56 CSS px in a 2 × 2 grid with 12 px gaps: Reload above Light; contextual Use above Crouch. Pause is separate at top right. Reload, Light, Crouch and Pause show an icon above their label. The contextual button is filled and names its action: HIDE, LEAVE, READ, LISTEN, TAKE, PULL, ESCAPE, otherwise USE. Reload dims with no spares and gains an amber outline below 20% charge when there is one.
- Safe-area insets protect controls near cutouts. Visual joystick position is clamped; input origin remains the actual finger-down position.
- Resource meters appear during changes and briefly afterward, or at low levels. Because flashlight charge changes continuously while on, its meter can remain visible. Spares remain below it. Held sideways, stamina sits beside the flashlight. Objectives appear briefly on changes and remain available in Pause.
- First-attempt hints last nine gameplay seconds. Completion is saved, with an in-memory fallback if storage fails.
- Mobile pickup facing threshold is 0.48 versus desktop 0.68; the 1.5-unit distance limit and obstruction checks remain.
- Pause, pointer cancellation/lost capture, focus loss, visibility change, resize, orientation/fullscreen changes, and page interruption clear held controls. Reset Screen does not reload the game or reset progress/FOV.
- Parts of the [mobile UI proposal](mobile-ui-proposal.md) are now in the game: icons with labels, contextual actions, the amber Reload outline and the hidden empty Use slot. The slim stamina bar near movement and the quieter joystick are not.

## Settings and persistence

Graphics, Sounds, and Controls are accessible tabs with selected states, roving focus, arrow/Home/End navigation, and a scrollable pause screen. Objective/progress and Resume/Restart/Main Menu are outside those panels. The [README](../README.md#pause-settings) lists the settings in each tab.

| Storage key | Contents |
| --- | --- |
| `lrt-settings` | Sensitivity (0.6–2, default 1), mute, FOV (60–110, default 100), quality, master (default 0.5), ambience/effects (default 1) |
| `lrt-intro-completed` | Skip unlocked after five-page introduction completion |
| `lrt-controls-completed` | First-attempt hint completion |
| `lrt-last-layout` | Previous complete fuse layout |

Legacy key names preserve existing preferences. Old Reduced Flicker data is ignored. Runs are not saved across reloads; these keys are preferences/onboarding/layout history, not a saved-game system.

## Rendering and performance boundaries

Walls, floor, ceiling, track and locker doors use the baked art in [`assets/textures`](../assets/README.md), loaded together at start-up with plain generated surfaces as the fallback. Light is blended smoothly between cells, corners and furniture bases carry baked shadow, lamps reflect faintly in the floor, and the flashlight is slightly warm. The floor and ceiling light grid (16 samples per cell) is computed once at start-up and again only if the station's light map changes. Distant surfaces use smaller texture copies, and floor or ceiling hidden behind walls is not shaded.

Automatic starts at scale 1 and permits up to 1.15 per dimension. Low caps scale at 0.6 and rendering at 30 FPS. Scale can fall to 0.4. Baseline internal width depends on viewport aspect: `min(800, max(320, round(400 × aspect)), 640 × aspect)`; height preserves that aspect.

The controller samples smoothed render cost and, at a 60 FPS target, includes sustained slow frame cadence. Costs over 14 ms after the 1.5-second adjustment gate reduce resolution; costs below 6 ms after the six-second gate permit a 10% scale step, capped by mode. Automatic falls to a 30 FPS target when scale is at most 0.45 and cost remains above 18 ms, and can recover its 60 FPS target with sufficient headroom. These are control thresholds and targets, not measured device FPS.

Materials and sprite pixels are cached. Size-dependent buffers are rebuilt on resize/scale changes and reused between them. No sharpening post-process was added. A 1.15 multiplier means roughly 1.3225 times the pixels, so maximum clarity depends on spare performance. Historical matched render costs are in [cleanup verification](../qa/cleanup-update.md); device performance remains unverified.

## Story and assets

The opening has five in-engine views with a five-second minimum on each. Completion unlocks later skipping. The creature is unseen during the intro and gameplay waits until it ends. The optional supervisor recorder is readable and repeatable; its old voice recording is archived and not bundled. There are no voiceovers.

The current creature atlas has 12 directions × 24 poses (16 walking, 8 idle), 112 × 160 pixels per pose, and 20,643,840 decoded RGBA bytes. Gameplay does not load the GLB or Three.js. [Creature documentation](../assets/creature/README.md) distinguishes generation evidence from runtime checks.

The [storyboard](platform-01-storyboard.md) includes unimplemented scenes. Cinematic image prompts are archived concepts; the intro uses renderer camera views. [Audio provenance](../assets/audio/README.md) identifies shipped effects versus archived supervisor audio.

## Files and publishing

`Platform01.html` replaces `LRT.html`. `build.mjs` emits it and the identical `github-public/index.html`. MP3s now live in `assets/audio/`; blueprint/storyboard live in `docs/`; old `tmp/` and `output/` contents are preserved under ignored `artifacts/local-work/`. Only `github-public` is the configured deployment output.

The rename/organization was pushed as `d9df172`. That Git state does not establish the live host's build. This documentation pass does not publish a deployment. See [deployment instructions](../DEPLOY.md) and [current verification](../qa/current-status.md).
