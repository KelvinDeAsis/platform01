import {createRequire} from 'node:module';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import vm from 'node:vm';
import {createGame} from '../simulation.js';
import {StationRenderer} from '../renderer.js';
const require=createRequire(import.meta.url);
const {createCanvas,GlobalFonts}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');
GlobalFonts.registerFromPath('assets/fonts/Caveat.ttf','Station Hand');
function canvas(w=960,h=540){const c=createCanvas(w,h);Object.defineProperties(c,{clientWidth:{value:w},clientHeight:{value:h}});return c;}
globalThis.document={createElement:()=>canvas(1,1)};
const source=readFileSync('main.js','utf8'),definition=source.slice(source.indexOf('const INTRO_SHOTS = ['),source.indexOf('const INTRO_DURATION='));
const shots=vm.runInNewContext(definition+'INTRO_SHOTS;');
const c=canvas(),r=new StationRenderer(c),g=createGame();g.phase='preview';r.setFov(70);
mkdirSync('artifacts/renderer-cinematics',{recursive:true});
for(const [name,x,y,yaw,pitch] of [['train',7.5,26.8,2.03,.015],['booth',9.6,21.25,-Math.PI/2-.04,-.08],['generator',26.4,4.1,-1.08,-.07]]){
 Object.assign(g.player,{x,y,yaw,pitch});r.render(g,0,{menu:true});
 writeFileSync(`artifacts/renderer-cinematics/${name}.png`,c.toBuffer('image/png'));
}
const dir='qa/evidence/intro-lore';mkdirSync(dir,{recursive:true});
const results=[];
for(const [viewport,w,h] of [['desktop',960,540],['mobile',390,780]]){
 const scene=canvas(w,h),renderer=new StationRenderer(scene);renderer.setFov(70);
 for(const [index,shot] of shots.entries()){
  for(const progress of [0,.5,1]){
   const pan=(progress*progress*(3-2*progress)-.5)*.035;
   Object.assign(g.player,shot.camera,{yaw:shot.camera.yaw+pan});
   const start=performance.now();renderer.render(g,0,{menu:true});const renderMs=performance.now()-start;
   if(renderer.frame.data.some((value,i)=>i%4===3&&value!==255))throw Error('Incomplete frame');
   if(progress===.5)writeFileSync(`${dir}/${viewport}-${index+1}.png`,scene.toBuffer('image/png'));
   results.push({viewport,shot:index+1,progress,renderMs:Number(renderMs.toFixed(2))});
  }
 }
}
writeFileSync(`${dir}/results.json`,JSON.stringify({scope:'Native Canvas scene renders; excludes browser DOM, audio playback and CSS.',durationSeconds:shots.reduce((n,s)=>n+s.duration,0),completeFrames:results.length,results},null,2));
console.log(`${results.length} complete scene renders; ${shots.length} lore chapters; desktop and portrait evidence saved.`);
