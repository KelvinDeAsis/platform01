import test from 'node:test';
import assert from 'node:assert/strict';
import {WORLD,canOccupy,clearSight,findPath,bodyClearPath} from '../world.js';
import {createGame,updateGame,interact,getTarget,drainEvents} from '../simulation.js';
import {HorrorAudio} from '../audio.js';

const lockers=WORLD.fixtures.filter(o=>o.type==='locker'),lures=WORLD.fixtures.filter(o=>o.type==='lure');
const run=(game,seconds,input={})=>{for(let i=0;i<Math.round(seconds*60);i++)updateGame(game,1/60,input);};
// Stand at an object's approach point, facing it, as a player would.
function approach(game,object){
  Object.assign(game.player,{x:object.stand.x,y:object.stand.y,pitch:0,yaw:Math.atan2(object.y-object.stand.y,object.x-object.stand.x)});
}
function hiddenGame(id='locker-signal-east'){
  const game=createGame();game.elapsed=30;const locker=game.objects.find(o=>o.id===id);approach(game,locker);
  Object.assign(game.enemy,{x:3.5,y:11.5});assert.equal(interact(game)?.type,'hide');drainEvents(game);return {game,locker};
}
const nearCreature=(game,x,y,yaw=0)=>Object.assign(game.enemy,{x,y,yaw,path:[],pathTimer:0,vx:0,vy:0});

test('every wing has an enterable locker with legal, reachable ground in front of it',()=>{
  const wings={'north-west':o=>o.x<12&&o.y<8,'north-east':o=>o.x>17&&o.y<8,west:o=>o.x<12&&o.y>9&&o.y<16,east:o=>o.x>17&&o.y>9&&o.y<16,south:o=>o.x<16&&o.y>17,'south-east':o=>o.x>17&&o.y>17};
  for(const [name,inside] of Object.entries(wings))assert.ok(lockers.some(inside),`${name} wing needs a hiding place`);
  assert.equal(new Set(lockers.map(o=>o.id)).size,lockers.length);
  for(const locker of lockers){
    assert.ok(canOccupy(locker.stand.x,locker.stand.y,.18),`${locker.id} exit must be free floor`);
    assert.ok(findPath(WORLD.spawn,locker.stand,.18).length,`${locker.id} must be reachable`);
    assert.ok(clearSight(locker.stand.x,locker.stand.y,locker.x,locker.y),locker.id);
    // The view point is outside every solid, so rendering and audio stay valid.
    assert.ok(canOccupy(locker.x,locker.y,0),`${locker.id} view must not start inside geometry`);
    assert.ok(Math.cos(locker.yaw)*(locker.stand.x-locker.x)+Math.sin(locker.yaw)*(locker.stand.y-locker.y)>.2,`${locker.id} must face into the room`);
    const game=createGame();approach(game,locker);
    assert.equal(getTarget(game)?.id,locker.id,`${locker.id} must be the target when faced`);
  }
});

test('entering a locker hides the player, turns the light off and stops movement and noise',()=>{
  const {game,locker}=hiddenGame();
  assert.equal(game.hiding.id,locker.id);assert.equal(game.flashlight,false);
  assert.deepEqual([game.player.x,game.player.y,game.player.yaw],[locker.x,locker.y,locker.yaw]);
  game.stamina=40;game.battery=50;
  run(game,1,{forward:1,strafe:1,sprint:true,crouch:true});
  assert.deepEqual([game.player.x,game.player.y],[locker.x,locker.y]);
  assert.equal(game.moving,false);assert.equal(game.sprinting,false);assert.equal(game.crouching,false);assert.equal(game.noise,0);
  assert.ok(Math.abs(game.stamina-50)<1e-6);assert.ok(game.battery>50);
});

test('the view from inside a locker is fixed, however the player turns or tilts',()=>{
  const {game,locker}=hiddenGame();
  for(const [yaw,pitch] of [[.2,.1],[2.5,1.2],[-2.5,-1.2]]){
    game.player.yaw=locker.yaw+yaw;game.player.pitch=pitch;updateGame(game,1/60,{turn:1,forward:1});
    assert.equal(game.player.yaw,locker.yaw);assert.equal(game.player.pitch,0);assert.equal(game.locomotion.amount,0,'no leftover walking sway');
  }
});

test('the creature cannot see, hear or catch a hidden player, even against the door',()=>{
  assert.ok(lockers.length>=6);
  for(const locker of lockers){
    const game=createGame();game.elapsed=30;game.fuses=3;game.tape=game.finalHunt=true;approach(game,locker);
    Object.assign(game.enemy,{x:3.5,y:11.5});if(clearSight(3.5,11.5,game.player.x,game.player.y))Object.assign(game.enemy,{x:14.5,y:5.5});
    assert.equal(interact(game)?.type,'hide',locker.id);
    // Stand it as close in front of the door as its body can legally fit.
    let placed=false;
    for(let reach=.41;reach<1.6&&!placed;reach+=.03){
      const x=locker.x+Math.cos(locker.yaw)*reach,y=locker.y+Math.sin(locker.yaw)*reach;
      if(canOccupy(x,y,.4)){nearCreature(game,x,y,locker.yaw+Math.PI);placed=true;}
    }
    assert.ok(placed,`${locker.id} needs a creature-sized position in front of it`);
    run(game,4,{forward:1,sprint:true});
    assert.equal(game.phase,'playing',locker.id);assert.notEqual(game.enemy.state,'chase');assert.equal(game.enemy.lastSeen,null);
  }
});

test('a locker is refused while the creature can see the player, and allowed once sight is broken',()=>{
  const game=createGame(),locker=game.objects.find(o=>o.id==='locker-signal-east');game.elapsed=30;approach(game,locker);
  nearCreature(game,23.5,11.5,0);
  assert.ok(clearSight(23.5,11.5,game.player.x,game.player.y));
  const refused=interact(game);assert.equal(refused.type,'locked');assert.match(refused.text,/see you/i);assert.equal(game.hiding,null);
  nearCreature(game,14.5,5.5,0);Object.assign(game.enemy,{state:'search',lastSeen:{x:24.5,y:11.5},lastKnown:{x:24.5,y:11.5},searchTimer:4});
  assert.equal(interact(game).type,'hide');
});

test('a pursuer searches the last sighting, gives up and walks away from the locker',()=>{
  const {game,locker}=hiddenGame();
  nearCreature(game,24.5,11.5,0);
  Object.assign(game.enemy,{state:'chase',lastSeen:{x:26.5,y:10.5},lastKnown:{x:26.5,y:10.5},searchTimer:4,alert:1});
  updateGame(game,1/60,{});assert.equal(game.enemy.state,'search');
  run(game,4.2);assert.equal(game.enemy.state,'patrol');assert.equal(game.enemy.lastSeen,null);
  let farthest=0;for(let i=0;i<40;i++){run(game,1);assert.ok(canOccupy(game.enemy.x,game.enemy.y,.4));farthest=Math.max(farthest,Math.hypot(game.enemy.x-locker.x,game.enemy.y-locker.y));}
  assert.equal(game.phase,'playing');assert.ok(farthest>7,'patrol must leave the hiding place');
});

test('leaving returns to the floor in front, and waits while the creature blocks the door',()=>{
  const {game,locker}=hiddenGame();
  assert.equal(getTarget(game).id,locker.id);
  nearCreature(game,locker.stand.x-.3,locker.stand.y,0);
  const blocked=interact(game);assert.equal(blocked.type,'locked');assert.ok(game.hiding);assert.equal(game.phase,'playing');
  nearCreature(game,3.5,11.5);
  assert.equal(interact(game).type,'leave');assert.equal(game.hiding,null);
  assert.deepEqual([game.player.x,game.player.y,game.player.pitch],[locker.stand.x,locker.stand.y,0]);assert.equal(game.flashlight,false);
  const x=game.player.x;run(game,.5,{forward:1});assert.ok(game.player.x<x-.3,'movement works again after leaving');
});

test('nothing else can be used from inside, and a new run starts outside',()=>{
  const {game}=hiddenGame();
  for(let i=0;i<3;i++)assert.equal(getTarget(game).type,'locker');
  const next=createGame();assert.equal(next.hiding,null);assert.equal(next.lure,null);assert.equal(next.usedLures.size,0);
});

test('each noise maker has reachable ground for the player and for the creature',()=>{
  assert.ok(lures.length>=3);
  for(const lure of lures){
    const game=createGame();approach(game,lure);assert.equal(getTarget(game)?.id,lure.id,lure.id);
    assert.ok(canOccupy(lure.stand.x,lure.stand.y,.18)&&findPath(WORLD.spawn,lure.stand,.18).length,lure.id);
    assert.ok(canOccupy(lure.near.x,lure.near.y,.4)&&findPath(WORLD.enemySpawn,lure.near,.4).length,lure.id);
    assert.ok(Math.hypot(lure.near.x-lure.x,lure.near.y-lure.y)<1.6,lure.id);
  }
});

test('a noise maker rings after a delay, draws the creature across the station once, then is spent',()=>{
  assert.ok(lures.length>=3);
  for(const lure of lures){
    const game=createGame();game.elapsed=30;game.flashlight=false;approach(game,lure);
    const event=interact(game);assert.equal(event.type,'lure');assert.notEqual(getTarget(game)?.id,lure.id,'one use');
    Object.assign(game.player,{x:1.4,y:46});nearCreature(game,14.5,12.5);Object.assign(game.enemy,{state:'patrol'});
    run(game,3.8);assert.equal(game.enemy.lured,false);assert.equal(drainEvents(game).filter(e=>e.type==='ring').length,0);
    let nearest=99,arrived=0;
    for(let i=0;i<40*60;i++){updateGame(game,1/60,{});const d=Math.hypot(game.enemy.x-lure.near.x,game.enemy.y-lure.near.y);nearest=Math.min(nearest,d);if(d<1)arrived+=1/60;}
    assert.equal(drainEvents(game).filter(e=>e.type==='ring').length,1);
    assert.ok(nearest<.9,`${lure.id} reached ${nearest}`);assert.ok(arrived>=3,'it stays to inspect the noise');
    assert.equal(game.enemy.lured,false);assert.equal(game.enemy.state,'patrol','it resumes its rounds');
  }
});

test('noise pulls a searching creature away but never overrides a player in plain sight',()=>{
  const setup=()=>{const game=createGame();game.elapsed=30;const lure=game.objects.find(o=>o.id==='lure-intercom');approach(game,lure);interact(game);game.lure.startsAt=game.elapsed;return game;};
  const search=setup();Object.assign(search.player,{x:1.4,y:46});search.flashlight=false;
  nearCreature(search,14.5,12.5);Object.assign(search.enemy,{state:'search',lastSeen:{x:14.5,y:5.5},lastKnown:{x:14.5,y:5.5},searchTimer:4});
  updateGame(search,1/60,{});assert.equal(search.enemy.lured,true);assert.equal(search.enemy.state,'investigate');assert.equal(search.enemy.lastSeen,null);
  const seen=setup();Object.assign(seen.player,{x:14.5,y:16.5,yaw:-Math.PI/2});nearCreature(seen,14.5,12.5,Math.PI/2);
  updateGame(seen,1/60,{});assert.equal(seen.enemy.state,'chase');assert.equal(seen.enemy.lured,false);
  // Breaking the lure on sight: a lured creature that spots the player gives chase.
  Object.assign(search.player,{x:search.enemy.x,y:search.enemy.y+3});search.enemy.yaw=Math.PI/2;updateGame(search,1/60,{});
  assert.equal(search.enemy.state,'chase');assert.equal(search.enemy.lured,false);
});

test('new lockers keep every creature patrol leg and wing connected at body width',()=>{
  const points=[[8.5,12.5],[14.5,5.5],[19.5,10.5],[14.5,19.5],[9.5,22.5],[14.5,12.5],[3.5,2.5],[26.5,2.5],[26.5,10.5],[25.5,14.5],[25.5,24.5],[18.5,24.5]];
  for(const [x,y] of points){
    const path=findPath(WORLD.enemySpawn,{x,y},.4);assert.ok(path.length,`${x},${y}`);
    for(let i=1;i<path.length;i++)assert.ok(bodyClearPath(path[i-1],path[i],.4));
  }
});

// Every noise maker plays the one station alarm, placed where the prop stands.
function alarmRig({recording=true}={}){
  const param=()=>({value:0,targets:[],setTargetAtTime(v){this.value=v;this.targets.push(v);},setValueAtTime(){},linearRampToValueAtTime(){}});
  const node=()=>({connect(n){return n;},disconnect(){}}),started=[],tones=[];
  const audio=new HorrorAudio();audio.ready=true;audio.droneGain=audio.airGain={gain:param()};audio._creakClock=audio._dripClock=100;
  audio.context={state:'running',currentTime:0,createGain:()=>({...node(),gain:param()}),
    createBufferSource:()=>({...node(),start(at,offset){started.push({source:this,offset});},stop(at){this.stoppedAt=at;}})};
  audio.sampleBuffers=recording?{alarm:{duration:8.9}}:{};audio._tone=x=>tones.push(x);audio._noise=x=>tones.push(x);
  const state=(extra={})=>({phase:'playing',player:{x:10,y:10,yaw:0},elapsed:10,lure:{id:'lure-intercom',x:17,y:18,rung:true,startsAt:10,endsAt:18},...extra});
  return {audio,state,started,tones,hear:s=>{for(let i=0;i<10;i++)audio.update(s,.1);}};
}

test('a noise maker plays the station alarm once from the start, and never before it goes off',()=>{
  const {audio,state,started,hear}=alarmRig();
  hear(state({lure:null}));hear(state({lure:{...state().lure,rung:false}}));assert.equal(started.length,0);
  hear(state());hear(state({elapsed:14}));assert.equal(started.length,1);assert.equal(started[0].offset,0);assert.equal(started[0].source.buffer,audio.sampleBuffers.alarm);
  hear(state({elapsed:18.4}));assert.equal(started.length,1,'an alarm that has ended does not start again');
  hear(state({elapsed:40,lure:{...state().lure,id:'lure-radio',startsAt:40,endsAt:48}}));assert.equal(started.length,2);
});

test('pause, mute, death and a cleared alarm all silence it, and resuming keeps its place',()=>{
  for(const stop of [a=>a.setPaused(true),a=>a.setMuted(true)]){
    const {audio,state,started,hear}=alarmRig();hear(state());stop(audio);
    assert.ok(Number.isFinite(started[0].source.stoppedAt));assert.equal(audio._alarmVoice,null);
    hear(state({elapsed:13}));assert.equal(started.length,1);
    audio.setPaused(false);audio.setMuted(false);hear(state({elapsed:13}));assert.equal(started.length,2);assert.equal(started[1].offset,3);
  }
  for(const after of [{phase:'dead'},{phase:'won'},{lure:null}]){const {audio,state,started,hear}=alarmRig();hear(state());hear(state(after));assert.ok(Number.isFinite(started[0].source.stoppedAt));assert.equal(audio._alarmVoice,null);}
});

test('a two-tone stand-in sounds if the alarm recording cannot load',()=>{
  const {state,tones,hear}=alarmRig({recording:false});hear(state());assert.ok(tones.length>=2);assert.equal(new Set(tones.map(t=>t.frequency)).size,2);
  tones.length=0;hear(state({lure:null}));hear(state({elapsed:19}));assert.equal(tones.length,0);
});

test('all three noise makers are labelled as alarms',()=>{
  assert.equal(lures.length,3);assert.deepEqual([...new Set(lures.map(l=>l.action))],['Set off alarm']);
});

test('props respond when pressed against off-centre, and never while facing away',()=>{
  for(const spot of [...lockers,...lures]){
    const game=createGame(),dx=spot.x-spot.stand.x,dy=spot.y-spot.stand.y,l=Math.hypot(dx,dy),nx=dx/l,ny=dy/l,facing=Math.atan2(ny,nx);
    for(const side of [-.22,0,.22])for(const back of [.16,.3,.7])for(const pitch of [-.6,0,.6]){
      const at={x:spot.x-nx*back-ny*side,y:spot.y-ny*back+nx*side};
      if(!canOccupy(at.x,at.y,.18)&&side!==0)continue; // a neighbouring prop fills this corner
      Object.assign(game.player,{...at,yaw:facing,pitch});
      assert.equal(getTarget(game)?.id,spot.id,`${spot.id} side ${side} back ${back} pitch ${pitch}`);
      for(const turn of [Math.PI/2,-Math.PI/2,Math.PI]){game.player.yaw=facing+turn;assert.notEqual(getTarget(game)?.id,spot.id,`${spot.id} must not trigger behind the player`);}
    }
  }
});

test('hiding places do not cover signs, notices or other furniture',()=>{
  for(const box of WORLD.geometry.filter(b=>/^wall-locker-.*-door$/.test(b.id))){
    const body=WORLD.geometry.find(b=>b.id===box.id.replace(/-door$/,''));
    const overlap=WORLD.geometry.filter(b=>!b.id.startsWith(body.id)&&b.render!==false&&b.x1<body.x2&&b.x2>body.x1&&b.y1<body.y2+.09&&b.y2>body.y1&&b.base<body.base+body.height&&b.base+b.height>0);
    assert.deepEqual(overlap.map(b=>b.id),[],body.id);
  }
});
