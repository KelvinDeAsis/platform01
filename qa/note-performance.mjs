// Controlled native Canvas timings. These are CPU render costs, not browser FPS.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {StationRenderer} from '../renderer.js';
import {WORLD,isWall} from '../world.js';
import {createGame} from '../simulation.js';
import {cameraBasis,projectPoint} from '../camera.js';
import {TORCH_ASSET} from '../torch-asset.js';
import {CREATURE_META,CREATURE_ATLAS,CREATURE_FACE} from '../creature-asset.js';
const require=createRequire(import.meta.url),{createCanvas,loadImage,GlobalFonts}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');
GlobalFonts.registerFromPath('assets/fonts/Caveat.ttf','Station Hand');
function canvas(w=960,h=600){const c=createCanvas(w,h);Object.defineProperties(c,{clientWidth:{value:w},clientHeight:{value:h}});return c;}
globalThis.document={createElement:()=>canvas(1,1)};
const baselineSource=readFileSync('artifacts/renderer-before-note-performance.js','utf8').replace(/^import .*?;\r?\n/gm,'').replace(/^export /gm,'');
const Baseline=new Function('WORLD','isWall','cameraBasis','projectPoint','TORCH_ASSET','CREATURE_META','CREATURE_ATLAS','CREATURE_FACE',baselineSource+'\nreturn StationRenderer;')(WORLD,isWall,cameraBasis,projectPoint,TORCH_ASSET,CREATURE_META,CREATURE_ATLAS,CREATURE_FACE);
const before=new Baseline(canvas()),after=new StationRenderer(canvas());
const atlas=await loadImage(CREATURE_ATLAS);before.prepareCreature(atlas);after.prepareCreature(atlas);
const game=createGame();game.phase='audit';game.elapsed=30;
const dir='qa/evidence/note-performance';mkdirSync(dir,{recursive:true});
const scenes=[
 ['objects',{x:9.6,y:21.25,yaw:-Math.PI/2-.04,pitch:-.08}],
 ['monster',{x:14.5,y:20.5,yaw:-Math.PI/2,pitch:0}],
 ['monster-pitched',{x:14.5,y:20.5,yaw:-Math.PI/2,pitch:-.18}],
 ['paper',{x:11.6,y:18,yaw:-Math.PI/2,pitch:Math.atan2(.022-WORLD.eyeHeight,.72)}],
];
const results=[];
for(const [name,player] of scenes){
 Object.assign(game.player,player);Object.assign(game.enemy,{x:14.5,y:18,yaw:Math.PI/2,walkCycle:1,moving:true});
 before.renderScale=after.renderScale=1;before.resize();after.resize();
 before.render(game,30);after.render(game,30);
 let differentPixels=0,maxChannelError=0;const a=before.frame.data,b=after.frame.data;
 for(let i=0;i<a.length;i+=4){let differs=false;for(let j=0;j<3;j++){const delta=Math.abs(a[i+j]-b[i+j]);maxChannelError=Math.max(maxChannelError,delta);differs||=delta>0;}if(differs)differentPixels++;}
 assert.ok(differentPixels/(a.length/4)<.001,`${name}: renderer image changed unexpectedly`);
 const samples=[[],[]];
 for(let n=0;n<32;n++)for(const index of n%2?[1,0]:[0,1]){
  const renderer=[before,after][index],start=performance.now();renderer.render(game,30);
  if(n>=8)samples[index].push(performance.now()-start);
 }
 const summary=values=>{values.sort((a,b)=>a-b);return {medianMs:+values[Math.floor(values.length/2)].toFixed(2),p95Ms:+values[Math.floor(values.length*.95)].toFixed(2)};};
 const result={scene:name,before:summary(samples[0]),after:summary(samples[1]),resolution:[after.width,after.height],differentPixels,maxChannelError};
 after.setGraphics('low');after.resize();const low=[];
 for(let i=0;i<24;i++){const start=performance.now();after.render(game,30);if(i>=6)low.push(performance.now()-start);}
 result.low={...summary(low),resolution:[after.width,after.height],frameCap:after.targetFPS};
 assert.ok(after.frame.data.every((v,i)=>i%4!==3||v===255));
 results.push(result);writeFileSync(`${dir}/${name}-low.png`,after.canvas.toBuffer('image/png'));
 after.setGraphics('auto');
}
const noteChecks=[];
for(const [id,x,y]of [['note-reception',11.6,18],['note-booth',10.24,20.8],['note-supervisor',25.35,11.9],['note-ward',2.1,14.45],['note-maintenance',18.5,2.08],['note-containment',25.5,6.4]]){
 const note=WORLD.objects.find(o=>o.id===id),distance=Math.hypot(note.x-x,note.y-y);
 Object.assign(game.player,{x,y,yaw:Math.atan2(note.y-y,note.x-x),pitch:Math.atan2((note.height??.022)-WORLD.eyeHeight,distance)});after.render(game,30);
 const camera={yaw:game.player.yaw,eye:WORLD.eyeHeight,bob:after.walkBob(game,30)};
 const markers=after.noteHighlights(game,camera);noteChecks.push({id,markers:markers.map(m=>m.id)});
 assert.ok(markers.some(m=>m.id===id),`${id}: expected nearby marker`);
 writeFileSync(`${dir}/${id}-near.png`,after.canvas.toBuffer('image/png'));
 game.readNotes.add(id);after.render(game,30);assert.ok(!after.noteHighlights(game,camera).some(m=>m.id===id));
 writeFileSync(`${dir}/${id}-read.png`,after.canvas.toBuffer('image/png'));game.readNotes.clear();
}
Object.assign(game.player,{x:11.6,y:18,yaw:-Math.PI/2,pitch:0});after.render(game,30);
assert.ok(after.noteHighlights(game,{yaw:game.player.yaw,eye:WORLD.eyeHeight,bob:after.walkBob(game,30)}).some(m=>m.id==='note-reception'&&m.label==='NOTE BELOW'));
writeFileSync(`${dir}/floor-note-look-down.png`,after.canvas.toBuffer('image/png'));
const blocker={id:'qa-note-blocker',type:'crate',solid:true,x1:11.2,x2:12,y1:17.6,y2:17.7,base:0,height:2.5};
WORLD.geometry.push(blocker);
try{
 const blocked=new StationRenderer(canvas());game.player.pitch=-1.1;blocked.render(game,30);
 assert.ok(!blocked.noteHighlights(game,{yaw:game.player.yaw,eye:WORLD.eyeHeight,bob:blocked.walkBob(game,30)}).some(m=>m.id==='note-reception'));
 writeFileSync(`${dir}/note-behind-obstacle.png`,blocked.canvas.toBuffer('image/png'));
}finally{WORLD.geometry.splice(WORLD.geometry.indexOf(blocker),1);}
const report={scope:'Native Canvas CPU timings on this host; excludes browser presentation, hardware emulation and audio. Same scenes and resolution for before/after. Low mode uses fewer pixels.',results,noteChecks};
writeFileSync(`${dir}/results.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
