import test from 'node:test';
import assert from 'node:assert/strict';
import {WORLD} from '../world.js';
import {createGame} from '../simulation.js';
import {StationRenderer} from '../renderer.js';

function canvas(){
 const c={clientWidth:320,clientHeight:200},gradient=()=>({addColorStop(){}});
 const ctx={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),createLinearGradient:gradient,createRadialGradient:gradient};
 for(const n of ['putImageData','fillRect','strokeRect','beginPath','moveTo','lineTo','bezierCurveTo','quadraticCurveTo','stroke','fill','closePath','ellipse','arc','save','restore','translate','rotate','scale','fillText','drawImage'])ctx[n]=()=>{};
 c.getContext=()=>ctx;return c;
}
function fixture(size,run,geometry=[]){
 const priorDocument=globalThis.document,priorMap=WORLD.map,priorGeometry=WORLD.geometry;
 WORLD.map=Array.from({length:size},(_,y)=>Array.from({length:size},(_,x)=>x===0||y===0||x===size-1||y===size-1?'#':'.').join(''));WORLD.geometry=geometry;
 globalThis.document={createElement:canvas};
 try{
  const r=new StationRenderer(canvas());r.lightmap=WORLD.map.map(row=>Array(row.length).fill(.4));
  for(const texture of r.textures)for(let y=0;y<128;y++)for(let x=0;x<128;x++){
   const i=(y*128+x)*4;texture[i]=20+x*1.5;texture[i+1]=80;texture[i+2]=20+y;texture[i+3]=255;
  }
  const game=createGame();game.phase='audit';game.enemy=null;run(r,game);
 }finally{WORLD.map=priorMap;WORLD.geometry=priorGeometry;if(priorDocument===undefined)delete globalThis.document;else globalThis.document=priorDocument;}
}
test('the first vertical look preserves map-wall texture orientation in all four directions',()=>{
 fixture(5,(r,g)=>{
  Object.assign(g.player,{x:2.5,y:2.5});
  for(const fov of [60,85,110])for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){
   r.setFov(fov);Object.assign(g.player,{yaw,pitch:0});r.render(g,0);const level=new Uint8ClampedArray(r.frame.data);
   for(const pitch of [-.000011,.000011]){
    g.player.pitch=pitch;r.render(g,0);let total=0,count=0;
    // Central wall interior avoids genuine pixel boundary movement along the
    // wall silhouette, room corners, ceiling and floor after a small rotation.
    for(let y=Math.floor(r.height*.4);y<r.height*.6;y++)for(let x=Math.floor(r.width*.4);x<r.width*.6;x++){
     const i=(y*r.width+x)*4;total+=Math.abs(level[i]-r.frame.data[i]);count++;
    }
    assert.ok(total/count<1,`wall U must remain continuous at ${fov} FOV, yaw ${yaw}, pitch ${pitch}; mean red change=${total/count}`);
   }
  }
 });
});
test('fluorescent ceiling strips preserve their light output when vertical look begins',()=>{
 fixture(21,(r,g)=>{
  Object.assign(g.player,{x:2.5,y:1.5,yaw:0,pitch:0});r.setFov(85);
  const W=r.width,H=r.height,projection=W/(2*r.planeScale),eye=WORLD.eyeHeight;
  const x=Math.floor(W/2);let y=-1;
  for(let row=0;row<H/2;row++){
   const d=(WORLD.ceilingHeight-eye)*projection/(H/2-row-.5),wx=g.player.x+d,wy=g.player.y+d*(2*(x+.5)/W-1)*r.planeScale;
   if(d<17&&wx%1>.45&&wx%1<.53&&wy%1>.14&&wy%1<.86&&(Math.floor(wx)+Math.floor(wy))%5===0){y=row;break;}
  }
  assert.ok(y>=0,'fixture must sample inside a fluorescent strip');
  for(const power of [false,true]){
   g.power=power;g.player.pitch=0;r.render(g,0);const i=(y*W+x)*4,level=Array.from(r.frame.data.slice(i,i+3));
   for(const pitch of [-.000011,.000011]){
    g.player.pitch=pitch;r.render(g,0);const delta=Math.max(...level.map((channel,k)=>Math.abs(channel-r.frame.data[i+k])));
    assert.ok(delta<=1,`ceiling light must retain emission at pitch ${pitch}, power ${power}; channel change=${delta}`);
   }
  }
 });
});
test('map-wall exposure samples the open side of the same light cell when vertical look begins',()=>{
 fixture(5,(r,g)=>{
  r.lightmap=WORLD.map.map((row,y)=>Array.from(row,(_,x)=>.1+x*.09+y*.017));
  Object.assign(g.player,{x:2.5,y:2.5});g.flashlight=false;
  for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){
   Object.assign(g.player,{yaw,pitch:0});r.render(g,0);const level=new Uint8ClampedArray(r.frame.data);
   g.player.pitch=.000011;r.render(g,0);let total=0,count=0;
   for(let y=Math.floor(r.height*.4);y<r.height*.6;y++)for(let x=Math.floor(r.width*.4);x<r.width*.6;x++){
    const i=(y*r.width+x)*4;total+=Math.abs(level[i]-r.frame.data[i]);count++;
   }
   assert.ok(total/count<1,`wall ambient must use the same open cell, yaw ${yaw}; mean red change=${total/count}`);
  }
 });
});
test('long prop faces retain per-cell illumination and full-face texture coordinates as vertical look begins',()=>{
 const box={id:'long-lighting-test',type:'crate',x1:1.2,x2:7.8,y1:5,y2:5.3,base:0,height:2.2,solid:true};
 fixture(21,(r,g)=>{
  r.lightmap=WORLD.map.map(row=>Array.from(row,(_,x)=>.1+x*.09));
  for(const face of ['front','side','top','bottom']){
   const surface=r.surfaces.get('crate-'+face);for(let i=0;i<surface.data.length;i+=4){surface.data[i]=20+(i/4%surface.width)*128/surface.width;surface.data[i+1]=80;surface.data[i+2]=70;surface.data[i+3]=255;}
  }
  Object.assign(g.player,{x:4.5,y:3.5,yaw:Math.PI/2,pitch:0});g.flashlight=false;r.render(g,0);
  const level=new Uint8ClampedArray(r.frame.data);
  for(const pitch of [-.000011,.000011]){
   g.player.pitch=pitch;r.render(g,0);let total=0,count=0;
   for(let y=Math.floor(r.height*.4);y<r.height*.6;y++)for(let x=Math.floor(r.width*.2);x<r.width*.8;x++){
    const i=(y*r.width+x)*4;total+=Math.abs(level[i]-r.frame.data[i]);count++;
   }
   assert.ok(total/count<.2,`one long face must preserve its lighting across grid cells, pitch ${pitch}; mean red change=${total/count}`);
  }
 },[box]);
});
