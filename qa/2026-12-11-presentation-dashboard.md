# Presentation dashboard — December 11, 2026

Each student now opens on a three-card dashboard. Previews render their actual package, pot and bin designs with the existing renderer, without allocating additional WebGL contexts. The cards show joint count, link length, recording duration and whether the playback has been shown in this session. Older student/task URLs lead to that student's start screen.

Choosing a card opens the existing Explain view, paused at the beginning. The user starts playback explicitly. On natural completion, an accessible native modal offers Back to all designs or Stay and discuss. Returning pauses playback, restores the three cards and retains progress. The student can select any design in any order or revisit one. Header and sidebar return controls also work before completion. All three existing recordings, original feedback, saved object finishes and speed controls remain unchanged.

Validation: all three existing presentation test suites pass, including source preservation, playback clock behavior and the local module graph. Browser checks confirmed all 21 thumbnails load across seven student dashboards; card selection opens the correct design without autoplay; a full bin playback opens the completion modal; package and pot endings also open it; staying preserves discussion; returning updates the relevant card; three completed tasks produce the all-three message; changing students keeps progress separate and returning restores it. The cloud browser uses the software renderer. No physical mobile-device or WebGL hardware test was performed.

The responsive layout was checked in a 390 × 844 frame. Selecting a lower card originally retained the gallery's scroll position and hid the new arm view above the screen; entering either screen now resets scrolling. The mobile cards stack vertically and the modal fits the narrow viewport.

Only presentation UI, the new thumbnail helper, README and this QA note changed. Student recording assets and the main lab are untouched.
