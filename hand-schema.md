# Static hand CAD interface

`dist/studio/hand-cad.js` shares the existing Manifold instance. Call `await initHandCAD()` once before synchronous builds.

## Shape JSON

```js
{
  id: 'shape-1',
  type: 'box', // box, cylinder, wedge, ring
  operation: 'add', // add or cut
  position: [0,26,3], // centre, millimetres
  size: [24,32,6], // X width, Y depth, Z height
  rotation: [0,0,0] // XYZ Euler degrees, around the shape centre
}
```

Local X is width; +Y points away from the wrist; +Z is upward from the print bed. A wedge has its thick rear at −Y and its thin leading edge at +Y, with a flat bottom and a 1–1.5 mm tip. Rotate it 180° around Z to reverse the ramp. A ring is elliptical in XY, has a fixed 3 mm wall, and a vertical opening. Cylinders are capped elliptical cylinders along Z.

`makePart(type,id)` returns a connected starting primitive. `normalizeParts(parts)` sanitizes finite numbers, dimensions and rotation ranges, and rejects unknown types. Returned normalized parts can be saved directly.

## Protected mount

Every hand contains a 32×24×5 mm plate with Ø4.5 mm bores at X±10,Y0. Student cuts never affect that plate. Added material is trimmed behind Y10 and below Z0; material at Y10–12 above Z5 is removed to preserve the interface. The overlap at Y10–12 allows student geometry to join the mounting plate. Move or extend shapes into that area to connect them.

## Build output

`buildHand(parts, {strict:false})` returns indexed mesh data, volume in mm³, bounds, component count, `valid`, `warnings`, `hasDesign` and normalized `parts`. A blank mount or disconnected design still has a preview mesh but `valid:false`. Disable export until `valid:true`; `strict:true` throws for these invalid designs. Thin features, clipping and a size beyond 250 mm produce warnings rather than automatic rejection.

Call `binarySTL(mesh)` to produce an ArrayBuffer for downloading. STL itself stores no unit field; import as millimetres. The export uses the exact boolean geometry displayed in the viewer.

`buildLinkSTL({length,width:22,thickness:8})` returns mesh data for a flat link with two Ø5.5 mm pivot bores. Length is hole-centre distance, clamped to 20–220 mm. It is a plain manufacturing blank and does not prescribe a motor or universal joint mechanism.

## Verification

`node hand-tests.mjs` passed 31 representative meshes: additions and cuts, rotation, fixed mounting holes, disconnected preview/export rejection, import sanitization, positive volume, watertight edges, triangle winding and binary STL structure. Physical fit and strength still need a printed prototype.
