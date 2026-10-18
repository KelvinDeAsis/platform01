// Re-author the existing rig. No browser, external service or runtime mesh cost.
import {readFileSync,writeFileSync} from 'node:fs';
import {Quaternion,Vector3} from '../.tools/web/node_modules/three/build/three.module.js';
const source='artifacts/creature/before-design-polish.glb',raw=readFileSync(source),length=raw.readUInt32LE(12);
const doc=JSON.parse(raw.subarray(20,20+length));let blob=raw.subarray(28+length,28+length+doc.buffers[0].byteLength);
const read=i=>{const a=doc.accessors[i],v=doc.bufferViews[a.bufferView],n={SCALAR:1,VEC3:3,VEC4:4,MAT4:16}[a.type];return new Float32Array(blob.buffer,blob.byteOffset+(v.byteOffset||0)+(a.byteOffset||0),a.count*n);};
const append=(values,type)=>{const arr=Float32Array.from(values),offset=(blob.length+3)&~3;blob=Buffer.concat([blob,Buffer.alloc(offset-blob.length),Buffer.from(arr.buffer)]);doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:arr.byteLength});doc.accessors.push({bufferView:doc.bufferViews.length-1,componentType:5126,count:arr.length/({SCALAR:1,VEC3:3,VEC4:4,MAT4:16}[type]),type});return doc.accessors.length-1;};
const axis=[new Vector3(1,0,0),new Vector3(0,1,0),new Vector3(0,0,1)];
for(const clip of doc.animations){
 const idle=clip.name==='Idle';
 // Common crouched stance removes the old 7.5 cm snap when stopping.
 for(const ch of clip.channels){
  const s=clip.samplers[ch.sampler],time=Array.from(read(s.input)),values=Array.from(read(s.output)),name=doc.nodes[ch.target.node].name;
  const n=ch.target.path==='rotation'?4:3;
  for(let i=0;i<time.length;i++){
   const phase=time[i]/(idle?3.2:1)*Math.PI*2,j=i*n;
   if(ch.target.path==='translation'){
    if(name==='Hips'&&idle){values[j+1]-=.067;values[j+1]+=.004*Math.sin(phase);}
    if(name==='Belly'){values[j+1]+=.008*Math.sin(phase+(idle?0:-.65));values[j+2]+=.009*Math.sin(phase);}
   }else{
    const q=new Quaternion().fromArray(values,j),extra=new Quaternion();
    const turn=(angle,a)=>q.multiply(extra.setFromAxisAngle(axis[a],angle));
    if(name==='Spine'){turn(.13,0);turn(.018*Math.sin(phase),1);}
    if(name==='Chest')turn(.10,0);
    if(name==='Head'){turn(-.23,0);turn(-.09+.022*Math.sin(phase),2);}
    if(name==='LeftUpperArm'||name==='RightUpperArm'){
     turn(name==='LeftUpperArm'?.19:-.15,2);
     turn(.09*Math.sin(phase+(name==='LeftUpperArm'?0:Math.PI)),0);
    }
    q.toArray(values,j);
   }
  }
  s.output=append(values,n===4?'VEC4':'VEC3');
 }
 // Idle needs the same shoulder/head posture as walking, with small breathing.
 if(idle){
  const input=clip.samplers[0].input,times=Array.from(read(input));
  for(const [name,angle,a]of [['Chest',.10,0],['Head',-.23,0],['LeftUpperArm',.19,2],['RightUpperArm',-.15,2]]){
   const node=doc.nodes.findIndex(n=>n.name===name);if(clip.channels.some(c=>c.target.node===node&&c.target.path==='rotation'))continue;
   const values=[];for(const t of times){const q=new Quaternion().setFromAxisAngle(axis[a],angle);if(name==='Head')q.multiply(new Quaternion().setFromAxisAngle(axis[2],-.09+.022*Math.sin(t/3.2*Math.PI*2)));q.toArray(values,values.length);}
   clip.samplers.push({input,output:append(values,'VEC4'),interpolation:'LINEAR'});clip.channels.push({sampler:clip.samplers.length-1,target:{node,path:'rotation'}});
  }
 }
}
// Rest with both feet planted in the walk's double-support pose instead of
// returning to straight bind-pose knees when a route ends.
const walk=doc.animations.find(c=>c.name==='Walk'),idle=doc.animations.find(c=>c.name==='Idle');
for(const ch of walk.channels)if(ch.target.path==='rotation'&&/Thigh|Shin|Foot|Toes/.test(doc.nodes[ch.target.node].name)){
 const q=Array.from(read(walk.samplers[ch.sampler].output)).slice(0,4),input=idle.samplers[0].input,values=Array.from(read(input)).flatMap(()=>q);
 idle.samplers.push({input,output:append(values,'VEC4'),interpolation:'LINEAR'});idle.channels.push({sampler:idle.samplers.length-1,target:{...ch.target}});
}
// Lengthen the small legs, narrow the inflated silhouette and give the face
// enough space to read in a dark scene. Transform mesh, bind joints and animation
// translations together, so the skin remains attached to the revised skeleton.
const form=([x,y,z])=>[x*.88,y<1.12?y*1.22:y+.2464,z];
const parents=new Map();doc.nodes.forEach((n,i)=>n.children?.forEach(c=>parents.set(c,i)));
const oldWorld=new Map();function bindPosition(i){if(oldWorld.has(i))return oldWorld.get(i);const p=[...(doc.nodes[i].translation||[0,0,0])],parent=parents.has(i)?bindPosition(parents.get(i)):[0,0,0];const w=p.map((v,k)=>v+parent[k]);oldWorld.set(i,w);return w;}
doc.nodes.forEach((_,i)=>bindPosition(i));
for(const mesh of doc.meshes)for(const p of mesh.primitives){
 const values=Array.from(read(p.attributes.POSITION));for(let i=0;i<values.length;i+=3)values.splice(i,3,...form(values.slice(i,i+3)));
 const index=append(values,'VEC3'),a=doc.accessors[index];a.min=[0,1,2].map(k=>Math.min(...values.filter((_,i)=>i%3===k)));a.max=[0,1,2].map(k=>Math.max(...values.filter((_,i)=>i%3===k)));p.attributes.POSITION=index;
 const ns=Array.from(read(p.attributes.NORMAL)),original=read(p.attributes.POSITION),tangents=Array.from(read(p.attributes.TANGENT));
 for(let i=0;i<ns.length;i+=3){const sy=original[i+1]<1.3664?1.22:1;ns[i]/=.88;ns[i+1]/=sy;const length=Math.hypot(ns[i],ns[i+1],ns[i+2]);for(let k=0;k<3;k++)ns[i+k]/=length;
  const j=i/3*4;tangents[j]*=.88;tangents[j+1]*=sy;const dot=ns[i]*tangents[j]+ns[i+1]*tangents[j+1]+ns[i+2]*tangents[j+2];for(let k=0;k<3;k++)tangents[j+k]-=dot*ns[i+k];const tl=Math.hypot(...tangents.slice(j,j+3));for(let k=0;k<3;k++)tangents[j+k]/=tl;
 }p.attributes.NORMAL=append(ns,'VEC3');p.attributes.TANGENT=append(tangents,'VEC4');
}
for(let i=0;i<doc.nodes.length;i++)if(doc.nodes[i].translation){const w=form(oldWorld.get(i)),parent=parents.has(i)?form(oldWorld.get(parents.get(i))):[0,0,0];doc.nodes[i].translation=w.map((v,k)=>v-parent[k]);}
for(const clip of doc.animations)for(const ch of clip.channels)if(ch.target.path==='translation'){
 const s=clip.samplers[ch.sampler],values=Array.from(read(s.output)),i=ch.target.node,parent=parents.has(i)?oldWorld.get(parents.get(i)):[0,0,0],newParent=form(parent);
 for(let j=0;j<values.length;j+=3){const w=form(values.slice(j,j+3).map((v,k)=>v+parent[k]));for(let k=0;k<3;k++)values[j+k]=w[k]-newParent[k];}s.output=append(values,'VEC3');
}
const ibm=Array.from(read(doc.skins[0].inverseBindMatrices));doc.skins[0].joints.forEach((j,i)=>{const p=form(oldWorld.get(j));for(let k=0;k<3;k++)ibm[i*16+12+k]=-p[k];});doc.skins[0].inverseBindMatrices=append(ibm,'MAT4');
// Dead grey-green skin and dark oxidised fabric; keep the original texture detail.
doc.materials[0].pbrMetallicRoughness.baseColorFactor=[.72,.78,.70,1];
doc.materials[1].pbrMetallicRoughness.baseColorFactor=[.70,.82,.74,1];
doc.materials[2].pbrMetallicRoughness.baseColorFactor=[.22,.24,.24,1];
doc.materials[4].emissiveFactor=[.48,.19,.012];
doc.nodes[0].extras={...doc.nodes[0].extras,revision:'Hunched asymmetric posture, shared idle stance, counter-swing arms, subdued station palette'};
doc.buffers[0].byteLength=blob.length;let json=Buffer.from(JSON.stringify(doc));json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);blob=Buffer.concat([blob,Buffer.alloc((4-blob.length%4)%4)]);
const header=Buffer.alloc(20);header.writeUInt32LE(0x46546c67);header.writeUInt32LE(2,4);header.writeUInt32LE(28+json.length+blob.length,8);header.writeUInt32LE(json.length,12);header.writeUInt32LE(0x4e4f534a,16);const binary=Buffer.alloc(8);binary.writeUInt32LE(blob.length);binary.writeUInt32LE(0x004e4942,4);
writeFileSync('assets/creature/lrt-game-creature.glb',Buffer.concat([header,json,binary,blob]));
console.log('Re-authored creature posture and materials. Original preserved in artifacts/creature.');
