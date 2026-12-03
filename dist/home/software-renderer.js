import * as THREE from '../vendor/three.module.js';
import {Projector,RenderableFace,RenderableLine} from '../vendor/Projector.js';
import {clipProjectedTriangle} from './clip.js';
import {rasterTriangle} from './raster.js';

/** A real depth buffer avoids painter-order holes on interleaved CAD surfaces. */
export class HomeSoftwareRenderer{
 constructor(){this.domElement=document.createElement('canvas');this.context=this.domElement.getContext('2d',{alpha:false});if(!this.context)throw Error('Cannot create drawing surface.');this.projector=new Projector();this.outputColorSpace=THREE.SRGBColorSpace;this.clearColor=new THREE.Color(0xe7eef4);this.info={render:{}};this.setSize(1,1);}
 setPixelRatio(){}
 setClearColor(c){this.clearColor.set(c);}
 setInteractive(active){if(this.interactive===active)return;this.interactive=active;this.setSize(this.displayWidth,this.displayHeight);}
 setSize(width,height){this.displayWidth=width;this.displayHeight=height;const scale=Math.min(1,(this.interactive?500:1100)/Math.max(width,height));this.width=Math.max(1,Math.round(width*scale));this.height=Math.max(1,Math.round(height*scale));this.domElement.width=this.width;this.domElement.height=this.height;this.buffer=this.context.createImageData(this.width,this.height);this.depth=new Float64Array(this.width*this.height);this.needsRedraw=true;}
 render(scene,camera){
 const started=performance.now(),w=this.width,h=this.height,hw=w/2,hh=h/2,p=this.buffer.data,d=this.depth,color=new THREE.Color(),bg=(scene.background?.isColor?scene.background:this.clearColor).clone().convertLinearToSRGB();
 for(let i=0;i<p.length;i+=4){p[i]=bg.r*255;p[i+1]=bg.g*255;p[i+2]=bg.b*255;p[i+3]=255;}d.fill(Infinity);
 const data=this.projector.projectScene(scene,camera,true,true),colors=new Map();
 const lights=data.lights.filter(l=>l.isDirectionalLight).map(l=>({direction:new THREE.Vector3().setFromMatrixPosition(l.matrixWorld).sub(new THREE.Vector3().setFromMatrixPosition(l.target.matrixWorld)).normalize(),intensity:l.intensity}));
 const rgbFor=(m,n)=>{let shade=.5;if(m.isMeshBasicMaterial||m.isLineBasicMaterial)shade=1;else for(const l of lights)shade+=Math.max(0,n.dot(l.direction))*l.intensity;const level=Math.round(Math.min(1.15,shade)*24),key=m.id+':'+level;if(!colors.has(key)){color.copy(m.color||new THREE.Color('white')).multiplyScalar(level/24);if(m.emissive)color.add(m.emissive.clone().multiplyScalar(m.emissiveIntensity??1));color.convertLinearToSRGB();colors.set(key,[color.r*255,color.g*255,color.b*255]);}return colors.get(key);};
 const point=v=>({x:v.x*hw+hw,y:-v.y*hh+hh,z:v.z});let faces=0;
 // Opaque geometry first. Transparent placement guides blend against real depth.
 for(const transparent of [false,true])for(const e of data.elements){const m=e.material;if(!m||m.visible===false||m.opacity===0||((m.opacity??1)<1)!==transparent)continue;
 if(e instanceof RenderableFace){for(const [a,b,c]of clipProjectedTriangle([e.v1.positionScreen,e.v2.positionScreen,e.v3.positionScreen])){if(m.side!==THREE.DoubleSide&&(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)<=0)continue;rasterTriangle(p,d,w,h,point(a),point(b),point(c),rgbFor(m,e.normalModel),m.opacity??1,!transparent&&m.depthWrite!==false);faces++;}}
 else if(e instanceof RenderableLine){const a=point(e.v1.positionScreen),b=point(e.v2.positionScreen),steps=Math.ceil(Math.max(Math.abs(b.x-a.x),Math.abs(b.y-a.y))),rgb=rgbFor(m,new THREE.Vector3());for(let s=0;s<=steps;s++){const t=steps?s/steps:0,x=Math.round(a.x+(b.x-a.x)*t),y=Math.round(a.y+(b.y-a.y)*t),z=a.z+(b.z-a.z)*t;if(x<0||y<0||x>=w||y>=h||z>d[y*w+x]+.000003)continue;const i=(y*w+x)*4;p[i]=rgb[0];p[i+1]=rgb[1];p[i+2]=rgb[2];}}
 }
 this.context.putImageData(this.buffer,0,0);this.needsRedraw=false;this.info.render={faces,vertices:faces*3,milliseconds:performance.now()-started};
 }
 dispose(){this.domElement.width=1;this.domElement.height=1;this.domElement.remove();}
}
