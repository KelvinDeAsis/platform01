# Platform 01

A first-person survival horror game in a sealed underground station. Recover three fuses, restore power, secure the booth cassette, and escape while a creature investigates sound and light.

[Play online](https://platform01-game.vercel.app/) · [Documentation](docs/README.md) · [Verification record](qa/current-status.md)

## Play

Play online using the link above. For offline play, clone or download the repository and open [Platform01.html](Platform01.html) from your local copy.

For the editable version, install Node.js and run:

```powershell
npm start
```

Open http://127.0.0.1:4178 and keep the server running. On Windows, [Start Game.bat](Start%20Game.bat) launches the local version. The root `index.html` is the source entry point and needs the local server; it is not the standalone build.

## Objective

1. Recover one fuse from each of the staff room, signal control, and platform service bay. Each room has three possible locations.
2. Install all three in the northeast maintenance-room generator.
3. Pull the separate chest-height lever. Wait for startup to open the booth evidence compartment.
4. Return to the ticket booth and take the cassette from the red evidence pouch. This starts the stronger final hunt.
5. Reach the north civil-defence exit. Both power and the cassette are required.

The introduction has five pages, each with a five-second reading minimum. Complete it once to unlock Skip on later attempts in the same browser. Simulation, creature detection, and battery use wait until gameplay begins. Pause and readable notes freeze gameplay.

## When it hunts you

- **Lockers.** Every wing of the station has at least one of the 13 green lockers. Stand at the door and press E (HIDE on mobile) to get in, and again to leave. Inside, it cannot find or catch you. Your flashlight stays off and the view is fixed: you watch through the slats.
- A locker will not open to you while the creature can see you. Break its line of sight first. You also cannot step out while it is standing against the door.
- **Noise makers.** The security desk radio, the emergency intercom and the ticket machine each set off a station alarm once per run. It starts four seconds after you set it, and the creature goes to look. If it sees you, it ignores the noise.

## Controls

| Action | Desktop | Mobile |
| --- | --- | --- |
| Move | WASD; up/down arrows also move | Drag left half |
| Look | Mouse; drag fallback; left/right arrows turn | Swipe right half |
| Interact/read/hide | E | Contextual USE, HIDE or LEAVE |
| Flashlight | F | LIGHT |
| Reload flashlight battery | R | RELOAD |
| Sprint | Hold Shift while moving | Push joystick into outer 10% |
| Crouch | Hold C | Toggle CROUCH |
| Pause | Esc | PAUSE |

There is no separate mobile Run button. Sprint lasts up to eight seconds from full stamina; recovery takes ten seconds from empty. After exhaustion, recover at least 25% and release/re-enter the sprint input. Mobile movement, looking, and an action can use separate fingers. Controls clear on interruptions, pause, and screen changes.

The smaller battery on the booth counter adds **one spare** even at full charge. Collection does not recharge the flashlight. R/RELOAD consumes one spare and restores up to **50 percentage points**, capped at 100%. Full charge or no spares consumes nothing. Holding R cannot consume repeatedly. The flashlight slowly recovers while switched off. Restart clears spares and run progress.

## Pause settings

| Tab | Settings |
| --- | --- |
| Graphics | Automatic or Low / 30 FPS, FOV 60–110° (default 100°), fullscreen, mobile Reset Screen |
| Sounds | Master, ambience, effects volume |
| Controls | Look sensitivity and desktop/mobile bindings |

Objective, progression, Resume, Restart, and Main Menu remain outside the category panels. Tabs support arrow keys, Home/End, and visible keyboard focus. Preferences save locally; existing choices are retained. Reduced Flicker has been removed because station lighting is steady after its smooth startup transition.

Mobile fullscreen depends on the browser. The game provides a fullscreen action and fallback help; Reset Screen restores its viewport without restarting the run. Current mobile behavior and the **unimplemented** redesign images are distinguished in the [mobile UI proposal](docs/mobile-ui-proposal.md).

## Rendering and audio

The software raycaster keeps the muted olive, retro recording aesthetic. Materials, sprite pixels, lighting lookups, and rendering buffers are cached. Automatic quality starts at the existing resolution budget, then adapts to measured load. With sustained headroom, its maximum is 15% more internal width and height, approximately 32% more pixels. Low retains a 60% scale ceiling and 30 FPS target; both modes can reduce detail under load. There is no sharpening pass or guaranteed device FPS.

Audio includes procedural station ambience, radio static, creature breathing, footsteps, a station alarm, and a jumpscare recording. There are no voiceovers. The optional supervisor recorder retains its readable transcript. See [audio assets](assets/audio/README.md) and [creature assets](assets/creature/README.md).

## Development and checks

```powershell
npm test
npm run check
npm run build
```

`npm run qa` runs syntax checks, regression tests, reporter checks, and the build. Results go to `qa/checks.json` and `qa/checks.log`. See the [verification record](qa/current-status.md) for dated results and browser coverage.

`npm run build` produces byte-identical `Platform01.html` and `github-public/index.html`. Edit source modules, then rebuild; do not edit either generated copy directly. `node qa/deployment-check.mjs` verifies standalone integrity and publishing configuration. Browser scripts require the local Playwright/Chrome setup described in [QA workflow](qa/WORKFLOW.md).

For the interactive test harness, run the local server and open http://127.0.0.1:4178/qa/visual-check.html. Its isolated views and automated route are test scenarios, separate from normal play. Follow [DEPLOY.md](DEPLOY.md) for publishing.

## Folder guide

| Path | Purpose |
| --- | --- |
| `main.js`, `index.html`, `styles.css` | Input, screens, menus, HUD |
| `world.js`, `interiors.js` | Layout, objects, geometry, collision |
| `simulation.js` | Gameplay, resources, objectives, creature AI |
| `camera.js`, `renderer.js` | Camera and cached software rendering |
| `audio.js`, `torch-asset.js`, `creature-asset.js` | Audio and embedded runtime art |
| [`assets/`](assets/README.md) | Textures, locker view, sounds, fonts, and their origins; also archived/concept assets |
| `docs/` | Current reference, storyboard, blueprint, design proposals |
| `qa/`, `tests/` | Verification tools, evidence, regression tests |
| `tools/` | Offline asset builders |
| `github-public/` | Published standalone `index.html` only |
| `artifacts/local-work/` | Ignored, preserved temporary work and previous local output |

Old QA reports are historical snapshots. Their counts, descriptions, and limitations apply to the revision they tested. Physical-device frame pacing, touch comfort, and thermal performance remain unverified.
