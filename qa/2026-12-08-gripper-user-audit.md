# Home Helper Lab interaction audit — 8 December 2026

Scope: the current package → pot → bin workflow, with emphasis on visibly valid
grips, collisions, release and success recognition, and recovery after mistakes.
Baseline: `d491370ccbfb05c92dae9bea69d4ebd6f77a2d3f`.

## Findings and repairs

| Reproduced problem | Result after repair |
| --- | --- |
| The object centre crossed a hard cutoff even though the pot still overlapped the finger tips. Off-centre grips had another arbitrary centre cutoff. | Grip detection uses usable finger overlap and the jaw opening. Nearby tip and off-centre grips work; distant, one-sided and oversized grips remain rejected. |
| Symmetric closure could leave one jaw visibly separated from an off-centre object. | Jaws close independently within the existing rail, with matching rendered and physical positions. The TCP projection follows the resulting grip centre. |
| A missed close could leave the physics state closed but empty; a repeated close then returned a misleading no-op success. | A missed close leaves the jaws open, explains the needed height, angle or lateral correction, and permits an immediate retry. Failed commands are not recorded. |
| A blocked teaching movement rebuilt the world and replayed every previous movement to undo it. Long recordings appeared to freeze. | Each teaching command has a physics snapshot. Rejection restores the last accepted pose and held object directly; joint/base corrections work immediately without Undo. |
| Source/destination shelf names exempted a carried object from all collision checks, including shelf sides, undersides and deep penetration. | Named surfaces are exempt only for actual supported top contact with bounded tolerance. Existing contacts are also rechecked after grasping. Teaching and playback use the same rule. |

The top-contact allowance is 5 scene centimetres while held. It accommodates
transient rigid-joint solver compression during lowering; it does not exempt
the side or underside of furniture. Release still requires real support,
rest, correct orientation and separation from the robot for success. This is a
classroom rigid-body model, not a precision robotics or hardware safety model.

## Verification

Run the current app's regression suites with:

```sh
node qa/current-home-tests.mjs
```

All 18 suites passed during this audit. Coverage includes:

- 36 physical grip-and-lift combinations: package, pot and bin; three approach
  angles; centred, finger-tip and both lateral offsets. Each is then released.
- Negative remote, above, behind and one-sided grips; repeated failed closes;
  correction followed by a successful close.
- Off-centre jaw rendering versus collision geometry and the TCP projection.
- Carried-object collisions, wall recovery, exact held-state rollback, corrected
  movements, undo/edit reconstruction and matching playback.
- Gravity drops onto the shelf and misses onto the floor, valid shelf regions,
  pot base/rim tolerance, wrong surfaces, airborne objects, tilted/outside bins
  and objects still touching the gripper.
- Independently designed 3-axis package, longer 3-axis pot and 4-axis bin programs,
  all three successful end states, save/open and one continuous replay.
- Continued progression after an unsuccessful attempt, camera/orbit/TCP
  behavior, and startup with affected old module URLs cached.

Browser interaction checks on the local preview confirmed Close → Holding →
joint lift for all three objects. The pot was deliberately at the finger tips,
then saved while lifted and reopened; it remained held with all eight recorded
movements intact. The browser used the app's software-rendering fallback. No
physical Android device was available in this audit; these results do not
establish hardware-specific GPU, touch or frame-rate performance.

The blocked-command benchmark was about 12 ms for a rejected command after 200
saved movements, followed by a valid correction in about 22 ms. The earlier
replay-based rollback took about one second in a 316-movement case. These are
local diagnostic timings on different-length recordings, not a device-wide
performance guarantee. The regression test additionally asserts that a rejected
command does not rebuild the physics world.

## Previously saved recordings

| Recording | Current result | Interpretation |
| --- | --- | --- |
| `plant-99` | Success | Released and supported on the usable window shelf. |
| `plant-88` | Success | Released and supported on the usable window shelf. |
| `bin-78` | Success | Upright, released and standing on its own. |
| `parcel-316` | Collision | Held package is driven through the parcel shelf before final placement. |
| `parcel-234` | Collision | Held package is driven through the parcel shelf before final placement. |

The two package recordings were previously accepted because the destination
shelf was exempt from carried-object collision checks. One inspected state had
the package centre below the shelf top and its bottom about 20 cm through the
shelf. These are path failures, not a reason to reduce the valid success area.
The tests explicitly retain both collision cases and separate positive package
placement and complete-program cases. Continuous replay records the package
failure and proceeds through the successful pot and bin programs.

Files remain compatible with the existing project format and scene fingerprint.
Changed runtime imports use `home-grip-audit-1` to load the fixes for returning
visitors. Historical studio/Hutong suites remain separate from this current-app
verification. This audit establishes the tested cases, not an absence of every
possible bug.
