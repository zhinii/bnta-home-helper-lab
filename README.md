# Home Helper Lab

A static Grade 7 robot-design lesson. The live entry is `dist/index.html`, using `dist/progression/app.js`. Libraries and demonstration assets are local. Each new visit starts with a bare standard base. Save/Open downloads and restores a JSON project.

## Run locally

The application is static and needs no database, API keys or build step. From the repository root:

```sh
python3 -m http.server 8000 --directory dist
```

Open `http://localhost:8000/`. Serve the files over HTTP rather than opening `index.html` directly, so JavaScript modules and WebAssembly load correctly.

To host elsewhere, publish the contents of `dist/`. GitHub Pages can deploy this directory with a Pages workflow. Repository visibility and Pages hosting are configured separately.

## Verification

With Node.js installed:

```sh
node qa/continuous-state.mjs
node qa/continuous-physics.mjs
node qa/continuous-app-integration.mjs
```

The browser uses local vendored libraries and their license notices in `dist/vendor/`. Development dependency versions are also recorded in `package.json` and `package-lock.json`.

## Source snapshot

This export matches the Home Helper Lab release from Site source commit `aa476fdf918ffebd3f51e1e61fee358cd3b44a91`, with GitHub setup documentation added and platform-specific hosting identity omitted.

## Student workflow

1. Explore the shared house or start designing immediately. The front door is permanently open.
2. Add links, choose joint axes, change lengths and attach the gripper. Use the linked 2D diagram and live 3D view.
3. Choose **Test in house** at any point, including with an incomplete arm. **Design arm** is always available to revise it; a failed test never locks navigation.
4. Record guided actions or manual joint positions, gripper commands and waits. Reorder, replace or delete actions, then run the selected task.
5. Continue to the plant and bin tasks with the same evolving arm. Each task starts from the preceding recording's joint endpoint. Placed objects remain in the shared world during practice.
6. When the arm changes, recordings remain intact with their original geometry. **Update actions for this arm** explicitly adapts them and archives the original. Guided actions are recalculated; manual angles follow joint identities and newly added joints start neutral. Re-test the adapted movements.
7. **Play all** runs every task with one final arm in the same house. Only the beginning resets; task boundaries inherit the actual preceding pose and keep placed objects as obstacles. The project is complete only after this combined run passes.
8. **Save project** keeps the arm, all task recordings, current unrecorded pose, task selection, previous versions and object state. **Open** resumes editing; imported pass claims require a new test.

The recommended design progression is three positioning axes for the parcel, wrist pitch for the level pot lift, then wrist roll for the bin. Axis counts guide investigation rather than lock the interface. The incomplete two-axis arm can be tested; the three-axis pot and four-axis bin examples fail for actual movement constraints. Gripper opening is separate from arm-axis count.

## Current release checks

```sh
node qa/continuous-state.mjs
node qa/continuous-physics.mjs
node qa/continuous-app-integration.mjs
```

These exercise base-only save/open, open navigation, retained recordings, explicit adaptation and archived designs, draft recovery, starting-pose continuity, real 3/4/5-axis task success, physical failure feedback, prior-object collisions, pause/resume and complete cumulative playback. The full reference program takes about 68.4 simulated seconds. Historical progression tests that assert success-gated navigation, erased recordings or the old overlapping workcells are superseded by these checks.

The lesson checks kinematics, contact, grasp, orientation, release and placement. It does not certify motor torque, manufacturing tolerances or structural strength. A guided example failing to solve a custom geometry does not block manual programming or prove that every possible path is impossible.

The captioned movie and start/finish images are reproduced by `qa/progression-demo-render.mjs`; see `qa/progression-demo-readme.md`. Legacy house and hutong modules remain for saved-file compatibility, but the active lesson now uses one shared house with fixed standard base and all three progressive tasks.
