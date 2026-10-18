import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import * as current from '../world.js';
import * as baseline from './world-before-round11.js';
const points=[current.WORLD.spawn,current.WORLD.enemySpawn,...current.WORLD.objects,...current.WORLD.rooms];
const routes=[];
for(const a of points)for(const b of points)routes.push([a,b]);
for(const [a,b] of routes)assert.deepEqual(current.findPath(a,b),baseline.findPath(a,b));
let seed=7;
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const segments=Array.from({length:10000},()=>[{x:random()*29,y:random()*48},{x:random()*29,y:random()*48},[0,.16,.18][Math.floor(random()*3)]]);
for(const [a,b,r] of segments)assert.equal(current.bodyClearPath(a,b,r),baseline.bodyClearPath(a,b,r));
const measure=(name,fn)=>{const values=[];for(let repeat=0;repeat<7;repeat++){const start=performance.now();fn();values.push(performance.now()-start);}values.sort((a,b)=>a-b);console.log(name,values[3].toFixed(2),'ms');};
measure('Baseline '+routes.length+' navigation searches',()=>{for(const [a,b] of routes)baseline.findPath(a,b);});
measure('Optimized '+routes.length+' navigation searches',()=>{for(const [a,b] of routes)current.findPath(a,b);});
measure('Baseline 10000 collision segments',()=>{for(const [a,b,r] of segments)baseline.bodyClearPath(a,b,r);});
measure('Optimized 10000 collision segments',()=>{for(const [a,b,r] of segments)current.bodyClearPath(a,b,r);});
console.log('Exact path parity:',routes.length,'routes; collision parity:',segments.length,'segments');

const {readFile}=await import('node:fs/promises');
const currentSimulation=await import('../simulation.js');
const baselineSource=(await readFile(new URL('./simulation-before-round11.js',import.meta.url),'utf8')).replace("'./world.js'",JSON.stringify(new URL('./world-before-round11.js',import.meta.url).href));
const baselineSimulation=await import('data:text/javascript;base64,'+Buffer.from(baselineSource).toString('base64'));
const runs=[
 {player:{x:14.5,y:15.5,yaw:0},enemy:{x:14.5,y:8.5,yaw:Math.PI/2},flashlight:true},
 {player:{x:8.5,y:12.5,yaw:2},enemy:{x:3.5,y:11.5,yaw:0},flashlight:false},
 {player:{x:6.5,y:22.5,yaw:-Math.PI/2},enemy:{x:9.5,y:22.5,yaw:Math.PI},flashlight:true},
];
const initialize=(module,scene)=>{const g=module.createGame();Object.assign(g.player,scene.player);Object.assign(g.enemy,scene.enemy);g.flashlight=scene.flashlight;g.elapsed=21;return g;};
const inputs=Array.from({length:7200},(_,i)=>({forward:i%360<180?1:0,strafe:i%480<100?.3:0,sprint:i%150<50,crouch:i%300>250,turn:i%240<70?.4:0}));
let compared=0;
for(const scene of runs){let a=initialize(currentSimulation,scene),b=initialize(baselineSimulation,scene);for(const input of inputs){currentSimulation.updateGame(a,1/60,input);baselineSimulation.updateGame(b,1/60,input);assert.deepEqual(a,b);compared++;if(a.phase!=='playing'){a=initialize(currentSimulation,scene);b=initialize(baselineSimulation,scene);}}}
const simulate=module=>{for(const scene of runs){let g=initialize(module,scene);for(const input of inputs){module.updateGame(g,1/60,input);if(g.phase!=='playing')g=initialize(module,scene);}}};
measure('Baseline 21600 active AI ticks',()=>simulate(baselineSimulation));
measure('Optimized 21600 active AI ticks',()=>simulate(currentSimulation));
console.log('Exact simulation state parity:',compared,'ticks across three scenarios');

