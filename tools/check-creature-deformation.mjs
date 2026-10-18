import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
const page=await browser.newPage();await page.goto('http://127.0.0.1:4189/assets/creature/inspect.html');await page.waitForFunction(()=>window.assetReady);
const report=await page.evaluate(async()=>{
 window.stopInspection=true;
 const THREE=await import('/assets/creature/viewer/three.module.js'),model=window.creatureModel,meshes=[],bones=[];
 model.traverse(o=>{if(o.isSkinnedMesh)meshes.push(o);if(o.isBone)bones.push(o)});
 let restError=0,minY=Infinity,maxY=-Infinity,finite=true,ankleError=0;const vertex=new THREE.Vector3();
 model.updateMatrixWorld(true);
 for(const m of meshes){m.skeleton.update();for(let i=0;i<m.geometry.attributes.position.count;i++){m.getVertexPosition(i,vertex);restError=Math.max(restError,vertex.distanceTo(new THREE.Vector3().fromBufferAttribute(m.geometry.attributes.position,i)));}}
 const frames=[];
 for(let i=0;i<64;i++){
  const t=i/64;window.sampleCreaturePose('Walk',t);let frameMin=Infinity;
  for(const m of meshes)for(let j=0;j<m.geometry.attributes.position.count;j++){m.getVertexPosition(j,vertex);finite&&=Number.isFinite(vertex.x)&&Number.isFinite(vertex.y)&&Number.isFinite(vertex.z);frameMin=Math.min(frameMin,vertex.y);maxY=Math.max(maxY,vertex.y);}
  minY=Math.min(minY,frameMin);
  const ankles=[];
  for(const [name,offset]of [['LeftFoot',0],['RightFoot',.5]]){const a=bones.find(b=>b.name===name).getWorldPosition(new THREE.Vector3()),phase=(t+offset)%1;
   if(phase<.62){const expected=.172+.020*Math.max(0,Math.min(1,(phase-.50)/.12));ankleError=Math.max(ankleError,Math.abs(a.y-expected));}
   ankles.push({name,x:a.x,y:a.y,z:a.z});
  }
  frames.push({t,minY:frameMin,ankles});
 }
 window.sampleCreaturePose('Idle',0);
 return {joints:bones.length,skinnedMeshes:meshes.length,clips:window.creatureClips.map(c=>({name:c.name,duration:c.duration})),maxBindPoseError:restError,finiteDeformedPositions:finite,minAnimatedY:minY,maxAnimatedY:maxY,maxStanceAnkleHeightError:ankleError,frames};
});
writeFileSync('artifacts/creature/deformation-validation.json',JSON.stringify(report,null,2));console.log(JSON.stringify({...report,frames:undefined},null,2));
assert.equal(report.joints,23);assert.equal(report.finiteDeformedPositions,true);assert.ok(report.maxBindPoseError<1e-5);assert.ok(report.maxStanceAnkleHeightError<1e-5);assert.ok(report.minAnimatedY>-.015,'animated mesh must remain above the floor');
}finally{await browser.close();}
