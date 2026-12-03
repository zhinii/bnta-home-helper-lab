# Home Helper Lab — interface and task audit

28 November 2026. Developer walkthrough and physical replay; not a student study.

## Fixed findings

| Finding | Fix |
| --- | --- |
| Room camera changes left the old task heading visible | Room name and selected room now follow the room view. |
| Default overhead previews hid object heights and door form | Task previews begin in 3D; Top view remains available. |
| Tool fit clipped the comparison stand | Fit uses the actual tool/reference bounds, excluding the background grid. |
| Tool editor showed a solid surface where the real task has fork insertion gaps | Reference supports now use the same collider geometry as the house. |
| Door was absent from tool references | Added a door comparison at push-plate height. |
| Door description implied unlocking alone releases a latch | Explicitly states that the latch is already released. Opening still requires physical tool contact. |
| Tool dimensions switched units without explanation | Scene dimensions consistently use centimetres; print export clearly states 1:10 scale. |
| Invalid connectedness feedback used a green status box | Invalid tools use an error treatment and explain overlap/cut recovery. |
| No direct way to undo a deleted or reordered program point | Added program Undo beside the time field; disabled when the latest undo belongs to another stage. |
| Fix point loaded the preceding pose instead of the point being edited | Recovery opens the selected point's saved pose, consistent with normal Edit. |
| A corrected joint input left the old error visible | Valid joint input clears the error. |
| Doorstep support rails appeared to float | Added physical risers joining them to the tray. |
| Completion cards hid Save/Export on short phone screens | Removed point counts, shortened reflection and retained both actions. |

## Browser control coverage

- Mission tabs and delivery subtask tabs; no automatic advancement when browsing.
- Introduction dialog, forward/back stage navigation, all room buttons, house/task/robot/top cameras, floor distance measurement.
- Driving/omni choices, clear starting-point placement (including obstacle rejection), add/delete/select arm links, all joint axes, numeric angles/length, slider, invalid numeric input and Undo.
- Four tool shapes, solid/cut modes, duplicate/delete, selection, Undo, all three position/size/rotation fields, and object references.
- All six travel controls, small/large moves, click-floor teaching, joint selection/angle controls, record/wait/reset, point selection including beyond the first six, timing, order, edit/update/cancel, delete/Undo.
- Run, pause/continue, stop/edit, retry, failed-point recovery; invalid-file rejection, JSON save/open, completed-project restoration and STL export.

## Verification

- Full physical replay passes bin, flowers, door and package using one unchanged rigid-tool robot, with zero collisions and no drops. A second robot with different shoulder/elbow lengths also passes all four programs using recomputed recorded poses.
- Four completed results survive project normalization and reopening. Waiting alone fails all tasks. Closed doors block routes; actual tool contact opens the hinge. Long-held objects follow lowering supports and fall when released.
- Numeric input, connected starter shapes, module resolution, renderer depth ordering, project validation and shared contact physics regression suites pass.
- Compact layout checks cover the introduction, exploration, base, arm, tool, travel, arm teaching and point list at 320 × 568. Larger layout samples include 390 × 844, 1024 × 768 and 1280 × 720. Panels are checked by rendered client/scroll dimensions as well as screenshots.

- Browser playback completed the bin and flower missions and advanced between them without replacing the robot. Door/package replay passed in the same production simulation engine through automated integration tests.
- Downloaded JSON contains all four completed results. Downloaded STL passes its binary length/triangle-count check (936 triangles).
- Final 320 × 568 checks: program 299/299 px, disconnected tool 269/269 px, completion 319/319 px (client/scroll height). Save and Export remain within the completion panel.

## Practical limits

The scene is a simplified furnished teaching house, not a building survey. A fixed fork is helped by visible raised supports under the plant and package. The door is intentionally unlatched. Two successful arm configurations establish simulated feasibility, not ease for every student or every robot. Torque, structural strength and print tolerances are not simulated. Browser graphics testing used the software fallback because WebGL was disabled; GPU shadows and real classroom device performance remain unverified.
