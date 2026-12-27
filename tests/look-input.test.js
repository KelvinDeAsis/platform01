import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {WORLD} from '../world.js';
import {createGame,updateGame,interact,getTarget,drainEvents} from '../simulation.js';
import {applyLook,PITCH_LIMIT} from '../camera.js';

const source=readFileSync(new URL('../main.js',import.meta.url),'utf8').replace(/^import .*?;\r?\n/gm,'');
const ids=new Set([...readFileSync(new URL('../index.html',import.meta.url),'utf8').matchAll(/\bid=["']([^"']+)["']/g)].map(m=>m[1]));
class Element{
 constructor(){this.listeners=new Map();this.dataset={};this.style={};this.value='0.5';this.classList={add(){},remove(){}};this.captures=[];}
 addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);}
 emit(type,event={}){for(const fn of this.listeners.get(type)||[])fn({preventDefault(){},...event});}
 setPointerCapture(id){this.captures.push(id);}releasePointerCapture(){}
 getBoundingClientRect(){return {left:0,top:0,width:128,height:128};}
 setAttribute(name,value){(this.attributes??={})[name]=value;}focus(){}
}
function controls({lock=true,coarse=false}={}){
 const elements=new Map(),element=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id);};
 const window=new Element(),document=new Element(),canvas=element('scene');let clock=0,mouseTime=0,frame,requests=0,releases=0,renders=0;
 canvas.clientWidth=1280;canvas.clientHeight=720;
 document.body={dataset:{}};document.getElementById=id=>ids.has(id)?element(id):null;
 document.querySelector=()=>element('brand');document.documentElement=new Element();
 document.exitPointerLock=()=>{releases++;document.pointerLockElement=null;};
 if(lock)canvas.requestPointerLock=()=>{requests++;return undefined;};
 const context={WORLD,createGame,updateGame,interact,getTarget,drainEvents,applyLook,document,window,innerWidth:1280,innerHeight:720,getComputedStyle:()=>({}),setTimeout,
  matchMedia:()=>({matches:coarse}),localStorage:{getItem:key=>key==='lrt-intro-completed'?'true':null,setItem(){}},performance:{now:()=>clock},requestAnimationFrame:fn=>frame=fn,
  StationRenderer:class{setFov(){}resize(){}render(){renders++;}trackFrameTime(){}loadCreature(){return Promise.resolve(true);}},
  HorrorAudio:class{setMix(){}setVolume(){}setMuted(){}setPaused(){}start(){}play(){}update(){}},console};
 vm.createContext(context);vm.runInContext(source+'\nglobalThis.state=()=>({screen,yaw:game.player.yaw,pitch:game.player.pitch,touchSprint,touchMove:{...touchMove},touchCrouch,stamina:game.stamina,elapsed:game.elapsed,x:game.player.x,y:game.player.y,phase:game.phase,fuses:game.fuses,battery:game.battery,endingAt});',context);
 element('start-button').emit('click');
 element('intro-skip').emit('click');
 return {element,document,window,canvas,run:code=>vm.runInContext(code,context),get renders(){return renders;},state:()=>context.state(),lock(baseline=true){document.pointerLockElement=canvas;document.emit('pointerlockchange');if(baseline)document.emit('mousemove',{movementX:0,movementY:0,timeStamp:mouseTime});},
  move(dx,dy=0,timeStamp=mouseTime+1){mouseTime=timeStamp;document.emit('mousemove',{movementX:dx,movementY:dy,timeStamp});},frame(t){clock=t;frame(t);},get requests(){return requests;},get releases(){return releases;}};
}
const angleDelta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));

test('pointer-lock acquisition and later extreme coordinate discontinuities cannot snap the camera',()=>{
 const h=controls();h.lock();const yaw=h.state().yaw;
 h.move(10000,-10000);assert.equal(h.state().yaw,yaw);assert.equal(h.state().pitch,0);
 h.move(20,-10);assert.ok(Math.abs(angleDelta(h.state().yaw,yaw)-.052)<1e-12);assert.equal(h.state().pitch,.02);
 const before=h.state();h.move(10000,8000);assert.deepEqual(h.state(),before);
 h.move(-12,4);assert.ok(Math.abs(angleDelta(h.state().yaw,before.yaw)+.0312)<1e-12);
});

test('capture rebases once, then preserves timed coalesced sweeps and 600 pixel drags',()=>{
 const h=controls();h.canvas.clientWidth=1920;h.canvas.clientHeight=1080;h.lock(false);
 const start=h.state().yaw;h.move(800,0,1);assert.equal(h.state().yaw,start,'the acquisition packet only establishes a baseline');
 h.move(800,0,17);
 assert.ok(Math.abs(angleDelta(h.state().yaw,start)-2.08)<1e-12,'a fast sweep accumulated over 16 ms remains valid');
 h.document.pointerLockElement=null;h.document.emit('pointerlockchange');h.element('resume-button').emit('click');
 h.canvas.emit('pointerdown',{pointerType:'mouse',button:0,pointerId:5,clientX:100,clientY:100});
 const before=h.state().yaw;h.document.emit('mousemove',{buttons:1,clientX:700,clientY:100});
 assert.ok(Math.abs(angleDelta(h.state().yaw,before)-1.56)<1e-12,'a coalesced sweep must not be dropped');
});

test('frozen-coordinate sub-millisecond spikes cannot turn or move the player',()=>{
 for(const sensitivity of [.6,1,2])for(const sign of [-1,1]){
  const h=controls();h.lock();const slider=h.element('sensitivity');slider.value=String(sensitivity);slider.emit('input',{target:slider});
  const packet=(dx,dy,timeStamp)=>h.document.emit('mousemove',{clientX:640,clientY:360,movementX:dx,movementY:dy,timeStamp});
  packet(sign*4,0,1);const before=h.state();
  packet(sign*500,-sign*500,1.5);assert.deepEqual(h.state(),before,'cursor warps can retain fixed client coordinates');
  packet(sign*4,0,2);
  assert.ok(Math.abs(angleDelta(h.state().yaw,before.yaw)-sign*.0104*sensitivity)<1e-12,'the next normal packet responds immediately');
  assert.equal(h.state().pitch,before.pitch);assert.equal(h.state().x,before.x);assert.equal(h.state().y,before.y);
 }
});

test('capture, pause and resize discard stale first packets without freezing later movement',()=>{
 const h=controls();h.lock(false);const start=h.state();
 h.move(500,-500);assert.deepEqual(h.state(),start);
 h.move(10,0);assert.ok(Math.abs(angleDelta(h.state().yaw,start.yaw)-.026)<1e-12);
 for(const reset of [()=>{h.window.emit('blur');h.element('resume-button').emit('click');h.lock(false);},()=>h.window.emit('resize')]){
  reset();const before=h.state();h.move(-500,500);assert.deepEqual(h.state(),before);
  h.move(-10,0);assert.ok(Math.abs(angleDelta(h.state().yaw,before.yaw)+.026)<1e-12);
 }
});

test('duplicate timestamps reject spikes, backwards clocks rebase, and untimed input recovers',()=>{
 const h=controls();h.lock();h.move(10,0,10);const before=h.state();
 h.move(500,500,10);assert.deepEqual(h.state(),before);
 h.move(500,500,5);assert.deepEqual(h.state(),before);
 h.move(10,0,6);assert.ok(Math.abs(angleDelta(h.state().yaw,before.yaw)-.026)<1e-12);
 h.window.emit('resize');const reset=h.state();h.move(500,0,1000);assert.deepEqual(h.state(),reset);
 h.document.emit('mousemove',{movementX:500,movementY:0});assert.deepEqual(h.state(),reset);
 h.document.emit('mousemove',{movementX:10,movementY:0});assert.ok(Math.abs(angleDelta(h.state().yaw,reset.yaw)-.026)<1e-12);
});

test('ordinary mouse turns remain continuous in both directions and reach both pitch limits',()=>{
 const h=controls();h.lock();h.move(0);
 for(const sensitivity of [.6,1,2]){
  const slider=h.element('sensitivity');slider.value=String(sensitivity);slider.emit('input',{target:slider});
  for(const sign of [-1,1]){
   const before=h.state().yaw;
   for(let i=0;i<144;i++)h.move(sign*Math.PI/(72*.0026*sensitivity));
   assert.ok(Math.abs(angleDelta(h.state().yaw,before))<1e-10);
  }
 }
 for(let i=0;i<16;i++)h.move(0,100);assert.equal(h.state().pitch,-PITCH_LIMIT);
 for(let i=0;i<16;i++)h.move(0,-100);assert.equal(h.state().pitch,PITCH_LIMIT);
});

test('drag looks only with its primary pointer and rebases after a coordinate discontinuity',()=>{
 const h=controls({lock:false}),yaw=h.state().yaw;
 h.canvas.emit('pointerdown',{pointerType:'mouse',button:2,pointerId:1,clientX:10,clientY:10});
 h.document.emit('mousemove',{buttons:2,clientX:40,clientY:10});assert.equal(h.state().yaw,yaw);
 h.canvas.emit('pointerdown',{pointerType:'mouse',button:0,pointerId:2,clientX:10,clientY:10});
 assert.deepEqual(h.canvas.captures,[2]);
 h.window.emit('pointerup',{pointerId:4});h.document.emit('mousemove',{buttons:1,clientX:20,clientY:10});
 assert.ok(Math.abs(angleDelta(h.state().yaw,yaw)-.026)<1e-12);
 const before=h.state().yaw;h.document.emit('mousemove',{buttons:1,clientX:10000,clientY:10});assert.equal(h.state().yaw,before);
 h.document.emit('mousemove',{buttons:1,clientX:10010,clientY:10});assert.ok(Math.abs(angleDelta(h.state().yaw,before)-.026)<1e-12);
 h.canvas.emit('lostpointercapture',{pointerId:2});const stopped=h.state().yaw;
 h.document.emit('mousemove',{buttons:1,clientX:10020,clientY:10});assert.equal(h.state().yaw,stopped);
});

test('late pointer lock releases on pause and resume clears old drag and mouse state',()=>{
 const h=controls();assert.equal(h.requests,1);
 h.window.emit('keydown',{code:'Escape'});const before=h.state().yaw;h.lock();
 assert.equal(h.releases,1);assert.equal(h.document.pointerLockElement,null);assert.equal(h.state().screen,'pause');
 h.move(50);assert.equal(h.state().yaw,before);
 h.element('resume-button').emit('click');assert.equal(h.requests,2);h.lock();h.move(10000);assert.equal(h.state().yaw,before);
 h.move(10);assert.ok(Math.abs(angleDelta(h.state().yaw,before)-.026)<1e-12);
 h.window.emit('blur');assert.equal(h.state().screen,'pause');
});

test('touch look ends on capture loss or pause and ignores unrelated pointer release',()=>{
 const h=controls({coarse:true}),pad=h.element('touch-look'),yaw=h.state().yaw;
 const down={pointerId:8,clientX:100,clientY:100};pad.emit('pointerdown',down);
 pad.emit('pointerup',{pointerId:9});pad.emit('pointermove',{pointerId:8,clientX:110,clientY:100});
 assert.ok(Math.abs(angleDelta(h.state().yaw,yaw)-.0468)<1e-12);
 pad.emit('lostpointercapture',{pointerId:8});const stopped=h.state().yaw;
 pad.emit('pointermove',{pointerId:8,clientX:200,clientY:100});assert.equal(h.state().yaw,stopped);
 pad.emit('pointerdown',down);h.window.emit('keydown',{code:'Escape'});h.element('resume-button').emit('click');
 pad.emit('pointermove',{pointerId:8,clientX:300,clientY:100});assert.equal(h.state().yaw,stopped);
});

test('arrow turning and finite sensitivity survive pause and 360 degree crossings',()=>{
 const h=controls({lock:false}),yaw=h.state().yaw,slider=h.element('sensitivity');
 slider.value='Infinity';slider.emit('input',{target:slider});assert.equal(slider.value,1);
 h.window.emit('keydown',{code:'ArrowRight'});for(let i=1;i<=80;i++)h.frame(i*50);
 assert.ok(Math.abs(angleDelta(h.state().yaw,yaw)-angleDelta(7.4,0))<1e-9);
 h.window.emit('keydown',{code:'Escape'});const paused=h.state().yaw;h.frame(5000);assert.equal(h.state().yaw,paused);
 h.element('resume-button').emit('click');h.frame(5050);assert.equal(h.state().yaw,paused,'pause clears the held arrow');
});

test('floating joystick sprint threshold and cancellation preserve safe movement',()=>{
 const h=controls({coarse:true}),pad=h.element('touch-move');
 const drag=y=>pad.emit('pointermove',{pointerId:7,clientX:100,clientY:y});
 const move=()=>{pad.emit('pointerdown',{pointerId:7,clientX:100,clientY:200});drag(150);};
 move();assert.equal(h.state().touchSprint,true);assert.equal(pad.dataset.active,'true');
 drag(165);assert.equal(h.state().touchSprint,false);
 drag(152);assert.equal(h.state().touchSprint,true);
 h.element('touch-crouch').emit('click');drag(150);assert.equal(h.state().touchSprint,false);
 h.element('touch-crouch').emit('click');drag(150);assert.equal(h.state().touchSprint,true);
 pad.emit('pointerup',{pointerId:7});assert.equal(h.state().touchSprint,false);assert.equal(pad.dataset.active,'false');
 move();h.run('game.stamina=.01');h.frame(100);assert.equal(h.state().touchSprint,false);
 h.window.emit('blur');assert.equal(h.state().touchSprint,false);
 h.element('resume-button').emit('click');move();h.document.emit('fullscreenchange');
 assert.equal(h.state().touchSprint,false);assert.equal(Math.hypot(h.state().touchMove.forward,h.state().touchMove.strafe),0);
});

test('mobile resources hide after settling and stay visible when low; objectives follow progress',()=>{
 const h=controls({coarse:true});h.run('game.flashlight=false;game.battery=50;updateHUD();game.battery=100;game.stamina=100;updateHUD()');
 assert.equal(h.document.body.dataset.batteryVisible,'true');
 h.frame(4000);assert.equal(h.document.body.dataset.batteryVisible,'false');
 h.frame(6000);assert.equal(h.document.body.dataset.objectiveVisible,'false');
 h.run('game.battery=10;game.stamina=10;game.fuses=1;updateHUD()');
 assert.equal(h.document.body.dataset.batteryVisible,'true');assert.equal(h.document.body.dataset.staminaVisible,'true');assert.equal(h.document.body.dataset.objectiveVisible,'true');
 h.run('game.flashlight=true;updateHUD()');assert.equal(h.element('touch-interact').hidden,true);
});

test('two touch pointers move and look independently with a radial dead zone and clamped diagonals',()=>{
 const h=controls({coarse:true}),move=h.element('touch-move'),look=h.element('touch-look');
 move.emit('pointerdown',{pointerId:1,clientX:65,clientY:64});assert.equal(Math.hypot(h.state().touchMove.forward,h.state().touchMove.strafe),0);
 move.emit('pointermove',{pointerId:1,clientX:120,clientY:8});
 assert.ok(Math.abs(Math.hypot(h.state().touchMove.forward,h.state().touchMove.strafe)-1)<1e-12);
 assert.ok(h.element('touch-move-thumb').style.transform.includes('translate('));
 const yaw=h.state().yaw;look.emit('pointerdown',{pointerId:2,clientX:220,clientY:180});
 look.emit('pointermove',{pointerId:2,clientX:240,clientY:170});assert.ok(h.state().yaw!==yaw);assert.ok(h.state().pitch>0);
 const vector=h.state().touchMove;look.emit('pointerup',{pointerId:3});h.frame(100);
 assert.ok(h.state().elapsed>0);assert.equal(h.requests,0,'touch never requests pointer lock');
 move.emit('pointerup',{pointerId:2});assert.deepEqual(h.state().touchMove,vector);
 look.emit('pointercancel',{pointerId:2});const after=h.state().yaw;
 look.emit('pointermove',{pointerId:2,clientX:300,clientY:180});assert.equal(h.state().yaw,after);
 move.emit('pointercancel',{pointerId:1});assert.equal(Math.hypot(h.state().touchMove.forward,h.state().touchMove.strafe),0);
});

test('touch camera clamps pitch, reverses immediately, and keeps repeated full turns continuous',()=>{
 const h=controls({coarse:true}),pad=h.element('touch-look');pad.emit('pointerdown',{pointerId:2,clientX:200,clientY:100});
 let x=200,y=100;const start=h.state().yaw;
 for(let i=0;i<300;i++)pad.emit('pointermove',{pointerId:2,clientX:x+=10,clientY:y+=10});
 assert.ok(Math.abs(angleDelta(h.state().yaw,start)-angleDelta(300*10*1.8*.0026,0))<1e-10);
 assert.equal(h.state().pitch,-PITCH_LIMIT);
 pad.emit('pointermove',{pointerId:2,clientX:x,clientY:y-=10});assert.ok(h.state().pitch>-PITCH_LIMIT);
 h.window.emit('orientationchange');const stopped=h.state().yaw;pad.emit('pointermove',{pointerId:2,clientX:x+50,clientY:y});assert.equal(h.state().yaw,stopped);
});

test('action buttons do not move or turn the player and touch cancellation does not leave stale movement',()=>{
 const h=controls({coarse:true}),before=h.state();
 for(const id of ['touch-interact','touch-light','touch-crouch'])h.element(id).emit('click');
 assert.equal(h.state().yaw,before.yaw);assert.equal(h.state().x,before.x);assert.equal(h.state().y,before.y);
 const pad=h.element('touch-move');pad.emit('pointerdown',{pointerId:5,clientX:64,clientY:0});
 h.document.hidden=true;h.document.emit('visibilitychange');assert.equal(h.state().screen,'pause');
 h.document.hidden=false;h.document.emit('visibilitychange');h.element('resume-button').emit('click');const at=h.state();h.frame(100);
 assert.equal(h.state().x,at.x);assert.equal(h.state().y,at.y);
 pad.emit('pointermove',{pointerId:5,clientX:0,clientY:0});assert.equal(Math.hypot(h.state().touchMove.forward,h.state().touchMove.strafe),0);
});

test('125–2000 Hz mouse input preserves turn distance at 30, 60 and 144 FPS',()=>{
 for(const hz of [125,500,1000,2000])for(const fps of [30,60,144])for(const sensitivity of [.6,1,2]){
  const h=controls();h.lock();const slider=h.element('sensitivity');slider.value=String(sensitivity);slider.emit('input',{target:slider});
  const start=h.state().yaw;let nextFrame=1000/fps;
  for(let packet=1;packet<=hz*2;packet++){
   // Same physical motion over two seconds, independently of polling rate.
   const time=packet*1000/hz;
   h.move(3600/hz,packet<=hz?120/hz:-120/hz,time);
   if(time>=nextFrame){h.frame(time);nextFrame+=1000/fps;}
  }
  assert.ok(Math.abs(angleDelta(h.state().yaw,start)-angleDelta(7200*.0026*sensitivity,0))<1e-9,`${hz} Hz / ${fps} FPS / ${sensitivity}`);
  assert.ok(Math.abs(h.state().pitch)<1e-10);
 }
});

test('2000 Hz bursts avoid layout reads and keep pitch reversals and pause safe',()=>{
 const h=controls();h.lock();let reads=0;
 for(const key of ['clientWidth','clientHeight'])Object.defineProperty(h.canvas,key,{get(){reads++;return 1280;},configurable:true});
 for(let i=0;i<2000;i++)h.move(.5,2);
 assert.equal(reads,0,'movement events must not query layout');assert.equal(h.state().pitch,-PITCH_LIMIT);
 h.move(.5,-10);assert.ok(Math.abs(h.state().pitch-(-PITCH_LIMIT+.02))<1e-12,'reversing at the pitch limit responds immediately');
 const before=h.state().yaw;h.window.emit('blur');
 for(let i=0;i<2000;i++)h.move(.5,2);assert.equal(h.state().yaw,before);
 h.element('resume-button').emit('click');h.lock();h.frame(100);assert.equal(h.state().yaw,before,'no stale input after resume');
 h.window.emit('resize');assert.equal(reads,2,'resize refreshes the jump guard once');
});

test('coalesced locked packets and 2000 Hz drag input do not lose displacement',()=>{
 const h=controls();h.lock();const start=h.state().yaw;
 for(let i=0;i<20;i++)h.move(100,0);
 assert.ok(Math.abs(angleDelta(h.state().yaw,start)-angleDelta(2000*.0026,0))<1e-10);
 const drag=controls({lock:false}),before=drag.state().yaw;
 drag.canvas.emit('pointerdown',{pointerType:'mouse',button:0,pointerId:1,clientX:0,clientY:0});
 for(let i=1;i<=2000;i++)drag.document.emit('mousemove',{buttons:1,clientX:i*.25,clientY:0});
 assert.ok(Math.abs(angleDelta(drag.state().yaw,before)-1.3)<1e-10);
});

test('locked cursor recentering rebases without a camera flick and preserves physical motion',()=>{
 const h=controls();
 h.document.emit('mousemove',{clientX:100,clientY:100});h.lock();const start=h.state();
 h.document.emit('mousemove',{clientX:640,clientY:360,movementX:540,movementY:260,timeStamp:1});
 assert.deepEqual(h.state(),start);
 h.document.emit('mousemove',{clientX:640,clientY:360,movementX:800,movementY:0,timeStamp:17});
 assert.ok(Math.abs(angleDelta(h.state().yaw,start.yaw)-2.08)<1e-12);
 h.canvas.emit('pointerdown',{pointerType:'mouse',button:0,pointerId:9,clientX:640,clientY:360});
 assert.equal(h.canvas.captures.length,0,'locked clicks must not engage drag capture');
 const before=h.state();h.document.emit('mousemove',{clientX:300,clientY:200,movementX:-340,movementY:-160});assert.deepEqual(h.state(),before);
 h.document.emit('mousemove',{clientX:300,clientY:200,movementX:10,movementY:0});assert.ok(Math.abs(angleDelta(h.state().yaw,before.yaw)-.026)<1e-12);
});

test('active rendering stays at or below 60 FPS on fast displays even when every frame is dirty',()=>{
 for(const hz of [60,120,144,240]){
  const h=controls();
  for(let n=1;n<=hz*2;n++){h.window.emit('resize');h.frame(n*1000/hz);}
  assert.ok(h.renders>=110&&h.renders<=120,`${hz} Hz: ${h.renders} renders in two seconds`);
 }
});


test('return-to-menu confirmation preserves progress on cancel and discards it only on confirm',()=>{
 const h=controls();h.run("game.fuses=2;game.battery=35;game.stamina=40;game.readNotes.add('note-booth');fieldOfView=110");
 h.window.emit('keydown',{code:'KeyW'});h.window.emit('keydown',{code:'Escape'});
 const saved=h.state();h.element('pause-menu-button').emit('click');assert.equal(h.state().screen,'confirm-menu');
 h.frame(500);assert.equal(h.state().stamina,saved.stamina);assert.equal(h.state().elapsed,saved.elapsed);
 h.element('cancel-menu').emit('click');assert.equal(h.state().screen,'pause');assert.equal(h.state().fuses,2);
 h.element('pause-menu-button').emit('click');h.window.emit('keydown',{code:'Escape'});assert.equal(h.state().screen,'pause');
 h.element('resume-button').emit('click');const stopped=h.state();h.frame(600);assert.equal(h.state().y,stopped.y,'cancel must not restore stale keys');
 h.window.emit('keydown',{code:'Escape'});h.element('pause-menu-button').emit('click');h.element('confirm-menu-button').emit('click');
 assert.equal(h.state().screen,'menu');assert.equal(h.state().fuses,0);assert.equal(h.state().stamina,100);assert.equal(h.state().battery,100);
 assert.equal(h.run('game.readNotes.size'),0);assert.equal(h.run('fieldOfView'),110);
 assert.equal(h.element('hud').hidden,true);assert.equal(h.element('confirm-menu').hidden,true);
 h.element('start-button').emit('click');assert.equal(h.state().screen,'intro');assert.equal(h.state().elapsed,0);
});

test('pending death cannot overwrite menu confirmation or a completed return to title',()=>{
 const h=controls({coarse:true});h.run('game.phase="dead";game.events.push({type:"dead"});handleEvents()');assert.ok(h.state().endingAt>0);
 h.element('touch-pause').emit('click');h.element('pause-menu-button').emit('click');h.frame(2000);assert.equal(h.state().screen,'confirm-menu');
 h.element('confirm-menu-button').emit('click');h.frame(3000);assert.equal(h.state().screen,'menu');assert.equal(h.state().endingAt,0);
 h.run('game.phase="won";finish()');h.element('ending-menu-button').emit('click');assert.equal(h.state().screen,'menu');
});

test('menu, intro, pause, notes, confirmation and endings never regenerate or drain gameplay stamina',()=>{
 const h=controls();h.run('game.stamina=37');
 h.window.emit('keydown',{code:'Escape'});h.frame(100);assert.equal(h.state().stamina,37);
 h.element('pause-menu-button').emit('click');h.frame(200);assert.equal(h.state().stamina,37);
 h.element('cancel-menu').emit('click');h.element('resume-button').emit('click');
 h.run('openNote({title:"QA",text:"Pause fixture"})');h.frame(300);assert.equal(h.state().stamina,37);
 h.run('game.phase="won";finish()');h.frame(400);assert.equal(h.state().stamina,37);
 h.element('ending-menu-button').emit('click');h.run('game.stamina=37');h.frame(500);assert.equal(h.state().stamina,37);
 h.element('start-button').emit('click');h.run('game.stamina=37');h.frame(600);assert.equal(h.state().stamina,37);
});

test('fullscreen handles entry, orientation failure, external exit and unavailable APIs',async()=>{
 const h=controls({coarse:true});let locked=0;
 h.window.screen={orientation:{lock:async()=>{locked++;throw Error('unsupported orientation');}}};
 h.document.documentElement.requestFullscreen=async()=>{h.document.fullscreenElement=h.document.documentElement;h.document.emit('fullscreenchange');};
 await h.run('toggleFullscreen()');assert.equal(locked,1);assert.equal(h.element('pause-fullscreen').textContent,'EXIT FULLSCREEN');
 h.document.exitFullscreen=async()=>{h.document.fullscreenElement=null;h.document.emit('fullscreenchange');};
 await h.run('toggleFullscreen()');assert.equal(h.element('pause-fullscreen').textContent,'ENTER FULLSCREEN');
 h.document.documentElement.requestFullscreen=async()=>{throw Error('denied');};
 await h.run('toggleFullscreen()');assert.match(h.element('display-status').textContent,/denied/);assert.equal(h.state().screen,'playing');
 delete h.document.documentElement.requestFullscreen;await h.run('toggleFullscreen()');assert.equal(h.element('fullscreen-help').hidden,false);
});

test('non-primary fingers activate actions while joystick sprint and look remain held',()=>{
 const h=controls({coarse:true}),move=h.element('touch-move'),look=h.element('touch-look');
 move.emit('pointerdown',{pointerId:1,clientX:100,clientY:200});move.emit('pointermove',{pointerId:1,clientX:100,clientY:175});
 look.emit('pointerdown',{pointerId:2,clientX:250,clientY:200});
 const finger={pointerId:3,pointerType:'touch',isPrimary:false};
 move.emit('pointermove',{pointerId:1,clientX:100,clientY:150});assert.equal(h.state().touchSprint,true);
 const light=h.run('game.flashlight');h.element('touch-light').emit('pointerdown',finger);assert.equal(h.run('game.flashlight'),!light);
 h.element('touch-light').emit('click',{detail:1});assert.equal(h.run('game.flashlight'),!light,'compatibility click must not toggle twice');
 const yaw=h.state().yaw;look.emit('pointermove',{pointerId:2,clientX:270,clientY:200});assert.notEqual(h.state().yaw,yaw);
 assert.ok(h.state().touchMove.forward>0);
 h.element('touch-crouch').emit('pointerdown',finger);assert.equal(h.state().touchCrouch,true);assert.equal(h.state().touchSprint,false);
 h.element('touch-pause').emit('pointerdown',finger);assert.equal(h.state().screen,'pause');assert.equal(h.state().touchMove.forward,0);
});

test('default FOV is 100 and run feedback follows actual sprint and exhaustion',()=>{
 const h=controls({coarse:true});assert.equal(h.run('fieldOfView'),100);
 h.run('touchSprint=true;game.sprinting=true;updateHUD()');assert.equal(h.element('touch-stick').dataset.sprinting,'true');
 h.run('game.sprintExhausted=true;updateHUD()');assert.equal(h.element('touch-stick').dataset.exhausted,'true');assert.equal(h.element('touch-stick').dataset.sprinting,'false');
 h.run('game.sprintExhausted=false;resetTouchSprint()');assert.equal(h.element('touch-stick').dataset.exhausted,'false');
});
test('WebKit fullscreen and standalone app mode synchronize controls',async()=>{
 const h=controls();h.document.documentElement.webkitRequestFullscreen=async()=>{h.document.webkitFullscreenElement=h.document.documentElement;};
 h.document.webkitExitFullscreen=async()=>{h.document.webkitFullscreenElement=null;};
 await h.run('toggleFullscreen()');assert.equal(h.element('pause-fullscreen').textContent,'EXIT FULLSCREEN');
 await h.run('toggleFullscreen()');assert.equal(h.element('pause-fullscreen').textContent,'ENTER FULLSCREEN');
 h.window.navigator={standalone:true};h.run('syncFullscreen()');assert.equal(h.element('fullscreen-button').textContent,'APP MODE');assert.equal(h.element('fullscreen-button').disabled,true);
});

test('reset screen restores viewport and preserves paused game progress and FOV',async()=>{
 const h=controls({coarse:true});h.element('touch-pause').emit('click');h.run('game.fuses=2;game.battery=42;fieldOfView=110');
 const viewport=h.element('game-viewport');viewport.content='width=device-width, initial-scale=1.0, viewport-fit=cover';
 const before=h.state(),original=viewport.content;const reset=h.run('resetMobileScreen()');
 assert.match(viewport.content,/maximum-scale=1/);assert.equal(h.element('reset-screen').disabled,true);
 await reset;assert.equal(viewport.content,original);assert.equal(h.element('reset-screen').disabled,false);
 assert.deepEqual(h.state(),before);assert.equal(h.run('fieldOfView'),110);
});


test('joystick outer ten percent is precise and exhaustion requires leaving the edge',()=>{
 const h=controls({coarse:true}),pad=h.element('touch-move');
 pad.emit('pointerdown',{pointerId:9,clientX:100,clientY:200});
 const move=distance=>pad.emit('pointermove',{pointerId:9,clientX:100,clientY:200-distance});
 move(47.51);assert.equal(h.state().touchSprint,false);move(47.53);assert.equal(h.state().touchSprint,true);
 h.run('game.sprintExhausted=true;game.stamina=30;game.events.push({type:"exhausted"});handleEvents()');
 move(52.8);assert.equal(h.state().touchSprint,false);move(40);move(52.8);assert.equal(h.state().touchSprint,true);
 h.window.emit('pagehide');assert.equal(h.state().touchMove.forward,0);assert.equal(h.state().touchSprint,false);
});

test('a locker is entered and left with E, fixes the camera and keeps the flashlight off',()=>{
 const h=controls();h.lock();h.run("{const l=game.objects.find(o=>o.id==='locker-concourse');Object.assign(game.player,{...l.stand,yaw:Math.PI/2,pitch:0});updateHUD();}");
 assert.equal(h.element('prompt').textContent,'[ E ]  Hide · Locker');
 h.window.emit('keydown',{code:'KeyE'});h.frame(200);
 assert.equal(h.document.body.dataset.hiding,'true');assert.equal(h.element('prompt').textContent,'[ E ]  Leave · Locker');
 const before=h.state();h.window.emit('keydown',{code:'KeyW'});h.window.emit('keydown',{code:'ShiftLeft'});h.window.emit('keydown',{code:'KeyF'});
 for(let i=0;i<20;i++)h.move(200);h.frame(300);
 assert.deepEqual([h.state().x,h.state().y],[before.x,before.y]);assert.equal(h.run('game.flashlight'),false);
 assert.ok(Math.abs(angleDelta(h.state().yaw,-Math.PI/2))<1e-9,'the mouse cannot turn the view');assert.equal(h.state().pitch,0);
 h.window.emit('keydown',{code:'Escape'});h.frame(400);assert.equal(h.state().screen,'pause');assert.equal(h.document.body.dataset.hiding,'true','pausing does not open the door');
 h.element('resume-button').emit('click');h.window.emit('keydown',{code:'KeyE',repeat:true});assert.ok(h.run('game.hiding'),'a held key cannot bounce the door');
 h.window.emit('keydown',{code:'KeyE'});h.frame(500);
 assert.equal(h.document.body.dataset.hiding,'false');assert.equal(h.run('game.hiding'),null);
});

test('touch players get HIDE and LEAVE labels, and restarting clears the locker view',()=>{
 const h=controls({coarse:true});h.run("{const l=game.objects.find(o=>o.id==='locker-concourse');Object.assign(game.player,{...l.stand,yaw:Math.PI/2,pitch:0});updateHUD();}");
 const use=h.element('touch-interact');assert.equal(use.hidden,false);assert.equal(use.textContent,'HIDE');
 use.emit('pointerdown',{pointerType:'touch',pointerId:3});assert.equal(use.textContent,'LEAVE');h.frame(200);assert.equal(h.document.body.dataset.hiding,'true');
 h.element('touch-pause').emit('click',{detail:0});h.element('restart-button').emit('click');h.frame(300);assert.equal(h.document.body.dataset.hiding,'false');
 h.element('intro-skip').emit('click');assert.equal(h.run('game.hiding'),null);
 h.run("{const l=game.objects.find(o=>o.id==='lure-ticket-machine');Object.assign(game.player,{...l.stand,yaw:0,pitch:0});updateHUD();}");
 assert.equal(use.textContent,'USE');assert.equal(h.element('prompt').textContent,'Set off alarm · Ticket machine');
});

test('the touch button names its action, and a low battery points at the spare',()=>{
 const h=controls({coarse:true}),verb=target=>h.run(`touchVerb(${JSON.stringify(target)})`);
 for(const type of ['fuse','battery','tape'])assert.equal(verb({type}),'TAKE');
 assert.equal(verb({type:'note'}),'READ');assert.equal(verb({type:'note',audioText:'x'}),'LISTEN');
 assert.equal(verb({type:'lever'}),'PULL');assert.equal(verb({type:'exit'}),'USE');assert.equal(verb({type:'generator'}),'USE');assert.equal(verb(null),'USE');
 const reload=h.element('touch-reload');h.run('game.battery=15;game.spareBatteries=0;updateHUD()');
 assert.equal(reload.dataset.state,'empty');assert.equal(h.document.body.dataset.batteryLow,'true');
 h.run('game.spareBatteries=1;updateHUD()');assert.equal(reload.dataset.state,'ready');assert.equal(h.element('spare-batteries').textContent,'SPARES 1');
 h.run('game.battery=80;updateHUD()');assert.equal(reload.dataset.state,'');assert.equal(h.document.body.dataset.batteryLow,'false');
 const desk=controls();desk.run('game.battery=15;game.spareBatteries=1;updateHUD()');assert.equal(desk.element('spare-batteries').textContent,'SPARES 1 · PRESS R');
});

test('pause lists each step with its state, and sliders show their value',()=>{
 const h=controls();h.run('game.fuses=3;game.installed=true;pause()');
 const states=[...h.element('pause-progress').innerHTML.matchAll(/data-state="(\w+)">([^<]+)<span[^>]*>([^<]+)/g)].map(m=>m.slice(1));
 assert.deepEqual(states.map(s=>s[0]),['done','done','now','later','later']);assert.deepEqual(states[2],['now','Pull generator lever',', current']);
 const set=(id,value)=>{const e=h.element(id);e.value=value;e.emit('input',{target:e});return h.element(id+'-value').textContent;};
 assert.equal(set('volume','.35'),'35%');assert.equal(h.element('volume').style.backgroundSize,'35% 4px,100% 4px');
 assert.equal(set('fov','90'),'90°');assert.equal(set('sensitivity','1.4'),'1.4×');assert.equal(set('effects-volume','0'),'0%');
});

test('a note opens at its first line and the arrow keys scroll it',()=>{
 const h=controls(),body=h.element('note-body');h.lock();Object.assign(body,{scrollTop:400,scrollHeight:900,clientHeight:300});
 h.run("openNote({title:'Log',text:'One\\n\\nTwo'})");
 assert.equal(body.scrollTop,0);assert.equal(h.element('note-more').textContent,'SCROLL DOWN FOR MORE');
 h.window.emit('keydown',{code:'ArrowDown'});assert.equal(body.scrollTop,60);h.window.emit('keydown',{code:'PageUp'});assert.equal(body.scrollTop,-180,'the browser clamps this to 0');
 body.scrollTop=600;body.emit('scroll');assert.equal(h.element('note-more').textContent,'DO NOT REMOVE FROM STATION');
 h.window.emit('keydown',{code:'KeyE'});assert.equal(h.state().screen,'playing');
});

test('the standing tip stays quiet when it would only repeat the objective',()=>{
 const h=controls(),repeats=()=>{h.run('noticeUntil=0;updatePlayerTip()');return h.document.body.dataset.tipRepeats;};
 assert.equal(repeats(),'false');h.run('game.fuses=3;game.installed=game.power=true');assert.equal(repeats(),'true');
 h.run('game.tape=true');assert.equal(repeats(),'true');
});

test('no interface text is set below 11px',()=>{
 const css=readFileSync(new URL('../styles.css',import.meta.url),'utf8');
 const sizes=[...css.matchAll(/font(?:-size)?:[^;}]*?([\d.]+)px/g)].map(m=>Number(m[1]));
 assert.ok(sizes.length>40);assert.ok(Math.min(...sizes)>=11,`smallest is ${Math.min(...sizes)}px`);
});
