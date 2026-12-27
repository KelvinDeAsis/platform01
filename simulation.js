import { WORLD, canOccupy, bodyClearPath, clearSight, findPath } from './world.js';
import { wrapYaw } from './camera.js';

const PLAYER_RADIUS = 0.18;
const PHYSICS = WORLD.enemyPhysics;
const GRACE_SECONDS = 20;
// Hiding limits the view to what the locker door allows, in radians.
const HIDE_YAW = 0.9, HIDE_PITCH = 0.35;
// A set noise maker leaves time to get away, rings, then is inspected.
const LURE_DELAY = 4, LURE_RING = 8, LURE_TRAVEL = 30, LURE_INSPECT = 4;
const PATROL = [
  { x: 8.5, y: 12.5 }, { x: 14.5, y: 5.5 },
  { x: 19.5, y: 10.5 }, { x: 14.5, y: 19.5 },
  { x: 9.5, y: 22.5 }, { x: 14.5, y: 12.5 },
];
const AMBIENCE = [
  'Something moves inside the walls.',
  'A metal door slams somewhere upstairs.',
  'You hear footsteps. They are not yours.',
  'The ventilation falls silent.',
  'A distant voice calls from an empty room.',
];
const finite = value => Number.isFinite(value) ? value : 0;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const distanceTo = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

let previousLayout = -1;
export function createGame() {
  const fuses = WORLD.objects.filter(object=>object.type==='fuse');
  const count = fuses.reduce((total,object)=>total*object.candidates.length,1);
  let layout = Math.floor(Math.random()*count);
  if(layout===previousLayout)layout=(layout+1)%count;
  previousLayout=layout;
  let choice=layout;
  const objects=[...WORLD.objects,...WORLD.fixtures].map(object=>{
    if(object.type!=='fuse')return {...object};
    const candidateIndex=choice%object.candidates.length;choice=Math.floor(choice/object.candidates.length);
    return {...object,...object.candidates[candidateIndex],candidateIndex};
  });
  return {
    objects, layout, installed:false, tape:false, finalHunt:false,
    powerAt:null, tapeAt:null, mobile:false,
    hiding:null, lure:null, usedLures:new Set(),
    player: { ...WORLD.spawn, pitch: 0 },
    phase: 'playing',
    fuses: 0,
    collected: new Set(),
    readNotes: new Set(),
    power: false,
    flashlight: true,
    battery: 100,
    spareBatteries: 0,
    stamina: 100,
    sprintExhausted: false,
    _sprintHeld: false,
    threat: 0,
    chaseIntensity: 0,
    elapsed: 0,
    enemy: {
      ...WORLD.enemySpawn, yaw: 0, state: 'dormant',
      vx:0,vy:0,vz:0,z:0,grounded:true,radius:PHYSICS.radius,distanceTravelled:0,
      path: [], pathTimer: 0, patrolIndex: 0, alert: 0,
      lastKnown: null, lastSeen: null, searchTimer: 0, walkCycle: 0, moving: false, animationTime: 0,
      investigateTarget: null, investigationTimer: 0, noiseCooldown: 0, lured: false,
    },
    events: [],
    crouching: false,
    sprinting: false,
    moving: false,
    locomotion: {phase:0,distance:0,speed:0,forward:0,strafe:0,amount:0},
    noise: 0,
    _nextAmbience: 11,
    _ambienceIndex: 0,
    _chaseAnnounced: false,
  };
}

function moveBody(body, dx, dy, radius, other=null, otherRadius=0) {
  // Movement is only accumulated input displacement. Each small swept axis
  // step can slide along a surface; no collision response snaps coordinates.
  if(dx===0&&dy===0)return;
  const steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/.025));
  const sx=dx/steps,sy=dy/steps;
  const clear=point=>bodyClearPath(body,point,radius)&&(!other||Math.hypot(point.x-other.x,point.y-other.y)>=radius+otherRadius||Math.hypot(point.x-other.x,point.y-other.y)>distanceTo(body,other));
  for(let index=0;index<steps;index++){
    if(sx!==0&&clear({x:body.x+sx,y:body.y}))body.x+=sx;
    if(sy!==0&&clear({x:body.x,y:body.y+sy}))body.y+=sy;
  }
}

function movePlayer(game, dt, input) {
  const player = game.player;
  player.yaw = wrapYaw(player.yaw + clamp(finite(input.turn), -1, 1) * 1.85 * dt);
  const forward = clamp(finite(input.forward), -1, 1);
  const strafe = clamp(finite(input.strafe), -1, 1);
  const magnitude = Math.hypot(forward, strafe);
  const divisor = Math.max(1, magnitude);
  game.moving = magnitude > 0.02;
  game.crouching = Boolean(input.crouch);
  game.stamina = clamp(finite(game.stamina), 0, 100);
  if(game.stamina===0)game.sprintExhausted=true;
  const sprintRequested = Boolean(input.sprint);
  const sprintPressed = sprintRequested && !game._sprintHeld;
  game._sprintHeld = sprintRequested;
  if (game.sprintExhausted && game.stamina >= 25 && sprintPressed) game.sprintExhausted = false;
  game.sprinting = sprintRequested && !game.sprintExhausted && game.stamina > 0 && !game.crouching && game.moving;
  const sprintTime = game.sprinting ? Math.min(dt, game.stamina / 12.5) : 0;
  const speed = game.crouching ? 0.95 : 1.85 + (3.3 - 1.85) * sprintTime / dt;
  const cosine = Math.cos(player.yaw);
  const sine = Math.sin(player.yaw);
  const dx = (cosine * forward - sine * strafe) / divisor * speed * dt;
  const dy = (sine * forward + cosine * strafe) / divisor * speed * dt;
  const oldX = player.x;
  const oldY = player.y;
  moveBody(player, dx, dy, PLAYER_RADIUS,game.elapsed>=GRACE_SECONDS?game.enemy:null,PHYSICS.radius);
  const travelledX=player.x-oldX,travelledY=player.y-oldY,travelled=Math.hypot(travelledX,travelledY);
  game.moving = travelled > 0.00001;
  if (game.sprinting && game.moving) {
    game.stamina = Math.max(0, game.stamina - 12.5 * sprintTime);
    if (game.stamina < 1e-8) {
      game.stamina = 0;
      game.sprintExhausted = true;
      game.events.push({type:'exhausted',text:'Recover stamina'});
    }
  } else game.stamina = Math.min(100, game.stamina + 10 * dt);
  game.sprinting = game.sprinting && game.moving && !game.sprintExhausted;
  const motion=game.locomotion;
  motion.speed=travelled/dt;motion.distance+=travelled;
  motion.phase=(motion.phase+travelled*Math.PI*2/1.55)%(Math.PI*2);
  motion.forward=motion.speed>.001?(travelledX*cosine+travelledY*sine)/travelled:0;
  motion.strafe=motion.speed>.001?(-travelledX*sine+travelledY*cosine)/travelled:0;
  motion.amount+=(Math.min(1,motion.speed/speed)-motion.amount)*(1-Math.exp(-dt*14));
  game.noise = !game.moving ? 0 : game.crouching ? 0.04 : game.sprinting ? 1 : 0.3;
}

// Inside a locker only looking and recovery continue. The body stays put, so
// nothing the player holds down can make noise or move them through the door.
function stayHidden(game, dt, input) {
  const player=game.player,motion=game.locomotion;
  const turned=wrapYaw(player.yaw+clamp(finite(input.turn),-1,1)*1.85*dt-game.hiding.yaw);
  player.yaw=wrapYaw(game.hiding.yaw+clamp(turned,-HIDE_YAW,HIDE_YAW));
  player.pitch=clamp(finite(player.pitch),-HIDE_PITCH,HIDE_PITCH);
  game.moving=game.sprinting=game.crouching=false;game.noise=0;
  game._sprintHeld=Boolean(input.sprint);
  game.stamina=Math.min(100,clamp(finite(game.stamina),0,100)+10*dt);
  motion.speed=motion.forward=motion.strafe=0;motion.amount*=Math.exp(-dt*14);
}

function forgetEnemy(game) {
  const enemy=game.enemy;
  enemy.state='patrol';enemy.lastKnown=null;enemy.lastSeen=null;enemy.searchTimer=0;
  enemy.investigateTarget=null;enemy.investigationTimer=0;enemy.lured=false;enemy.alert=0;
  enemy.path=[];enemy.pathTimer=0;enemy.noiseCooldown=5;game._chaseAnnounced=false;
}

function approximateSoundGoal(enemy, player) {
  const distance=Math.max(.001,distanceTo(enemy,player));
  const dx=(player.x-enemy.x)/distance,dy=(player.y-enemy.y)/distance;
  for(const reach of [1.8,1.2,.6]){
    const point={x:Math.floor(enemy.x+dx*reach)+.5,y:Math.floor(enemy.y+dy*reach)+.5};
    if(canOccupy(point.x,point.y,PHYSICS.radius)&&bodyClearPath(enemy,point,PHYSICS.radius))return point;
  }
  return {x:enemy.x,y:enemy.y};
}

// The one visibility rule, shared by the AI and by the locker refusal, so the
// message a player gets always matches what the creature can actually see.
function enemySight(game) {
  const enemy = game.enemy;
  const player = game.player;
  const distance = distanceTo(enemy, player);
  const lineOfSight = !game.hiding && distance < 14 && clearSight(enemy.x, enemy.y, player.x, player.y);
  const beamFacingEnemy = distance < 0.001 ||
    ((enemy.x - player.x) * Math.cos(player.yaw) + (enemy.y - player.y) * Math.sin(player.yaw)) / distance > 0.55;
  const detectionRange = game.flashlight ? (beamFacingEnemy ? 13 : 8)
    : game.crouching ? 2.15 : 4.8;
  const facingPlayer=distance<.001?1:((player.x-enemy.x)*Math.cos(enemy.yaw)+(player.y-enemy.y)*Math.sin(enemy.yaw))/distance;
  const seesPlayer = lineOfSight && distance < detectionRange && (distance<1.65||facingPlayer>Math.cos(Math.PI*70/180));
  return {distance, seesPlayer};
}

function enemyGoal(game, dt) {
  const enemy = game.enemy;
  const player = game.player;
  const {distance, seesPlayer} = enemySight(game);
  const hearingRange = (game.noise >= 0.8 ? 11.25 : game.noise >= 0.2 ? 4.75 : 1)*(game.finalHunt?1.2:1);
  const hearsPlayer = game.noise > 0 && distance < hearingRange;
  enemy.noiseCooldown=Math.max(0,enemy.noiseCooldown-dt);
  // A noise made before the creature wakes still draws it once it does.
  const lure=game.lure,luring=lure?.rung&&!lure.heard&&game.elapsed<Math.max(lure.endsAt,GRACE_SECONDS+1);

  if (seesPlayer) {
    enemy.alert = clamp(enemy.alert + dt * 1.25 * (game.flashlight ? 1.25 : 0.9)*(game.finalHunt?1.25:1), 0, 1);
    enemy.lastKnown = { x: player.x, y: player.y };
    enemy.lastSeen = { ...enemy.lastKnown };
    enemy.searchTimer = game.finalHunt?6:4;
    enemy.investigateTarget=null;enemy.investigationTimer=0;enemy.lured=false;
    enemy.state = distance < 5 || enemy.alert > 0.65 ? 'chase' : 'stalk';
  } else if (luring) {
    lure.heard=true;enemy.lured=true;enemy.state='investigate';enemy.alert=.2;
    enemy.investigateTarget={...lure.near};enemy.investigationTimer=LURE_TRAVEL;
    enemy.lastKnown=null;enemy.lastSeen=null;enemy.searchTimer=0;
    enemy.path=[];enemy.pathTimer=0;
  } else if (enemy.lastSeen && enemy.searchTimer>0) {
    // Sound never refreshes pursuit memory or reveals a moving hidden player.
    enemy.searchTimer=Math.max(0,enemy.searchTimer-dt);
    enemy.alert=Math.max(0,enemy.alert-dt*.8);
    enemy.state = 'search';
    enemy.lastKnown={...enemy.lastSeen};
    if(enemy.searchTimer===0)forgetEnemy(game);
  } else if(enemy.investigationTimer>0&&enemy.investigateTarget){
    if(enemy.lured&&distanceTo(enemy,enemy.investigateTarget)<.6)enemy.investigationTimer=Math.min(enemy.investigationTimer,LURE_INSPECT);
    enemy.investigationTimer=Math.max(0,enemy.investigationTimer-dt);
    enemy.state='investigate';
    enemy.alert=Math.max(0,enemy.alert-dt*.15);
    if(enemy.investigationTimer===0){enemy.investigateTarget=null;enemy.lured=false;enemy.state='patrol';enemy.path=[];enemy.pathTimer=0;enemy.alert=0;}
  } else if (hearsPlayer&&enemy.noiseCooldown===0) {
    enemy.state='investigate';
    enemy.investigateTarget=approximateSoundGoal(enemy,player);
    enemy.investigationTimer=game.finalHunt?3.5:2.5;enemy.noiseCooldown=6;enemy.alert=.2;
    enemy.path=[];enemy.pathTimer=0;
  } else {
    enemy.alert = 0;enemy.state='patrol';enemy.lastKnown=null;enemy.lastSeen=null;enemy.searchTimer=0;
  }

  if (enemy.state === 'chase' && !game._chaseAnnounced) {
    game.events.push({ type: 'danger', text: 'It has seen you. Break line of sight.' });
    game._chaseAnnounced = true;
  } else if (enemy.state === 'patrol') game._chaseAnnounced = false;

  if (enemy.state === 'patrol') {
    if (distanceTo(enemy, PATROL[enemy.patrolIndex]) < 0.4) {
      enemy.patrolIndex = (enemy.patrolIndex + 1) % PATROL.length;
      enemy.pathTimer = 0;
    }
    return PATROL[enemy.patrolIndex];
  }
  return enemy.state==='investigate'?enemy.investigateTarget:enemy.lastKnown;
}

// A target beside a wall can fit the player but not this wider body. Find a
// reachable contact point without moving the monster into solid geometry.
function approachGoal(enemy,goal){
  if(!goal||canOccupy(goal.x,goal.y,PHYSICS.radius))return goal;
  const candidates=[];
  for(const r of [.35,.5,.6])for(let i=0;i<16;i++){
    const point={x:goal.x+Math.cos(i*Math.PI/8)*r,y:goal.y+Math.sin(i*Math.PI/8)*r};
    if(canOccupy(point.x,point.y,PHYSICS.radius)&&clearSight(point.x,point.y,goal.x,goal.y))candidates.push(point);
  }
  candidates.sort((a,b)=>distanceTo(enemy,a)-distanceTo(enemy,b));
  return candidates[0]||null;
}
function moveEnemy(game, dt) {
  const enemy=game.enemy,radius=PHYSICS.radius;
  enemy.animationTime=(finite(enemy.animationTime)+dt)%3200;
  // This station has one flat floor. Gravity resolves the vertical body onto
  // that floor; horizontal movement uses swept collision and surface sliding.
  enemy.vz=finite(enemy.vz)-PHYSICS.gravity*dt;
  enemy.z=Math.max(0,finite(enemy.z)+enemy.vz*dt);
  enemy.grounded=enemy.z===0;if(enemy.grounded)enemy.vz=0;
  if(game.elapsed<GRACE_SECONDS){enemy.state='dormant';enemy.moving=false;enemy.vx=enemy.vy=0;return;}
  const goal=approachGoal(enemy,enemyGoal(game,dt));enemy.pathTimer-=dt;
  if(goal&&(enemy.pathTimer<=0||!enemy.path.length)){
    enemy.path=bodyClearPath(enemy,goal,radius)?[{x:goal.x,y:goal.y}]:findPath(enemy,goal,radius);
    const last=enemy.path.at(-1);
    if(last&&distanceTo(last,goal)>.0001&&bodyClearPath(last,goal,radius))enemy.path.push({...goal});
    if(enemy.path.length>1&&bodyClearPath(enemy,enemy.path[1],radius))enemy.path.shift();
    enemy.pathTimer=enemy.state==='patrol'?.55:game.finalHunt?.2:.3;
  }
  while(enemy.path.length&&distanceTo(enemy,enemy.path[0])<(enemy.path.length===1?.015:.06))enemy.path.shift();
  const next=enemy.path[0],remaining=next?distanceTo(enemy,next):0;
  const speed=((enemy.state==='chase'?2.35:enemy.state==='stalk'?1.04:enemy.state==='search'?1.05:enemy.lured?1.3:.73)+game.fuses*.075)*1.25;
  // Turn before accelerating out of corners. The old velocity-first update
  // let the creature travel sideways while its torso caught up with its path.
  let alignment=1;
  if(next&&remaining>.00001){
    const turn=wrapYaw(Math.atan2(next.y-enemy.y,next.x-enemy.x)-enemy.yaw);
    enemy.yaw=wrapYaw(enemy.yaw+clamp(turn,-PHYSICS.turnRate*dt,PHYSICS.turnRate*dt));
    alignment=Math.max(.08,Math.cos(turn));
  }
  const desiredSpeed=next?Math.min(speed,Math.sqrt(2*PHYSICS.braking*remaining))*alignment:0;
  const tx=next?(next.x-enemy.x)/remaining*desiredSpeed:0,ty=next?(next.y-enemy.y)/remaining*desiredSpeed:0;
  const vx=finite(enemy.vx),vy=finite(enemy.vy),currentSpeed=Math.hypot(vx,vy);
  // Brake first when momentum runs across or against the next path segment.
  const pivot=currentSpeed>.25 && next &&
    (vx*(next.x-enemy.x)+vy*(next.y-enemy.y)) < .25*currentSpeed*remaining;
  const targetX=pivot?0:tx,targetY=pivot?0:ty;
  const delta=Math.hypot(targetX-vx,targetY-vy);
  const rate=pivot||desiredSpeed<currentSpeed?PHYSICS.braking:PHYSICS.acceleration;
  const blend=delta?Math.min(1,rate*dt/delta):1;
  enemy.vx=vx+(targetX-vx)*blend;enemy.vy=vy+(targetY-vy)*blend;
  const oldX=enemy.x,oldY=enemy.y;
  const length=Math.hypot(enemy.vx,enemy.vy)*dt,limit=next&&length>remaining?remaining/length:1;
  moveBody(enemy,enemy.vx*dt*limit,enemy.vy*dt*limit,radius,game.hiding?null:game.player,PLAYER_RADIUS);
  const dx=enemy.x-oldX,dy=enemy.y-oldY,travelled=Math.hypot(dx,dy);
  if(Math.abs(dx-enemy.vx*dt*limit)>.0001){enemy.vx=dx/dt;enemy.pathTimer=0;}
  if(Math.abs(dy-enemy.vy*dt*limit)>.0001){enemy.vy=dy/dt;enemy.pathTimer=0;}
  enemy.moving=travelled>.00001;
  enemy.distanceTravelled=finite(enemy.distanceTravelled)+travelled;
  enemy.walkCycle=(enemy.walkCycle+travelled*Math.PI*2/PHYSICS.strideDistance)%(Math.PI*2);
  const distance = distanceTo(enemy, game.player);
  const targetThreat = enemy.state === 'chase' ? 1 : enemy.state === 'stalk' ? 0.7
    : enemy.state === 'search' ? 0.42 : clamp((7 - distance) / 12, 0, 0.35);
  const pursuing=enemy.state==='chase';
  game.chaseIntensity+=(Number(pursuing)-game.chaseIntensity)*(1-Math.exp(-dt/(pursuing?.28:2.8)));
  game.threat += (targetThreat - game.threat) * Math.min(1, dt * 2.5);
  if (!game.hiding && distance < PHYSICS.radius+PLAYER_RADIUS+.045 && clearSight(enemy.x, enemy.y, game.player.x, game.player.y)) {
    game.phase = 'dead';
    game.events.push({ type: 'dead', text: 'The last train never left.' });
  }
}

export function updateGame(game, dt, input = {}) {
  if (game.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return game;
  // Small integration steps prevent tunnelling through walls during a slow
  // frame. A long inactive tab cannot fast-forward into an unavoidable death.
  let remaining = Math.min(dt, 2);
  while (remaining > 0.000001 && game.phase === 'playing') {
    const step = Math.min(1 / 60, remaining);
    remaining -= step;
    game.elapsed += step;
    if(game.hiding)stayHidden(game,step,input);
    else movePlayer(game, step, input);
    if(game.lure&&!game.lure.rung&&game.elapsed>=game.lure.startsAt){
      game.lure.rung=true;
      game.events.push({type:'ring',text:`${game.lure.name} is sounding.`});
    }

    if (game.flashlight) {
      game.battery = Math.max(0, game.battery - 0.28 * step);
      if (game.battery === 0) {
        game.flashlight = false;
        game.events.push({ type: 'light', text: 'Flashlight depleted. Leave it off to recover charge.' });
      }
    } else game.battery = Math.min(100, game.battery + 0.4 * step);
    moveEnemy(game, step);
    if (game.elapsed >= game._nextAmbience) {
      game.events.push({ type: 'ambience', text: AMBIENCE[game._ambienceIndex % AMBIENCE.length] });
      game._ambienceIndex++;
      game._nextAmbience += 21 + (game._ambienceIndex % 3) * 4;
    }
  }
  return game;
}

export function getTarget(game) {
  if (game.phase !== 'playing') return null;
  if (game.hiding) return game.objects.find(object => object.id === game.hiding.id) ?? null;
  const player = game.player;
  let closest = null;
  let closestDistance = Infinity;
  for (const object of game.objects) {
    if (!['fuse', 'generator', 'lever', 'exit', 'note', 'battery', 'tape', 'locker', 'lure'].includes(object.type)) continue;
    if (game.usedLures.has(object.id)) continue;
    if(object.type==='tape'&&(!game.power||game.elapsed-game.powerAt<3.5))continue;
    if (game.collected.has(object.id)||(game.readNotes.has(object.id)&&!object.repeatable)) continue;
    const distance = distanceTo(player, object);
    const range = ['generator', 'lever', 'exit'].includes(object.type) ? 1.8 : 1.5;
    if (distance > range) continue;
    const floorObject=['fuse','note'].includes(object.type)&&!object.mounted;
    const targetHeight=object.height??(floorObject?.06:object.type==='generator'?.95:1.15);
    const dz=targetHeight-(game.crouching?WORLD.crouchEyeHeight:WORLD.eyeHeight);
    const length=Math.hypot(distance,dz);
    const horizontal=((object.x-player.x)*Math.cos(player.yaw)+(object.y-player.y)*Math.sin(player.yaw));
    // A forgiving horizontal cone keeps keyboard-only play usable. At pitched
    // views use the real 3D angle, so looking down targets the floor beneath us.
    const facing=object.stand ? fixtureFacing(player,object,distance) : Math.abs(player.pitch||0)>.1
      ? (horizontal*Math.cos(player.pitch)+dz*Math.sin(player.pitch))/length
      : distance < .25 ? 1 : horizontal/distance;
    const pickup=['fuse','battery','tape','locker'].includes(object.type);
    if (facing < (game.mobile&&pickup?.48:.68) || !clearSight(player.x, player.y, object.x, object.y)) continue;
    const priorityDistance=distance+(1-facing)*2+(object.type==='note'?.1:0);
    if(priorityDistance>=closestDistance)continue;
    closest = object;
    closestDistance = priorityDistance;
  }
  return closest;
}

// Lockers and noise makers are upright surfaces. Judge aim against the surface
// itself, so pressing up to one off-centre or looking up or down still works,
// and one just behind the player's shoulder never takes over the prompt.
function fixtureFacing(player, object, distance) {
  const depth=Math.hypot(object.x-object.stand.x,object.y-object.stand.y);
  const nx=(object.x-object.stand.x)/depth,ny=(object.y-object.stand.y)/depth;
  const dx=object.x-player.x,dy=object.y-player.y,cos=Math.cos(player.yaw),sin=Math.sin(player.yaw);
  const straight=cos*nx+sin*ny,ahead=dx*nx+dy*ny>0;
  if(straight<=0||!ahead)return -1;
  return Math.abs(dy*nx-dx*ny)<=.3?straight:Math.min(straight,(dx*cos+dy*sin)/Math.max(distance,.001));
}

function enterLocker(game, locker) {
  if(game.elapsed>=GRACE_SECONDS&&enemySight(game).seesPlayer)
    return {type:'locked',text:'It can see you. Break its line of sight first.'};
  game.hiding={id:locker.id,yaw:locker.yaw};
  Object.assign(game.player,{x:locker.x,y:locker.y,yaw:locker.yaw,pitch:0});
  game.flashlight=false;game.noise=0;
  return {type:'hide',text:'Hidden. Your flashlight is off. Wait for it to pass.'};
}

function leaveLocker(game, locker) {
  // Stepping out into its body would be an unavoidable death, so wait instead.
  if(game.elapsed>=GRACE_SECONDS&&distanceTo(game.enemy,locker.stand)<PHYSICS.radius+PLAYER_RADIUS+.15)
    return {type:'locked',text:'It is right outside. Wait.'};
  game.hiding=null;
  Object.assign(game.player,{x:locker.stand.x,y:locker.stand.y,pitch:0});
  return {type:'leave',text:'Out of the locker. Your flashlight is off.'};
}

export function interact(game) {
  const target = getTarget(game);
  if (!target) return null;
  let event;
  if (target.type === 'locker') {
    event = game.hiding ? leaveLocker(game, target) : enterLocker(game, target);
  } else if (target.type === 'lure') {
    game.usedLures.add(target.id);
    game.lure={id:target.id,name:target.name,x:target.x,y:target.y,near:{...target.near},startsAt:game.elapsed+LURE_DELAY,endsAt:game.elapsed+LURE_DELAY+LURE_RING,rung:false,heard:false};
    event={type:'lure',text:'It will sound in a few seconds. Get away from here.'};
  } else if (target.type === 'fuse') {
    game.collected.add(target.id);
    game.fuses++;
    event = { type: 'pickup', id: target.id, text: `Fuse recovered — ${game.fuses} / 3.` };
  } else if(target.type==='battery'){
    game.spareBatteries++;game.collected.add(target.id);
    event={type:'pickup',id:target.id,text:'Spare battery stored. Reload when needed.'};
  } else if(target.type==='tape'){
    game.collected.add(target.id);game.tape=true;game.finalHunt=true;game.tapeAt=game.elapsed;
    event={type:'hunt',text:'Evidence secured. Reach the north exit.'};
  } else if (target.type === 'note') {
    game.readNotes.add(target.id);
    event = { type: 'note', id:target.id, title: target.name, text: target.text,
      ...(target.audioText?{audioText:target.audioText,audioSource:target.audioSource}:{} ) };
  } else if (target.type === 'generator') {
    if (game.fuses < 3) event = { type: 'locked', text: `Generator requires 3 fuses. You have ${game.fuses}.` };
    else if(game.installed)event={type:'info',text:game.tape?'Evidence secured. Reach the north exit.':game.power?'Recover the tape at the ticket booth.':'Three fuses installed. READY. Pull the separate generator lever.'};
    else {
      game.installed=true;
      event={type:'install',text:'Three fuses installed. READY. Pull the generator lever.'};
    }
  } else if(target.type==='lever'){
    if(!game.installed)event={type:'locked',text:'Install all three fuses in the panel first.'};
    else if(game.power)event={type:'info',text:game.tape?'Evidence secured. Reach the north exit.':'Recover the tape at the ticket booth.'};
    else{
      game.power = true;
      game.powerAt=game.elapsed;
      if(!['chase','stalk','search'].includes(game.enemy.state)){
        game.enemy.investigateTarget={x:target.x,y:target.y};
        game.enemy.investigationTimer=2.3;game.enemy.state='investigate';game.enemy.lured=false;
        game.enemy.pathTimer=0;game.enemy.path=[];
      }
      event = { type: 'power', text: 'Generator starting. Containment locks released. Recover the tape at the ticket booth.' };
    }
  } else if (target.type === 'exit') {
    if (!game.power) event = { type: 'locked', text: 'Security lock has no power. Restore the emergency generator.' };
    else if(!game.tape)event={type:'locked',text:'Evidence required. Recover the tape at the ticket booth.'};
    else {
      game.phase = 'won';
      event = { type: 'won', text: 'You escaped the station.' };
    }
  }
  if (event) game.events.push(event);
  return event ?? null;
}

export function drainEvents(game) {
  return game.events.splice(0);
}

export function reloadBattery(game) {
  if(game.phase!=='playing')return null;
  let event;
  if(game.battery>=100)event={type:'info',text:'Battery full.'};
  else if(!game.spareBatteries)event={type:'info',text:'No spare batteries.'};
  else {
    const restored=Math.min(50,100-game.battery);
    game.battery+=restored;game.spareBatteries--;
    event={type:'info',restored,text:'Battery reloaded +'+Number(restored.toFixed(3))+'%.'};
  }
  game.events.push(event);return event;
}
