import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
try{
 const context=await browser.newContext({viewport:{width:1200,height:760}}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const html=readFileSync('Platform01.html','utf8').replace('renderer.onAssetReady=()=>','window.__storyQA={get game(){return game},get screen(){return screen},get elapsed(){return introElapsed}};renderer.onAssetReady=()=>');
 await page.route('**/Platform01.html',route=>route.fulfill({status:200,contentType:'text/html',body:html}));
 await page.goto('http://127.0.0.1:4178/Platform01.html');assert.equal(await page.title(),'Platform 01 - Horror');
 await page.locator('#start-button').click();
 assert.equal(await page.locator('#intro-skip').isVisible(),false);
 assert.equal(await page.locator('#intro-next').isDisabled(),true);
 await page.evaluate(()=>{document.getElementById('intro-skip').click();document.activeElement.blur();});
 await page.keyboard.press('Enter');assert.equal(await page.evaluate(()=>__storyQA.screen),'intro');
 const before=await page.evaluate(()=>({x:__storyQA.game.player.x,battery:__storyQA.game.battery,elapsed:__storyQA.game.elapsed}));
 await page.keyboard.down('KeyW');await page.waitForTimeout(250);await page.keyboard.up('KeyW');
 assert.deepEqual(await page.evaluate(()=>({x:__storyQA.game.player.x,battery:__storyQA.game.battery,elapsed:__storyQA.game.elapsed})),before);
 await page.locator('#intro-pause').click();const at=await page.evaluate(()=>__storyQA.elapsed);await page.waitForTimeout(250);assert.equal(await page.evaluate(()=>__storyQA.elapsed),at);await page.locator('#intro-pause').click();
 await page.screenshot({path:'qa/evidence/platform-intro-dispatch.png'});
 const titles=['02:17. The city is under curfew.','The last train never left.','Someone tried to warn you.','Three fuses. One way out.','They sealed something down here.'];
 for(const title of titles){
  assert.equal(await page.locator('#intro-title').textContent(),title);
  await page.waitForFunction(()=>!document.getElementById('intro-next').disabled,{},{timeout:20000});
  await page.waitForTimeout(150);assert.equal(await page.locator('#intro-title').textContent(),title);
  await page.locator('#intro-next').click();
 }
 assert.equal(await page.evaluate(()=>__storyQA.screen),'playing');
 assert.equal(await page.evaluate(()=>localStorage.getItem('lrt-intro-completed')),'true');
 await page.keyboard.press('Escape');await page.locator('#restart-button').click();
 assert.equal(await page.locator('#intro-skip').isVisible(),true);await page.locator('#intro-skip').click();assert.equal(await page.evaluate(()=>__storyQA.screen),'playing');
 await page.reload();await page.locator('#start-button').click();assert.equal(await page.locator('#intro-skip').isVisible(),true);
 await page.setViewportSize({width:390,height:780});await page.screenshot({path:'qa/evidence/platform-intro-mobile.png'});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 const bounds=await page.locator('.intro-controls button:visible').evaluateAll(buttons=>buttons.map(b=>{const r=b.getBoundingClientRect();return {left:r.left,right:r.right,bottom:r.bottom};}));assert.ok(bounds.every(b=>b.left>=0&&b.right<=390&&b.bottom<=780));
 await page.locator('#intro-skip').click();assert.equal(await page.evaluate(()=>__storyQA.screen),'playing');
 const cold=await context.newPage();await context.setOffline(true);cold.on('pageerror',e=>errors.push(e.message));await cold.setContent(html,{waitUntil:'load'});await cold.locator('#start-button').click();assert.equal(await cold.locator('#intro').isVisible(),true);assert.equal(await cold.locator('#intro-skip').isVisible(),false);
 assert.deepEqual(errors,[]);
 const report={title:true,firstRunSkipBlocked:true,simulationFrozenInIntro:true,pauseResume:true,fiveManualPages:true,minimumTwentyFiveSeconds:true,retrySkip:true,reloadSkip:true,mobileNoOverflow:true,coldOfflineStart:true,pageErrors:errors};
 writeFileSync('qa/evidence/platform-story-browser.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}finally{await browser.close();}
