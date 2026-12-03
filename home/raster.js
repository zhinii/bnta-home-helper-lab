/** Depth-tested triangle rasterization shared by the CPU renderer and tests.
 * Screen z is interpolated linearly after perspective division. */
export function rasterTriangle(pixels, depth, width, height, a, b, c, rgb, alpha=1, writeDepth=true){
 const area=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);if(Math.abs(area)<1e-8)return;
 const minX=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x))),maxX=Math.min(width-1,Math.ceil(Math.max(a.x,b.x,c.x))),minY=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y))),maxY=Math.min(height-1,Math.ceil(Math.max(a.y,b.y,c.y)));
 const inv=1/area,dx0=(b.y-c.y)*inv,dy0=(c.x-b.x)*inv,dx1=(c.y-a.y)*inv,dy1=(a.x-c.x)*inv;
 let row0=((b.x-minX-.5)*(c.y-minY-.5)-(b.y-minY-.5)*(c.x-minX-.5))*inv;
 let row1=((c.x-minX-.5)*(a.y-minY-.5)-(c.y-minY-.5)*(a.x-minX-.5))*inv;
 for(let y=minY;y<=maxY;y++,row0+=dy0,row1+=dy1){let u=row0,v=row1;for(let x=minX;x<=maxX;x++,u+=dx0,v+=dx1){const t=1-u-v;if(u< -1e-7||v< -1e-7||t< -1e-7)continue;const z=u*a.z+v*b.z+t*c.z,i=y*width+x;if(z>depth[i]+1e-12)continue;const j=i*4;if(alpha===1){pixels[j]=rgb[0];pixels[j+1]=rgb[1];pixels[j+2]=rgb[2];}else{pixels[j]=rgb[0]*alpha+pixels[j]*(1-alpha);pixels[j+1]=rgb[1]*alpha+pixels[j+1]*(1-alpha);pixels[j+2]=rgb[2]*alpha+pixels[j+2]*(1-alpha);}pixels[j+3]=255;if(writeDepth)depth[i]=z;}}
}
