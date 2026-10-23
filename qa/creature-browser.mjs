import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const context=await browser.newContext({viewport:{width:1100,height:700}}),page=await context.newPage();
const errors=[],failed=[],requests=[];
page.on('pageerror',e=>errors.push(e.message));page.on('requestfailed',r=>failed.push(r.url()));page.on('request',r=>requests.push(r.url()));
// QA-only instrumentation: creature checks model a returning player; intro gating is covered separately.
const source=readFileSync('Platform01.html','utf8');
const instrumented=source.replace('renderer.onAssetReady=()=>','introCompleted=true;window.__creatureQA={renderer,get game(){return game},get screen(){return screen},freeze(){screen="audit";renderDirty=false;}};renderer.onAssetReady=()=>');
await page.route('**/Platform01.html',route=>route.fulfill({status:200,contentType:'text/html',body:instrumented}));
await page.goto('http://127.0.0.1:4189/Platform01.html');
await page.waitForFunction(()=>window.__creatureQA?.renderer.creatureLoaded);
const ready=await page.evaluate(async()=>({creature:await window.__creatureQA.renderer.creatureReady,torch:await window.__creatureQA.renderer.torchReady}));
assert.equal(ready.creature,true);assert.equal(ready.torch,true);
await page.locator('#start-button').click();await page.locator('#intro-skip').click();await page.waitForTimeout(500);
assert.equal(await page.evaluate(()=>window.__creatureQA.screen),'playing');
const before=await page.evaluate(()=>({...window.__creatureQA.game.player}));
await page.keyboard.down('KeyW');await page.waitForTimeout(300);await page.keyboard.up('KeyW');
const after=await page.evaluate(()=>({...window.__creatureQA.game.player}));assert.ok(Math.hypot(before.x-after.x,before.y-after.y)>.02);
await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>window.__creatureQA.screen),'pause');
const paused=await page.evaluate(()=>window.__creatureQA.game.enemy.walkCycle);await page.waitForTimeout(250);
assert.equal(await page.evaluate(()=>window.__creatureQA.game.enemy.walkCycle),paused);
await page.locator('#resume-button').click();assert.equal(await page.evaluate(()=>window.__creatureQA.screen),'playing');
await page.evaluate(()=>{const qa=window.__creatureQA;qa.freeze();document.exitPointerLock?.();const g=qa.game;g.elapsed=30;g.phase='playing';g.threat=0;g.moving=false;g.power=false;g.flashlight=true;Object.assign(g.player,{x:14.5,y:20.5,yaw:-Math.PI/2,pitch:0});Object.assign(g.enemy,{x:14.5,y:18,yaw:Math.PI/2,moving:true,walkCycle:0});document.querySelector('#fallback').hidden=true;});
const scenarios=[['front',Math.PI/2,0,0,true,18],['walk',Math.PI/2,Math.PI/2,0,true,18],['side',0,Math.PI/2,0,true,18],['back',-Math.PI/2,0,0,true,18],['pitch',Math.PI/2,0,-.13,true,18],['close',Math.PI/2,0,0,true,19.4],['off',Math.PI/2,0,0,false,18]];
const frames=[];
for(const [name,yaw,cycle,pitch,light,y]of scenarios){
 const timing=await page.evaluate(({yaw,cycle,pitch,light,y})=>{const {renderer:r,game:g}=window.__creatureQA;Object.assign(g.enemy,{yaw,walkCycle:cycle,y});g.player.pitch=pitch;g.flashlight=light;const t=performance.now();r.render(g,30);return {ms:performance.now()-t,width:r.width,height:r.height};},{yaw,cycle,pitch,light,y});
 await page.locator('#scene').screenshot({path:`qa/evidence/creature-browser-${name}.png`});frames.push({name,...timing});
}
// Guard blood must remain visible behind glass; the floor pool is inspected
// through the open side of the booth as well as from the concourse.
const boothScenes=[['guard-front',{x:9.01,y:20.8,yaw:-Math.PI/2,pitch:-.05}],['guard-pool',{x:10.6,y:19.95,yaw:-2.6,pitch:-.43}]];
for(const [name,player]of boothScenes){
 await page.evaluate(player=>{const {renderer:r,game:g}=window.__creatureQA;Object.assign(g.player,player);g.enemy.x=3.5;g.enemy.y=11.5;g.flashlight=true;r.render(g,30);},player);
 await page.locator('#scene').screenshot({path:`qa/evidence/${name}.png`});
}
// A downward view exposes the planted feet and contact shadow.
await page.evaluate(()=>{const {renderer:r,game:g}=window.__creatureQA;Object.assign(g.player,{x:14.5,y:20.5,yaw:-Math.PI/2,pitch:-.30});Object.assign(g.enemy,{x:14.5,y:18,yaw:Math.PI/2,moving:false});g.flashlight=true;r.render(g,30);});
await page.locator('#scene').screenshot({path:'qa/evidence/monster-ground-shadow.png'});
await page.evaluate(()=>{const {game:g}=window.__creatureQA;Object.assign(g.player,{x:14.5,y:20.5,yaw:-Math.PI/2,pitch:0});Object.assign(g.enemy,{x:14.5,y:18,yaw:Math.PI/2});});
await context.setOffline(true);
await page.evaluate(()=>{const {renderer:r,game:g}=window.__creatureQA;g.phase='dead';r.render(g,30);});
await page.locator('#scene').screenshot({path:'qa/evidence/creature-browser-death.png'});
await context.setOffline(false);
await page.setViewportSize({width:390,height:780});await page.evaluate(()=>{const {renderer:r,game:g}=window.__creatureQA;g.phase='playing';g.enemy.y=18;g.player.pitch=0;g.flashlight=true;r.resize();r.render(g,30);});
await page.locator('#scene').screenshot({path:'qa/evidence/creature-browser-mobile.png'});
// Cold offline load of the actual standalone document and embedded assets.
await context.setOffline(true);const cold=await context.newPage();
cold.on('pageerror',e=>errors.push(e.message));
await cold.setContent(instrumented,{waitUntil:'load'});
await cold.waitForFunction(()=>window.__creatureQA?.renderer.creatureLoaded);
assert.equal(await cold.evaluate(()=>window.__creatureQA.renderer.creatureReady),true);
await cold.locator('#start-button').click();await cold.locator('#intro-skip').click();assert.equal(await cold.evaluate(()=>window.__creatureQA.screen),'playing');
await cold.close();await context.setOffline(false);
assert.equal(errors.length,0);assert.equal(failed.length,0);
assert.equal(requests.filter(url=>/\.glb(?:\?|$)|three\.module|game-sprite-atlas|face-reference-texture/.test(url)).length,0);
const report={scope:'Browser gameplay and controlled actual renderer snapshots from bundled Platform01.html; test-only state access',ready,startMovementPauseResume:true,pausedGaitFrozen:true,offlineRendering:true,coldOfflineDocumentLoad:true,guardBloodViews:true,groundShadowView:true,mobileViewport:true,noRuntimeGLBOrThreeRequests:true,pageErrors:errors,failedRequests:failed,frames,resourceRequests:requests.filter(u=>!u.startsWith('data:'))};
writeFileSync('qa/evidence/creature-browser-validation.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));await browser.close();
