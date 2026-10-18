import { WORLD, canOccupy, bodyClearPath, clearSight, findPath } from './world.js';

const PLAYER_RADIUS = 0.18;
const GRACE_SECONDS = 20;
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

export function createGame() {
  return {
    player: { ...WORLD.spawn, pitch: 0 },
    phase: 'playing',
    fuses: 0,
    collected: new Set(),
    readNotes: new Set(),
    power: false,
    flashlight: true,
    battery: 100,
    stamina: 100,
    threat: 0,
    elapsed: 0,
    enemy: {
      ...WORLD.enemySpawn, yaw: 0, state: 'dormant',
      path: [], pathTimer: 0, patrolIndex: 0, alert: 0,
      lastKnown: null, lastSeen: null, searchTimer: 0, walkCycle: 0, moving: false,
      investigateTarget: null, investigationTimer: 0, noiseCooldown: 0,
    },
    events: [],
    crouching: false,
    sprinting: false,
    moving: false,
    noise: 0,
    _nextAmbience: 11,
    _ambienceIndex: 0,
    _chaseAnnounced: false,
  };
}

function moveBody(body, dx, dy, radius) {
  // Movement is only accumulated input displacement. Each small swept axis
  // step can slide along a surface; no collision response snaps coordinates.
  const steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/.025));
  const sx=dx/steps,sy=dy/steps;
  for(let index=0;index<steps;index++){
    if(bodyClearPath(body,{x:body.x+sx,y:body.y},radius))body.x+=sx;
    if(bodyClearPath(body,{x:body.x,y:body.y+sy},radius))body.y+=sy;
  }
}

function movePlayer(game, dt, input) {
  const player = game.player;
  player.yaw += clamp(finite(input.turn), -1, 1) * 1.85 * dt;
  const forward = clamp(finite(input.forward), -1, 1);
  const strafe = clamp(finite(input.strafe), -1, 1);
  const magnitude = Math.hypot(forward, strafe);
  const divisor = Math.max(1, magnitude);
  game.moving = magnitude > 0.02;
  game.crouching = Boolean(input.crouch);
  game.stamina = 100;
  game.sprinting = Boolean(input.sprint) && !game.crouching && game.moving;
  const speed = game.crouching ? 0.95 : game.sprinting ? 3.3 : 1.85;
  const cosine = Math.cos(player.yaw);
  const sine = Math.sin(player.yaw);
  const dx = (cosine * forward - sine * strafe) / divisor * speed * dt;
  const dy = (sine * forward + cosine * strafe) / divisor * speed * dt;
  const oldX = player.x;
  const oldY = player.y;
  moveBody(player, dx, dy, PLAYER_RADIUS);
  game.moving = Math.hypot(player.x - oldX, player.y - oldY) > 0.00001;
  game.noise = !game.moving ? 0 : game.crouching ? 0.04 : game.sprinting ? 1 : 0.3;
}

function forgetEnemy(game) {
  const enemy=game.enemy;
  enemy.state='patrol';enemy.lastKnown=null;enemy.lastSeen=null;enemy.searchTimer=0;
  enemy.investigateTarget=null;enemy.investigationTimer=0;enemy.alert=0;
  enemy.path=[];enemy.pathTimer=0;enemy.noiseCooldown=5;game._chaseAnnounced=false;
}

function approximateSoundGoal(enemy, player) {
  const distance=Math.max(.001,distanceTo(enemy,player));
  const dx=(player.x-enemy.x)/distance,dy=(player.y-enemy.y)/distance;
  for(const reach of [1.8,1.2,.6]){
    const point={x:Math.floor(enemy.x+dx*reach)+.5,y:Math.floor(enemy.y+dy*reach)+.5};
    if(canOccupy(point.x,point.y,.18)&&bodyClearPath(enemy,point,.18))return point;
  }
  return {x:enemy.x,y:enemy.y};
}

function enemyGoal(game, dt) {
  const enemy = game.enemy;
  const player = game.player;
  const distance = distanceTo(enemy, player);
  const lineOfSight = distance < 14 && clearSight(enemy.x, enemy.y, player.x, player.y);
  const beamFacingEnemy = distance < 0.001 ||
    ((enemy.x - player.x) * Math.cos(player.yaw) + (enemy.y - player.y) * Math.sin(player.yaw)) / distance > 0.55;
  const detectionRange = game.flashlight ? (beamFacingEnemy ? 13 : 8)
    : game.crouching ? 2.15 : 4.8;
  const facingPlayer=distance<.001?1:((player.x-enemy.x)*Math.cos(enemy.yaw)+(player.y-enemy.y)*Math.sin(enemy.yaw))/distance;
  const seesPlayer = lineOfSight && distance < detectionRange && (distance<1.65||facingPlayer>Math.cos(Math.PI*70/180));
  const hearingRange = game.noise >= 0.8 ? 9 : game.noise >= 0.2 ? 3.8 : 0.8;
  const hearsPlayer = game.noise > 0 && distance < hearingRange;
  enemy.noiseCooldown=Math.max(0,enemy.noiseCooldown-dt);

  if (seesPlayer) {
    enemy.alert = clamp(enemy.alert + dt * (game.flashlight ? 1.25 : 0.9), 0, 1);
    enemy.lastKnown = { x: player.x, y: player.y };
    enemy.lastSeen = { ...enemy.lastKnown };
    enemy.searchTimer = 2.7;
    enemy.investigateTarget=null;enemy.investigationTimer=0;
    enemy.state = distance < 5 || enemy.alert > 0.65 ? 'chase' : 'stalk';
  } else if (enemy.lastSeen && enemy.searchTimer>0) {
    // Sound never refreshes pursuit memory or reveals a moving hidden player.
    enemy.searchTimer=Math.max(0,enemy.searchTimer-dt);
    enemy.alert=Math.max(0,enemy.alert-dt*.8);
    enemy.state = 'search';
    enemy.lastKnown={...enemy.lastSeen};
    if(enemy.searchTimer===0)forgetEnemy(game);
  } else if(enemy.investigationTimer>0&&enemy.investigateTarget){
    enemy.investigationTimer=Math.max(0,enemy.investigationTimer-dt);
    enemy.state='investigate';
    enemy.alert=Math.max(0,enemy.alert-dt*.15);
    if(enemy.investigationTimer===0){enemy.investigateTarget=null;enemy.state='patrol';enemy.path=[];enemy.pathTimer=0;enemy.alert=0;}
  } else if (hearsPlayer&&enemy.noiseCooldown===0) {
    enemy.state='investigate';
    enemy.investigateTarget=approximateSoundGoal(enemy,player);
    enemy.investigationTimer=1.8;enemy.noiseCooldown=6;enemy.alert=.2;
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

function moveEnemy(game, dt) {
  const enemy = game.enemy;
  if (game.elapsed < GRACE_SECONDS) {
    enemy.state = 'dormant';
    enemy.moving = false;
    return;
  }
  const goal = enemyGoal(game, dt);
  enemy.pathTimer -= dt;
  if (goal && (enemy.pathTimer <= 0 || enemy.path.length === 0)) {
    enemy.path = bodyClearPath(enemy,goal,.18)?[{x:enemy.x,y:enemy.y},{x:goal.x,y:goal.y}]:findPath(enemy, goal);
    // Grid navigation reaches the target cell; pursuit must then reach the
    // actual position within it. Otherwise a stationary player can stand just
    // outside the capture radius of the cell centre forever.
    const lastCell = enemy.path.at(-1);
    if (lastCell && distanceTo(lastCell, goal) > 0.0001
      && bodyClearPath(lastCell,goal,.18)) {
      enemy.path.push({ x: goal.x, y: goal.y });
    }
    // The first cell is already occupied. Keeping it would pull a body back to
    // its cell centre whenever the target updates.
    if (enemy.path.length > 1 && Math.floor(enemy.path[0].x)===Math.floor(enemy.x)
      && Math.floor(enemy.path[0].y)===Math.floor(enemy.y)) enemy.path.shift();
    enemy.pathTimer = 0.55;
  }
  const speed = (enemy.state === 'chase' ? 1.45 : enemy.state === 'stalk' ? 1.04
    : enemy.state === 'search' ? 1.05 : 0.73) + game.fuses * 0.075;
  let budget = speed * dt;
  let travelled = 0;
  while (enemy.path.length && budget > 0) {
    const next = enemy.path[0];
    const remaining = distanceTo(enemy, next);
    if (remaining < 0.025) {
      enemy.path.shift();
      continue;
    }
    const step = Math.min(remaining, budget);
    const dx = (next.x - enemy.x) / remaining * step;
    const dy = (next.y - enemy.y) / remaining * step;
    const oldX = enemy.x;
    const oldY = enemy.y;
    moveBody(enemy, dx, dy, 0.16);
    const actualDistance=Math.hypot(enemy.x-oldX,enemy.y-oldY);
    if(actualDistance>.00001)enemy.yaw=Math.atan2(enemy.y-oldY,enemy.x-oldX);
    travelled += actualDistance;
    budget -= step;
    if (distanceTo(enemy,next)<.025) enemy.path.shift();
    if(actualDistance<.000001){enemy.pathTimer=0;break;}
  }
  enemy.moving = travelled > 0.00001;
  enemy.walkCycle = (enemy.walkCycle + travelled * 5.8) % (Math.PI * 2);
  const distance = distanceTo(enemy, game.player);
  const targetThreat = enemy.state === 'chase' ? 1 : enemy.state === 'stalk' ? 0.7
    : enemy.state === 'search' ? 0.42 : clamp((7 - distance) / 12, 0, 0.35);
  game.threat += (targetThreat - game.threat) * Math.min(1, dt * 2.5);
  if (distance < 0.46 && clearSight(enemy.x, enemy.y, game.player.x, game.player.y)) {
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
    movePlayer(game, step, input);
    if (game.flashlight) {
      game.battery = Math.max(0, game.battery - 0.28 * step);
      if (game.battery === 0) {
        game.flashlight = false;
        game.events.push({ type: 'light', text: 'Torch depleted. Leave it off to recover charge.' });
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
  const player = game.player;
  let closest = null;
  let closestDistance = Infinity;
  for (const object of WORLD.objects) {
    if (!['fuse', 'generator', 'exit', 'note'].includes(object.type)) continue;
    if (game.collected.has(object.id)) continue;
    const distance = distanceTo(player, object);
    const range = ['generator', 'exit'].includes(object.type) ? 1.8 : 1.5;
    if (distance > range || distance >= closestDistance) continue;
    const facing = distance < 0.25 ? 1 :
      ((object.x - player.x) * Math.cos(player.yaw) + (object.y - player.y) * Math.sin(player.yaw)) / distance;
    if (facing < 0.68 || !clearSight(player.x, player.y, object.x, object.y)) continue;
    closest = object;
    closestDistance = distance;
  }
  return closest;
}

export function interact(game) {
  const target = getTarget(game);
  if (!target) return null;
  let event;
  if (target.type === 'fuse') {
    game.collected.add(target.id);
    game.fuses++;
    event = { type: 'pickup', id: target.id, text: `Fuse recovered — ${game.fuses} / 3.` };
  } else if (target.type === 'note') {
    game.readNotes.add(target.id);
    event = { type: 'note', title: target.name, text: target.text };
  } else if (target.type === 'generator') {
    if (game.fuses < 3) event = { type: 'locked', text: `Generator requires 3 fuses. You have ${game.fuses}.` };
    else if (game.power) event = { type: 'info', text: 'The generator is running. Leave through the north exit.' };
    else {
      game.power = true;
      if(!['chase','stalk','search'].includes(game.enemy.state)){
        game.enemy.investigateTarget={x:target.x,y:target.y};
        game.enemy.investigationTimer=2.3;game.enemy.state='investigate';
        game.enemy.pathTimer=0;game.enemy.path=[];
      }
      event = { type: 'power', text: 'Emergency power restored. The north exit gate is unlocked.' };
    }
  } else if (target.type === 'exit') {
    if (!game.power) event = { type: 'locked', text: 'Security lock has no power. Restore the emergency generator.' };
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
