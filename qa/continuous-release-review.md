# Continuous workflow release review — 4 December 2026

## Browser checks

- Started with a bare base, entered the house and ran a test. The app returned a concrete failure and kept Design arm, Save project and task navigation available.
- Built a three-axis arm with the normal controls and recorded all seven parcel actions. Saved the project, reopened the downloaded JSON through Open, and confirmed the arm and seven actions remained.
- Continued to the next task before passing, added wrist pitch, and confirmed the parcel recording still existed with an explicit update notice.
- Opened the verified cumulative project built through the 3/4/5-axis integration test. Play all showed seven parcel, seven plant and eight bin actions.
- Ran all three tasks in the live browser. It reached “Your whole program works” and checked all three task badges. The arm position and placed objects continued between tasks. Saved that result and returned to editable design.
- The movie plays with 112-second duration and no media error.
- Reviewed the live house, closer task camera, separate arm diagram and start/finish images visually. Front door remains open.
- Observed no application errors; browser extension metadata errors were unrelated.

## Automated checks

- `node qa/continuous-state.mjs`: pass.
- `node qa/continuous-physics.mjs`: pass, including 100 ms, 250 ms and mixed catch-up frame intervals. All three tasks succeed with zero collisions/drops and continuous boundary poses.
- `node qa/continuous-app-integration.mjs`: pass, including progressive construction, preserved recordings, explicit adaptation, save/reopen and combined execution.
- Syntax checks, git diff whitespace checks and full movie decode: pass.

## Limits

Guided paths are examples for the current geometry. A changed arm may require updating and retesting earlier actions. Files retain those original actions and their arm versions; they are never silently deleted. Imported results require verification. Fresh visits start blank; students use Save project and Open to continue their work.
