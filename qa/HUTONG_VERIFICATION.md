# Hutong Helper Lab verification

## Scope

The scene is a simplified teaching environment inspired by Lanman Hutong. It uses real-world centimetres and a 1:10 printable tool scale. All success claims below concern the implemented browser model, not real motors, traction, printed-part strength or fluid dynamics. No student classroom pilot has been conducted.

## Browser walkthrough

The actual student app was exercised through the managed browser with its software graphics fallback:

- Mission and subtask selection changes the preview without advancing the workflow.
- Exploration offers separate Missions and Places views, plus distance measurement.
- The scene contains no robot until the student chooses a base.
- Choosing wheels does not unlock the next step until a clear starting position is selected.
- Arm building starts with no links; tool building starts with no custom shapes.
- Adding a connected tool enables programming.
- Recording a wait and running a deliberately unsuitable one-link robot produces a collision failure; it does not award completion.
- Back navigation returns to editable steps; task previews and completed-object positions are reset consistently.

Viewport checks used the actual app in a fixed-size iframe, at 1280×720, 1024×768, 390×844 and 320×568. Measured and visually checked intro, exploration, build/program and failure panels. Found and fixed a clipped instruction at 390×844 a clipped source link and a clipped base-placement message at 320×568. Six-move program pages, duration editing, arm controls and shape controls fit the same smallest viewport. Move duration commits on Enter and focus change. Longer route previews now use an overhead view so foreground roofs do not hide pickup or destination locations. The smallest phone viewport fits the controls but leaves a small 3D workspace; classroom laptop/tablet screens are preferable for modelling.

## Regression coverage

- `hutong-module-tests.mjs`: all named imports required by the app resolve.
- `home-builder-tests.mjs`: numeric editing and connected shape construction.
- `hutong-project-tests.mjs`: 17 checks covering format validation, invalid numbers, imported geometry, duplicate identifiers, scene/design/program invalidation, sequential endpoints, base placement and bounded watering state.
- `hutong-world-tests.mjs`: 9 checks covering mission coverage, physical source/target support, gate/navigation clearance for both wheel types, bin orientation, shared vessel and matching trash geometry.
- `hutong-engine-tests.mjs`: all seven no-op programs fail; invalid tools/programs are rejected; wall and wheel constraints apply; untouched bins cannot pass; one physical can persists.
- `hutong-water-tests.mjs`: capacity, volume conservation, fill alignment, pouring orientation, aim, physical contact, empty-vessel and excess/missed-water cases.
- `hutong-water-contact-tests.mjs`: one connected static cradle physically picks up, carries, pours from and releases a rigid jug. Component coverage uses hand trajectories, without injected success, object position or contact state.
- `hutong-water-fk-tests.mjs`: both plant tasks run sequentially with full robot forward kinematics and actual scene colliders, retaining the jug pose and remaining water. Both deliver 300 mL and return the released upright jug, with zero collisions/drops.

## Complete robot sequence

Two four-joint arms, with link lengths 95/85/20/15 cm and 105/75/20/15 cm, completed all seven tasks in order. Each uses the same 15-part connected static tool throughout; the second arm uses a slightly lower paper-pickup approach. Each next task receives the actual preceding robot endpoint, object positions and remaining water. No object pose, contact or completion is injected. The UI supports the tested 15 cm wrist link and editable move timing. The final recorded programs use whole-centimetre base positions and 0.1° joint settings.

| Task | Recorded moves, including travel | Result |
|---|---:|---|
| Stand bin upright | 14 | Pass |
| Collect paper litter | 20 | Pass |
| Collect foil litter | 18 | Pass |
| Deliver parcel A | 17 | Pass |
| Deliver parcel B | 19 | Pass |
| Water garden planter | 24 | Pass |
| Water courtyard planter | 23 | Pass |

Both variants completed every task with physical contact, supported release and zero collisions or drops. Seven wait-only negative cases, an empty tool and a blocked route were also checked for each variant. The root agent independently replayed this complete chain. QA projects retain programs but have empty results, so opening one does not award success.

## Design and reliability corrections

Delivery pads were moved outside courtyard gates to preserve a clear approach. Litter uses rounded discarded objects that a rigid fork or scoop can physically get beneath. The bin opens toward the lane, with a visible 120 × 120 cm upright-placement area on clear ground. The collection cart occupies an entrance recess. Both litter pieces may finish anywhere inside its physical floor rather than within arbitrary left/right halves. The water vessel pours from its visible rim rather than an invisible spout.

Changing the starting point invalidates task results. Rerunning a task clears its previous result and downstream results. A wait command cannot silently record an unrecorded movement. Opening a file clears measurement and transient control state. Old home-scene files are rejected with an explanatory message instead of being interpreted as hutong work.
