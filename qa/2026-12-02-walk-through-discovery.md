# Walk-through discovery — 2 December 2026

Changed the opening from a room-picker and naming activity to automatic visual discovery. Students walk and look; the bin, flower pot and package glow when visible. A brief continuous look reveals the name and room in three numbered checklist cards. All three discoveries unlock the explicit Next button. No automatic stage change.

## Browser checks

- Started a fresh project: three unknown cards, Next disabled, no room shortcuts or naming form.
- Walked to the living room bin, kitchen flower pot and front porch package using the actual camera controls; each was discovered automatically without clicking the object.
- Opened the front door using its visible control and walked outside.
- Confirmed 1/3 and 2/3 keep Next disabled; 3/3 enables it. Advanced to the task review and returned successfully.
- Reloaded: all three discoveries and the unlocked button persisted.
- Checked the opening at 360×640, 390×844, 844×390 and 1280×720. Checklist client/scroll heights matched, and the footer remained visible. Fixed clipped instructions on short landscape screens.
- Fixed dropped mouse-look input across a long rendering frame. A full 500 px drag now produces its expected approximately 63 degree turn.

## Automated checks

Visibility tests use actual scene meshes and cameras: all three objects, wall/closed-door occlusion, range, looking away, UI occlusion, dwell, duplicate prevention, highlight reset, hidden names and all-three completion gate. Controller tests cover continuous holds, taps, cancellations, collisions, keyboard and touch inputs, plus recovery after a frame hitch without a movement jump.

The cloud browser used the app’s software graphics fallback because WebGL was unavailable. These are functional checks and responsive layout checks, not a hardware WebGL performance benchmark or a student usability study.
