import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {WORLD,canOccupy} from '../world.js';
import {createGame} from '../simulation.js';
import {StationRenderer} from '../renderer.js';
import {cameraBasis,projectPoint} from '../camera.js';
const require=createRequire(import.meta.url),{createCanvas}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');
const canvas=()=>{const c=createCanvas(640,400);Object.defineProperties(c,{clientWidth:{value:640},clientHeight:{value:400}});return c;};
globalThis.document={createElement:canvas};
const r=new StationRenderer(canvas()),g=createGame();g.phase='audit';
const signs=WORLD.geometry.filter(b=>b.entranceSign),sheet=createCanvas(1280,Math.ceil(signs.length/3)*285),ctx=sheet.getContext('2d');
ctx.fillStyle='#101810';ctx.fillRect(0,0,sheet.width,sheet.height);
const dir='qa/evidence/entrance-signs';mkdirSync(dir,{recursive:true});let checks=0;
for(const [i,sign] of signs.entries()){
 const [nx,ny]={east:[1,0],west:[-1,0],north:[0,-1],south:[0,1]}[sign.face],cx=(sign.x1+sign.x2)/2,cy=(sign.y1+sign.y2)/2;
 const distance=[1.8,1.4,1,.8,2.2].find(d=>canOccupy(cx+nx*d,cy+ny*d,.18));assert.ok(distance);
 Object.assign(g.player,{x:cx+nx*distance,y:cy+ny*distance,yaw:Math.atan2(-ny,-nx),pitch:.1});
 for(const angle of [-.35,0,.35]){
  g.player.yaw=Math.atan2(-ny,-nx)+angle;r.render(g,0);assert.ok(r.frame.data.every((v,n)=>n%4!==3||v===255));checks++;
  const p=projectPoint({x:cx,y:cy,z:sign.base+sign.height/2},g.player,WORLD.eyeHeight,cameraBasis(g.player.yaw,g.player.pitch));
  const projection=r.width/(2*r.planeScale),px=Math.floor(r.width/2+p.x/p.z*projection),py=Math.floor(r.height/2-p.y/p.z*projection);
  assert.ok(r.depth[py*r.width+px]>=p.z-.06,`${sign.id}: another prop must not cover its title`);
  writeFileSync(`${dir}/${sign.id}-${angle}.png`,r.canvas.toBuffer('image/png'));
  if(angle===0){ctx.drawImage(r.canvas,i%3*426,Math.floor(i/3)*285,426,266);ctx.fillStyle='#c5cbb9';ctx.font='12px monospace';ctx.fillText(sign.name,i%3*426+8,Math.floor(i/3)*285+280);}
 }
}
writeFileSync(`${dir}/gallery.png`,sheet.toBuffer('image/png'));console.log(`${signs.length} signs; ${checks} native scene renders passed. Browser UI not verified.`);
