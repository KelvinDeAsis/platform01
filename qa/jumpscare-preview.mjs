import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import {StationRenderer} from '../renderer.js';
import {createGame} from '../simulation.js';
import {CREATURE_FACE} from '../creature-asset.js';
const require=createRequire(import.meta.url),{createCanvas,loadImage}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');
const canvas=(w=640,h=400)=>{const c=createCanvas(w,h);Object.defineProperties(c,{clientWidth:{value:w},clientHeight:{value:h}});return c;};
globalThis.document={createElement:()=>canvas(1,1)};
const dir='qa/evidence/jumpscare';mkdirSync(dir,{recursive:true});
for(const [name,width,height] of [['desktop',960,600],['portrait',360,800]]){
 const c=canvas(width,height),r=new StationRenderer(c),g=createGame();r.enemyFace=await loadImage(CREATURE_FACE);g.phase='dead';
 r.render(g,30);writeFileSync(`${dir}/${name}-after.png`,c.toBuffer('image/png'));
 if(name==='desktop'){
  g.phase='audit';r.render(g,30);const ctx=c.getContext('2d'),W=c.width,H=c.height,face=await loadImage('assets/creature/game-face-source.png');
  ctx.fillStyle='#140d09ab';ctx.fillRect(0,0,W,H);ctx.globalAlpha=.8;const w=Math.min(W*.9,H*1.04),h=w*1.25;ctx.drawImage(face,(W-w)/2,(H-h)/2-H*.04,w,h);ctx.globalAlpha=1;
  writeFileSync(`${dir}/desktop-before.png`,c.toBuffer('image/png'));
 }
}
console.log('Native Canvas desktop before/after and portrait preview saved. Browser playback not verified.');
