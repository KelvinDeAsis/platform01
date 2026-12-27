import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {StationRenderer} from '../renderer.js';
import {createGame} from '../simulation.js';
const require=createRequire(import.meta.url);
const {createCanvas}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');

test('opaque raster writes preserve lighting, translucent blending and depth',()=>{
  const r=Object.create(StationRenderer.prototype);r.width=8;r.height=8;
  r.frame={data:new Uint8ClampedArray(8*8*4)};r.depth=new Float32Array(64);
  r.wallBeam=new Float32Array(64).fill(.4);
  const surface={data:new Uint8ClampedArray([100,150,200,255]),width:1,height:1};
  const triangle={a:{x:0,y:0,q:.5,u:0,v:0},b:{x:8,y:0,q:.5,u:0,v:0},c:{x:0,y:8,q:.5,u:0,v:0},surface,shadeFactor:.8,ambient:.3};
  for(const emissive of [true,false])for(const flashlight of [true,false])for(const [opacity,texelAlpha] of [[1,255],[1,128],[.4,255],[1,0]]){
    for(let i=0;i<64;i++)r.frame.data.set([9,17,25,255],i*4);r.depth.fill(Infinity);
    surface.data[3]=texelAlpha;r.rasterTriangle({...triangle,opacity,emissive},flashlight);
    const alpha=texelAlpha/255*opacity;
    const fog=1+2*.082+4*.004,beam=flashlight?.4/(1+4*.043)/fog:0,shade=emissive?.8:Math.max(.025,Math.min(1.22,.3/fog+beam))*.8;
    // The flashlight is slightly warm: a little more red, a little less blue.
    const warm=emissive?0:beam*.8;
    const expected=new Uint8ClampedArray([9*(1-alpha)+(100*(shade+warm*.07)+3)*alpha,17*(1-alpha)+(150*shade+5)*alpha,25*(1-alpha)+(200*(shade-warm*.15)+4)*alpha,255]);
    assert.deepEqual(r.frame.data.slice(36,40),expected);
    assert.equal(r.depth[9],opacity===1&&texelAlpha>0?2:Infinity);
    if(alpha>0){const front=r.frame.data.slice(36,40);r.rasterTriangle({...triangle,a:{...triangle.a,q:.25},b:{...triangle.b,q:.25},c:{...triangle.c,q:.25},opacity:1,emissive},flashlight);if(opacity===1)assert.deepEqual(r.frame.data.slice(36,40),front,'far surfaces stay occluded');}
  }
});

test('station material polish stays opaque and reuses its caches across view and power changes',()=>{
  const previous=globalThis.document;
  let allocations=0;
  globalThis.document={createElement:()=>{allocations++;return createCanvas(1,1);}};
  try{
    const canvas=createCanvas(320,200);
    Object.defineProperties(canvas,{clientWidth:{value:320},clientHeight:{value:200}});
    const r=new StationRenderer(canvas),g=createGame();
    const textures=[...r.textures,...['worktop-top','countertop-top','interior-controls-front','locker-door-front','bench-seat-top'].map(key=>r.surfaces.get(key).data)];
    for(const pixels of textures){
      let min=255,max=0;
      for(let i=0;i<pixels.length;i+=4){assert.equal(pixels[i+3],255);min=Math.min(min,pixels[i]);max=Math.max(max,pixels[i]);}
      assert.ok(max-min>20,'each opaque material retains readable surface detail');
    }
    const copies=textures.map(pixels=>pixels.slice());
    r.render(g,0); // Warm lazily cached overlays before checking steady-state work.
    const ready=allocations;
    for(const pitch of [0,-1.39,1.39])for(const power of [false,true]){
      g.player.pitch=pitch;g.power=power;r.render(g,0);
    }
    assert.equal(allocations,ready,'view changes must not allocate or bake new textures');
    textures.forEach((pixels,i)=>assert.deepEqual(pixels,copies[i],'lighting must not modify cached material pixels'));
  }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
});
