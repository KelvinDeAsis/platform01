// Opens every screen of the built standalone at seven window sizes and checks
// what a player has to read and press: text size, contrast, button size,
// nothing off the sides, no overlapping readouts. State is set by a test
// accessor and phones are emulated, so this does not replace a real device.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require('C:/Users/KELVIN/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const output=process.env.PLATFORM_QA_OUTPUT||'qa/evidence/ui',file=process.env.PLATFORM_QA_FILE||'Platform01.html';mkdirSync(output,{recursive:true});
const hook=`window.__qa={get game(){return game},get screen(){return screen},updateHUD,openNote,notify,finish,
 page(n){introShot=n;introElapsed=n*5+5;introPaused=false;updateIntro(0);},
 at(id){const o=game.objects.find(o=>o.id===id),s=o.stand||{x:o.x,y:o.y+.9};game.elapsed=40;Object.assign(game.enemy,{x:3.5,y:44});Object.assign(game.player,{x:s.x,y:s.y,pitch:0,yaw:Math.atan2(o.y-s.y,o.x-s.x)});updateHUD();}};`;
const html=readFileSync(file,'utf8').replace('renderer.onAssetReady=()=>',hook+'renderer.onAssetReady=()=>');
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const SIZES=[['desktop',1440,810],['laptop',1024,640],['window',820,620],['landscape',844,390,true],['landscape-small',667,320,true],['portrait',390,780,true],['portrait-small',320,568,true]];

// Runs in the page. Contrast is against the element's own backing colour, or the
// dark screen shade where the station shows through.
function inspect(){
  const problems=[],shown=e=>e.checkVisibility({opacityProperty:true,visibilityProperty:true})&&e.getBoundingClientRect().width>1;
  const rgb=c=>(c.match(/[\d.]+/g)||[]).map(Number);
  const light=c=>{const [r,g,b]=c.map(v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b;};
  const backing=e=>{for(let n=e;n;n=n.parentElement){if(n.classList.contains('note-paper'))return [205,188,150];const c=rgb(getComputedStyle(n).backgroundColor);if(c.length===3||c[3]>.8)return c.slice(0,3);}return [16,19,15];};
  for(const e of document.body.querySelectorAll('*')){
    if(!shown(e))continue;
    const style=getComputedStyle(e),box=e.getBoundingClientRect(),name=`${e.id||e.className||e.tagName} "${e.textContent.trim().slice(0,24)}"`;
    const text=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()),control=['BUTTON','INPUT','SELECT'].includes(e.tagName);
    if(text&&!e.closest('svg')){
      if(parseFloat(style.fontSize)<11)problems.push(`${style.fontSize} text: ${name}`);
      const a=light(rgb(style.color).slice(0,3)),b=light(backing(e)),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
      if(ratio<4.5&&!e.disabled)problems.push(`contrast ${ratio.toFixed(2)}: ${name}`);
    }
    if((text||control)&&(box.left<-1||box.right>innerWidth+1))problems.push(`off the side: ${name}`);
    if(control&&(box.width<44||box.height<44))problems.push(`target ${Math.round(box.width)}x${Math.round(box.height)}: ${name}`);
  }
  // Readouts and buttons that share the play view or intro must not collide.
  const parts=[...document.querySelectorAll('.intro-top,.intro-copy,.intro-controls,.hud-brand,.recording,.objective-block,#mobile-battery,#mobile-stamina,#spare-batteries,#player-tips,#prompt,#control-hints,.touch-actions button,#touch-pause')]
    .filter(e=>shown(e)&&e.textContent.trim()).map(e=>[e.id||e.className,e.getBoundingClientRect()]);
  if(!document.querySelector('.dialog-screen:not([hidden])'))parts.forEach(([name,a],i)=>{
    if(a.top<-1||a.bottom>innerHeight+1)problems.push(`off the screen: ${name}`);
    for(const [other,b] of parts.slice(i+1))if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)problems.push(`overlap: ${name} / ${other}`);
  });
  return problems;
}
const inView=(page,id)=>page.locator('#'+id).evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth;});
const report={build:file,scope:'Headless Chrome, emulated phones, test accessor. Not a physical device.',sizes:{}},failures=[];
await Promise.all(SIZES.map(async([name,width,height,mobile=false])=>{
  const context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile}),page=await context.newPage(),errors=[];let screens=0;
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>route.fulfill({status:200,contentType:'text/html',body:html}));
  await page.addInitScript(()=>localStorage.setItem('lrt-intro-completed','true'));
  await page.goto('http://127.0.0.1:4178/');await page.waitForTimeout(900);
  const check=async(label,visible=[])=>{
    await page.waitForTimeout(300);await page.screenshot({path:`${output}/${name}-${label}.png`});screens++;
    for(const problem of await page.evaluate(inspect))failures.push(`${name} ${label}: ${problem}`);
    for(const id of visible)if(!await inView(page,id))failures.push(`${name} ${label}: #${id} is not on screen`);
  };
  const press=id=>page.evaluate(id=>document.getElementById(id).click(),id),state=fn=>page.evaluate(fn);
  try{
    await check('menu',['start-button','mute-button']);await press('start-button');
    for(const n of [0,3,4]){await page.evaluate(n=>__qa.page(n),n);await check(`intro-${n+1}`,['intro-pause','intro-next','intro-skip']);}
    await press('intro-skip');await check('first-hints');
    await state(()=>{Object.assign(__qa.game,{battery:14,spareBatteries:2,stamina:8,sprintExhausted:true,fuses:3,installed:true,power:true});__qa.at('lure-ticket-machine');});await check('low-resources');
    await state(()=>__qa.notify('Break line of sight, then hide in a locker. Or switch off the flashlight, crouch and stay quiet.',9));await check('warning');
    if(mobile)await press('touch-pause');else await page.keyboard.press('Escape');
    assert.equal(await state(()=>__qa.screen),'pause');
    await check('pause-graphics',['resume-button','restart-button','pause-menu-button']);
    for(const tab of ['sounds','controls']){await press('tab-'+tab);await check('pause-'+tab,['resume-button']);}
    await press('pause-menu-button');await check('confirm',['cancel-menu','confirm-menu-button']);await press('cancel-menu');await press('resume-button');
    await state(()=>{const o=__qa.game.objects.find(o=>o.type==='note');__qa.openNote({title:o.title,text:o.text});});await check('note',['note-title','close-note']);
    // Any note can be read to its last line from the keyboard.
    for(let i=0;i<12;i++)await page.keyboard.press('PageDown');
    if(!await state(()=>{const b=document.getElementById('note-body');return b.scrollHeight-b.clientHeight-b.scrollTop<=1;}))failures.push(`${name} note: cannot scroll to the end`);
    await press('close-note');
    await state(()=>{__qa.game.phase='won';__qa.game.tape=true;__qa.finish();});await check('ending',['ending-restart','ending-menu-button']);
  }catch(e){failures.push(`${name}: ${e.message.split('\n')[0]}`);}
  for(const e of errors)failures.push(`${name} page error: ${e}`);
  report.sizes[name]={viewport:`${width}x${height}`,screens,pageErrors:errors.length};await context.close();
}));
await browser.close();
report.failures=failures.sort();writeFileSync(`${output}/results.json`,JSON.stringify(report,null,2)+'\n');
if(failures.length)console.log(failures.slice(0,30).join('\n')+(failures.length>30?`\n… ${failures.length-30} more`:''));
assert.equal(failures.length,0,`${failures.length} interface problems`);
console.log(`Interface check passed: ${Object.keys(report.sizes).length} sizes, ${Object.values(report.sizes).reduce((n,s)=>n+s.screens,0)} screens.`);
