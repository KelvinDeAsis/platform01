// Independent reporter checks using isolated test state. No live browser control
// or production edits; scenario state is deliberately initialised by each test.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { WORLD, isSolid, clearSight, findPath } from '../world.js';
import { createGame, updateGame, interact, getTarget, drainEvents } from '../simulation.js';
import { StationRenderer, getEnemyFrame, traceGeometryRay } from '../renderer.js';
import { applyLook } from '../camera.js';

const main = (await readFile(new URL('../main.js', import.meta.url), 'utf8')).replace(/^import .*?;\r?\n/gm, '');
const indexHtml = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const htmlIds = new Set([...indexHtml.matchAll(/\bid=["']([^"']+)["']/g)].map(match => match[1]));
let checks = 0;
function check(name, callback) {
  callback();
  checks++;
  console.log(`PASS ${name}`);
}

class Element {
  constructor() {
    this.listeners = new Map(); this.dataset = {}; this.style = {};
    this.classList = { add() {}, remove() {} }; this.value = '0.5';
  }
  addEventListener(type, handler) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(handler);
  }
  emit(type, event = {}) {
    for (const callback of this.listeners.get(type) || []) callback({ preventDefault() {}, ...event });
  }
  setAttribute() {} focus() {} setPointerCapture() {}
}

function setupControls(savedSettings=null) {
  const elements = new Map(), renders = [], sounds = [];
  const element = id => {
    if (!elements.has(id)) elements.set(id, new Element());
    return elements.get(id);
  };
  const window = new Element(), document = new Element();
  document.body = { dataset: {} };
  // Missing IDs must behave like the real DOM, so deleting a HUD element cannot
  // silently pass while a live handler still dereferences it.
  document.getElementById = id => htmlIds.has(id) ? element(id) : null;
  document.querySelector = () => element('brand'); document.documentElement = new Element();
  let clock = 0, animationFrame;
  const storage={value:savedSettings};
  const context = {
    WORLD, createGame, updateGame, interact, getTarget, drainEvents, applyLook, document, window,innerWidth:1280,innerHeight:720,getComputedStyle:()=>({}),
    matchMedia: () => ({ matches: false }), localStorage: { getItem: key => key==='lrt-intro-completed'?'true':storage.value, setItem(key,value) {storage.value=value;} },
    performance: { now: () => clock }, requestAnimationFrame: callback => { animationFrame = callback; },
    StationRenderer: class {
      setGraphics(value){this.graphics=value;this.targetFPS=value==='low'?30:60;}
      setFov(value){this.fov=value;}
      resize() {}
      trackFrameTime() {}
      loadCreature() { return Promise.resolve(true); }
      render(game, time) { renders.push({ time, elapsed: game.elapsed, moving: game.moving, fov:this.fov }); }
    },
    HorrorAudio: class {
      setMix() {} setVolume() {} setMuted() {} setPaused() {} start() {} play() {}
      update(state) { sounds.push({ moving: state.moving, phase: state.phase }); }
    },
    console,
  };
  vm.createContext(context);
  vm.runInContext(main + '\nglobalThis.qaSnapshot=()=>({screen,yaw:game.player.yaw,pitch:game.player.pitch,elapsed:game.elapsed});\nglobalThis.qaEnd=()=>{game.phase="won";game.moving=true;finish();};', context);
  element('start-button').emit('click');
  element('intro-skip').emit('click');
  return {
    element, window, document, renders, sounds, context, storage,
    snapshot: () => context.qaSnapshot(),
    frame(time) { clock = time; animationFrame(time); },
  };
}

check('LRT-005 pause and note freeze the actual gameplay renderer clock', () => {
  const h = setupControls();
  h.window.emit('keydown', { code: 'KeyW' }); h.frame(1000);
  h.window.emit('keydown', { code: 'Escape', repeat: false });
  h.frame(2000); h.frame(3000);
  assert.equal(h.snapshot().screen, 'pause');
  assert.equal(h.renders.at(-1).time, h.renders.at(-2).time);
  assert.equal(h.renders.at(-1).elapsed, h.renders.at(-2).elapsed);
  assert.equal(h.sounds.at(-1).moving, false);
  h.element('resume-button').emit('click'); h.frame(4000);
  h.context.openNote({ title: 'QA', text: 'fixture note' }); h.frame(5000); h.frame(6000);
  assert.equal(h.snapshot().screen, 'note');
  assert.equal(h.renders.at(-1).time, h.renders.at(-2).time);
  assert.equal(h.sounds.at(-1).moving, false);
});

check('actual pointer lock and drag input keep full turns continuous and pitch bounded',()=>{
  const h=setupControls(),canvas=h.element('scene');
  h.document.pointerLockElement=canvas;h.document.emit('pointerlockchange');
  const initial=h.snapshot().yaw;
  h.document.emit('mousemove',{movementX:500,movementY:500,clientX:100000,clientY:-100000,timeStamp:0});
  assert.equal(h.snapshot().yaw,initial,'capture establishes a new relative-input baseline');
  for(const sign of [-1,1]){
    const before=h.snapshot().yaw;
    for(let n=0;n<72;n++)h.document.emit('mousemove',{movementX:sign*Math.PI/(36*.0026),movementY:0,clientX:100000,clientY:-100000});
    assert.ok(Math.abs(Math.atan2(Math.sin(h.snapshot().yaw-before),Math.cos(h.snapshot().yaw-before)))<1e-9);
  }
  for(let n=0;n<16;n++)h.document.emit('mousemove',{movementX:0,movementY:100});assert.ok(Math.abs(h.snapshot().pitch+80*Math.PI/180)<1e-9);
  for(let n=0;n<16;n++)h.document.emit('mousemove',{movementX:0,movementY:-100});assert.ok(Math.abs(h.snapshot().pitch-80*Math.PI/180)<1e-9);
  const before=h.snapshot().yaw;
  h.document.pointerLockElement=null;h.document.emit('pointerlockchange');assert.equal(h.snapshot().screen,'pause');
  h.element('resume-button').emit('click');
  h.document.emit('mousemove',{buttons:1,clientX:9999,clientY:9999});assert.equal(h.snapshot().yaw,before,'stale hover cannot become a relative delta');
  canvas.emit('pointerdown',{pointerType:'mouse',clientX:70,clientY:100});
  h.document.emit('mousemove',{buttons:1,clientX:80,clientY:100});
  assert.ok(Math.abs(Math.atan2(Math.sin(h.snapshot().yaw-before),Math.cos(h.snapshot().yaw-before))-.026)<1e-9);
});

check('locked input rejects frozen-coordinate spikes while retaining a timed fast turn',()=>{
  const h=setupControls(),canvas=h.element('scene');
  h.document.pointerLockElement=canvas;h.document.emit('pointerlockchange');
  const packet=(movementX,movementY,timeStamp)=>h.document.emit('mousemove',{clientX:640,clientY:360,movementX,movementY,timeStamp});
  packet(0,0,0);packet(4,0,1);const before=h.snapshot();
  packet(500,-500,1.5);assert.deepEqual(h.snapshot(),before);
  packet(800,0,17.5);
  assert.ok(Math.abs(Math.atan2(Math.sin(h.snapshot().yaw-before.yaw),Math.cos(h.snapshot().yaw-before.yaw))-2.08)<1e-9);
  packet(4,0,18);assert.equal(h.snapshot().pitch,before.pitch);
});

check('FOV control updates the paused view and restores its saved value',()=>{
  const h=setupControls();h.frame(100);
  assert.equal(h.renders.at(-1).fov,100);
  h.window.emit('keydown',{code:'Escape',repeat:false});
  const elapsed=h.snapshot().elapsed,slider=h.element('fov');slider.value='110';slider.emit('input',{target:slider});h.frame(1000);
  assert.equal(h.renders.at(-1).fov,110);
  assert.equal(h.element('fov-value').textContent,'110°');
  assert.equal(h.snapshot().elapsed,elapsed,'changing FOV cannot resume the game');
  assert.equal(JSON.parse(h.storage.value).fov,110);
  const restored=setupControls(h.storage.value);restored.frame(100);
  assert.equal(restored.renders.at(-1).fov,110);
  const excessive=setupControls(JSON.stringify({fov:999}));excessive.frame(100);
  assert.equal(excessive.renders.at(-1).fov,110);
  const invalid=setupControls(JSON.stringify({fov:'wide'}));invalid.frame(100);
  assert.equal(invalid.renders.at(-1).fov,100);
});

check('paused and hidden scenes stop rendering but FOV changes redraw once',()=>{
  const h=setupControls();h.frame(100);
  h.window.emit('keydown',{code:'Escape',repeat:false});h.frame(200);
  const paused=h.renders.length;h.frame(300);h.frame(1000);
  assert.equal(h.renders.length,paused,'paused view must not consume repeated full renders');
  const slider=h.element('fov');slider.value='100';slider.emit('input',{target:slider});h.frame(1100);
  assert.equal(h.renders.length,paused+1);h.frame(1200);assert.equal(h.renders.length,paused+1);
  h.element('resume-button').emit('click');h.frame(1300);
  const visible=h.renders.length,elapsed=h.snapshot().elapsed;
  h.document.hidden=true;h.frame(1400);h.frame(1500);
  assert.equal(h.renders.length,visible);assert.equal(h.snapshot().elapsed,elapsed);
  h.document.hidden=false;h.frame(1600);assert.equal(h.renders.length,visible+1);
});

check('active rendering uses the 60 fps budget instead of the old 30 fps limit',()=>{
  const h=setupControls();
  for(let i=1;i<=60;i++)h.frame(i*1000/60);
  assert.ok(h.renders.length>=58,`expected browser cadence, rendered ${h.renders.length} frames`);
});

check('Low graphics caps scene draws while gameplay keeps browser-cadence updates',()=>{
 const h=setupControls();h.element('graphics').emit('change',{target:{value:'low'}});
 for(let i=1;i<=60;i++)h.frame(i*1000/60);
 assert.ok(h.renders.length>=29&&h.renders.length<=32,`Low rendered ${h.renders.length} frames`);
 assert.ok(h.snapshot().elapsed>.98,'simulation time must not slow down with the renderer');
});

check('LRT-006 repeated Escape does not resume; fresh Escape does', () => {
  const h = setupControls();
  h.window.emit('keydown', { code: 'Escape', repeat: false });
  for (let index = 0; index < 4; index++) h.window.emit('keydown', { code: 'Escape', repeat: true });
  assert.equal(h.snapshot().screen, 'pause');
  h.window.emit('keydown', { code: 'Escape', repeat: false });
  assert.equal(h.snapshot().screen, 'playing');
});

check('LRT-007 cancelled/lost/released drag ignores hover and preserves fresh drag', () => {
  const h = setupControls(), canvas = h.element('scene');
  for (const event of ['pointercancel', 'lostpointercapture']) {
    canvas.emit('pointerdown', { pointerType: 'mouse', clientX: 0, clientY: 0, pointerId: 1 });
    const yaw = h.snapshot().yaw;
    canvas.emit(event, { pointerId: 1 });
    h.document.emit('mousemove', { clientX: 100, clientY: 0, buttons: 1 });
    assert.equal(h.snapshot().yaw, yaw);
  }
  canvas.emit('pointerdown', { pointerType: 'mouse', clientX: 0, clientY: 0 });
  const yaw = h.snapshot().yaw;
  h.document.emit('mousemove', { clientX: 100, clientY: 0, buttons: 0 });
  assert.equal(h.snapshot().yaw, yaw);
  canvas.emit('pointerdown', { pointerType: 'mouse', clientX: 0, clientY: 0 });
  h.document.emit('mousemove', { clientX: 100, clientY: 0, buttons: 1 });
  assert.ok(Math.abs(h.snapshot().yaw - yaw - 0.26) < 1e-10);
  h.window.emit('blur'); assert.equal(h.snapshot().screen, 'pause');
});

check('Ending audio receives stopped movement and the terminal game phase', () => {
  const h = setupControls(); h.context.qaEnd(); h.frame(1000);
  assert.equal(h.sounds.at(-1).moving, false);
  assert.equal(h.sounds.at(-1).phase, 'won');
});

check('LRT-009 booth/train partial cells are navigable and stationary players are caught', () => {
  for (const [label, player, enemy] of [
    ['booth', { x: 9.5, y: 19.9 }, { x: 9.5, y: 21.5 }],
    ['train', { x: 4.95, y: 22.5 }, { x: 6.5, y: 22.5 }],
  ]) {
    assert.equal(isSolid(player.x, player.y), false, label);
    assert.equal(clearSight(enemy.x, enemy.y, player.x, player.y), true, label);
    assert.ok(findPath(enemy, player).length > 0, label);
    assert.ok(findPath(player, enemy).length > 0, label);
    const game = createGame(); game.elapsed = 30;
    Object.assign(game.player, player); Object.assign(game.enemy, enemy);
    for (let step = 0; step < 20 && game.phase === 'playing'; step++) {
      updateGame(game, 0.1, {});
      assert.equal(isSolid(game.enemy.x, game.enemy.y), false, label);
    }
    assert.equal(game.phase, 'dead', label);
  }
});

check('LRT-003 gait follows actual travel and stops while simulation is stopped', () => {
  const game = createGame(); game.elapsed = 30; game.flashlight = false;
  Object.assign(game.player, { x: 25.5, y: 24.5 });
  Object.assign(game.enemy, { x: 8.5, y: 11.5 });
  const before = game.enemy.walkCycle;
  updateGame(game, 0.5, {});
  assert.ok(game.enemy.walkCycle !== before);
  assert.ok(game.enemy.moving);
  const cycle = game.enemy.walkCycle, frame = getEnemyFrame(game.enemy);
  game.phase = 'won'; updateGame(game, 1, {});
  assert.equal(game.enemy.walkCycle, cycle);
  assert.equal(getEnemyFrame(game.enemy), frame);
  assert.equal(getEnemyFrame({ moving: false, walkCycle: cycle }), 0);
  assert.notEqual(getEnemyFrame({ moving: true, walkCycle: 0.2 }), getEnemyFrame({ moving: true, walkCycle: Math.PI }));
});

// The mock Canvas cannot verify appearance. It encodes each texture column in
// red so actual renderer sampling can be checked independently of its formulas.
function mockCanvas() {
  const canvas = { width: 320, height: 200, clientWidth: 320, clientHeight: 200 };
  const gradient = () => ({ addColorStop() {} });
  const context = {
    createImageData: (width, height) => ({ data: new Uint8ClampedArray(width * height * 4), width, height }),
    getImageData: (x, y, width, height) => ({ data: new Uint8ClampedArray(width * height * 4), width, height }),
    createLinearGradient: gradient, createRadialGradient: gradient,
  };
  for (const name of ['putImageData', 'fillRect', 'strokeRect', 'beginPath', 'moveTo', 'lineTo', 'bezierCurveTo', 'quadraticCurveTo', 'stroke', 'fill', 'closePath', 'ellipse', 'arc', 'save', 'restore', 'translate', 'rotate', 'scale', 'fillText', 'drawImage']) context[name] = () => {};
  canvas.getContext = () => context;
  return canvas;
}

// Tests replace generated pixels after construction. Keep conservative cached
// sprite bounds valid for these synthetic all-width textures and alpha edits.
function injectSpritePixels(renderer,texture,pixels){
  renderer.spritePixels.set(texture,pixels);
  const bounds=new Int16Array(texture.height*2);
  for(let y=0;y<texture.height;y++){bounds[y*2]=0;bounds[y*2+1]=texture.width-1;}
  renderer.spriteRowBounds.set(texture,bounds);
}
check('adaptive resolution responds to sustained load without clearing the presented frame',()=>{
  const priorDocument=globalThis.document;globalThis.document={createElement:()=>mockCanvas()};
  try{
    const renderer=new StationRenderer(mockCanvas()),fullWidth=renderer.width;
    renderer.setFov(100);
    renderer.trackFrameTime(100,100);assert.equal(renderer.renderScale,1,'a single spike must not drop quality');
    for(let i=1;i<24;i++)renderer.trackFrameTime(30,2000+i*17);
    assert.ok(renderer.renderScale<1);assert.equal(renderer.width,fullWidth,'presented frame stays intact until next render');
    renderer.render(createGame(),0);assert.ok(renderer.width<fullWidth);assert.equal(renderer.fov,100);
    const scaled=renderer.renderScale;
    for(let i=0;i<40;i++)renderer.trackFrameTime(4,3000+i*17);
    assert.equal(renderer.renderScale,scaled,'recovery cooldown prevents repeated quality changes');
    for(let i=0;i<200;i++)renderer.trackFrameTime(4,10000+i*17);
    assert.ok(renderer.renderScale>scaled);assert.ok(renderer.renderScale<=1);
    for(let i=0;i<300;i++)renderer.trackFrameTime(100,20000+i*100);
    assert.ok(renderer.renderScale>=.4,'resolution has a bounded low-spec floor');assert.ok(renderer.width>=160,'world view keeps a minimum readable width');
    const quality=renderer.renderScale;renderer.trackFrameTime(NaN,90000);assert.equal(renderer.renderScale,quality);
  }finally{if(priorDocument===undefined)delete globalThis.document;else globalThis.document=priorDocument;}
});

check('graphics preference persists independently of FOV and sensitivity',()=>{
 const h=setupControls(JSON.stringify({fov:110,sensitivity:1.5}));
 h.element('graphics').emit('change',{target:{value:'low'}});
 const saved=JSON.parse(h.storage.value);assert.equal(saved.graphics,'low');assert.equal(saved.fov,110);assert.equal(saved.sensitivity,1.5);
 const restored=setupControls(h.storage.value);assert.equal(restored.element('graphics').value,'low');
});

check('LRT-008 actual renderer samples wall lettering left-to-right in four directions', () => {
  const priorDocument = globalThis.document;
  const priorGeometry=WORLD.geometry;
  WORLD.geometry=[]; // Isolate wall sampling from the new full-height exit gate.
  globalThis.document = { createElement: () => mockCanvas() };
  try {
    const renderer = new StationRenderer(mockCanvas());
    const texture = new Uint8ClampedArray(128 * 128 * 4);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
      const index = (y * 128 + x) * 4;
      texture[index] = x * 2; texture[index + 3] = 255;
    }
    renderer.textures = [texture, texture, texture, texture];
    for (const [direction, yaw] of [['east', 0], ['west', Math.PI], ['south', Math.PI / 2], ['north', -Math.PI / 2]]) {
      const game = createGame(); Object.assign(game.player, { x: 14.5, y: 8.5, yaw, pitch: 0 });
      game.elapsed = 0; game.moving = false;
      renderer.render(game, 0);
      const y = Math.floor(renderer.height * 0.5), x = Math.floor(renderer.width * 0.5);
      const left = renderer.frame.data[(y * renderer.width + x - 2) * 4];
      const right = renderer.frame.data[(y * renderer.width + x + 2) * 4];
      assert.ok(right > left, `${direction}: encoded columns must increase, got ${left}→${right}`);
    }
  } finally {
    WORLD.geometry=priorGeometry;
    if (priorDocument === undefined) delete globalThis.document;
    else globalThis.document = priorDocument;
  }
});

check('LRT-013/014 low furniture retains the far wall and creature above its body', () => {
  const priorDocument=globalThis.document,priorGeometry=WORLD.geometry;
  const bench={id:'depth-fixture',type:'bench',solid:true,x1:14,x2:15,y1:6,y2:7,base:0,height:.4};
  WORLD.geometry=[bench];globalThis.document={createElement:()=>mockCanvas()};
  try{
    const canvas=mockCanvas();
    const renderer=new StationRenderer(canvas),game=createGame();renderer.setFov(72);
    Object.assign(game.player,{x:14.5,y:11.5,yaw:-Math.PI/2});
    Object.assign(game.enemy,{x:14.5,y:5.5,yaw:Math.PI/2});game.elapsed=30;
    const creature=renderer.enemyViews[0][0],pixels=new Uint8ClampedArray(creature.width*creature.height*4);
    for(let i=0;i<pixels.length;i+=4){pixels[i]=255;pixels[i+3]=255;}
    injectSpritePixels(renderer,creature,pixels);
    const x=Math.floor(renderer.width/2),upper=Math.floor(renderer.height*.4),lower=Math.floor(renderer.height*.8);
    game.elapsed=0;renderer.render(game,30);
    assert.ok(renderer.depth[upper*renderer.width+x]>6,'background remains visible above the bench');
    game.elapsed=30;renderer.render(game,30);
    assert.ok(Math.abs(renderer.depth[upper*renderer.width+x]-6)<.01,'visible creature depth hides interaction markers behind its body');
    assert.ok(Math.abs(renderer.depth[lower*renderer.width+x]-4.5)<.01,'bench body occludes its rows');
    const above=(Math.floor(renderer.height*.5)*renderer.width+x)*4,below=(lower*renderer.width+x)*4;
    assert.ok(renderer.frame.data[above]>renderer.frame.data[above+1]*2,'creature above bench still draws');
    assert.ok(renderer.frame.data[below]<=renderer.frame.data[below+1]*2,'bench hides creature legs');
  }finally{WORLD.geometry=priorGeometry;if(priorDocument===undefined)delete globalThis.document;else globalThis.document=priorDocument;}
});

check('LRT-015 actual renderer selects front, side, and rear walking views', () => {
  const priorDocument=globalThis.document;globalThis.document={createElement:()=>mockCanvas()};
  try{
    const canvas=mockCanvas();
    const renderer=new StationRenderer(canvas),game=createGame();game.elapsed=30;
    Object.assign(game.player,{x:14.5,y:18.5,yaw:-Math.PI/2});Object.assign(game.enemy,{x:14.5,y:15.5,moving:true,walkCycle:Math.PI/2});
    for(let view=0;view<8;view++)for(let frame=0;frame<16;frame++){
      const texture=renderer.enemyViews[view][frame],pixels=new Uint8ClampedArray(texture.width*texture.height*4);
      for(let i=0;i<pixels.length;i+=4){pixels[i]=40+view*25;pixels[i+1]=frame*12;pixels[i+3]=255;}
      injectSpritePixels(renderer,texture,pixels);
    }
    const seen=new Set();
    for(let direction=0;direction<8;direction++){
      game.enemy.yaw=direction*Math.PI/4;renderer.render(game,30);
      const pixel=(Math.floor(renderer.height*.5)*renderer.width+Math.floor(renderer.width*.5))*4;
      const red=renderer.frame.data[pixel],green=renderer.frame.data[pixel+1];
      assert.ok(red>0&&green>0,'directional gait frame must actually be rendered');seen.add(red);
    }
    assert.equal(seen.size,8);
    game.enemy.walkCycle=0;renderer.render(game,30);
    const pixel=(Math.floor(renderer.height*.5)*renderer.width+Math.floor(renderer.width*.5))*4;
    assert.equal(renderer.frame.data[pixel+1],0,'the rendered gait returns to frame zero');
  }finally{if(priorDocument===undefined)delete globalThis.document;else globalThis.document=priorDocument;}
});

check('close creature pixels preserve opacity without filtered canvas strip draws',()=>{
  const priorDocument=globalThis.document;globalThis.document={createElement:()=>mockCanvas()};
  try{
    const canvas=mockCanvas(),renderer=new StationRenderer(canvas),game=createGame();
    Object.assign(game.player,{x:14.5,y:16.25,yaw:-Math.PI/2});
    Object.assign(game.enemy,{x:14.5,y:15.5,yaw:Math.PI/2,moving:false});
    const x=Math.floor(renderer.width/2),y=Math.floor(renderer.height/2),target=(y*renderer.width+x)*4;
    renderer.render(game,30);const backdrop=[...renderer.frame.data.slice(target,target+3)];
    const texture=renderer.enemyViews[0][0],pixels=new Uint8ClampedArray(texture.width*texture.height*4);
    for(let i=0;i<pixels.length;i+=4){pixels[i]=255;pixels[i+3]=255;}
    injectSpritePixels(renderer,texture,pixels);game.elapsed=30;
    canvas.getContext().drawImage=()=>{throw new Error('active creature must not issue canvas strip draws');};
    renderer.render(game,30);assert.ok(renderer.frame.data[target]>=40);assert.equal(renderer.frame.data[target+1],0);
    for(let i=3;i<pixels.length;i+=4)pixels[i]=0;
    renderer.render(game,30);assert.deepEqual([...renderer.frame.data.slice(target,target+3)],backdrop,'transparent sprite regions retain the scene');
    for(let i=3;i<pixels.length;i+=4)pixels[i]=128;
    renderer.render(game,30);
    assert.ok(renderer.frame.data[target+1]>0&&renderer.frame.data[target+1]<backdrop[1],'only edge alpha blends the background');
  }finally{if(priorDocument===undefined)delete globalThis.document;else globalThis.document=priorDocument;}
});

check('object column culling retains full ray hits near edges and inside boxes',()=>{
  const priorDocument=globalThis.document;globalThis.document={createElement:()=>mockCanvas()};
  try{
    const renderer=new StationRenderer(mockCanvas()),game=createGame();renderer.setFov(110);
    for(const player of [
      {x:9.6,y:20,yaw:-Math.PI/2},{x:10.4,y:2.15,yaw:0},
      {x:24.4,y:6.24,yaw:Math.PI/2},{x:9.6,y:18.5,yaw:.6},
    ]){
      Object.assign(game.player,player);renderer.render(game,0);
      for(let x=0;x<renderer.width;x+=7){
        const ray=renderer.rayColumns[x];
        const visible=WORLD.geometry.filter(box=>renderer.boxVisible(box,game));
        const expected=traceGeometryRay(player.x,player.y,ray.rayX,ray.rayY,ray.distance,visible).map(hit=>hit.box.id).sort();
        const actual=ray.hits.map(hit=>hit.box.id).sort();
        assert.deepEqual(actual,expected,`culling must retain all intersected props at column ${x}`);
      }
    }
  }finally{if(priorDocument===undefined)delete globalThis.document;else globalThis.document=priorDocument;}
});

check('glass blends over a roof underside while nearer opaque surfaces occlude it',()=>{
  const priorDocument=globalThis.document,priorGeometry=WORLD.geometry;
  const roof={id:'roof-layer',type:'crate',x1:14,x2:15,y1:8,y2:11,base:2.1,height:.1};
  const glass={id:'glass-layer',type:'glass',x1:14,x2:15,y1:10.7,y2:10.8,base:.4,height:2.4,opacity:.25};
  WORLD.geometry=[roof,glass];globalThis.document={createElement:()=>mockCanvas()};
  try{
    const renderer=new StationRenderer(mockCanvas()),game=createGame();
    Object.assign(game.player,{x:14.5,y:11.5,yaw:-Math.PI/2});
    for(const [type,channel] of [['crate',0],['glass',2]]){
      const data=new Uint8ClampedArray(16*16*4);for(let i=0;i<data.length;i+=4){data[i+channel]=255;data[i+3]=255;}
      for(const face of ['front','side','top','bottom'])Object.assign(renderer.surfaces.get(`${type}-${face}`),{data,width:16,height:16});
    }
    const pixel=(Math.floor(renderer.height*.2)*renderer.width+Math.floor(renderer.width*.5))*4;
    glass.opacity=0;renderer.render(game,0);const plain=renderer.frame.data[pixel];
    glass.opacity=.25;renderer.render(game,0);
    assert.ok(renderer.frame.data[pixel+2]>10,'near glass must tint the farther roof underside');
    assert.ok(renderer.frame.data[pixel]<plain,'glass correctly blends the underlying opaque color');
    const blocker={id:'near-blocker',type:'crate',x1:14,x2:15,y1:10.9,y2:11,base:0,height:2.5};
    WORLD.geometry.push(blocker);
    // Fixture-only geometry injection: production geometry is immutable after construction.
    renderer.geometryBounds.set(blocker,{x:14.5,y:10.95,radius:Math.hypot(1,.1)/2});
    for(const materials of renderer.geometryMaterials)materials.set(blocker,materials.get(roof));
    renderer.render(game,0);assert.equal(renderer.frame.data[pixel+2],4,'a nearer solid prop hides the glass');
  }finally{WORLD.geometry=priorGeometry;if(priorDocument===undefined)delete globalThis.document;else globalThis.document=priorDocument;}
});

// Independent physical-body oracle: intersect a circular body with the actual
// map/prop rectangles rather than sampling four points on its perimeter.
function bodyClearByGeometry(x, y, radius = 0.18) {
  const overlaps = (x1, y1, x2, y2) => {
    const closestX = Math.max(x1, Math.min(x2, x));
    const closestY = Math.max(y1, Math.min(y2, y));
    return (x - closestX) ** 2 + (y - closestY) ** 2 < radius ** 2 - 1e-10;
  };
  for (let cellY = Math.floor(y - radius); cellY <= Math.floor(y + radius); cellY++) {
    for (let cellX = Math.floor(x - radius); cellX <= Math.floor(x + radius); cellX++) {
      if (WORLD.map[cellY]?.[cellX] !== '.' && overlaps(cellX, cellY, cellX + 1, cellY + 1)) return false;
    }
  }
  return !WORLD.geometry.some(box => box.solid && overlaps(box.x1, box.y1, box.x2, box.y2));
}

check('LRT-011/014 retained scenery has physical shells; pickups and objectives remain reachable', () => {
  assert.ok(WORLD.geometry.some(box => box.id === 'platform-intercom' && box.solid));
  assert.ok(WORLD.geometry.some(box => box.id === 'ticket-machine' && box.solid));
  assert.ok(WORLD.objects.every(object => ['fuse', 'note', 'generator', 'lever', 'battery', 'tape', 'exit'].includes(object.type)), 'bulky decorative cards must leave the billboard object list');
  for (const box of WORLD.geometry.filter(item => item.solid)) {
    assert.equal(isSolid((box.x1 + box.x2) / 2, (box.y1 + box.y2) / 2), true, box.id);
  }
  for (const object of WORLD.objects) {
    assert.ok(findPath(WORLD.spawn, object).length > 0, `${object.id} must remain reachable`);
  }
});

check('LRT-013/017 physical prop approaches never penetrate or snap', () => {
  let testedFaces = 0;
  for (const box of WORLD.geometry.filter(item => item.solid)) {
    const centreX = (box.x1 + box.x2) / 2, centreY = (box.y1 + box.y2) / 2;
    for (const [x, y, yaw] of [
      [box.x1 - 0.5, centreY, 0], [box.x2 + 0.5, centreY, Math.PI],
      [centreX, box.y1 - 0.5, Math.PI / 2], [centreX, box.y2 + 0.5, -Math.PI / 2],
    ]) {
      if (!bodyClearByGeometry(x, y)) continue;
      testedFaces++;
      const game = createGame(); Object.assign(game.player, { x, y, yaw });
      for (let tick = 0; tick < 30; tick++) {
        const before = { x: game.player.x, y: game.player.y };
        updateGame(game, 1 / 60, { forward: 1, sprint: true });
        assert.ok(Math.hypot(game.player.x - before.x, game.player.y - before.y) <= 3.3 / 60 + 1e-9, `${box.id} collision must not snap`);
        assert.ok(bodyClearByGeometry(game.player.x, game.player.y), `${box.id} must stop the body outside its shell`);
      }
    }
  }
  assert.ok(testedFaces >= 12, `need useful frontal/glancing shell coverage, got ${testedFaces}`);
});

check('LRT-017 a narrow box cannot hide between body probes', () => {
  const thin = { id: 'reporter-isolated-thin-box', type: 'kiosk', solid: true, x1: 18.5, y1: 18.3, x2: 18.55, y2: 18.7, height: 0.8, base: 0 };
  WORLD.geometry.push(thin);
  try {
    const game = createGame(); Object.assign(game.player, { x: 18.22, y: 18.5, yaw: 0 });
    assert.ok(bodyClearByGeometry(game.player.x, game.player.y));
    for (let tick = 0; tick < 30; tick++) {
      updateGame(game, 1 / 60, { forward: 1, sprint: true });
      assert.ok(bodyClearByGeometry(game.player.x, game.player.y), 'thin-box collision must not miss between four corners');
    }
    assert.ok(game.player.x <= 18.32 + 1e-8);
  } finally {
    WORLD.geometry.splice(WORLD.geometry.indexOf(thin), 1);
  }
});

check('LRT-010/012 direction labels are wall-mounted and HUD directions are removed', () => {
  assert.equal(htmlIds.has('location-hint'), false);
  assert.ok(!WORLD.objects.some(object => object.type === 'sign'), 'directions cannot be camera-facing object cards');
  const signs = WORLD.geometry.filter(box => box.type === 'sign');
  assert.ok(signs.length > 0);
  assert.equal(signs.filter(sign => sign.name === 'MAINTENANCE').length, 1, 'maintenance must label its actual location once');
  for (const sign of signs) {
    assert.equal(sign.solid, false, `${sign.id} must not obstruct an aisle`);
    assert.ok(sign.height <= 0.3, `${sign.id} should fit a wall sign rather than span the view`);
    const x = (sign.x1 + sign.x2) / 2, y = (sign.y1 + sign.y2) / 2;
    const behind = { east: [x - 0.1, y], west: [x + 0.1, y], south: [x, y - 0.1], north: [x, y + 0.1] }[sign.face];
    assert.ok(behind && WORLD.map[Math.floor(behind[1])]?.[Math.floor(behind[0])] !== '.', `${sign.id} must be backed by its fixed wall`);
  }
});

check('raised prop undersides and low prop tops retain solid plane depth',()=>{
  const priorDocument=globalThis.document,priorGeometry=WORLD.geometry;
  const box={id:'cap-fixture',type:'crate',solid:true,x1:14,x2:15,y1:6,y2:7,base:1.8,height:.1};
  WORLD.geometry=[box];globalThis.document={createElement:()=>mockCanvas()};
  try{
    const renderer=new StationRenderer(mockCanvas()),game=createGame();
    Object.assign(game.player,{x:14.5,y:8.5,yaw:-Math.PI/2,pitch:0});
    renderer.render(game,0);
    const x=Math.floor(renderer.width/2),underside=renderer.depth[130*renderer.width+x];
    assert.ok(underside>1.5&&underside<2.5,'underside must fill the raised box instead of revealing the far wall');
    box.base=0;box.height=.4;game.player.pitch=-.55;renderer.render(game,0);
    // This camera places the low top in the lower half of the view. The old
    // row 160 probe sampled the far wall in both the saved and current renderer.
    const top=renderer.depth[315*renderer.width+x];
    assert.ok(top>1.5&&top<2.5,'looking down must retain the low box top');
  }finally{WORLD.geometry=priorGeometry;if(priorDocument===undefined)delete globalThis.document;else globalThis.document=priorDocument;}
});

check('power restoration changes the actual fuse socket material',()=>{
  const priorDocument=globalThis.document,priorGeometry=WORLD.geometry;
  WORLD.geometry=[{id:'power-material-fixture',type:'fuse-slot',solid:false,x1:14,x2:15,y1:6,y2:7,base:1,height:.6,face:'south'}];
  globalThis.document={createElement:()=>mockCanvas()};
  try{
    const renderer=new StationRenderer(mockCanvas()),game=createGame();
    Object.assign(game.player,{x:14.5,y:8.5,yaw:-Math.PI/2});
    for(const [state,red] of [['off',0],['on',255]]){
      const texture=renderer.surfaces.get(`fuse-slot-${state}-front`);
      for(let i=0;i<texture.data.length;i+=4){texture.data[i]=red;texture.data[i+3]=255;}
    }
    renderer.render(game,0);
    const i=(Math.floor(renderer.height/2)*renderer.width+Math.floor(renderer.width/2))*4;
    assert.equal(renderer.frame.data[i],3);
    game.power=true;renderer.render(game,0);assert.ok(renderer.frame.data[i]>50,'installed fuse material must appear after power restoration');
  }finally{WORLD.geometry=priorGeometry;if(priorDocument===undefined)delete globalThis.document;else globalThis.document=priorDocument;}
});

check('wide FOV reveals side props without the old narrow-view culling limit',()=>{
  const priorDocument=globalThis.document,priorGeometry=WORLD.geometry;
  WORLD.geometry=[{id:'fov-side-prop',type:'crate',solid:true,x1:11.2,x2:11.6,y1:24,y2:24.4,base:.3,height:1.4}];
  globalThis.document={createElement:()=>mockCanvas()};
  try{
    const renderer=new StationRenderer(mockCanvas()),game=createGame();Object.assign(game.player,{x:8.5,y:22,yaw:0});
    for(const face of ['front','side','top','bottom']){
      const texture=renderer.surfaces.get(`crate-${face}`);
      for(let i=0;i<texture.data.length;i+=4){texture.data[i]=255;texture.data[i+3]=255;}
    }
    const redPixels=()=>{let count=0;for(let i=0;i<renderer.frame.data.length;i+=4)if(renderer.frame.data[i]>50&&renderer.frame.data[i+1]<10&&renderer.frame.data[i+2]<10)count++;return count;};
    renderer.setFov(60);renderer.render(game,0);assert.equal(redPixels(),0);
    renderer.setFov(110);renderer.render(game,0);assert.ok(redPixels()>100,'the actual side prop must render in a wider view');
    assert.ok(Math.abs(renderer.planeScale-Math.tan(55*Math.PI/180))<1e-10);
    renderer.setFov(NaN);assert.equal(renderer.fov,85);
  }finally{WORLD.geometry=priorGeometry;if(priorDocument===undefined)delete globalThis.document;else globalThis.document=priorDocument;}
});

check('stamina HUD reflects exhaustion and menus freeze the real game resources',()=>{
  const h=setupControls();
  vm.runInContext('game.stamina=0;game.sprintExhausted=true;updateHUD()',h.context);
  assert.equal(h.element('stamina-fill').style.width,'0%');
  assert.equal(h.element('stamina-value').textContent,'RECOVER');
  assert.equal(h.element('stamina-meter').dataset.exhausted,'true');
  h.element('touch-pause').emit('click');h.frame(1000);
  assert.equal(vm.runInContext('game.stamina',h.context),0);
  h.element('pause-menu-button').emit('click');h.frame(2000);
  assert.equal(h.snapshot().screen,'confirm-menu');
  assert.equal(vm.runInContext('game.stamina',h.context),0);
});

check('confirmed return to title clears progress and retains saved settings',()=>{
  const h=setupControls(JSON.stringify({fov:110,sensitivity:1.5,volume:.25,graphics:'low'}));
  vm.runInContext('game.fuses=2;game.readNotes.add("note-booth");game.stamina=12',h.context);
  h.element('touch-pause').emit('click');h.element('pause-menu-button').emit('click');h.element('cancel-menu').emit('click');
  assert.equal(vm.runInContext('game.fuses',h.context),2);
  h.element('pause-menu-button').emit('click');h.element('confirm-menu-button').emit('click');
  assert.equal(h.snapshot().screen,'menu');
  assert.equal(vm.runInContext('game.fuses+game.readNotes.size',h.context),0);
  assert.equal(vm.runInContext('game.stamina',h.context),100);
  assert.equal(vm.runInContext('fieldOfView',h.context),110);
  assert.equal(vm.runInContext('sensitivity',h.context),1.5);
});

const routeFixture=await readFile(new URL('visual-check.html',import.meta.url),'utf8');
check('reusable automated player escapes with finite stamina and active creature AI',()=>{
  const code=routeFixture.split('// AUTOPLAYER_BEGIN')[1].split('// AUTOPLAYER_END')[0];
  const RoutePlayer=vm.runInNewContext(code+'\nRoutePlayer',{WORLD,findPath,updateGame,interact,drainEvents,Math,Number});
  const game=createGame();game.flashlight=false;for(const f of game.objects.filter(o=>o.type==='fuse'))Object.assign(f,f.candidates[0],{candidateIndex:0});const bot=new RoutePlayer(game);
  while(bot.result==='RUNNING'){
    bot.tick();assert.ok(game.stamina>=0&&game.stamina<=100);
  }
  assert.equal(bot.result,'PASS');assert.equal(game.phase,'won');assert.equal(game.fuses,3);
  assert.ok(game.elapsed>20);
  console.log(`Escape: ${game.elapsed.toFixed(2)} simulated seconds, ${(game.elapsed-20).toFixed(2)} seconds with active AI.`);
});

console.log(`${checks} independent reporter checks passed. Mock controls/render sampling are not live browser or perceptual acceptance.`);
