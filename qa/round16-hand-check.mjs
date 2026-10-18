import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {StationRenderer} from '../renderer.js';
import {createGame} from '../simulation.js';
const require=createRequire(import.meta.url);
const {createCanvas,loadImage}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');
const canvas=(w=800,h=500)=>{const c=createCanvas(w,h);Object.defineProperties(c,{clientWidth:{value:w},clientHeight:{value:h}});return c;};
globalThis.document={createElement:()=>canvas(1,1)};mkdirSync('qa/evidence',{recursive:true});
const view=canvas(),r=new StationRenderer(view),image=await loadImage('assets/flashlight-hand-reference.png');r.prepareTorch(image);
const frames=[],game=createGame();
const save=(name,time)=>{r.render(game,time);writeFileSync(`qa/evidence/round16-hand-${name}.png`,view.toBuffer('image/png'));frames.push({name,time,motion:r.torchMotion?{x:r.torchMotion.x,y:r.torchMotion.y,angle:r.torchMotion.angle}:null});};
save('equip',0);
for(let i=1;i<=60;i++){r.updateTorchMotion(i/60,false,false,false,game.player);if(i===12)save('raise',i/60);}
save('idle',1);
game.moving=true;game.sprinting=true;
for(let i=61;i<=120;i++)r.updateTorchMotion(i/60,true,true,false,game.player);
save('run-a',2);
for(let i=121;i<=138;i++)r.updateTorchMotion(i/60,true,true,false,game.player);
save('run-b',2.3);
game.moving=false;game.sprinting=false;game.crouching=true;
for(let i=139;i<=168;i++)r.updateTorchMotion(i/60,false,false,true,game.player);
save('crouch',2.8);
game.flashlight=false;save('off',2.8);assert.equal(r.torchMotion,null);
const off=view.getContext('2d').getImageData(0,0,view.width,view.height).data;
game.flashlight=true;game.battery=0;r.render(game,2.8);
assert.deepEqual(view.getContext('2d').getImageData(0,0,view.width,view.height).data,off,'empty battery and flashlight-off must both hide the overlay');
game.battery=100;game.crouching=false;save('reequip',3);
for(let i=181;i<=240;i++)r.updateTorchMotion(i/60,false,false,false,game.player);
save('settled',4);
const start=performance.now();for(let i=1;i<=300;i++)r.drawTorch(4+i/60,true,true,true,false,game);
const meanOverlayMs=(performance.now()-start)/300;
for(const [name,w,h] of [['portrait',320,640],['wide',1280,720]]){
 const c=canvas(w,h),renderer=new StationRenderer(c);renderer.torchFrames=r.torchFrames;renderer.torchLightFrames=r.torchLightFrames;
 for(let i=0;i<=60;i++)renderer.updateTorchMotion(i/60,true,true,false,game.player);
 renderer.render(game,1);writeFileSync(`qa/evidence/round16-hand-${name}.png`,c.toBuffer('image/png'));
}
const sheet=createCanvas(960,930),ctx=sheet.getContext('2d');ctx.fillStyle='#101912';ctx.fillRect(0,0,960,930);ctx.fillStyle='#d9ddcc';ctx.font='18px monospace';ctx.fillText('LRT / HAND MOTION / OFFLINE RENDER',16,27);
for(const [i,name,label] of [[0,'equip','Equip begins'],[1,'idle','Gentler filter / settled'],[2,'run-a','Running phase A'],[3,'run-b','Running phase B'],[4,'crouch','Crouched'],[5,'off','Flashlight off / hand hidden']]){
 const x=i%2*480,y=48+Math.floor(i/2)*280,img=await loadImage(`qa/evidence/round16-hand-${name}.png`);ctx.drawImage(img,x,y,480,250);ctx.fillStyle='#d9ddcc';ctx.font='15px monospace';ctx.fillText(label,x+12,y+271);
}
writeFileSync('qa/evidence/round16-hand-contact-sheet.png',sheet.toBuffer('image/png'));
const result={scope:'Offline native Canvas, not browser FPS',flashlightOffAndEmptyBatteryHideHand:true,meanOverlayMs:+meanOverlayMs.toFixed(4),frames};
writeFileSync('qa/evidence/round16-hand-checks.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
