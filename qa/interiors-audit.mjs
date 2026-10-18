// Native Canvas verification. No browser automation or network access.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {performance} from 'node:perf_hooks';
import {WORLD,canOccupy} from '../world.js';
import {StationRenderer} from '../renderer.js';
import {createGame} from '../simulation.js';
import {CREATURE_ATLAS} from '../creature-asset.js';
const require=createRequire(import.meta.url),{createCanvas,loadImage}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');
const canvas=(w=640,h=400)=>{const c=createCanvas(w,h);Object.defineProperties(c,{clientWidth:{value:w},clientHeight:{value:h}});return c;};
const baseline=process.env.LRT_QA_BASELINE||'artifacts/interiors-before',output=process.env.LRT_QA_EVIDENCE||'qa/evidence/interiors';
globalThis.document={createElement:()=>canvas(1,1)};mkdirSync(output,{recursive:true});
const before=JSON.parse(readFileSync(`${baseline}/world.json`)),after={...WORLD};
// Compare with the actual saved renderer as well as its saved world geometry.
writeFileSync('qa/.interiors-baseline-renderer.mjs',readFileSync(`${baseline}/renderer.js`,'utf8').replaceAll("from './","from '../"));
const {StationRenderer:BaselineRenderer}=await import('./.interiors-baseline-renderer.mjs');
const variants=[];for(const [index,state]of [before,after].entries()){Object.assign(WORLD,state);const c=canvas(),r=new (index?StationRenderer:BaselineRenderer)(c);r.prepareCreature(await loadImage(CREATURE_ATLAS));variants.push({state,c,r});}Object.assign(WORLD,after);
const scenes=[
 ['staff',5.3,5.4,1.6,3.2],['staff-break',4.8,4.8,2.7,6.5],['security',10.4,4.8,8.4,1.8],
 ['maintenance',21.5,4.4,18.1,3.3],['workshop',21.5,6.5,25.0,7.3],['office',4.1,13.5,1.7,9.7],
 ['waiting',10.5,12.4,10.8,9.8],['control',25.3,11.2,23.8,9.6],['booth',11.1,21.6,9.1,18.8],
 ['platform',6.4,28.5,3.4,25.0],['platform-service',24.5,22.6,27.5,22.2],['service-aisle',19.8,23.0,17.1,21.5],
 ['concourse',14.5,22.5,14.5,16.5],['exit',14.5,5.3,14.5,1.4],['tunnel',5.35,42.0,3.2,45.8],
 ['ticket-shelves',3.8,13.5,3.9,15.5],['workshop-shelf',26.35,6.55,27.3,7.35],['control-rack',25.3,14.15,27.4,14.1],
 ['waiting-storage',8.1,9.5,6.6,9.5],['service-storage',19.1,23.6,17.4,23.6],['maintenance-spares',24.6,3.4,23.7,1.55],['screenshot-wall',19.6,22.0,17.05,21.0],
];
const game=createGame();game.elapsed=30;game.phase='audit';const report={scope:'Offline native Canvas scenes and CPU timings; not live browser play or browser FPS',geometryBefore:before.geometry.length,geometryAfter:after.geometry.length,groups:after.interiorGroups.length,scenes:[],stateChecks:0,failures:[],timings:[]};
function setup(scene){const [name,x,y,tx,ty]=scene;Object.assign(game.player,{x,y,yaw:Math.atan2(ty-y,tx-x),pitch:name==='concourse'?.13:-.13});Object.assign(game.enemy,{x:14.5,y:19.5,yaw:Math.PI/2,moving:true,walkCycle:.8});game.crouching=false;game.flashlight=true;game.power=false;return name;}
const gallery=createCanvas(1280,scenes.length*250+60),gc=gallery.getContext('2d');gc.fillStyle='#101b17';gc.fillRect(0,0,gallery.width,gallery.height);gc.fillStyle='#c7cbb8';gc.font='20px monospace';gc.fillText('LRT / ROOM INTERIORS / BEFORE                                      AFTER',20,25);
for(let n=0;n<scenes.length;n++){
 const name=setup(scenes[n]);for(let i=0;i<2;i++){const {state,c,r}=variants[i];Object.assign(WORLD,state);r.setFov(85);r.render(game,30);writeFileSync(`${output}/${name}-${i?'after':'before'}.png`,c.toBuffer('image/png'));gc.drawImage(c,i*640,50+n*250,640,225);}
 gc.fillStyle='#c7cbb8';gc.font='16px monospace';gc.fillText(name,10,50+n*250+243);report.scenes.push(name);
}
writeFileSync(`${output}/comparison.png`,gallery.toBuffer('image/png'));Object.assign(WORLD,after);
if(!process.argv.includes('--images-only')){
 const {r,c}=variants[1];r.renderScale=.55;r.resize();
 for(const scene of scenes){
  const name=setup(scene);if(!canOccupy(game.player.x,game.player.y,.18))report.failures.push(`${name}: camera inside collider`);
  // Full state matrix at every area: FOV, flashlight, power and crouch.
  for(const fov of [60,85,110])for(const light of [false,true])for(const power of [false,true])for(const crouch of [false,true]){
   r.setFov(fov);game.flashlight=light;game.power=power;game.crouching=crouch;r.render(game,30);report.stateChecks++;
   if(r.frame.data.some((v,i)=>i%4===3&&v!==255))report.failures.push(`${name}: incomplete frame`);
   if(fov===85&&!crouch)writeFileSync(`${output}/${name}-light-${light?'on':'off'}-power-${power?'on':'off'}.png`,c.toBuffer('image/png'));
  }
  // Approach, close and oblique views; choose actual collision-safe positions.
  game.flashlight=true;game.power=false;game.crouching=false;r.setFov(85);
  for(const [tag,distance,offset]of [['oblique',0,.70],['near',.9,0],['corner',-.8,-.50]]){
   setup(scene);const x=game.player.x+Math.cos(game.player.yaw)*distance,y=game.player.y+Math.sin(game.player.yaw)*distance;
   if(canOccupy(x,y,.18)){game.player.x=x;game.player.y=y;}game.player.yaw+=offset;r.render(game,30);writeFileSync(`${output}/${name}-${tag}.png`,c.toBuffer('image/png'));
  }
  for(const pitch of [-80,80])for(const fov of [60,85,110]){setup(scene);game.player.pitch=pitch*Math.PI/180;r.setFov(fov);r.render(game,30);report.stateChecks++;if(r.frame.data.some((v,i)=>i%4===3&&v!==255))report.failures.push(`${name}: blank steep view`);}
  console.log(`Scene states and views: ${name}`);
 }
 // Most detailed rooms, with the real creature and flashlight visible.
 for(const [label,scene,ex,ey]of [['security',scenes[2],9.6,3.5],['workshop',scenes[4],23.1,6.3],['signal',scenes[7],24.8,10.9]])for(const scale of [1,.55]){
  setup(scene);Object.assign(game.enemy,{x:ex,y:ey});game.player.pitch=-.13;
  for(const v of variants){Object.assign(WORLD,v.state);v.r.renderScale=scale;v.r.resize();v.r.setFov(85);for(let i=0;i<8;i++)v.r.render(game,30);}
  const samples=[[],[]];for(let n=0;n<24;n++)for(const i of n%2?[1,0]:[0,1]){const v=variants[i];Object.assign(WORLD,v.state);const t=performance.now();v.r.render(game,30);samples[i].push(performance.now()-t);}
  const median=values=>+values.sort((a,b)=>a-b)[12].toFixed(3);report.timings.push({scene:label,resolution:[variants[1].r.width,variants[1].r.height],pitch:game.player.pitch,beforeMedianMs:median(samples[0]),afterMedianMs:median(samples[1])});
 }
 Object.assign(WORLD,after);writeFileSync(`${output}/results.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));if(report.failures.length)process.exitCode=1;
}
