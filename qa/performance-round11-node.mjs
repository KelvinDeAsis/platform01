// CPU-only synthetic Canvas comparison. Does not rasterise real textures,
// fonts, flashlight overlay, or browser/GPU canvas painting.
import {StationRenderer as Original} from './renderer-before-round11.js';
import {StationRenderer as Current} from '../renderer.js';
import {createGame} from '../simulation.js';

function mockCanvas(){
 const canvas={width:711,height:400,clientWidth:960,clientHeight:540};
 const gradient=()=>({addColorStop(){}});
 const ctx={createImageData:(width,height)=>({data:new Uint8ClampedArray(width*height*4),width,height}),createLinearGradient:gradient,createRadialGradient:gradient};
 ctx.getImageData=(x,y,width,height)=>{
  const data=new Uint8ClampedArray(width*height*4);
  for(let py=0;py<height;py++)for(let px=0;px<width;px++){
   const i=(py*width+px)*4;data[i]=(px*3+py*7)%256;data[i+1]=(px*7+py*11)%256;data[i+2]=(px*13+py*3)%256;
   // Synthetic sprite silhouette exercises transparent margins and interior
   // holes. Every other texture is opaque and position encoded.
   const sprite=width===128&&height===192;
   data[i+3]=sprite&&(Math.abs(px-width/2)>18+20*Math.abs(Math.sin(py*.06))||(px+py)%19===0)?0:255;
  }
  return {data,width,height};
 };
 for(const name of ['putImageData','fillRect','strokeRect','beginPath','moveTo','lineTo','bezierCurveTo','stroke','fill','closePath','ellipse','arc','quadraticCurveTo','save','restore','translate','rotate','fillText','drawImage'])ctx[name]=()=>{};
 canvas.getContext=()=>ctx;return canvas;
}
globalThis.document={createElement:()=>mockCanvas()};
const pair={baseline:new Original(mockCanvas()),optimized:new Current(mockCanvas())};
const scenes=[['Normal spawn',null],['Close booth',{x:9.6,y:20,yaw:-Math.PI/2}],['Close lockers',{x:10.4,y:2.15,yaw:0}],['Creature 0.75 m',{x:14.5,y:16.25,yaw:-Math.PI/2},true],['Creature 0.4 m',{x:14.5,y:15.9,yaw:-Math.PI/2},true],['Extended train',{x:7.3,y:28.5,yaw:Math.PI}],['Tunnel approach',{x:5.35,y:30.5,yaw:Math.PI/2}],['Tunnel interior',{x:5.35,y:40.9,yaw:Math.PI/2}],['Moving creature',{x:14.5,y:17,yaw:-Math.PI/2},true,true]];
const stats=samples=>{const s=[...samples].sort((a,b)=>a-b);return {medianMs:+((s[23]+s[24])/2).toFixed(3),p95Ms:+s[45].toFixed(3),samples:s.length};};
const report={limitation:'CPU-only Node with synthetic position-encoded textures and no-op Canvas painting. Not real browser FPS or visual appearance validation.',resolution:[pair.baseline.width,pair.baseline.height],fov:85,warmupFrames:12,batches:4,framesPerBatch:12,rows:[]};
for(const [index,[name,player,creature,motion]] of scenes.entries()){
 const games={};for(const label of ['baseline','optimized']){const game=games[label]=createGame();Object.assign(game.player,player||{});game.elapsed=30;if(creature)Object.assign(game.enemy,{x:14.5,y:15.5,yaw:Math.PI/2,moving:true,walkCycle:Math.PI/2});}
 const pose=(game,i)=>{if(motion){game.player.x=14.5+Math.sin(i*Math.PI/6)*.12;game.player.y=17+Math.cos(i*Math.PI/6)*.2;game.player.yaw=-Math.PI/2+Math.sin(i*Math.PI/6)*.2;game.enemy.walkCycle=i*Math.PI/6;}};
 for(let i=0;i<12;i++)for(const label of ['baseline','optimized']){pose(games[label],i);pair[label].render(games[label],30);}
 const samples={baseline:[],optimized:[]},batchMedians={baseline:[],optimized:[]};
 for(let batch=0;batch<4;batch++)for(const label of (index+batch)%2?['optimized','baseline']:['baseline','optimized']){
  const values=[];for(let i=0;i<12;i++){pose(games[label],i);const start=performance.now();pair[label].render(games[label],30);const elapsed=performance.now()-start;values.push(elapsed);samples[label].push(elapsed);}
  values.sort((a,b)=>a-b);batchMedians[label].push(+((values[5]+values[6])/2).toFixed(3));
 }
 const pixelDifferences=[];
 for(const i of motion?[0,3,6,9]:[0]){
  for(const label of ['baseline','optimized']){pose(games[label],i);pair[label].render(games[label],30);}
  const a=pair.baseline.frame.data,b=pair.optimized.frame.data;let changed=0,max=0,total=0;
  for(let p=0;p<a.length;p+=4){let dirty=false;for(let c=0;c<3;c++){const d=Math.abs(a[p+c]-b[p+c]);total+=d;max=Math.max(max,d);dirty||=d!==0;}if(dirty)changed++;}
  pixelDifferences.push({pose:i,changedPixels:changed,maxChannel:max,meanRGB:+(total/(a.length*.75)).toFixed(6)});
 }
 const row={scene:name,baseline:stats(samples.baseline),optimized:stats(samples.optimized),batchMedians,pixelDifferences};row.medianReductionPercent=+(100*(1-row.optimized.medianMs/row.baseline.medianMs)).toFixed(1);report.rows.push(row);
}
console.log(JSON.stringify(report,null,2));
