// Native Canvas verification only. This does not claim browser playback or audio listening.
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import {WORLD} from '../world.js';
import {createGame} from '../simulation.js';
import {StationRenderer} from '../renderer.js';
const require=createRequire(import.meta.url),{createCanvas}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');
require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas').GlobalFonts.registerFromPath('assets/fonts/Caveat.ttf','Station Hand');
const dir='qa/evidence/document-revisions';mkdirSync(dir,{recursive:true});
function canvas(w=640,h=400){const c=createCanvas(w,h);Object.defineProperties(c,{clientWidth:{value:w},clientHeight:{value:h}});return c;}
globalThis.document={createElement:()=>canvas(1,1)};
const c=canvas(),r=new StationRenderer(c),g=createGame();g.phase='audit';
const scenes=[
 ['N1-after-reading',11.6,18.0,-Math.PI/2,Math.atan2(.06-WORLD.eyeHeight,.72)],
 ['N4-after-reading',10.24,20.8,-Math.PI/2,Math.atan2(1.43-WORLD.eyeHeight,1.05)],
 ['N4-oblique-after-reading',11.4,20.3,Math.atan2(19.75-20.3,10.24-11.4),-.08],
 ['N5-removed',5.45,6.5,Math.PI,Math.atan2(.06-WORLD.eyeHeight,.65)],
 ['N6-removed',10.2,4.3,-Math.PI/2,Math.atan2(.06-WORLD.eyeHeight,.8)],
 ['N8-recorder-after-replay',25.35,11.9,-Math.PI/2,Math.atan2(.12-WORLD.eyeHeight,.9)],
];
g.readNotes=new Set(['note-reception','note-booth','note-supervisor']);
let checks=0;
for(const [name,x,y,yaw,pitch]of scenes){
 Object.assign(g.player,{x,y,yaw,pitch});g.flashlight=true;r.setFov(85);r.render(g,0);
 writeFileSync(`${dir}/${name}.png`,c.toBuffer('image/png'));
 for(const fov of [60,85,110])for(const flashlight of [true,false]){
  r.setFov(fov);g.flashlight=flashlight;r.render(g,0);
  if(r.frame.data.some((v,i)=>i%4===3&&v!==255))throw Error(`${name}: incomplete frame`);
  checks++;
 }
}
const result={scenes:scenes.map(s=>s[0]),completeFrameChecks:checks,browserPlaybackVerified:false,audioListeningVerified:false};
writeFileSync(`${dir}/results.json`,JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
