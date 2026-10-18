import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
try{
 const context=await browser.newContext({viewport:{width:1200,height:760}}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const html=readFileSync('LRT.html','utf8').replace('renderer.onAssetReady=()=>','window.__storyQA={renderer,audio,get game(){return game},get screen(){return screen},get elapsed(){return introElapsed},seek(t){introElapsed=t;updateIntro(0);renderDirty=true;},freeze(){screen="audit";renderDirty=false;}};renderer.onAssetReady=()=>');
 await page.route('**/LRT.html',route=>route.fulfill({status:200,contentType:'text/html',body:html}));
 await page.goto('http://127.0.0.1:4189/LRT.html');await page.locator('#start-button').click();
 assert.equal(await page.evaluate(()=>window.__storyQA.screen),'intro');await page.waitForTimeout(500);
 await page.screenshot({path:'qa/evidence/platform-intro-dispatch.png'});
 const before=await page.evaluate(()=>({x:__storyQA.game.player.x,battery:__storyQA.game.battery,elapsed:__storyQA.game.elapsed}));
 await page.keyboard.down('KeyW');await page.waitForTimeout(250);await page.keyboard.up('KeyW');
 assert.deepEqual(await page.evaluate(()=>({x:__storyQA.game.player.x,battery:__storyQA.game.battery,elapsed:__storyQA.game.elapsed})),before);
 await page.locator('#intro-pause').click();const at=await page.evaluate(()=>__storyQA.elapsed);await page.waitForTimeout(250);assert.equal(await page.evaluate(()=>__storyQA.elapsed),at);await page.locator('#intro-pause').click();
 for(const [time,title]of [[9,'The last train never left.'],[17,'Someone tried to warn you.'],[25,'Three fuses. One way out.'],[33,'They sealed something down here.']]){await page.evaluate(t=>__storyQA.seek(t),time);assert.equal(await page.locator('#intro-title').textContent(),title);}
 await page.locator('#intro-skip').click();assert.equal(await page.evaluate(()=>__storyQA.screen),'playing');
 await page.keyboard.press('Escape');await page.locator('#restart-button').click();assert.equal(await page.evaluate(()=>__storyQA.screen),'intro');await page.evaluate(()=>__storyQA.seek(39.95));await page.waitForFunction(()=>__storyQA.screen==='playing');
 await page.evaluate(()=>{__storyQA.freeze();const g=__storyQA.game;Object.assign(g.player,{x:9.7,y:20.8,yaw:-Math.PI/2,pitch:-.05});g.elapsed=0;g.phase='audit';__storyQA.renderer.render(g,0);});
 await page.locator('#scene').screenshot({path:'qa/evidence/platform-booth-notice.png'});
 await page.evaluate(()=>{const g=__storyQA.game;Object.assign(g.player,{x:7.8,y:11.75,yaw:Math.PI,pitch:0});__storyQA.renderer.render(g,0);});
 await page.locator('#scene').screenshot({path:'qa/evidence/platform-order-poster.png'});
 await page.setViewportSize({width:390,height:780});await page.evaluate(()=>document.getElementById('restart-button').click());await page.screenshot({path:'qa/evidence/platform-intro-mobile.png'});
 assert.equal(await page.locator('#intro-skip').isVisible(),true);const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);assert.equal(overflow,false);
 const cold=await context.newPage();await context.setOffline(true);cold.on('pageerror',e=>errors.push(e.message));await cold.setContent(html,{waitUntil:'load'});await cold.locator('#start-button').click();assert.equal(await cold.locator('#intro').isVisible(),true);await cold.locator('#intro-skip').click();assert.equal(await cold.evaluate(()=>__storyQA.screen),'playing');
 assert.deepEqual(errors,[]);
 const report={introAfterPlay:true,simulationFrozenInIntro:true,pauseResume:true,skip:true,allFiveShots:true,automaticCompletion:true,restart:true,posterAndBoothScreenshots:true,mobileNoOverflow:true,coldOfflineStart:true,pageErrors:errors,voiceNote:'Written English narration with procedural ambience and radio static. No voiceover.'};
 writeFileSync('qa/evidence/platform-story-browser.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}finally{await browser.close();}
