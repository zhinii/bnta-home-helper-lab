# Home Helper Lab

A browser-based Grade 7 robot design and programming tool. Live: https://zhinii.github.io/bnta-home-helper-lab/

## Student presentations

Open https://zhinii.github.io/bnta-home-helper-lab/present/ for the separate playback-only classroom version. Angela, Easonn, Eric H, Jefferson, Louisa, Mia and Zoe are preloaded. Each student starts on a dashboard showing their three actual saved robot designs. Choose any design, explain it, then start its playback. At the end, a dialog offers **Back to all designs** or **Stay and discuss**. Return to the dashboard to choose the next design. Cards mark playbacks already shown during the current session. Orbit/zoom, joint specifications, pause, restart, scrubbing, full screen and 0.5×–2× speeds are available. The original design/programming app remains at the main link. Student links (including older task links) open the selected student’s dashboard.

This page presents complete recorded robot paths without regrading or stopping at collisions. Original feedback and the saved final object pose remain available under **Feedback saved in this file → Show saved finish**. JSON projects contain commands and a final object pose, not a video: intermediate object motion is reconstructed using the current simulator. Missing gripper commands are not invented. For example, Angela's pot path contains only open-gripper commands, so its animated object path differs from its saved final pose.

The minimized source recordings are in `presentation-recordings/`. Rebuild the deterministic object tracks with `node qa/build-presentations.mjs`; verify with `node --experimental-vm-modules qa/presentation-tests.mjs`. The published player uses only local graphics libraries and precomputed tracks, with no runtime physics engine or database. It downloads the selected student's file on demand. See `qa/2026-12-10-student-presentations.md` for verification and fidelity limits.

## Student sequence

1. **Package:** begin with the supplied mobile base and zero links. Add joints and links, checking the scaled side/top diagrams and live 3D view. Try a three-axis arm.
2. **Program the package:** forward/backward/left/right base arrows and every joint slider appear together, with separate turning and gripper controls. Every base, joint and gripper movement records automatically. Camera motion and reviewing saved points do not record. Review, edit, reorder, add waits or undo movements, then test the recording.
3. **Pot:** after testing the package, whether it passes or not, adapt a copy of that arm. Change its reach or joints as needed, then record and test the pot program.
4. **Bin:** adapt the pot arm to turn the bin upright. Record and test the bin program.
5. **Play all:** replay package → pot → bin. Each segment loads its own saved arm and starting pose; objects retain their actual final positions. An unsuccessful attempt keeps its feedback and playback advances to the next task. The playback re-tests contact, release and support.

The front door stays open throughout the three-task lesson. Objects move during programming and tested playback. Closing near an object gives bounded grip assistance and shows a holding confirmation. Opening a loaded gripper includes a two-second gravity/landing pause in both programming and playback. Objects may fall onto a shelf or the floor; a passing result still requires the destination and full release. Both passed and unsuccessful finished tests save the arm, recording and outcome, and unlock the next task. **Save attempt & continue** also lets a student move on directly from programming without another test; it preserves the work without claiming it passed. Programming and execution use the same fixed-step physics: blocked arm, base or carried-object moves are rejected before automatic recording, and another joint or base movement can be tried immediately. A 2 mm contact margin permits light touches and withdrawal; deeper intersections still stop a move. Adjusting a blocked saved point repairs it directly without requiring Undo. Students can return to an earlier task to improve it. Changing an arm archives that task's previous recording with its old geometry; **Previous attempts** restores it. Later designs and recordings remain available, but later success results need a new test after an earlier task changes.

Programming and playback start with a slightly oblique third-person view. Drag in any direction to orbit around the robot, scroll/pinch to zoom, or use Reset camera to return to the oblique view. The camera follows base movement and turns while preserving the chosen relative angle and zoom. Walls, doors and roof sections become transparent when they obstruct the robot or contain the camera, then return to normal when clear. This changes visibility only; physical collisions remain active. The design workspace and initial house exploration retain their own camera controls. The TCP guide casts vertically from the jaw centre to the physical floor or shelf, with a landing marker and clearance readout. Camera controls do not add recorded moves.

Each visit starts fresh. **Save** downloads all three designs, programs and previous attempts in one JSON file. **Open** resumes that file. Nothing is sent to a database. Older project files preserve their designs and recordings and require testing in the new package/pot/bin order.

## Simulation and hosting

World units represent centimetres. The model does not assess motor torque, printer tolerances or real-world structural strength. A change of arm between playback segments explicitly loads the next saved design and start; it is not a simulated physical arm replacement.

The app uses locally served libraries and needs no build, API keys or database. `main` contains source and QA; `gh-pages` publishes `dist/`. For a local preview:

The home module graph uses relative URLs and does not require import-map support. Startup reports download, graphics, modeling and physics stages; failed imports and initialization errors display a reload action and the failing stage. A slow download remains recoverable without claiming the app is ready. Loading clears only after the first scene render. The existing software renderer remains available when WebGL cannot initialize.

The entry module and the complete import paths to the repaired Three add-ons use versioned URLs. This bypasses pre-fix copies of OrbitControls and BufferGeometryUtils, including cached parent modules that would otherwise request those older URLs. Keep these URLs coordinated when changing that startup dependency chain. The cache regression check reproduces the unresolved `three` error with old URLs and verifies that fresh HTML loads the repaired graph without clearing browser storage.

```sh
python3 -m http.server 8000 --directory dist
```

Open http://localhost:8000/. Install development dependencies with `npm ci` before running Node checks.

## Verification

The progression checks cover independent 3/3/4-joint snapshots, automatic movement recording, previous-attempt recovery, JSON reopening, attempt-based task order and cumulative object state. The physical replay uses ordinary recorded joint/base positions, with no scripted object placement or success overrides.

```sh
node qa/startup-tests.mjs
node --experimental-vm-modules qa/startup-cache-tests.mjs
node qa/chase-camera-tests.mjs
node qa/gravity-camera-tests.mjs
node qa/teaching-preview-tests.mjs
node qa/attempt-progression-tests.mjs
node qa/task-sequence-tests.mjs
node qa/task-sequence-physics.mjs
node home-briefing-tests.mjs
node home-workflow-tests.mjs
node home-design-plan-tests.mjs
node home-arm-diagram-tests.mjs
node home-arm-context-tests.mjs
node home-design-workcell-tests.mjs
node home-builder-tests.mjs
node home-gripper-tests.mjs
node home-gripper-feasibility-tests.mjs
node house-project-tests.mjs
node house-navigation-tests.mjs
node house-door-tests.mjs
node house-support-tests.mjs
node hutong-module-tests.mjs
node hutong-raster-tests.mjs
node physics-tests.mjs
node house-feasibility-tests.mjs
```

`qa/task-sequence-physics.mjs` writes sample projects to a temporary directory, or to `HOME_HELPER_QA_DIR` when set. Historical four-task physics checks also verify migration to the new lesson. Other historical `home-*`/`hutong-*` suites describe older task flows.

Browser checks cover a blank start, adding links, automatic base/joint/gripper capture, point review without extra recording, completed-project reopening, and combined playback controls. The available QA browser uses the canvas fallback because WebGL is disabled.

## Baseline

This progression update builds on the user's selected **version 34** (Site source `abd6590ee209b668ee967aba4aa908a58ba0d381`, live at 9:30 p.m. December 3, 2026 Beijing time). The house, navigation and arm editor retain that baseline.
