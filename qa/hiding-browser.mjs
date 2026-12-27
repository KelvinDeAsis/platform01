// Drives the built standalone in Chrome: lockers, refusals and noise makers with
// real key presses and touches. State is positioned by a test accessor, so this
// is an integration check, not unaided human play.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const output=process.env.PLATFORM_QA_OUTPUT||'qa/evidence/hiding';mkdirSync(output,{recursive:true});
const hook=`window.__qa={get game(){return game},get screen(){return screen},get audio(){return audio},updateHUD,startGame,beginGameplay,
 at(id){const o=game.objects.find(o=>o.id===id);Object.assign(game.player,{x:o.stand.x,y:o.stand.y,pitch:0,yaw:Math.atan2(o.y-o.stand.y,o.x-o.stand.x)});updateHUD();}};`;
const html=readFileSync('Platform01.html','utf8').replace('renderer.onAssetReady=()=>',hook+'renderer.onAssetReady=()=>');
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
const report={build:'Platform01.html',scope:'Headless Chrome with a test accessor; emulated touch, no physical device or human listening.',views:{}};
async function open(viewport,mobile){
  const context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/*',route=>route.fulfill({status:200,contentType:'text/html',body:html}));
  await page.addInitScript(()=>{for(const key of ['lrt-intro-completed','lrt-controls-completed'])localStorage.setItem(key,'true');});
  await page.goto('http://127.0.0.1:4178/');await page.locator('#start-button').click();await page.locator('#intro-skip').click();
  await page.waitForTimeout(400);
  return {page,errors,context};
}
const text=(page,id)=>page.locator('#'+id).textContent();
async function scenario(name,viewport,mobile){
  const {page,errors,context}=await open(viewport,mobile),shot=label=>page.screenshot({path:`${output}/${name}-${label}.png`});
  const use=()=>mobile?page.locator('#touch-interact').tap():page.keyboard.press('KeyE');
  const place=(id,enemy={x:3.5,y:11.5})=>page.evaluate(([id,enemy])=>{const g=__qa.game;g.elapsed=30;g.battery=100;g.flashlight=true;Object.assign(g.enemy,{path:[],pathTimer:0,vx:0,vy:0,yaw:0,state:'patrol',lastSeen:null,searchTimer:0,investigateTarget:null,investigationTimer:0,...enemy});__qa.at(id);},[id,enemy]);
  assert.equal(await page.evaluate(()=>__qa.screen),'playing');
  await place('locker-concourse');await page.waitForTimeout(250);
  assert.match(await text(page,'prompt'),/Hide · Locker/);if(mobile)assert.equal(await text(page,'touch-interact'),'HIDE');
  await shot('1-prompt');await use();await page.waitForTimeout(500); // the door takes a third of a second to close
  const inside=await page.evaluate(()=>({hiding:__qa.game.hiding?.id,light:__qa.game.flashlight,overlay:getComputedStyle(document.getElementById('hide-overlay')).opacity}));
  assert.deepEqual(inside,{hiding:'locker-concourse',light:false,overlay:'1'});assert.match(await text(page,'prompt'),/Leave · Locker/);
  // The camera must not move for mouse, arrow keys or a swipe.
  const view=()=>page.evaluate(()=>[__qa.game.player.yaw,__qa.game.player.pitch]),fixed=await view();
  if(mobile)await page.evaluate(()=>{const c=document.getElementById('scene');for(const [type,x] of [['pointerdown',500],['pointermove',300],['pointerup',300]])c.dispatchEvent(new PointerEvent(type,{pointerId:7,pointerType:'touch',clientX:x*innerWidth/844,clientY:120,bubbles:true}));});
  else{await page.mouse.move(300,300);await page.mouse.move(900,500,{steps:6});await page.keyboard.down('ArrowLeft');await page.waitForTimeout(120);await page.keyboard.up('ArrowLeft');}
  await page.waitForTimeout(60);assert.deepEqual(await view(),fixed);
  await page.waitForTimeout(900);await shot('2-hidden');
  if(!mobile){await page.keyboard.press('KeyF');assert.match(await text(page,'notification'),/stays off/);await page.keyboard.down('KeyW');await page.waitForTimeout(300);await page.keyboard.up('KeyW');}
  await page.evaluate(()=>Object.assign(__qa.game.enemy,{x:10.5,y:23.2,yaw:Math.PI/2,path:[],pathTimer:0,vx:0,vy:0}));await page.waitForTimeout(200);await shot('3-creature-outside');
  await page.evaluate(()=>Object.assign(__qa.game.enemy,{x:10.7,y:24.6,yaw:Math.PI/2,path:[],pathTimer:0,vx:0,vy:0}));
  await use();await page.waitForTimeout(150);
  assert.match(await text(page,'notification'),/right outside/);assert.equal(await page.evaluate(()=>__qa.game.phase),'playing');assert.ok(await page.evaluate(()=>__qa.game.hiding));
  await shot('4-door');
  await page.evaluate(()=>Object.assign(__qa.game.enemy,{x:3.5,y:11.5,path:[],pathTimer:0}));await use();await page.waitForTimeout(350);
  assert.equal(await page.evaluate(()=>__qa.game.hiding),null);assert.equal(await page.evaluate(()=>getComputedStyle(document.getElementById('hide-overlay')).visibility),'hidden');
  await place('locker-signal-east',{x:23.5,y:11.5});await page.waitForTimeout(150);await use();await page.waitForTimeout(40);
  assert.match(await text(page,'notification'),/can see you/);assert.equal(await page.evaluate(()=>__qa.game.hiding),null);await shot('5-refused');
  await place('lure-intercom',{x:14.5,y:5.5});await page.waitForTimeout(150);assert.match(await text(page,'prompt'),/Set off alarm · Emergency intercom/);
  await shot('6-intercom');await use();
  await page.evaluate(()=>{Object.assign(__qa.game.player,{x:1.5,y:40});__qa.game.flashlight=false;});
  await page.waitForFunction(()=>__qa.game.lure?.rung,null,{timeout:9000});await page.waitForTimeout(250);
  assert.match(await text(page,'notification'),/Alarm sounding: emergency intercom/i);assert.equal(await page.evaluate(()=>__qa.game.enemy.lured),true);
  assert.deepEqual(await page.evaluate(()=>[Boolean(__qa.audio.sampleBuffers.alarm),__qa.audio._alarmVoice?.id]),[true,'lure-intercom']);
  report.views[name]={viewport,mobile,errors,audioReady:await page.evaluate(()=>__qa.audio.ready)};assert.deepEqual(errors,[]);await context.close();
}
async function tour(){
  // One look at every new prop position from normal walking distance.
  const {page,errors,context}=await open({width:960,height:540},false);
  const spots=await page.evaluate(()=>__qa.game.objects.filter(o=>o.type==='locker'||o.type==='lure').map(o=>({id:o.id,x:o.x,y:o.y,sx:o.stand.x,sy:o.stand.y})));
  for(const s of spots){
    await page.evaluate(s=>{const g=__qa.game,l=Math.hypot(s.sx-s.x,s.sy-s.y);g.elapsed=5;g.battery=100;g.flashlight=true;Object.assign(g.player,{x:s.x+(s.sx-s.x)/l*1.55,y:s.y+(s.sy-s.y)/l*1.55,yaw:Math.atan2(s.y-s.sy,s.x-s.sx)+.12,pitch:-.05});__qa.updateHUD();},s);
    await page.waitForTimeout(140);await page.locator('#scene').screenshot({path:`${output}/spot-${s.id}.png`});
  }
  assert.deepEqual(errors,[]);report.spots=spots.map(s=>s.id);await context.close();
}
try{
  await Promise.all([scenario('desktop',{width:1280,height:720},false),scenario('mobile-landscape',{width:844,height:390},true),scenario('mobile-portrait',{width:390,height:780},true),tour()]);
  report.passed=true;writeFileSync(`${output}/results.json`,JSON.stringify(report,null,2)+'\n');console.log('hiding browser checks passed',Object.keys(report.views).join(', '),'spots',report.spots.length);
}finally{await browser.close();}
