import { WORLD } from './world.js';
import { createGame, updateGame, interact, reloadBattery, getTarget, drainEvents } from './simulation.js';
import { StationRenderer } from './renderer.js';
import { HorrorAudio } from './audio.js';
import { applyLook } from './camera.js';

const $ = id => document.getElementById(id);
const canvas = $('scene');
const renderer = new StationRenderer(canvas);
const audio = new HorrorAudio();
const keys = new Set();
const coarse = matchMedia('(pointer: coarse)').matches;
let touchMode = coarse;
let game = createGame();
let screen = 'menu';
let lastAttemptLayout=null;
try{const value=Number(localStorage.getItem('lrt-last-layout'));if(Number.isInteger(value))lastAttemptLayout=value;}catch{}
let muted = false;
let sensitivity = 1;
let fieldOfView = 100;
let graphics = 'auto';
let dragging = false;
let lastMouse = null;
let dragPointerId = null;
let mouseClientX=null,mouseClientY=null;
let lockedMouseTime=null;
let mouseDeltaLimit=4096;
refreshMouseDeltaLimit();
const resetTouchPads = new Set();
let resourceBattery=100,resourceStamina=100,batteryUntil=0,staminaUntil=0;
let objectiveKey='',objectiveUntil=0;
let noticeUntil = 0;
let fallbackUntil = 0;
let endingAt = 0;
let previousTime = performance.now();
let renderTime = 0;
let renderDirty = true;
let introElapsed = 0;
let introShot = -1;
let introPaused = false;
let introCompleted = false;
try { introCompleted = localStorage.getItem('lrt-intro-completed') === 'true'; } catch {}
let captionUntil = 0;
const introGame = createGame();
const INTRO_SHOTS = [
  {duration:5,tag:'CIVIL MAINTENANCE / CURFEW EXEMPTION',title:'02:17. The city is under curfew.',text:'You are a maintenance worker with a night permit and one work order: restore power to Platform 01. The station has been erased from every public map.',camera:{x:14.5,y:24.5,yaw:-Math.PI/2,pitch:.02}},
  {duration:5,tag:'PLATFORM 01 / EVACUATION SERVICE',title:'The last train never left.',text:'This was meant to be an evacuation stop. The carriages are empty. Numbered luggage waits on the platform. Beyond the stranded train, the tunnel disappears into darkness.',camera:{x:7.5,y:26.8,yaw:2.03,pitch:.015}},
  {duration:5,tag:'ATTENDANT BOOTH / DOOR SEALED',title:'Someone tried to warn you.',text:'Behind the locked booth, the attendant lies murdered. His radio gives only static. Beside him, a handwritten notice lists three missing fuses and marks the generator room.',radio:true,camera:{x:9.6,y:21.25,yaw:-Math.PI/2-.04,pitch:-.08}},
  {duration:5,tag:'EMERGENCY CIRCUIT / NORTH MAINTENANCE',title:'Three fuses. One way out.',text:'Find the fuses in the staff room, signal control and platform service bay. Install the three fuses, then pull the generator lever. Return to the booth for the red evidence pouch. Take the cassette to the north civil-defence exit.',camera:{x:26.4,y:4.1,yaw:-1.08,pitch:-.07}},
  {duration:5,tag:'CONTAINMENT CIRCUIT / STATION SEALED',title:'They sealed something down here.',text:'Something still moves in the tunnels. The emergency circuit powers both the exit and the containment locks. Restoring it opens the evidence compartment—and releases what the authorities sealed underground. Recover the booth cassette before escaping north.',camera:{x:10.8,y:23.4,yaw:-2.55,pitch:0}},
];
const INTRO_DURATION=INTRO_SHOTS.reduce((seconds,shot)=>seconds+shot.duration,0);
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
audio.onCaption = (text,seconds=7) => { $('audio-caption').textContent=text;captionUntil=performance.now()+seconds*1000; };
renderer.onAssetReady=()=>{renderDirty=true;};
renderer.loadCreature();
document.fonts?.load('25px "Station Hand"').then(()=>{renderer.refreshNoteSurfaces?.();renderDirty=true;}).catch(()=>{});
let touchMove = {forward:0,strafe:0};
let touchSprint = false;
let joystickNeedsRelease=false;
let controlsSeen=false;
try{controlsSeen=localStorage.getItem("lrt-controls-completed")==="true";}catch{}
let hintUntil=0;
let touchCrouch = false;
let hudTime = 0;
let pointerAttempt = false;
let menuGame = createGame();
menuGame.player = {...WORLD.spawn,pitch:.02};
document.body.dataset.screen = screen;
document.body.dataset.touch=String(touchMode);

// Settings sliders: range, and how the value reads beside the label.
const percent=value=>`${Math.round(value*100)}%`;
const SLIDERS={
  fov:[60,110,value=>`${value}°`],
  volume:[0,1,percent],'ambience-volume':[0,1,percent],'effects-volume':[0,1,percent],
  sensitivity:[.6,2,value=>`${value.toFixed(1)}×`],
};
function refreshSlider(id){
  const input=$(id),[min,max,read]=SLIDERS[id],value=Number(input.value);
  $(`${id}-value`).textContent=read(value);
  input.style.backgroundSize=`${(value-min)/(max-min)*100}% 4px,100% 4px`;
}

try {
  const saved = JSON.parse(localStorage.getItem('lrt-settings') || '{}');
  sensitivity = Number.isFinite(saved.sensitivity) ? Math.max(.6,Math.min(2,saved.sensitivity)) : 1;
  muted = saved.muted === true;
  fieldOfView=Number.isFinite(saved.fov)?Math.max(60,Math.min(110,Math.round(saved.fov))):100;
  graphics=saved.graphics==='low'?'low':'auto';
  $('sensitivity').value = sensitivity;
  $('volume').value = Number.isFinite(saved.volume) ? Math.max(0,Math.min(1,saved.volume)) : .5;
  for(const id of ['ambience-volume','effects-volume'])$(id).value=Number.isFinite(saved[id])?Math.max(0,Math.min(1,saved[id])):1;
} catch { /* Private browsing may deny persistent storage. */ }
refreshFov();
for(const id in SLIDERS)refreshSlider(id);
$('graphics').value=graphics;
renderer.setGraphics?.(graphics);
audio.setVolume(Number($('volume').value));
audio.setMix(Number($('ambience-volume').value),Number($('effects-volume').value));
audio.setMuted(muted);
refreshMute();

function saveSettings() {
  try {localStorage.setItem('lrt-settings',JSON.stringify({sensitivity,muted,fov:fieldOfView,graphics,volume:Number($('volume').value),'ambience-volume':Number($('ambience-volume').value),'effects-volume':Number($('effects-volume').value)}));} catch {}
}
function refreshFov() {
  renderer.setFov(fieldOfView);
  renderDirty=true;
  $('fov').value=fieldOfView;
  refreshSlider('fov');
  $('fov').setAttribute('aria-valuetext',`${fieldOfView} degrees`);
}
function refreshMute() {
  $('mute-button').textContent = muted ? 'SOUND OFF' : 'SOUND ON';
  $('mute-button').setAttribute('aria-pressed',String(muted));
}
function notify(text,seconds=4) {
  $('notification').textContent = text;document.body.dataset.noticeVisible='true';
  noticeUntil = performance.now() + seconds*1000;
}
function updatePlayerTip(){
  if(noticeUntil&&performance.now()<noticeUntil)return;
  noticeUntil=0;document.body.dataset.noticeVisible='false';
  const text=game.hiding
    ? touchMode?'Watch through the slats. Tap LEAVE when it is gone.':'Watch through the slats. Press E to leave when it is gone.'
    :game.tape
    ? 'Evidence secured. Reach the north exit.'
    :game.power?'Recover the tape at the ticket booth.'
    :game.installed?'Three fuses installed. Pull the generator lever.'
    : game.fuses===3
      ? 'Find GENERATOR ROOM in north maintenance. Install the three fuses.'
      : game.readNotes.has('note-booth')||game.readNotes.has('note-reception')
        ? 'Follow the signs: STAFF ROOM, SIGNAL CONTROL, PLATFORM SERVICE BAY.'
        : 'Read the maintenance notice at the TICKETS booth. Nearby notes show READ.';
  if($('notification').textContent!==text)$('notification').textContent=text;
  document.body.dataset.tipRepeats=String(text.includes(currentObjective().replace(/\.$/,'')));
}
function showScreen(value) {
  screen = value;
  renderDirty=true;
  document.body.dataset.screen = value;
  $('menu').hidden = value !== 'menu';
  $('intro').hidden = value !== 'intro';
  $('hud').hidden = !['playing','pause','confirm-menu','note','ending'].includes(value);
  $('pause').hidden = value !== 'pause';
  $('note').hidden = value !== 'note';
  $('ending').hidden = value !== 'ending';
  $('confirm-menu').hidden = value !== 'confirm-menu';
  $('crosshair').hidden = value !== 'playing';
  $('prompt').hidden = true;
  $('control-hints').hidden=value!=='playing'||!hintUntil;
  clearControls();
  audio.setPaused(['pause','confirm-menu','note'].includes(value));
  if(value==='pause')updateProgress();
  if(value!=='playing'&&value!=='intro'){$('audio-caption').textContent='';captionUntil=0;audio.silenceSpeech?.();}
}
function clearControls() {
  keys.clear(); touchMove = {forward:0,strafe:0}; touchSprint = false; touchCrouch = false;
  endMouseDrag();pointerAttempt=false;
  lockedMouseTime=null;mouseClientX=null;mouseClientY=null;
  for(const reset of resetTouchPads)reset();
  $('touch-crouch').setAttribute('aria-pressed','false');

}
function pointerFallback() {
  if (screen !== 'playing' || touchMode) return;
  $('fallback').textContent = 'Drag to look · Arrow keys turn · Esc pauses';
  $('fallback').hidden = false;
  fallbackUntil = performance.now() + 8500;
}
function captureMouse() {
  if(screen!=='playing'||game.phase!=='playing'||document.pointerLockElement===canvas||pointerAttempt)return;
  if (touchMode || !canvas.requestPointerLock) {pointerFallback();return;}
  pointerAttempt = true;
  try {
    const result = canvas.requestPointerLock();
    if (result?.catch) result.catch(() => {pointerAttempt=false;pointerFallback();});
  } catch { pointerAttempt=false;pointerFallback(); }
}
function releaseMouse() {
  if (document.pointerLockElement) document.exitPointerLock?.();
}
function startGame() {
  do{game=createGame();}while(game.layout===lastAttemptLayout);lastAttemptLayout=game.layout;
  try{localStorage.setItem('lrt-last-layout',String(game.layout));}catch{}
  game.mobile=touchMode;
  endingAt = 0; noticeUntil = 0; hudTime = 0;hintUntil=0;document.body.dataset.noticeVisible='false';
  $('notification').textContent = '';
  audio.resetStory?.();
  introElapsed=0;introShot=0;introPaused=false;
  showScreen('intro');releaseMouse();
  renderer.setFov(70);
  $('intro-pause').textContent='PAUSE';
  $('intro-pause').setAttribute('aria-pressed','false');
  $('intro-skip').hidden=!introCompleted;
  $('intro-skip').disabled=!introCompleted;
  updateIntro(0);
  audio.start();
  previousTime=performance.now();
  (introCompleted?$('intro-skip'):$('intro-pause')).focus();
}
function beginGameplay() {
  if(screen!=='intro'||!introCompleted)return;
  audio.setPaused(false);
  audio.silenceSpeech?.();
  $('audio-caption').textContent='';captionUntil=0;
  showScreen('playing');
  renderer.setFov(fieldOfView);
  previousTime=performance.now();
  captureMouse();
  objectiveKey='';
  updateHUD();
  updatePlayerTip();
  if(!controlsSeen){
    $('control-hints').textContent=touchMode?'Left thumb moves; push to the outer edge to sprint. Right thumb looks. Pause shows your objective.':'WASD move · Mouse look · Shift sprint · C crouch · F light · R reload · E use · Esc pause';
    $('control-hints').hidden=false;hintUntil=game.elapsed+9;
  }
}
function setIntroPaused(value){
  if(screen!=='intro')return;
  introPaused=value;audio.setPaused(value);
  $('intro-pause').textContent=value?'RESUME':'PAUSE';
  $('intro-pause').setAttribute('aria-pressed',String(value));
  previousTime=performance.now();
}
function updateIntro(dt){
  if(introPaused)return;
  const start=INTRO_SHOTS.slice(0,introShot).reduce((sum,shot)=>sum+shot.duration,0);
  const shot=INTRO_SHOTS[introShot];
  introElapsed=Math.min(start+shot.duration,introElapsed+dt);
  const progress=(introElapsed-start)/shot.duration;
  if($('intro-title').textContent!==shot.title){
    $('intro-tag').textContent=shot.tag;$('intro-title').textContent=shot.title;$('intro-text').textContent=shot.text;
    $('intro-counter').textContent=`${String(introShot+1).padStart(2,'0')} / ${String(INTRO_SHOTS.length).padStart(2,'0')}`;
    if(shot.radio)audio.playBoothRadio?.();
  }
  $('intro-next').disabled=progress<1;
  $('intro-next').textContent=progress<1?`NEXT (${Math.ceil(shot.duration*(1-progress))}s)`:introShot===INTRO_SHOTS.length-1?'ENTER STATION':'NEXT';
  // The preview framing is rendered by the game itself. A small eased pan
  // stays at the verified camera position and stops when the film is paused.
  const pan=reducedMotion?0:(progress*progress*(3-2*progress)-.5)*.035;
  introGame.player={...shot.camera,yaw:shot.camera.yaw+pan};
  introGame.elapsed=0;
  $('intro-fade').style.opacity=String(Math.max(0,1-progress*shot.duration/.65));
  $('intro-progress').style.width=`${introElapsed/INTRO_DURATION*100}%`;
}
function nextIntroPage(){
  if(screen!=='intro'||introPaused)return;
  const end=INTRO_SHOTS.slice(0,introShot+1).reduce((sum,shot)=>sum+shot.duration,0);
  if(introElapsed<end)return;
  if(introShot===INTRO_SHOTS.length-1){
    introCompleted=true;
    try {localStorage.setItem('lrt-intro-completed','true');} catch {}
    beginGameplay();
  }else{
    introShot++;
    updateIntro(0);
    renderDirty=true;
  }
}
function pause() {
  if (screen !== 'playing') return;
  showScreen('pause'); releaseMouse(); $('resume-button').focus();
}
function requestMainMenu() {
  if(screen!=='pause')return;
  showScreen('confirm-menu');
  $('cancel-menu').focus();
}
function cancelMainMenu() {
  if(screen!=='confirm-menu')return;
  showScreen('pause');
  $('pause-menu-button').focus();
}
function returnToMainMenu() {
  if(!['confirm-menu','ending'].includes(screen))return;
  endingAt=0;noticeUntil=0;fallbackUntil=0;captionUntil=0;
  game=createGame();
  introElapsed=0;introShot=0;introPaused=false;
  audio.resetStory?.();audio.silenceSpeech?.();
  showScreen('menu');releaseMouse();
  renderer.setFov(fieldOfView);
  $('fallback').hidden=true;
  $('notification').textContent='';
  $('chase-overlay').style.opacity='0';canvas.style.transform='none';
  previousTime=performance.now();
  $('start-button').focus();
}
function resume() {
  if (screen !== 'pause' && screen !== 'note') return;
  audio.silenceSpeech?.();
  showScreen('playing'); audio.start(); captureMouse();
  previousTime = performance.now();
}
function reload(){
  if(screen!=='playing'||game.phase!=='playing')return;
  reloadBattery(game);handleEvents();updateHUD();
}
function toggleLight() {
  if (screen !== 'playing'||game.phase!=='playing') return;
  if (game.hiding) {notify('Your flashlight stays off in the locker.',3);return;}
  if (!game.flashlight && game.battery < 2) {notify('Battery recovering. Keep the flashlight off.',3);return;}
  game.flashlight = !game.flashlight; audio.play('light'); updateHUD();
}
function openNote(event) {
  $('note-title').textContent = event.title || 'Station log';
  const escape=text=>text.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  $('note-body').innerHTML = (event.text||'').split(/\n\n/).map(text=>`<p>${escape(text)}</p>`).join('');
  showScreen('note'); releaseMouse(); $('note-body').scrollTop=0; showNoteMore(); $('close-note').focus();
}
// Long notes scroll inside the paper; the footer says so until the end shows.
function showNoteMore(){
  const body=$('note-body'),more=body.scrollHeight-body.clientHeight-body.scrollTop>24;
  $('note-more').textContent=more?'SCROLL DOWN FOR MORE':'DO NOT REMOVE FROM STATION';
}
function finish() {
  const won = game.phase === 'won';
  $('ending-eyebrow').textContent = won ? 'EMERGENCY CIRCUIT RESTORED' : 'FIELD RECORDING LOST';
  $('ending-title').textContent = won ? 'You made it out.' : 'You were not alone.';
  const mins = Math.floor(game.elapsed / 60), secs = Math.floor(game.elapsed % 60).toString().padStart(2,'0');
  $('ending-text').textContent = won
    ? `The civil-defence gate opens onto cold rain.\nBehind you, the containment doors begin to open.\n\nEvidence secured · Three fuses recovered · Escaped in ${mins}:${secs}`
    : `It heard you before you heard it.\nBreak line of sight, then hide in a locker.\nNo locker? Light off, crouch, stay still.\n\nFuses recovered: ${game.fuses} / 3\nTape ${game.tape?'recovered':'not recovered'} · Escape incomplete`;
  showScreen('ending'); releaseMouse(); $('ending-restart').focus();
}
function handleEvents() {
  for (const event of drainEvents(game)) {
    if (event.type === 'note') {audio.play('note');openNote(event);}
    else if (event.type === 'dead' || event.type === 'death') {
      audio.play('death'); endingAt = performance.now() + 1050; clearControls(); releaseMouse();
    } else if (event.type === 'won') {audio.play('won');finish();}
    else if (event.type === 'ambience') {audio.play('whisper');}
    else if (event.type === 'danger') {audio.play('whisper');notify('Break line of sight, then hide in a locker. Or switch off the flashlight, crouch and stay quiet.',8);}
    else if (event.type === 'exhausted') {joystickNeedsRelease=true;resetTouchSprint();notify('Recover stamina',2.5);}
    else {audio.play(event.type);if(event.text)notify(event.text,event.type==='power'?8:4.5);}
  }
}
function currentObjective(){
  return game.tape?'Evidence secured. Reach the north exit.':game.power?'Recover the tape at the ticket booth':game.installed?'Pull the generator lever':game.fuses===3?'Install the three fuses in north maintenance':'Recover the station’s three fuses';
}
function updateProgress(){
  $('pause-objective').textContent=currentObjective();
  const steps=[[game.fuses===3,`Collect three fuses (${game.fuses}/3)`],[game.installed,'Install fuses'],[game.power,'Pull generator lever'],[game.tape,'Recover booth tape'],[game.phase==='won','Reach north exit']];
  const current=steps.findIndex(([done])=>!done);
  $('pause-progress').innerHTML=steps.map(([done,text],i)=>`<li data-state="${done?'done':i===current?'now':'later'}">${text}<span class="visually-hidden">${done?', done':i===current?', current':', not started'}</span></li>`).join('');
}
// The touch button names what it will do; anything unusual stays USE.
function touchVerb(target){
  if(target?.type==='locker')return game.hiding?'LEAVE':'HIDE';
  if(target?.type==='note')return target.audioText?'LISTEN':'READ';
  if(['fuse','battery','tape'].includes(target?.type))return 'TAKE';
  if(target?.type==='lever'&&!game.power)return 'PULL';
  return target?.type==='exit'&&game.tape?'ESCAPE':'USE';
}
function updateHUD() {
  $('objective').textContent=currentObjective();
  const room = game.player.x >= 13 && game.player.x <= 16 && game.player.y > 3 ? 'MAIN CONCOURSE'
    : WORLD.rooms.reduce((nearest,current)=>Math.hypot(current.x-game.player.x,current.y-game.player.y)<Math.hypot(nearest.x-game.player.x,nearest.y-game.player.y)?current:nearest).name;
  document.querySelector('.hud-brand-sub').textContent = room;
  $('fuse-count').textContent = `FUSES   ${game.fuses} / 3`;
  $('battery-value').textContent = `${Math.ceil(game.battery)}%${game.flashlight ? '' : ' · OFF'}`;
  const batteryLow=game.battery<20,reloadReady=batteryLow&&game.spareBatteries>0;
  $('spare-batteries').textContent = `SPARES ${game.spareBatteries}${reloadReady&&!touchMode?' · PRESS R':''}`;
  $('spare-batteries').dataset.ready=String(reloadReady);
  document.body.dataset.batteryLow=String(batteryLow);
  $('touch-reload').dataset.state=reloadReady?'ready':game.spareBatteries?'':'empty';
  $('battery-fill').style.width = `${game.battery}%`;
  $('stamina-fill').style.width = `${game.stamina}%`;
  $('stamina-meter').setAttribute('aria-valuenow',String(Math.round(game.stamina)));
  $('stamina-meter').dataset.exhausted=String(game.sprintExhausted);
  $('stamina-value').textContent=game.sprintExhausted&&game.stamina<25?'RECOVER':`${Math.ceil(game.stamina)}%`;
  $('battery-fill').style.backgroundColor = batteryLow ? '#dd8f6b' : '';
  const seconds = 2*3600 + 17*60 + Math.floor(game.elapsed);
  $('clock').textContent = [Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60].map(n=>n.toString().padStart(2,'0')).join(':');
  const now=performance.now(),progress=`${game.fuses}/${game.installed}/${game.power}/${game.tape}`;
  if(progress!==objectiveKey){objectiveKey=progress;objectiveUntil=now+5000;}
  if(game.battery!==resourceBattery){batteryUntil=now+3000;resourceBattery=game.battery;}
  if(game.stamina!==resourceStamina){staminaUntil=now+3000;resourceStamina=game.stamina;}
  document.body.dataset.batteryVisible=String(now<batteryUntil||batteryLow);
  document.body.dataset.staminaVisible=String(now<staminaUntil||game.stamina<25||game.sprintExhausted);
  document.body.dataset.objectiveVisible=String(now<objectiveUntil||game.power&&!game.tape);
  refreshRunIndicator();
  $('touch-light').setAttribute('aria-pressed',String(game.flashlight));
  const target = screen === 'playing' ? getTarget(game) : null;
  $('touch-interact').hidden=!target;
  $('touch-interact').textContent=touchVerb(target);
  if (target) {
    const action = {fuse:'Recover',battery:'Collect',tape:'Secure evidence',note:target.audioText?'Listen':'Read',generator:game.installed?'Inspect':'Install fuses',lever:game.power?'Inspect':'Pull lever',exit:game.tape?'Escape':'Inspect',locker:game.hiding?'Leave':'Hide',lure:target.action}[target.type];
    $('prompt').textContent = `${touchMode?'':'[ E ]  '}${action} · ${target.name}`; $('prompt').hidden = false;
    $('crosshair').classList.add('active');
  } else {$('prompt').hidden = true;$('crosshair').classList.remove('active');}
}

$('start-button').addEventListener('click',startGame);
$('intro-skip').addEventListener('click',beginGameplay);
$('intro-next').addEventListener('click',nextIntroPage);
$('intro-pause').addEventListener('click',()=>setIntroPaused(!introPaused));
$('resume-button').addEventListener('click',resume);
$('restart-button').addEventListener('click',startGame);
$('ending-restart').addEventListener('click',startGame);
$('pause-menu-button').addEventListener('click',requestMainMenu);
$('cancel-menu').addEventListener('click',cancelMainMenu);
$('confirm-menu-button').addEventListener('click',returnToMainMenu);
$('ending-menu-button').addEventListener('click',returnToMainMenu);
$('close-note').addEventListener('click',resume);
$('note-body').addEventListener('scroll',showNoteMore,{passive:true});
$('mute-button').addEventListener('click',()=>{muted=!muted;audio.setMuted(muted);refreshMute();saveSettings();});
function standaloneDisplay(){return window.navigator?.standalone===true||window.matchMedia?.('(display-mode: standalone)').matches===true;}
function fullscreenElement(){return document.fullscreenElement||document.webkitFullscreenElement;}
function fullscreenRequest(){return document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen;}
function syncFullscreen(){
  const active=Boolean(fullscreenElement()),app=standaloneDisplay(),supported=Boolean(fullscreenRequest());
  for(const id of ['fullscreen-button','pause-fullscreen','mobile-fullscreen-play']){
    const button=$(id);
    button.textContent=app?'APP MODE':active?'EXIT FULLSCREEN':!supported?'HOW TO PLAY FULLSCREEN':id==='mobile-fullscreen-play'?'PLAY FULLSCREEN':'ENTER FULLSCREEN';
    button.setAttribute('aria-pressed',String(active||app));
    button.disabled=app;
  }
}
async function toggleFullscreen(){
  clearControls();
  if(standaloneDisplay()){syncFullscreen();return;}
  const request=fullscreenRequest();
  if(!fullscreenElement()&&!request){$('fullscreen-help').hidden=false;syncFullscreen();return;}
  try{
    if(fullscreenElement()){
      const exit=document.exitFullscreen||document.webkitExitFullscreen;
      await exit.call(document);
    }else{
      await request.call(document.documentElement);
      if(touchMode)try{await window.screen?.orientation?.lock?.('landscape');}catch{}
    }
    $('display-status').textContent='';
  }catch{
    $('display-status').textContent='Fullscreen request denied. Try again from this browser tab.';
    setTimeout(()=>{$('display-status').textContent='';},5000);
  }
  syncFullscreen();
}
$('fullscreen-help-close').addEventListener('click',()=>{$('fullscreen-help').hidden=true;});
$('fullscreen-button').addEventListener('click',toggleFullscreen);
$('pause-fullscreen').addEventListener('click',toggleFullscreen);
$('mobile-fullscreen-play').addEventListener('click',()=>{toggleFullscreen();startGame();});
for(const event of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(event,()=>{clearControls();syncFullscreen();renderer.resize();renderDirty=true;});
syncFullscreen();
let resettingScreen=false;
async function resetMobileScreen(){
  if(resettingScreen||screen!=='pause')return;
  resettingScreen=true;clearControls();
  const viewport=$('game-viewport'),original=viewport.content;
  $('reset-screen').disabled=true;
  // Briefly clamp browser zoom, then restore the normal viewport policy.
  viewport.content='width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover';
  await new Promise(resolve=>setTimeout(resolve,300));
  viewport.content=original;
  window.scrollTo?.(0,0);
  refreshMouseDeltaLimit();renderer.resize();renderDirty=true;
  $('reset-screen').disabled=false;resettingScreen=false;
  const stillZoomed=(window.visualViewport?.scale||1)>1.05;
  $('display-status').textContent=stillZoomed?'This browser kept its zoom. Pinch inward with two fingers to zoom out.':'Screen reset.';
  setTimeout(()=>{$('display-status').textContent='';},5000);
}
$('reset-screen').addEventListener('click',resetMobileScreen);
$('sensitivity').addEventListener('input',e=>{
  const value=Number(e.target.value);sensitivity=Number.isFinite(value)?Math.max(.6,Math.min(2,value)):1;
  e.target.value=sensitivity;refreshSlider('sensitivity');saveSettings();
});
$('fov').addEventListener('input',e=>{const value=Number(e.target.value);fieldOfView=Number.isFinite(value)?Math.max(60,Math.min(110,Math.round(value))):100;refreshFov();saveSettings();});
$('volume').addEventListener('input',e=>{audio.setVolume(Number(e.target.value));refreshSlider('volume');saveSettings();});
for(const id of ['ambience-volume','effects-volume'])$(id).addEventListener('input',()=>{audio.setMix(Number($('ambience-volume').value),Number($('effects-volume').value));refreshSlider(id);saveSettings();});
$('graphics').addEventListener('change',e=>{
  graphics=e.target.value==='low'?'low':'auto';e.target.value=graphics;
  renderer.setGraphics?.(graphics);renderDirty=true;saveSettings();
});

window.addEventListener('keydown',e=>{
  const code = e.code;
  if(screen==='confirm-menu'){
    if(code==='Escape'&&!e.repeat){e.preventDefault();cancelMainMenu();}
    else if(code==='Tab'){
      e.preventDefault();
      (document.activeElement===$('cancel-menu')?$('confirm-menu-button'):$('cancel-menu')).focus();
    }
    return;
  }
  if(screen==='intro'){
    if(!e.repeat&&code==='Escape')setIntroPaused(!introPaused);
    else if(!e.repeat&&code==='Enter'&&e.target?.tagName!=='BUTTON')beginGameplay();
    if(['Escape','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(code)||code==='Space'&&e.target?.tagName!=='BUTTON')e.preventDefault();
    return;
  }
  if (code === 'Escape') {
    if(e.repeat){e.preventDefault();return;}
    if(screen==='confirm-menu')cancelMainMenu();
    else if(screen==='playing')pause(); else if(screen==='pause'||screen==='note')resume();
    e.preventDefault();return;
  }
  if (screen==='note' && (code==='KeyE'||code==='Enter') && !e.repeat) {e.preventDefault();resume();return;}
  if (screen==='note' && ['ArrowDown','ArrowUp','PageDown','PageUp'].includes(code)) {
    e.preventDefault();$('note-body').scrollTop+=(code.endsWith('Down')?1:-1)*(code.startsWith('Page')?240:60);return;
  }
  if (screen!=='playing'||game.phase!=='playing') return;
  if (['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Tab'].includes(code)) e.preventDefault();
  keys.add(code);
  if (!e.repeat && code==='KeyE') {interact(game);handleEvents();updateHUD();}
  if (!e.repeat && code==='KeyF') toggleLight();
  if (!e.repeat && code==='KeyR') reload();
});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',()=>{audio.silenceSpeech?.();if(screen==='playing')pause();else if(screen==='intro')setIntroPaused(true);});
document.addEventListener('visibilitychange',()=>{if(document.hidden){audio.silenceSpeech?.();if(screen==='playing')pause();else if(screen==='intro')setIntroPaused(true);}previousTime=performance.now();});
document.addEventListener('pointerlockchange',()=>{
  endMouseDrag();lockedMouseTime=null;
  if(document.pointerLockElement===canvas){
    pointerAttempt=false;
    // Acquisition can finish after Escape, blur, or opening a note. Keep that
    // late result from trapping the cursor in an inactive screen.
    if(screen!=='playing'||game.phase!=='playing'){releaseMouse();return;}
    $('fallback').hidden=true;
  }
  else if(screen==='playing'&&game.phase==='playing'&&!pointerAttempt)pause();
});
document.addEventListener('pointerlockerror',()=>{pointerAttempt=false;pointerFallback();});
function look(dx,dy) {
  if(screen!=='playing'||game.phase!=='playing'||game.hiding)return; // the view through a locker door is fixed
  applyLook(game.player,dx,dy,sensitivity);
}
function mouseLook(dx,dy,limit=mouseDeltaLimit){
  if(!Number.isFinite(dx)||!Number.isFinite(dy)||Math.max(Math.abs(dx),Math.abs(dy))>limit)return;
  look(dx,dy);
}
function refreshMouseDeltaLimit(){
  // Layout reads belong to resize, never to thousands of mouse packets/sec.
  const viewport=Math.max(canvas.clientWidth||0,canvas.clientHeight||0,window.innerWidth||0,window.innerHeight||0)||1024;
  mouseDeltaLimit=viewport*2;
}
function endMouseDrag(){dragging=false;lastMouse=null;dragPointerId=null;}
document.addEventListener('mousemove',e=>{
  const hasPosition=Number.isFinite(e.clientX)&&Number.isFinite(e.clientY);
  // Locked mouse coordinates should stay fixed. Browser recentering/capture
  // transitions can report the cursor warp as movement: rebase without turning.
  const warped=document.pointerLockElement===canvas&&hasPosition&&mouseClientX!==null&&
    Math.max(Math.abs(e.clientX-mouseClientX),Math.abs(e.clientY-mouseClientY))>1;
  if(hasPosition){mouseClientX=e.clientX;mouseClientY=e.clientY;}
  if(screen!=='playing'||game.phase!=='playing')return;
  if(document.pointerLockElement===canvas){
    const now=Number.isFinite(e.timeStamp)?e.timeStamp:performance.now();
    const elapsed=lockedMouseTime===null?null:now-lockedMouseTime;
    lockedMouseTime=now;
    // Rebase capture/clock transitions before accepting relative movement.
    if(warped||elapsed===null||elapsed<0)return;
    // shortcut: a generous timed envelope rejects isolated cursor spikes;
    // recalibrate against hardware traces if extreme-DPI flicks exceed it.
    mouseLook(e.movementX,e.movementY,Math.min(mouseDeltaLimit,128+48*Math.min(elapsed,50)));
  }
  else if(dragging){
    if(e.buttons===0){endMouseDrag();return;}
    if(lastMouse)mouseLook(e.clientX-lastMouse.x,e.clientY-lastMouse.y);
    if(lastMouse){lastMouse.x=e.clientX;lastMouse.y=e.clientY;}
    else lastMouse={x:e.clientX,y:e.clientY};
  }
},{passive:true});
canvas.addEventListener('pointerdown',e=>{
  if(screen!=='playing'||game.phase!=='playing'||e.pointerType==='touch'||(e.button!==undefined&&e.button!==0))return;
  if(!coarse){touchMode=false;document.body.dataset.touch='false';}
  if(Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)){mouseClientX=e.clientX;mouseClientY=e.clientY;}
  if(document.pointerLockElement===canvas)return;
  e.preventDefault();dragging=true;dragPointerId=e.pointerId;lastMouse={x:e.clientX,y:e.clientY};
  if(Number.isFinite(e.pointerId))canvas.setPointerCapture?.(e.pointerId);
  if(document.pointerLockElement!==canvas)captureMouse();
});
const finishMouseDrag=e=>{if(dragPointerId==null||e.pointerId===undefined||e.pointerId===dragPointerId)endMouseDrag();};
window.addEventListener('pointerup',finishMouseDrag);
canvas.addEventListener('pointercancel',finishMouseDrag);
canvas.addEventListener('lostpointercapture',finishMouseDrag);
window.addEventListener('resize',()=>{clearControls();refreshMouseDeltaLimit();renderer.resize();renderDirty=true;});
window.addEventListener('orientationchange',clearControls);
window.addEventListener('pagehide',clearControls);
window.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch'){touchMode=true;game.mobile=true;document.body.dataset.touch='true';}
},{passive:true});

function touchPad(id,isLook) {
  const pad=$(id);let active=null,origin={x:0,y:0},last={x:0,y:0},radius=52.8;
  const moveTo=(x,y)=>{
    const dx=x-origin.x,dy=y-origin.y,distance=Math.hypot(dx,dy);
    const extent=Math.min(1,distance/radius);
    const amount=Math.max(0,(extent-.12)/.88);
    touchMove={forward:distance?-dy/distance*amount:0,strafe:distance?dx/distance*amount:0};
    $('touch-move-thumb').style.transform=`translate(${distance?dx/distance*extent*radius:0}px,${distance?dy/distance*extent*radius:0}px)`;
    if(extent<.9)joystickNeedsRelease=false;
    touchSprint=!joystickNeedsRelease&&extent>=.9&&!touchCrouch&&(!game.sprintExhausted||game.stamina>=25);

  };
  pad.addEventListener('pointerdown',e=>{
    if(screen!=='playing'||game.phase!=='playing'||active!==null||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return;
    e.preventDefault();active=e.pointerId;last={x:e.clientX,y:e.clientY};
    if(!isLook){
      radius=52.8;
      const safe=getComputedStyle($('touch-controls'));
      const left=parseFloat(safe.paddingLeft)||0,right=parseFloat(safe.paddingRight)||0,top=parseFloat(safe.paddingTop)||0,bottom=parseFloat(safe.paddingBottom)||0;
      origin={x:e.clientX,y:e.clientY};
      const visual={x:Math.max(76.8+left,Math.min(innerWidth/2-76.8-right,e.clientX)),y:Math.max(76.8+top,Math.min(innerHeight-76.8-bottom,e.clientY))};
      $('touch-stick').style.left=`${visual.x}px`;
      $('touch-stick').style.top=`${visual.y}px`;
      pad.dataset.active='true';
      moveTo(e.clientX,e.clientY);
    }
    try{pad.setPointerCapture(active);}catch{end();}
  });
  pad.addEventListener('pointermove',e=>{
    if(active!==e.pointerId||screen!=='playing'||game.phase!=='playing'||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return;e.preventDefault();
    if(isLook){mouseLook((e.clientX-last.x)*1.8,(e.clientY-last.y)*1.8);last={x:e.clientX,y:e.clientY};}
    else moveTo(e.clientX,e.clientY);
  });
  const end=()=>{
    const previous=active;active=null;
    if(!isLook){joystickNeedsRelease=false;pad.dataset.active='false';touchMove={forward:0,strafe:0};$('touch-move-thumb').style.transform='translate(0px,0px)';resetTouchSprint();}
    if(previous!==null)try{pad.releasePointerCapture?.(previous);}catch{}
  };
  resetTouchPads.add(end);
  for(const event of ['pointerup','pointercancel','lostpointercapture']){
    const stop=e=>{if(active!==null&&active===e.pointerId)end();};
    pad.addEventListener(event,stop);
    if(event!=='lostpointercapture')window.addEventListener(event,stop);
  }
}
touchPad('touch-move',false);touchPad('touch-look',true);
// Touch actions fire on their own pointer, including non-primary fingers.
function touchAction(id,action){
  const button=$(id);let lastTouch=-Infinity;
  button.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch'&&e.pointerType!=='pen')return;
    e.preventDefault();lastTouch=performance.now();action();
  });
  button.addEventListener('click',e=>{
    if(e.detail!==0&&performance.now()-lastTouch<700)return;
    action();
  });
}
touchAction('touch-interact',()=>{if(screen==='playing'&&game.phase==='playing'){interact(game);handleEvents();updateHUD();}});
touchAction('touch-light',toggleLight);
touchAction('touch-pause',pause);
touchAction('touch-reload',reload);
touchAction('touch-crouch',()=>{if(screen==='playing'&&game.phase==='playing'){touchCrouch=!touchCrouch;if(touchCrouch)resetTouchSprint();$('touch-crouch').setAttribute('aria-pressed',String(touchCrouch));}});
function refreshRunIndicator(){
  $('touch-stick').dataset.sprinting=String(screen==='playing'&&game.sprinting&&!game.crouching&&!game.sprintExhausted);
  $('touch-stick').dataset.exhausted=String(game.sprintExhausted);
  $('touch-move').setAttribute('aria-label',game.sprintExhausted?'Recover stamina; release sprint edge before restarting':game.sprinting?'Sprinting':'Drag to move; push outer edge to sprint');
}
function resetTouchSprint(){touchSprint=false;refreshRunIndicator();}
resetTouchPads.add(resetTouchSprint);
$('touch-controls').addEventListener('pointercancel',resetTouchSprint);

function frame(now) {
  const frameInterval=Math.max(0,now-previousTime),dt=Math.min(.1,frameInterval/1000);previousTime=now;
  if(document.hidden){requestAnimationFrame(frame);return;}
  const wasIntro=screen==='intro';
  if(wasIntro)updateIntro(dt);
  if(screen==='playing'&&!wasIntro&&game.phase==='playing') {
    updateGame(game,dt,{
      forward:(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0)+touchMove.forward,
      strafe:(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0)+touchMove.strafe,
      turn:(keys.has('ArrowRight')?1:0)-(keys.has('ArrowLeft')?1:0),
      sprint:keys.has('ShiftLeft')||keys.has('ShiftRight')||touchSprint,
      crouch:keys.has('KeyC')||touchCrouch,
    });
    game.mobile=touchMode;
    if(hintUntil&&game.elapsed>=hintUntil){controlsSeen=true;hintUntil=0;$('control-hints').hidden=true;try{localStorage.setItem('lrt-controls-completed','true');}catch{}}
    handleEvents();
    if(touchSprint&&(!game.moving||game.crouching||game.sprintExhausted))resetTouchSprint();
  }
  if(endingAt&&now>=endingAt&&screen==='playing'){endingAt=0;finish();}
  if(screen==='playing'&&(!noticeUntil||now>=noticeUntil))updatePlayerTip();
  if(fallbackUntil&&now>fallbackUntil){$('fallback').hidden=true;fallbackUntil=0;}
  if(captionUntil&&now>captionUntil){$('audio-caption').textContent='';captionUntil=0;}
  if(now-hudTime>90){if(screen==='playing')updateHUD();hudTime=now;}
  // Keep controls at browser cadence. Spend the render budget on active play;
  // paused/note/ending views only redraw when something actually changes.
  const active=screen==='playing',animated=active||screen==='menu'||screen==='intro'&&!introPaused;
  const interval=1000/(active?Math.min(60,renderer.targetFPS||60):15);
  // Asset/resize redraw requests must not bypass the active-play frame cap.
  if((!active&&renderDirty)||((animated||renderDirty)&&now-renderTime>=interval-.5)){
    const renderStart=performance.now();
    const cinematic=screen==='intro';
    // Time zero disables the menu's idle camera sway; intro framing is driven
    // solely by updateIntro, independently of gameplay time and saved FOV.
    renderer.render(cinematic?introGame:screen==='menu'?menuGame:game,cinematic?0:screen==='menu'?now/1000:game.elapsed,{menu:screen==='menu'||cinematic});
    const renderMs=performance.now()-renderStart;
    canvas.dataset.renderMs=renderMs.toFixed(1);
    if(animated)renderer.trackFrameTime(renderMs,now,active?frameInterval:0);
    canvas.dataset.renderScale=renderer.renderScale?.toFixed(2)||'1.00';
    // Use the same half-millisecond tolerance as the eligibility check.
    // A floating-point remainder just below 33.333 otherwise repeats draws
    // on consecutive browser frames and breaks the Low mode frame cap.
    const periods=Math.floor((now-renderTime+.5)/interval);
    renderTime=periods>0?Math.min(now,renderTime+periods*interval):now;renderDirty=false;
  }
  const hidden=String(Boolean(game.hiding)&&['playing','pause','confirm-menu'].includes(screen));
  if(document.body.dataset.hiding!==hidden)document.body.dataset.hiding=hidden;
  const fear=screen==='playing'?(game.chaseIntensity||0):0;
  $('chase-overlay').style.opacity=String(fear*.72);
  canvas.style.transform=reducedMotion||fear<.001?'none':`translate(${(Math.sin(now*.031)+Math.sin(now*.053)*.4)*fear*2.5}px,${Math.sin(now*.039)*fear*1.8}px) scale(1.012)`;
  audio.update({...game,moving:screen==='playing'&&game.phase==='playing'&&game.moving,
    phase:screen==='playing'||screen==='ending'?game.phase:screen},dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

const settingsCategories=['graphics','sounds','controls'];
function selectSettingsTab(category,focus=false){
  for(const name of settingsCategories){
    const active=name===category,tab=$('tab-'+name);
    tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;
    $('panel-'+name).hidden=!active;
    if(active&&focus)tab.focus();
  }
}
for(const [index,name] of settingsCategories.entries()){
  $('tab-'+name).addEventListener('click',()=>selectSettingsTab(name));
  $('tab-'+name).addEventListener('keydown',e=>{
    const next=e.key==='ArrowRight'?(index+1)%3:e.key==='ArrowLeft'?(index+2)%3:e.key==='Home'?0:e.key==='End'?2:null;
    if(next!==null){e.preventDefault();selectSettingsTab(settingsCategories[next],true);}
  });
}
