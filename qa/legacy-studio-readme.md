# BNTA Robot Studio · v3

A buildless browser application for Grade 7. Students choose kitchen, bedroom, classroom litter or potted-plant missions; place a fixed or mobile base; build a serial arm; design a rigid end effector; then program, test and revise it. Every working tool is student-designed and static. There is no grab command or automatic object attachment.

## Current features

- **Consistent 1:10 scenes.** Rooms, furniture, objects and robots share model-millimetre coordinates: 100 model mm represents 1 real metre. Scene metadata declares scale, revision and units. Object mass is the real-reference mass in kilograms, not a robot payload rating. Objects begin on appropriate tables, benches, floors or slatted stands; destinations have actual supporting surfaces and container rims.
- **Editable arms and tools.** Local-axis joints have link dimensions, angles, limits and ordering. Base movement checks its complete footprint against the floor bounds. Box, cylinder, wedge and ring primitives support additive/subtractive CAD, transforms, typed dimensions, mirroring and duplication around the protected 32 × 24 × 5 mm mount. CAD runs in a worker; stale or disconnected geometry cannot be exported or executed.
- **Inspectable programs.** Live numeric controls and sliders share the same joint values. Saving a pose creates a reusable pose only; students explicitly add it to the program. Pose cards expose joint/base values and support renaming, updating and removal. Timed joint moves, mobile drive/turn, waits and repeat groups support Run, Pause, Step and Reset. Repeat children stay visible and editable.
- **Contact-based task checks.** Rapier uses the tool mesh, robot link/joint/base/wheel colliders, furniture and task-object colliders. A self-contact guard ignores intended adjacent-part connections while reporting other robot intersections. Success requires engagement, transport, actual destination support, release from every robot part and settling. Tipping in upright missions, drops and obstacle/self contacts invalidate the route; hovering over the destination is insufficient.
- **Recoverable work and evidence.** Device save status and failures stay visible. Invalid drafts are preserved for repair; recovery offers retained original data and available backups. JSON save/open, New project and Undo/Redo support revisions. Recorded attempts contain metrics, reflection and a complete design/program snapshot that can be restored. Editing a tested design invalidates its previous result.
- **Accessible learning flow.** English/Chinese text, guided practice, coordinate references, pose details and a bilingual printable guide support the four stages. Header actions remain reachable on phones. Static-tool STL and flat link-blank exports support later prototyping.

Dependencies are vendored. Runtime uses no AI API, external CDN or remote student database. Projects stay in the current browser unless downloaded; a downloaded project file is the portable backup.

## Files

`dist/studio/main.js` coordinates the interface and execution. `environments.js`, `robot.js`, `program.js`, `hand-cad.js`/`cad-worker.js`, `simulation.js` and `project-store.js` separate scene, kinematic, program, geometry, physics and persistence logic. `dist/guide.html` contains the bilingual lesson guide and worksheet. `dist/arm-guide.html` and `dist/prints/` describe a separate manual teaching arm, not an exact export of every studio robot. The earlier static designer remains at `dist/legacy-tool.html`.

## Verification

Run the repository's current checks from its root:

```sh
for suite in \
  geometry-tests hand-tests robot-program-tests \
  physics-tests physics-regressions scene-tests \
  project-store-tests mission-integration-tests integration-task-tests
do
  node "$suite.mjs" || exit 1
done
```

The checks cover solid geometry and export, kinematic agreement and bounds, duration/repeat validation, scene scale and support placement, persistence/recovery, full-robot contact regressions and end-to-end mission fixtures. The final combined run passed all 25 Node test entries, including successful contact-based programs in all four furnished scenes and seven mission failure cases. See `qa/README.md` for the exact tool strategies and coverage.

Browser QA has checked all four scenes visually, 320 px and 768 px layouts without horizontal overflow, zero-duration reload/repair, Chinese validation messages, CAD Undo/Redo and result invalidation after recording an attempt and editing its program. A browser garden run completed at 26.1 simulated seconds and was recorded successfully. Browser checks also confirmed visible repeat contents, restoration of a recorded design/program snapshot, an exported 664-triangle STL, and JSON preservation of the original successful snapshot alongside later program edits. These checks establish the tested cases, not every possible student design.

## Deliberate limits

The robot follows commanded kinematics; obstacle and self intersections are reported rather than resolved by motor forces or a physical stall. Contact, gravity and friction are simplified. Laundry and paper are rigid; plant foliage is decorative. Fabric deformation, liquids, soil, motor torque, structural strength and dynamic base stability are not modeled. A simulated pass is not a physical payload or safety certification.

Link STL exports are flat blanks with M5 pivot holes. Arbitrary joint housings, powered bases, motors and controllers are not included as a complete printable assembly. The manual teaching kit provides a separate route to physical tool trials. Physical assembly, fit and function remain untested, and a Grade 7 student pilot has not yet been conducted.
