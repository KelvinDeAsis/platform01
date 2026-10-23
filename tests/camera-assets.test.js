import test from 'node:test';
import assert from 'node:assert/strict';
import {applyLook,PITCH_LIMIT,cameraBasis,projectPoint} from '../camera.js';
import {WORLD,canOccupy,findPath,bodyClearPath} from '../world.js';
import {createGame,getTarget,interact,updateGame} from '../simulation.js';
import {StationRenderer} from '../renderer.js';

function mockCanvas(){
 const c={clientWidth:320,clientHeight:200},gradient=()=>({addColorStop(){}});
 const ctx={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),
  getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),createLinearGradient:gradient,createRadialGradient:gradient};
 for(const n of ['putImageData','fillRect','strokeRect','beginPath','moveTo','lineTo','bezierCurveTo','quadraticCurveTo','stroke','fill','closePath','ellipse','arc','save','restore','translate','rotate','scale','fillText','drawImage'])ctx[n]=()=>{};
 c.getContext=()=>ctx;return c;
}

test('tall phone rendering keeps the viewport aspect ratio within its pixel budget',()=>{
 const prior=globalThis.document;globalThis.document={createElement:()=>mockCanvas()};
 try{
  const canvas=mockCanvas(),r=new StationRenderer(canvas);
  for(const [width,height] of [[360,800],[320,900],[390,844],[1920,1080]])for(const mode of ['auto','low']){
   canvas.clientWidth=width;canvas.clientHeight=height;r.setGraphics(mode);r.resize();
   assert.ok(Math.abs(r.width/r.height-width/height)<.003,`${width}x${height} ${mode}: undistorted projection`);
   assert.ok(r.width<=800&&r.height<=641,'portrait must not exceed the existing full-resolution budget');
   assert.ok(r.width>0&&r.height>0);
  }
 }finally{if(prior===undefined)delete globalThis.document;else globalThis.document=prior;}
});
test('mouse pitch reaches both 80-degree limits and repeated full turns keep orientation',()=>{
 const p={yaw:.2,pitch:0};applyLook(p,0,10000);assert.equal(p.pitch,-PITCH_LIMIT);
 applyLook(p,0,-10000);assert.equal(p.pitch,PITCH_LIMIT);
 for(const sign of [-1,1]){
  const before=p.yaw;for(let n=0;n<72;n++)applyLook(p,sign*Math.PI/(18*.0026),0);
  assert.ok(Math.abs(Math.sin(p.yaw-before))<1e-10);
 }
 const before={...p};applyLook(p,NaN,1);assert.deepEqual(p,before);
 const game=createGame();game.player.yaw=Math.PI-.01;updateGame(game,.2,{turn:1});
 assert.ok(Math.abs(Math.atan2(Math.sin(game.player.yaw-(Math.PI-.01+.37)),Math.cos(game.player.yaw-(Math.PI-.01+.37))))<1e-9);
});
test('the same pitched basis projects a ground target onto the optical axis',()=>{
 const p={x:3.5,y:3,yaw:-Math.PI/2,pitch:Math.atan2(.06-WORLD.eyeHeight,.5)};
 const point=projectPoint({x:3.5,y:2.5,z:.06},p,WORLD.eyeHeight,cameraBasis(p.yaw,p.pitch));
 assert.ok(Math.abs(point.x)<1e-9&&Math.abs(point.y)<1e-9&&point.z>0);
 const game=createGame();Object.assign(game.objects.find(o=>o.id==='fuse-staff'),{x:3.5,y:2.5,candidateIndex:0});Object.assign(game.player,p);assert.equal(getTarget(game)?.id,'fuse-staff');
 game.player.pitch=PITCH_LIMIT;assert.equal(getTarget(game),null);
 Object.assign(game.player,p);
 const wall={id:'interaction-wall-test',type:'crate',solid:true,x1:3.3,x2:3.7,y1:2.7,y2:2.8,base:0,height:2.5};
 WORLD.geometry.push(wall);
 try{assert.equal(getTarget(game),null,'a close fuse cannot be picked through an intervening wall');}
 finally{WORLD.geometry.splice(WORLD.geometry.indexOf(wall),1);}
 Object.assign(game.player,{x:26.6,y:2.5,yaw:0,pitch:PITCH_LIMIT});
 assert.equal(getTarget(game),null,'looking at the ceiling cannot target the power panel');
 game.player.pitch=Math.atan2(.95-WORLD.eyeHeight,.65);assert.equal(getTarget(game)?.id,'generator');
});
test('notes and their indicators disappear together and reading is one-time',()=>{
 const game=createGame(),note=WORLD.objects.find(o=>o.id==='note-maintenance');
 Object.assign(game.player,{x:note.x,y:note.y+.7,yaw:-Math.PI/2,pitch:-1.1});
 const parts=WORLD.geometry.filter(b=>b.pickupId===note.id);
 assert.ok(parts.some(b=>b.type==='note-paper'&&b.height<.01));
 assert.ok(parts.some(b=>b.glowFor===note.id));
 assert.ok(parts.every(b=>StationRenderer.prototype.boxVisible(b,game)));
 game.player.y=note.y+3;
 assert.ok(parts.filter(b=>b.glowFor).every(b=>!StationRenderer.prototype.boxVisible(b,game)));
 assert.ok(parts.filter(b=>!b.glowFor).every(b=>StationRenderer.prototype.boxVisible(b,game)));
 game.player.y=note.y+.7;
 assert.equal(interact(game)?.type,'note');assert.equal(interact(game),null);
 assert.ok(parts.every(b=>!StationRenderer.prototype.boxVisible(b,game)));
 assert.equal(WORLD.geometry.some(b=>['wall-notice','wall-warning','wall-circuit'].includes(b.id)),false);
});
test('physical fuses retain top, caps and contact shadow and vanish after pickup',()=>{
 const game=createGame();
 for(const fuse of game.objects.filter(o=>o.type==='fuse')){
  const parts=WORLD.geometry.filter(b=>b.pickupId===fuse.id&&b.candidateIndex===fuse.candidateIndex);
  assert.equal(parts.filter(b=>b.type==='fuse-metal').length,2);
  assert.ok(parts.some(b=>b.type==='pickup-shadow'));
  assert.ok(parts.some(b=>b.type==='fuse-body'&&b.height>.05));
  Object.assign(game.player,{x:fuse.x,y:fuse.y+.2,yaw:-Math.PI/2,pitch:-PITCH_LIMIT});
  assert.equal(interact(game)?.type,'pickup');assert.ok(parts.every(b=>!StationRenderer.prototype.boxVisible(b,game)));
 }
});
test('benches face across a clear aisle; doors and booth have physical boundaries',()=>{
 const north=WORLD.geometry.find(b=>b.id==='waiting-bench-north-upper-slat');
 const south=WORLD.geometry.find(b=>b.id==='waiting-bench-south-upper-slat');
 const northSeat=WORLD.geometry.find(b=>b.id==='waiting-bench-north-seat');
 const southSeat=WORLD.geometry.find(b=>b.id==='waiting-bench-south-seat');
 assert.equal(north.y1,northSeat.y1);assert.equal(south.y2,southSeat.y2);
 assert.ok(findPath(WORLD.spawn,{x:8.3,y:12.5}).length);
 assert.equal(canOccupy(11.05,15.83),false);
 assert.equal(bodyClearPath({x:11.05,y:15.3},{x:11.05,y:15.99}),false);
 assert.equal(WORLD.geometry.filter(b=>b.id.startsWith('boarded-plank-')).length,3);
 assert.equal(findPath(WORLD.spawn,{x:9.8,y:18.5}).length,0,'the attendant’s service door is sealed');
 assert.equal(canOccupy(9.6,19.4),false);
 assert.ok(WORLD.geometry.some(b=>b.id==='corpse-head'&&b.base<1.6));
});
test('steep views fill every pixel and their central depth hits the correct plane at all FOVs',()=>{
 const prior=globalThis.document;globalThis.document={createElement:()=>mockCanvas()};
 try{
  const renderer=new StationRenderer(mockCanvas()),game=createGame();Object.assign(game.player,{x:14.5,y:20.5,yaw:0});
  for(const fov of [60,85,110])for(const sign of [-1,1]){
   renderer.setFov(fov);game.player.pitch=sign*PITCH_LIMIT;renderer.render(game,0);
   for(let i=3;i<renderer.frame.data.length;i+=4)assert.equal(renderer.frame.data[i],255);
   for(const d of renderer.depth)assert.ok(Number.isFinite(d)&&d>0);
   const d=renderer.depth[Math.floor(renderer.height/2)*renderer.width+Math.floor(renderer.width/2)];
   const expected=(sign<0?WORLD.eyeHeight:WORLD.ceilingHeight-WORLD.eyeHeight)/Math.sin(PITCH_LIMIT);
   assert.ok(Math.abs(d-expected)<.02,`${fov} FOV must hit the correct plane`);
  }
 }finally{if(prior===undefined)delete globalThis.document;else globalThis.document=prior;}
});
test('floor indicators are occluded by an intervening solid in the pitched view',()=>{
 const priorDocument=globalThis.document,priorGeometry=WORLD.geometry;
 const indicator={id:'occlusion-indicator',type:'pickup-indicator',x1:14.25,x2:14.75,y1:19.25,y2:19.75,base:.008,height:.008,emissive:true};
 const wall={id:'occlusion-wall',type:'crate',x1:14,x2:15,y1:19.9,y2:20,base:0,height:1.8,render:false};
 WORLD.geometry=[indicator,wall];globalThis.document={createElement:()=>mockCanvas()};
 try{
  const renderer=new StationRenderer(mockCanvas()),game=createGame();
  Object.assign(game.player,{x:14.5,y:20.5,yaw:-Math.PI/2,pitch:Math.atan2(.016-WORLD.eyeHeight,1)});
  for(const face of ['front','side','top','bottom'])for(const [type,channel] of [['pickup-indicator',1],['crate',0]]){
   const surface=renderer.surfaces.get(`${type}-${face}`);for(let i=0;i<surface.data.length;i+=4){surface.data[i+channel]=255;surface.data[i+3]=255;}
  }
  const i=(Math.floor(renderer.height/2)*renderer.width+Math.floor(renderer.width/2))*4;
  renderer.render(game,0);assert.ok(renderer.frame.data[i+1]>150);
  wall.render=true;renderer.render(game,0);assert.ok(renderer.frame.data[i+1]<10&&renderer.frame.data[i]>10,'the wall must hide the indicator');
 }finally{WORLD.geometry=priorGeometry;if(priorDocument===undefined)delete globalThis.document;else globalThis.document=priorDocument;}
});

test('nearby unread note markers respect distance, facing, depth and reading',()=>{
 const prior=globalThis.document;globalThis.document={createElement:()=>mockCanvas()};
 try{
  const r=new StationRenderer(mockCanvas()),g=createGame(),note=WORLD.objects.find(n=>n.id==='note-maintenance');
  Object.assign(g.player,{x:note.x,y:note.y+.8,yaw:-Math.PI/2,pitch:Math.atan2(.022-WORLD.eyeHeight,.8)});
  const markers=()=>r.noteHighlights(g,{yaw:g.player.yaw,eye:WORLD.eyeHeight});
  r.depth.fill(Infinity);assert.ok(markers().some(m=>m.id===note.id));
  r.depth.fill(.01);assert.ok(!markers().some(m=>m.id===note.id),'an intervening rendered surface hides the marker');
  r.depth.fill(Infinity);g.readNotes.add(note.id);assert.ok(!markers().some(m=>m.id===note.id));
  g.readNotes.clear();g.player.y=note.y+2.2;assert.ok(!markers().some(m=>m.id===note.id));
  g.player.y=note.y+.8;g.player.pitch=0;assert.ok(markers().some(m=>m.id===note.id&&m.label==='NOTE BELOW'));
  g.player.yaw=Math.PI/2;assert.ok(!markers().some(m=>m.id===note.id));
 }finally{if(prior===undefined)delete globalThis.document;else globalThis.document=prior;}
});

test('low graphics preserves FOV, bounds resolution and responds to sustained load',()=>{
 const prior=globalThis.document;globalThis.document={createElement:()=>mockCanvas()};
 try{
  const r=new StationRenderer(mockCanvas());r.setFov(110);const width=r.width;
  r.setGraphics('low');assert.equal(r.width,width,'setting changes must not clear the presented frame');
  r.render(createGame(),0);assert.ok(r.width<width);assert.equal(r.fov,110);assert.equal(r.targetFPS,30);
  for(let i=0;i<500;i++)r.trackFrameTime(100,2000+i*100);
  assert.ok(r.renderScale>=.4&&r.renderScale<=.6);r.render(createGame(),0);assert.ok(r.width>=160);
  assert.ok(r.frame.data.every((v,i)=>i%4!==3||v===255));
  for(let i=0;i<500;i++)r.trackFrameTime(2,60000+i*100);
  assert.ok(r.renderScale<=.6,'Low mode cannot recover above its pixel budget');assert.equal(r.targetFPS,30);
  r.setGraphics('auto');r.renderScale=1;r.costSamples=0;r.frameCost=0;
  for(let i=0;i<30;i++)r.trackFrameTime(4,200000+i*50,50);
  assert.ok(r.renderScale<1,'slow browser cadence must also lower the automatic render budget');
 }finally{if(prior===undefined)delete globalThis.document;else globalThis.document=prior;}
});
