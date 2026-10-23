import test from 'node:test';
import assert from 'node:assert/strict';
import {WORLD,findPath,canOccupy,bodyClearPath} from '../world.js';
import {readFileSync} from 'node:fs';
import {StationRenderer} from '../renderer.js';
import {cameraBasis,projectPoint} from '../camera.js';
const before=JSON.parse(readFileSync(new URL('./fixtures/interiors-invariants.json',import.meta.url)));

test('interior furnishing groups have one collision envelope and physical visible parts',()=>{
 assert.equal(WORLD.interiorGroups.length,30);
 const ids=new Set();for(const group of WORLD.interiorGroups){
  assert.ok(!ids.has(group.id));ids.add(group.id);
  const parts=WORLD.geometry.filter(p=>p.assembly===group.id),proxy=parts.filter(p=>p.solid);
  assert.equal(proxy.length,1);assert.equal(proxy[0].render,false);
  assert.ok(parts.some(p=>p.render!==false)||WORLD.meshes.some(m=>group.id==='C2'&&m.id.includes('reel')));
  for(const radius of [.18,.4]){
   const x=(group.x1+group.x2)/2,y=(group.y1+group.y2)/2;
   assert.equal(canOccupy(x,y,radius),false,group.id);
   assert.equal(bodyClearPath({x:group.x1-.5,y},{x:group.x2+.5,y},radius),false,group.id);
  }
  for(const part of parts.filter(p=>p.render!==false)){
   assert.ok(part.x1>=group.x1-.08&&part.x2<=group.x2+.08&&part.y1>=group.y1-.08&&part.y2<=group.y2+.08,`${part.id} must agree with its collision envelope`);
  }
 }
});

test('screenshot wall pipes, cable tray and obsolete label are removed',()=>{
 for(const name of ['interior-service-pipe-0','interior-service-pipe-1','interior-service-tray','interior-service-label'])assert.ok(!WORLD.geometry.some(b=>b.id===name));
});

test('furniture openings face usable room space and every cabinet has a reachable front',()=>{
 const required={A1:'east',A2:'north',A5:'south',B2:'north',B3:'east',C1:'south',C3:'west',C4:'south',D2:'east',D3:'north',D4:'north',E1:'south',E2:'north',E4:'east',F1:'south',F2:'north',F3:'west',H1:'north',I2:'west',I3:'north',J1:'east'};
 for(const [id,face]of Object.entries(required))assert.equal(WORLD.interiorGroups.find(g=>g.id===id)?.front,face,id);
 for(const id of ['A1','A2','A5','B3','C1','C3','C4','D2','D3','E1','E2','E4','F3','H1','I2','I3','J1']){
  const g=WORLD.interiorGroups.find(g=>g.id===id),p={x:(g.x1+g.x2)/2,y:(g.y1+g.y2)/2};
  if(g.front==='east')p.x=g.x2+.6;if(g.front==='west')p.x=g.x1-.6;if(g.front==='south')p.y=g.y2+.6;if(g.front==='north')p.y=g.y1-.6;
  for(const radius of [.18,.4]){assert.ok(canOccupy(p.x,p.y,radius),`${id} front must not face a wall or another furnishing`);assert.ok(findPath(radius===.18?WORLD.spawn:WORLD.enemySpawn,p,radius).length,`${id} front must be reachable`);}
 }
 for(const id of ['B2','D4','F2']){
  const g=WORLD.interiorGroups.find(g=>g.id===id),back=WORLD.geometry.find(b=>b.id===`interior-${id}-back`);
  assert.ok(back.y1>g.y1+(g.y2-g.y1)*.6,`${id} backrest must be south of the seat, facing its northern desk`);
 }
 const shelf=WORLD.geometry.find(b=>b.id==='interior-D3-back'),g=WORLD.interiorGroups.find(g=>g.id==='D3');assert.ok(shelf.y1>g.y2-.06,'ticket shelves must have their closed back against the southern wall');
});

test('actual furnishings retain every objective route and creature patrol connection',()=>{
 for(const object of WORLD.objects)assert.ok(findPath(WORLD.spawn,object,.18).length,object.id);
 for(const [x,y]of [[3.5,2.5],[26.5,10.5],[25.5,24.5],[26.5,2.5],[14.5,2.5],[6.5,5.5],[21.5,5.5],[25.5,12.5],[22.5,22.5],[7.5,29.5],[8.5,12.5],[14.5,5.5],[19.5,10.5],[14.5,19.5],[9.5,22.5],[14.5,12.5]]){
  const path=findPath(WORLD.enemySpawn,{x,y},WORLD.enemyPhysics.radius);assert.ok(path.length,`${x},${y}`);
  for(let i=1;i<path.length;i++)assert.ok(bodyClearPath(path[i-1],path[i],.4));
 }
 assert.ok(canOccupy(WORLD.enemySpawn.x,WORLD.enemySpawn.y,.4));
 assert.ok(canOccupy(9.5,20.8,.4),'queue rail must retain direct booth approach');
});

test('core objective identities, map and character mechanics remain intact',()=>{
 assert.deepEqual(WORLD.map,before.map);
 const physicalObjectives=items=>items.filter(o=>['fuse','generator','exit'].includes(o.type)).map(({id,type,x,y})=>({id,type,x,y}));
 assert.deepEqual(physicalObjectives(WORLD.objects),physicalObjectives(before.objects));
 assert.deepEqual(WORLD.spawn,before.spawn);assert.deepEqual(WORLD.enemySpawn,before.enemySpawn);assert.deepEqual(WORLD.enemyPhysics,before.enemyPhysics);
 assert.equal(WORLD.eyeHeight,before.eyeHeight);assert.equal(WORLD.crouchEyeHeight,before.crouchEyeHeight);
});

test('decorative services and overhead signs do not narrow corridors or train-side routes',()=>{
 for(const b of WORLD.geometry.filter(b=>b.interior)){
  assert.ok(b.base>=0&&b.height>0&&b.base+b.height<=WORLD.ceilingHeight+.001,b.id);
  if(b.type==='overhead-sign'){assert.ok(b.base>=2.38);assert.equal(b.solid,false);}
  if(b.id.includes('tunnel-')||b.id.includes('service-pipe'))assert.equal(b.solid,false);
 }
 for(const [x,y]of [[14.5,8.5],[14.5,16.5],[14.5,21.5],[1.65,43.5],[5.35,43.5]])assert.ok(canOccupy(x,y,.4),`${x},${y}`);
});

test('tables retain open undersides and sinks have a real recessed floor',()=>{
 const parts=id=>WORLD.geometry.filter(p=>p.assembly===id&&p.render!==false);
 for(const id of ['A3','B1','D1']){
  const group=WORLD.interiorGroups.find(g=>g.id===id),x=(group.x1+group.x2)/2,y=(group.y1+group.y2)/2;
  assert.ok(!parts(id).some(p=>x>p.x1&&x<p.x2&&y>p.y1&&y<p.y2&&p.base<.6),'table gap');
  assert.equal(parts(id).filter(p=>p.id.includes('leg-')).length,4);
 }
 const sink=WORLD.geometry.find(p=>p.id==='interior-I3-bowl');assert.ok(sink.base+sink.height<.85);
 assert.ok(!parts('I3').some(p=>(p.base+p.height)>.84&&23.7>p.x1&&23.7<p.x2&&25.45>p.y1&&25.45<p.y2),'no painted slab across sink opening');
 const panel=WORLD.meshes.find(m=>m.id==='interior-console-slope');assert.ok(panel&&panel.faces[0].some(v=>v.z===1.1)&&panel.faces[0].some(v=>v.z===.77));
});

test('pitched frustum culling retains every projected fixture corner across all FOV limits',()=>{
 const player={x:14.5,y:20.5},eye=1.5;
 for(const fov of [60,85,110])for(const pitch of [-80,-20,0,20,80])for(const yaw of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
  const basis=cameraBasis(yaw,pitch*Math.PI/180),renderer={planeScale:Math.tan(fov*Math.PI/360),width:640,height:400};
  for(const box of WORLD.geometry.filter(b=>b.render!==false)){
   const x=(box.x1+box.x2)/2,y=(box.y1+box.y2)/2,z=(box.base||0)+box.height/2,r=Math.hypot(box.x2-box.x1,box.y2-box.y1,box.height)/2;
   const visible=StationRenderer.prototype.sphereInView.call(renderer,x,y,z,r,player,eye,basis);
   for(const vx of [box.x1,box.x2])for(const vy of [box.y1,box.y2])for(const vz of [box.base||0,(box.base||0)+box.height]){
    const p=projectPoint({x:vx,y:vy,z:vz},player,eye,basis);
    if(p.z>.04&&p.z<37&&Math.abs(p.x/p.z)<renderer.planeScale&&Math.abs(p.y/p.z)<renderer.planeScale*400/640)assert.ok(visible,`${box.id} at FOV ${fov}, pitch ${pitch}`);
   }
  }
 }
});
