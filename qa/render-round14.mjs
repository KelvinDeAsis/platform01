import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {StationRenderer} from '../renderer.js';
import {createGame} from '../simulation.js';
const require=createRequire(import.meta.url);
const {createCanvas,loadImage}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');
const canvas=(w,h)=>{const c=createCanvas(w,h);Object.defineProperties(c,{clientWidth:{value:w},clientHeight:{value:h}});return c;};
globalThis.document={createElement:()=>canvas(1,1)};
const image=await loadImage('assets/flashlight-hand-reference.png');
mkdirSync('qa/evidence',{recursive:true});
const timings=[],views=[['standing',800,500],['walk',800,500],['run',800,500],['crouch',800,500],['off',800,500],['portrait',320,640],['wide',1280,720]];
for(const [name,w,h] of views){
 const c=canvas(w,h),r=new StationRenderer(c),game=createGame();r.prepareTorch(image);
 game.moving=['walk','run','crouch'].includes(name);game.sprinting=name==='run';game.crouching=name==='crouch';game.flashlight=name!=='off';
 game.player.pitch=name==='crouch'?-.65:name==='run'?.5:0;
 r.render(game,3);writeFileSync(`qa/evidence/round14-hand-${name}.png`,c.toBuffer('image/png'));
 // Measure the overlay separately from the software-rendered station.
 for(let i=0;i<10;i++)r.drawTorch(i/60,true,true,true,false);
 const start=performance.now();for(let i=0;i<300;i++)r.drawTorch(i/60,true,true,true,false);
 timings.push({view:name,resolution:[r.width,r.height],meanOverlayMs:+((performance.now()-start)/300).toFixed(4)});
}
const sheet=createCanvas(960,670),ctx=sheet.getContext('2d');ctx.fillStyle='#101912';ctx.fillRect(0,0,960,670);ctx.fillStyle='#d9ddcc';ctx.font='18px monospace';ctx.fillText('LRT / REFERENCE GRIP / OFFLINE RENDER',16,27);
const names=['standing','run','crouch','off'];
for(let i=0;i<names.length;i++){
 const x=i%2*480,y=48+Math.floor(i/2)*280,img=await loadImage(`qa/evidence/round14-hand-${names[i]}.png`);
 ctx.drawImage(img,x,y,480,250);ctx.fillStyle='#d9ddcc';ctx.font='15px monospace';ctx.fillText(names[i],x+12,y+271);
}
writeFileSync('qa/evidence/round14-contact-sheet.png',sheet.toBuffer('image/png'));
writeFileSync('qa/evidence/round14-overlay-timings.json',JSON.stringify({scope:'Offline native Canvas overlay draw cost, not browser FPS',timings},null,2));
console.log(JSON.stringify(timings));
