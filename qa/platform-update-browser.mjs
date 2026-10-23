import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const output='qa/evidence/platform-update';mkdirSync(output,{recursive:true});
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const reports=[];
const hook=`window.__updateQA={get game(){return game},get screen(){return screen},get audio(){return audio},get renderer(){return renderer},WORLD,createGame,interact,drainEvents,updateHUD,currentObjective,
 face(id){const o=game.objects.find(o=>o.id===id);Object.assign(game.player,{x:o.x,y:o.y,yaw:0,pitch:0});updateHUD();},
 use(){const e=interact(game);handleEvents();updateHUD();return e;},
 capture({power=false,flashlight=true,elapsed=10,reducedFlicker=true,installed=power,finalHunt=false,shadowAt=null,player={x:10.2,y:20.8,yaw:-Math.PI/2,pitch:-.2}}={}){showScreen('review');game=createGame();Object.assign(game,{power,installed,finalHunt,shadowAt,powerAt:power?0:null,flashlight,elapsed,reducedFlicker});Object.assign(game.player,player);renderer.render(game,elapsed);renderDirty=false;return [...renderer.frame.data].filter((v,i)=>i%4!==3).reduce((a,b)=>a+b,0)/(renderer.width*renderer.height*3);},
 reset(){startGame();beginGameplay();},pause,beginGameplay,finish};`;
try{
 for(const [file,mobile] of [['LRT.html',false],['github-public/index.html',false],['LRT.html',true],['github-public/index.html',true]]){
  const name=`${file.startsWith('github')?'published':'standalone'}-${mobile?'mobile':'desktop'}`;
  const context=await browser.newContext({viewport:mobile?{width:390,height:780}:{width:1280,height:720},isMobile:mobile,hasTouch:mobile});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const html=readFileSync(file,'utf8').replace('renderer.onAssetReady=()=>',hook+'renderer.onAssetReady=()=>');
  // Fulfil the standalone bytes locally: no preview server or external asset downloads.
  await page.route('**/*',route=>route.fulfill({status:200,contentType:'text/html',body:html}));
  await page.addInitScript(()=>{localStorage.setItem('lrt-intro-completed','true');if(!localStorage.getItem('lrt-qa-seeded')){localStorage.setItem('lrt-qa-seeded','true');localStorage.setItem('lrt-settings',JSON.stringify({fov:93,volume:.35,muted:false,'ambience-volume':.4,'effects-volume':.7,reducedFlicker:true}));}});
  await page.goto('http://127.0.0.1:4178/'+file);await page.locator('#start-button').click();await page.locator('#intro-skip').click();
  assert.equal(await page.locator('#touch-run').count(),0);assert.ok(await page.locator('#control-hints').isVisible());
  await page.evaluate(()=>__updateQA.pause());
  assert.match(await page.locator('#pause-progress').textContent(),/Collect three fuses/);
  assert.equal(await page.locator('#fov').inputValue(),'93');assert.equal(await page.locator('#reduced-flicker').isChecked(),true);
  for(const [id,value] of [['ambience-volume','.25'],['effects-volume','.55']])await page.locator('#'+id).evaluate((e,value)=>{e.value=value;e.dispatchEvent(new Event('input'));},value);
  await page.locator('#reduced-flicker').uncheck();
  let saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('lrt-settings')));assert.equal(saved['ambience-volume'],.25);assert.equal(saved['effects-volume'],.55);assert.equal(saved.fov,93);assert.equal(saved.volume,.35);assert.equal(saved.reducedFlicker,false);
  await page.reload();await page.locator('#start-button').click();await page.locator('#intro-skip').click();await page.evaluate(()=>__updateQA.pause());
  assert.equal(await page.locator('#ambience-volume').inputValue(),'0.25');assert.equal(await page.locator('#effects-volume').inputValue(),'0.55');assert.equal(await page.locator('#reduced-flicker').isChecked(),false);
  await page.locator('#resume-button').click();
  await page.evaluate(()=>{__updateQA.face('booth-battery');__updateQA.game.battery=75;__updateQA.use();});
  assert.equal(await page.locator('#notification').isVisible(),true);assert.match(await page.locator('#notification').textContent(),/restored \+25%/);
  await page.evaluate(()=>__updateQA.reset());
  const progression=await page.evaluate(()=>{
   const q=__updateQA,g=q.game;const result={};q.face('exit');result.earlyExit=q.use();
   q.face('evidence-tape');result.closedTape=q.currentObjective();
   q.face('booth-battery');g.battery=100;result.full=q.use();g.battery=70;result.battery=q.use();
   for(const fuse of g.objects.filter(o=>o.type==='fuse')){q.face(fuse.id);if(q.use()?.type!=='pickup')throw Error('fuse pickup failed');}
   q.face('generator');result.install=q.use();result.beforeLever=g.power;q.face('generator-lever');result.power=q.use();
   result.afterPowerHunt=g.finalHunt;result.powerAt=g.powerAt;q.use();result.repeatedPowerAt=g.powerAt;
   q.face('exit');result.noEvidence=q.use();g.elapsed=g.powerAt+4;q.face('evidence-tape');result.tape=q.use();result.screenAfterTape=q.screen;
   result.objective=q.currentObjective();result.hunt=g.finalHunt;q.face('exit');result.win=q.use();return result;
  });
  assert.equal(progression.earlyExit.type,'locked');assert.equal(progression.full.text,'Battery full.');assert.equal(progression.battery.restored,30);
  assert.equal(progression.install.type,'install');assert.equal(progression.beforeLever,false);assert.equal(progression.power.type,'power');assert.equal(progression.afterPowerHunt,false);
  assert.equal(progression.repeatedPowerAt,progression.powerAt);assert.match(progression.noEvidence.text,/tape/);assert.equal(progression.tape.type,'hunt');assert.equal(progression.screenAfterTape,'playing');assert.equal(progression.hunt,true);
  assert.equal(progression.objective,'Evidence secured. Reach the north exit.');assert.equal(progression.win.type,'won');assert.match(await page.locator('#ending-text').textContent(),/Evidence secured/);assert.match(await page.locator('#ending').textContent(),/Vinny/);
  await page.evaluate(()=>__updateQA.reset());assert.equal(await page.evaluate(()=>__updateQA.game.tape||__updateQA.game.power||__updateQA.game.installed||__updateQA.game.finalHunt),false);
  // Retry retains settings and selects a different complete layout.
  await page.evaluate(()=>{__updateQA.game.phase='dead';__updateQA.game.tape=true;__updateQA.finish();});
  assert.match(await page.locator('#ending-text').textContent(),/Tape recovered · Escape incomplete/);assert.doesNotMatch(await page.locator('#ending-title').textContent(),/made it out/);
  const prior=await page.evaluate(()=>__updateQA.game.layout);await page.evaluate(()=>__updateQA.reset());assert.notEqual(await page.evaluate(()=>__updateQA.game.layout),prior);
  const lighting={};
  for(const power of [false,true])for(const flashlight of [false,true]){
   lighting[`${power}/${flashlight}`]=await page.evaluate(options=>__updateQA.capture(options),{power,flashlight});
   await page.screenshot({path:`${output}/${name}-power-${power}-torch-${flashlight}.png`});
  }
  assert.ok(lighting['false/true']>lighting['false/false']*1.2);assert.ok(lighting['true/false']>lighting['false/false']*1.3);
  for(const [angle,player] of [['left',{x:7.6,y:20.5,yaw:-.5,pitch:-.14}],['right',{x:11.8,y:20.7,yaw:-2.15,pitch:-.12}],['close',{x:10.7,y:20.25,yaw:-1.8,pitch:-.48}]]){
   await page.evaluate(player=>__updateQA.capture({power:true,player}),player);await page.screenshot({path:`${output}/${name}-booth-${angle}.png`});
  }
  for(const [view,options] of [
   ['generator-ready',{installed:true,player:{x:26.35,y:2.55,yaw:0,pitch:-.15}}],
   ['startup-north',{power:true,elapsed:1.3,player:{x:14.5,y:12.5,yaw:-Math.PI/2,pitch:0}}],
   ['distant-shadow',{power:true,shadowAt:5,elapsed:6.1,player:{x:11.5,y:23.4,yaw:-1.3,pitch:0}}],
   ['hunt-exit',{power:true,finalHunt:true,reducedFlicker:false,elapsed:18,player:{x:14.5,y:5.5,yaw:-Math.PI/2,pitch:0}}]
  ]){await page.evaluate(options=>__updateQA.capture(options),options);await page.screenshot({path:`${output}/${name}-${view}.png`});}
  assert.deepEqual(errors,[]);
  reports.push({name,progression,lighting,pageErrors:errors});await context.close();
 }
 const offline=[];
 for(const [file,mobile] of [['LRT.html',false],['github-public/index.html',true]]){
  const context=await browser.newContext({viewport:mobile?{width:390,height:780}:{width:1280,height:720},isMobile:mobile,hasTouch:mobile,offline:true}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(()=>localStorage.setItem('lrt-intro-completed','true'));
  await page.goto(pathToFileURL(resolve(file)).href);await page.locator('#start-button').click();await page.locator('#intro-skip').click();
  assert.equal(await page.locator('body').getAttribute('data-screen'),'playing');
  if(!mobile){await page.keyboard.down('KeyW');await page.waitForTimeout(350);await page.keyboard.up('KeyW');}
  await page.locator(mobile?'#touch-pause':'#scene').evaluate((e,mobile)=>{if(mobile)e.click();else window.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape'}));},mobile);
  assert.equal(await page.locator('body').getAttribute('data-screen'),'pause');assert.deepEqual(errors,[]);
  offline.push({file,mobile,unmodifiedStandalone:true,offline:true,pageErrors:errors});await context.close();
 }
 writeFileSync(`${output}/browser.json`,JSON.stringify({browserEmulation:true,physicalDeviceTesting:false,reports,offline},null,2));
 console.log('PASS both standalone builds, desktop/mobile progression, settings, retry, lighting and booth captures');
}finally{await browser.close();}
