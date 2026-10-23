# Mobile UI image generation record

Created 23 October 2026 with the built-in `image_gen` tool. These are documentation-only design concepts, not assets loaded by the game.

Input reference: [user-supplied screenshot](images/mobile-ui-current.png).
Selected outputs: [gameplay concept](images/mobile-ui-gameplay-concept.png) and [contextual controls concept](images/mobile-ui-context-concept.png).

The gameplay image was refined to use a battery-cell icon and align Reload above Flashlight. Intermediate rejected layouts are not included in the project. Generated dimensions and details are illustrative; [the written proposal](mobile-ui-proposal.md) defines intended sizing and behavior. The original station scene is the visual reference, not proof of an unchanged game render.

## Gameplay concept: initial prompt

```text
Use case: ui-mockup. Create a high-fidelity landscape mobile gameplay HUD concept for Platform 01, using the attached screenshot as the edit target. Preserve the exact dark olive station scene, hand and flashlight, camera view, browser toolbar, framing and lighting. Change only game HUD overlays.
Make a polished, practical restrained horror UI: thin olive borders, ivory monospace labels, muted olive translucent fills, no neon or added effects.
Replace large upper right meters with one compact horizontal status strip reading "FLASHLIGHT 99% · SPARE 1" and a very thin meter under it. A small distinct square pause button at the extreme upper right says "II" with a small "PAUSE" label. Align within game viewport safe margins.
Keep left joystick physically the SAME diameter and same thumb travel as the screenshot, but make its outer ring much fainter, no opaque dark disc; thumb remains visible. A tiny "MOVE · EDGE TO SPRINT" onboarding hint sits above it.
Arrange three reachable lower-right buttons in a tidy triangle: upper "RELOAD · 1", lower left "FLASHLIGHT", lower right "CROUCH"; each has subtle geometric line icon above the label and a quiet translucent olive plate, thin border. Keep touch targets generous. Brighten active FLASHLIGHT rim slightly. Remove big unnecessary stamina panel at 100 percent. Center of scene remains clear; keep small center reticle. Add small compact top-left objective "RECOVER THREE FUSES" and "0 / 3" in an understated plate.
Show the image as a single game screenshot concept. Add a small readable unobtrusive annotation outside the game area at bottom: "CONCEPT — NOT IMPLEMENTED". Do not add new settings, objects, flashy graphics or external logos. Browser chrome stays intact, as game cannot force it away. Text should be exact and legible.
```

## Gameplay concept: icon and layout refinement

```text
Use case: ui-mockup edit. In this Platform 01 mobile HUD concept image change ONLY the lower-right RELOAD control: replace the three pointed ammunition-shaped symbols with ONE simple outlined AA BATTERY icon, with a small plus sign on the cell. This reloads flashlight batteries, not a weapon. Place the RELOAD button exactly directly above the FLASHLIGHT button so the controls form a stable 2 by 2 grid with the upper-right slot empty, reserved for contextual USE. Keep both top and bottom rows separated by a visible gap. Preserve all other image content, exact text, legibility, browser bar, scenery, joystick, aesthetics and "CONCEPT — NOT IMPLEMENTED" label.
```

## Gameplay concept: final alignment prompt

```text
Precise UI layout correction only. In this 1848x851 screenshot, the RELOAD button is still wrongly centered between the bottom buttons. MOVE the whole RELOAD button about 80 pixels LEFT and 22 pixels UP: its center must be exactly vertically aligned with the center of FLASHLIGHT below (approximately x=1450), and there must be a clear gap between these two circles. This leaves the slot directly above CROUCH completely empty for a future READ button. Do not resize any button. Do not add a READ button. Preserve all other pixels and text as closely as possible, including battery icon, existing gameplay backdrop, browser toolbar, joystick, top HUD, FLASHLIGHT and CROUCH positions and footer. The sole change is translating RELOAD to the left column of a 2-column grid.
```

## Contextual-state concept: final prompt

```text
Use case: ui-mockup. Create an annotated high-fidelity mobile HUD concept board for Platform 01 using this screenshot as visual reference for unchanged station environment, hand/flashlight, muted olive horror aesthetics. Landscape wide. Title above: "CONTEXTUAL CONTROLS". Subheading "Proposed interaction and low-battery state".
Main panel is a landscape mobile gameplay screenshot using the same station backdrop. No browser chrome needed on this explanatory crop: explicitly label it "Gameplay viewport crop". Keep center reticle small and central space largely clear.
Top-right compact strip: "FLASHLIGHT 18% · SPARE 1" with a short amber battery fill and outline. Small pause button at top far right.
Lower-right control grid with FOUR equal generous circular buttons, 2 rows and 2 columns, separated by gaps. Top left RELOAD · 1 with one clear BATTERY CELL outline plus sign, top right READ with document outline; bottom left FLASHLIGHT with flashlight icon, bottom right CROUCH with crouching person icon. READ is contextual and has the brightest olive border. RELOAD rim muted amber for low battery. A short label "Maintenance notice" sits immediately left of READ without covering reticle.
Lower-left faint large joystick ring and smaller center thumb. A slim short stamina line just above joystick reads "STAMINA 42%". Text "SPRINTING" appears above line. No neon, no bloom, no ammo or weapon icons.
Below the screenshot place three editorial callouts with thin olive rules and legible monospace text: "1  Contextual READ occupies a reserved slot" / "2  Low battery calls attention to RELOAD" / "3  Stamina stays beside movement". Use simple restrained serif title, monospace captions, pale ivory text. Footer "CONCEPT — NOT IMPLEMENTED". This is a proposal, not a real gameplay capture.
```
