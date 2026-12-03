# Current-scene mission verification

These are internal QA projects using file format version 3. Kitchen uses scene revision 3; classroom and garden use scene revision 4; bedroom uses scene revision 5. They are not student defaults or prebuilt hands offered by the app. Each file contains its own arm, connected static CAD tool, starting pose and complete program, and can be imported into the studio. The `studio-v3-` filename identifies the project format, not the scene revision. Older projects without a saved student-flow state infer their completed stages when imported.

Run the complete contact-based integration suite from the repository root:

```sh
node mission-integration-tests.mjs
```

Use `--mission=kitchen` (or `bedroom`, `classroom`, `garden`) for one mission; `--trace` prints one-second base/object/tool samples and events. `--write-fixtures` writes the verified projects to this directory and `/workspace/shared/`. The legacy `integration-task-tests.mjs` command runs the current garden fixture and checks its sideways carrying travel; `--write-fixture` also saves it as `/workspace/shared/robot-studio-qa.robot.json`.

| Mission | Static tool and real interaction | Arm joints | CAD shapes | Room / robot colliders |
| --- | --- | ---: | ---: | ---: |
| Kitchen | A hook threads the mug handle; a fixed tip prevents slipping. The raised tool spine clears the serving-tray rim. The program lowers the mug, unthreads the hook, then raises the empty tool. | 2 | 6 | 31 / 14 |
| Bedroom | An edge cage surrounds the overhanging sock bundle. The arm lifts it, the omni base turns into the central aisle while wrist yaw keeps the tool facing forward, and the robot carries it to the basket against the rear wall between the nightstand and desk. It rolls the entire rigid tool to deposit the bundle inside the floor-standing basket. | 5 | 7 | 34 / 20 |
| Classroom | An offset two-tine tool enters below the paper ball and tips back to collect it. The mobile base travels along the front aisle to the distant bin. The tool lowers close to the rim and withdraws; the bin edge removes the ball from the tines. | 2 | 4 | 120 / 14 |
| Garden | Two fixed tines enter the real slots between a plant stand's rails. The omni-wheel base carries the lifted pot sideways to the lower stand across the garden, then the tool withdraws below its base. | 2 | 3 | 43 / 14 |

The classroom and garden travel challenges place the task areas on opposite sides of the room. The bedroom now places the basket against the rear wall, requiring a longer route from the laundry bench. Their measured base paths include approach, lift compensation, transfer, lowering and withdrawal:

| Mission | Pickup → drop-off centres (model mm, X/Y/Z) | Horizontal separation | Actual base path | Mobility assertion |
| --- | --- | ---: | ---: | --- |
| Bedroom | `[-105, 49, 91]` → `[10, 6, -180]` | 294.4 mm | 324.2 mm | At least 200 mm of travel while touching the carried socks; at least 100 mm displacement from the starting base. |
| Classroom | `[-100, 6, 165]` → `[250, 8, 155]` | 350.1 mm | 503.7 mm | At least 200 mm of travel while touching the carried object; at least 200 mm displacement from the starting base. |
| Garden | `[-180, 75, -5]` → `[180, 55, -10]` | 360.0 mm | 477.9 mm | The same travel/displacement checks, plus at least 300 mm sideways travel while carrying. The verified route carries sideways exactly 360 mm and keeps the same heading. |

At the scenes' 1:10 architectural scale, those task separations represent about 2.9–3.6 metres. The garden route demonstrates why sideways movement helps: the fork stays aligned with both plant stands while the base moves across the garden. The classroom uses a 78 mm shoulder link to fit its complete base footprint within the floor at the first pickup pose.

The saved pose labels show a teachable route. In the bedroom: lift the overhanging socks, move clear of the bench, turn into the central aisle, carry to the wall-side basket, roll the fixed cage and withdraw. In the classroom: enter under the paper, lift, raise, travel along the clear aisle, lower at the bin, then withdraw. In the garden: enter beside the stand rails, lift, move sideways across the garden, place on the destination rails, then withdraw. These are verification examples for teachers; the app's student flow still requires students to design their own static hand and save their own movement steps.

Every positive test builds the student hand through the actual CSG kernel, validates the program against that room's floor bounds, runs `ProgramRunner`, evaluates forward kinematics, and supplies every resulting robot body plus all environment colliders to `TaskSimulation`. Physics advances at 120 Hz and continues for two seconds after the final instruction, matching the app. No object transform, attachment, engagement flag, transport history or success state is injected.

The assertions require a connected CAD solid, observed hand contact, a lift of more than 7 model mm, transport through physical contact, a complete program, the entire base footprint within the floor, zero unwanted contacts, zero drops, no upright-rule violation, actual destination support, and final separation from both hand and robot. The long challenges also assert their current scene revision and pickup/drop-off separation. Actual displacement and travel while touching the object prevent a stationary arm or local base shuffling from satisfying the mobility check. All four positive projects pass these checks.

Seven negative checks also pass: a wait-only program fails in each of the four rooms; a cup resting on its tray but still touching its hook fails; disconnected CAD geometry is rejected; and a mobile base extending beyond the narrower bedroom floor is rejected. Lower-level failure cases, including drops, upright violations, false support, self-collisions and program validation, are covered by `physics-regressions.mjs`, `physics-tests.mjs`, `robot-program-tests.mjs` and `scene-tests.mjs`.

The fixtures establish feasibility in the implemented rigid-body model. They do not establish motor torque, printed-part strength, compliant fabric behavior, real wheel traction or manufacturing tolerances. Several hook/cage details are thin and deliberately retain the CAD editor's print-strength warnings. Real printing still needs slicer and mechanical review. The scenes use architectural scale 1:10; model dimensions and real reference-object masses are intentionally distinct from the loads a miniature printed arm could safely carry.
