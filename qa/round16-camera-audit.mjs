// Independent camera audit. Native Canvas measures renderer work only; it does
// not operate a browser or establish live pointer-lock behavior/browser FPS.
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {StationRenderer} from '../renderer.js';
import {createGame} from '../simulation.js';
import {cameraBasis,projectPoint,PITCH_LIMIT,wrapYaw} from '../camera.js';
const require=createRequire(import.meta.url);
const {createCanvas}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');
const canvas=(w=400,h=250)=>{const c=createCanvas(w,h);Object.defineProperties(c,{clientWidth:{value:w},clientHeight:{value:h}});return c;};
globalThis.document={createElement:()=>canvas(1,1)};
mkdirSync('qa/evidence',{recursive:true});
const label=process.argv[2]||'current',view=canvas(),r=new StationRenderer(view),results=[];
const snapshots=new Map();
const scenes=[['spawn',{}],['booth',{x:9,y:20.8,yaw:-Math.PI/2}],['workbench',{x:24.4,y:6.24,yaw:Math.PI/2}],['concourse',{x:14.5,y:20.5,yaw:0}]];
function frame(g,pitch){g.player.pitch=pitch;r.render(g,0);return {pixels:new Uint8ClampedArray(r.frame.data),depth:new Float32Array(r.depth)};}
function compare(a,b){let changed=0,total=0,depthChanged=0,worstDepth=0;
 for(let i=0;i<a.depth.length;i++){const k=i*4,d=Math.max(Math.abs(a.pixels[k]-b.pixels[k]),Math.abs(a.pixels[k+1]-b.pixels[k+1]),Math.abs(a.pixels[k+2]-b.pixels[k+2]));total+=d;if(d>12)changed++;
  const da=a.depth[i],db=b.depth[i],dd=Math.abs(da-db);if(dd>.03)depthChanged++;if(Number.isFinite(dd))worstDepth=Math.max(worstDepth,dd);}
 return {meanChannelDelta:+(total/a.depth.length).toFixed(4),pixelsDeltaAbove12:changed,depthDeltaAbove3cm:depthChanged,maxDepthDelta:+worstDepth.toFixed(4)};
}
for(const [name,player]of scenes){
 const g=createGame();Object.assign(g.player,player);g.phase='audit';g.enemy=null;
 for(const fov of [60,85,110]){
  r.setFov(fov);const level=frame(g,0),tiny=frame(g,.000011),tinyNegative=frame(g,-.000011);
  const zeroSwitch=compare(level,tiny),zeroSwitchNegative=compare(level,tinyNegative);
  if(fov===85){frame(g,0);snapshots.set(name+'-level',view.toBuffer('image/png'));frame(g,.000011);snapshots.set(name+'-tiny-pitch',view.toBuffer('image/png'));}
  const pitches=[];for(const pitch of [0,.000011,.4,-PITCH_LIMIT,PITCH_LIMIT]){
   g.player.pitch=pitch;for(let i=0;i<4;i++)r.render(g,0);const times=[];
   for(let i=0;i<8;i++){const t=performance.now();r.render(g,0);times.push(performance.now()-t);}
   times.sort((a,b)=>a-b);let blank=0,invalidDepth=0;for(let i=0;i<r.depth.length;i++){if(r.frame.data[i*4+3]!==255)blank++;if(!(r.depth[i]>0&&Number.isFinite(r.depth[i])))invalidDepth++;}
   pitches.push({pitch,medianMs:+times[4].toFixed(3),blank,invalidDepth});
  }
  g.player.pitch=.4;const yaw=g.player.yaw;g.player.yaw=yaw+2*Math.PI;const revolved=frame(g,.4);g.player.yaw=yaw;const original=frame(g,.4);
  results.push({name,fov,resolution:[r.width,r.height],zeroSwitch,zeroSwitchNegative,wrappedYaw:compare(original,revolved),pitches});
 }
}
// Analytic projection orientation at the wrap boundary is independent of UI.
let wrapMaxError=0;for(const sign of [-1,1])for(let i=0;i<1000;i++){
 const yaw=sign*(Math.PI-.02+i*.00004),p={x:0,y:0,yaw,pitch:.2},point={x:Math.cos(yaw)*4,y:Math.sin(yaw)*4,z:1.2};
 const a=projectPoint(point,p,1.6,cameraBasis(yaw,.2)),b=projectPoint(point,p,1.6,cameraBasis(wrapYaw(yaw),.2));wrapMaxError=Math.max(wrapMaxError,Math.abs(a.x-b.x),Math.abs(a.y-b.y),Math.abs(a.z-b.z));
}
for(const [name,png]of snapshots)writeFileSync(`qa/evidence/round16-${label}-${name}.png`,png);
const adaptive=[];r.renderScale=.55;r.resize();r.setFov(85);
for(const [name,player]of scenes){
 const g=createGame();Object.assign(g.player,player);g.player.pitch=.4;g.phase='audit';g.enemy=null;
 const times=[];for(let i=0;i<12;i++){const t=performance.now();r.render(g,0);if(i>=4)times.push(performance.now()-t);}
 times.sort((a,b)=>a-b);adaptive.push({name,pitch:.4,resolution:[r.width,r.height],medianMs:+times[4].toFixed(3)});
}
const out={scope:'Offline native Canvas; no live browser, pointer lock or browser FPS claims',label,wrapMaxError,results,adaptive};
writeFileSync(`qa/evidence/round16-camera-${label}.json`,JSON.stringify(out,null,2));
console.log(JSON.stringify(out));
