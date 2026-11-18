import test from 'node:test';
import assert from 'node:assert/strict';
import {WORLD,findPath,canOccupy,bodyClearPath} from '../world.js';
import {createGame,updateGame} from '../simulation.js';
import {monsterShadowAt,StationRenderer} from '../renderer.js';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{createCanvas}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');
const canvas=()=>{const c=createCanvas(320,200);Object.defineProperties(c,{clientWidth:{value:320},clientHeight:{value:200}});return c;};

test('monster navigation uses its complete footprint through every patrol connection',()=>{
 const r=WORLD.enemyPhysics.radius,points=[{x:8.5,y:12.5},{x:14.5,y:5.5},{x:19.5,y:10.5},{x:14.5,y:19.5},{x:9.5,y:22.5},{x:14.5,y:12.5}];
 for(const p of points){const path=findPath(WORLD.enemySpawn,p,r);assert.ok(path.length>0);for(let i=0;i<path.length;i++){assert.ok(canOccupy(path[i].x,path[i].y,r));if(i)assert.ok(bodyClearPath(path[i-1],path[i],r));}}
 const narrow={x:14.95,y:23.95};assert.ok(canOccupy(narrow.x,narrow.y,.18));assert.equal(canOccupy(narrow.x,narrow.y,r),false);
 assert.ok(findPath(WORLD.enemySpawn,narrow,.18).length>0);assert.deepEqual(findPath(WORLD.enemySpawn,narrow,r),[]);
 assert.ok(findPath(WORLD.enemySpawn,narrow,.18).length>0,'radius caches must stay independent');
});

test('monster accelerates, stays grounded, and advances gait only for travelled distance',()=>{
 const g=createGame();g.elapsed=30;Object.assign(g.player,{x:14.5,y:24.5});Object.assign(g.enemy,{x:14.5,y:20.5,yaw:Math.PI/2,z:.4,vz:0});
 const x=g.enemy.x,y=g.enemy.y;updateGame(g,1/60,{});
 assert.ok(Math.hypot(g.enemy.vx,g.enemy.vy)<=WORLD.enemyPhysics.acceleration/60+1e-8);
 assert.ok(g.enemy.z<.4&&!g.enemy.grounded);
 const d=Math.hypot(g.enemy.x-x,g.enemy.y-y);assert.ok(Math.abs(g.enemy.walkCycle-d*Math.PI*2/WORLD.enemyPhysics.strideDistance)<1e-8);
 updateGame(g,.3,{});assert.equal(g.enemy.z,0);assert.equal(g.enemy.vz,0);assert.equal(g.enemy.grounded,true);
 const snapshot=JSON.stringify(g.enemy);g.phase='pause';updateGame(g,2,{});assert.equal(JSON.stringify(g.enemy),snapshot);
});

test('a chasing monster brakes sideways drift before accelerating along its route',()=>{
 const g=createGame(),dt=1/60;g.elapsed=30;
 Object.assign(g.player,{x:14.5,y:24.5});
 Object.assign(g.enemy,{x:14.5,y:20.5,yaw:Math.PI/2,vx:1,vy:0,state:'chase',alert:1});
 updateGame(g,dt,{});
 assert.ok(Math.abs(g.enemy.vx-(1-WORLD.enemyPhysics.braking*dt))<1e-6);
 assert.ok(Math.abs(g.enemy.vy)<1e-6);
 updateGame(g,.35,{});assert.ok(g.enemy.vy>.1);
});

test('the moving monster cannot overlap the player or tunnel through a thin obstacle',()=>{
 const g=createGame();g.elapsed=30;Object.assign(g.enemy,{x:14.5,y:22.5,yaw:Math.PI/2});Object.assign(g.player,{x:14.5,y:23.5});
 updateGame(g,2,{});assert.equal(g.phase,'dead');assert.ok(Math.hypot(g.enemy.x-g.player.x,g.enemy.y-g.player.y)>=WORLD.enemyPhysics.radius+.18-1e-8);
 const box={id:'physics-test',type:'crate',x1:14.1,x2:14.9,y1:21.10,y2:21.12,solid:true};WORLD.geometry.push(box);
 try{const b=createGame();b.elapsed=30;Object.assign(b.enemy,{x:14.5,y:20.5,yaw:Math.PI/2,vx:0,vy:12});Object.assign(b.player,{x:14.5,y:24.5});updateGame(b,.25,{});assert.ok(b.enemy.y<=20.70);assert.ok(canOccupy(b.enemy.x,b.enemy.y,WORLD.enemyPhysics.radius));}finally{WORLD.geometry.pop();}
});

test('a monster patrol remains mobile around station corners for an extended simulation',()=>{
 const g=createGame();g.elapsed=30;g.flashlight=false;Object.assign(g.player,{x:3.5,y:45.5});const visited=new Set();
 for(let i=0;i<1600;i++){updateGame(g,.1,{crouch:true});assert.ok(canOccupy(g.enemy.x,g.enemy.y,WORLD.enemyPhysics.radius));visited.add(g.enemy.patrolIndex);}
 assert.equal(g.phase,'playing');assert.equal(visited.size,6);assert.ok(g.enemy.distanceTravelled>50);
});

test('contact and cast shadows follow the body and light in world space',()=>{
 const s={x:0,y:2,z:0,radius:.4,height:1.8,lx:0,ly:0,eye:1.5,cy:0,sy:1};
 assert.ok(monsterShadowAt(s,0,2)<.5);assert.equal(monsterShadowAt(s,1,2),1);
 assert.equal(monsterShadowAt({...s,z:.2},0,2),1,'an airborne body has no ground contact shade');
 assert.ok(monsterShadowAt(s,0,4,0,true)<.2);assert.equal(monsterShadowAt(s,0,1,0,true),1);assert.equal(monsterShadowAt(s,2,4,0,true),1);
 assert.ok(monsterShadowAt({...s,lx:2,ly:2},-2,2,0,true)<.2);assert.equal(monsterShadowAt(null,0,2),1);
});

test('blood stains and the irregular booth pool have real opaque texture pixels without a collider',()=>{
 const previous=globalThis.document;globalThis.document={createElement:canvas};
 try{const r=new StationRenderer(canvas());for(const type of ['corpse-cloth','corpse-head','corpse-skin','guard-blood']){const pixels=r.surfaces.get(type+'-front').data;let blood=0;for(let i=0;i<pixels.length;i+=4)if(pixels[i]>pixels[i+1]*1.5&&pixels[i]>pixels[i+2]*1.5)blood++;assert.ok(blood>500,type);}
 const proxy=WORLD.geometry.find(b=>b.id==='guard-blood');assert.equal(proxy.solid,false);assert.equal(proxy.render,false);
 const pool=WORLD.meshes.find(m=>m.id==='guard-blood-pool');assert.equal(pool.faces.length,24);assert.ok(pool.faces.flat().every(v=>v.z===.014));
 }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
});
