# Fixed-open house front door

The retained house environment holds its front door at -95 degrees from closed. It has no open/close control or assigned door-opening program. The door remains solid at its open position while the doorway stays clear. Scene initialization, stage changes, reset, loaded results and collision checks use the same environment pose. Old door task indices remain readable for file compatibility but are excluded from the lesson.

The live progressive workcell remains the current entry and contains no doorway; this change does not replace it with the historical house UI.

Verified with:

- `house-exploration-door-tests.mjs`: initial scene, every lesson stage, reset, stale closed results, disabled toggle, walking both directions and robot doorway clearance.
- `house-door-tests.mjs`: retained standalone hinge simulator and fixed-open lesson collision behavior.
- `house-navigation-tests.mjs`: doorway passage and other household collision constraints.
- `home-visibility-discovery-tests.mjs`: object visibility and wall occlusion.
- `home-adversarial-contact-tests.mjs`: real parcel delivery succeeds without a door program or saved door result; unsuitable tools still fail.
- Home workflow, briefing and discovery tests: only bin, plant and parcel are assigned, including reopened projects.
- Progression project/workflow tests and `qa/iteration-integration.mjs`: the complete 3-axis, 4-axis and 5-axis sequence and final-arm review still pass.

No browser UI was newly exercised for the retained house modules because no current HTML entry loads that legacy UI; scene geometry and playback behavior were checked directly by the module/physics tests.
