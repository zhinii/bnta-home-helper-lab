# City context: UI/UX audit and verification

Reviewed 28 November 2026. The surrounding neighbourhood is a visual teaching composition informed by real Lanman Hutong photographs. It is not a measured reconstruction of those city blocks. The seven robot tasks retain their previous physical geometry and dimensions.

## Audit findings and implemented changes

| Finding | Change checked in the code |
|---|---|
| Additional paved streets could look available to the robot. | A teal mission outline, a single mission-area label in City view, and explicit “view only” feedback distinguish scenery from the working area. |
| Floor measurement previously accepted points on an infinite plane outside the task area. | Placement, route clicks and measurement use the same mission-floor check; foreground context geometry is also rejected by the click handler. |
| A city-sized overview could make pickups and destinations unreadable. | City, Mission area, Job and Robot views keep separate framing. City view shows one area marker; Job view frames the actual source and destination. |
| Top-view resizing previously lost the selected framing target. | Framing mode and top/3D orientation are retained separately and reapplied after resize. |
| Extra controls could crowd the student workflow. | City view is offered during introduction/exploration; later stages retain the controls relevant to designing and running the robot. |
| Applying close-up subdivision to large background buildings would increase software-rendering work. | City meshes carry a context flag and use a coarser 300 cm subdivision threshold, while the task scene retains its finer treatment. |
| A visual expansion could invalidate saved results or alter successful routes. | City scenery is separate from floor regions, physical colliders and task objects. The pre-change scene fingerprint and object models are preserved. |

## Automated checks completed

All commands below exited successfully:

```sh
node hutong-city-tests.mjs
node hutong-project-tests.mjs
node hutong-feasibility-tests.mjs
```

The new city suite passes **8 tests**:

- All seven task definitions, 122 physical colliders, floor regions and the saved-work scene fingerprint match the pre-change baseline.
- All dynamic task meshes, local transforms and materials match the preceding release; there are still six physical objects, with one can shared between the two watering tasks.
- Every above-ground city triangle stays outside the original mission bounds. The city context is independently disposable and excluded from the physics collider list.
- Mission-floor clicks accept valid work areas and reject outer streets, continuation lanes, roofs’ ground footprints and invalid coordinates.
- Base centres near the edge are rejected when the complete footprint would extend beyond the floor.
- Both ordinary and omni wheels reject routes out through the four sides and reject shortcuts between valid endpoints through non-mission space.
- Actual OrbitControls and camera projection fit city bounds, mission bounds and all seven task source/destination sets at aspect ratios 2.2, 1.4, 1 and 0.5, in top and 3D orientation.
- City meshes retain the coarse-rendering flags and remain within the geometry budget: **52 meshes, 16,112 raw triangles and 27,984 coarse fallback triangles**.

The existing project-validation suite passes **17 tests**, covering file validation, stale completion invalidation, sequential endpoints, base placement and water-state persistence. Both previously saved QA project files reopen with their designs and programs intact and no scene-change notice.

## Full mission regression

Both existing robot designs were replayed without modifying their tools or programs for this visual expansion. Each used the same connected static tool through the complete sequence, retaining actual robot endpoints, placed objects and remaining water between jobs.

| Task | Recorded moves | 95/85/20/15 cm arm | 105/75/20/15 cm arm |
|---|---:|---|---|
| Stand bin upright | 14 | Pass | Pass |
| Collect paper litter | 20 | Pass | Pass |
| Collect foil litter | 18 | Pass | Pass |
| Deliver parcel A | 17 | Pass | Pass |
| Deliver parcel B | 19 | Pass | Pass |
| Water garden planter | 24 | Pass | Pass |
| Water courtyard planter | 23 | Pass | Pass |

All fourteen successful runs finished with actual contact, destination support, complete release, **zero collisions and zero drops**. Each design also passed seven wait-only rejection cases, an empty-tool rejection case and a blocked-route rejection case. No success, contact or object positions were injected to make the programs pass.

## Browser walkthrough

The updated app was exercised in the browser using its real controls. All seven job previews retained the exploration stage and displayed the relevant object and destination markers. City view, Mission area and Job view switched correctly. City/Top selection persisted through an in-page viewport resize.

Screen-fit checks covered 1280 × 720, 1024 × 768, 390 × 844 and 320 × 568. The exploration interface fit each viewport without page scrolling; the 1280 × 720 and 320 × 568 checks also confirmed no visible buttons or inputs outside the viewport. The programming controls remained visible at 320 × 568. A phone at this smallest size necessarily has a much smaller 3D workspace than a laptop.

Background clicks were rejected in measurement, base placement and route preview modes with explicit view-only feedback. A valid measurement start point was accepted. Existing selected starting position and recorded-move count remained unchanged after rejected clicks.

This browser had WebGL disabled, so the actual walkthrough used the software renderer. A visual artifact on background pitched roofs was corrected by removing hidden house top faces beneath those roofs, then rechecked. The city regression suite was rerun after that geometry change. The console showed the expected WebGL fallback and browser-extension messages, with no observed application exception.

## Verification limits

The numerical camera checks verify projection, not whether every sign is visually legible or whether a roof occludes a task from every freely rotated camera angle. Browser observations above are separate from the automated counts; this session did not provide a GPU/WebGL visual check. Geometry counts are a performance budget, not a measured frame-rate guarantee on student devices.

The robot base is constrained to mission paving and background objects are not task objects. These tests do not assert containment of every possible arbitrarily long custom arm within the mission outline. Motor strength, wheel traction, printed-part durability and real fluid behaviour remain outside this teaching simulation. No classroom trial with students has been conducted.
