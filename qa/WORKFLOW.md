# LRT playtest, report, fix, retest loop

This workflow was requested on 13 October 2026. It runs inside the current Codex task; it is not a scheduled background service.

Round 4 exception: the three helper agents stopped at the account usage limit during the latest fixes. The coordinator finished their saved changes, ran the retained reporter checks plus additional regression checks, and performed browser replays. The resulting acceptance is coordinator-verified; a completed independent final agent review is not claimed. Findings and evidence remain in the same report for the next review.

## Roles

- **Player / observer — interface agent:** plans routes and acceptance scenarios, independently inspects screenshots, and writes each playtest report. Browser access is unavailable in its child session, so the main agent executes its real browser input and saves evidence.
- **Reporter — audio agent:** reproduces and diagnoses failures independently using player evidence, source review, and targeted checks. It maintains `BUG_REPORT.md` and sends open or reopened bugs to the coder.
- **Coder — simulation agent:** fixes implementation and adds checks for meaningful regressions, then returns the changes and evidence to the reporter.
- **Coordinator — main agent:** operates the browser, manages the local preview, runs project checks, and repeats the loop when either reviewer reports a reproducible failure.

## Round protocol

1. Establish the exact build under test. Preserve screenshot and control-input evidence before applying a new build.
2. Play the affected route and check movement, collision, objectives, creature behavior, pause, notes, endings, and restart where relevant.
3. Give each reproducible issue an ID, expected behavior, observed behavior, reproduction steps, and evidence. Distinguish browser observations from source-only or simulated results.
4. The coder fixes the cause and checks side effects, including the escape route and the single-file build.
5. Rebuild `Platform01.html`; replay the affected scenario. The reporter closes a bug only after reviewing its acceptance evidence.
6. Reopen failed fixes and return them to the coder. Repeat.

## Stopping condition

Stop only when no reproducible bug remains open in the tested scenarios, the current regression checks pass, and a new-build browser pass produces no additional actionable finding. Record limitations explicitly. A passing round does not prove that every possible browser, device, input sequence, or game state is bug-free.

## Evidence

`round-N-playtest.md` contains player observations. `BUG_REPORT.md` tracks failures and retests. `evidence/` holds screenshots. The current source and standalone build are both checked so an old `Platform01.html` cannot conceal a source fix.

The in-app browser can throttle animation frames while automated keys are held. Recorded wall-clock key duration must not be reported as an equal amount of simulated gameplay time without checking the game's clock. Long movement, stamina, and enemy checks also use deterministic simulation tests.
