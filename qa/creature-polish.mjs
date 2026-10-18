// Native Canvas scene audit, isolated from browser/UI access.
import {readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {performance} from 'node:perf_hooks';
import {StationRenderer} from '../renderer.js';
import {createGame} from '../simulation.js';
import {CREATURE_ATLAS,CREATURE_META} from '../creature-asset.js';
const require=createRequire(import.meta.url),{createCanvas,loadImage}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');
const canvas=(w=640,h=400)=>{const c=createCanvas(w,h);Object.defineProperties(c,{clientWidth:{value:w},clientHeight:{value:h}});return c;};
globalThis.document={createElement:()=>canvas(1,1)};
const currentCanvas=canvas(),current=new StationRenderer(currentCanvas);current.prepareCreature(await loadImage(CREATURE_ATLAS));
const baseline=new StationRenderer(canvas()),meta=JSON.parse(readFileSync('artifacts/creature/before-design-polish-metadata.json')),old=await loadImage('artifacts/creature/before-design-polish-atlas.png');
// Baseline uses exactly the preserved tiles and dimensions; all other renderer
// work is shared so side-by-side timing is comparable in this process.
baseline.enemyViews=Array.from({length:meta.views},(_,view)=>Array.from({length:meta.frames},(_,frame)=>{
 const c=canvas(meta.width,meta.height),ctx=c.getContext('2d');ctx.drawImage(old,frame*meta.width,view*meta.height,meta.width,meta.height,0,0,meta.width,meta.height);
 const data=ctx.getImageData(0,0,meta.width,meta.height).data,bounds=new Int16Array(meta.height*2);
 for(let y=0;y<meta.height;y++){let lo=meta.width,hi=-1;for(let x=0;x<meta.width;x++)if(data[(y*meta.width+x)*4+3]){lo=Math.min(lo,x);hi=x;}bounds[y*2]=lo;bounds[y*2+1]=hi;}
 baseline.spritePixels.set(c,data);baseline.spriteRowBounds.set(data,bounds);return c;
}));
baseline.creatureLoaded=true;baseline.enemySize={width:meta.worldWidth,height:meta.worldHeight,base:meta.base};
const game=createGame();game.elapsed=30;game.phase='audit';Object.assign(game.player,{x:14.5,y:23.5,yaw:-Math.PI/2,pitch:0});Object.assign(game.enemy,{x:14.5,y:19.5,yaw:Math.PI/2,moving:true,walkCycle:0});
const sheet=createCanvas(1280,850),ctx=sheet.getContext('2d');ctx.fillStyle='#111812';ctx.fillRect(0,0,sheet.width,sheet.height);ctx.fillStyle='#c5cab9';ctx.font='18px monospace';ctx.fillText('LRT / REVISED CREATURE / NATIVE CANVAS SCENE AUDIT',20,30);
const scenes=[['front',Math.PI/2,0,true,true],['three-quarter',Math.PI/3,-.12,true,true],['profile',0,-.12,true,true],['back',-Math.PI/2,0,true,true],['light-off',Math.PI/2,-.15,false,true],['idle',Math.PI/2,0,true,false]];
for(let i=0;i<scenes.length;i++){const [name,yaw,pitch,light,moving]=scenes[i];Object.assign(game.enemy,{yaw,moving,animationTime:1.2});game.player.pitch=pitch;game.flashlight=light;current.render(game,30);writeFileSync(`qa/evidence/creature-polish-${name}.png`,currentCanvas.toBuffer('image/png'));const x=i%3*426,y=50+Math.floor(i/3)*390;ctx.drawImage(currentCanvas,x,y,426,330);ctx.fillStyle='#c5cab9';ctx.fillText(name,x+15,y+360);}
writeFileSync('qa/evidence/creature-polish-scenes.png',sheet.toBuffer('image/png'));
const gait=createCanvas(1120,850),gc=gait.getContext('2d');gc.fillStyle='#222b25';gc.fillRect(0,0,gait.width,gait.height);
for(let i=0;i<16;i++)gc.drawImage(current.enemyViews[9][i],i%8*140,Math.floor(i/8)*300,140,200);
for(let i=0;i<8;i++)gc.drawImage(current.enemyViews[0][CREATURE_META.idleFrame+i],i*140,620,140,200);
writeFileSync('qa/evidence/creature-polish-gait.png',gait.toBuffer('image/png'));
if(process.argv.includes('--scenes-only'))process.exit(0);
let minHeight=Infinity,maxHeight=0,edgePixels=0;const visiblePixels=[];
for(const row of current.enemyViews)for(const tex of row){const data=current.spritePixels.get(tex),bounds=current.spriteRowBounds.get(data);let first=0,last=tex.height-1;while(bounds[first*2+1]<0)first++;while(bounds[last*2+1]<0)last--;const h=(last-first+1)/tex.height*current.enemySize.height;minHeight=Math.min(minHeight,h);maxHeight=Math.max(maxHeight,h);for(let y=0;y<tex.height;y++)if(data[(y*tex.width)*4+3]||data[(y*tex.width+tex.width-1)*4+3])edgePixels++;visiblePixels.push({first,last});}
Object.assign(game.enemy,{yaw:Math.PI/2,moving:true,walkCycle:0});game.flashlight=true;
const performanceResults=[];
for(const scale of [1,.55])for(const pitch of [0,.2]){
 game.player.pitch=pitch;for(const r of [baseline,current]){r.renderScale=scale;r.resize();for(let i=0;i<12;i++)r.render(game,30);}
 const samples=[[],[]];for(let i=0;i<40;i++)for(const j of (i%2?[1,0]:[0,1])){const r=[baseline,current][j],start=performance.now();r.render(game,30);samples[j].push(performance.now()-start);}
 const median=xs=>+xs.sort((a,b)=>a-b)[Math.floor(xs.length/2)].toFixed(3);
 performanceResults.push({resolution:[current.width,current.height],pitch,baselineMedianMs:median(samples[0]),revisedMedianMs:median(samples[1])});
}
const report={scope:'Offline CPU scene rendering; no live browser play or browser FPS',poses:CREATURE_META.views*CREATURE_META.frames,visibleHeightRange:[minHeight,maxHeight],edgePixels,decodedPoseMiB:CREATURE_META.decodedPixelBytes/1048576,performanceResults};writeFileSync('qa/evidence/creature-polish-results.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
