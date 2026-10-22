import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,updateGame} from '../simulation.js';
import {HorrorAudio} from '../audio.js';
import {WORLD} from '../world.js';
test('pursuit overtakes walking but remains slower than sprinting; fear fades after loss',()=>{
 const g=createGame();g.elapsed=30;Object.assign(g.player,{x:14.5,y:24.5});Object.assign(g.enemy,{x:14.5,y:20.5,yaw:Math.PI/2});
 for(let i=0;i<45;i++)updateGame(g,1/60,{});
 assert.equal(g.enemy.state,'chase');assert.ok(Math.hypot(g.enemy.vx,g.enemy.vy)>1.85);assert.ok(Math.hypot(g.enemy.vx,g.enemy.vy)<3.3);assert.ok(g.chaseIntensity>.8);
 const before=g.chaseIntensity;Object.assign(g.player,{x:25.5,y:6.4});g.enemy.state='patrol';g.enemy.memory=0;g.enemy.alert=0;
 updateGame(g,.1,{});assert.ok(g.chaseIntensity<before);assert.ok(g.chaseIntensity>before*.9);
});
test('chase percussion fades with intensity, stops at zero and respects pause',()=>{
 const a=new HorrorAudio(),sounds=[];a.ready=true;a.context={state:'running',currentTime:0};a.droneGain=a.airGain={gain:{setTargetAtTime(){}}};a._tone=x=>sounds.push(x);a._noise=x=>sounds.push(x);a._creakClock=a._dripClock=100;
 for(let i=0;i<4;i++)a.update({phase:'playing',chaseIntensity:1},.1);
 assert.equal(sounds.length,3);const loud=sounds[0].gain;sounds.length=0;
 for(let i=0;i<4;i++)a.update({phase:'playing',chaseIntensity:.25},.1);
 assert.ok(sounds[0].gain<loud);sounds.length=0;
 for(let i=0;i<10;i++)a.update({phase:'playing',chaseIntensity:0},.1);
 assert.equal(sounds.length,0);a.paused=true;a.update({phase:'playing',chaseIntensity:1},.1);assert.equal(sounds.length,0);
});
test('attendant has relaxed hands and no projecting pointing finger',()=>{
 assert.ok(!WORLD.meshes.some(m=>m.id==='body-pointing-finger'));
 const hand=WORLD.meshes.find(m=>m.id==='body-hand-1');assert.ok(hand);assert.ok(hand.faces.flat().every(p=>p.z<1&&p.x<9.5));
});

test('fully powered pursuit reaches the increased speed while staying below sprint speed',()=>{
 const g=createGame();g.elapsed=30;g.fuses=3;
 Object.assign(g.player,{x:14.5,y:24.5});Object.assign(g.enemy,{x:14.5,y:18.5,yaw:Math.PI/2,alert:1});
 for(let i=0;i<78;i++)updateGame(g,1/60,{});
 const speed=Math.hypot(g.enemy.vx,g.enemy.vy);
 assert.ok(speed>3.2&&speed<3.3);assert.equal(g.enemy.searchTimer,4);
 assert.ok(g.enemy.pathTimer<=.3);
});
test('walking beyond the old hearing range starts a bounded, approximate investigation through walls',()=>{
 const g=createGame();g.elapsed=30;g.flashlight=false;
 Object.assign(g.player,{x:15,y:14.5,yaw:Math.PI/2});Object.assign(g.enemy,{x:10.5,y:14.5,yaw:Math.PI});
 updateGame(g,1/60,{forward:1});
 assert.equal(g.enemy.state,'investigate');assert.equal(g.enemy.investigationTimer,2.5);
 assert.equal(g.enemy.lastSeen,null);assert.notDeepEqual(g.enemy.investigateTarget,{x:g.player.x,y:g.player.y});
});
