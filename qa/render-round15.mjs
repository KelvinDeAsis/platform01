import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {StationRenderer} from '../renderer.js';
import {createGame} from '../simulation.js';
const require=createRequire(import.meta.url);
const {createCanvas,loadImage}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');
const canvas=(w,h)=>{const c=createCanvas(w,h);Object.defineProperties(c,{clientWidth:{value:w},clientHeight:{value:h}});return c;};
globalThis.document={createElement:()=>canvas(1,1)};
mkdirSync('qa/evidence',{recursive:true});
const image=await loadImage('assets/flashlight-hand-reference.png'),view=canvas(800,500),r=new StationRenderer(view);
const start=performance.now();r.prepareTorch(image);const prepareMs=performance.now()-start;
const raw=canvas(192,173);raw.getContext('2d').drawImage(image,120,232,1134,1022,0,0,192,173);
const source=raw.getContext('2d').getImageData(0,0,192,173).data;
for(const frame of r.torchLightFrames){
 const pixels=frame.getContext('2d').getImageData(0,0,192,173).data;
 for(let i=3;i<pixels.length;i+=4)assert.equal(pixels[i],source[i],'grading must preserve source alpha at every shade');
}
const game=createGame(),lit=r.torchShade(game,true),unlit=r.torchShade(game,false);game.power=true;
assert.ok(lit>unlit);assert.ok(r.torchShade(game,false)>unlit,'power restoration must brighten the grip');
game.power=false;const x=game.player.x;game.player.x=Math.floor(x)-.50001;const left=r.torchShade(game,false);
game.player.x=Math.floor(x)-.49999;assert.ok(Math.abs(r.torchShade(game,false)-left)<.0001,'light sampling must be continuous across cell boundaries');
const timings=[];
for(const name of ['standing','off','powered','run','crouch','tunnel','tunnel-off','deep-tunnel-off']){
 const g=createGame();g.flashlight=!name.endsWith('off')&&name!=='off';g.power=name==='powered';
 g.moving=['run','crouch'].includes(name);g.sprinting=name==='run';g.crouching=name==='crouch';g.player.pitch=name==='run'?.5:name==='crouch'?-.65:0;
 if(name.startsWith('tunnel'))Object.assign(g.player,{x:5.35,y:31,yaw:Math.PI/2});
 if(name==='deep-tunnel-off')Object.assign(g.player,{x:5.35,y:40,yaw:Math.PI/2});
 r.render(g,3);writeFileSync(`qa/evidence/round15-hand-${name}.png`,view.toBuffer('image/png'));
 for(let i=0;i<10;i++)r.drawTorch(i/60,true,true,g.flashlight,false,g);
 const t=performance.now();for(let i=0;i<300;i++)r.drawTorch(i/60,true,true,g.flashlight,false,g);
 timings.push({view:name,meanOverlayMs:+((performance.now()-t)/300).toFixed(4),shade:+r.torchShade(g,g.flashlight).toFixed(4)});
}
for(const [name,w,h] of [['portrait',320,640],['wide',1280,720]]){
 const c=canvas(w,h),renderer=new StationRenderer(c);renderer.torchFrames=r.torchFrames;renderer.torchLightFrames=r.torchLightFrames;
 renderer.render(createGame(),3);writeFileSync(`qa/evidence/round15-hand-${name}.png`,c.toBuffer('image/png'));
}
const sheet=createCanvas(960,640),ctx=sheet.getContext('2d');ctx.fillStyle='#101912';ctx.fillRect(0,0,960,640);ctx.fillStyle='#d9ddcc';ctx.font='18px monospace';ctx.fillText('LRT / ENVIRONMENT GRADING / OFFLINE RENDER',16,27);
for(const [i,path,label] of [[0,'round14-hand-standing','Previous'],[1,'round15-hand-standing','Muted palette and coarse texture'],[2,'round15-hand-off','Flashlight off'],[3,'round15-hand-powered','Station power restored']]){
 const x=i%2*480,y=48+Math.floor(i/2)*280,img=await loadImage(`qa/evidence/${path}.png`);ctx.drawImage(img,x,y,480,250);ctx.fillStyle='#d9ddcc';ctx.font='15px monospace';ctx.fillText(label,x+12,y+271);
}
writeFileSync('qa/evidence/round15-contact-sheet.png',sheet.toBuffer('image/png'));
const result={scope:'Offline native Canvas; overlay costs include light sampling but exclude full scene render and browser presentation',prepareMs:+prepareMs.toFixed(2),alphaPreserved:true,lightResponseChecked:true,cacheCount:r.torchLightFrames.length,timings};
writeFileSync('qa/evidence/round15-grading-checks.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
