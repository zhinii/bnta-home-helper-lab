# Enclosed house and first-person walkthrough — 2026-11-29

- Full-height walls, real window openings with glass, ceiling, roof slopes/gables, and ceiling lights.
- Viewer stays at 170 cm, with a 16 cm collision radius. Walking uses swept steps, slides along obstacles, and respects the live front-door pose. Camera movement never edits the robot pose or recorded program.
- Drag to look; WASD/arrows or the four on-screen walking buttons move. Keyboard movement is active only when the scene or walking controls have focus. Room shortcuts select safe standing positions.
- Corner map shows viewer position and direction, current room, and a separate robot marker only when the robot is visible. Initial exploration contains no task locations or answers on the map.
- Tool-only inspection keeps rotation and zoom; the map and walking controls return when inspecting the robot in the house.
- Software rendering now clips triangles against the camera frustum rather than dropping nearby wall triangles. Camera-plane vertices are kept finite.

## Verified

Browser walkthrough at 1363 × 936: entry, kitchen, bedroom, bathroom, hallway, porch; drag to look; button and keyboard walking; map position updates independently of robot marker; stages 1–6; tool-only inspection and house transitions. Corrected a mirrored map heading and hidden-robot marker discovered during review.

Responsive browser checks at 390 × 844 and 1024 × 768: map, walking controls, navigation and programming controls fit without page scrolling. First-step room choices and continuation were also checked at 390 × 844.

Automated: house-walk, house-navigation, house-project, home-discovery, home-builder, hutong-raster. Physical feasibility: one unchanged reference robot completes bin, plant, door, and parcel tasks with zero collisions. The door approach now retracts before turning to clear the full-height bathroom partition.

Browser visual checks used the software graphics fallback; hardware WebGL was unavailable in the test browser. Both render paths use the same scene/camera.

## Tap-to-walk update — 2026-11-29

The primary navigation is now a tap/click on scenery for one animated 50 cm forward step, and a mouse/finger drag for horizontal turning and vertical looking. One labelled Walk forward button replaces the four-direction pad. Walls, furniture, the live door and the map retain their existing behavior.

Task-object selection takes precedence during discovery. Measurement, base placement and route-floor selection consume their taps in their respective modes. Gestures exceeding the drag threshold cannot become clicks even if the pointer returns to its starting position. Pointer cancellation, leaving the window, and entering tool-only inspection cancel movement.

Verified in the browser: a scenery tap moved the viewer by 50 cm; dragging changed heading without changing position; the flower pot still opened its observation form; two measurement taps produced a 0.47 m result with an unchanged camera position; the separate forward button worked. Automated event-handler checks cover animation, consumed taps, mouse look, returning drags, cancelled touches, finger jitter, button activation, window blur, text entry, and tool-editor isolation. Existing discovery checks passed.

## Control polish — 2026-11-29

Supersedes the tap-anywhere update above. Default scene clicks inspect/select only; dragging looks. Forward/Back buttons provide an eased 35 cm step on tap and continuous walking on hold. A bounded queue preserves quick consecutive taps. Held motion stops on release, cancellation, focus change, blur, hidden tab, or Escape. WASD/arrows work only with scene/movement-button focus; sliders and text entry retain their keyboard behavior. Two touch pointers can walk and look together. Turn sensitivity ranges from 50% to 150%.

Optional desktop Mouse look requests pointer lock, uses relative mouse movement and a center reticle, and releases on Escape or inspection. Unsupported browsers show a drag-to-look fallback. Room navigation handlers are scoped to their panel. Cancelling or saving an observation preserves the current view. No robot pose/program behavior was changed.

Rendering fixes: slow frames no longer discard ordinary look input; long stalls stop movement without jumping. Software redraw timing no longer adds a second delay after each render. Resized quality buffers draw immediately. Fully visible or trivially rejected faces avoid unnecessary clipping passes.

Browser verified: forward/back exact 35 cm steps, blank-scene clicks stay still, drag changes heading without translation, hold/release stops without drift, sensitivity keyboard changes do not walk, room shortcuts for kitchen/bedroom/bathroom/porch, flower-pot selection, and observation cancellation retaining location/heading. Control/map layouts at 1363×936, 390×844 and 1024×768; phone/tablet documents have no scrolling and controls do not overlap the map. Temporary responsive fixture removed.

Automated suites passed: house-walk, house-navigation, home-discovery, house-project, home-builder and hutong-raster. New event-handler checks include rapid taps, synthetic-click deduplication, two-pointer input, cancellation, keyboard/focus isolation, 30/60/120 Hz movement, slow frames, pointer lock success/error, door collision and editor isolation.

Limitations: the cloud browser does not provide WebGL or pointer lock. Browser QA exercised software rendering and the pointer-lock fallback; successful pointer-lock transitions and relative mouse input were tested through the controller event harness. Hardware graphics and physical touchscreen testing remain device checks.

Design references: Microsoft Xbox Accessibility Guideline 107 (simple input alternatives and adjustable sensitivity), MDN Pointer Events (capture/cancellation) and MDN Pointer Lock (optional relative mouse input with an exit path).

## Exploration front-door access — 2026-11-30

Discovery and exploration now have an Open front door / Close front door button in the scene toolbar. Clicking the visible door also toggles it; measuring retains its floor-click priority. The door swings around the existing hinge, and walking collision follows its live pose. Swept clearance prevents opening or closing through the viewer and gives a short step-back message. Exploration access is temporary: it persists between discovery and exploration, resets when robot building begins, and never grants task success or edits recorded programs. Physical simulation/completed-task door poses are retained outside exploration. A stalled walking frame now also clears its status message.

Browser verified in software rendering: click the door to open; toolbar close/open; walk through from porch into hallway and back out; click the package to open its observation; preserve an open door into exploration; hide the control upon robot building. At 390×844 the control remains visible and works with no page overflow. Temporary phone fixture removed.

Automated passed: house-exploration-door (animated access, swept viewer clearance, passage in both directions, exploration stage persistence, reset for building, completed robot pose isolation); house-door (real hinge push and robot route obstruction/passage); house-walk; home-discovery; house-navigation.
