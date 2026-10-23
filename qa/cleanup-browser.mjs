import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const out='qa/evidence/cleanup';mkdirSync(out,{recursive:true});const timings=[];
const hook='window.qa={get game(){return game},get renderer(){return renderer},pause,beginGameplay,startGame,updateHUD,showScreen};';
try{
 for(const [name,source] of [['before',execFileSync('git',['show','HEAD:Platform01.html'],{encoding:'utf8',maxBuffer:20e6})],['after',readFileSync('Platform01.html','utf8')]]){
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:source.replace('renderer.onAssetReady=()=>',hook+'renderer.onAssetReady=()=>')}));
  await page.goto('http://cleanup.test');
  timings.push({name,scenes:await page.evaluate(()=>{
   qa.showScreen('review');const r=qa.renderer,g=qa.game;g.power=true;g.powerAt=0;g.elapsed=20;g.reducedFlicker=true;
   const results=[];
   for(const scale of [1,...(r.maxRenderScale>1?[1.15]:[])])for(const [name,p] of [['booth',{x:10.7,y:20.25,yaw:-1.8,pitch:-.48}],['generator',{x:26.35,y:2.55,yaw:0,pitch:-.15}],['concourse',{x:14.5,y:12.5,yaw:-Math.PI/2,pitch:0}]]){
    Object.assign(g.player,p);r.renderScale=scale;r.resize();for(let i=0;i<8;i++)r.render(g,20);
    const times=[];for(let i=0;i<30;i++){const t=performance.now();r.render(g,20);times.push(performance.now()-t);}times.sort((a,b)=>a-b);
    results.push({name,scale,width:r.width,height:r.height,medianMs:times[15],p95Ms:times[28]});
   }return results;
  })});await page.close();
 }
 for(const viewport of [{width:1280,height:720},{width:390,height:780},{width:667,height:320}]){
  const mobile=viewport.width<1000,context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message);});
  await page.addInitScript(()=>localStorage.setItem('lrt-intro-completed','true'));
  await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:readFileSync('Platform01.html','utf8').replace('renderer.onAssetReady=()=>',hook+'renderer.onAssetReady=()=>')}));
  await page.goto('http://cleanup.test');await page.evaluate(()=>{qa.startGame();qa.beginGameplay();qa.game.battery=10;qa.game.spareBatteries=2;qa.updateHUD();});
  if(mobile){
   const cdp=await context.newCDPSession(page),box=await page.locator('#touch-reload').boundingBox();
   const finger={x:80,y:viewport.height*.6,id:1};
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[finger]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...finger,y:finger.y-30}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...finger,y:finger.y-30},{x:box.x+box.width/2,y:box.y+box.height/2,id:2}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else{
   await page.keyboard.down('r');await page.keyboard.down('r');await page.keyboard.up('r');
  }
  assert.equal(await page.evaluate(()=>qa.game.spareBatteries),1);
  await page.evaluate(()=>qa.pause());await page.keyboard.press('r');assert.equal(await page.evaluate(()=>qa.game.spareBatteries),1);
  for(const name of ['sounds','controls','graphics']){
   await page.locator('#tab-'+name).click();assert.equal(await page.locator('#panel-'+name).isVisible(),true);
   await page.screenshot({path:`${out}/${viewport.width}-${name}.png`});
  }
  await page.locator('#tab-graphics').focus();await page.keyboard.press('ArrowRight');assert.equal(await page.locator('#tab-sounds').getAttribute('aria-selected'),'true');
  await page.evaluate(()=>{qa.startGame();qa.beginGameplay();});assert.equal(await page.evaluate(()=>qa.game.spareBatteries),0);
  assert.deepEqual(errors,[]);await context.close();
 }
 writeFileSync(`${out}/timings.json`,JSON.stringify({syntheticBrowserTiming:true,deviceFPS:false,timings},null,2));console.log('PASS reload, repeated input, multitouch, pause isolation, tabs, restart and scene timings');
}finally{await browser.close();}
