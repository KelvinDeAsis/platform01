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
 setPointerCapture(id){this.captures.push(id);}setAttribute(){}focus(){}
}
function controls({lock=true,coarse=false}={}){
 const elements=new Map(),element=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id);};
 const window=new Element(),document=new Element(),canvas=element('scene');let clock=0,frame,requests=0,releases=0,renders=0;
 canvas.clientWidth=1280;canvas.clientHeight=720;
 document.body={dataset:{}};document.getElementById=id=>ids.has(id)?element(id):null;
 document.querySelector=()=>element('brand');document.documentElement=new Element();
 document.exitPointerLock=()=>{releases++;document.pointerLockElement=null;};
 if(lock)canvas.requestPointerLock=()=>{requests++;return undefined;};
 const context={WORLD,createGame,updateGame,interact,getTarget,drainEvents,applyLook,document,window,
  matchMedia:()=>({matches:coarse}),localStorage:{getItem:()=>null,setItem(){}},performance:{now:()=>clock},requestAnimationFrame:fn=>frame=fn,
  StationRenderer:class{setFov(){}resize(){}render(){renders++;}trackFrameTime(){}loadCreature(){return Promise.resolve(true);}},
  HorrorAudio:class{setVolume(){}setMuted(){}setPaused(){}start(){}play(){}update(){}},console};
 vm.createContext(context);vm.runInContext(source+'\nglobalThis.state=()=>({screen,yaw:game.player.yaw,pitch:game.player.pitch,touchSprint});',context);
 element('start-button').emit('click');
 element('intro-skip').emit('click');
 return {element,document,window,canvas,get renders(){return renders;},state:()=>context.state(),lock(){document.pointerLockElement=canvas;document.emit('pointerlockchange');},
  move(dx,dy=0){document.emit('mousemove',{movementX:dx,movementY:dy});},frame(t){clock=t;frame(t);},get requests(){return requests;},get releases(){return releases;}};
}
const angleDelta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));

test('pointer-lock acquisition and later extreme coordinate discontinuities cannot snap the camera',()=>{
 const h=controls();h.lock();const yaw=h.state().yaw;
 h.move(10000,-10000);assert.equal(h.state().yaw,yaw);assert.equal(h.state().pitch,0);
 h.move(20,-10);assert.ok(Math.abs(angleDelta(h.state().yaw,yaw)-.052)<1e-12);assert.equal(h.state().pitch,.02);
 const before=h.state();h.move(10000,8000);assert.deepEqual(h.state(),before);
 h.move(-12,4);assert.ok(Math.abs(angleDelta(h.state().yaw,before.yaw)+.0312)<1e-12);
});

test('fast initial locked packets and coalesced 600 pixel drags preserve their full movement',()=>{
 const h=controls();h.canvas.clientWidth=1920;h.canvas.clientHeight=1080;h.lock();
 const start=h.state().yaw;h.move(800,0);
 assert.ok(Math.abs(angleDelta(h.state().yaw,start)-2.08)<1e-12,'a fast first packet is valid on a wide viewport');
 h.document.pointerLockElement=null;h.document.emit('pointerlockchange');h.element('resume-button').emit('click');
 h.canvas.emit('pointerdown',{pointerType:'mouse',button:0,pointerId:5,clientX:100,clientY:100});
 const before=h.state().yaw;h.document.emit('mousemove',{buttons:1,clientX:700,clientY:100});
 assert.ok(Math.abs(angleDelta(h.state().yaw,before)-1.56)<1e-12,'a coalesced sweep must not be dropped');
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

test('touch sprint belongs to one pointer and clears on capture loss or pause',()=>{
 const h=controls({coarse:true}),button=h.element('touch-run');
 const down=id=>button.emit('pointerdown',{pointerId:id,target:button});
 down(7);assert.equal(h.state().touchSprint,true);
 down(8);button.emit('pointerup',{pointerId:8});
 assert.equal(h.state().touchSprint,true,'a second finger cannot release the held sprint');
 button.emit('lostpointercapture',{pointerId:7});assert.equal(h.state().touchSprint,false);
 down(9);h.window.emit('blur');assert.equal(h.state().touchSprint,false);
 down(10);assert.equal(h.state().touchSprint,false,'inactive screens cannot arm sprint');
 h.element('resume-button').emit('click');down(11);assert.equal(h.state().touchSprint,true);
 button.emit('pointercancel',{pointerId:11});assert.equal(h.state().touchSprint,false);
});

test('125–2000 Hz mouse input preserves turn distance at 30, 60 and 144 FPS',()=>{
 for(const hz of [125,500,1000,2000])for(const fps of [30,60,144])for(const sensitivity of [.6,1,2]){
  const h=controls();h.lock();const slider=h.element('sensitivity');slider.value=String(sensitivity);slider.emit('input',{target:slider});
  const start=h.state().yaw;let nextFrame=1000/fps;
  for(let packet=1;packet<=hz*2;packet++){
   // Same physical motion over two seconds, independently of polling rate.
   h.move(3600/hz,packet<=hz?120/hz:-120/hz);
   const time=packet*1000/hz;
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
 h.document.emit('mousemove',{clientX:640,clientY:360,movementX:540,movementY:260});
 assert.deepEqual(h.state(),start);
 h.document.emit('mousemove',{clientX:640,clientY:360,movementX:800,movementY:0});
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
