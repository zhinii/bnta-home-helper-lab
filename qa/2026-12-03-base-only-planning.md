# Base-only iterative planning review · 2026-12-03

## Behavior

New planning contains the supplied standard mobile base and zero links. The demo remains separate. Students explicitly add each link, choose its joint movement, and edit length and angle. Diagram, live model and task dimensions remain available; the same robot is carried across bin, pot and package tasks. Task context is projected at the same real-centimetre scale as the arm. Empty arms have no detached gripper or mounting plate.

The opening offers the working movie immediately and keeps it available later. Each task has adjacent start/finish 3D pictures; the finished scene can be selected directly. The movie has chapter playback and three buttons that pause at the actual intended placements. The existing physically tested example uses thicker links and the revised gripper appearance; the contact dimensions are unchanged.

## Browser verification

Checked the running static app in the available cloud Chrome compatibility renderer:

- Desktop 1363 x 936, tablet 1024 x 768, phone 390 x 844, landscape 844 x 390.
- Opening movie, close/start controls, chapter play, paused goal seek (13 seconds for pot), resume playback.
- Base-only new project; disabled progression before adding a link.
- First, second and third added links; direct diagram keyboard length changes reflected in numeric fields and live model.
- Repeated keyboard changes retain focus (70, 75, 80 cm).
- Switching tasks retains edited link lengths; source/finish switches preserve arm geometry.
- Phone view tabs expose edit diagram, live 3D and task dimensions without page scrolling.
- Planning-to-program transition, base movement, recorded position, test playback, failure feedback, return to edit the same arm.
- The deliberately incomplete one-point program failed honestly because it did not contact the object.

The final source review also caught and fixed a stale live-preview cache after drag cancellation: returning to the committed value now clears the preview, as do undo and opening a project.

## Automated checks

Passing current suites: home-design-plan, home-arm-diagram, home-arm-context, home-design-workcell, home-builder, home-gripper, home-gripper-failure, home-workflow, house-project, home-task-drawings, home-start-contact, house-door and home-gripper-feasibility. JavaScript syntax and git whitespace checks passed.

The start-contact test now uses an explicit short, upright collision fixture because the newly added default shoulder is intentionally clear of the base. The obsolete home-project-tests entry imports historical hutong-project-tests and fails against the current house schema; it was not used as the active project suite. Current house-project tests pass including save/reopen and legacy migration.

Movie generation reran all four sequential physics programs at 120 Hz: bin, pot, door and parcel succeeded with zero collisions/drops and no held object at completion. Full MP4 decoding passed; final file is 118 seconds, H.264, 1280 x 720 at 20 fps. The proof JSON and reproducible rendering script are retained.

## Limits

The browser environment used the compatibility renderer; GPU WebGL appearance was not independently exercised. This remains an educational kinematics/contact simulation and does not test physical motor torque or structural strength.
