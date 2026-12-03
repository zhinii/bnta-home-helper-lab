# Static end-effector review — 30 November 2026

The three presets now use fixed support forks and rim hooks. No powered jaws,
magnetic attachment, automatic object attachment, or automatic task completion
was added. Students still choose their jobs, build an arm, and record movements.

## Geometry and supported tasks

| Preset | Mechanism | Verified tasks |
| --- | --- | --- |
| Support fork | Two fixed prongs and a backstop | Flower pot, door, package |
| Rim hook | Fixed L-shaped toe and supporting arm | Right the empty bin, door |
| Fork + hook | Separate fork and hook working areas | All four tasks, sequentially |

The fork has an 18.5-unit inside gap and a 23.5-unit outside span, with 2.5-wide,
3-thick prongs. The modeled pot tapers from diameter 16 at its base to 24 at the
top. The fork enters around the narrow base and catches the widening body during
lifting. The package's opposing carrying holes are 25 wide and 6 high. Both
prongs fit through those holes; gravity loads the upper hole edges onto them.
Neither method assumes that a thick fork can enter beneath a flush-bottom object.

The hook catches inside the empty bin's open mouth. Lifting and wrist rotation
bring the bin upright; the tool must then unhook. It is not a general-purpose
closed-box or heavy-bin gripper. The door task remains an **already-unlatched**
door: these tools can push its leaf but cannot operate a closed round doorknob.

The combined tool uses nine simple additive boxes, down from fifteen shapes in
the old carrier. Its separate working areas keep the hook brace outside a carried
package. All presets are one connected solid, have no CAD geometry warnings,
and retain the protected mounting plate and its holes. Tines are now 3 mm thick
in the 1:10 export rather than the old carrier's 1 mm tines. Scene dimensions are
centimetres; the existing 1:10 printing convention remains unchanged.

## Interface and saved work

- Three named choices, with the jobs they suit visible on every card.
- Selected-object guidance explains engagement, placement and release.
- Incompatible combinations explain which type of support is missing.
- Removed Small/Medium/Large presets: uniform scaling changed fit clearances.
- Custom shape editing, live joint preview, Undo and normal recording remain.
- Existing saved geometry and programs are preserved. Only an exact revision-2
  preset receives a preset label; older or modified shapes are shown as saved or
  edited tools, without an unsupported fit claim.

Browser checks covered choosing all three tools, switching object references,
incompatible-tool guidance, live joint movement, custom editor/back navigation,
and reload persistence. All tool choices, current instructions and actions fit
without panel scrolling at 1364×936, 1024×768, 390×844 and 360×640. The two mobile
sizes were tested in same-origin frames at those exact CSS viewport dimensions.

## Reproducible validation

- `node static-tool-tests.mjs`: connected geometry, STL output, fit clearances,
  independent selections, saved/edited recognition and legacy preservation.
- `node static-tool-contact-tests.mjs`: five advertised specialist capabilities
  with the complete robot, environment, gravity, contacts and withdrawal.
- `node house-feasibility-tests.mjs`: one unchanged combined-tool robot completes
  bin → flowers → door → package, with previous objects retained as obstacles.
- `VARIANT=1 node house-feasibility-tests.mjs`: the same sequence succeeds with
  two longer main links (115/95 instead of 110/90 scene units).
- Both full sequences had zero reported collisions, supported final placements,
  and no remaining tool contact. Door angles at completion were 83.24° and 80.05°.
- Existing geometry suite: 328 mesh checks, including watertight STL structure.
- Discovery, project import, builder live-preview, gravity/release, and exploration
  door regressions also passed.

`house-reference.robot.json` contains the verified combined-tool robot and normal
recorded points. It is a QA example, not prefilled in the student workflow.
Reference recipes calculate joint/base waypoints, then use the same playback and
physics as the application; they do not reposition objects or bypass collisions.

These results establish feasible simulated solutions, not guaranteed success for
arbitrary arms or motions. The second arm's door result is close to the 80°
threshold, so it should not be interpreted as a broad tolerance study. Printed
strength, motor torque, friction variation and physical load capacity still need
bench testing with lightweight model objects.

## Design references

- [AdeptAg pot forks](https://adeptag.com/products/pot-forks/): a real example of
  fixed forks matched to pots and trays. The specific educational shapes here
  were designed for the modeled objects; they are not a copy or a certified
  implementation of that commercial equipment.
- [Mucchiani et al., Object Picking through In-Hand Manipulation using Passive
  End-Effectors with Zero Mobility (2018)](https://www.modlabupenn.org/wp-content/uploads/2018/03/Mucchiani_Caio_Picking_2018.pdf):
  supports the general principle of rigid passive contacts and deliberate arm
  motion for picking and placement. It does not validate this application's
  particular tool geometries or its printed strength.
