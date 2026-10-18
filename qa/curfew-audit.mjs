// Offline native Canvas review. This is neither browser playback nor a browser FPS measurement.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {performance} from 'node:perf_hooks';
import {WORLD,canOccupy} from '../world.js';
import {StationRenderer} from '../renderer.js';
import {createGame} from '../simulation.js';
import {CREATURE_ATLAS} from '../creature-asset.js';
const require=createRequire(import.meta.url),{createCanvas,loadImage}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');
const output='qa/evidence/curfew';mkdirSync(output,{recursive:true});
const canvas=(w=640,h=400)=>{const c=createCanvas(w,h);Object.defineProperties(c,{clientWidth:{value:w},clientHeight:{value:h}});return c;};
globalThis.document={createElement:()=>canvas(1,1)};
const before=JSON.parse(readFileSync('artifacts/curfew-before/world.json')),after={...WORLD};
writeFileSync('qa/.curfew-before-renderer.mjs',readFileSync('artifacts/curfew-before/renderer.js','utf8').replaceAll("from './","from '../"));
const {StationRenderer:BeforeRenderer}=await import('./.curfew-before-renderer.mjs');
const creature=await loadImage(CREATURE_ATLAS);
const variants=[];
for(const [i,world]of [before,after].entries()){Object.assign(WORLD,world);const c=canvas(),r=new(i?StationRenderer:BeforeRenderer)(c);r.prepareCreature(creature);variants.push({world,c,r});}
Object.assign(WORLD,after);
const game=createGame();game.phase='audit';game.elapsed=0;
const scenes=[
 ['intro-city',14.5,24.5,-Math.PI/2,.02,true],['intro-train',7.5,26.8,2.03,.015,true],
 ['intro-attendant',9.6,21.25,-Math.PI/2-.04,-.08,true],['intro-generator',26.4,4.1,-1.08,-.07,true],['intro-arrival',10.8,23.4,-2.55,0,true],
 ['attendant-front',9.2,20.1,-Math.PI/2,-.10,false],['attendant-oblique',11.7,20.8,-2.38,-.12,false],
 ['censored-map',12,18.2,-2.302,.04,false],['curfew-poster',6.85,11.0,-2.468,.02,false],
 ['identity-wallet',5.45,6.5,Math.PI,Math.atan2(.06-WORLD.eyeHeight,.65),false],
 ['surveillance',10.2,4.3,-Math.PI/2,Math.atan2(.06-WORLD.eyeHeight,.8),false],
 ['containment-report',25.5,6.4,Math.PI,Math.atan2(.06-WORLD.eyeHeight,.9),false],
 ['supervisor-tape',25.35,11.9,-Math.PI/2,Math.atan2(.12-WORLD.eyeHeight,.9),false],
];
const report={scope:'Native Canvas scenes and actual cached creature; no browser DOM, live audio, hand decode, or browser FPS claim',scenes:[],stateChecks:0,failures:[],timings:[],geometry:after.geometry.length,meshes:after.meshes.length};
const gallery=canvas(1280,scenes.length*240+50),gc=gallery.getContext('2d');gc.fillStyle='#101b17';gc.fillRect(0,0,gallery.width,gallery.height);gc.fillStyle='#c7cbb8';gc.font='18px monospace';gc.fillText('PLATFORM 01 / CURFEW / BEFORE                                      AFTER',15,27);
function setup(scene){const [name,x,y,yaw,pitch,menu]=scene;Object.assign(game.player,{x,y,yaw,pitch});game.phase='audit';game.crouching=false;game.power=false;game.flashlight=true;game.elapsed=0;return{name,menu};}
for(const [n,scene]of scenes.entries()){
 const {name,menu}=setup(scene);if(!canOccupy(game.player.x,game.player.y,.18))report.failures.push(`${name}: camera inside collider`);
 for(let i=0;i<2;i++){const v=variants[i];Object.assign(WORLD,v.world);v.r.setFov(85);v.r.render(game,0,{menu});writeFileSync(`${output}/${name}-${i?'after':'before'}.png`,v.c.toBuffer('image/png'));gc.drawImage(v.c,i*640,50+n*240,640,215);}
 gc.fillStyle='#c7cbb8';gc.font='16px monospace';gc.fillText(name,10,50+n*240+234);Object.assign(WORLD,after);
 const {r}=variants[1];r.renderScale=.55;r.resize();
 for(const fov of [60,85,110])for(const flashlight of [false,true])for(const power of [false,true])for(const crouching of [false,true]){
  game.flashlight=flashlight;game.power=power;game.crouching=crouching;r.setFov(fov);r.render(game,0,{menu});report.stateChecks++;
  if(r.frame.data.some((v,i)=>i%4===3&&v!==255))report.failures.push(`${name}: incomplete frame`);
 }
 r.renderScale=1;r.resize();report.scenes.push(name);console.log(`Reviewed ${name}`);
}
writeFileSync(`${output}/comparison.png`,gallery.toBuffer('image/png'));
const types=['story-map','story-curfew','story-documents','story-photos','story-log','story-recorder','story-radio','story-luggage','story-clock'];
const textureSheet=canvas(1024,Math.ceil(types.length/2)*290),tc=textureSheet.getContext('2d');tc.fillStyle='#101b17';tc.fillRect(0,0,textureSheet.width,textureSheet.height);
for(const [i,type]of types.entries()){
 const surface=variants[1].r.surfaces.get(`${type}-front`),tile=canvas(surface.width,surface.height);tile.getContext('2d').putImageData(new (require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas').ImageData)(surface.data,surface.width,surface.height),0,0);
 tc.drawImage(tile,(i%2)*512,Math.floor(i/2)*290);tc.fillStyle='#c7cbb8';tc.font='18px monospace';tc.fillText(type,(i%2)*512+10,Math.floor(i/2)*290+280);
}
writeFileSync(`${output}/story-materials.png`,textureSheet.toBuffer('image/png'));
for(const scale of [1,.55]){
 setup(scenes[5]);Object.assign(game.player,{x:10.8,y:22.8,yaw:Math.atan2(18.8-22.8,9.5-10.8),pitch:-.1});
 game.elapsed=30;Object.assign(game.enemy,{x:9.5,y:21,yaw:Math.PI/2,moving:true,walkCycle:.8});
 if(!canOccupy(game.player.x,game.player.y,.18)||!canOccupy(game.enemy.x,game.enemy.y,.4))throw Error('Invalid benchmark actor placement');
 const samples=[[],[]];for(const v of variants){Object.assign(WORLD,v.world);v.r.renderScale=scale;v.r.resize();v.r.setFov(85);for(let n=0;n<8;n++)v.r.render(game,30);}
 for(let n=0;n<20;n++)for(const i of n%2?[1,0]:[0,1]){const v=variants[i];Object.assign(WORLD,v.world);const start=performance.now();v.r.render(game,30);samples[i].push(performance.now()-start);}
 const median=a=>+a.sort((a,b)=>a-b)[10].toFixed(3);report.timings.push({scene:'booth with actual creature',resolution:[variants[1].r.width,variants[1].r.height],beforeMedianMs:median(samples[0]),afterMedianMs:median(samples[1])});
}
Object.assign(WORLD,after);writeFileSync(`${output}/results.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));if(report.failures.length)process.exitCode=1;
