// Native simulation/render soak. No browser, real audio, or physical input claims.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createGame,updateGame,drainEvents} from '../simulation.js';
import {canOccupy} from '../world.js';
import {StationRenderer} from '../renderer.js';
import {CREATURE_ATLAS} from '../creature-asset.js';
import {TORCH_ASSET} from '../torch-asset.js';
const require=createRequire(import.meta.url);
const {createCanvas,loadImage}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');
const canvas=(w=640,h=400)=>{const c=createCanvas(w,h);Object.defineProperties(c,{clientWidth:{value:w},clientHeight:{value:h}});return c;};
globalThis.document={createElement:()=>canvas(1,1)};
let seed=1701;
const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
let g=createGame(),deaths=0,activeSeconds=0;
const steps=108000,dt=1/30;
let input={};
for(let i=0;i<steps;i++){
 if(i%30===0)input={forward:random()*2-1,strafe:random()*2-1,turn:random()*2-1,sprint:random()>.4,crouch:random()>.8};
 updateGame(g,dt,input);drainEvents(g);activeSeconds+=dt;
 for(const v of [g.player.x,g.player.y,g.player.yaw,g.enemy.x,g.enemy.y,g.enemy.yaw,g.battery,g.chaseIntensity])assert.ok(Number.isFinite(v));
 assert.ok(canOccupy(g.player.x,g.player.y,.18),'player penetrated scenery');
 assert.ok(g.battery>=0&&g.battery<=100);
 if(g.phase==='dead'){deaths++;g=createGame();}
}
console.log(`Simulation passed: ${steps} updates, ${Math.round(activeSeconds)} simulated seconds, ${deaths} death/restarts`);
const r=new StationRenderer(canvas());
r.prepareCreature(await loadImage(CREATURE_ATLAS));
// The native decoder misidentifies PNG provenance metadata containing <svg>.
// Keep PNG image chunks, omitting metadata only in this QA harness. Pillow
// independently verifies the unmodified embedded PNG and exact source pixels.
const torchBytes=Buffer.from(TORCH_ASSET.split(',')[1],'base64'),chunks=[torchBytes.subarray(0,8)];
for(let offset=8;offset<torchBytes.length;){
 const size=torchBytes.readUInt32BE(offset)+12,type=torchBytes.toString('ascii',offset+4,offset+8);
 if(['IHDR','PLTE','tRNS','IDAT','IEND'].includes(type))chunks.push(torchBytes.subarray(offset,offset+size));
 offset+=size;
}
r.prepareTorch(await loadImage(Buffer.concat(chunks)));
g=createGame();g.phase='audit';g.elapsed=30;
Object.assign(g.player,{x:14.5,y:20.5});Object.assign(g.enemy,{x:14.5,y:18,yaw:Math.PI/2,moving:true});
const samples={auto:[],low:[]},memory=[];
for(let i=0;i<1800;i++){
 const mode=Math.floor(i/150)%2?'low':'auto';
 if(i%150===0){r.setGraphics(mode);r.resize();r.setFov([60,85,110][Math.floor(i/150)%3]);}
 g.player.yaw=-Math.PI/2+Math.sin(i*.017)*.4;g.player.pitch=Math.sin(i*.011)*1.396;
 g.enemy.walkCycle=i*.06;g.flashlight=Math.floor(i/100)%2===0;g.power=Math.floor(i/300)%2===0;
 const start=performance.now();r.render(g,30+i/60);samples[mode].push(performance.now()-start);
 if(i%30===0){assert.ok(r.frame.data.every((v,j)=>j%4!==3||v===255));assert.ok(r.depth.every(v=>Number.isFinite(v)&&v>0));}
 if((i+1)%300===0){globalThis.gc?.();memory.push({frame:i+1,...process.memoryUsage()});console.log(`Rendered ${i+1}/1800 frames`);}
}
const timings=Object.fromEntries(Object.entries(samples).map(([mode,values])=>{values.sort((a,b)=>a-b);return [mode,{frames:values.length,medianMs:values[Math.floor(values.length*.5)],p95Ms:values[Math.floor(values.length*.95)]}];}));
const result={scope:'Native Node/Canvas synthetic workload; not browser FPS, elapsed real gameplay, GPU memory or audio listening',artifactSha256:createHash('sha256').update(readFileSync('Platform01.html')).digest('hex'),simulation:{steps,simulatedSeconds:Math.round(activeSeconds),deathRestarts:deaths},render:{frames:1800,timings,memory},passed:true};
mkdirSync('qa/evidence/release',{recursive:true});writeFileSync('qa/evidence/release/soak.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
