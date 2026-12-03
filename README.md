# Home Helper Lab

A browser-based Grade 7 robot design and teach-and-repeat programming tool. The live entry point is `dist/index.html`. All libraries are served locally; the student project is stored on the device and can be saved/opened as JSON.

## Student sequence

1. Watch the 118-second working demonstration, with chapter controls and direct goal views.
2. Compare start/finish pictures for the fallen bin, flower pot and doorstep package.
3. Begin with the supplied standard mobile base and **zero links**. Add each arm link explicitly; choose its joint movement, length and angle. The supplied gripper attaches to the last link.
4. Edit the arm directly in the side/top diagram. The task object and supports use the same centimetre scale. The linked live 3D view updates immediately; task drawings provide dimensions.
5. Carry the same arm through bin, pot and package planning; revise it as needed. Smaller screens use view tabs.
6. Program the robot after planning: move the base, joints and gripper, then record positions. Review, reorder or edit recorded points.
7. Run the program, inspect contact/placement feedback, and revise the arm or program.

The same robot handles the tipped bin, flower pot and doorstep delivery. Delivery has two linked programs: push the outward-opening door with its latch released, then carry the package through it to the hallway shelf. Objects move during tested playback; planning shows the intended placement, not a success claim. The demonstration is isolated from student projects and never inserts its example arm into their design.

## Simulation and scene

World units represent real centimetres; legacy custom-tool STL output uses a 1:10 model scale. Furniture and navigation share the same collider dimensions. The door uses a Rapier revolute joint with limits, requires actual tool contact and must be open at least 80 degrees with the tool clear. Later jobs retain completed object positions, including the door angle. The model does not assess motor torque, printer tolerances or real-world structural strength.

The canvas fallback uses per-pixel depth testing. GPU shadows are configured but the available browser QA environment has WebGL disabled.

House projects use a separate storage key. Opening an older hutong project preserves its robot design and starts a new house mission; old routes/results are not applied to a different environment.

## Current checks

```sh
node home-design-plan-tests.mjs
node home-arm-diagram-tests.mjs
node home-arm-context-tests.mjs
node home-design-workcell-tests.mjs
node home-builder-tests.mjs
node home-gripper-tests.mjs
node home-gripper-feasibility-tests.mjs
node hutong-module-tests.mjs
node hutong-raster-tests.mjs
node house-project-tests.mjs
node house-navigation-tests.mjs
node house-door-tests.mjs
node house-support-tests.mjs
node physics-tests.mjs
node house-feasibility-tests.mjs
```

Historical `home-*` and `hutong-*` task replays describe previous scene versions. Only the module and raster checks from those suites are shared with the current house.

Internal reference programs live in `qa/house-programs.mjs`. They contain ordinary recorded joint/base positions and are not supplied to the student builder. No object pose or success state is scripted by those programs.

See qa/HOUSE_USABILITY_AUDIT.md for control coverage, visual findings and verification limits.

## Restored baseline and GitHub Pages

This repository restores Home Helper Lab **version 34**, the version selected after reviewing version 35. Its application files in `dist/` match Site source commit `abd6590ee209b668ee967aba4aa908a58ba0d381` exactly. This version was live at 9:30 p.m. on December 3, 2026 (Beijing time).

`main` contains the source and verification scripts. `gh-pages` publishes the contents of `dist/` at https://zhinii.github.io/bnta-home-helper-lab/.

For local use, run `python3 -m http.server 8000 --directory dist` from this repository, then open http://localhost:8000/. No database, API keys, or build step is required. Student projects save and reopen as JSON files.
