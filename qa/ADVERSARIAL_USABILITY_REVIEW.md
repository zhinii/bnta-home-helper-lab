# Home Helper Lab — adversarial usability review

Reviewed 30 November 2026. Baseline source: `98efb94000a4b265a505b07684092fa3a6856883`.

## Verdict

The student workflow is functional, but the review found real navigation, editing, feedback and recovery problems. The fixes below improve reliability without changing the house tasks or the physical tool geometry. This was an expert review using browser interaction and automated regression tests, not an observed study with Grade 7 students.

## Findings and changes

| Priority | Reproduction / evidence | Change and verification |
|---|---|---|
| High | Double-clicking “Choose a tool” advanced from the arm straight to programming. | A rapid-activation guard keeps one deliberate press to one stage. Browser retest: double-click Save & continue stops at Explore. Regression also covers rapid keyboard activation. |
| High | Edit point 6, change its joint from 0° to 20°, then Cancel: the robot and angle field stayed at 20°. | Cancel restores a copy of the recorded point. Browser retest returns to 0°. Running and changing the point list are blocked until the edit is updated or cancelled. |
| High | A changed robot preview could be ignored when Run was pressed, with no clear indication that the new pose was absent from the program. | Changed previews say “Not recorded”; Run requires recording or resetting. Reset returns to the last recorded pose. Selecting a saved point remains a preview operation. |
| High | At 390 × 844, the arm-program panel clipped its task hint; an invalid angle clipped the error message. Measured content height: 395 px in a 371 px panel. | Reserved sufficient panel space. Retested invalid angle at 390 × 844 and 360 × 640: no clipped panel controls or error text. |
| Medium | Rewording or re-saving an already chosen observation unconditionally cleared all task results. | Observation wording preserves completed results and programs. Adding a new task still resets results because it changes the task sequence. Tested against the completed reference project. |
| Medium | Re-selecting an unchanged tool or other design setting could invalidate results unnecessarily. | Current preset re-selection is a no-op; unchanged mutations do not invalidate results or add undo history. Actual design changes still require testing again. |
| Medium | Moving point 7 earlier could leave the selected point on a different six-point group. | Selection and visible group are synchronized after edits. Browser retest shows point 6 selected in the correct group; deletion to one/zero points and boundary cases covered. |
| Medium | Camera Forward/Back and robot Forward/Back were visually similar. On small screens camera options also consumed much of the visible floor. | Robot controls explicitly say “Robot forward/back”; the viewing pad says “Camera only.” Compact layouts omit sensitivity settings. Placement hides the walking pad and its instruction no longer intercepts floor taps. |
| Medium | There was no visible fresh-project action on a shared device. | New offers Keep working or Save & start new. Verified the download event and return to empty discovery, with no robot chosen. |
| Medium | Failed JSON import exposed a raw parser error such as “Expected property name.” | A student-facing message explains that the file is invalid and current work is unchanged. Verified with malformed JSON. |
| Medium | Rebuilding the test panel during move changes replaced Pause/Stop nodes; one browser click hit a detached node. Rebuilding ordinary controls also lost keyboard focus. | Progress updates keep run controls mounted. Common editor controls restore focus on redraw; tabs expose their selected state. Pause/Continue/Stop and protected Open were retested. Full assistive-technology testing remains outstanding. |

## Browser checks performed

- Fresh start, identification by name, empty submission, unsupported scenery idea, cancellation, save-and-continue, room navigation and front-door opening/porch access.
- No preselected robot on a new project; wheel choice, floor placement, disabled progression with no links, add/delete/undo links.
- Fixed-tool choices and shape editor; invalid numeric shape position; tool-choice and shape-edit screens at 360 × 640.
- Seven-point program, grouping, earlier/later controls, deletion down to one point, timing, editing, cancellation, and backtracking.
- Intentionally unsuccessful test, visible collision explanation, Fix point recovery, Pause/Continue/Stop, and refusal to Open during a running/paused test.
- Save download, completed-project import, malformed import preserving work, and STL export download. New's save-and-reset flow was verified in the top-level app. The responsive iframe harness did not expose a download event, so download verification was repeated in the top-level app.
- Viewports: 1363 × 936 desktop; 1280 × 720 laptop; 1024 × 768 tablet; 390 × 844 and 360 × 640 phones. These are browser viewport checks, not physical-device certification. No document scrolling was needed in the exercised states. Phone error panels were measured, not merely inspected in the accessibility tree.
- Optional mouse look fell back to drag-to-look in the cloud browser. This was a handled capability limitation, not a dead end.

## Automated checks passed

`home-workflow-tests.mjs`, `home-builder-tests.mjs`, `house-project-tests.mjs`, `home-discovery-tests.mjs`, `house-walk-tests.mjs`, `house-exploration-door-tests.mjs`, `house-navigation-tests.mjs`, `house-support-tests.mjs`, `house-feasibility-tests.mjs`, `static-tool-contact-tests.mjs`.

The actual-contact feasibility test completes bin, flower, door and package tasks with one unchanged robot. The specialist contact suite completes all five advertised fork/hook task combinations. This demonstrates an achievable solution; it does not mean arbitrary student designs will work. Full four-task execution was verified through the simulation tests; live-browser testing covered workflow, replay controls, and failure recovery, not manual authoring of four successful programs from scratch.

## Remaining usability limitations

1. **Small phone screens are still a compromise.** Controls can fit while the 3D workspace is too small for comfortable hook/rim alignment. Several compact controls are only about 30–34 px tall. Prefer a tablet or laptop for sustained construction and programming; physical Android/iPad touch and virtual-keyboard testing remains necessary.
2. **Successful manipulation is demanding.** The reference programs use 11 bin points, 15 flower points, 19 door points and 27 package points. Those are examples, not minimum requirements, but they indicate the workload. A short optional worked example of approach → support → lift → place → withdraw would help students understand contact and release without revealing discovery answers.
3. **Full keyboard-only access is incomplete.** Form and program controls are keyboard operable; choosing a floor position still depends on the 3D pointer interaction. Screen-reader and keyboard-only task completion should not be claimed.
4. **The 3D renderer is schematic.** The house provides recognizable furniture, shelves, walls and contextual clues, but visual contact depth remains difficult from some camera angles. No new textures or geometry were added in this review.
5. **Real student evidence is still missing.** Observe several Grade 7 students attempting a fresh project without verbal help. Record time to first recorded point, accidental camera/robot confusion, and whether they recover from a failed test. Software checks cannot establish that every student understands the workflow.

The temporary responsive-test page was removed from the publishable assets.
