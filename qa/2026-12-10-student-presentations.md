# Student presentation player — December 10, 2026

## Scope

Separate `/present/` page for the seven supplied JSON projects, 21 task recordings. The original app modules are unchanged. Source recordings retain the complete arm designs, starting poses, movement commands, durations, saved feedback and final object poses. Archived attempts, project identifiers and unrelated metadata are omitted from the presentation copies. Original uploaded files remain untouched.

## Behavior

- Select a student; every task begins in **Explain** with an isolated, orbitable arm and its joint specifications.
- **Play** enters the home and runs the complete recorded path. Collision feedback never terminates this presentation replay, and failed tasks remain playable.
- Playback finishes in **Discuss**, without advancing automatically. Next loads the next task's own saved design; students give three explanations and three playbacks.
- Pause/resume, restart, scrubbing, full screen, follow/orbit/zoom, object focus and 0.5×, 0.75×, 1×, 1.25×, 1.5×, 2× speed controls are available.
- Original feedback is labeled as saved feedback, never a new grade. **Show saved finish** displays the final object pose from the JSON and labels that view explicitly.
- Fixed 120 Hz offline reconstruction produces immutable object tracks. Runtime speed and seeking sample the same path; they do not rerun physics. No Rapier or modeling engine is needed at startup.

## Verification

`node --experimental-vm-modules qa/presentation-tests.mjs` passes three suites: all seven × three recordings preserve source data and complete movement counts; deterministic clock/seek/pause/restart behavior across all six speeds; local and cache-consistent module graph without runtime physics. Each track is sampled across its duration and checked for finite poses and normalized rotations. Start and end robot poses match the recording. A near-end floating-point regression is included.

Browser checks covered all 21 student/task selections and final-frame seeking. Checked Explain → Play → Discuss, pause/resume, speed changes, manual next-task progression, the saved-finish toggle, and camera framing. A natural playback finish remains on the current task and opens discussion. Jefferson's full 13-joint package arm renders, and Mia's 1,321-movement bin recording is retained. The responsive layout was checked in a 390 × 844 frame; the software-renderer fallback displayed the robot and controls. Desktop Next controls stay visible while long specifications scroll. Cloud browser WebGL was unavailable; actual Android/iOS hardware was not tested.

## Fidelity limits

The source files contain robot commands and final object poses, not recorded intermediate object frames. Intermediate object motion therefore depends on reconstruction. It is not an exact video of the original session.

Angela's pot recording contains no gripper-close command. Playback preserves that fact instead of inventing a grip. Its reconstructed pot finish differs substantially from the saved final pose. Easonn's package and Louisa's pot also finish approximately 16 cm from their saved object positions under the current reconstruction; other reconstructed final positions are within about 1.2 cm. The original saved final pose is available for every task. The page explains the distinction in the feedback panel.

Collision stops are intentionally not enforced in this presentation mode, so an old recorded path may pass through an obstruction. This keeps all student movements available for classroom discussion without silently changing the commands. The main lab still provides simulation and editing.

The page downloads the selected project on demand and is not an offline install. Once loaded, that project's playback uses local in-memory data. No claim is made that an uncached reload will work offline.
