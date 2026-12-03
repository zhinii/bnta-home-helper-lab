# Movable objects and rounded arm review — 2 December 2026

## Delivered
- Discovery asks students to find movable objects, with no written problem diagnosis required.
- Exactly three pickup objects share a turquoise ring and clearer object colours: bin, flower pot, package. Selected objects receive a filled cue and count; furniture remains fixed and gives explanatory feedback.
- Students stay in exploration after each selection and choose when to review tasks. Duplicate selections do not add tasks. One-object progression remains supported. The front door remains operable for access and delivery but is not a fourth pickup item.
- The living-room shortcut frames the bin clear of the walking controls. Flower stems are upright and healthy.
- Arm links have circular tapered profiles, rounded motor housings, and teal collars. New links become slimmer from shoulder toward wrist. Joint axes, link lengths and tool mounting coordinates remain unchanged. Conservative collision envelopes cover the new geometry.
- Older saved designs and movement points remain intact; success records from the previous geometry require retesting.
- Hidden destination guides are excluded from scene hit testing.

## Verification
Passed 16 regression suites: home-workflow, home-builder, house-project, home-discovery, house-walk, house-exploration-door, house-navigation, house-support, home-start-contact, home-adversarial-contact, static-tool-contact, home-draft-recovery, home-draft-store, home-student-guidance, robot-placement, robot-program.

Passed full house-feasibility execution with the unchanged reference robot and a second arm-length variant: bin upright, flower pot supported on shelf, door physically pushed open, package supported on indoor shelf; all four tasks had zero reported collisions. Tests also verify that waiting, unsupported tools and skipping the closed door cannot produce false success. The five advertised specialist-tool capabilities passed physical contact and withdrawal checks.

Live browser checks: selection of all three visible objects, no automatic stage advance, duplicate selection, undo, fixed-furniture feedback, invalid object name, keyboard submission, saved selection after reload, one-object and three-object review, exploration door, base choice/placement, four-link construction and movement sliders. Final source smoke-tested after hidden-guide hit-test repair.

Responsive checks: discovery panel clientHeight equals scrollHeight at 360×640 (309 px), 390×844 (339 px), 844×390 (278 px), and 1280×720 (570 px). New discovery and arm controls were visually inspected on the local preview. Temporary layout harness removed before publication.

## Limits
These are automated physics/regression checks and an adult browser walkthrough, not a classroom study. Browser visuals used the compatibility renderer in this environment; hardware WebGL performance and physical fabrication strength were not measured. Arbitrary student designs still need collision and task testing.
