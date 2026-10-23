import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {WORLD,findPath,bodyClearPath,canOccupy} from '../world.js';
import {createGame,updateGame,interact,getTarget,drainEvents} from '../simulation.js';
import {applyLook} from '../camera.js';
import {HorrorAudio} from '../audio.js';

function fixture({fov=85,reducedMotion=false,storage=new Map(),storageDenied=false,completed=true}={}){
 if(completed&&!storageDenied)storage.set('lrt-intro-completed','true');
 class Element{
  constructor(){this.listeners={};this.style={};this.dataset={};this.value='.5';this.classList={add(){},remove(){}};}
  addEventListener(type,callback){(this.listeners[type]??=[]).push(callback);}
  emit(type,event={}){for(const callback of this.listeners[type]||[])callback({preventDefault(){},...event});}
  setAttribute(){}focus(){}setPointerCapture(){}
 }
 const elements=new Map(),el=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id);};
 const document=new Element(),window=new Element();document.documentElement=new Element();document.body={dataset:{}};document.getElementById=el;document.querySelector=()=>el('brand');document.exitPointerLock=()=>{};
 let clock=0,raf,locks=0;const renders=[];el('scene').requestPointerLock=()=>{locks++;};
 const context={WORLD,createGame,updateGame,interact,getTarget,drainEvents,applyLook,document,window,innerWidth:1280,innerHeight:720,getComputedStyle:()=>({}),matchMedia:query=>({matches:query.includes('reduced-motion')&&reducedMotion}),performance:{now:()=>clock},localStorage:{getItem:key=>{if(storageDenied)throw Error('denied');return key==='lrt-settings'?JSON.stringify({fov}):storage.get(key);},setItem:(key,value)=>{if(storageDenied)throw Error('denied');storage.set(key,value);}},requestAnimationFrame:fn=>raf=fn,console,
  StationRenderer:class{setFov(value){this.fov=value;}loadCreature(){}render(game,time,options){renders.push({player:{...game.player},time,fov:this.fov,options});}trackFrameTime(){}},
  HorrorAudio:class{setMix(){}setVolume(){}setMuted(){}setPaused(){}start(){}update(){}play(){}},
 };
 vm.createContext(context);
 const source=readFileSync(new URL('../main.js',import.meta.url),'utf8').replace(/^import .*?;\r?\n/gm,'');
 vm.runInContext(source+'\nglobalThis.introCameras=()=>INTRO_SHOTS.map(shot=>shot.camera);\nglobalThis.snapshot=()=>({screen,introElapsed,introPaused,elapsed:game.elapsed,battery:game.battery,x:game.player.x,y:game.player.y,enemyX:game.enemy.x});',context);
 return {el,window,document,renders,run:code=>vm.runInContext(code,context),get locks(){return locks;},cameras:()=>context.introCameras(),snapshot:()=>context.snapshot(),frame(ms){clock+=ms;raf(clock);}};
}

test('left-side player tips follow note and objective progress without ambient popups',()=>{
 const h=fixture();h.el('start-button').emit('click');h.el('intro-skip').emit('click');
 assert.match(h.el('notification').textContent,/TICKETS booth/);
 h.run("game.readNotes.add('note-booth')");h.frame(100);
 assert.match(h.el('notification').textContent,/STAFF ROOM, SIGNAL CONTROL, PLATFORM SERVICE BAY/);
 const tip=h.el('notification').textContent;
 h.run("game.events.push({type:'ambience',text:'Random old popup'});handleEvents()");assert.equal(h.el('notification').textContent,tip);
 h.run("game.events.push({type:'danger'});handleEvents()");assert.match(h.el('notification').textContent,/Break line of sight/);
 h.run('game.fuses=3');h.frame(8100);assert.match(h.el('notification').textContent,/GENERATOR ROOM/);
 h.run('game.power=true');h.frame(100);assert.match(h.el('notification').textContent,/Recover the tape at the ticket booth/);
 h.run('game.tape=true');h.frame(100);assert.match(h.el('notification').textContent,/north exit/);
});

test('every cutscene camera occupies reachable floor outside physical scenery',()=>{
 const h=fixture();assert.equal(h.cameras().length,5);
 for(const camera of h.cameras()){assert.ok(canOccupy(camera.x,camera.y,.18));assert.ok(findPath(WORLD.spawn,camera).length);assert.ok(Math.abs(camera.pitch)<Math.PI*80/180);}
});

test('Play enters a skippable cutscene with frozen simulation and no pointer lock',()=>{
 const h=fixture();h.el('start-button').emit('click');const before=h.snapshot();assert.equal(before.screen,'intro');assert.equal(h.locks,0);
 h.window.emit('keydown',{code:'KeyW'});for(let i=0;i<20;i++)h.frame(100);
 const after=h.snapshot();for(const key of ['elapsed','battery','x','y','enemyX'])assert.equal(after[key],before[key]);
 assert.ok(after.introElapsed>1.9);h.el('intro-skip').emit('click');assert.equal(h.snapshot().screen,'playing');assert.equal(h.locks,1);assert.equal(h.snapshot().elapsed,0);
 h.frame(100);assert.equal(h.snapshot().x,before.x,'held movement input must be cleared on skip');
});

test('intro pause, tab hiding, page advancement and replay preserve the game start',()=>{
 const h=fixture();h.el('start-button').emit('click');h.frame(100);h.el('intro-pause').emit('click');const at=h.snapshot().introElapsed;h.frame(1000);assert.equal(h.snapshot().introElapsed,at);
 h.el('intro-pause').emit('click');h.frame(100);assert.ok(h.snapshot().introElapsed>at);
 h.document.hidden=true;h.document.emit('visibilitychange');h.frame(5000);assert.equal(h.snapshot().introPaused,true);
 h.document.hidden=false;h.document.emit('visibilitychange');h.el('intro-pause').emit('click');
 for(let page=0;page<5;page++){for(let i=0;i<51;i++)h.frame(100);h.el('intro-next').emit('click');}
 assert.equal(h.snapshot().screen,'playing');assert.ok(h.snapshot().elapsed<2,'AI grace time begins after the film');
 h.el('restart-button').emit('click');assert.equal(h.snapshot().screen,'intro');assert.equal(h.snapshot().introElapsed,0);assert.equal(h.snapshot().battery,100);
});

test('all five lore chapters render their scene and restore the saved gameplay FOV',()=>{
 for(const fov of [60,85,110]){
  const h=fixture({fov});h.el('start-button').emit('click');
  const chapters=[];
  for(let shot=0;shot<5;shot++){
   h.frame(100);
   const render=h.renders.at(-1),camera=h.cameras()[shot];
   assert.equal(render.player.x,camera.x);assert.equal(render.player.y,camera.y);
   assert.equal(render.fov,70);assert.equal(render.options.menu,true);assert.equal(render.time,0);
   assert.equal(h.snapshot().elapsed,0);chapters.push(h.el('intro-text').textContent);
   for(let i=0;i<51;i++)h.frame(100);h.el('intro-next').emit('click');
  }
  assert.match(chapters[0],/maintenance worker/);assert.match(chapters[0],/public map/);
  assert.match(chapters[1],/evacuation/);assert.match(chapters[2],/murdered/);
  assert.match(chapters[3],/north civil-defence exit/);assert.match(chapters[4],/containment locks/);
  h.el('intro-skip').emit('click');h.frame(100);assert.equal(h.renders.at(-1).fov,fov);
 }
 const source=readFileSync(new URL('../styles.css',import.meta.url),'utf8')+readFileSync(new URL('../build.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(source,/curfew-opening\.jpg|assets\/cinematics\//);
});

test('intro pan stops on pause and reduced motion retains the original shot framing',()=>{
 for(const reducedMotion of [false,true]){
  const h=fixture({reducedMotion});h.el('start-button').emit('click');h.frame(100);
  const first=h.renders.at(-1).player.yaw;for(let i=0;i<20;i++)h.frame(100);
  const later=h.renders.at(-1).player.yaw;
  if(reducedMotion)assert.equal(first,later);else assert.notEqual(first,later);
  h.el('intro-pause').emit('click');const count=h.renders.length;h.frame(100);h.frame(100);
  assert.equal(h.renders.length,count);assert.equal(h.renders.at(-1).player.yaw,later);
 }
});

test('the sealed booth has a notice reachable and readable from the concourse',()=>{
 const notice=WORLD.objects.find(o=>o.id==='note-booth'),g=createGame();
 assert.ok(notice.mounted);assert.ok(findPath(WORLD.spawn,notice).length);Object.assign(g.player,{x:notice.x,y:20.8,yaw:-Math.PI/2,pitch:Math.atan2(notice.height-WORLD.eyeHeight,20.8-notice.y)});
 assert.equal(getTarget(g)?.id,'note-booth');const event=interact(g);assert.match(event.text,/THREE CERAMIC FUSES/);assert.match(event.text,/NORTHEAST CORNER/);
 assert.equal(bodyClearPath({x:11.7,y:18.5},{x:10.7,y:18.5}),false);assert.equal(findPath(WORLD.spawn,{x:9.8,y:18.5}).length,0);
 assert.ok(WORLD.geometry.some(b=>b.id==='wall-order'&&b.label==='ORDER|IS SAFETY'));assert.ok(!WORLD.geometry.some(b=>b.label?.includes('HEAR YOU')));
});

test('radio retains nonverbal static without announcements',()=>{
 const audio=new HorrorAudio(),noise=[];audio.ready=true;audio.context={state:'running',currentTime:0};audio.droneGain=audio.airGain={gain:{setTargetAtTime(){}}};audio._tone=audio._creak=()=>{};audio._noise=x=>noise.push(x);audio._creakClock=100;
 audio.playBoothRadio();assert.equal(noise.length,2);assert.equal(typeof audio.announce,'undefined');
 const state={phase:'playing',player:{x:9.2,y:20.5}};audio._dripClock=20;
 for(let i=0;i<10;i++)audio.update(state,.1);assert.equal(noise.length,2);
});

test('the story records are accessible and N8 retains a silent readable transcript',()=>{
 const positions=[['note-containment',25.5,6.4],['note-supervisor',25.35,11.9]];
 for(const [id,x,y]of positions){
  const note=WORLD.objects.find(o=>o.id===id),game=createGame(),distance=Math.hypot(note.x-x,note.y-y);
  assert.ok(findPath(WORLD.spawn,{x,y}).length,id);
  Object.assign(game.player,{x,y,yaw:Math.atan2(note.y-y,note.x-x),pitch:Math.atan2((note.height??.06)-WORLD.eyeHeight,distance)});
  assert.equal(getTarget(game)?.id,id);const event=interact(game);assert.equal(event.type,'note');assert.ok(game.readNotes.has(id));
  if(note.repeatable)assert.equal(getTarget(game)?.id,id,'the recorder must remain replayable');
  else assert.notEqual(getTarget(game)?.id,id,'consumable records remain one-time interactions');
  if(id==='note-supervisor'){assert.equal(event.audioText,undefined);assert.match(event.text,/those locks will open/);assert.match(event.text,/He was a detainee/);}
 }
 const report=WORLD.objects.find(o=>o.id==='note-containment');assert.match(report.text,/ventilation equipment/);assert.match(report.text,/severe swelling/);
 assert.ok(WORLD.geometry.some(b=>b.id==='interior-attendant-radio'&&b.type==='story-radio'));
 assert.ok(WORLD.geometry.some(b=>b.id==='interior-concourse-map'&&b.type==='story-map'));
 assert.ok(WORLD.geometry.some(b=>b.id==='interior-waiting-advert'&&b.type==='story-curfew'));
 assert.ok(WORLD.geometry.some(b=>b.id==='interior-E3-case'&&b.label==='ZONE 12|EVACUATION'));
});

test('all voice synthesis and playback hooks are absent from active audio and UI',()=>{
 const source=readFileSync(new URL('../audio.js',import.meta.url),'utf8')+readFileSync(new URL('../main.js',import.meta.url),'utf8');
 assert.doesNotMatch(source,/speechSynthesis|SpeechSynthesisUtterance|playSupervisorTape|audio\.announce/);
});

function completeIntro(h){
 for(let page=0;page<5;page++){
  for(let i=0;i<51;i++)h.frame(100);
  h.el('intro-next').emit('click');
 }
}
test('first intro requires every page and five seconds per page; completion persists',()=>{
 const storage=new Map(),h=fixture({completed:false,storage});
 h.el('start-button').emit('click');
 assert.equal(h.el('intro-skip').hidden,true);assert.equal(h.el('intro-skip').disabled,true);
 h.el('intro-skip').emit('click');h.window.emit('keydown',{code:'Enter'});h.el('intro-next').emit('click');
 assert.equal(h.snapshot().screen,'intro');assert.equal(h.el('intro-counter').textContent,'01 / 05');
 assert.equal(storage.has('lrt-intro-completed'),false);
 const interrupted=fixture({completed:false,storage});interrupted.el('start-button').emit('click');assert.equal(interrupted.el('intro-skip').hidden,true);
 for(let i=0;i<100;i++)h.frame(100);
 assert.equal(h.snapshot().introElapsed,5);assert.equal(h.el('intro-counter').textContent,'01 / 05');
 h.el('intro-pause').emit('click');h.el('intro-next').emit('click');assert.equal(h.el('intro-counter').textContent,'01 / 05');h.el('intro-pause').emit('click');
 completeIntro(h);assert.equal(h.snapshot().screen,'playing');assert.equal(h.snapshot().elapsed,0);assert.equal(storage.get('lrt-intro-completed'),'true');
 const reload=fixture({completed:false,storage});reload.el('start-button').emit('click');assert.equal(reload.el('intro-skip').hidden,false);reload.window.emit('keydown',{code:'Enter'});assert.equal(reload.snapshot().screen,'playing');
});
test('storage denial retains completion for retries in the current session',()=>{
 const h=fixture({completed:false,storageDenied:true});h.el('start-button').emit('click');completeIntro(h);
 assert.equal(h.snapshot().screen,'playing');h.el('restart-button').emit('click');assert.equal(h.el('intro-skip').hidden,false);
 h.el('intro-skip').emit('click');assert.equal(h.snapshot().screen,'playing');
});


test('first-attempt control hints persist completion with a session fallback on storage denial',()=>{
 for(const storageDenied of [false,true]){
  const storage=new Map(),h=fixture({storage,storageDenied});h.el('start-button').emit('click');
  if(storageDenied)h.run('introCompleted=true;beginGameplay()');else h.el('intro-skip').emit('click');
  assert.equal(h.el('control-hints').hidden,false);h.run('game.elapsed=10');h.frame(100);
  assert.equal(h.el('control-hints').hidden,true);assert.equal(h.run('controlsSeen'),true);
  if(!storageDenied)assert.equal(storage.get('lrt-controls-completed'),'true');
  h.run('startGame();beginGameplay()');assert.equal(h.el('control-hints').hidden,true);
 }
});
