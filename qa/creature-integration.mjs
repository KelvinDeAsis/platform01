import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {StationRenderer} from '../renderer.js';
import {createGame} from '../simulation.js';
import {WORLD,isWall} from '../world.js';
import {cameraBasis,projectPoint} from '../camera.js';
import {TORCH_ASSET} from '../torch-asset.js';
import {CREATURE_ATLAS,CREATURE_FACE,CREATURE_META} from '../creature-asset.js';
const require=createRequire(import.meta.url);
const {createCanvas,loadImage}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');
const makeCanvas=()=>{const c=createCanvas(640,400);Object.defineProperties(c,{clientWidth:{value:640},clientHeight:{value:400}});return c;};
globalThis.document={createElement:makeCanvas};
mkdirSync('qa/evidence',{recursive:true});
const r=new StationRenderer(makeCanvas()),atlas=await loadImage(CREATURE_ATLAS);r.prepareCreature(atlas);r.enemyFace=await loadImage(CREATURE_FACE);
r.prepareTorch(await loadImage('assets/flashlight-hand-reference.png'));
const g=createGame();g.elapsed=30;g.phase='audit';g.enemy.moving=true;g.enemy.state='chase';
Object.assign(g.player,{x:14.5,y:20.5,yaw:-Math.PI/2,pitch:0});Object.assign(g.enemy,{x:14.5,y:18,yaw:Math.PI/2,walkCycle:0});
for(const [name,yaw,cycle,pitch,light,y]of [
 ['front',Math.PI/2,0,0,true,18],['walk',Math.PI/2,Math.PI/2,0,true,18],['side',0,Math.PI/2,0,true,18],
 ['back',-Math.PI/2,0,0,true,18],['pitched',Math.PI/2,0,-.12,true,18],['close',Math.PI/2,0,0,true,19.45],['dark',Math.PI/2,0,0,false,18]
]){Object.assign(g.enemy,{yaw,walkCycle:cycle,y});g.player.pitch=pitch;g.flashlight=light;r.render(g,30);writeFileSync(`qa/evidence/creature-${name}.png`,r.canvas.toBuffer('image/png'));}
g.phase='dead';r.render(g,30);writeFileSync('qa/evidence/creature-death.png',r.canvas.toBuffer('image/png'));g.phase='audit';g.enemy.y=18;g.player.pitch=0;g.flashlight=true;
const oldSource=readFileSync('artifacts/renderer-before-creature-integration.js','utf8').replace(/^import .*?;\r?\n/gm,'').replace(/^export /gm,'');
const OldRenderer=new Function('WORLD','isWall','cameraBasis','projectPoint','TORCH_ASSET',oldSource+'\nreturn StationRenderer;')(WORLD,isWall,cameraBasis,projectPoint,TORCH_ASSET);
const baseline=new OldRenderer(makeCanvas());baseline.prepareTorch(await loadImage('assets/flashlight-hand-reference.png'));
const measure=(renderer,pitch)=>{g.player.pitch=pitch;const times=[];for(let i=0;i<24;i++){const t=performance.now();renderer.render(g,30);if(i>=4)times.push(performance.now()-t);}times.sort((a,b)=>a-b);return {medianMs:+times[10].toFixed(2),p95Ms:+times[19].toFixed(2),resolution:[renderer.width,renderer.height]};};
const result={scope:'Native Canvas renderer CPU time; controlled creature scene, not browser FPS',metadata:CREATURE_META,pixelCacheReductionPercent:+((1-CREATURE_META.decodedPixelBytes/(128*128*192*4))*100).toFixed(1),baseline:{level:measure(baseline,0),pitched:measure(baseline,.15)},restoredWithShadows:{level:measure(r,0),pitched:measure(r,.15)}};
writeFileSync('qa/evidence/creature-performance.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
