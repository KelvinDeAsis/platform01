import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
try{
 const context=await browser.newContext({viewport:{width:390,height:780},isMobile:true,hasTouch:true}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const html=readFileSync('Platform01.html','utf8').replace('renderer.onAssetReady=()=>','window.__mobileQA={get game(){return game},get screen(){return screen},get move(){return touchMove},get sprint(){return touchSprint},updateHUD};renderer.onAssetReady=()=>');
 await page.route('**/Platform01.html',route=>route.fulfill({status:200,contentType:'text/html',body:html}));
 await page.addInitScript(()=>localStorage.setItem('lrt-intro-completed','true'));
 await page.goto('http://127.0.0.1:4178/Platform01.html');
 await page.evaluate(()=>{document.documentElement.requestFullscreen=async()=>{throw Error('denied');};});
 await page.locator('#mobile-fullscreen-play').tap();
 assert.equal(await page.evaluate(()=>__mobileQA.screen),'intro');assert.match(await page.locator('#display-status').textContent(),/denied/);assert.ok(await page.locator('#display-status').isVisible());
 await page.locator('#intro-skip').tap();
 const cdp=await context.newCDPSession(page);
 const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
 const left={x:100,y:500,id:1},moving={x:100,y:450,id:1},right={x:250,y:400,id:2};
 await touch('touchStart',[left]);await touch('touchMove',[{...left,y:452.49}]);assert.equal(await page.evaluate(()=>__mobileQA.sprint),false);await touch('touchMove',[{...left,y:452.47}]);assert.equal(await page.evaluate(()=>__mobileQA.sprint),true);await touch('touchMove',[moving]);
 assert.equal(await page.evaluate(()=>__mobileQA.sprint),true);
 await page.waitForFunction(()=>document.getElementById('touch-stick').dataset.sprinting==='true');
 assert.equal(await page.locator('#touch-run').count(),0);
 const yaw=await page.evaluate(()=>__mobileQA.game.player.yaw);
 await touch('touchStart',[moving,right]);await touch('touchMove',[moving,{...right,x:270}]);await page.waitForTimeout(150);
 assert.notEqual(await page.evaluate(()=>__mobileQA.game.player.yaw),yaw);assert.equal(await page.evaluate(()=>__mobileQA.sprint),true);
 await touch('touchMove',[{x:100,y:475,id:1},{...right,x:270}]);await page.waitForTimeout(100);
 assert.equal(await page.evaluate(()=>__mobileQA.sprint),false);
 for(const id of ['touch-light']){
  await touch('touchCancel',[]);await touch('touchStart',[left,right]);
  await touch('touchMove',[{x:100,y:475,id:1},{...right,x:270}]);await page.waitForTimeout(100);
  const box=await page.locator('#'+id).boundingBox();
  const before=await page.evaluate(()=>__mobileQA.game.flashlight);
  await touch('touchStart',[{x:100,y:475,id:1},{...right,x:270},{x:box.x+28,y:box.y+28,id:3}]);await page.waitForTimeout(100);
  assert.equal(await page.evaluate(()=>__mobileQA.game.flashlight),!before);

 }
 await touch('touchCancel',[]);
 assert.equal(await page.evaluate(()=>__mobileQA.sprint),false);assert.equal(await page.evaluate(()=>Math.hypot(__mobileQA.move.forward,__mobileQA.move.strafe)),0);
 await page.evaluate(()=>{const g=__mobileQA.game;g.flashlight=false;g.battery=100;g.stamina=100;__mobileQA.updateHUD();});
 await page.waitForTimeout(3300);assert.equal(await page.locator('#mobile-battery').isVisible(),false);
 await page.evaluate(()=>{__mobileQA.game.battery=10;__mobileQA.updateHUD();});assert.equal(await page.locator('#mobile-battery').isVisible(),true);
 assert.equal(await page.locator('#touch-interact').isVisible(),false);
 await page.evaluate(()=>{const g=__mobileQA.game;Object.assign(g.player,{x:10.24,y:20.8,yaw:-Math.PI/2,pitch:0});__mobileQA.updateHUD();});
 assert.equal(await page.locator('#touch-interact').isVisible(),true);
 await page.waitForFunction(()=>!document.getElementById('display-status').textContent);
 for(const [width,height] of [[390,780],[844,390],[667,320],[320,568]]){
  await page.setViewportSize({width,height});
  await page.waitForTimeout(150);
  const boxes=await page.locator('#touch-interact,#touch-light,#touch-crouch,#touch-pause').evaluateAll(buttons=>buttons.map(b=>{const r=b.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};}));
  assert.ok(boxes.every(b=>b.w===56&&b.h===56&&b.x>=0&&b.y>=0&&b.x+b.w<=width&&b.y+b.h<=height));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await touch('touchStart',[{x:90,y:height-90,id:3}]);
  await touch('touchMove',[{x:90,y:height-125,id:3}]);await page.waitForTimeout(100);
  const ring=await page.locator('#touch-stick').boundingBox();assert.ok(Math.abs(ring.width-148.8)<.1&&ring.x>=0&&ring.y>=0&&ring.x+ring.width<=width&&ring.y+ring.height<=height);
  await page.screenshot({path:`qa/evidence/mobile-immersive-${width}x${height}.png`});
  await touch('touchCancel',[]);
 }
 await page.locator('#touch-controls').evaluate(e=>{e.style.padding='14px 18px 22px 20px';});
 await touch('touchStart',[{x:1,y:1,id:4}]);await touch('touchMove',[{x:1,y:60,id:4}]);
 const safeRing=await page.locator('#touch-stick').boundingBox();assert.ok(safeRing.x>=20&&safeRing.y>=14&&safeRing.x+safeRing.width<=302&&safeRing.y+safeRing.height<=546);
 await touch('touchCancel',[]);
 await page.locator('#touch-pause').tap();assert.equal(await page.evaluate(()=>__mobileQA.screen),'pause');assert.ok(await page.locator('#pause-fullscreen').isVisible());
 const progress=await page.evaluate(()=>({fuses:__mobileQA.game.fuses,battery:__mobileQA.game.battery,elapsed:__mobileQA.game.elapsed}));
 const viewportBefore=await page.locator('#game-viewport').getAttribute('content');
 await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:2});
 assert.ok(await page.evaluate(()=>visualViewport.scale>1.5));
 await page.evaluate(()=>document.getElementById('reset-screen').click());
 await page.waitForFunction(()=>!document.getElementById('reset-screen').disabled);
 assert.equal(await page.evaluate(()=>visualViewport.scale),1);
 assert.equal(await page.locator('#game-viewport').getAttribute('content'),viewportBefore);
 assert.deepEqual(await page.evaluate(()=>({fuses:__mobileQA.game.fuses,battery:__mobileQA.game.battery,elapsed:__mobileQA.game.elapsed})),progress);
 // Restore native API and exercise real browser fullscreen via a user gesture.
 await page.evaluate(()=>delete document.documentElement.requestFullscreen);
 await page.locator('#pause-fullscreen').tap();
 const actualFullscreen=await page.evaluate(()=>Boolean(document.fullscreenElement));
 if(actualFullscreen){assert.equal(await page.locator('#pause-fullscreen').textContent(),'EXIT FULLSCREEN');await page.locator('#pause-fullscreen').tap();assert.equal(await page.evaluate(()=>Boolean(document.fullscreenElement)),false);}
 await page.evaluate(()=>{Object.defineProperty(document.documentElement,'requestFullscreen',{value:undefined,configurable:true});Object.defineProperty(document.documentElement,'webkitRequestFullscreen',{value:undefined,configurable:true});});
 await page.locator('#pause-fullscreen').tap();assert.ok(await page.locator('#fullscreen-help').isVisible());
 assert.match(await page.locator('#fullscreen-help').textContent(),/Add to Home Screen/);
 await page.locator('#fullscreen-help-close').tap();assert.equal(await page.locator('#fullscreen-help').isVisible(),false);
 assert.equal(await page.locator('#pause').evaluate(el=>getComputedStyle(el).touchAction),'manipulation');
 assert.equal(await page.locator('#touch-move').evaluate(el=>getComputedStyle(el).touchAction),'none');
 const scale=await page.evaluate(()=>visualViewport.scale);await page.locator('#pause-fullscreen').tap();await page.locator('#fullscreen-help-close').tap();await page.locator('#pause-fullscreen').tap();await page.locator('#fullscreen-help-close').tap();assert.equal(await page.evaluate(()=>visualViewport.scale),scale);
 assert.deepEqual(errors,[]);
 const report={floatingJoystick:true,multitouch:true,thirdFingerActions:true,resetZoomWithoutLosingProgress:true,cancelStopsMovement:true,transientResources:true,contextualInteract:true,fullscreenFailureContinues:true,realBrowserFullscreen:actualFullscreen,viewports:['390x780','844x390','667x320','320x568'],pageErrors:errors};
 writeFileSync('qa/evidence/mobile-immersive-browser.json',JSON.stringify(report,null,2));console.log(report);
}finally{await browser.close();}
