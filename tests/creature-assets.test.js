import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {CREATURE_META,CREATURE_ATLAS,CREATURE_FACE} from '../creature-asset.js';
import {StationRenderer} from '../renderer.js';
const require=createRequire(import.meta.url);
const {createCanvas,loadImage}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');
const imagePromise=loadImage(CREATURE_ATLAS);
const canvas=()=>{const c=createCanvas(400,250);Object.defineProperties(c,{clientWidth:{value:400},clientHeight:{value:250}});return c;};
async function fixture(run){const prior=globalThis.document;globalThis.document={createElement:canvas};try{const r=new StationRenderer(canvas());r.prepareCreature(await imagePromise);await run(r);}finally{if(prior===undefined)delete globalThis.document;else globalThis.document=prior;}}

test('baked creature has transparent margins, distinct directional views and a bounded pixel cache',async()=>{
 await fixture(r=>{
  assert.equal(r.creatureLoaded,true);assert.equal(r.enemyViews.length,CREATURE_META.views);
  let bytes=0;const viewHashes=new Set();
  for(const row of r.enemyViews){
   assert.equal(row.length,CREATURE_META.frames);const poses=new Set();
   for(const texture of row){
    const data=r.spritePixels.get(texture);bytes+=data.byteLength;
    let visible=0,empty=0;for(let i=3;i<data.length;i+=4){if(data[i])visible++;else empty++;}
    assert.ok(visible>1000&&empty>1000,'every pose must contain a silhouette and transparent background');
    poses.add(createHash('sha256').update(data).digest('hex'));
   }
   assert.ok(poses.size>=4,'gait frames must contain actual articulation');
   viewHashes.add(createHash('sha256').update(r.spritePixels.get(row[0])).digest('hex'));
  }
  assert.equal(viewHashes.size,CREATURE_META.views);assert.equal(bytes,CREATURE_META.decodedPixelBytes);assert.ok(bytes<21*1024*1024);
 });
});

test('rig-baked walk cache selects every direction and is stable without simulation time',async()=>{
 await fixture(r=>{
  const enemy={x:0,y:0,yaw:0,moving:true,walkCycle:0};
  for(let view=0;view<CREATURE_META.views;view++)for(let frame=0;frame<CREATURE_META.walkingFrames;frame++){
   enemy.walkCycle=(frame+.1)*Math.PI*2/CREATURE_META.walkingFrames;
   const player={x:Math.cos(view*Math.PI*2/CREATURE_META.views),y:Math.sin(view*Math.PI*2/CREATURE_META.views)};
   assert.equal(r.enemyTexture(enemy,player),r.enemyViews[(CREATURE_META.views-view)%CREATURE_META.views][frame]);
  }
  enemy.moving=false;assert.equal(r.enemyTexture(enemy,{x:1,y:0}),r.enemyViews[0][CREATURE_META.idleFrame]);
  enemy.moving=true;const frozen=r.enemyTexture(enemy,{x:1,y:0});
  for(let i=0;i<30;i++)assert.equal(r.enemyTexture(enemy,{x:1,y:0}),frozen);
 });
});

test('breathing uses distinct cached poses, loops continuously and does not advance from rendering',async()=>{
 await fixture(r=>{
  const enemy={x:0,y:0,yaw:0,moving:false,animationTime:0},player={x:1,y:0},seen=new Set();
  for(let i=0;i<CREATURE_META.idleFrames;i++){
   enemy.animationTime=(i+.1)*CREATURE_META.idleDuration/CREATURE_META.idleFrames;
   const frame=r.enemyTexture(enemy,player);assert.equal(frame,r.enemyViews[0][CREATURE_META.idleFrame+i]);
   seen.add(createHash('sha256').update(r.spritePixels.get(frame)).digest('hex'));
   for(let j=0;j<20;j++)assert.equal(r.enemyTexture(enemy,player),frame);
  }
  assert.equal(seen.size,CREATURE_META.idleFrames);
  enemy.animationTime=0;const first=r.enemyTexture(enemy,player);enemy.animationTime=CREATURE_META.idleDuration;assert.equal(r.enemyTexture(enemy,player),first);
 });
});

test('malformed creature atlas cannot replace the working cache',async()=>{
 await fixture(r=>{const old=r.enemyViews;assert.throws(()=>r.prepareCreature({width:1,height:1}),/dimensions/);assert.equal(r.enemyViews,old);});
});

test('jumpscare embeds the edited image and preserves its proportions and canvas state',async()=>{
 assert.deepEqual(Buffer.from(CREATURE_FACE.split(',')[1],'base64'),readFileSync(new URL('../assets/creature/game-face.png',import.meta.url)));
 const face=await loadImage(CREATURE_FACE);assert.equal(face.width,256);assert.equal(face.height,256);
 for(const [width,height] of [[640,400],[288,640]]){
  const draws=[],ctx={globalAlpha:.37,save(){this.saved=this.globalAlpha;},restore(){this.globalAlpha=this.saved;},fillRect(){},drawImage(...args){draws.push({args,alpha:this.globalAlpha});}};
  StationRenderer.prototype.drawCreatureDeath.call({ctx,width,height,enemyFace:face});
  const {args,alpha}=draws[0];assert.equal(alpha,1,'the face must not blend with the room behind it');
  assert.equal(args[3]/args[4],face.width/face.height);assert.equal(args[1]+args[3]/2,width/2);assert.equal(args[2]+args[4]/2,height/2);
  assert.equal(ctx.globalAlpha,.37,'death overlay must restore caller state');
 }
});
