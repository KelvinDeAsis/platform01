import {createRequire} from 'node:module';
import {writeFileSync,mkdirSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {StationRenderer} from '../renderer.js';
import {createGame,updateGame} from '../simulation.js';
import {CREATURE_ATLAS} from '../creature-asset.js';
const require=createRequire(import.meta.url);
const {createCanvas,loadImage}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas');
const canvas=(w=640,h=400)=>{const c=createCanvas(w,h);Object.defineProperties(c,{clientWidth:{value:w},clientHeight:{value:h}});return c;};
globalThis.document={createElement:()=>canvas(1,1)};mkdirSync('qa/evidence',{recursive:true});
const label=process.argv[2]||'current',view=canvas(),r=new StationRenderer(view);r.prepareCreature(await loadImage(CREATURE_ATLAS));
const game=createGame();game.elapsed=30;game.phase='audit';game.enemy.moving=true;
Object.assign(game.player,{x:14.5,y:23.5,yaw:-Math.PI/2,pitch:0});Object.assign(game.enemy,{x:14.5,y:19.5,yaw:Math.PI/2});
const ground=[];
for(const [name,yaw,pitch,light]of [['front',Math.PI/2,0,true],['side',0,0,true],['side-down',0,-.18,true],['off',Math.PI/2,-.18,false],['back',-Math.PI/2,0,true]]){
 game.player.pitch=pitch;game.flashlight=light;game.enemy.yaw=yaw;r.render(game,30);
 writeFileSync(`qa/evidence/walk-${label}-${name}.png`,view.toBuffer('image/png'));
}
const sheet=createCanvas(960,630),ctx=sheet.getContext('2d');ctx.fillStyle='#101912';ctx.fillRect(0,0,960,630);ctx.fillStyle='#d6d9c8';ctx.font='18px monospace';ctx.fillText(`LRT / SIDE GAIT / ${label.toUpperCase()} / OFFLINE RENDER`,16,26);
game.flashlight=true;game.player.pitch=-.12;game.enemy.yaw=0;
for(let i=0;i<12;i++){
 game.enemy.walkCycle=i*Math.PI/6;const tex=r.enemyTexture(game.enemy,game.player),rows=r.spriteRowBounds.get(r.spritePixels.get(tex));let last=tex.height-1;
 while(last>0&&rows[last*2+1]<0)last--;
 const base=r.enemyBase?r.enemyBase(tex):r.enemySize.base;
 ground.push({frame:i,footZ:+(base+r.enemySize.height*(1-(last+1)/tex.height)).toFixed(5)});
 if(i%2===0){r.render(game,30);const x=(i/2%3)*320,y=44+Math.floor(i/6)*280;ctx.drawImage(view,x,y,320,250);ctx.fillStyle='#d6d9c8';ctx.font='14px monospace';ctx.fillText(`Gait frame ${i}`,x+12,y+270);}
}
writeFileSync(`qa/evidence/walk-${label}-side-gait.png`,sheet.toBuffer('image/png'));
const timings=[];for(const scale of [1,.55])for(const pitch of [0,.2]){
 r.renderScale=scale;r.resize();game.player.pitch=pitch;const t=[];
 for(let i=0;i<18;i++){const start=performance.now();r.render(game,30);if(i>=6)t.push(performance.now()-start);}
 t.sort((a,b)=>a-b);timings.push({resolution:[r.width,r.height],pitch,medianMs:+t[6].toFixed(3)});
}
const playerMotion=[];for(const strafe of [-1,0,1]){
 const g=createGame();g.player.yaw=0;Object.assign(g.player,{x:14.5,y:20.5});
 for(let i=0;i<30;i++)updateGame(g,1/60,strafe?{strafe}:{forward:1});
 playerMotion.push({strafe,locomotion:g.locomotion||null,bob:r.walkBob?r.walkBob(g,1/4,false):null});
}
const result={scope:'Initialized offline native Canvas scenes, not browser FPS',enemySize:r.enemySize,ground,timings,playerMotion};
writeFileSync(`qa/evidence/walk-${label}-checks.json`,JSON.stringify(result,null,2));console.log(JSON.stringify(result));
