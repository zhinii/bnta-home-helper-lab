# Linked arm planner and finished task demonstration

Implemented 3 December 2026.

## User-visible changes

- Intro has independent Before/Finished views. Finished physically places each object at its intended destination, including an upright bin; the package view opens the door visually. These are previews, not awarded task results.
- New 118-second working-example movie shows before/after comparisons, evolving one arm, recording and four actual sequential physics runs. All objects are visibly released at completion. Chapters: Tasks 0s, Design 21s, Record 39s, Run tasks 49s.
- Planning edits the actual robot through Bin, Pot and Package. The mobile omni base and universal gripper are supplied. Students adjust link lengths, movement axes and joint angles, add/delete links and undo.
- Desktop shows live 3D, measured top/side task drawing, and editable top/side arm diagram together. Compact screens have explicit view tabs. Drag handles update 3D immediately; invisible projection axes direct students to a better view or the angle control.
- Local workcell furniture, object dimensions and support heights come from the house scenario. Its stopping position is an example; students still program base motion in the actual house.
- Planning is not success checking. Recording and physical simulation decide whether a design works. Existing results are invalidated after design changes. Link-count changes clear incompatible programs, with Undo available.
- Older files with an unset/different base get a visible conversion step, keeping arm geometry and resetting incompatible starting programs. There is no unreachable base-placement stage.

## Browser verification

Managed preview tested at 1363×936, 1280×720, 1024×768, 360×640 and 844×390.

- Inspected each finished destination: upright bin, pot on window shelf, package on wall-backed indoor shelf.
- Dragged link-length handle 70 → 106.5 cm, changed angle 60 → 45 degrees, advanced through Pot/Package and confirmed the same values remained.
- Checked pickup/finished and top/side toggles, add-link and undo, arm editing after test failure.
- Verified movie opens, plays, chapter-seeks to 49s, and closes at desktop and phone sizes.
- Found clipped planning prompts at phone/landscape sizes, corrected layout, then measured panel scrollHeight === clientHeight at 360×640 and 844×390. Intro also fits 360×640. Compact screens deliberately show one selected viewport.
- Recorded a base motion, ran it, received the correct no-contact failure, and returned to edit the same arm.
- Reloaded and confirmed a fresh initial task screen.

## Automated checks passed

- home-design-plan-tests: safe starter, one design through tasks, Save/Open continuity, review flags do not award success, legacy preservation, six real-dimension contexts.
- home-arm-diagram-tests: exact FK, drag solvers, bounds, pointer capture, live redraw, cancellation rollback, keyboard edits and disposal.
- home-design-workcell-tests: six correct object/support contexts, bin orientation, resource isolation, stable live updates and camera framing.
- house-project-tests; home-workflow-tests; home-task-drawings-tests; home-builder-tests; home-draft-recovery-tests; home-student-guidance-tests.
- home-gripper-tests and home-gripper-failure-tests: physical grasp/lift/release, carried-object collisions, rejection of remote grasp, omitted release and premature release.
- home-gripper-feasibility-tests: one reference robot completes bin, pot, door and parcel, then survives Save/Open. Tutorial proof records zero collisions/drops in all four programs.
- Full ffmpeg decode of the 118-second movie; chapter/caption checks; visual review of encoded completed-task frames.

## Scope of verification

These are browser and simulator checks, not classroom trials or certification that every student design will succeed. The three-link starter is editable; the movie's working reference is one possible solution. Existing house physics and supplied gripper mechanics are retained.
