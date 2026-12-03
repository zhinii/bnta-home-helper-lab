# Home Helper Lab — critical usability review, round 3

1 December 2026. Baseline: `c0d87f6979ab202d3da29e38e0aee3168f8623b3` (published version 24).

This pass focused on lost work, interruption, project recovery and correcting a route. Findings below were reproduced in the browser unless otherwise specified. This is an expert usability review and software test, not a study with Grade 7 students.

## Findings and repairs

| Severity | Reproduced problem | Repair and retest |
|---|---|---|
| High | Moving an arm joint to 90°, then choosing Save, produced a success message but the exported file omitted that unrecorded pose. Reload restored 97.478686…° instead. | Save and device autosave preserve unfinished movement separately from executable points. Reload restored 90° and kept Run disabled until Record/Update/Cancel. The actual downloaded JSON retained the draft without adding a point. Drafts carry design/program fingerprints; incompatible drafts are discarded without rejecting the recorded project. |
| High | Starting and cancelling a replay erased all four previously completed results, even though neither design nor points changed. | Only a terminal success/failure replaces results. Browser Run → Pause → Stop preserved all four checkmarks. A complete bin replay reached contact, withdrawal and standing success; its downloaded file contained fresh bin evidence, while later tasks correctly required retesting from the new end position. |
| High | Opening another project replaced the current work without an available restoration path. | Projects exposes Restore previous project. Open/New keep one previous snapshot, including unfinished drafts. Restoring swaps the projects so the recovery action is reversible. Browser: opening a fresh project and restoring recovered the 90° draft and all 11 recorded points. Undo history remains isolated between projects. |
| High | Two tabs loaded the same project. Changing point 2 from 1 to 3 seconds in one tab, then reloading the other, silently restored the older value. | Each tab checks its saved baseline before writing and listens for storage changes. An older tab pauses autosave, identifies the conflict and offers Save copy & load latest. Browser: stale reload preserved 5 seconds; the recovery action exported the older 5-second file and loaded the latest 6-second version. Export remains available when autosave is paused. |
| Medium | Correcting a route required appending a point at the end, then repeatedly choosing Earlier to move it into place. | A visible Insert after action starts from the selected point. It has an explicit Insert and Cancel state, restores unfinished insertions after reload, and validates the incoming path. A blocked outgoing segment is explained so it can be repaired. Browser: inserted a 40° arm point after point 1; verified 12 total points and byte-equivalent later point data. Cancellation was also tested. |
| Medium | Teaching preview did not explain why objects remained stationary when the arm moved. | The status now says “Preview only · objects move when you Run”; pending work instead says to Record. Edit and insertion status identify the affected point and required action. |
| Low | The additional point action caused four pixels of panel overflow at 360 × 640. | Adjusted compact panel spacing. Retested the full six-point page: clientHeight and scrollHeight both 299 px, with every visible control inside the panel. Projects, insertion and observation draft controls also fit in their checked states. |

Unfinished discovery answers now survive reload without silently becoming selected jobs. Cancel removes that draft. The failure screen’s Fix point action also establishes and saves an editable draft. Leaving the tab pauses an active test; exporting/reloading during a run returns to the program, retaining previous completion evidence.

## Verification

Browser tests used ordinary controls and imported fixtures, without runtime state injection. Actual downloaded files were inspected for preserved values and ordering.

- Draft movement save/reload and file export; edit/insertion state restoration; observation save/reload/cancel.
- Open and restore previous project, including a pending movement.
- Two-tab stale overwrite reproduction, guarded reload, export-before-loading-latest recovery.
- Insert at the correct list position, preserve all following points, and cancel without adding a point.
- Completed-program replay cancellation; full bin replay to terminal success; continue to the flower task.
- Responsive checks at 360 × 640, 390 × 844 and 844 × 390, plus desktop interaction at 1363 × 936. Program, insertion, observation and project-recovery states were inspected; this is not certification of every state/viewport combination.

All 14 suites passed:

1. `home-workflow-tests.mjs`
2. `home-builder-tests.mjs`
3. `house-project-tests.mjs`
4. `home-discovery-tests.mjs`
5. `house-walk-tests.mjs`
6. `house-exploration-door-tests.mjs`
7. `house-navigation-tests.mjs`
8. `house-support-tests.mjs`
9. `home-start-contact-tests.mjs`
10. `home-adversarial-contact-tests.mjs`
11. `house-feasibility-tests.mjs`
12. `static-tool-contact-tests.mjs`
13. `home-draft-recovery-tests.mjs` (new)
14. `home-draft-store-tests.mjs` (new)

The physics suites exercise the bin, flower pot, hinged door and package, including support/release, collisions, wrong-tool failures and sequential prerequisites. Existing specialist-tool and combined-tool checks passed. New tests cover malformed/stale drafts, preservation of recorded points and results, cancellation versus terminal verdicts, stale-tab writes and storage errors. Syntax and whitespace checks passed.

## Remaining limits

- The reference paths still require 11, 15, 19 and 27 points. Inserting and recovering points makes revision easier, but does not establish that the task fits a particular lesson duration. Observe students working without coaching before calling the interface classroom-validated.
- Small phone screens fit the checked controls, but provide less space for reading 3D markers and judging contact. A laptop or tablet remains a stronger environment for precision programming. Physical touch devices, virtual keyboards and all zoom settings were not tested.
- The review browser has WebGL disabled and used the existing compatibility renderer. Functional replay succeeded, but this does not certify GPU rendering quality or frame rate on classroom devices.
- Recovery keeps one previous project, not a full version history. Browser/device storage can still be cleared by the browser or user; downloaded project files remain the portable backup. The tab guard prevents the reproduced stale-write sequence; it is not multi-user collaborative editing or a cross-device sync service.
- Existing keyboard-only floor placement and screen-reader access to the 3D scene remain incomplete. No formal accessibility certification is claimed.

Temporary viewport harnesses are excluded from publication. The house assets and task physics were preserved; this round changes recovery and interaction behavior rather than introducing a new visual style.
