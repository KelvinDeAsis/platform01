import test from 'node:test';
import assert from 'node:assert/strict';
import {WORLD,isWall,canOccupy,findPath} from '../world.js';

test('room entrance signs are wall-backed, nonblocking and readable from reachable approaches',()=>{
 const signs=WORLD.geometry.filter(b=>b.entranceSign);assert.equal(signs.length,9);
 const names=new Set(signs.map(b=>b.name));
 for(const name of ['STAFF ROOM','SECURITY','GENERATOR ROOM','WORKSHOP','WAITING AREA','TICKET OFFICE','SIGNAL CONTROL','SERVICE CORRIDOR','PLATFORM SERVICE BAY'])assert.ok(names.has(name),name);
 for(const sign of signs){
  assert.equal(sign.solid,false);assert.ok(sign.base>=1.5&&sign.base+sign.height<2.1);
  assert.ok(Math.max(sign.x2-sign.x1,sign.y2-sign.y1)<=1.13&&sign.height<=.24,'entrance plaques stay compact');
  const [nx,ny]={east:[1,0],west:[-1,0],north:[0,-1],south:[0,1]}[sign.face];
  const x=(sign.x1+sign.x2)/2,y=(sign.y1+sign.y2)/2;
  assert.ok(isWall(x-nx*.08,y-ny*.08),`${sign.id}: backing wall`);
  assert.ok(!isWall(x+nx*.08,y+ny*.08),`${sign.id}: text faces usable space`);
  assert.ok([.8,1,1.4,1.8,2.2].some(d=>canOccupy(x+nx*d,y+ny*d,.18)&&findPath(WORLD.spawn,{x:x+nx*d,y:y+ny*d}).length),`${sign.id}: reachable reader`);
 }
 for(const [x,y] of [[12.5,4.5],[6.5,5.5],[16.5,4.5],[21.5,5.5],[12.5,12.5],[5.5,13.5],[16.5,12.5],[25.5,12.5],[16.5,21.5],[22.5,22.5]])assert.ok(canOccupy(x,y,.4),`${x},${y}: doorway remains clear`);
});
