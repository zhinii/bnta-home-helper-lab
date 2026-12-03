# Grade 7 UI and usability audit — v6

Reviewed 23 November 2026. This review covers the student workflow, information load, controls, feedback, mobile layout and the relationship between the task and the robot's base. Evidence combines source inspection, browser walkthroughs and automated checks. It is not a study with students.

## v6 follow-up: one-screen controls and arm proportions

The audit found large headers/cards, unbounded selector lists, expanded inline options, and a hard minimum scene height that pushed teaching controls below the screen. The previous mobile breakpoint deliberately scrolled the entire page. The arm also used a 20 mm minimum bearing diameter, thick link sections and projecting bearing caps, so shorter links still looked bulky.

Changes:

- A viewport-sized layout keeps the scene, current-step controls and Back/Next visible. Compact laptop/tablet layouts sit beside the scene; phone layouts keep a visible scene above the controls.
- Link and shape selection uses a native selector instead of a growing stack of cards. Add, size and movement controls remain visible. Advanced settings, precise placement, move editing, history and reflection open in bounded dialogs.
- Program moves use compact rows and a bounded scrolling list. The main controls stay visible when the sequence grows. On short phones, Fine controls is inside More. Invalid programs show one Review a move action; its dialog leads with one fix and keeps the full diagnostic list collapsed.
- Compact fixed base footprint changed from 31.5 × 30 to 23 × 22 model mm (46% less area). Compact starter link widths changed from 14 to 8 mm; mobile starter widths are 10 mm. Joint housings and link sections are thinner for existing designs too. Shared geometry drives visible meshes and colliders.
- Link lengths, joint origins and the existing static-tool connection are preserved. Untouched starter drafts receive the slimmer defaults; customized links, tools, poses, programs and recorded work are preserved. Exported narrow links retain their actual 8/10 mm width, rather than being silently widened.

### v6 verification

UI/component walkthrough used the real application source and geometry with a temporary CPU canvas renderer because this session's cloud browser could not create a WebGL context. The harness changed only the renderer import and isolated its local storage key. It was removed from the published assets. This verifies DOM layout and controls, not WebGL rendering, shadows, GPU performance or physical devices.

| Viewport | Observed result |
| --- | --- |
| 1280 × 720 | Room and design screens fit; document remains exactly viewport-sized. |
| 1024 × 768 | Tablet scene, controls and footer fit with no document overflow. |
| 390 × 844 | Arm/tool/program/test controls fit without sidebar scrolling. |
| 320 × 568 | Room, task, initial base choice, placement, arm, tool and ready/running/final test controls fit without sidebar scrolling. Program controls fit; longer move sequences scroll inside their list. The omni-wheel program retains a scene of about 103 px height on this smallest viewport. |

Walkthrough checked room preview/confirmation, base choice, precise placement, selectors, secondary settings, tool creation, captured poses, exact joint entry by keyboard, move editing, added wait, run/pause/resume, result recording and history. Invalid old moves after a base change remain blocked and have an accessible repair path. Read-only source review found no blocking dialog ID or rebinding regressions.

Automated checks: 36 flow/persistence/starter tests; robot render/kinematic/collider agreement; placement; robot/program tests; four mission programs and seven negative cases; physics regressions; 31 hand/link meshes and 328 geometry cases. Exact mesh projections at identical scale also show the slimmer arm geometry. This is a UI audit and regression check, not a Grade 7 classroom pilot. A final WebGL visual check on the classroom devices remains outstanding.

## v5 follow-up: browsing, placement and scale

- Room previews include the actual object and numbered pickup/drop-off markers. Previewing another room does not replace the saved project until **Use this room**.
- Fixed robots use a compact base and, for untouched starter designs, 20/35/30 mm links. Existing custom links and static tools are preserved.
- Direct placement checks the complete base footprint, real support height, furniture, initial arm clearance and task object. The kitchen dining table and floor support a fixed base; omni bases use only the floor. Placement is a separate required decision and persists with the project.
- The bedroom basket sits beside the rear wall between the nightstand and desk. Visuals, colliders, destination, instructions and the verified mission route use the same location.
- Removed an obsolete broad `[data-stage]` click handler that matched the page body and reset the current step on every bubbled click. Camera views and expandable options now remain usable.
- Invalid precise coordinates show feedback in place, keeping the disclosure open and retaining the entered values. Blank coordinates cannot become zero silently.

### v5 evidence

A fresh browser walkthrough verified explicit room confirmation, no robot before choice, compact fixed-arm selection, direct table placement, rejected edge placement, rejected rover-on-table placement, top view, expandable controls, missing-coordinate feedback, transition to arm editing and reload preservation. The bedroom basket position was visually inspected. The compact starter showed three links after the fixed robot was selected.

Automated checks passed: 31 flow/persistence tests; compact robot render/kinematics/support checks; valid and invalid placement cases; all scene checks; robot/program checks; core physics and physics regressions; four complete mission programs and seven negative cases. The bedroom program delivered and released the socks at the new wall-side basket with zero collisions or drops.

Tabletop support and placement are verified. The four complete mission fixtures use their documented designs; they do not establish a collision-free cup transfer for the new compact fixed starter. Students still need to design and test the arm and static tool. Dedicated fixed-tabletop transfer experiments were not included because they did not yet satisfy the full self-collision/upright criteria.

## Finding and resolution

The previous interface presented too many decisions at once. Its four tabs divided features, but did not guide a beginner through the decisions needed to complete a task. The optional practice panel added a second navigation system.

The revised flow is **Room → Task → Base → Arm → Tool → Program → Test**. Each step presents the current decision and one main action. Students can go Back or review completed steps; later steps are gated by their prerequisites. Room cards now preview without advancing. Students explicitly choose **Use this room**, select a robot, click a supported position, then choose **Build my arm**. No robot is shown before the robot choice.

| Priority | Finding in the previous interface | Implemented resolution |
| --- | --- | --- |
| Critical | The opening screen combined room choice, task instructions, base type, floor placement and coordinates. | Room, Task and Base are separate steps. Students first choose a room, then see its pickup and drop-off locations, then choose a base. |
| Critical | Always-available stage tabs allowed students to skip decisions; practice used separate controls. | One sequential flow, a visible progress indicator, one next action and a completed-step review menu replace the competing navigation. |
| Critical | Saving a position and adding it to the program required navigating two lists. | **Add this move** records the current robot position directly in the sequence. Reusable poses and detailed instructions are secondary controls. |
| High | Arm and tool editing exposed many numeric fields and operations simultaneously. | The basic controls remain visible; technical settings are collapsed. Students still design their own fixed tool and can access precise editing when needed. |
| High | Program editing, robot rehearsal, execution and results competed across three screen regions. | Program and Test are distinct steps. Test controls and results appear at the point they are needed. |
| High | Mass, dimensions, support heights and mounting details competed with the task. | The default view contains the current instruction and relevant feedback. Measurements and technical information are available through optional details instead of a permanent inspector. |
| High | Every pickup/drop-off pair appeared local, making mobile-base choices difficult to justify. | Classroom and garden challenges now separate pickup and drop-off across distinct areas. Numbered scene labels identify both locations; task-specific guidance explains the value of omni wheels. |
| High | Mobile rehearsal mainly resembled ordinary forward/back driving. | Sideways movement is available, making the omni-wheel capability usable when teaching moves. |
| High | Progress could be lost or misleading after reload or an earlier design change. | The current flow is saved with the project. Gates are rechecked, incomplete work remains editable, and changed designs require a new test result. |
| Medium | On phones, the scene appeared before the question and controls. | Instructions and the current decision come first. Technical content remains collapsed and layout adapts to narrow screens. |
| Medium | A paused test could conflict with navigation and editing. | Back and incompatible navigation are locked during active or paused execution; students reset before changing the design. |

The mobile-base recommendation is a design recommendation, not a claim that a fixed base is mathematically impossible. Students can still add links; wheels offer a clear way to travel between locations while keeping the arm compact.

## Earlier v4 verification (retained history)

- A fresh browser walkthrough completed every step from room selection to Test.
- A blank tool and an empty program prevented progression; adding the required work unlocked the next step.
- An omni base moved sideways and its position was captured in a program move.
- Reload restored the Test step, and paused execution prevented Back navigation.
- The complete revised garden mission succeeded in the browser with zero unwanted contacts and zero drops. Its reflection was saved, and repeated saving of the same attempt was disabled.
- Switching to Chinese translated the result panel without losing the completed result. Reviewing the same room and returning to Test also preserved it.
- The 320 px and 768 px responsive layouts were inspected. The 320 px view had no horizontal page overflow and presented instructions before the scene.
- A deliberately stale imported pose disabled Run, explained that the joints changed, and offered only the relevant correction action. New project returned to the room choice. No app-origin console errors were observed in the final walkthrough.
- English and Chinese copy are implemented throughout the guided flow.
- All four mission integration programs and seven negative cases passed. The 28 flow/persistence tests passed, alongside the scene, geometry and physics checks. These establish tested behavior, not the usability of every possible student design.

## Remaining classroom validation

The revised interface has not been tested with actual Grade 7 students or on physical classroom tablets and phones. The next useful check is a short, unprompted student pilot: observe whether students identify their next action, explain why they selected a base, create a connected tool, add moves and recover from an unsuccessful test. Record teacher prompts, navigation errors and unclear terms, then revise the specific points where students become stuck. Include both language settings and the devices intended for lessons.

The simulator remains a rigid-body teaching model. A successful virtual mission does not verify printed fit, mechanical strength, motor torque or a physical robot assembly.
