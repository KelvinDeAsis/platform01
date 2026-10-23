import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD, isWall, isSolid, canOccupy, bodyClearPath, raycastGeometry, clearSight, findPath } from '../world.js';
import { createGame, updateGame, interact, getTarget, drainEvents } from '../simulation.js';
import { getEnemyFrame, getEnemyView, traceGeometryRay, projectGeometrySpan, geometryMaterialFace, orientTextureU } from '../renderer.js';

function faceObject(game, id) {
  const object = game.objects.find(item => item.id === id);
  // The same cell is valid for interaction and is reached by navigation tests.
  game.player.x = object.x;
  game.player.y = object.y;
  game.player.yaw = 0;
  return object;
}

test('every objective and note has a connected route from the spawn', () => {
  assert.equal(WORLD.map.length, 48);
  assert.ok(WORLD.map.every(row => row.length === 29));
  for (const object of WORLD.objects.filter(item => ['fuse', 'generator', 'exit', 'note'].includes(item.type))) {
    assert.equal(isWall(object.x, object.y), false, object.id);
    const path = findPath(WORLD.spawn, object);
    assert.ok(path.length > 0, `${object.id} must be reachable`);
    for (let index = 1; index < path.length; index++) {
      assert.equal(Math.abs(path[index].x - path[index - 1].x) + Math.abs(path[index].y - path[index - 1].y), 1);
      assert.equal(clearSight(path[index - 1].x, path[index - 1].y, path[index].x, path[index].y), true);
    }
  }
});

test('walls stop movement including large frames and retain a collision margin', () => {
  const game = createGame();
  game.player.x = 13.5;
  game.player.y = 16.5;
  game.player.yaw = Math.PI;
  updateGame(game, 2, { forward: 1, sprint: true });
  assert.ok(game.player.x >= 13.18 && game.player.x < 13.25);
  assert.equal(isWall(game.player.x, game.player.y), false);
  assert.equal(clearSight(13.5, 16.5, 11.5, 16.5), false);
  assert.deepEqual(findPath({ x: -1, y: 0 }, WORLD.spawn), []);
});

test('walking diagonally has the same total speed as walking forward', () => {
  const straight = createGame();
  const diagonal = createGame();
  for (const game of [straight, diagonal]) Object.assign(game.player, { x: 8.5, y: 21.5, yaw: 0 });
  updateGame(straight, 0.5, { forward: 1 });
  updateGame(diagonal, 0.5, { forward: 1, strafe: 1 });
  const travelled = game => Math.hypot(game.player.x - 8.5, game.player.y - 21.5);
  assert.ok(Math.abs(travelled(straight) - travelled(diagonal)) < 1e-8);
});

test('generator, fuse collection, and exit enforce the complete objective sequence', () => {
  const game = createGame();
  faceObject(game, 'exit');
  assert.equal(interact(game).type, 'locked');
  assert.equal(game.phase, 'playing');
  faceObject(game, 'generator');
  assert.equal(interact(game).type, 'locked');
  assert.equal(game.power, false);
  for (const fuse of game.objects.filter(item => item.type === 'fuse')) {
    faceObject(game, fuse.id);
    assert.equal(interact(game).type, 'pickup');
    assert.notEqual(getTarget(game)?.id,fuse.id);
    assert.notEqual(interact(game)?.type,'pickup');
  }
  assert.equal(game.fuses, 3);
  assert.equal(game.collected.size, 3);
  faceObject(game, 'generator');
  assert.equal(interact(game).type, 'install');
  assert.equal(game.power,false);faceObject(game,'generator-lever');
  assert.equal(interact(game).type, 'power');
  assert.equal(game.power, true);
  faceObject(game, 'exit');assert.equal(interact(game).type,'locked');
  game.elapsed+=4;faceObject(game,'evidence-tape');assert.equal(interact(game).type,'hunt');
  faceObject(game,'exit');
  assert.equal(interact(game).type, 'won');
  assert.equal(game.phase, 'won');
  const elapsed = game.elapsed;
  updateGame(game, 1, { forward: 1 });
  assert.equal(game.elapsed, elapsed);
});

test('notes, front cone, and event draining work without consuming objectives', () => {
  const game = createGame();
  const note = faceObject(game, 'note-reception');
  game.player.x -= 1;
  game.player.yaw = Math.PI;
  assert.equal(getTarget(game), null);
  game.player.yaw = 0;
  assert.equal(getTarget(game).id, note.id);
  assert.equal(interact(game).type, 'note');
  assert.equal(game.fuses, 0);
  assert.equal(drainEvents(game).length, 1);
  assert.deepEqual(drainEvents(game), []);
});

test('invalid times are ignored and substeps preserve motion during slow frames', () => {
  const game = createGame();
  for (const dt of [NaN, Infinity, -5, 0]) updateGame(game, dt, { forward: 1 });
  assert.equal(game.elapsed, 0);
  const split = createGame();
  updateGame(game, 0.4, { forward: 1 });
  for (let index = 0; index < 24; index++) updateGame(split, 1 / 60, { forward: 1 });
  assert.ok(Math.abs(game.player.y - split.player.y) < 1e-8);
  assert.ok(Math.abs(game.battery - split.battery) < 1e-8);
});

test('sprint lasts eight seconds, recovers only outside sprinting, and requires a fresh activation after exhaustion', () => {
  const game = createGame();
  Object.assign(game.player, {x:14.5,y:24.5,yaw:-Math.PI/2});
  const run=(seconds,sprint)=>{
    for(let frame=0;frame<Math.round(seconds*60);frame++){
      if(game.player.y<7)game.player.yaw=Math.PI/2;
      if(game.player.y>24)game.player.yaw=-Math.PI/2;
      updateGame(game,1/60,{forward:1,sprint});
    }
  };
  run(4,true);assert.ok(Math.abs(game.stamina-50)<1e-7);assert.equal(game.sprinting,true);
  run(4,true);assert.equal(game.stamina,0);assert.equal(game.sprintExhausted,true);assert.equal(game.sprinting,false);
  assert.equal(drainEvents(game).filter(e=>e.type==='exhausted').length,1);
  run(3,true);assert.ok(Math.abs(game.stamina-30)<1e-7);assert.equal(game.sprinting,false,'holding sprint cannot restart it');
  run(.1,false);run(.1,true);assert.equal(game.sprinting,true);assert.equal(game.sprintExhausted,false);
  const before=game.stamina;
  run(1,false);assert.ok(Math.abs(game.stamina-(before+10))<1e-7);
  run(7,false);assert.equal(game.stamina,100);
});

test('standing and crouching refill a depleted bar in ten seconds without consuming torch recovery',()=>{
  for(const input of [{},{crouch:true}]){
    const game=createGame();game.stamina=0;game.sprintExhausted=true;game.battery=50;game.flashlight=false;
    for(let i=0;i<5;i++)updateGame(game,2,input);
    assert.ok(Math.abs(game.stamina-100)<1e-7);assert.ok(game.battery>50);
    updateGame(game,2,input);assert.equal(game.stamina,100);
  }
});

test('exhaustion cannot be bypassed by an early sprint press held through the recovery threshold',()=>{
  const game=createGame();game.stamina=0;game.sprintExhausted=true;
  updateGame(game,2,{});assert.ok(Math.abs(game.stamina-20)<1e-8);
  updateGame(game,1,{forward:1,sprint:true});assert.equal(game.sprinting,false);
  assert.ok(game.stamina>=25);assert.equal(game.sprintExhausted,true);
  updateGame(game,1/60,{forward:1});updateGame(game,1/60,{forward:1,sprint:true});
  assert.equal(game.sprinting,true);assert.equal(game.sprintExhausted,false);
});

test('blocked sprinting regenerates stamina and zero stamina never grants sprint speed',()=>{
  const game=createGame();Object.assign(game.player,{x:13.18,y:16.5,yaw:Math.PI});game.stamina=40;
  const before={...game.player};updateGame(game,1,{forward:1,sprint:true});
  assert.ok(Math.hypot(game.player.x-before.x,game.player.y-before.y)<1e-8);
  assert.ok(Math.abs(game.stamina-50)<1e-7);assert.equal(game.sprinting,false);
  const empty=createGame();empty.stamina=0;const y=empty.player.y;
  updateGame(empty,1/60,{forward:1,sprint:true});
  assert.ok(Math.hypot(empty.player.x-WORLD.spawn.x,empty.player.y-y)<=1.85/60+1e-8);
});

test('stamina is frozen when simulation is inactive and is consistent across update sizes',()=>{
  for(const phase of ['dead','won']){
    const game=createGame();game.phase=phase;game.stamina=45;updateGame(game,1,{sprint:true,forward:1});assert.equal(game.stamina,45);
  }
  const a=createGame(),b=createGame();updateGame(a,1,{forward:1,sprint:true});
  for(let i=0;i<60;i++)updateGame(b,1/60,{forward:1,sprint:true});
  assert.ok(Math.abs(a.stamina-b.stamina)<1e-8);
});

test('enemy respects the grace period, then navigates corridors without crossing walls', () => {
  const game = createGame();
  const original = { x: game.enemy.x, y: game.enemy.y };
  for (let index = 0; index < 9; index++) updateGame(game, 2, {});
  assert.equal(game.enemy.x, original.x);
  assert.equal(game.enemy.y, original.y);
  assert.equal(game.enemy.state, 'dormant');
  game.flashlight = false;
  for (let index = 0; index < 12; index++) {
    updateGame(game, 1, { crouch: true });
    assert.equal(isWall(game.enemy.x, game.enemy.y), false);
  }
  assert.ok(Math.hypot(game.enemy.x - original.x, game.enemy.y - original.y) > 1);
  assert.equal(game.phase, 'playing');
});

test('a hidden crouching player loses pursuit; close contact ends the game', () => {
  const game = createGame();
  game.elapsed = 30;
  game.flashlight = false;
  Object.assign(game.enemy, { x: 3.5, y: 11.5, state: 'chase', searchTimer: 0 });
  Object.assign(game.player, { x: 8.5, y: 11.5 });
  updateGame(game, 0.1, { crouch: true });
  assert.equal(game.enemy.state, 'patrol');
  Object.assign(game.player, { x: game.enemy.x, y: game.enemy.y });
  updateGame(game, 0.1, {});
  assert.equal(game.phase, 'dead');
  assert.ok(drainEvents(game).some(event => event.type === 'dead'));
  const reset = createGame();
  assert.equal(reset.phase, 'playing');
  assert.equal(reset.fuses, 0);
  assert.equal(reset.enemy.state, 'dormant');
});

test('a complete escape is possible with movement controls and an active enemy', () => {
  const game = createGame();
  game.flashlight = false;
  for(const fuse of game.objects.filter(o=>o.type==='fuse'))Object.assign(fuse,fuse.candidates[0],{candidateIndex:0});
  let recovering=false;
  // This controller follows connected floor cells using the same movement
  // input as the browser. It does not teleport, disable AI, or alter resources.
  for (const id of ['fuse-control', 'fuse-platform', 'fuse-staff', 'generator', 'generator-lever', 'evidence-tape', 'exit']) {
    const object = game.objects.find(item => item.id === id);
    for (const point of findPath(game.player, object)) {
      let frames = 0;
      while (Math.hypot(point.x - game.player.x, point.y - game.player.y) > 0.07) {
        assert.equal(game.phase, 'playing', `must survive on the route to ${id}`);
        assert.ok(frames++ < 2000, 'the controller must not become stuck');
        game.player.yaw = Math.atan2(point.y - game.player.y, point.x - game.player.x);
        if(game.stamina<15||game.sprintExhausted)recovering=true;
        if(game.stamina>=100)recovering=false;
        updateGame(game, 1 / 60, { forward: 1, sprint:game.tape||game.enemy.state==="chase",crouch:!game.tape&&game.enemy.state!=="chase" });
      }
    }
    game.player.yaw = Math.atan2(object.y - game.player.y, object.x - game.player.x);
    assert.ok(interact(game), `must interact with ${id}`);
  }
  assert.equal(game.phase, 'won');
  assert.equal(game.fuses, 3);
  assert.ok(game.elapsed > 20, 'the enemy must have been active during the escape');
});

test('pursuit catches a stationary player away from the centre of the same grid cell', () => {
  const game = createGame();
  game.elapsed = 30;
  Object.assign(game.enemy, { x: 14.5, y: 23.5, state: 'chase' });
  Object.assign(game.player, { x: 14.95, y: 23.95 });
  assert.ok(Math.hypot(game.enemy.x - game.player.x, game.enemy.y - game.player.y) > 0.46);
  updateGame(game, 1, {});
  assert.equal(game.phase, 'dead');
  assert.ok(drainEvents(game).some(event => event.type === 'dead'));
});

test('a visible flashlight attracts the enemy beyond the detection range of a dark crouching player', () => {
  const lit = createGame();
  const dark = createGame();
  for (const game of [lit, dark]) {
    game.elapsed = 30;
    Object.assign(game.enemy, { x: 14.5, y: 9.5, yaw: Math.PI/2, state: 'patrol' });
    Object.assign(game.player, { x: 14.5, y: 17.5, yaw: -Math.PI / 2 });
    assert.equal(clearSight(game.enemy.x, game.enemy.y, game.player.x, game.player.y), true);
    assert.equal(Math.hypot(game.enemy.x - game.player.x, game.enemy.y - game.player.y), 8);
  }
  dark.flashlight = false;
  updateGame(lit, 0.2, { crouch: true });
  updateGame(dark, 0.2, { crouch: true });
  assert.equal(lit.enemy.state, 'stalk');
  assert.ok(lit.enemy.alert > 0.2);
  assert.deepEqual(lit.enemy.lastKnown, { x: lit.player.x, y: lit.player.y });
  assert.equal(dark.enemy.state, 'patrol');
  assert.equal(dark.enemy.alert, 0);
  assert.equal(dark.enemy.lastKnown, null);
});

test('running attracts investigation through a wall while crouching footsteps remain unheard', () => {
  const loud = createGame();
  const quiet = createGame();
  for (const game of [loud, quiet]) {
    game.elapsed = 30;
    game.flashlight = false;
    Object.assign(game.enemy, { x: 10.5, y: 14.5, state: 'patrol' });
    Object.assign(game.player, { x: 14.5, y: 14.5, yaw: -Math.PI / 2 });
    assert.equal(isWall(game.enemy.x, game.enemy.y), false);
    assert.equal(isWall(game.player.x, game.player.y), false);
    assert.equal(clearSight(game.enemy.x, game.enemy.y, game.player.x, game.player.y), false);
  }
  updateGame(loud, 0.1, { forward: 1, sprint: true });
  updateGame(quiet, 0.1, { forward: 1, crouch: true });
  // Movement stays behind the same wall, so investigation can only be caused
  // by sound rather than a brief glimpse around the nearby doorway.
  for (const game of [loud, quiet]) {
    assert.equal(clearSight(game.enemy.x, game.enemy.y, game.player.x, game.player.y), false);
    assert.ok(game.player.y < 14.5);
  }
  assert.equal(loud.enemy.state, 'investigate');
  assert.ok(loud.enemy.alert > 0);
  assert.equal(loud.enemy.lastKnown, null);
  assert.equal(loud.enemy.lastSeen, null);
  assert.ok(loud.enemy.investigateTarget);
  assert.ok(Math.hypot(loud.enemy.investigateTarget.x-loud.player.x,loud.enemy.investigateTarget.y-loud.player.y)>1);
  assert.equal(quiet.enemy.state, 'patrol');
  assert.equal(quiet.enemy.alert, 0);
  assert.equal(quiet.enemy.lastKnown, null);
});

test('the physical train is visible from arrival and both train and booth have reachable viewing positions', () => {
  const spawn=WORLD.spawn;
  const trainHit=raycastGeometry(spawn.x,spawn.y,Math.cos(spawn.yaw),Math.sin(spawn.yaw));
  assert.equal(trainHit?.box.type,'train','the actual arrival view must face the train');
  assert.ok(trainHit.distance<10);
  assert.equal(clearSight(spawn.x,spawn.y,trainHit.x+.12,trainHit.y),true,'no station wall may hide the train side');
  for(const point of [{x:6.5,y:22.5},{x:11.5,y:20.5}]){
    const path=findPath(spawn,point);
    assert.ok(path.length>0);
    for(const node of path){
      for(const dx of [-.18,.18])for(const dy of [-.18,.18])assert.equal(isSolid(node.x+dx,node.y+dy),false,'a viewer must physically fit along the route');
    }
  }
  const boothHit=raycastGeometry(11.5,20.5,-1.9,-1.9);
  assert.equal(boothHit?.box.type,'countertop','the protruding physical counter is the nearest booth part');
  assert.ok(boothHit.box.x2-boothHit.box.x1>2,'the ticket booth must have counter width');
  const boothBody=WORLD.geometry.find(box=>box.id==='ticket-booth');
  assert.ok(boothBody.y2-boothBody.y1>.1,'the ticket counter must have physical depth');
  assert.ok(canOccupy(9.8,18.5),'the booth must have a recessed interior');
  assert.equal(findPath(WORLD.spawn,{x:9.8,y:18.5}).length,0,'the booth service entrance must remain sealed');
});

test('the player collides with the train body and ticket counter instead of walking through either', () => {
  const trainGame=createGame();
  Object.assign(trainGame.player,{x:5.5,y:22.5,yaw:Math.PI});
  updateGame(trainGame,2,{forward:1,sprint:true});
  assert.ok(trainGame.player.x>=4.93&&trainGame.player.x<5.02);
  const boothGame=createGame();
  Object.assign(boothGame.player,{x:9.5,y:21.5,yaw:-Math.PI/2});
  updateGame(boothGame,2,{forward:1,sprint:true});
  assert.ok(boothGame.player.y>=19.83&&boothGame.player.y<19.94);
  for(const game of [trainGame,boothGame])assert.equal(isSolid(game.player.x,game.player.y),false);
});

test('enemy gait frames follow actual movement and freeze when simulation stops', () => {
  const game=createGame();
  updateGame(game,.5,{});
  assert.equal(game.enemy.moving,false);
  assert.equal(game.enemy.walkCycle,0);
  assert.equal(getEnemyFrame(game.enemy),0);
  game.elapsed=30;
  game.flashlight=false;
  const frames=new Set();
  for(let sample=0;sample<12;sample++){
    updateGame(game,.15,{});
    assert.equal(game.enemy.moving,true);
    frames.add(getEnemyFrame(game.enemy));
  }
  assert.ok(frames.size>5,'walking must select several distinct articulated poses');
  const cycle=game.enemy.walkCycle,frame=getEnemyFrame(game.enemy);
  // Paused UI does not call updateGame. Repeated render frame selection must
  // therefore stay unchanged even while the browser clock continues.
  for(let sample=0;sample<20;sample++)assert.equal(getEnemyFrame(game.enemy),frame);
  game.phase='dead';
  updateGame(game,2,{});
  assert.equal(game.enemy.walkCycle,cycle);
  assert.equal(getEnemyFrame(game.enemy),frame);
});

test('wall lettering runs left to right from every cardinal approach direction', () => {
  for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){
    const forwardX=Math.cos(yaw),forwardY=Math.sin(yaw);
    const side=Math.abs(forwardY)>.5?1:0;
    const samples=[-.2,.2].map(screenX=>{
      const rayX=forwardX-forwardY*.72*screenX;
      const rayY=forwardY+forwardX*.72*screenX;
      const hit=side?3.5+rayX*2:3.5+rayY*2;
      return orientTextureU(side,rayX,rayY,hit-Math.floor(hit));
    });
    assert.ok(samples[0]<samples[1],`lettering must not mirror when facing yaw ${yaw}`);
  }
});

test('legal positions in partial train and booth cells remain navigable and cannot trap pursuit', () => {
  for(const [target,enemy] of [
    [{x:9.5,y:19.9},{x:9.5,y:21.5}],
    [{x:4.95,y:22.5},{x:6.5,y:22.5}],
  ]){
    assert.equal(isSolid(target.x,target.y),false);
    const path=findPath(WORLD.spawn,target);
    assert.ok(path.length>0,'a legal point beside physical geometry must connect to the station');
    assert.ok(findPath(target,WORLD.spawn).length>0,'the partial cell must also work as a navigation start');
    const game=createGame();game.elapsed=30;
    Object.assign(game.player,target);Object.assign(game.enemy,enemy);
    assert.equal(clearSight(enemy.x,enemy.y,target.x,target.y),true);
    updateGame(game,2,{});
    assert.equal(game.phase,'dead','a visible stationary player beside the counter or train must be caught');
  }
});

test('pursuit forgets the last sighting despite continuous hidden running and reacquires by sight', () => {
  const game=createGame();game.elapsed=30;game.flashlight=false;
  Object.assign(game.player,{x:14.5,y:14.5,yaw:0});
  Object.assign(game.enemy,{x:10.5,y:14.5,yaw:Math.PI,state:'chase',lastSeen:{x:8.5,y:14.5},lastKnown:{x:8.5,y:14.5},searchTimer:2.7,alert:1});
  for(let tick=0;tick<240;tick++){
    updateGame(game,1/60,{strafe:Math.floor(tick/12)%2?1:-1,sprint:true});
    assert.equal(clearSight(game.enemy.x,game.enemy.y,game.player.x,game.player.y),false);
    if(tick<150)assert.deepEqual(game.enemy.lastKnown,{x:8.5,y:14.5},'hidden footsteps cannot refresh a sighting');
  }
  assert.equal(game.enemy.state,'patrol');assert.equal(game.enemy.alert,0);
  assert.equal(game.enemy.lastKnown,null);assert.equal(game.enemy.lastSeen,null);
  assert.equal(game.enemy.searchTimer,0);assert.equal(game.enemy.investigateTarget,null);
  Object.assign(game.enemy,{x:14.5,y:13.5,yaw:Math.PI/2,path:[],pathTimer:0});
  Object.assign(game.player,{x:14.5,y:17.5,yaw:-Math.PI/2});game.flashlight=true;
  updateGame(game,1/60,{});
  assert.equal(game.enemy.state,'chase');assert.deepEqual(game.enemy.lastSeen,{x:14.5,y:17.5});
});

test('sound investigation has a fixed duration and does not continuously track a hidden runner', () => {
  const game=createGame();game.elapsed=30;game.flashlight=false;
  Object.assign(game.player,{x:14.5,y:14.5,yaw:0});Object.assign(game.enemy,{x:10.5,y:14.5});
  updateGame(game,1/60,{strafe:1,sprint:true});
  const target={...game.enemy.investigateTarget};
  for(let tick=0;tick<140;tick++){
    updateGame(game,1/60,{strafe:Math.floor(tick/12)%2?1:-1,sprint:true});
    assert.equal(game.enemy.state,'investigate');assert.deepEqual(game.enemy.investigateTarget,target);
    assert.equal(game.enemy.lastKnown,null);
  }
  updateGame(game,.3,{strafe:1,sprint:true});
  assert.equal(game.enemy.state,'patrol');assert.equal(game.enemy.investigateTarget,null);
});

test('the creature travels in all eight directions and turns gradually toward displacement', () => {
  for(let direction=0;direction<8;direction++){
    const angle=direction*Math.PI/4,game=createGame();game.elapsed=30;game.flashlight=false;
    Object.assign(game.player,{x:3.5,y:2.5});
    const goal={x:14.5+Math.cos(angle),y:20.5+Math.sin(angle)};
    Object.assign(game.enemy,{x:14.5,y:20.5,yaw:0,lastSeen:goal,lastKnown:goal,searchTimer:2.7});
    updateGame(game,.2,{});
    assert.ok(game.enemy.moving);
    const signed=Math.atan2(Math.sin(angle),Math.cos(angle));
    assert.ok(Math.abs(game.enemy.yaw-Math.sign(signed)*Math.min(Math.abs(signed),WORLD.enemyPhysics.turnRate*.2))<1e-8);
    assert.ok(Math.abs(Math.atan2(game.enemy.vy,game.enemy.vx)-angle)<1e-8||Math.abs(Math.atan2(game.enemy.vy,game.enemy.vx)-angle+Math.PI*2)<1e-8);
    assert.ok(canOccupy(game.enemy.x,game.enemy.y,WORLD.enemyPhysics.radius));
    const camera={x:game.enemy.x+2*Math.cos(game.enemy.yaw),y:game.enemy.y+2*Math.sin(game.enemy.yaw)};
    assert.equal(getEnemyView(game.enemy,camera),0,'front follows movement heading');
    camera.x=game.enemy.x-2*Math.cos(game.enemy.yaw);camera.y=game.enemy.y-2*Math.sin(game.enemy.yaw);
    assert.equal(getEnemyView(game.enemy,camera),4,'the observer behind sees its back');
  }
});

test('small blockers stop bodies and swept paths without any coordinate snap', () => {
  const box={id:'thin-regression',type:'crate',x1:18.5,x2:18.55,y1:18.3,y2:18.7,base:0,height:.4,solid:true};
  WORLD.geometry.push(box);
  try{
    assert.equal(canOccupy(18.4,18.5,.18),false);
    assert.equal(bodyClearPath({x:18.2,y:18.5},{x:18.9,y:18.5},.18),false);
    const game=createGame();Object.assign(game.player,{x:18.22,y:18.5,yaw:0});
    for(let tick=0;tick<60;tick++){
      const prior={...game.player};updateGame(game,1/60,{forward:1,sprint:true});
      assert.ok(canOccupy(game.player.x,game.player.y,.18));
      assert.ok(Math.hypot(game.player.x-prior.x,game.player.y-prior.y)<=3.3/60+1e-9);
    }
    assert.ok(game.player.x<=18.32);
  }finally{WORLD.geometry.splice(WORLD.geometry.indexOf(box),1);}
});

test('geometry rays preserve background layers, face orientation, and low-prop spans', () => {
  const boxes=[{id:'low',x1:2,x2:3,y1:-1,y2:1,base:0,height:.4},{id:'far',x1:4,x2:5,y1:-1,y2:1,base:0,height:1}];
  const hits=traceGeometryRay(0,0,1,0,10,boxes);
  assert.deepEqual(hits.map(hit=>hit.box.id),['far','low']);
  assert.equal(hits[1].face,'west');assert.equal(hits[1].exitDistance,3);
  const span=projectGeometrySpan(boxes[0],2,200,.52,400,400);
  assert.equal(span.top,224);assert.equal(span.bottom,304);assert.equal(span.start,224);
  const machine=WORLD.geometry.find(box=>box.id==='ticket-machine');
  assert.equal(geometryMaterialFace(machine,'west'),'front');assert.equal(geometryMaterialFace(machine,'east'),'side');
  const views=new Set();for(let direction=0;direction<8;direction++)views.add(getEnemyView({x:0,y:0,yaw:direction*Math.PI/4},{x:1,y:0}));
  assert.equal(views.size,8);
});

test('waiting benches have open space under the seat and distinct back slats', () => {
  for (const id of ['waiting-bench-north','waiting-bench-south','platform-bench']) {
    const parts = WORLD.geometry.filter(box => box.id.startsWith(`${id}-`));
    const seat = parts.find(box => box.type === 'bench-seat');
    assert.ok(seat, `${id} needs a full physical seat`);
    assert.ok(parts.filter(box => box.type === 'bench-slat').length >= 2);
    assert.ok(parts.filter(box => box.type === 'bench-frame').length >= 4);
    const centerX=(seat.x1+seat.x2)/2,centerY=seat.y2-.20;
    assert.ok(!parts.some(box=>centerX>box.x1&&centerX<box.x2&&centerY>box.y1&&centerY<box.y2&&box.base<.22&&box.base+box.height>.22),
      `${id} must show the station through its underside`);
    assert.equal(canOccupy(centerX,centerY,.18),false,'the seat still blocks walking through the bench');
  }
});

test('platform boards are staggered separate floor planks instead of one wall block', () => {
  const boards=WORLD.geometry.filter(box=>box.id.startsWith('loose-plank-'));
  assert.ok(boards.length>=4);
  assert.ok(new Set(boards.map(box=>box.base)).size>=4);
  assert.ok(new Set(boards.map(box=>box.y1)).size>=3);
  assert.ok(boards.every(box=>box.height<=.05&&box.solid));
  assert.equal(WORLD.geometry.some(box=>box.type==='planks'),false);
  assert.ok(findPath(WORLD.spawn,{x:18.5,y:24.5}).length>0);
});

test('station assets fit a human eye and ceiling without compressed proportions',()=>{
  assert.ok(WORLD.eyeHeight>1.4&&WORLD.eyeHeight<WORLD.ceilingHeight);
  assert.ok(WORLD.crouchEyeHeight<WORLD.eyeHeight);
  assert.ok(WORLD.geometry.find(box=>box.id==='workbench-top').base>.7);
  assert.ok(WORLD.geometry.find(box=>box.id==='staff-lockers').height>1.6);
  assert.ok(WORLD.geometry.find(box=>box.id==='generator').height>1.6);
  for(const box of WORLD.geometry)assert.ok(box.base+box.height<=WORLD.ceilingHeight+.001,`${box.id} must not clip through the ceiling`);
});

test('extended rail line has reachable platform views, solid carriages, and open tunnel depth',()=>{
  const cars=WORLD.geometry.filter(box=>box.type==='train').sort((a,b)=>a.y1-b.y1);
  assert.equal(cars.length,2);
  assert.ok(cars[1].y2-cars[0].y1>21);
  for(const car of cars){
    assert.equal(canOccupy((car.x1+car.x2)/2,(car.y1+car.y2)/2),false);
    assert.ok(car.y2-car.y1>4*(car.x2-car.x1));
  }
  assert.equal(canOccupy(3.45,29.1),false,'the connector cannot be walked through');
  for(const point of [{x:7.8,y:28.95},{x:5.35,y:31},{x:5.35,y:41}]){
    assert.ok(canOccupy(point.x,point.y));
    assert.ok(findPath(WORLD.spawn,point).length,'platform and tunnel aisle remain connected');
  }
  assert.ok(clearSight(5.35,31,5.35,46.5),'the tunnel must have real receding depth beyond its mouth');
  assert.ok(isWall(5.35,47.1),'the tunnel remains bounded');
});

test('assembled booth and maintenance fixtures keep legal interaction positions and routes',()=>{
  const glass=WORLD.geometry.find(box=>box.id==='booth-glass');
  assert.ok(glass.opacity>0&&glass.opacity<1);
  assert.ok(WORLD.geometry.some(box=>box.id==='booth-counter'&&box.solid));
  const game=createGame();faceObject(game,'generator');
  assert.ok(canOccupy(game.player.x,game.player.y,.18));
  assert.equal(getTarget(game)?.id,'generator');
  for(const note of WORLD.objects.filter(object=>object.type==='note'))assert.ok(findPath(WORLD.spawn,note).length);
});
