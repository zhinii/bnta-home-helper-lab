// Clip in homogeneous coordinates before dividing by w. A nearby wall can
// straddle the camera plane; dropping that triangle would make a hole.
export function clipProjectedTriangle(vertices){
 // Most visible small faces need no clipping; avoid six polygon passes per face.
 if(vertices.every(v=>v.w>0)){
  if(vertices.every(v=>Math.abs(v.x)<=1&&Math.abs(v.y)<=1&&Math.abs(v.z)<=1))return [vertices];
  for(const axis of ['x','y','z'])if(vertices.every(v=>v[axis]>1)||vertices.every(v=>v[axis]<-1))return [];
 }
 let polygon=vertices.map(v=>({x:v.x*v.w,y:v.y*v.w,z:v.z*v.w,w:v.w}));
 for(const plane of [v=>v.w+v.x,v=>v.w-v.x,v=>v.w+v.y,v=>v.w-v.y,v=>v.w+v.z,v=>v.w-v.z]){
  if(!polygon.length)return [];const out=[];
  for(let i=0;i<polygon.length;i++){const a=polygon[i],b=polygon[(i+1)%polygon.length],da=plane(a),db=plane(b);if(da>=0)out.push(a);if((da>=0)!==(db>=0)){const t=da/(da-db);out.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t,w:a.w+(b.w-a.w)*t});}}
  polygon=out;
 }
 const p=polygon.filter(v=>v.w>1e-8).map(v=>({x:v.x/v.w,y:v.y/v.w,z:v.z/v.w})),result=[];for(let i=1;i<p.length-1;i++)result.push([p[0],p[i],p[i+1]]);return result;
}
