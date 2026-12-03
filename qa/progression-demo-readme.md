# Progressive arm demonstration

`node qa/progression-demo-render.mjs` creates the 112-second, 1280 × 720, 15 fps captioned demonstration and six start/finish images. `--frames` creates selected review frames instead of encoding the movie.

The script first runs the three-, four-, and five-axis reference programs through `createProgressionRun` at 120 Hz in the shared house, retaining earlier completed object positions. It then runs all three programs with one final five-axis design through `createSequenceRun`. It aborts if any individual task or the continuous run fails. Motion frames and final object positions come from those successful contact/rigid-body simulations. No object is moved directly to a target to create a completion shot. The film uses the app's arm, gripper, house decorations and exact shared collider dimensions. The front door is permanently open.

The sequence shows:

1. A blank standard base, then adding the three positioning joints and choosing link lengths.
2. Programming and testing the parcel transfer; the house and test view remain available while the design is unfinished.
3. Adding wrist pitch to the same arm, then testing the straight pot lift and upright shelf placement.
4. Adding wrist roll, then testing lifting, turning and releasing the bin upright.
5. Retaining earlier recordings, adapting them for the final arm and testing again.
6. A verified continuous run: parcel, pot and bin, using one final five-axis robot, continuous joint poses and retained object states.
7. Closeups of all three physically completed placements.

The film is a worked example, not a navigation gate. Students can test, edit, save or revisit any task at any time. The explicit adaptation step explains why retained movements may need changes after adding joints. The final continuous demonstration really uses the final five-axis design for every task; the 68.4 seconds of simulated movement are shown at increased playback speed. Each task starts from the previous task's ending pose, without resetting completed objects. The proof JSON includes the task outcomes and matching end/start transition poses. The axis counts describe this lesson's serial arm architecture, not a universal minimum for every possible mechanism.

Assets: `dist/media/progression-demo.mp4`, poster, WebVTT captions, chapter metadata, physical proof JSON, and `progression-{parcel|plant|bin}-{start|goal}.jpg`. The encoder runs a full-video decode check before replacing the deliverable. The film has burned-in captions and optional closed captions, with no audio track.
