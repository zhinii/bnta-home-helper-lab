# Home Helper example movie

`node qa/tutorial-render.mjs` rebuilds the 118-second captioned movie in `dist/media/`. `--frames` writes representative stills to `/workspace/scratch/1159260e31b5/tutorial-v34/` for visual review.

The movie uses the app’s `createHome`, `createRobot`, `HomeSoftwareRenderer`, universal gripper and sequential `createHomeRun` physics. Before rendering, the same example robot must complete bin, pot, door and package programs successfully. The script never overrides attachment, success or collision flags. `tutorial-home-helper-proof.json` records the four simulation outcomes and exact final object poses.

The opening gives each object a three-second BEFORE shot and a three-second AFTER shot, using those successful final poses. Students clearly see the bin standing upright, the flower pot resting on the window shelf, and the package resting on the indoor wall shelf. The separate execution chapter plays each real simulation at accelerated speed, followed by a four-second close view of the completed task. These result shots hide the robot only to leave an unobscured view of the destination. The final nine seconds revisit all three placed objects.

The design chapter begins with a bare standard mobile base. Links and joints are added one at a time before the same arm evolves across Bin → Pot → Package. The gripper is provided and is shown only after a link exists. Its top/side arm drawing and live 3D view share the same forward-kinematic joint positions. It shows link length and joint movement changes, then explains recording positions and Open/Close actions. This is an illustrated movie of the process, not a recording of the app interface. It is explicitly labelled an example; different designs can succeed.

Chapters: Tasks 0:00; Design 0:21; Record 0:39; Run tasks 0:49. The robot used for the four executions is unchanged throughout. Its link widths are 20, 16, 12, 10 and 10 cm, tapering toward the tool; those same dimensions are used in physics, not just in the picture. Grasping uses the app’s simplified fixed constraint only when the object fits between the jaws; opening removes it. Door pushing uses ordinary collision contact.

The modal also offers direct Bin upright / Pot on shelf / Package inside buttons. Each pauses on its finished placement, leaving the video controls available to resume. Six caption-free 3D start/goal JPGs are regenerated for the task briefing. Video, poster and caption URLs include a media revision so an older cached movie does not hide the updates.

Captions are burned in for use without sound. A matching VTT file is also included for accessibility. Encoding writes to a unique temporary MP4, decodes the full result with ffmpeg `-xerror`, and only then replaces the served video. The poster, chapter JSON, VTT and physics proof are regenerated with the movie.
