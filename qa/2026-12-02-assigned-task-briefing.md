# Assigned-task briefing

The lesson starts with a skippable 96-second demonstration and a three-part task briefing. The bin, flower pot and package are given tasks. No object discovery, quiz, or observation is needed to advance. Students then receive the design challenge, may optionally inspect rooms or measure a floor distance, choose wheels and placement, build their arm, select a static tool, and record/test the four programs (the delivery requires a door program first).

Each task brief gives shape, simulated centimetre dimensions, start, goal, and manipulation requirements. Pot dimensions explicitly exclude the flowers. Source and goal buttons move the view without changing objects or test results. The package includes a Door first view with its swing guide and a stated unlatched, outward-opening, 80-degree requirement. Task brief remains available during design and programming; it pauses a running test, and closing it preserves student work.

New and reopened projects contain the full assigned task chain. Legacy robot geometry, programs, notes, and valid results remain; partial old lessons must complete the remaining assigned tasks. Browser sessions still start fresh, and Save/Open remains explicit.

## Checks performed

- PASS: home-briefing-tests, home-workflow-tests, house-project-tests, home-draft-recovery-tests, home-discovery-tests, home-student-guidance-tests, house-walk-tests, house-exploration-door-tests.
- PASS: home-generic-tools-tests. Fork and round cradle each complete bin, pot, door and package with two arm configurations, zero collisions and tool release. Completed projects survive normalization.
- PASS: house-feasibility-tests, including unchanged legacy robot contact simulation and migration of partial lessons without losing geometry/programs.
- PASS: JavaScript syntax and git diff whitespace checks.
- Browser: opening tutorial, task tabs, sequential Next, object/goal views, door view, design assignment, optional inspection, advancing directly from inspection, base selection, floor placement, adding an arm link, reopening task facts and returning to the unchanged builder.
- Browser: task briefing and reference fit 360×640 and 844×390; desktop/laptop views inspected. Fixed clipped design-summary content. Final phone panel client/scroll heights both367px, landscape both278px; phone progress client/scroll widths both360px.
- Browser: full reload returns to the opening walkthrough and task1 with no robot. Tutorial playback reports96s, no media error, and plays successfully.
- Tutorial: newly rendered assigned-task introduction, updated captions and chapter titles. All four actual-contact physics proofs passed before rendering. Entire H264 MP4 decode checked with ffmpeg -xerror.

Browser tests used the compatibility renderer; GPU performance was not measured. The video is rendered from the app's scene and physics, not a browser screen recording. Temporary responsive-test page was removed before publication.
