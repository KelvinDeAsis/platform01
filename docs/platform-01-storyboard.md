# Platform 01

> Scope reviewed 23 October 2026. The opening/objective summary below is implemented; subsequent scene treatments are narrative concepts. Use [current implementation](current-state.md) for shipped behavior and [current verification](../qa/current-status.md) for test evidence. Voiceovers, scripted crossing shadows, and flickering lights described in concept scenes are not present in the current game.

## Storyboard

**Genre:** first-person survival horror

**Setting:** a sealed underground station beneath a fictional European capital. Decades of emergency rule have left the city divided by checkpoints, rationing, curfews, and failing public infrastructure. The station combines brutalist concrete, old ceramic tiles, iron gates, analog clocks, propaganda posters, and obsolete civil-defence equipment.

**Time:** 02:17, during a citywide curfew.

**Player objective:** recover three electrical fuses, install them, pull the generator lever, return to the booth for the evidence cassette, then reach the north civil-defence exit. Tape collection triggers the final hunt.

**Core threat:** a swollen humanoid created by the station’s failed containment program. It reacts to light, movement, and sound.

**Story premise:** During curfew in a decaying European city, a maintenance worker is sent to restore power to Platform 01, a station erased from public maps. The security entrance seals behind them. Inside, they find a murdered attendant, a stranded evacuation train, and something moving through the tunnels. Restoring power will open the civil-defence exit—but the station’s perimeter containment locks share that circuit. Escaping could release the creature into the city.

**Implemented opening:** After Play, five pages with a five-second reading minimum each establish the curfew dispatch, evacuation train, murdered attendant, emergency generator and sealed entrance. Pause is available; skipping unlocks after completing the introduction once. The creature stays unseen; gameplay time, detection, battery drain and movement begin after the introduction. Player-facing writing is English. The booth radio uses static; there are no spoken lines or voiceovers.

The following scene descriptions are narrative concepts. They are not a claim that scripted escalators, cabinet scares, outdoor shots or later cinematic sequences are implemented. Current delivered scope: [current implementation](current-state.md). The [curfew intro report](../qa/curfew-intro.md) records an earlier revision, including audio later removed.

### Scene 1 — Curfew

**Shot:** Black screen. A mechanical clock ticks. A train brake screams somewhere in the darkness, although the line has been closed for years.

**Image:** The camera follows the maintenance worker into the concourse. Concrete pillars disappear into darkness. A dispatch card names Platform 01, although the station is absent from public maps. The entry lock closes behind them.

**Audio:** Electrical hum, dripping water, distant ventilation, and a calm English announcement ordering citizens to remain indoors.

**On-screen text:** `PLATFORM 01` / `CURFEW IN EFFECT`

**Action:** The cutscene ends at the concourse spawn. The player gains control with a maintenance flashlight and the three-fuse assignment. Parts of the station map have been censored with black paint.

**Purpose:** Establish the title, European underground setting, curfew, and state control.

### Scene 2 — The checkpoint

**Shot:** The concourse opens into a former security checkpoint with folding barriers, inspection tables, and rusted document scanners.

**Image:** Torn propaganda posters show an idealized family beneath the words `ORDER IS SAFETY`. Faded civic emblems and censored notices establish state control.

**Audio:** Three heavy impacts behind a service door. The impacts stop when the player stops moving.

**Action:** The player learns that crouching reduces noise. A locked civil-defence gate becomes the visible escape objective.

**Purpose:** Introduce the sound mechanic and frame the station as part of an authoritarian system.

### Scene 3 — The dead attendant

**Shot:** Flashlight light moves across the ticket booth’s scratched glass.

**Image:** A uniformed station attendant is slumped behind the counter. Blood covers the chest, face, and hands. A dark pool has spread beneath the booth. One hand points toward a maintenance notice.

**Audio:** A desk radio repeats a damaged message: “Containment failure… Platform zero one… seal all exits.”

**Action:** The booth’s service door is sealed. A readable notice on the glass identifies the three missing fuses in the staff room, signal control, and platform service bay. It marks the generator room in north maintenance, at the northeast corner. The attendant’s extended finger points toward it.

**Purpose:** Connect the guard, fuse objective, and sealed station without showing the creature.

### Scene 4 — The first fuse

**Shot:** The player enters a staff changing room lined with dented metal lockers and abandoned winter coats.

**Image:** A fuse lies inside an emergency cabinet. Nearby ration cards and identity papers have been burned.

**Action:** The player collects the first fuse. The cabinet door slams. A huge silhouette crosses the far end of the corridor.

**Audio:** Wet dragging, laboured breathing, then three slow steps.

**Purpose:** Reward exploration and give the first incomplete view of the threat.

### Scene 5 — Platform 01

**Shot:** The player descends a long escalator that no longer moves. The flashlight reveals the station name one letter at a time.

**Image:** A stationary train waits beside the platform. Its doors are open. Luggage, shoes, and government transport tags remain inside. Frosted carriage windows hide the interior.

**Audio:** The public-address system announces a departure for a district that no longer exists.

**Action:** The second fuse is visible in a maintenance bay across the tracks. The player must pass the open train doors.

**Purpose:** Reveal the game’s central location and connect the abandoned line to forced transport.

### Scene 6 — First sighting

**Shot:** A failing platform lamp turns on behind the player.

**Image:** The creature stands between two pillars: swollen abdomen, hanging arms, torn institutional clothing, glowing amber eyes, and an unnaturally wide mouth.

**Action:** It turns toward the flashlight. Keeping the beam on it increases detection. The player must switch off the light, break line of sight, or retreat through the train.

**Audio:** Slow breathing becomes a distorted human cry. The station announcement breaks into static.

**Purpose:** Fully reveal the monster and teach flashlight detection.

### Scene 7 — The maintenance bay

**Shot:** The player follows a narrow walkway beside exposed cables and corroded pipes.

**Image:** Maintenance logs describe power failures, sealed tunnel doors, and orders to ignore sounds from an unused medical carriage.

**Action:** Collect the second fuse. Running across the metal walkway produces enough noise to draw the creature.

**Audio:** The monster’s footsteps answer from another tunnel and grow directionally louder.

**Purpose:** Combine noise, route choice, and environmental storytelling.

### Scene 8 — The search

**Shot:** From behind a half-open locker, the player watches the creature enter the last known location.

**Image:** It searches with its head moving before its body. Its belly brushes doorframes, and its long hands drag across the tiles.

**Action:** The player remains crouched until the search ends or risks creating a distraction and moving early.

**Audio:** Breathing and claws move across the stereo field. The sound recedes when it loses the trail.

**Purpose:** Show that pursuit has readable rules and create a tense pause between chases.

### Scene 9 — Civil defence control

**Shot:** Green instrument lights illuminate an underground control room built for wartime emergencies.

**Image:** City maps show districts divided into numbered zones. Red pins trace prisoner transfers to Platform 01. A reel-to-reel recorder contains the final supervisor’s testimony.

**Action:** The player finds the third fuse in a locked signal drawer and reads the last report.

**Story reveal:** Platform 01 was a transfer site for infected political detainees. The creature was once a transport subject. The station was sealed with staff and passengers still inside.

**Audio:** The PA system begins describing the player’s current location using formal surveillance language.

**Purpose:** Confirm the dystopian history and make the station feel aware of the player.

### Scene 10 — Emergency power

**Shot:** Close views of all three fuses entering the generator panel. The player pulls a heavy ceramic switch.

**Image:** Fluorescent lights ignite one section at a time, exposing the entire platform. Propaganda screens flicker back to life. The civil-defence gate unlocks at the opposite end of the station.

**Action:** Restore power. The creature emerges onto the fully lit platform and begins closing the distance.

**Audio:** Generator thunder, warning sirens, then the repeated order: “Return to your assigned zone.”

**Purpose:** Turn success into exposure and begin the final chase.

### Scene 11 — The last crossing

**Shot:** The player runs through the checkpoint while the creature’s shadow stretches across the walls and floor.

**Image:** Emergency lighting alternates between white and deep red. Iron shutters close across optional routes. The north tunnel remains open for seconds at a time.

**Action:** Use learned routes, avoid barriers, manage flashlight visibility, and reach the civil-defence exit.

**Audio:** The creature’s roar merges with a distorted announcement: “Unauthorised movement will be corrected.”

**Purpose:** Combine navigation, noise, light, and movement into one decisive sequence.

### Scene 12A — Escape

**Shot:** The gate opens onto a rain-soaked boulevard surrounded by concrete residential blocks, surveillance towers, and distant searchlights.

**Image:** No civilians are visible. Loudspeakers announce the beginning of the morning work period. The player turns back; Platform 01 is empty.

**Audio:** A train moves beneath the street. The sealed entrance vibrates as something strikes it from below.

**Final text:** `CURFEW LIFTED — 05:00`

**Meaning:** The player escapes the station but returns to a city governed by the same system that created it.

### Scene 12B — Death

**Shot:** The flashlight falls and rolls across the tiles. The beam stops on the station sign.

**Image:** The creature blocks the frame, eyes glowing above its open mouth.

**Audio:** The public-address system calmly records: “Passenger accounted for.”

**Final text:** `PLATFORM 01 REMAINS SEALED`

**Meaning:** The station processes the player as another missing citizen.

## Visual direction

| Element | Direction |
| --- | --- |
| Architecture | Brutalist concrete, glazed ceramic tiles, iron gates, narrow service tunnels |
| Technology | Analog clocks, relay panels, reel-to-reel recorders, CRT surveillance screens |
| Public design | Severe geometric signage, numbered zones, English warnings, faded civic emblems |
| Colour | Dirty green, institutional cream, oxidised metal, sodium orange, emergency red |
| Weather above | Cold rain, fog, wet stone, distant industrial smoke |
| Clothing | Heavy wool uniforms, work coats, military surplus, institutional garments |
| Monster | Pale diseased skin, torn containment clothing, swollen body, amber eyes, black mouth |

## Horror progression

| Act | Lighting | Creature presence | Story knowledge |
| --- | --- | --- | --- |
| Curfew | Sparse fluorescent light | Heard only | The station is illegally occupied |
| Checkpoint | Flashlight and green emergency lamps | Glimpsed | Something killed the attendant |
| Platform | Deep tunnel darkness | Fully revealed | Light and sound attract it |
| Control room | CRT and instrument glow | Searching nearby | The station transported detainees |
| Power restoration | Harsh full illumination | Active pursuit | The authorities caused the disaster |
| Escape | Red alarms and grey dawn | Final chase | The city outside remains dystopian |

## Recurring audio motifs

- A clipped announcement repeating `Platform 01`.
- Three impacts before the creature begins searching.
- Wet breathing that becomes directional during pursuit.
- An underground train sound with no visible source.
- State announcements delivered in calm, impersonal language.
- Complete silence immediately before emergency power returns.

## Environmental story props

- Censored transit maps and removed district names.
- Curfew notices stamped over old commercial posters.
- Ration cards, identity documents, and transport tags.
- Abandoned luggage marked with numbered destination zones.
- A containment log disguised as a maintenance report.
- Surveillance photographs of the platform before it was sealed.
- A station attendant’s radio carrying the final lockdown order.
- A supervisor recording that identifies the creature as a former detainee.

## Gameplay-to-story mapping

| Story beat | Gameplay system |
| --- | --- |
| Curfew checkpoint | Initial navigation and blocked exit |
| Family propaganda poster | Environmental storytelling and authoritarian atmosphere |
| First sighting | Flashlight detection and line of sight |
| Creature search | Last-known-position pursuit memory |
| Containment records | Notes and environmental storytelling |
| Emergency power | Three-fuse objective chain |
| Final crossing | Body collision, acceleration, shadows, and route navigation |
| Dead attendant | Booth geometry, blood textures, and floor pool |
