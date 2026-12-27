import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {WORLD,canOccupy,findPath} from '../world.js';
import {createGame,getTarget} from '../simulation.js';
import {StationRenderer} from '../renderer.js';
import {TORCH_ASSET} from '../torch-asset.js';
function canvas(){
 const c={clientWidth:320,clientHeight:200},gradient=()=>({addColorStop(){}});
 const ctx={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),createLinearGradient:gradient,createRadialGradient:gradient};
 for(const name of ['putImageData','fillRect','strokeRect','beginPath','moveTo','lineTo','bezierCurveTo','quadraticCurveTo','stroke','fill','closePath','ellipse','arc','save','restore','translate','rotate','scale','fillText','drawImage'])ctx[name]=()=>{};
 c.getContext=()=>ctx;return c;
}
test('maintenance storage is solid and reachable without obstructing the workbench or objectives',()=>{
 assert.equal(WORLD.geometry.filter(b=>b.id.startsWith('maintenance-locker-door-')).length,3);
 for(const id of ['table-empty-box','maintenance-empty-box-1','maintenance-empty-box-2']){
  const bottom=WORLD.geometry.find(b=>b.id===id+'-bottom'),parts=WORLD.geometry.filter(b=>b.id.startsWith(id+'-'));
  assert.ok(bottom);assert.ok(parts.length>=5);
  const x=(bottom.x1+bottom.x2)/2,y=(bottom.y1+bottom.y2)/2;
  assert.equal(parts.some(b=>b!==bottom&&x>b.x1&&x<b.x2&&y>b.y1&&y<b.y2),false,'the box must have an open centre above its bottom');
 }
 for(const point of [{x:24.4,y:6.24},{x:21.5,y:6.22}]){assert.ok(canOccupy(point.x,point.y));assert.ok(findPath(WORLD.spawn,point).length);}
 assert.ok(canOccupy(9.8,18.5));assert.equal(findPath(WORLD.spawn,{x:9.8,y:18.5}).length,0,'the attendant’s booth is sealed');
 for(const object of WORLD.objects)assert.ok(findPath(WORLD.spawn,object).length);
 const game=createGame();Object.assign(game.player,{x:14.5,y:1.4,yaw:-Math.PI/2});assert.equal(getTarget(game)?.id,'exit');
 assert.equal(canOccupy(14.5,1.10),false,'the double-door seam must not allow passage');
});
test('the body mesh stays in the booth and glass blends over it while the counter hides its legs',()=>{
 const prior=globalThis.document;globalThis.document={createElement:()=>canvas()};
 try{
  const renderer=new StationRenderer(canvas()),game=createGame();Object.assign(game.player,{x:9.01,y:20.8,yaw:-Math.PI/2,pitch:0});
  assert.ok(renderer.bodyMeshes.length>10);
  for(const mesh of renderer.bodyMeshes.filter(m=>m.type!=='guard-blood'))for(const face of mesh.faces)for(const v of face){assert.ok(v.x>8.20&&v.x<11&&v.y>17.9&&v.y<19.31&&v.z>=0&&v.z<2.16);}
  for(const type of ['corpse-cloth','corpse-skin','corpse-head','corpse-shoe']){
   const s=renderer.surfaces.get(type+'-front');for(let i=0;i<s.data.length;i+=4){s.data[i]=255;s.data[i+3]=255;}
  }
  const glass=WORLD.geometry.find(b=>b.id==='booth-glass'),priorOpacity=glass.opacity;
  const blue=renderer.surfaces.get('glass-front');for(let i=0;i<blue.data.length;i+=4){blue.data[i+2]=255;blue.data[i+3]=255;}
  try{
   const projection=renderer.width/(2*renderer.planeScale),row=Math.round(renderer.height/2+(WORLD.eyeHeight-1.40)*projection/(20.8-18.88)),x=Math.floor(renderer.width/2),i=(row*renderer.width+x)*4;
   glass.opacity=0;renderer.render(game,0);const red=renderer.frame.data[i];assert.ok(red>20,'the head mesh must appear from the concourse');
   glass.opacity=.25;renderer.render(game,0);assert.ok(renderer.frame.data[i+2]>10&&renderer.frame.data[i]<red,'glass must tint the nearer view of the body');
   const legRow=Math.round(renderer.height/2+(WORLD.eyeHeight-.8)*projection/(20.8-18.88)),legX=Math.round(renderer.width/2+(8.77-9.01)*projection/(20.8-18.88));
   assert.ok(renderer.depth[legRow*renderer.width+legX]<1.6,'the closer counter must occlude the seated legs');
  }finally{glass.opacity=priorOpacity;}
 }finally{if(prior===undefined)delete globalThis.document;else globalThis.document=prior;}
});
test('the complete hand and flashlight use one shared transform in every movement mode and viewport',()=>{
 const c=canvas(),ctx=c.getContext('2d'),events=[];
 for(const name of ['save','restore','translate','scale','rotate','drawImage'])ctx[name]=(...args)=>events.push([name,...args]);
 const on={},off={},torchFrames={on,off};
 for(const [width,height] of [[640,400],[320,640],[800,450]])for(const [moving,running,crouch] of [[false,false,false],[true,false,false],[true,true,false],[true,false,true]])for(const lit of [true,false]){
  const renderer=Object.assign(Object.create(StationRenderer.prototype),{ctx,width,height,torchFrames});
  events.length=0;renderer.drawTorch(3,moving,running,lit,crouch);
  if(!lit){assert.equal(events.length,0,'the hand must be hidden immediately when the flashlight is off');continue;}
  assert.deepEqual(events.map(e=>e[0]),['save','translate','scale','rotate','drawImage','restore']);
  assert.equal(events[4][1],on,'the cached overlay is drawn once');
  const [,x,y]=events[1],scale=events[2][1];
  assert.ok(x>width*.9&&x<width&&y>height);
  assert.ok(x-180*scale>width*.5&&y-162.1875*scale>height*.45,'the grip stays in the lower-right view');
 }
});
test('torch motion raises on equip, settles, responds to movement and stays stable across yaw wrap',()=>{
 const r=Object.create(StationRenderer.prototype),p={yaw:Math.PI-.01,pitch:0};
 const first={...r.updateTorchMotion(0,false,false,false,p)};
 let idle;for(let i=1;i<=60;i++)idle={...r.updateTorchMotion(i/60,false,false,false,p)};
 assert.ok(first.y-idle.y>30,'equipping must raise the hand into view');
 const poses=[];for(let i=61;i<=120;i++)poses.push({...r.updateTorchMotion(i/60,true,true,false,p)});
 assert.ok(Math.max(...poses.map(m=>m.x))-Math.min(...poses.map(m=>m.x))>4,'running must visibly sway');
 assert.ok(poses.at(-1).y>idle.y+2,'running lowers the grip');
 const before={...r.updateTorchMotion(2.1,false,false,false,p)};p.yaw=-Math.PI+.01;
 const after={...r.updateTorchMotion(2.12,false,false,false,p)};assert.ok(Math.abs(after.lookX-before.lookX)<1,'yaw wrap must not kick the hand');
 const frozen={...r.updateTorchMotion(2.12,false,false,false,p)};assert.deepEqual(frozen,after,'a frozen clock must freeze animation');
});
test('the grip and station art each decode once, and the art appears in one redraw',async()=>{
 const priorDocument=globalThis.document,priorImage=globalThis.Image;const sources=[];let redraws=0;
 globalThis.document={createElement:()=>canvas()};
 globalThis.Image=class {set src(value){sources.push(value);queueMicrotask(()=>this.onload());}};
 try{
  const r=new StationRenderer(canvas());r.onAssetReady=()=>redraws++;
  assert.equal(await r.torchReady,true);assert.equal(await r.artReady,true);assert.equal(redraws,2);
  const decoded=[...sources];assert.equal(new Set(decoded).size,decoded.length);assert.ok(decoded.includes(TORCH_ASSET));
  const files=decoded.filter(source=>source!==TORCH_ASSET);assert.ok(files.length>=10);
  for(const file of files)assert.ok(existsSync(new URL('../'+file,import.meta.url)),`${file} must exist`);
  const frames=r.torchFrames;assert.notEqual(frames.on,frames.off);assert.equal(frames.on.width,192);assert.equal(frames.on.height,173);
  assert.equal(r.torchLightFrames.length,16);
  for(let i=0;i<60;i++)r.drawTorch(i/60,true,i%2===0,i%3===0,i%4===0);
  assert.equal(r.torchFrames,frames);assert.deepEqual(sources,decoded);assert.equal(redraws,2);
 }finally{
  if(priorDocument===undefined)delete globalThis.document;else globalThis.document=priorDocument;
  if(priorImage===undefined)delete globalThis.Image;else globalThis.Image=priorImage;
 }
});

test('the single-file build carries all of its art, sound and fonts inside it',()=>{
 for(const file of ['Platform01.html','github-public/index.html']){
  const html=readFileSync(new URL('../'+file,import.meta.url),'utf8');
  assert.doesNotMatch(html,/["'`(]\.\/assets\//,`${file} must not request an asset`);
 }
});
