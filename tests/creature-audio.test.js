import test from 'node:test';
import assert from 'node:assert/strict';
import {HorrorAudio} from '../audio.js';
import {WORLD} from '../world.js';

class Param{
 constructor(value=0){this.value=value;}
 setTargetAtTime(value){this.value=value;}
 setValueAtTime(value){this.value=value;}
 linearRampToValueAtTime(value){this.value=value;}
 exponentialRampToValueAtTime(value){this.value=value;}
 cancelScheduledValues(){}
}
class Node{
 constructor(type){this.kind=type;this.connections=[];for(const p of ['gain','frequency','Q','threshold','knee','ratio','attack','release','positionX','positionY','positionZ'])this[p]=new Param();}
 connect(node){this.connections.push(node);return node;}
 disconnect(){this.disconnected=true;}
 start(){this.started=true;}
 stop(){this.stopped=true;}
}
class Context{
 constructor(){this.sampleRate=1000;this.currentTime=0;this.state='running';this.nodes=[];this.destination={};this.decodes=0;}
 node(type){const n=new Node(type);this.nodes.push(n);return n;}
 createGain(){return this.node('gain');}createPanner(){return this.node('panner');}
 createBiquadFilter(){return this.node('filter');}createDynamicsCompressor(){return this.node('compressor');}
 createOscillator(){return this.node('oscillator');}createBufferSource(){return this.node('source');}
 createBuffer(channels,length,sampleRate){const data=Array.from({length:channels},()=>new Float32Array(length));return {numberOfChannels:channels,length,sampleRate,duration:length/sampleRate,getChannelData:i=>data[i]};}
 async decodeAudioData(){this.decodes++;const b=this.createBuffer(2,1000,1000);for(let c=0;c<2;c++)for(let i=0;i<1000;i++)b.getChannelData(c)[i]=.2*Math.sin(i*.1);return b;}
 async close(){this.state='closed';}async resume(){this.state='running';}
}
function fixture(){
 const a=new HorrorAudio();a.context=new Context();a._build();a.ready=true;
 a.sampleBuffers.breath=a.context.createBuffer(1,1000,1000);a.sampleBuffers.jumpscare=a.context.createBuffer(2,2000,1000);
 a._creakClock=a._dripClock=100;
 const state={phase:'playing',elapsed:30,player:{x:14.5,y:20.5,yaw:-Math.PI/2,pitch:0},enemy:{x:14.5,y:18,z:0,state:'patrol',moving:false,grounded:true,distanceTravelled:0}};
 return {a,state};
}

test('samples decode once after start, with a mono crossfaded growl buffer',async()=>{
 const previousContext=globalThis.AudioContext,previousFetch=globalThis.fetch,urls=[];
 globalThis.AudioContext=Context;globalThis.fetch=async url=>{urls.push(url);return {ok:true,arrayBuffer:async()=>new ArrayBuffer(8)};};
 const a=new HorrorAudio();
 try{
  assert.equal(a.context,null);assert.equal(urls.length,0);
  await Promise.all([a.start(),a.start()]);await a._sampleLoad;await a.start();
  assert.equal(urls.length,3);assert.ok(urls.some(s=>s.endsWith('station-alarm.mp3')));assert.ok(urls.some(s=>s.endsWith('dragon-studio-beast-growling-463211.mp3')));
  assert.ok(urls.some(s=>s.endsWith('fuzzy-jumpscare-80560.mp3')));assert.equal(a.context.decodes,3);
  assert.equal(a.sampleBuffers.breath.numberOfChannels,1);assert.equal(a.sampleBuffers.breath.length,940);
  const samples=a.sampleBuffers.breath.getChannelData(0);
  assert.ok(Math.abs(samples[0]-samples.at(-1))<.08,'loop seam follows adjacent source samples');
  assert.ok(samples.every(Number.isFinite));assert.ok(Math.max(...samples)<=.801);
  assert.equal(a._breathVoice,null,'loading alone cannot make the monster audible');
 }finally{a.dispose();globalThis.AudioContext=previousContext;globalThis.fetch=previousFetch;}
});

test('sample load failure is contained and death retains its procedural fallback',async()=>{
 const previousFetch=globalThis.fetch;globalThis.fetch=async()=>{throw Error('unavailable');};
 const {a}=fixture();a.sampleBuffers={};
 try{await a._loadSamples();assert.deepEqual(Object.keys(a.sampleErrors).sort(),['alarm','breath','jumpscare']);a.play('death');assert.equal(a._voices.size,3);a.play('death');assert.equal(a._voices.size,3);}
 finally{a.dispose();globalThis.fetch=previousFetch;}
});

test('breathing follows the creature in full 3D when the camera turns or crouches',()=>{
 const {a,state}=fixture();a.update(state,.1);const source=a._breathVoice.source;
 assert.equal(source.loop,true);assert.equal(source.buffer,a.sampleBuffers.breath);
 assert.equal(a.breathPanner.panningModel,'HRTF');assert.equal(a.breathPanner.distanceModel,'inverse');
 assert.ok(Math.abs(a.footPanner.positionX.value)<1e-8);assert.equal(a.footPanner.positionZ.value,-2.5);
 assert.ok(a.footPanner.positionY.value<a.breathPanner.positionY.value);
 state.player.yaw=Math.PI/2;a.update(state,.1);assert.equal(a.footPanner.positionZ.value,2.5);
 state.player.yaw=0;a.update(state,.1);assert.equal(a.footPanner.positionX.value,-2.5);
 state.player.yaw=Math.PI;a.update(state,.1);assert.equal(a.footPanner.positionX.value,2.5);
 const before=a.footPanner.positionY.value;state.crouching=true;a.update(state,.1);assert.ok(a.footPanner.positionY.value>before);
 state.player.pitch=.8;a.update(state,.1);assert.notEqual(a.footPanner.positionY.value,before);
 assert.equal(a._breathVoice.source,source,'frame updates must reuse the loop');a.dispose();
});

test('steps are louder, spatialized and tied to travelled distance, never idle frames',()=>{
 const {a,state}=fixture(),hits=[];a._tone=x=>hits.push(x);a._noise=x=>hits.push(x);
 a.update(state,.1);state.enemy.moving=true;state.enemy.distanceTravelled=WORLD.enemyPhysics.strideDistance+.01;a.update(state,.1);
 assert.equal(hits.length,2);assert.ok(hits.every(x=>x.output===a.footPanner&&x.gain>=.22));
 for(let i=0;i<20;i++)a.update(state,.1);assert.equal(hits.length,2,'stationary distance must not repeat footsteps');
 state.enemy.moving=false;state.enemy.distanceTravelled+=1;a.update(state,.1);assert.equal(hits.length,2);
 state.enemy.moving=true;state.enemy.grounded=false;state.enemy.distanceTravelled+=1;a.update(state,.1);assert.equal(hits.length,2);
 state.enemy.grounded=true;state.enemy.distanceTravelled+=3;a.update(state,.1);assert.equal(hits.length,4,'a slow update cannot burst multiple missed impacts');
 a.dispose();
});

test('walls muffle creature audio and out-of-range or inactive states silence it',()=>{
 const {a,state}=fixture();a.update(state,.2);assert.equal(a.creatureFilter.frequency.value,5200);assert.equal(a.creatureBus.gain.value,1);
 state.enemy.x=10.5;state.enemy.y=18.5;a.update(state,.2);
 assert.equal(a.creatureFilter.frequency.value,650);assert.equal(a.creatureBus.gain.value,.3);
 for(const phase of ['intro','note','pause','won','dead']){
  a.update({...state,phase},.1);assert.equal(a._breathVoice,null);assert.equal(a.creatureBus.gain.value,0);
 }
 state.enemy.x=14.5;state.enemy.y=18;a.update(state,.2);assert.ok(a._breathVoice);
 a.setPaused(true);assert.equal(a._breathVoice,null);a.setPaused(false);a.update(state,.1);assert.ok(a._breathVoice);
 a.setMuted(true);assert.equal(a._breathVoice,null);a.setMuted(false);a.update(state,.1);assert.ok(a._breathVoice);
 a.setVolume(0);assert.equal(a._breathVoice,null);a.setVolume(.5);
 state.enemy.y=44;a.update(state,.1);assert.equal(a._breathVoice,null);
 state.enemy.y=18;state.enemy.state='dormant';a.update(state,.1);assert.equal(a._breathVoice,null);
 state.enemy.state='patrol';state.elapsed=10;a.update(state,.1);assert.equal(a._breathVoice,null);a.dispose();
});

test('catch plays the supplied jumpscare once and restart stops old sounds',()=>{
 const {a,state}=fixture();a.update(state,.1);const breath=a._breathVoice.source;
 a.play('death');assert.equal(breath.stopped,true);assert.equal(a._breathVoice,null);
 let samples=a.context.nodes.filter(n=>n.buffer===a.sampleBuffers.jumpscare);
 assert.equal(samples.length,1);assert.equal(samples[0].loop,false);assert.equal(samples[0].started,true);
 a.play('death');assert.equal(a.context.nodes.filter(n=>n.buffer===a.sampleBuffers.jumpscare).length,1);
 a.resetStory();assert.equal(samples[0].stopped,true);assert.equal(samples[0].disconnected,true);assert.equal(a._voices.size,0);
 a.play('death');samples=a.context.nodes.filter(n=>n.buffer===a.sampleBuffers.jumpscare);assert.equal(samples.length,2);
 a.dispose();assert.equal(a._voices.size,0);assert.equal(a.context.state,'closed');assert.ok(samples.every(n=>n.stopped));
});

test('jumpscare sample and procedural fallback are reduced by twenty percent',()=>{
 const {a}=fixture();a.play('death');
 const source=a.context.nodes.find(n=>n.buffer===a.sampleBuffers.jumpscare);
 assert.equal(source.connections[0].gain.value,.52);
 a.resetStory();a.sampleBuffers.jumpscare=null;
 const gains=[];a._tone=a._noise=options=>gains.push(options.gain);
 a.play('death');assert.deepEqual(gains,[.192,.192,.04]);a.dispose();
});
