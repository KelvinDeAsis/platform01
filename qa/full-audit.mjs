// Native Canvas scene audit. This is not browser, DOM layout or audio playback verification.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import {StationRenderer} from '../renderer.js';
import {createGame} from '../simulation.js';
import {WORLD,canOccupy} from '../world.js';
import {CREATURE_ATLAS} from '../creature-asset.js';
const require=createRequire(import.meta.url);
const {createCanvas,loadImage,GlobalFonts}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');
GlobalFonts.registerFromPath('assets/fonts/Caveat.ttf','Station Hand');
const canvas=(w=640,h=400)=>{const c=createCanvas(w,h);Object.defineProperties(c,{clientWidth:{value:w,writable:true},clientHeight:{value:h,writable:true}});return c;};
globalThis.document={createElement:()=>canvas(1,1)};
const dir='qa/evidence/full-audit';mkdirSync(dir,{recursive:true});
const r=new StationRenderer(canvas()),g=createGame();g.elapsed=30;g.phase='audit';
r.prepareCreature(await loadImage(CREATURE_ATLAS));
r.prepareTorch(await loadImage('assets/flashlight-hand-reference.png'));
const scenes=[
 ['staff',5.3,5.4,1.6,3.2],['staff-break',4.8,4.8,2.7,6.5],['security',10.4,4.8,8.4,1.8],
 ['maintenance',21.5,4.4,18.1,3.3],['workshop',21.5,6.5,25,7.3],['office',4.1,13.5,1.7,9.7],
 ['waiting',10.5,12.4,10.8,9.8],['control',25.3,11.2,23.8,9.6],['booth',11.1,21.6,9.1,18.8],
 ['platform',6.4,28.5,3.4,25],['platform-service',24.5,22.6,27.5,22.2],['service-aisle',19.8,23,17.1,21.5],
 ['concourse',14.5,22.5,14.5,16.5],['exit',14.5,5.3,14.5,1.4],['tunnel',5.35,42,3.2,45.8],
 ['ticket-shelves',3.8,13.5,3.9,15.5],['workshop-shelf',26.35,6.55,27.3,7.35],['control-rack',25.3,14.15,27.4,14.1],
 ['waiting-storage',8.1,9.5,6.6,9.5],['service-storage',19.1,23.6,17.4,23.6],['maintenance-spares',24.6,3.4,23.7,1.55],
 ['monster',14.5,20.5,14.5,18],
];
const gallery=createCanvas(1280,Math.ceil(scenes.length/4)*220),ctx=gallery.getContext('2d');
ctx.fillStyle='#121712';ctx.fillRect(0,0,gallery.width,gallery.height);
let frames=0;
const complete=()=>{r.render(g,g.elapsed);assert.ok(r.frame.data.every((v,i)=>i%4!==3||v===255),'opaque complete scene');assert.ok(r.depth.every(d=>Number.isFinite(d)&&d>0),'valid depth buffer');frames++;};
for(const [index,[name,x,y,tx,ty]] of scenes.entries()){
 assert.ok(canOccupy(x,y,.18),`${name}: camera must be outside collision`);
 const yaw=Math.atan2(ty-y,tx-x);
 Object.assign(g.player,{x,y,yaw,pitch:-.13});Object.assign(g.enemy,{x:14.5,y:18,yaw:Math.PI/2,moving:true,walkCycle:.8});
 r.setGraphics('auto');r.renderScale=1;r.resize();r.setFov(85);g.flashlight=true;g.power=false;g.crouching=false;complete();
 writeFileSync(`${dir}/${name}.png`,r.canvas.toBuffer('image/png'));
 ctx.drawImage(r.canvas,(index%4)*320,Math.floor(index/4)*220,320,200);
 ctx.fillStyle='#d2d1b8';ctx.font='12px monospace';ctx.fillText(name,(index%4)*320+6,Math.floor(index/4)*220+215);
 r.setGraphics('low');r.resize();
 for(const fov of [60,85,110])for(const flashlight of [false,true])for(const power of [false,true])for(const crouching of [false,true]){
  r.setFov(fov);Object.assign(g,{flashlight,power,crouching});complete();
 }
 g.flashlight=true;g.power=false;g.crouching=false;
 for(const fov of [60,85,110])for(const pitch of [-80,80]){r.setFov(fov);g.player.pitch=pitch*Math.PI/180;complete();}
 g.player.pitch=-.13;r.setFov(85);
 for(const offset of [-.6,.6]){g.player.yaw=yaw+offset;complete();writeFileSync(`${dir}/${name}-${offset<0?'left':'right'}.png`,r.canvas.toBuffer('image/png'));}
 console.log(`${name}: scene, FOV/light/power/crouch matrix, steep and oblique views passed`);
}
writeFileSync(`${dir}/gallery.png`,gallery.toBuffer('image/png'));
const viewports=[];
for(const [width,height] of [[360,800],[320,900],[390,844],[1920,1080]])for(const mode of ['auto','low']){
 r.canvas.clientWidth=width;r.canvas.clientHeight=height;r.setGraphics(mode);r.renderScale=r.maxRenderScale;r.resize();
 Object.assign(g.player,{x:14.5,y:20.5,yaw:-Math.PI/2,pitch:-.13});r.setFov(85);
 g.phase='playing';r.torchMotion=null;
 for(let i=0;i<=60;i++)r.updateTorchMotion(29+i/60,false,false,false,g.player,g.locomotion);
 assert.ok(Math.abs(r.width/r.height-width/height)<.003);
 complete();writeFileSync(`${dir}/${width}x${height}-${mode}.png`,r.canvas.toBuffer('image/png'));
 viewports.push({viewport:[width,height],mode,resolution:[r.width,r.height]});
}
const result={scope:'Native Canvas; excludes browser UI, device performance and audio listening',scenes:scenes.length,completeFrames:frames,viewports};
writeFileSync(`${dir}/results.json`,JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
