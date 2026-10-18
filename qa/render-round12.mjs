// Offline Canvas rendering of initialized cameras. This is not browser input
// or browser FPS; it verifies the real textures, projection and raster output.
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {StationRenderer} from '../renderer.js';
import {createGame,interact} from '../simulation.js';
const require=createRequire(import.meta.url);
const {createCanvas,loadImage}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');
const canvas=(w=800,h=500)=>{const c=createCanvas(w,h);Object.defineProperties(c,{clientWidth:{value:w},clientHeight:{value:h}});return c;};
globalThis.document={createElement:()=>canvas()};
mkdirSync('qa/evidence',{recursive:true});
const view=canvas(),renderer=new StationRenderer(view);
const scenarios=[
 ['spawn',{x:10.8,y:23.4,yaw:-2.55,pitch:0}],
 ['fuse',{x:3.5,y:3.10,yaw:-Math.PI/2,pitch:-1.16}],
 ['fuse-side',{x:4.12,y:2.72,yaw:Math.atan2(-.22,-.62),pitch:-1.10}],
 ['note',{x:11.6,y:18.05,yaw:-Math.PI/2,pitch:-1.09}],
 ['note-read',{x:11.6,y:18.05,yaw:-Math.PI/2,pitch:-1.09},'read'],
 ['booth',{x:9.0,y:20.8,yaw:-Math.PI/2,pitch:.04}],
 ['booth-side',{x:11.6,y:20.8,yaw:Math.atan2(-2.2,-2.6),pitch:.04}],
 ['bench',{x:11.5,y:12.2,yaw:Math.PI,pitch:-.14},null,100],
 ['door',{x:10.4,y:14.2,yaw:Math.atan2(1.63,.65),pitch:0}],
 ['door-side',{x:12.5,y:14.6,yaw:Math.atan2(1.2,-1.4),pitch:-.15}],
 ['boarded',{x:25.8,y:19.5,yaw:Math.atan2(1.2,2.06),pitch:0}],
 ['boarded-side',{x:26.5,y:22.6,yaw:Math.atan2(-1.9,1.3),pitch:-.12}],
 ['creature',{x:14.5,y:16.25,yaw:-Math.PI/2,pitch:.15},'creature'],
 ...[60,85,110].flatMap(fov=>[
  [`down-${fov}`,{x:14.5,y:20.5,yaw:0,pitch:-80*Math.PI/180},null,fov],
  [`up-${fov}`,{x:14.5,y:20.5,yaw:0,pitch:80*Math.PI/180},null,fov]]),
];
const timings=[];
for(const [name,player,action,fov=85] of scenarios){
 const game=createGame();Object.assign(game.player,player);renderer.setFov(fov);
 if(action==='read')interact(game);
 if(action==='creature'){game.elapsed=30;Object.assign(game.enemy,{x:14.5,y:15.5,yaw:Math.PI/2,moving:true,walkCycle:1.5});}
 renderer.render(game,game.elapsed);
 writeFileSync(`qa/evidence/round12-${name}.png`,view.toBuffer('image/png'));
 const samples=[];for(let i=0;i<17;i++){const start=performance.now();renderer.render(game,game.elapsed);if(i>=5)samples.push(performance.now()-start);}
 samples.sort((a,b)=>a-b);timings.push({scene:name,resolution:[renderer.width,renderer.height],fov,medianMs:+samples[6].toFixed(2),p95Ms:+samples[11].toFixed(2)});
}
// Bound the extra pitched-view cost at the existing adaptive resolution floor.
for(const [name,player,action] of scenarios.filter(([name])=>['booth','creature'].includes(name))){
 const game=createGame();Object.assign(game.player,player);renderer.setFov(100);
 if(action==='creature'){game.elapsed=30;Object.assign(game.enemy,{x:14.5,y:15.5,yaw:Math.PI/2,moving:true,walkCycle:1.5});}
 renderer.renderScale=.55;renderer.resize();const samples=[];
 for(let i=0;i<17;i++){const start=performance.now();renderer.render(game,game.elapsed);if(i>=5)samples.push(performance.now()-start);}
 samples.sort((a,b)=>a-b);timings.push({scene:name+' / adaptive floor',resolution:[renderer.width,renderer.height],fov:100,medianMs:+samples[6].toFixed(2),p95Ms:+samples[11].toFixed(2)});
}
writeFileSync('qa/evidence/round12-offline-timings.json',JSON.stringify({scope:'Offline native Canvas; fixed resolution, not browser FPS',timings},null,2));
for(const [name,w,h,crouch] of [['portrait-hand',320,640,true],['wide-hand',1280,720,false]]){
 const c=canvas(w,h),r=new StationRenderer(c),game=createGame();game.moving=true;game.sprinting=!crouch;game.crouching=crouch;game.player.pitch=-.25;r.render(game,5);
 writeFileSync(`qa/evidence/round12-${name}.png`,c.toBuffer('image/png'));
}
const sheet=createCanvas(960,740),ctx=sheet.getContext('2d');ctx.fillStyle='#0d1813';ctx.fillRect(0,0,960,740);ctx.fillStyle='#d0d5bf';ctx.font='19px monospace';ctx.fillText('LRT / OFFLINE RENDER CHECKS',20,28);
const cells=[['fuse','Physical fuse'],['note','Floor paper'],['booth','Slumped booth body'],['bench','Opposing benches'],['door-side','Damaged door depth'],['boarded-side','Separate door planks']];
for(let i=0;i<cells.length;i++){const [name,label]=cells[i],x=i%2*480,y=50+Math.floor(i/2)*230;ctx.drawImage(await loadImage(`qa/evidence/round12-${name}.png`),x,y,480,200);ctx.fillStyle='#d0d5bf';ctx.font='15px monospace';ctx.fillText(label,x+12,y+221);}
writeFileSync('qa/evidence/round12-contact-sheet.png',sheet.toBuffer('image/png'));
console.log(JSON.stringify(timings));
