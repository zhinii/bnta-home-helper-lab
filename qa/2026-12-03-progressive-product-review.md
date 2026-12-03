# Progressive arm release review — 3 December 2026

## Learning and physical correctness

- Blank fixed standard base on every fresh visit. Links and gripper are added explicitly.
- Three-axis parcel positioning, fourth-axis level pot lift, fifth-axis held bin roll.
- Shared first three reference links remain unchanged as wrist pitch and roll are added.
- Parked origin and geometry ranges enforced in the physical runner; no base movement workaround.
- Full-range reach/orientation proofs and negative physical tests establish why the earlier configuration fails the next constraint. These claims apply to this kit and workcell.
- Six positive physical replays (3/4/5-axis checkpoints plus final five-axis arm on all three tasks) pass with zero collisions or drops, supported release and tool clearance.
- Negative tests reject missing orientation control, leaving the lift guide, moving the base, remote grasp and omitted or premature release.

## Browser walkthrough

Exercised the actual UI, with WebGL disabled and the software renderer active:

- Added 3 links and gripper from the bare base; passed parcel planning.
- Continued with that arm, added wrist pitch; passed pot planning.
- Continued again, added wrist roll; passed bin planning.
- Recorded 7 parcel, 7 pot and 8 bin action groups individually; all three programs passed and the completion screen appeared.
- Downloaded the completed project, reloaded a fresh page, reopened that exact file, and confirmed all eight bin action groups and five links remained. Imported results correctly required verification again.
- Verified repeated keyboard edits keep focus and obey per-link kit ranges; Undo restored previous lengths.
- Checked blank start, attached-tool visibility, live diagram/3D updates, source/goal stills and upright bin target.
- Checked 390×844 phone, 1024×768 tablet and 844×390 landscape layouts using an iframe viewport harness. Navigation stays visible; compact layouts use three view tabs and independently scrolling controls. Harness removed from the release.
- Played the new 90-second MP4 in the browser: readyState 4, duration 90, no media error. Offline full decode also passed.

Observed defects corrected: grouped actions lost on save/open; live gripper gap mismatch; labels colliding at short wrist links; completion navigation resetting the object; missing keyboard focus after diagram rerender; invalid numeric entry diverging from the displayed arm; and previous/current design preview confusion.

## Limits

The simulation covers kinematics, contact, collisions and supported placement. It does not assess real motor torque, material strength or printing tolerances. Browser visual QA used the compatibility renderer; GPU-specific rendering was not available. A failed automatic planning sample does not prove that no possible alternative program can work for that geometry.
