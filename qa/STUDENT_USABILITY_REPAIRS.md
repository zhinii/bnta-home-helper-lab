# Student usability repairs — 1 December 2026

Implemented against the student-perspective review of v25. This is an expert walkthrough and automated regression exercise, not a study with students.

## Changes and observed outcomes

| Problem | Repair | Verification |
|---|---|---|
| A new student could miss Add link among ordinary buttons | Make the first Add link the primary action; explain turning versus bending joints | Fresh project walkthrough; builder regression tests |
| Camera Forward competed with robot movement | Label walking explicitly as movement of the view; show walking controls only for exploration/placement; retain drag-to-look and labelled view shortcuts in construction/programming | Desktop and compact-screen walkthroughs |
| Robot was offscreen, or hidden by a door, while being controlled | Enter teaching in robot view; return to it on manual movement; follow an offscreen/occluded robot during replay; replace sampled visibility with exact segment/box intersection | Reproduced closed-door obstruction, then verified clear interior view; thin/rotated-door automated cases; browser replay |
| First recorded points were unexplained | Separate Move base, Arm and Positions; guide first movement, first recording and second recording; explicit confirmation; disable unchanged recording; preserve reset/cancel | Fresh two-point program, failed test and point repair |
| Too many programming actions appeared at once | Keep teaching controls together; show timing, waits, ordering and editing in Positions; reveal floor-route picking after the initial two points | Desktop, 360 × 640, 844 × 390 layouts |
| Wait could be mistaken for an appended action | Insert after the selected point and copy its pose independently | UI insertion + Undo; regression tests for index bounds and pose isolation |
| Tool/base collision appeared too late and recommended irrelevant repairs | Validate the starting design during construction; outline touching parts; block teaching while invalid; distinguish self-contact from scene obstacles | One 20 cm turn link + fork rejected; 65 cm length adjustment clears the reproduced collision |
| A failed run encouraged another unchanged run | Make Fix point primary; open that position with the robot visible | Deliberately incomplete two-point run |
| Scenery taps were silent; an observation could imply an unsupported task | Explain scenery clicks; add an explicit job review before building; retain the student's original words | Scenery click; “Water the flowers” is preserved while the review explicitly describes moving the pot |
| Added guidance crowded small screens | Remove duplicate repair actions in the arm editor; compact warning in the custom tool editor opens See & fix; prioritise invalid-input messages | Measured panel scrollHeight against clientHeight; fixed reproduced landscape overflow, including invalid input and custom shape modes |
| Mobile notification was partially offscreen | Correct the mobile visible-toast transform | Checked notification bounds and visible text after reopening a fixture |

The existing scene, one-robot rule, fixed tools and task physics are preserved. Job review does not automatically assess the quality of students' written ideas. Delivery still requires the robot to open the unlatched front door first.

## Regression evidence

All 15 regression scripts passed in the full run:

- home-workflow-tests.mjs
- home-builder-tests.mjs
- house-project-tests.mjs
- home-discovery-tests.mjs
- house-walk-tests.mjs
- house-exploration-door-tests.mjs
- house-navigation-tests.mjs
- house-support-tests.mjs
- home-start-contact-tests.mjs
- home-adversarial-contact-tests.mjs
- house-feasibility-tests.mjs
- static-tool-contact-tests.mjs
- home-draft-recovery-tests.mjs
- home-draft-store-tests.mjs
- home-student-guidance-tests.mjs

The physics checks completed bin, flower pot, door and package with one unchanged robot. Specialist fork/hook checks passed, and wrong-tool and skipped-door cases failed as intended. Draft recovery, stale-tab protection, unchanged edits, insertion and cancellation remain covered. Seven relevant scripts were rerun after the final camera/workflow changes and passed. JavaScript syntax and git diff whitespace checks passed.

Browser checks covered a fresh student journey, scouting/scenery, job review and room switching, floor placement, short-arm self-collision and repair, two recorded positions, wait insertion/Undo, failed-run repair, saved-project import, six visible waypoint cards, custom shape editing, invalid dimensions, pause/resume, and a successful bin replay. Responsive checks used 1363 × 936 desktop plus 360 × 640, 390 × 844, 844 × 390 and 1280 × 720 iframe viewports. Temporary harnesses were removed before publication.

## Limits

- No actual Grade 7 students participated. Independent student observation is still needed to establish comprehension and lesson duration.
- The browser used the existing compatibility renderer because WebGL is disabled in this review environment. GPU performance and real touch-device behaviour are not certified here.
- Compact screens fit the tested controls but leave less room for examining physical contact. Desktop/tablet testing is more representative of precision design work.
- Keyboard-only 3D placement and full screen-reader access to the scene remain incomplete. This is not an accessibility certification.
- The simulator checks supported geometry/contact; it does not validate a manufactured robot or automatically interpret arbitrary written tasks.
