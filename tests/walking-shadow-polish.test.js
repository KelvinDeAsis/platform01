import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createGame,updateGame} from '../simulation.js';
import {WORLD} from '../world.js';
import {getEnemyView,monsterShadowAt,StationRenderer} from '../renderer.js';
import {CREATURE_ATLAS} from '../creature-asset.js';
const require=createRequire(import.meta.url),{createCanvas,loadImage}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');

test('lateral creature travel selects the profile facing the same screen direction',()=>{
 // Camera looks north: world +X is screen-right. Atlas view6 is the right-
 // facing profile (+Z-forward mesh observed from model-X); view2 faces left.
 const camera={x:0,y:4};
 assert.equal(getEnemyView({x:0,y:0,yaw:0},camera),6);
 assert.equal(getEnemyView({x:0,y:0,yaw:Math.PI},camera),2);
 assert.equal(getEnemyView({x:0,y:0,yaw:Math.PI/2},camera),0);
 assert.equal(getEnemyView({x:0,y:0,yaw:-Math.PI/2},camera),4);
});

test('strafing uses travelled distance, gentler vertical bob and a stable stopped gait',()=>{
 const forward=createGame(),side=createGame();
 for(const g of [forward,side])Object.assign(g.player,{x:14.5,y:20.5,yaw:0});
 updateGame(forward,.5,{forward:1});updateGame(side,.5,{strafe:1});
 assert.ok(Math.abs(forward.locomotion.distance-side.locomotion.distance)<1e-8);
 assert.ok(Math.abs(forward.locomotion.phase-side.locomotion.phase)<1e-8);
 assert.ok(side.locomotion.strafe>.99&&Math.abs(side.locomotion.forward)<1e-8);
 forward.locomotion.phase=side.locomotion.phase=Math.PI/4;
 const bob=g=>StationRenderer.prototype.walkBob.call({height:400},g,0);
 assert.ok(Math.abs(bob(side))<Math.abs(bob(forward))*.6);
 const wall=createGame();Object.assign(wall.player,{x:15.8,y:20.5,yaw:0});updateGame(wall,.5,{forward:1});
 const phase=wall.locomotion.phase;updateGame(wall,.5,{forward:1});assert.equal(wall.locomotion.phase,phase,'blocked input cannot keep stepping');
 side.phase='pause';const frozen=JSON.stringify(side.locomotion);updateGame(side,1,{strafe:-1});assert.equal(JSON.stringify(side.locomotion),frozen);
});

test('cast shadows follow pose alpha and do not fill transparent gaps or shade in front of the creature',()=>{
 const mask=new Uint8ClampedArray(16*16*4);for(let y=0;y<16;y++)for(let x=0;x<8;x++)mask[(y*16+x)*4+3]=255;
 const s={x:0,y:2,z:0,height:2.3,radius:.4,lx:0,ly:0,eye:1.5,nx:0,ny:1,distance:2,width:2,imageHeight:2.5,base:-.15,mask,textureWidth:16,textureHeight:16};
 assert.ok(monsterShadowAt(s,1,4,0,true)<.2,'opaque pose pixels must cast shade');
 assert.equal(monsterShadowAt(s,-1,4,0,true),1,'transparent pose pixels must pass light');
 assert.equal(monsterShadowAt(s,0,1,0,true),1,'receivers in front cannot be shadowed');
 mask.fill(0);assert.equal(monsterShadowAt(s,1,4,0,true),1,'an empty silhouette cannot cast a capsule ghost');
});

test('all taller creature poses rest on the floor and fit below the station ceiling',async()=>{
 const prior=globalThis.document;const canvas=()=>{const c=createCanvas(320,200);Object.defineProperties(c,{clientWidth:{value:320},clientHeight:{value:200}});return c;};
 globalThis.document={createElement:canvas};
 try{
  const r=new StationRenderer(canvas());r.prepareCreature(await loadImage(CREATURE_ATLAS));let maximum=0;
  for(const row of r.enemyViews)for(const texture of row){
   const pixels=r.spritePixels.get(texture),bounds=r.spriteRowBounds.get(pixels);let first=0,last=texture.height-1;
   while(bounds[first*2+1]<0)first++;while(bounds[last*2+1]<0)last--;
   const base=r.enemyBase(texture),bottom=base+r.enemySize.height*(1-(last+1)/texture.height),top=base+r.enemySize.height*(1-first/texture.height);
   assert.ok(Math.abs(bottom-.003)<1e-8);assert.ok(top<WORLD.ceilingHeight);maximum=Math.max(maximum,top);
  }
  assert.ok(maximum>2.2&&maximum<2.45);assert.equal(WORLD.enemyPhysics.height,2.3);
 }finally{if(prior===undefined)delete globalThis.document;else globalThis.document=prior;}
});
