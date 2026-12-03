# Progressive arm: mechanical rationale and checks

The sequence concerns the supplied serial arm kit, with a parked standard base. It does not claim that every possible robot needs the same number of axes. Gripper opening is an actuator but is not counted as an arm axis.

| Challenge | Architecture | New requirement |
| --- | --- | --- |
| Parcel | Base yaw, shoulder pitch, elbow pitch | Reach, grasp, lift, transfer and release. Curved lifts and parcel tilt are allowed. |
| Flower pot | Add wrist pitch | Lift 35 cm vertically within a 2 cm horizontal guide while maintaining horizontal approach and an upright pot within 3°. |
| Bin | Add tool roll | Grip the side-lying bin, lift it clear, turn it upright while held with horizontal approach, then release it into a slotted dock. |

The first three links stay at 20, 80 and 65 cm in all reference designs. The fourth and fifth additions are 20 and 15 cm. Students can edit dimensions within the kit ranges. Stage budgets apply during planning; the completed five-axis design can perform all three tasks during final programming.

## Why the third axis is necessary in this kit

With only the kit's first two joints (yaw and shoulder), the parcel cannot be grasped from the standard fixed base location. This is a reach requirement, not just a joint-count gate:

- The first yaw link is at most 26 cm long and keeps the shoulder at height 32 cm. The parcel center is at radius 181.45 cm and height 82 cm.
- The upper arm is at most 110 cm long. A valid grasp permits at most 43 cm forward offset and 2 cm sideways offset within the jaws. The parcel's half-diagonal is 21.38 cm; allowing that entire value for the remaining grip offset is conservative even for an arbitrarily rotated parcel.
- From the shoulder, the largest possible distance to the held parcel center is therefore `sqrt((110+43)² + 2² + 21.38²) = 154.50 cm`.
- Even allowing the parcel to move 2 cm horizontally and 1 cm vertically before the initial grasp, the nearest possible center requires `sqrt((181.45-26-2)² + (82-32-1)²) = 161.08 cm` of reach from the shoulder.

The two-axis kit misses by at least **6.58 cm**, for every allowed length and shoulder angle. Adding the elbow supplies the additional reach and independent lift motion. This proof assumes the supplied base remains at its standard workcell location; it is not a claim about a different base placement or unrestricted link lengths.

## Why the fourth axis is necessary in this kit

For the three-axis arm, the shoulder angle is `a`, combined shoulder/elbow pitch is `p`, upper-arm length is `A`, and forearm length is `B`. The attached object's offset within the gripper is `(ex, ey, ez)`. In the vertical plane:

```
r = L0 + A cos(a) + (B + ey) cos(p) - ez sin(p)
h =      A sin(a) + (B + ey) sin(p) + ez cos(p)
```

At constant gripper pitch, the upper arm forces the endpoint along a circle. The pot requires a straight vertical segment instead. Tolerances and editable lengths cannot bridge the difference:

- All permitted upper arms have `A ≤ 110`; all forearms have `B ≤ 90`.
- The actual grasp validator requires `ey ≤ 43`. The proof generously allows `|ez| ≤ 20`, larger than the pot's bounding sphere.
- The source center is 81 cm above the floor; the shoulder is at 32 cm. First grasp must occur on the source support within 1 cm vertical error.
- The lift checkpoint is 35 cm higher, with a 0.5 cm height tolerance and approach pitch within 3°.
- A continuous inequality across these complete length and grasp-offset ranges gives a minimum radial change of **5.9719 cm**. The allowed maximum difference between two points anywhere inside the guide is **4.1 cm**, including simulation tolerance.

Therefore a three-axis arm cannot complete the required straight lift even after optimizing its lengths or using an off-center valid grasp. Wrist pitch decouples the gripper angle from the shoulder and elbow, enabling the straight lift. The executable inequality is in `qa/progression-math-tests.mjs` and fails if future changes remove this margin.

## Why the fifth axis is necessary in this kit

A four-axis arm's orientation is `Ry(yaw) Rx(shoulder + elbow + wrist) Rx(-90°)`. The horizontal-approach rule confines its total pitch continuously to a ±3° band while holding the object. Relative pitch can therefore change by at most 6°, and yaw never changes an object's vertical component. A bin initially at least 80° from upright consequently remains at least 74° tilted. The task requires it to reach within 10° of upright while held. Link lengths do not affect this orientation limitation.

A local-Z joint after wrist pitch rotates the gripper about its approach direction. A 90° roll turns the side-lying bin upright while preserving horizontal approach. The receiving dock has two rails with a gap for the lower jaw; a full tabletop would physically obstruct release. Withdrawal is sampled along a horizontal path so the lower jaw cannot lift the released bin accidentally.

## Executable evidence

`node qa/progression-math-tests.mjs` verifies:

- Actual forward kinematics, shared angle limits, unchanged earlier links and correct stage architecture.
- Three-, four- and five-axis reference programs and the final five-axis arm on all three jobs.
- Wrong-axis feedback and different planning/programming budgets.
- Cartesian lift interpolation error below 0.055 cm and withdrawal height error below 0.062 cm.
- The full-range two-axis pickup reach bound, three-axis radial lower bound and four-axis orientation limitation.

The physical progression tests separately replay every reference through the same collision, grasp, release and settling simulation used by students. Success is never assigned by the reference generator. Negative physical tests show an otherwise valid three-axis source grasp failing either pitch or straight-lift requirements, and a four-axis bin grasp/lift failing held rotation.
