// Real procedural textures and scene pixels in offline native Canvas. This
// fixture does not operate a browser or establish browser frame rate.
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {StationRenderer} from '../renderer.js';
import {createGame} from '../simulation.js';
const require=createRequire(import.meta.url);
const {createCanvas,loadImage}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');
const canvas=(w=800,h=500)=>{const c=createCanvas(w,h);Object.defineProperties(c,{clientWidth:{value:w},clientHeight:{value:h}});return c;};
globalThis.document={createElement:()=>canvas()};mkdirSync('qa/evidence',{recursive:true});
const view=canvas(),renderer=new StationRenderer(view),timings=[];
const scenes=[
 ['wall',{x:8.6,y:11.8,yaw:Math.PI,pitch:0}],
 ['wall-side',{x:9.6,y:12.9,yaw:Math.atan2(-1.2,-3.58),pitch:.02}],
 ['booth',{x:9,y:20.8,yaw:-Math.PI/2,pitch:0}],
 ['booth-pitched',{x:9,y:20.8,yaw:-Math.PI/2,pitch:.08}],
 ['booth-side',{x:11.6,y:20.8,yaw:Math.atan2(-2.2,-2.6),pitch:.04}],
 ['booth-wall-occlusion',{x:12.5,y:19.22,yaw:Math.PI,pitch:0}],
 ['body-inside',{x:9.8,y:18.75,yaw:Math.PI,pitch:-.08}],
 ['workbench',{x:24.4,y:6.24,yaw:Math.PI/2,pitch:-.42}],
 ['workbench-side',{x:22.3,y:6.24,yaw:Math.atan2(.61,2.2),pitch:-.25}],
 ['storage',{x:21.5,y:6.22,yaw:Math.atan2(1.18,-3),pitch:-.12}],
 ['empty-boxes',{x:20.75,y:6.6,yaw:Math.atan2(.9,-1.2),pitch:-.70}],
 ['exit',{x:14.5,y:3.5,yaw:-Math.PI/2,pitch:.08}],
 ['exit-side',{x:15.5,y:3.4,yaw:Math.atan2(-2.3,-1),pitch:.08}],
 ['hand-standing',{x:10.8,y:23.4,yaw:-2.55,pitch:0}],
 ['hand-walk',{x:10.8,y:23.4,yaw:-2.55,pitch:-.15},'walk'],
 ['hand-run',{x:10.8,y:23.4,yaw:-2.55,pitch:.15},'run'],
 ['hand-crouch',{x:10.8,y:23.4,yaw:-2.55,pitch:-.15},'crouch'],
];
for(const [name,player,action] of scenes){
 const game=createGame();Object.assign(game.player,player);renderer.setFov(85);
 if(action){game.moving=true;game.sprinting=action==='run';game.crouching=action==='crouch';}
 renderer.render(game,3);writeFileSync(`qa/evidence/round13-${name}.png`,view.toBuffer('image/png'));
 const samples=[];for(let i=0;i<15;i++){const start=performance.now();renderer.render(game,3);if(i>=5)samples.push(performance.now()-start);}
 samples.sort((a,b)=>a-b);timings.push({scene:name,resolution:[renderer.width,renderer.height],medianMs:+samples[5].toFixed(2),upperMs:+samples[9].toFixed(2)});
}
for(const [name,w,h] of [['hand-portrait',320,640],['hand-wide',1280,720]]){
 const c=canvas(w,h),r=new StationRenderer(c),game=createGame();game.moving=true;game.sprinting=true;r.render(game,3);writeFileSync(`qa/evidence/round13-${name}.png`,c.toBuffer('image/png'));
}
for(const name of ['booth','workbench']){
 const player=scenes.find(s=>s[0]===name)[1],game=createGame();Object.assign(game.player,player);renderer.renderScale=.55;renderer.resize();const samples=[];
 for(let i=0;i<15;i++){const start=performance.now();renderer.render(game,3);if(i>=5)samples.push(performance.now()-start);}
 samples.sort((a,b)=>a-b);timings.push({scene:name+' adaptive floor',resolution:[renderer.width,renderer.height],medianMs:+samples[5].toFixed(2),upperMs:+samples[9].toFixed(2)});
}
const sheet=createCanvas(960,740),ctx=sheet.getContext('2d');ctx.fillStyle='#0c1811';ctx.fillRect(0,0,960,740);ctx.fillStyle='#d4d7bc';ctx.font='19px monospace';ctx.fillText('LRT / OFFLINE RENDER CHECKS',18,28);
const cells=[['wall','Readable wall message'],['booth','Faceted slumped body'],['workbench','Workbench materials'],['storage','Empty boxes and lockers'],['exit','Exit door and hardware'],['hand-standing','Flashlight grip detail']];
for(let i=0;i<cells.length;i++){
 const [name,label]=cells[i],x=i%2*480,y=50+Math.floor(i/2)*230,img=await loadImage(`qa/evidence/round13-${name}.png`);
 if(name==='hand-standing')ctx.drawImage(img,img.width*.64,img.height*.60,img.width*.36,img.height*.40,x,y,480,200);
 else ctx.drawImage(img,x,y,480,200);
 ctx.fillStyle='#d4d7bc';ctx.font='15px monospace';ctx.fillText(label,x+10,y+221);
}
writeFileSync('qa/evidence/round13-contact-sheet.png',sheet.toBuffer('image/png'));
writeFileSync('qa/evidence/round13-offline-timings.json',JSON.stringify({scope:'Offline native Canvas, not browser FPS',timings},null,2));
console.log(JSON.stringify(timings));
