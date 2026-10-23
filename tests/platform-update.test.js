import test from 'node:test';
import assert from 'node:assert/strict';
import {WORLD,canOccupy,findPath,bodyClearPath,clearSight} from '../world.js';
import {createGame,interact,getTarget,updateGame,drainEvents} from '../simulation.js';
import {StationRenderer} from '../renderer.js';
import {HorrorAudio} from '../audio.js';

function face(game,id){
  const o=game.objects.find(o=>o.id===id);
  Object.assign(game.player,{x:o.x,y:o.y,yaw:0,pitch:0});
  return o;
}
function power(game){
  game.fuses=3;face(game,'generator');assert.equal(interact(game).type,'install');
  face(game,'generator-lever');assert.equal(interact(game).type,'power');
}
test('all nine fuse candidates have room assignment, body clearance, sight and synchronized models',()=>{
  for(const fuse of WORLD.objects.filter(o=>o.type==='fuse'))for(const [index,p] of fuse.candidates.entries()){
    assert.ok(fuse.id==='fuse-staff'?p.x<6&&p.y<8:fuse.id==='fuse-control'?p.x>17&&p.y>=9&&p.y<12:p.x>22&&p.y>=17&&p.y<26);
    assert.ok(p.clue.length>15);assert.ok(canOccupy(p.x,p.y,.4),p.clue);
    for(const radius of [.18,.4]){
      const path=findPath(WORLD.spawn,p,radius);assert.ok(path.length,p.clue);
      for(let i=1;i<path.length;i++)assert.ok(bodyClearPath(path[i-1],path[i],radius));
    }
    const game=createGame();const instance=game.objects.find(o=>o.id===fuse.id);Object.assign(instance,p,{candidateIndex:index});
    Object.assign(game.player,{x:p.x,y:p.y+.35,yaw:-Math.PI/2,pitch:-Math.atan2(1.44,.35)});
    assert.equal(getTarget(game)?.id,fuse.id);
    const visible=WORLD.geometry.filter(b=>b.pickupId===fuse.id&&StationRenderer.prototype.boxVisible(b,game));
    assert.equal(visible.filter(b=>b.type==='fuse-metal').length,2);
    const body=visible.find(b=>b.id.endsWith('-body'));assert.equal((body.x1+body.x2)/2,p.x);assert.equal((body.y1+body.y2)/2,p.y);
    const others=WORLD.geometry.filter(b=>b.pickupId===fuse.id&&b.candidateIndex!==index);assert.ok(others.every(b=>!StationRenderer.prototype.boxVisible(b,game)));
    assert.equal(interact(game).type,'pickup');assert.ok(visible.every(b=>!StationRenderer.prototype.boxVisible(b,game)));
  }
});
test('attempts vary, never repeat consecutively and own their object coordinates',()=>{
  const snapshot=JSON.stringify(WORLD.objects),layouts=new Set();let previous=null;
  for(let i=0;i<80;i++){const game=createGame();assert.notEqual(game.layout,previous);previous=game.layout;layouts.add(game.layout);}
  assert.ok(layouts.size>10);
  const a=createGame(),b=createGame();a.objects[0].x=-10;assert.notEqual(b.objects[0].x,-10);assert.equal(JSON.stringify(WORLD.objects),snapshot);
});
test('power, evidence and exit gates are ordered and effects are one-time',()=>{
  const game=createGame();face(game,'evidence-tape');assert.notEqual(getTarget(game)?.id,'evidence-tape');
  face(game,'exit');assert.match(interact(game).text,/generator/);
  face(game,'generator-lever');assert.equal(interact(game).type,'locked');assert.equal(game.finalHunt,false);
  power(game);assert.equal(game.installed,true);assert.equal(game.finalHunt,false);
  const at=game.powerAt;interact(game);assert.equal(game.powerAt,at);
  const door=WORLD.geometry.find(b=>b.closedCompartment),pouch=WORLD.geometry.find(b=>b.id==='evidence-pouch');
  assert.ok(StationRenderer.prototype.boxVisible(door,game));assert.equal(StationRenderer.prototype.boxVisible(pouch,game),false);
  game.elapsed+=4;assert.equal(StationRenderer.prototype.boxVisible(door,game),false);assert.ok(StationRenderer.prototype.boxVisible(pouch,game));
  face(game,'exit');assert.match(interact(game).text,/tape at the ticket booth/);
  face(game,'evidence-tape');assert.equal(interact(game).type,'hunt');assert.ok(game.tape&&game.finalHunt);assert.equal(StationRenderer.prototype.boxVisible(pouch,game),false);
  assert.notEqual(interact(game)?.type,'hunt');
  const events=drainEvents(game);assert.equal(events.filter(e=>e.type==='power').length,1);assert.equal(events.filter(e=>e.type==='hunt').length,1);assert.equal(events.find(e=>e.type==='hunt').text,'Evidence secured. Reach the north exit.');assert.equal(events.find(e=>e.type==='hunt').audioText,undefined);
  face(game,'exit');assert.equal(interact(game).type,'won');assert.equal(interact(game),null);
  const reset=createGame();assert.equal(reset.installed||reset.power||reset.tape||reset.finalHunt,false);assert.equal(reset.collected.size,0);assert.equal(reset.powerAt,null);assert.equal(reset.tapeAt,null);
});
test('counter battery is reusable at full charge and restores exactly the capped amount once',()=>{
  for(const [initial,expected] of [[100,0],[70,30],[10,50],[99.99,.01]]){
    const game=createGame();face(game,'booth-battery');game.battery=initial;
    const e=interact(game);assert.equal(game.battery,Math.min(100,initial+50));
    if(initial===100){assert.equal(e.text,'Battery full.');assert.equal(game.collected.has('booth-battery'),false);}
    else{assert.ok(Math.abs(e.restored-expected)<1e-8);assert.ok(game.collected.has('booth-battery'));assert.notEqual(interact(game)?.id,'booth-battery');}
  }
});
test('mobile widens only pickup aiming, retaining range and wall blocking',()=>{
  const game=createGame(),fuse=game.objects.find(o=>o.id==='fuse-staff');
  Object.assign(game.player,{x:fuse.x,y:fuse.y+.8,yaw:-Math.PI/2+.98,pitch:0});
  assert.notEqual(getTarget(game)?.id,fuse.id);game.mobile=true;assert.equal(getTarget(game)?.id,fuse.id);
  game.player.y=fuse.y+1.51;assert.notEqual(getTarget(game)?.id,fuse.id);
  game.player.y=fuse.y+.8;
  const wall={id:'test-pickup-wall',solid:true,x1:fuse.x-.3,x2:fuse.x+.3,y1:fuse.y+.3,y2:fuse.y+.4,base:0,height:2};
  WORLD.geometry.push(wall);try{assert.notEqual(getTarget(game)?.id,fuse.id);}finally{WORLD.geometry.pop();}
});
test('radio is supported; battery is cylindrical; pouch, installed fuses and compartment have physical geometry',()=>{
  const radio=WORLD.geometry.find(b=>b.id==='interior-attendant-radio');
  assert.ok(WORLD.geometry.some(b=>b.solid&&b.x1<=radio.x1&&b.x2>=radio.x2&&b.y1<=radio.y1&&b.y2>=radio.y2&&Math.abs(b.base+b.height-radio.base)<.001));
  assert.equal(WORLD.geometry.find(b=>b.id==='booth-counter').type,'countertop');
  assert.ok(WORLD.meshes.some(m=>m.id==='interior-battery-cylinder'&&m.pickupId==='booth-battery'));
  assert.equal(WORLD.geometry.filter(b=>b.id.match(/^installed-fuse-\d$/)).length,3);
  assert.ok(WORLD.geometry.find(b=>b.id==='evidence-pouch').requiresPower);
});
test('final hunt alone increases hearing, visual buildup, memory, investigation and route refresh',()=>{
  const games=[createGame(),createGame()];games[1].tape=games[1].finalHunt=true;
  for(const game of games){game.elapsed=30;game.flashlight=false;Object.assign(game.enemy,{x:14.5,y:10.5,yaw:Math.PI/2});Object.assign(game.player,{x:14.5,y:15.7,yaw:Math.PI/2});updateGame(game,.05,{forward:1});}
  assert.equal(games[0].enemy.state,'patrol');assert.equal(games[1].enemy.state,'investigate');assert.ok(games[1].enemy.investigationTimer>3.4);
  assert.ok(Math.hypot(games[1].enemy.investigateTarget.x-games[1].player.x,games[1].enemy.investigateTarget.y-games[1].player.y)>2,'sound target stays approximate');
  for(const game of games){game.enemy.alert=0;Object.assign(game.enemy,{x:14.5,y:10.5,yaw:Math.PI/2});Object.assign(game.player,{x:14.5,y:14.3});updateGame(game,1/60);}
  assert.ok(Math.abs(games[1].enemy.alert/games[0].enemy.alert-1.25)<1e-8);assert.equal(games[0].enemy.searchTimer,4);assert.equal(games[1].enemy.searchTimer,6);assert.ok(games[1].enemy.pathTimer<=.2);
});
test('final pursuit eventually forgets a hidden player and never exceeds sprint speed',()=>{
  const game=createGame();game.elapsed=30;game.tape=game.finalHunt=true;game.fuses=3;game.flashlight=false;
  Object.assign(game.enemy,{x:14.5,y:10.5,yaw:Math.PI/2});Object.assign(game.player,{x:14.5,y:14.3});updateGame(game,.1);
  Object.assign(game.player,{x:19.5,y:14.5});assert.equal(clearSight(game.enemy.x,game.enemy.y,game.player.x,game.player.y),false);
  for(let i=0;i<420;i++){updateGame(game,1/60,{crouch:true});assert.ok(Math.hypot(game.enemy.vx,game.enemy.vy)<3.3);}
  assert.equal(game.enemy.lastSeen,null);assert.equal(game.enemy.searchTimer,0);assert.equal(game.enemy.state,'patrol');
});
test('booth and exit pursuit routes make progress without teleporting or penetrating geometry',()=>{
  for(const target of [{x:10.01,y:19.96},{x:14.5,y:1.5}]){
    const game=createGame();game.elapsed=30;game.finalHunt=game.tape=true;
    Object.assign(game.player,target);Object.assign(game.enemy,{x:14.5,y:12.5,state:'search',lastSeen:{...target},lastKnown:{...target},searchTimer:6});
    let traveled=0;
    for(let i=0;i<1500&&game.phase==='playing';i++){
      const before={x:game.enemy.x,y:game.enemy.y};updateGame(game,1/60);
      const d=Math.hypot(game.enemy.x-before.x,game.enemy.y-before.y);assert.ok(d<3.3/60+.001);assert.ok(canOccupy(game.enemy.x,game.enemy.y,.4));traveled+=d;
    }
    assert.ok(traveled>5);assert.equal(game.phase,'dead','visible player near an objective must remain reachable');
  }
});
test('lighting startup advances north to south, reduced flicker removes modulation and exit signs stay emissive',()=>{
  const renderer=Object.create(StationRenderer.prototype),game=createGame();renderer.lightGame=game;
  const dark=renderer.stationAmbient(.5,14,20);power(game);game.elapsed=2;
  assert.ok(renderer.stationAmbient(.5,14,2)>renderer.stationAmbient(.5,14,24));
  game.elapsed=10;assert.ok(renderer.stationAmbient(.5,14,20)>dark*2);
  game.reducedFlicker=true;const samples=[];for(let t=10;t<30;t+=.1){game.elapsed=t;samples.push(renderer.stationAmbient(.5,14,20));}
  assert.ok(Math.max(...samples)-Math.min(...samples)<1e-8);
  game.tapeAt=game.elapsed;game.finalHunt=true;game.elapsed+=.8;const dip=renderer.stationAmbient(.5,14,20);assert.ok(dip>.79);
  assert.ok(WORLD.geometry.filter(b=>['exit-sign','sign-north'].includes(b.id)).every(b=>b.emissive));
});
test('independent audio buses preserve master volume, mute and ordered generator startup',()=>{
  const audio=new HorrorAudio(),values={},gain=key=>({gain:{setTargetAtTime(v){values[key]=v;}}});
  audio.context={currentTime:0,state:'running'};audio.master=gain('master');audio.ambience=gain('ambience');audio.effects=gain('effects');audio._phase='playing';
  audio.setMix(.2,.7);audio.setVolume(.5);assert.equal(values.ambience,.2);assert.equal(values.effects,.595);assert.equal(values.master,.24);
  audio.setMuted(true);assert.equal(values.master,0);audio.setMuted(false);assert.equal(values.ambience,.2);
  audio.ready=true;const events=[];audio._noise=x=>events.push(['noise',x]);audio._tone=x=>events.push(['tone',x]);audio.play('power');
  assert.equal(events[0][1].duration,.12);assert.ok(events[1][1].delay>.12);assert.ok(events.some(([kind,e])=>kind==='tone'&&e.endFrequency===88));
});


test('the distant shadow waits until the returning player can see the booth and crosses only once',()=>{
 const game=createGame();power(game);game.elapsed=10;Object.assign(game.player,{x:26.5,y:2.5,yaw:0});updateGame(game,.01);assert.equal(game.shadowAt,null);
 Object.assign(game.player,{x:14.5,y:17.5,yaw:2.35});updateGame(game,.01);assert.notEqual(game.shadowAt,null);const at=game.shadowAt;
 const parts=WORLD.geometry.filter(b=>b.shadowFrame!==undefined);assert.ok(parts.some(b=>StationRenderer.prototype.boxVisible(b,game)));
 game.elapsed+=4;assert.ok(parts.every(b=>!StationRenderer.prototype.boxVisible(b,game)));updateGame(game,.01);assert.equal(game.shadowAt,at);
});
