// Authored crop and colour grading of the existing model render. No generated art.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const require=createRequire(import.meta.url);
const {createCanvas,loadImage}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');

export function polishJumpscare(source){
  const out=createCanvas(256,256),ctx=out.getContext('2d');
  // Remove unused space over the skull without stretching the face.
  ctx.drawImage(source,0,source.height-source.width,source.width,source.width,0,0,256,256);
  const pixels=ctx.getImageData(0,0,256,256),d=pixels.data;
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const i=(y*256+x)*4;if(!d[i+3])continue;
    const r=d[i],g=d[i+1],b=d[i+2],lum=r*.2126+g*.7152+b*.0722;
    const edge=Math.min(1,((x-128)/145)**2+((y-116)/215)**2);
    const shade=1-edge*.3;
    // Keep the station's muted olive skin and existing skin detail. Amber
    // irises retain their colour, with less saturated yellow glare.
    const eye=r>g*1.3&&g>b*1.6&&r>80;
    const saturation=eye?.62:.78;
    for(let c=0;c<3;c++){
      const color=lum+(d[i+c]-lum)*saturation;
      d[i+c]=Math.max(0,(color-12)*1.17)*shade*(eye?.83:1);
    }
    // The model close-up ends inside the mouth. Hide that crop boundary on
    // tall viewports instead of presenting a hard horizontal image edge.
    d[i+3]*=Math.min(1,(255-y)/26);
  }
  ctx.putImageData(pixels,0,0);return out;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const sourcePath='assets/creature/game-face-source.png';
  if(!existsSync(sourcePath))writeFileSync(sourcePath,readFileSync('assets/creature/game-face.png'));
  const face=polishJumpscare(await loadImage(sourcePath)).toBuffer('image/png');
  writeFileSync('assets/creature/game-face.png',face);
  const module=readFileSync('creature-asset.js','utf8');
  if(!/export const CREATURE_FACE = "[^"]*";/.test(module))throw Error('Missing embedded jumpscare');
  writeFileSync('creature-asset.js',module.replace(/export const CREATURE_FACE = "[^"]*";/,`export const CREATURE_FACE = "data:image/png;base64,${face.toString('base64')}";`));
  console.log(`Updated existing jumpscare: 256x256, ${face.length} bytes; original preserved.`);
}
