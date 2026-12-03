# Home Helper Lab — critical usability review, round 2

30 November 2026. Baseline: `7dd7d6c92f4b99e35ca4a7f8c3a54b84ec02df6f`.

This review deliberately revisited completed work, repeated unchanged actions, imported fractional values, used unsuitable tools, skipped prerequisites, and tested short landscape screens. It is an expert review and software test, not an observed Grade 7 usability study.

## Reproduced or source-confirmed problems and repairs

| Severity | Fault / evidence | Repair and verification |
|---|---|---|
| High | Editing a completed point and pressing Update unchanged erased the task result. Repeating the same operation left the interface showing Editing with Run and Program disabled. | Unchanged point updates end the edit without changing its name, numbers, history or results. Browser: repeated twice on the completed package program; completion checkmarks and Run remained available. |
| High | Rounded numeric fields could commit their displayed approximation when blurred, even without typing. | Unchanged display strings do not commit. Browser: imported angle 71.345678 and duration 1.234567; focused/blurred both, updated the unchanged point, downloaded JSON and verified both exact original numbers survived. |
| High | Undo history crossed project boundaries. Opening another project could leave Undo enabled against the previous student's robot. | Open/New isolate history. Browser: changed an arm, opened a different project, confirmed Undo program change was disabled. |
| High | A short upright link with the rim hook starts with the end effector intersecting the base, yet previously allowed the student to record a whole program before failing. | A cached, isolated 0.1-second physics probe checks the initial pose before recording/running. It identifies the collision and exposes Adjust arm / Adjust tool / Move starting point. Browser verified rejection and recovery navigation; physics checks verified that extending that link to 65 cm clears the start, and all four reference task starts remain valid. This is only a start check, not whole-program feasibility. |
| High | At 844 × 390 the ordinary side panel was 240 px high with 414 px of content; the recovery buttons were hidden. | Added a compact landscape layout. Retested initial-contact recovery, arm, tool choices, shape editor, discovery, observation editing, exploration, travel, program list and invalid-angle state: panel content fits 278 px without scrolling. |
| Medium | Turning left and then right to the original pose still left Run blocked as Not recorded. | Preview dirty state compares against the pose before the change, including equivalent headings across ±180°. Browser inverse-turn retest cleared the warning and re-enabled Run/Program. |
| Medium | Long programs relied on a narrow range slider to expose their other groups of points. | Explicit Previous/Next page controls and an exact visible range. Browser traversed a 27-point program to 25–27, confirmed Next disabled, and moved point 7 earlier across a page boundary. |
| Medium | Completed task badges looked interactive but were inert; earlier programs were difficult to revisit. | Task buttons open earlier/current programs. Future tasks remain locked behind the first unfinished task; Door and Package are distinct. Reopening an earlier task uses only its earlier objects as obstacles. Browser reviewed the completed bin from the package; automated checks cover delivery prerequisite access. Actual program changes still invalidate dependent results. |
| Medium | Selecting/deleting/reordering points could leave the shown robot at a different pose from the highlighted point. | Program-list rendering and mutations synchronize the preview to the selected stored point. Undo and page transitions were retested. |
| Medium | Removing a discovered job had no immediate visible recovery action. | Discovery offers Undo last change, including removal of the last job. Browser removed Flowers and restored it with its original observation. Compact discovery and Undo fit without scrolling. |
| Medium | Leaving a changed preview via Program or Back could silently discard it. | Program/task switching is disabled while a pose is pending; Back gives a record/update/reset instruction. Travel and Arm remain available to finish the point. |
| Low | New/Save/Open looked ready during startup before their handlers existed; an immediate Open attempt did nothing. | File buttons remain disabled until initialization and handlers are complete. Footer actions also start disabled. |
| Low | Movement-point labels were vertically cramped by competing responsive font rules. | Reserved two full text lines in each point button, retaining compact paging. |

## Verification

Browser checks used ordinary UI actions and imported test projects, without modifying runtime application state. Downloads were verified from the actual saved file. Revised layouts were measured at 360 × 640, 390 × 844 and 844 × 390, with desktop interaction at 1363 × 936. These are browser viewport checks; physical touch devices and virtual keyboards were not certified.

Automated suites passed:

- `home-workflow-tests.mjs`
- `home-builder-tests.mjs`
- `house-project-tests.mjs`
- `home-discovery-tests.mjs`
- `house-walk-tests.mjs`
- `house-exploration-door-tests.mjs`
- `house-navigation-tests.mjs`
- `house-support-tests.mjs`
- `home-start-contact-tests.mjs`
- `home-adversarial-contact-tests.mjs`
- `house-feasibility-tests.mjs` (standard and alternative arm lengths)
- `static-tool-contact-tests.mjs`

The unchanged combined-tool robot completes bin, flower, hinged door and package with real simulated contact, placement and withdrawal. The alternative 115/95 cm main links also pass all four jobs. Specialist tools pass their five advertised supported task combinations. A hook on the flower route fails after excessive tilt; a fork on the bin route fails without engagement; a package route through the closed door fails. These counterexamples must not receive completion credit. Idle programs, collisions, object support/release, wheel constraints and saved task dependencies are covered by the other suites.

## Remaining limits / critical judgment

- Fit is not the same as comfort. A short landscape screen and small phone use compact targets and leave less space to judge contact; a laptop or tablet remains a stronger classroom choice. Full keyboard-only floor placement and screen-reader 3D interaction remain incomplete.
- Exact contact and withdrawal still demand many points. The reference examples have 11, 15, 19 and 27 points; they establish achievable solutions, not a reasonable completion time for every student. An optional worked contact example should be trialled with students before adding further complexity.
- There is no guarantee that any arbitrary arm or tool will work. The new probe checks the starting pose only; full path, reach, tipping and support are still tested during execution.
- The house remains schematic. This round fixes interaction and responsive layout; it does not introduce higher-fidelity furniture or a new visual style.
- No claim is made that all hardware, browser, zoom or assistive-technology combinations were tested. Observe several Grade 7 students without verbal coaching before treating the workflow as classroom-validated.

Temporary viewport harnesses are excluded from publication.
