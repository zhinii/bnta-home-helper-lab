import { initGeometry, binarySTL, MOUNT } from '../geometry.js';
export { binarySTL, MOUNT };

let kernel;
export async function initHandCAD(options = {}) {
  kernel = await initGeometry(options);
  return kernel;
}

export const PART_TYPES = Object.freeze(['box', 'cylinder', 'wedge', 'ring']);
const RANGE = Object.freeze({ x: [-150,150], y: [-100,220], z: [-100,150], size: [1,220] });
const finite = (value, fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback;
const clamp = (value, lo, hi, fallback) => Math.max(lo, Math.min(hi, finite(value, fallback)));

/** Part positions are geometric centres, sizes are [X width,Y depth,Z height]. */
export function makePart(type = 'box', id = 'part-1') {
  if (!PART_TYPES.includes(type)) throw new Error('Choose a box, cylinder, wedge or ring.');
  const size = type === 'wedge' ? [28,36,8] : type === 'ring' ? [36,36,6] : [24,32,6];
  return {
    id: String(id), type, operation: 'add',
    position: [0, 10 + size[1] / 2, size[2] / 2],
    size, rotation: [0,0,0],
  };
}

export function normalizeParts(parts = []) {
  if (!Array.isArray(parts)) throw new Error('Hand shapes must be a list.');
  return parts.map((input, i) => {
    if (!input || typeof input !== 'object' || !PART_TYPES.includes(input.type)) {
      throw new Error(`Shape ${i + 1} has an unknown shape type.`);
    }
    const fallback = makePart(input.type, input.id ?? `part-${i + 1}`);
    const vector = (key, ranges) => [0,1,2].map(axis => clamp(input[key]?.[axis], ranges[axis][0], ranges[axis][1], fallback[key][axis]));
    const size = vector('size', [RANGE.size,RANGE.size,RANGE.size]);
    // A ring needs room for its 3 mm wall and a visible through-opening.
    if (input.type === 'ring') { size[0] = Math.max(10,size[0]); size[1] = Math.max(10,size[1]); }
    return {
      id: String(input.id ?? fallback.id).slice(0,100),
      type: input.type,
      operation: input.operation === 'cut' ? 'cut' : 'add',
      position: vector('position', [RANGE.x,RANGE.y,RANGE.z]),
      size,
      rotation: vector('rotation', [[-180,180],[-180,180],[-180,180]]),
    };
  });
}

function construct(callback) {
  if (!kernel) throw new Error('The modeling engine is still loading.');
  const M = kernel.Manifold;
  const alive = [];
  const keep = object => { alive.push(object); return object; };
  const translate = (shape,p) => keep(shape.translate(p));
  const rotate = (shape,r) => keep(shape.rotate(r));
  const scale = (shape,s) => keep(shape.scale(s));
  const cube = (size,position = [0,0,0]) => translate(keep(M.cube(size,true)),position);
  const cylinder = (height,radius,position=[0,0,0],segments=64) => translate(keep(M.cylinder(height,radius,radius,segments,true)),position);
  const union = shapes => keep(M.union(shapes));
  const subtract = (a,b) => keep(a.subtract(b));
  const intersect = (a,b) => keep(a.intersect(b));
  const hull = shapes => keep(M.hull(shapes));
  const roundPlate = () => {
    const z = 2.5, r = 3;
    const plate = hull([
      cylinder(5,r,[-13,-9,z],24),cylinder(5,r,[13,-9,z],24),
      cylinder(5,r,[-13,9,z],24),cylinder(5,r,[13,9,z],24),
    ]);
    return subtract(plate,union([cylinder(7,2.25,[-10,0,z]),cylinder(7,2.25,[10,0,z])]));
  };
  const meshData = shape => {
    if (shape.status() !== 'NoError') throw new Error(`The solid could not be built: ${shape.status()}`);
    const mesh = shape.getMesh();
    const positions = new Float32Array(mesh.numVert * 3);
    for (let i=0;i<mesh.numVert;i++) positions.set(mesh.vertProperties.subarray(i*mesh.numProp,i*mesh.numProp+3),i*3);
    const pieces=shape.decompose(), components=pieces.length;
    pieces.forEach(piece=>piece.delete());
    const b=shape.boundingBox();
    return { positions,indices:new Uint32Array(mesh.triVerts),volume:shape.volume(),bounds:{min:[...b.min],max:[...b.max]},components };
  };
  try { return callback({M,keep,translate,rotate,scale,cube,cylinder,union,subtract,intersect,hull,roundPlate,meshData}); }
  finally { for(let i=alive.length-1;i>=0;i--)alive[i].delete(); }
}

/**
 * Builds all static hand geometry. Cuts affect student-added material only.
 * The mount is protected; design material below Z=0 or behind Y=10 is trimmed.
 * Invalid/disconnected designs remain visible, but should not be exported.
 */
export function buildHand(input = [], {strict = false} = {}) {
  const parts=normalizeParts(input);
  return construct(({keep,translate,rotate,scale,cube,cylinder,union,subtract,intersect,hull,roundPlate,meshData})=>{
    const mount=roundPlate(), adds=[], cuts=[];
    const warnings=[];
    for(const part of parts){
      const [w,d,h]=part.size;
      let shape;
      if(part.type==='box')shape=cube([w,d,h]);
      else if(part.type==='cylinder')shape=scale(cylinder(h,1),[w/2,d/2,1]);
      else if(part.type==='ring'){
        const outside=scale(cylinder(h,1),[w/2,d/2,1]);
        const inside=scale(cylinder(h+2,1),[w/2-3,d/2-3,1]);
        shape=subtract(outside,inside);
      } else {
        // A flat-bottom ramp: thick at -Y, tapering to a printable lip at +Y.
        const lip=Math.min(1.5,h/2);
        const vertices=[];
        for(const x of [-w/2,w/2]){
          vertices.push([x,-d/2,-h/2],[x,d/2,-h/2],[x,-d/2,h/2],[x,d/2,-h/2+lip]);
        }
        shape=hull(vertices);
      }
      shape=translate(rotate(shape,part.rotation),part.position);
      (part.operation==='cut'?cuts:adds).push(shape);
    }
    let result=mount;
    if(adds.length){
      let design=union(adds);
      if(cuts.length)design=subtract(design,union(cuts));
      // Keep the print bed flat and the wrist attachment clear. The interface
      // neck overlaps the protected plate by 2 mm to allow a strong union.
      design=intersect(design,cube([800,790,400],[0,405,200]));
      design=subtract(design,cube([800,412,400],[0,-194,205]));
      result=union([mount,design]);
    }
    const data=meshData(result);
    const hasDesign=data.volume-mount.volume()>10;
    if(!hasDesign)warnings.push('Add a connected shape beyond the mounting plate.');
    if(data.components!==1)warnings.push(`${data.components} separate solids: overlap or join the loose shapes before printing.`);
    const thin=parts.filter(p=>p.operation==='add'&&Math.min(...p.size)<2);
    if(thin.length)warnings.push('Some added shapes are thinner than 2 mm. Review their strength before printing.');
    const clipped=parts.some(p=>p.operation==='add'&&(
      p.position[1]-p.size[1]/2<10-1e-6 || p.position[2]-p.size[2]/2<-1e-6
    ));
    if(clipped)warnings.push('Material behind the mounting edge or below the print bed is trimmed.');
    const size=data.bounds.max.map((n,i)=>n-data.bounds.min[i]);
    if(size[0]>250||size[1]>250||size[2]>250)warnings.push('This design may exceed the selected printer bed. Check the slicer dimensions.');
    const valid=hasDesign&&data.components===1;
    if(strict&&!valid)throw new Error(warnings[0]);
    return {...data,valid,warnings,hasDesign,parts,units:'mm',mount:MOUNT,printOrientation:'Flat underside at Z=0; mounting holes vertical.'};
  });
}

/** Printable plain link, with two Ø5.5 mm bores; length is centre-to-centre. */
export function buildLinkSTL(input = {}) {
  const length=clamp(input.length,20,220,100);
  const width=clamp(input.width,8,40,22);
  const thickness=clamp(input.thickness,5,14,8);
  return construct(({cylinder,union,subtract,hull,meshData})=>{
    const r=width/2,z=thickness/2;
    const body=hull([cylinder(thickness,r,[0,0,z]),cylinder(thickness,r,[0,length,z])]);
    const shape=subtract(body,union([cylinder(thickness+2,2.75,[0,0,z]),cylinder(thickness+2,2.75,[0,length,z])]));
    return {...meshData(shape),valid:true,warnings:[],units:'mm',parameters:{length,width,thickness},printOrientation:'Print flat, holes vertical.'};
  });
}
