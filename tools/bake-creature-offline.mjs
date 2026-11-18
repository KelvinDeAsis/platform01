// Deterministic CPU triangle bake of the skinned GLB. No browser or network.
import {readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {polishJumpscare} from './polish-jumpscare.mjs';
import {Matrix4,Vector3,Quaternion} from '../.tools/web/node_modules/three/build/three.module.js';
const require=createRequire(import.meta.url),{createCanvas,loadImage}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');
const raw=readFileSync('assets/creature/lrt-game-creature.glb'),size=raw.readUInt32LE(12),doc=JSON.parse(raw.subarray(20,20+size)),blob=raw.subarray(28+size);
function accessor(i){const a=doc.accessors[i],v=doc.bufferViews[a.bufferView],Type={5126:Float32Array,5125:Uint32Array,5123:Uint16Array,5121:Uint8Array}[a.componentType],n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[a.type];if(v.byteStride)throw Error('Interleaved accessor unsupported');return new Type(blob.buffer,blob.byteOffset+(v.byteOffset||0)+(a.byteOffset||0),a.count*n);}
const textures=[];for(const image of doc.images){const v=doc.bufferViews[image.bufferView],im=await loadImage(blob.subarray(v.byteOffset,v.byteOffset+v.byteLength)),c=createCanvas(im.width,im.height),ctx=c.getContext('2d');ctx.drawImage(im,0,0);textures.push({width:im.width,height:im.height,data:ctx.getImageData(0,0,im.width,im.height).data});}
const parents=new Map();doc.nodes.forEach((n,i)=>n.children?.forEach(c=>parents.set(c,i)));
const bind=accessor(doc.skins[0].inverseBindMatrices),inverse=doc.skins[0].joints.map((_,i)=>new Matrix4().fromArray(bind,i*16));
const meshes=doc.meshes.flatMap(m=>m.primitives.map(p=>({name:m.name,material:p.material,position:accessor(p.attributes.POSITION),normal:accessor(p.attributes.NORMAL),uv:accessor(p.attributes.TEXCOORD_0),joints:accessor(p.attributes.JOINTS_0),weights:accessor(p.attributes.WEIGHTS_0),indices:accessor(p.indices)})));
const occlusion=readFileSync('assets/creature/vertex-occlusion.bin');
let offset=0;
for(const mesh of meshes){
 const count=mesh.position.length/3;
 mesh.occlusion=occlusion.subarray(offset,offset+count);
 offset+=count;
}
if(offset!==occlusion.length)throw Error('Rebuild vertex occlusion for the current GLB');
const unit=new Vector3(1,1,1),vec=new Vector3(),normal=new Vector3();
function pose(clipName,t){
 const clip=doc.animations.find(c=>c.name===clipName),nodes=doc.nodes.map(n=>({p:new Vector3().fromArray(n.translation||[0,0,0]),q:new Quaternion().fromArray(n.rotation||[0,0,0,1]),m:new Matrix4()}));
 for(const ch of clip.channels){const s=clip.samplers[ch.sampler],times=accessor(s.input),values=accessor(s.output);let k=0;while(k<times.length-2&&times[k+1]<t)k++;const f=Math.max(0,Math.min(1,(t-times[k])/(times[k+1]-times[k]))),node=nodes[ch.target.node];
  if(ch.target.path==='rotation')node.q.fromArray(values,k*4).slerp(new Quaternion().fromArray(values,(k+1)*4),f);
  else node.p.fromArray(values,k*3).lerp(new Vector3().fromArray(values,(k+1)*3),f);
 }
 const done=new Set();function world(i){if(done.has(i))return nodes[i].m;const n=nodes[i];n.m.compose(n.p,n.q,unit);if(parents.has(i))n.m.premultiply(world(parents.get(i)));done.add(i);return n.m;}
 const matrices=doc.skins[0].joints.map((j,i)=>world(j).clone().multiply(inverse[i]));
 const result=meshes.map(m=>{const position=new Float32Array(m.position.length),normals=new Float32Array(m.position.length);
  for(let i=0;i<m.position.length/3;i++)for(let k=0;k<4;k++){const weight=m.weights[i*4+k];if(!weight)continue;const mat=matrices[m.joints[i*4+k]];
   vec.fromArray(m.position,i*3).applyMatrix4(mat);normal.fromArray(m.normal,i*3).transformDirection(mat);
   position[i*3]+=vec.x*weight;position[i*3+1]+=vec.y*weight;position[i*3+2]+=vec.z*weight;normals[i*3]+=normal.x*weight;normals[i*3+1]+=normal.y*weight;normals[i*3+2]+=normal.z*weight;
  }return {...m,position,normals};});
 return result;
}
const width=112,height=160,views=12,walkingFrames=16,idleFrames=8,frames=walkingFrames+idleFrames;
const atlas=createCanvas(width*frames,height*views),actx=atlas.getContext('2d');
function render(parts,view,w=width,h=height,face=false){
 const ss=2,W=w*ss,H=h*ss,rgba=new Uint8ClampedArray(W*H*4),depth=new Float32Array(W*H).fill(-Infinity),angle=view*Math.PI*2/views,sn=Math.sin(angle),cs=Math.cos(angle);
 const spanY=face?.69:3.5,spanX=spanY*w/h,cx=face?.02024:0,cy=face?2.8464:1.60;
 for(const m of parts){const projected=new Float32Array(m.position.length),lights=new Float32Array(m.position.length/3),mat=doc.materials[m.material],factor=mat.pbrMetallicRoughness.baseColorFactor||[1,1,1,1],tex=textures[doc.textures[mat.pbrMetallicRoughness.baseColorTexture.index].source];
  for(let i=0;i<m.position.length/3;i++){const j=i*3,x=m.position[j]-cx,y=m.position[j+1],z=m.position[j+2];projected[j]=((x*cs-z*sn)/spanX+.5)*W;projected[j+1]=(.5-(y-cy)/spanY)*H;projected[j+2]=x*sn+z*cs;
   const nx=m.normals[j],ny=m.normals[j+1],nz=m.normals[j+2],nlen=Math.hypot(nx,ny,nz)||1;
   // Camera-relative torch fill avoids a permanently lit side when turning.
   const key=Math.max(0,(nx*(sn*.72+cs*.45)+ny*.6+nz*(cs*.72-sn*.45))/nlen);
   const exposed=m.occlusion[i]/255;
   const rim=(1-Math.min(1,Math.abs(nx*sn+nz*cs)/nlen))**3;
   lights[i]=(.33+.73*key+.12*rim)*(.62+.38*exposed);
  }
  for(let i=0;i<m.indices.length;i+=3){const a=m.indices[i],b=m.indices[i+1],c=m.indices[i+2],ax=projected[a*3],ay=projected[a*3+1],bx=projected[b*3],by=projected[b*3+1],cxp=projected[c*3],cyp=projected[c*3+1],det=(by-cyp)*(ax-cxp)+(cxp-bx)*(ay-cyp);if(Math.abs(det)<1e-7)continue;
   const x0=Math.max(0,Math.floor(Math.min(ax,bx,cxp))),x1=Math.min(W-1,Math.ceil(Math.max(ax,bx,cxp))),y0=Math.max(0,Math.floor(Math.min(ay,by,cyp))),y1=Math.min(H-1,Math.ceil(Math.max(ay,by,cyp)));
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const wa=((by-cyp)*(x+.5-cxp)+(cxp-bx)*(y+.5-cyp))/det,wb=((cyp-ay)*(x+.5-cxp)+(ax-cxp)*(y+.5-cyp))/det,wc=1-wa-wb;if(wa<0||wb<0||wc<0)continue;
    const z=wa*projected[a*3+2]+wb*projected[b*3+2]+wc*projected[c*3+2],idx=y*W+x;if(z<depth[idx])continue;depth[idx]=z;
    const u=wa*m.uv[a*2]+wb*m.uv[b*2]+wc*m.uv[c*2],v=wa*m.uv[a*2+1]+wb*m.uv[b*2+1]+wc*m.uv[c*2+1];
    const tx=Math.max(0,Math.min(tex.width-1,Math.floor(u*tex.width))),ty=Math.max(0,Math.min(tex.height-1,Math.floor(v*tex.height))),ti=(ty*tex.width+tx)*4,light=wa*lights[a]+wb*lights[b]+wc*lights[c];
    for(let channel=0;channel<3;channel++){let color=tex.data[ti+channel]*factor[channel]*light;if(m.material===4)color=Math.max(color,[184,103,22][channel]);rgba[idx*4+channel]=color;}rgba[idx*4+3]=255;
   }
  }
 }
 const high=createCanvas(W,H),ctx=high.getContext('2d'),pixels=ctx.createImageData(W,H);pixels.data.set(rgba);ctx.putImageData(pixels,0,0);const out=createCanvas(w,h);out.getContext('2d').drawImage(high,0,0,w,h);return out;
}
const poses=Array.from({length:frames},(_,frame)=>pose(frame<walkingFrames?'Walk':'Idle',frame<walkingFrames?frame/walkingFrames:(frame-walkingFrames)/idleFrames*3.2));
for(let view=0;view<views;view++){for(let frame=0;frame<frames;frame++)actx.drawImage(render(poses[frame],view),frame*width,view*height);console.log(`Baked direction ${view+1}/${views}`);}
const png=atlas.toBuffer('image/png'),faceSource=render(poses[walkingFrames],0,256,320,true),face=polishJumpscare(faceSource).toBuffer('image/png');
writeFileSync('assets/creature/game-face-source.png',faceSource.toBuffer('image/png'));
const metadata={width,height,views,frames,worldWidth:1.855,worldHeight:2.65,base:-.15,decodedPixelBytes:width*height*views*frames*4,walkingFrames,idleFrame:walkingFrames,idleFrames,idleDuration:3.2,strideDistance:.635,rigged:true,source:'Offline skinned GLB triangle bake: hunched posture, counter-swing arms, animated breathing',faceSource:'Same revised GLB and station palette',atlasBytes:png.length};
writeFileSync('assets/creature/game-sprite-atlas.png',png);writeFileSync('assets/creature/game-face.png',face);writeFileSync('assets/creature/game-sprite-metadata.json',JSON.stringify(metadata,null,2));
writeFileSync('creature-asset.js',`// Generated by tools/bake-creature-offline.mjs. Embedded for offline use.\nexport const CREATURE_META = ${JSON.stringify(metadata)};\nexport const CREATURE_ATLAS = "data:image/png;base64,${png.toString('base64')}";\nexport const CREATURE_FACE = "data:image/png;base64,${face.toString('base64')}";\n`);
console.log(JSON.stringify(metadata,null,2));
