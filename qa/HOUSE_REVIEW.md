# House workflow verification — 28 November 2026

## Scope

The hutong is replaced by a furnished cutaway house. Three missions share one student-built robot and rigid end effector: stand up a tipped bin, move a flower pot to a sunny shelf, and open an unlocked outward-opening door before bringing a parcel inside. Delivery uses two successive programs so the opened door's actual pose remains an obstacle during parcel transport.

## Interaction checks

- Mission choices can be browsed without advancing. Delivery previews both the door and package.
- Robot builder starts empty. Choosing wheels and a clear floor position creates the base.
- Added two links and a fixed solid tool through the browser controls.
- Moved the base and a joint, recorded two points, inspected the point list and timing controls.
- Playback, pause, continue, failure feedback and returning to the failed point worked.
- Travel, Arm and Program panels fit at 320 × 568 without internal panel overflow after shortening the task hint. Delivery introduction also fits. Arm panel checked at 1024 × 768. Desktop house overview inspected visually.
- Whole-house, task and robot camera framing checked. Default bin/door views now look from inside; robot framing includes the entire arm.

## Automated checks

- App module dependencies and software renderer depth ordering.
- House project round trip, malformed points, legacy-design migration with old routes/results cleared, collider dimensions and task order.
- Long-hold support regression: the task object keeps responding to gravity when the tool lowers or moves away.
- Hinged door opens from physical tool contact; no-contact test does not open it. Closed door blocks travel and a sufficiently opened door permits passage.
- Full unchanged-robot replay passes all four programs with zero collisions and released objects supported at their destinations. The door remains at its actual 80.1 degree opening for the parcel route. The replay is defined in house-feasibility-tests.mjs, using ordinary rounded base/joint movement points in qa/house-programs.mjs. Waiting alone must fail each task; pause must stop simulated time.

## Limits

These are developer interaction and simulation checks, not observation of Grade 7 students. The browser environment uses the compatibility renderer; GPU shadows were not visually verified. Simulation does not establish motor torque, strength or manufacturability. The QA reference robot is not prefilled in the student builder.
