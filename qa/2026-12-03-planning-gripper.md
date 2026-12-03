# Planning views and universal gripper — December 3, 2026

The planning stage now provides top/side task drawings derived directly from world-data: bin dimensions and orientation; pot diameter/body height, table/shelf heights and shelf/clear footprints; parcel dimensions and shelf height/footprint. The drawings show start and goal separately, not a house route map. Students still choose their own reach estimate, link lengths and joint axes. Their editable My plan follows them into building.

New projects use one two-jaw universal gripper. Open/Close are visible preview controls and explicit recorded waypoint state. Close is applied at the waypoint endpoint. Objects must fit between the actual jaw volumes to attach. Opening removes the attachment so ordinary gravity, supports and release checks apply. Held-object environment collisions fail a test. The empty closed gripper can carry over from a completed door push without attempting to pick up the next object. Old fixed-tool projects remain loadable and may explicitly switch to the new gripper.

The grasp is a simplified classroom fixed constraint, not a torque, friction or force model. This is a design/programming simulator, not a physical gripper manufacturing guarantee. The previous fixed-tool STL export is therefore not offered for the actuated gripper.

## Validation

- `home-gripper-feasibility-tests.mjs`: one 110/90 cm primary-link arm completes bin, pot, hinged door and parcel sequentially, with zero collision failures and all objects released; complete project survives normalization/Save/Open. Reference file in qa/universal-gripper-reference.robot.json.
- Additional 100/100 cm primary-link arm: same four tasks succeed using independently calculated joint poses.
- `home-gripper-tests.mjs`: all three shapes fit, lift, release; remote gripping rejected; carried object against an overhead beam registers a collision; waypoint/edit/wait/grip validation and fingerprints.
- `home-gripper-failure-tests.mjs`: remote closing, omitted release and premature release do not award completion.
- `home-task-drawings-tests.mjs`: all six drawings agree with actual scene object/surface/shelf data and have accessible descriptions.
- Current home/house suites passed: house-project, home-workflow, home-planning, home-draft-recovery, home-student-guidance, home-briefing, home-builder.
- Legacy `home-generic-tools-tests.mjs`: both former static tools, two arm geometries, all tasks, release and Save/Open pass.
- `home-project-tests.mjs` is an obsolete alias for the hutong suite; it still expects seven hutong tasks. It was not used as a release gate; current `house-project-tests.mjs` covers the four house programs.
- Browser: 1280×720 laptop, 360×640 phone, 844×390 landscape. Planning question progression, add/edit planned links, task/view switching, base selection/placement, arm length input, gripper open/close geometry, recording Close, test failure and Fix point editing checked. Diagram/caption overlap and short-screen recording status clipping repaired and visually rechecked.
- Browser environment lacks WebGL, so scene checks exercised the software-rendering fallback. No claims about device GPU performance.
- Tutorial regenerated to 102 seconds with a planning chapter, the universal gripper and successful runs from the same physics engine. Full ffmpeg decode passed. Browser video duration, playback advancement and chapter seeking checked.

New visits still start fresh. Save/Open preserves the student's plan, design and program actions.
