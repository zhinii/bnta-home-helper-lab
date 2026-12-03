# Per-task build, program and test release

Students now finish a working program for each task before improving the same arm for the next task. Automatic motion previews remain optional and never unlock the next challenge.

## Verification

- Project and workflow tests passed: stage gates, exact historical designs/programs, geometry invalidation, safe imports and legacy migration.
- `qa/iteration-integration.mjs` passed with the real contact simulation: three-axis parcel, four-axis pot, five-axis bin, then five-axis parcel and pot. The current bin pass remains valid for the final review.
- Browser test started from a bare base, added three links and the gripper, entered programming directly, recorded seven actions and passed the parcel task. The next step retained the arm and its successful three-axis version.
- Browser test added wrist pitch, recorded and passed the pot program, and advanced to bin design with the four-axis arm and two historical versions intact.
- Saved the project in the browser, reloaded to confirm a fresh blank start, and reopened the file. Bin design resumed with the four-axis arm, the gripper and both historical versions. Imported results require verification.
- Updated 90-second demonstration loaded with captions and decoded successfully. It now shows programming/testing before each upgrade and ends with the final all-task review.
- Browser testing used the software graphics fallback; WebGL is unavailable in this browser. No renderer or physics implementation changed in this release.

Final copy makes explicit that working versions are retained in the current project; the Save button downloads the durable project file.
