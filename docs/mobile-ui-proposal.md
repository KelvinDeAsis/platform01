# Mobile UI proposal

**Design proposal, 23 October 2026. Partly implemented on 28 December 2026:** icons with labels, contextual actions (READ, TAKE and others), the amber Reload outline, and labels of at least 11 px. Not implemented: the single flashlight/spares strip, the slim stamina bar near movement, the quieter joystick. The text and images below are the original proposal. Based on the supplied mobile landscape screenshot and the current `main.js`, `index.html`, and `styles.css`. The images are generated mockups, not gameplay verification screenshots. [Current behavior](current-state.md#current-mobile-ui) is documented separately.

## Recommendation

Keep the olive palette, thin borders, recording theme, and generous controls. Reduce the amount of persistent visual furniture. The screenshot's joystick outline, three action circles, separate Pause circle, and stacked meters compete with the station view. The problem is hierarchy and contrast, not simply button size.

The screenshot is scaled and includes browser chrome; it does not establish CSS viewport size or physical thumb reach. Source buttons are already 56 CSS px, and the joystick ring is 148.8 px. Keep those input dimensions as the initial baseline and validate comfort on a phone.

## Images

Current screenshot supplied by the user:

![Current mobile landscape UI](images/mobile-ui-current.png)

Proposed everyday gameplay: quieter joystick treatment, consolidated flashlight/spare status, compact Pause, and labeled action icons. Browser chrome is retained in this view.

![Proposed mobile gameplay HUD, not implemented](images/mobile-ui-gameplay-concept.png)

Proposed contextual state: READ in its reserved slot, low battery emphasis, and stamina near movement. This second image is explicitly a gameplay viewport crop; omitting browser chrome from a crop is not a fullscreen capability claim.

![Proposed contextual and low-battery controls, not implemented](images/mobile-ui-context-concept.png)

Mockup dimensions, icon shapes, and bar fill lengths are illustrative. The written behavior and sizing requirements below define the proposal; the generated pixels are not a production layout specification. [Generation prompts](mobile-ui-image-prompts.md) record how these images were made.

## Proposed changes

| Area | Proposed treatment | Reason |
| --- | --- | --- |
| Joystick | Keep 148.8 px ring and 52.8 px travel; reduce idle ring/fill contrast | Preserve movement precision while exposing more of the scene |
| Sprint feedback | Keep strong active/exhausted feedback; put a slim stamina indicator near movement while draining, recovering, or low | Make the movement state readable near the controlling thumb |
| Flashlight status | Combine charge and spare count in one compact top strip | Remove a separate SPARES row without losing inventory information |
| Action controls | Battery, flashlight, and crouch icons with text; keep a stable 2 × 2 grid | Improve recognition and prevent target movement |
| Context action | Show READ, TAKE, USE, or EXIT as appropriate in the existing upper-right action slot | Describe the immediate action instead of generic USE |
| Reload | Show spare count; add a restrained amber outline below 20% only when a spare is available | Explain why the control matters without blinking or glow |
| Pause | Compact square visual treatment with pause icon and label; keep its touch target generous | Reduce visual weight at the corner |
| Objective | Brief compact strip after a change, then fade; objective/progress stay in Pause | Maintain guidance without a permanent panel |

Keep full/empty reload feedback and consumption rules unchanged. Do not automatically recharge, spend a spare, repeatedly reload on hold, or make reload available while paused. Keep unavailable reload visually subdued but tappable for the existing explanatory message. A battery symbol must look like a battery, not ammunition.

The top-right contextual slot must remain reserved when hidden. Reload stays above Light; Use stays above Crouch. Showing a target must not reflow the buttons or capture an existing look/movement pointer.

## Size, readability, and safe areas

- Keep at least the current 56 × 56 CSS px action hit areas and 12 px gaps; measure actual rendered bounds, not the screenshot. This exceeds the W3C enhanced target-size reference of 44 × 44 CSS px. It is a design target, not a claim of complete WCAG conformance. [W3C target-size guidance](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html).
- Use clear icon silhouettes plus text. Aim for 10–11 CSS px control labels in the compact monospace aesthetic; if FLASHLIGHT does not fit, retain the short visual label LIGHT and the accessible name “Toggle flashlight.” Do not shrink the label solely to match the generated image.
- Respect safe-area insets, visible viewport height, and browser UI changes. CSS safe-area environment variables describe the region unobscured by device UI/cutouts. [MDN env()](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/env).
- Leave the center available for the reticle, target, and threat visibility. Action plates can have a quiet dark fill for legibility; avoid large translucent panels behind the whole control group.
- Use text/shape changes as well as color for sprint, exhaustion, low charge, and selected controls. Avoid blinking, animated glow, and pulses.
- Retain fullscreen fallback and Reset Screen. A fullscreen request can fail and availability varies; the HUD must remain usable with browser chrome visible. [MDN Fullscreen API](https://developer.mozilla.org/en-US/docs/Web/API/Fullscreen_API).
- At short landscape sizes, simplify labels and vertical spacing before reducing hit targets. At narrow portrait sizes, stack the status/brief objective without covering Pause or the controls.

## Implementation boundaries

This proposal changes HUD layout and presentation only. Preserve movement origin, joystick sprint threshold, pointer ownership, interruption cleanup, pickup reach/occlusion, input isolation, battery rules, saved settings, and adaptive rendering thresholds.

Use static inline icons or existing CSS/DOM elements, with state-driven updates. Do not add a canvas post-processing pass, animated blur, continuous glow, or per-frame icon generation. A small DOM change still needs timing checks; it does not prove unchanged FPS.

The existing Graphics/Sounds/Controls pause tabs remain. Any future layout customization or left-handed mode is separate scope, not implied by these mockups.

## Acceptance before shipping

1. Inspect 844×390 and 667×320 landscape, plus 390×780 and 320×568 portrait. Check normal and enlarged text, browser chrome, simulated safe padding, and rotation. Verify target bounds, gaps, no clipped labels, and no overlaps with Pause/status/interaction text.
2. Move and look with two fingers while a third taps Reload, Light, Crouch, and Read/Use. Ensure contextual appearance does not move controls or steal active pointers.
3. Verify idle/walk/sprint/exhausted feedback, recovery and sprint release, battery full/low/empty, zero/one spare, successful reload, no consumption on failed reload, and repeat-input protection.
4. Verify pause/notes/menu/intro input isolation, saved settings, Reset Screen, restart, focus loss, pointer cancellation, rotation, and denied fullscreen.
5. Compare representative scene render cost separately from end-to-end frame intervals. Check adaptive resolution under load and confirm the Low ceiling/30 FPS target remain intact.
6. Test reach, accidental taps, legibility, and sustained performance on actual phones. The current desktop/mobile emulation evidence does not validate the proposed HUD or physical touch comfort.

No game source files were modified for this proposal. Generated images are documentation assets only and are not included in either standalone build.
