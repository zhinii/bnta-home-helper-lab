# Observation and live-tool update — 2026-11-28

## Student flow

- New projects begin with an unlabelled house, no robot, no suggested task list and no destination guides.
- Students visit rooms, select the bin, flower pot or doorstep package in the 3D scene, and explain an idea in their own words. The explanation is saved, not automatically graded.
- One job is enough to continue. Selected jobs can be edited or removed. Other jobs are not named in mission controls, tool references or target guides.
- Delivery includes opening the unlatched door before collecting the package.
- Arm angle and length range inputs preview continuously before release. A drag makes one committed edit for Undo; angle previews do not rebuild the CAD mesh.
- Tool choice: Fork, Hook, or Carrier + hook; small, medium and large options. Students can compare with their chosen objects, attach the tool and try joint movement, or open optional shape editing.
- Tool movement is a pose preview. The program test remains the physical contact/success check.

## Verification

- Browser: direct scene selection of all three objects; required explanation; save/edit/remove observations; one-job review; all-job delivery dependency; arm drag; preset changes; all size controls; tool attachment; joint selection; optional shape editing and return.
- Browser: desktop 1363 × 936, tablet 1024 × 768, and embedded viewport 320 × 568. Observation list with all three jobs, note editor, preset chooser, attached-tool controls and shape editor had panel scrollHeight equal to clientHeight. All options and continuation controls remained visible.
- `home-discovery-tests.mjs`: empty start; five task subsets; door dependency; observation persistence; invalid input; legacy import; guide tags; all nine preset/size combinations connected and valid.
- `home-builder-tests.mjs`: continuous input events preview before change; one commit per drag; existing numeric validation and connected starter shapes.
- `house-project-tests.mjs`: safe imports, saved work and scene consistency.
- `house-feasibility-tests.mjs`: the standard combined preset exactly matches the reference tool; one unchanged robot passes bin, plant, real hinged door and parcel with zero collisions. Individual selected-job completion and saved-result restoration pass; missing door completion invalidates package results.
- `house-door-tests.mjs`, `house-navigation-tests.mjs`, `hutong-raster-tests.mjs`: contact, passage, wheel constraints, obstacle clearance and rendering regressions passed.

## Limits

This is an engineering simulation, not proof of real hardware feasibility. Browser QA used software graphics because WebGL is unavailable in the test environment. Software mode lowers rendering resolution during manipulation and restores it afterward; frame rate remains device dependent. Fork and Hook are selectable design starting points, not guaranteed solutions to every job; the unchanged combined tool is the preset verified across all tasks. Explanations remain for student/teacher discussion, without automated correctness scoring.

## First-step unblock — 2026-11-28

The empty observation screen previously had a disabled Continue button and required an exact 3D object hit followed by a separate save action. The opening now offers an enabled “I found a problem” action. Students can enter the name of the object they independently noticed, without an answer list, and their proposed action. Common English and Chinese object names are accepted. Direct scene selection remains available.

“Save & continue” validates and saves the observation before advancing in one click. “Save & keep looking” keeps exploration open. Missing fields receive specific inline prompts and focus; scenery and unrecognized names do not select a task automatically. Existing saved ideas can still be edited or removed.

Verified in browser: empty discovery → identification → blank-name prompt → blank-note prompt → save and reach step two; save/keep looking; all three named objects; add another idea; three-job continuation into wheel selection; reopen existing idea and continue. At 320 × 568, the name/note editor including validation text and the three-job overview fit with scrollHeight equal to clientHeight. Re-ran discovery and project regression tests. No physics or robot behavior changed in this patch.

## Environmental clues — 2026-11-28

- The flower pot has bent stems, drooping flowers and a sun pictogram on its care label. Its shaded position contrasts with a warm, empty stand beside the window and a soft patch of daylight on the floor.
- The indoor delivery destination is a parcel rack: an empty upper receiving shelf, a smaller delivered box underneath, and a PARCELS sign with a matching box pictogram. Task wording consistently calls it the parcel shelf.
- The new rack backboard, lower board and stored parcel are physical obstacles. Pickup and destination positions are unchanged. Sunlight, labels and plant foliage are visual details.
- Browser review: kitchen overview, flower-pot close-up and hallway view; clues are visible before a task is selected, with no extra panel or answer list. Browser graphics used compatibility mode.
- Re-ran project persistence and the full physical task chain. The same unchanged robot completed bin, plant, hinged door and parcel with zero collisions; selected-job completion and door dependency checks passed.

## Household placement correction — 2026-11-28

Replaced all slotted stands and doorstep risers with normal flat surfaces. The 85 cm-high flower shelf meets the kitchen wall beneath the window and has visible mounting brackets. A smaller plant at one end establishes its household purpose while leaving room for the task pot. The 70 cm-high parcel unit sits against the hallway face of the bathroom wall, clear of the entrance and outward door swing; a stored box sits on its lower shelf. The delivery box starts on a 1.5 cm-thick doormat immediately beside the entrance, clear of the door swing. The porch is 3 m deep, leaving turning room around the package.

The task pot now has a normal tapered body and lip. The delivery carton has real carrying openings and a closed lid. Rendered shapes and physical shapes match. The combined static tool has wider auxiliary fork spacing to support the tapered pot and enter the carton openings. Revised demonstration programs lift and release both objects on flat surfaces without changing the robot between jobs. No object attachment, teleports, or disabled furniture collisions were added.

Verified the complete bin → flower → hinged door → parcel sequence with zero collisions, including save/open and selected-job checks. Placement regressions cover wall contact, objects resting on and fitting their surfaces, removal of raised fixtures, and entry circulation. Browser review covered kitchen, hallway and porch in compatibility graphics.
