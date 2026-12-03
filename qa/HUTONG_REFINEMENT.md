# Hutong visual and usability refinement — 28 November 2026

Implemented continuous visual lane frontage and stronger separation of roof, wall, timber and paving colours; existing physics geometry and task object models remain unchanged. Added facade and eave detail without changing the saved-work fingerprint. Background remains view-only.

Replaced painter-only Canvas drawing with a depth buffer. Tests cover intersecting faces in either drawing order, winding, transparency and degenerate faces. Browser software-mode screenshots showed clean robot and bin surfaces, replacing the previous triangular holes. WebGL shadow mapping is configured but could not be visually checked in this browser, which has WebGL disabled.

Added early saved-start checks, valid/invalid placement footprint preview, direct start-repair action, selected-joint movement arcs, attachment labels, selected-shape outline and explicit Add to program wording. Introduction now frames the current task. Camera controls have a quieter shared toolbar. Added a slider selecting any move across the entire program, with the current move marked on its route. Removed redundant paging buttons. Failed runs highlight the named obstacle, frame it with the task and robot, and offer Fix move N to open the affected move directly; the correction editor was verified in the browser.

Browser walkthrough: all introduction mission choices, base recovery from a cart overlap, valid replacement start, arm/tool stages, travel/arm/program modes and selecting the final move using the sequence slider. Compact checks at 320×568 found and corrected introductory and program-action clipping. Tablet/laptop checks used 390×844, 1024×768 and 1280×720. The smallest phone screen necessarily has a limited 3D viewport. No student pilot or device frame-rate benchmark was conducted.

Validation: module imports, raster tests, 8 city regression tests, 17 project tests, 9 world tests, engine negative cases and the two complete seven-task mission replays all passed. Both replay designs retained their exact tools/programs, with no changes to physics to make them pass.

The city contains 54 draw meshes and 23,696 raw triangles. The prior city review's coarse-subdivision count describes the superseded painter fallback, not the new depth-buffer renderer.
