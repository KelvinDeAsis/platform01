import {readFileSync,writeFileSync} from 'node:fs';
import {WORLD,findPath,canOccupy,bodyClearPath} from '../world.js';
import {createGame,updateGame,interact} from '../simulation.js';
const proposed=JSON.parse(readFileSync('qa/interior-placement-plan.json'));
const routes=[];
for(const old of proposed.routes){
 const start=old.radius===.18?WORLD.spawn:WORLD.enemySpawn;
 let end=old.path.at(-1),path=[];
 if(end)path=findPath(start,end,old.radius);
 else{
  const note=WORLD.objects.find(o=>o.id===old.target);
  for(let dy=-.8;dy<=.8&&!path.length;dy+=.2)for(let dx=-.8;dx<=.8&&!path.length;dx+=.2){
   const p={x:note.x+dx,y:note.y+dy};if(Math.hypot(dx,dy)<=1&&canOccupy(p.x,p.y,old.radius)&&bodyClearPath(p,note,0)){const candidate=findPath(start,p,old.radius);if(candidate.length){path=candidate;end=p;}}
  }
 }
 routes.push({radius:old.radius,target:old.target,reachable:path.length>0,path});
}
const game=createGame();game.flashlight=false;const escape=[];
for(const f of game.objects.filter(o=>o.type==='fuse'))Object.assign(f,f.candidates[0],{candidateIndex:0});
for(const id of ['fuse-control','fuse-platform','fuse-staff','generator','generator-lever','evidence-tape','exit']){
 const target=game.objects.find(o=>o.id===id),path=findPath(game.player,target);
 if(!path.length)throw Error(`Missing escape path: ${id}`);
 for(const point of path){let attempts=0;while(Math.hypot(point.x-game.player.x,point.y-game.player.y)>.07){if(game.phase!=='playing'||attempts++>2000)throw Error(`Escape failed at ${id}`);game.player.yaw=Math.atan2(point.y-game.player.y,point.x-game.player.x);updateGame(game,1/60,{forward:1,sprint:game.tape||game.enemy.state==="chase",crouch:!game.tape&&game.enemy.state!=="chase"});}}
 game.player.yaw=Math.atan2(target.y-game.player.y,target.x-game.player.x);const event=interact(game);if(!event)throw Error(`Interaction failed: ${id}`);escape.push({id,event:event.type,elapsedSeconds:+game.elapsed.toFixed(2)});
}
if(game.phase!=='won')throw Error('Did not escape');
const data={status:'As built / approved interior design implemented',units:proposed.units,rooms:proposed.rooms,items:WORLD.interiorGroups,world:WORLD,routes,escape:{phase:game.phase,elapsedSeconds:+game.elapsed.toFixed(2),fuses:game.fuses,enemyActiveSeconds:+Math.max(0,game.elapsed-20).toFixed(2),steps:escape}};
writeFileSync('artifacts/interior-as-built.json',JSON.stringify(data,null,2));
writeFileSync('artifacts/map-blueprint.json',JSON.stringify(WORLD,null,2));
console.log(JSON.stringify({routeChecks:routes.length,passed:routes.filter(r=>r.reachable).length,escape:data.escape},null,2));
if(routes.some(r=>!r.reachable))process.exitCode=1;
