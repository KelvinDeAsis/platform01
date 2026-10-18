import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,updateGame} from '../simulation.js';
import {WORLD} from '../world.js';
import {CREATURE_META} from '../creature-asset.js';
import {wrapYaw} from '../camera.js';

test('idle breathing advances only in active simulation, while planted feet keep their gait phase',()=>{
 const g=createGame();updateGame(g,.5,{});assert.ok(g.enemy.animationTime>.49);assert.equal(g.enemy.walkCycle,0);
 for(const phase of ['pause','dead','won']){g.phase=phase;const before=JSON.stringify(g.enemy);updateGame(g,1,{});assert.equal(JSON.stringify(g.enemy),before);}
});

test('turning creature eases travel while turning and never exceeds its angular limit',()=>{
 const make=yaw=>{const g=createGame();g.elapsed=30;Object.assign(g.player,{x:14.5,y:24.5});Object.assign(g.enemy,{x:14.5,y:20.5,yaw,state:'chase',lastKnown:{x:14.5,y:24.5},lastSeen:{x:14.5,y:24.5},searchTimer:2.7,alert:1});return g;};
 const forward=make(Math.PI/2),reverse=make(-Math.PI/2);
 let last=reverse.enemy.yaw;
 for(let i=0;i<24;i++){
  updateGame(forward,1/60,{});updateGame(reverse,1/60,{});
  assert.ok(Math.abs(wrapYaw(reverse.enemy.yaw-last))<=WORLD.enemyPhysics.turnRate/60+1e-8);last=reverse.enemy.yaw;
 }
 assert.ok(reverse.enemy.distanceTravelled<forward.enemy.distanceTravelled*.55,'turn-in-place must limit sideways skating');
 assert.ok(reverse.enemy.distanceTravelled>0,'omnidirectional steering must remain mobile');
});

test('baked stride and simulation cadence agree with authored stance travel',()=>{
 assert.equal(WORLD.enemyPhysics.strideDistance,CREATURE_META.strideDistance);
 // GLB stance moves 0.52 model metres over 62% of a cycle; 3.5 model metres
 // cover the world quad. Cadence must cancel the baked planted-foot travel.
 assert.ok(Math.abs(CREATURE_META.strideDistance-(.52/.62)*(CREATURE_META.worldHeight/3.5))<.005);
});
