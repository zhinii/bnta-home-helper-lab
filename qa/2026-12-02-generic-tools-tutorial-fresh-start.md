# Generic tools, opening walkthrough, and fresh visits

## Delivered behavior

- Every document starts at Explore with no discovered objects or robot. No project or tutorial state is read from or written to browser storage. A restored back/forward cache document reloads as a fresh visit.
- Save downloads a JSON project; Open is the explicit way to resume it. One previous project is retained only in the current page's memory. Student-facing text explains this behavior.
- The picker offers a passive fork and an open round cradle. Legacy imported geometry and programs are preserved as a custom tool.
- An opening, skippable 96-second walkthrough shows exploration, construction, point recording, and all completed tasks. Watch demo reopens it; chapter buttons seek into the video. Opening the video pauses any running test.

## Verification

- `home-generic-tools-tests.mjs`: PASS for all four task simulations (bin, plant, hinged door, package), with release and zero collisions, for each tool on two arm configurations. Fork links: 110/90 and 115/95 cm; cradle links: 110/90 and 115/85 cm. Alternative designs use a 56-degree recorded door arc; the alternative cradle carries the plant more slowly. These are ordinary recorded joint/base positions, not object attachment or success overrides.
- Generic-tool tests also pass connected solid geometry, matching/edited preset recognition, project normalization, completion-result preservation, and legacy project preservation.
- Other passing suites during this change: visibility/discovery, workflow, house project, house walking, exploration door, draft-file recovery, discovery/CAD, adversarial contact, start contact, student guidance, and builder.
- Browser: explicitly opened the reference project at step 5; refreshed; the opening tutorial appeared and dismissal showed step 1, 0/3 discovered, and no robot. Old device draft state was ignored. Explicit file Open worked.
- Browser: tutorial Play walkthrough started playback; metadata reported 96 seconds with no error; Record and Run tasks sought to 27 and 39 seconds. Start exploring closed the dialog without applying demonstration progress.
- Browser: tutorial fit 360×640 and 844×390 viewports without dialog scrolling; tool picker fit 360×640 with both options and the next action visible. Desktop layout was visually inspected.
- Final MP4: H.264, 1280×720, 96 seconds. Entire file decoded successfully using ffmpeg with `-xerror`. Rebuild script and physics proof are included.
- JS syntax checks and `git diff --check`: PASS.

## Practical limits

- The walkthrough is an illustrated video rendered from the app's actual scene and physics, with the app's control labels. It is not a browser screen recording.
- Browser verification used the compatibility renderer because WebGL was unavailable in that browser. Hardware GPU performance was not measured.
- Save displayed its confirmation in the browser. The automated download event timed out in the responsive iframe, so a browser download/re-upload round trip is not claimed; explicit file opening and serialized project normalization were verified separately.
- Different arm lengths need different recorded paths and speeds. Trial routes that tipped the pot or struck the door frame were correctly rejected; these tests do not imply every possible design can complete every task.
