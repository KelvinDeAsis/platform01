# Documentation index

Reviewed 23 October 2026. Start with the maintained references below. QA snapshots retain their original counts and claims for their recorded revisions; they are not substitutes for the current behavior and verification records.

## Maintained references

| Document | Purpose |
| --- | --- |
| [README](../README.md) | Play, controls, settings, development, folder guide |
| [Current implementation](current-state.md) | Exact gameplay/mobile/rendering behavior and persistence |
| [Deployment](../DEPLOY.md) | Build, static hosts, acceptance, rollback |
| [Decisions](kelvin/decisions.md) | Design choices, who made them, and when to revisit |
| [Hiding places and noise makers](kelvin/specs/2026-12-28-hiding-and-noise-makers.md) | Scope, rules, evidence and done checks for the December 2026 change |
| [QA workflow](../qa/WORKFLOW.md) | Reproduce checks and interpret evidence |
| [Current verification](../qa/current-status.md) | Fresh checks, existing browser evidence, limits |
| [Asset index](../assets/README.md) | Every texture, sound and font, its size, and the tool that makes it |
| [Audio inventory](../assets/audio/README.md) | Shipped effects versus unused supervisor recording |
| [Creature assets](../assets/creature/README.md) | Current atlas metadata, rebuilding, historical validation |

## Proposals, story, and provenance

| Document | Scope |
| --- | --- |
| [Mobile UI proposal](mobile-ui-proposal.md) | Proposed HUD, two images, requirements; partly implemented |
| [Mobile image prompts](mobile-ui-image-prompts.md) | Built-in image-generation input and final refinement records |
| [Storyboard](platform-01-storyboard.md) | Implemented opening summary followed by unimplemented narrative treatments |
| [Station blueprint](LRT-map-blueprint.png) | Retained layout illustration; source geometry/objectives are authoritative; predates the seven lockers added in December 2026 |
| [Flashlight prompt](../assets/flashlight-hand-prompt.md) | Original reference-asset generation provenance |
| [Opening concept prompt](../assets/curfew-opening-prompt.md) | Archived concept, not the current in-engine introduction |
| [Cinematic image prompts](../assets/cinematics/prompts.md) | Unused concept images |
| [Sound sources](../assets/audio/game-sound-sources.md) | Recorded source/license research and local audio fingerprints |
| [Caveat license](../assets/fonts/OFL.txt) | Bundled font notice, preserved verbatim |

## Historical QA reports

Every report below is explicitly marked as a snapshot. Read [current implementation](current-state.md) for later changes and [current verification](../qa/current-status.md) for the present evidence boundary. Older browser/tool restrictions, agent assignments, counts, hashes, and generated-file sizes describe their original sessions.

- [LRT QA bug report](../qa/BUG_REPORT.md)
- [Platform 01 cleanup and controls](../qa/cleanup-update.md)
- [Creature audio — 16 October 2026](../qa/creature-audio.md)
- [Creature design and animation revision — 2026-10-15](../qa/creature-polish.md)
- [Platform 01: curfew opening and environmental records](../qa/curfew-intro.md)
- [Platform 01 deployment readiness](../qa/deployment-readiness.md)
- [Material design pass — 2026-10-22](../qa/design-polish.md)
- [Document and recorder revisions](../qa/document-revisions.md)
- [Platform 01 audit — 16 October 2026](../qa/full-audit.md)
- [Furniture orientation and additional interiors — 2026-10-15](../qa/furniture-revision.md)
- [LRT interior placement plan](../qa/interior-placement-plan.md)
- [LRT room interiors — implemented 2026-10-15](../qa/interiors-implementation.md)
- [Platform 01: rendered lore opening](../qa/intro-lore.md)
- [Mouse-look spike fix - 21 October 2026](../qa/mouse-look-spike-fix.md)
- [Nearby notes and low-spec rendering](../qa/note-performance.md)
- [Platform 01 — opening story and booth scene](../qa/platform-story.md)
- [Platform 01 update — 2026-10-23](../qa/platform-update.md)
- [Restored monster, walking, physics, shadows and guard blood](../qa/restored-monster.md)
- [LRT playtest — round 1 baseline](../qa/round-1-playtest.md)
- [LRT playtest — round 2 revised version](../qa/round-2-playtest.md)
- [Round 4 playtest — current user fixes](../qa/round-4-playtest.md)
- [Round 11 optimization review — 14 October 2026](../qa/round11-performance-review.md)
- [Round 12 — Camera and station asset fixes, 14 October 2026](../qa/round12-fixes.md)
- [Round 13 — Wall text, booth body and station materials](../qa/round13-fixes.md)
- [Round 14 — Reference hand and flashlight](../qa/round14-flashlight.md)
- [Round 15 — Hand and flashlight environment matching](../qa/round15-hand-environment.md)
- [Round 16 — Look controls and flashlight motion](../qa/round16-look-and-hand.md)
- [Walking, shadows and taller creature](../qa/walk-shadow-polish.md)

## Updating this documentation

When behavior changes, update the README and implementation reference, then the current verification record with the actual checks performed. Add the new report/evidence to this index. Preserve historical measured results rather than overwriting them with a new test count. Keep concepts labeled until implemented and verified. Asset generation prompts and third-party license texts are provenance records, not living gameplay instructions.
