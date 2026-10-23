import test from 'node:test';
import assert from 'node:assert/strict';
import {WORLD} from '../world.js';
import {createGame,getTarget,interact,drainEvents} from '../simulation.js';
import {StationRenderer} from '../renderer.js';

function face(game,id,x,y){
 const object=WORLD.objects.find(o=>o.id===id),distance=Math.hypot(object.x-x,object.y-y);
 Object.assign(game.player,{x,y,yaw:Math.atan2(object.y-y,object.x-x),pitch:Math.atan2((object.height??.06)-WORLD.eyeHeight,distance)});
 return object;
}
test('N1 and N4 retain their physical paper and repeated reading without changing objectives',()=>{
 for(const [id,x,y]of [['note-reception',11.6,18.0],['note-booth',10.24,20.8]]){
  const game=createGame();face(game,id,x,y);const paper=WORLD.geometry.filter(b=>b.pickupId===id&&!b.glowFor);
  assert.ok(paper.length);
  for(let i=0;i<3;i++){
   assert.equal(getTarget(game)?.id,id);assert.equal(interact(game)?.type,'note');
   assert.ok(paper.every(b=>StationRenderer.prototype.boxVisible(b,game)));
   assert.equal(game.fuses,0);assert.equal(game.power,false);
  }
  assert.equal(drainEvents(game).length,3);assert.ok(game.readNotes.has(id));
  assert.ok(WORLD.geometry.filter(b=>b.glowFor===id).every(b=>!StationRenderer.prototype.boxVisible(b,game)));
 }
});
test('removed N5 and N6 leave no interactable, paper, glow, or collision',()=>{
 for(const id of ['note-identity','note-surveillance']){
  assert.ok(!WORLD.objects.some(o=>o.id===id));
  assert.ok(!WORLD.geometry.some(b=>b.pickupId===id||b.glowFor===id||b.id.startsWith(id)));
 }
 assert.equal(WORLD.objects.filter(o=>o.type==='note').length,7);
 assert.equal(WORLD.objects.filter(o=>o.type==='fuse').length,3);
});
test('N8 can be reread on later visits and retains its recorder without a written static cue',()=>{
 const game=createGame();const note=face(game,'note-supervisor',25.35,11.9);
 for(let visit=0;visit<3;visit++){
  const event=interact(game);assert.equal(event.id,note.id);assert.equal(event.audioText,undefined);assert.equal(event.audioSource,undefined);assert.match(event.text,/Nobody’s coming/);
  assert.doesNotMatch(event.text,/reel ends|\[.*static.*\]/i);
  Object.assign(game.player,{x:23.5,y:12.5});assert.notEqual(getTarget(game)?.id,note.id);
  face(game,note.id,25.35,11.9);
 }
 const recorder=WORLD.geometry.find(b=>b.id==='interior-supervisor-recorder');
 assert.ok(recorder);assert.ok(StationRenderer.prototype.boxVisible(recorder,game));
});
