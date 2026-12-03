# BNTA manual teaching arm — prototype assembly

This is a small, hand-positioned teaching arm for testing static end effectors. It has a fixed base and three adjustable pitch joints: shoulder, elbow and wrist. It has no motors, controller or measured payload rating. A teacher should print and trial one assembly before making a class set.

## Print these four parts

| File | Quantity | Dimensions / function |
|---|---:|---|
| `base.stl` | 1 | 80 × 70 mm footprint; shoulder pivot 35 mm above bed |
| `upper_link.stl` | 1 | 100 mm between pivot centers; 22 mm wide; 8 mm thick |
| `fore_link.stl` | 1 | 85 mm between pivot centers; 22 mm wide; 8 mm thick |
| `wrist_adapter.stl` | 1 | L-bracket with horizontal tool flange and horizontal pitch bore |

Every file is modeled in millimetres and rests on Z=0 in its intended print orientation. Print links flat. Print the base with its broad foot on the bed and the adapter with its tool flange on the bed. The two horizontal 5.5 mm bores in the base and adapter require short bridging; inspect the sliced preview. Supports may help if your printer cannot bridge these bores cleanly.

A reasonable trial setup is PLA, a 0.4 mm nozzle, 0.2 mm layers, four walls and 25–35% infill. These are starting settings, not a strength certification. The slicer should determine actual filament use and printing time. Keep bed adhesion suitable for your printer. Ream a tight bore by hand under teacher supervision; do not force a bolt through a brittle print.

## Hardware

| Item | Quantity | Purpose |
|---|---:|---|
| M5 × 30 mm bolts | 3 | Shoulder, elbow and wrist pivots |
| M5 wing nuts or other hand-tightened nuts | 3 | Adjustable joint friction |
| M5 flat washers, about 1 mm thick | 9 | One between moving parts and one under each head/nut |
| M4 × 20 mm bolts | 2 | Attach the student tool through the 10 mm combined flange stack |
| M4 nuts and flat washers | 2 nuts, 4 washers | Tool attachment |
| Small clamp and a scrap board | As available | Secure the base to the work surface |

Verify the actual nut and washer sizes against bolt length before class. A 30 mm M5 bolt allows for two 8 mm parts, three nominal 1 mm washers and a nut; the threaded end should protrude through the complete nut. Keep bolt ends away from students' hands and the task area. If your washers differ from 1 mm, the sideways spacing below changes accordingly.

## Assembly

1. Secure the base to a board with a clamp. Do not rely on its small printed foot for stability.
2. Place one end of the upper link beside the base tab, with a washer between them. Insert an M5 bolt through the tab and link. Put a washer under the bolt head and under the wing nut. Tighten until the link can be moved deliberately while supported by hand.
3. Attach the fore link to the upper link's far hole in the same way. Keep stacking the parts to the same side so the links do not overlap in thickness.
4. Attach the rear tab of the wrist adapter to the far hole of the fore link. The adapter's broad flange should face upward when its pitch is set level; the flange is perpendicular to the link planes.
5. Place the student's tool flat on the adapter flange with its working end pointing away from the arm. Align the two holes and secure it with the two M4 bolts, washers and nuts. These bolts lock the tool; it has no moving jaw or powered mechanism.
6. Support the arm with one hand while loosening and repositioning each joint. Retighten lightly. Check clearance, bolt security and base stability before attempting a task. Do not overtighten against plastic.

The mechanism is for supervised trials with light paper rings, foam pieces or similar classroom objects. Start unloaded; increase task difficulty only after the teacher observes stable behavior. Keep fingers clear of the joint gaps. This prototype does not establish a safe payload or prove that a motorized version will work.

## Matching interface and coordinate reference

The tool mounting plate is **32 × 24 × 5 mm**. Two vertical **4.5 mm** holes have centers **20 mm** apart, at local `(−10,0)` and `(10,0)`. The front of the plate is `Y=12`; the working end points in `+Y`. The mounting zone remains 5 mm thick across all student designs.

The wrist adapter flange has the same hole locations and a 5 mm thickness. Put the tool's underside at adapter-local `Z=5`. The adapter's M5 pivot is horizontal along X at `(0,−30,14)`. The tool origin relative to that pivot is therefore `(0,30,−9)`.

For the browser's assembly, with one nominal 1 mm washer between adjacent parts:

| Part | X span along the pivot axes |
|---|---:|
| Base tab | −4 to +4 mm |
| Upper link | +5 to +13 mm |
| Fore link | +14 to +22 mm |
| Wrist tab | +23 to +31 mm, center +27 mm |

These are assembly offsets, not STL translations. The four STL files are separate parts placed at their own print origins. The browser preview demonstrates geometry and joint movement; it does not simulate friction, collisions, grip, torque or stability. Use the physical trials to assess those properties.

## A short student trial

Choose one task, make a prediction, and change only one feature between versions. For example: carry a foam piece in a scoop, guide a paper ring with a hook, lift a small card tray with a fork, or push a foam block into a marked zone. Record success over five attempts, where the object slipped or caught, and which dimension should change. Compare the new version using the same object and route.

## Geometry checks completed

The automated suite checks 324 combinations across the four tool types plus all four arm parts for a single connected solid, watertight exported edges, consistent winding, nondegenerate triangles, positive volume, print-bed placement, dimensions and binary STL structure. It also checks the tool and adapter mounting bores. These checks validate the digital geometry; physical fit, print quality and strength still need a prototype trial.
