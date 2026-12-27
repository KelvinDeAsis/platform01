import { WORLD, isWall, clearSight } from './world.js';
import { cameraBasis, projectPoint } from './camera.js';
import { TORCH_ASSET } from './torch-asset.js';
import { CREATURE_META, CREATURE_ATLAS, CREATURE_FACE } from './creature-asset.js';

const TAU = Math.PI * 2;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const fract = (v) => v - Math.floor(v);
const hash = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
// Baked floor and ceiling light samples per world unit.
const GROUND_RES=16;
// Picks a smaller texture copy once source pixels outnumber screen pixels.
const mipLevel=ratio=>ratio<1.7?0:ratio<3.4?1:ratio<6.8?2:3;
const CORNER_SHADE=.52;
// The torch is slightly warm against the station's cool light.
const WARM_R=.07,WARM_B=.15;
// Two box passes in each direction: a cheap, smooth blur.
function softened(source,w,h,radius){
  let from=source,to=new Float32Array(w*h);const span=radius*2+1;
  for(let pass=0;pass<4;pass++){
    const rows=pass%2===0,lines=rows?h:w,count=rows?w:h,step=rows?1:w,jump=rows?w:1;
    for(let line=0;line<lines;line++){
      const start=line*jump;let sum=from[start]*(radius+1);
      for(let k=0;k<radius;k++)sum+=from[start+Math.min(count-1,k)*step];
      for(let k=0;k<count;k++){
        sum+=from[start+Math.min(count-1,k+radius)*step]-(k?from[start+Math.max(0,k-radius-1)*step]:from[start]);
        to[start+k*step]=sum/span;
      }
    }
    if(pass===0){from=to;to=new Float32Array(w*h);}else [from,to]=[to,from];
  }
  return from;
}
const makeCanvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
};

// Contact shade is ambient; the cast shade only attenuates flashlight light.
// Rays intersect an upright body profile in world space, so the shadow follows
// the monster and projects onto the floor, furniture and walls at either pitch.
export function monsterShadowAt(shadow,x,y,z=0,direct=false){
  if(!shadow)return 1;
  if(!direct){
    if(z>.035||shadow.z>.08)return 1;
    const dx=x-shadow.x,dy=y-shadow.y;
    const q=(dx*shadow.cy+dy*shadow.sy)**2/.0576+(-dx*shadow.sy+dy*shadow.cy)**2/.1024;
    return q<1?1-.58*(1-q)*(1-q):1;
  }
  const rx=x-shadow.lx,ry=y-shadow.ly,len=rx*rx+ry*ry;
  if(len<.01)return 1;
  if(shadow.mask){
    const along=rx*shadow.nx+ry*shadow.ny,t=shadow.distance/along;
    if(!(t>0&&t<.9999))return 1;
    const dx=shadow.lx+rx*t-shadow.x,dy=shadow.ly+ry*t-shadow.y;
    const u=.5+(-shadow.ny*dx+shadow.nx*dy)/shadow.width;
    const h=shadow.eye+(z-shadow.eye)*t-shadow.z;
    const v=1-(h-shadow.base)/shadow.imageHeight;
    if(u<=0||u>=1||v<=0||v>=1)return 1;
    const px=u*shadow.textureWidth-.5,py=v*shadow.textureHeight-.5;
    const blur=clamp((1/t-1)*.6,.45,1.6),w=shadow.textureWidth,hh=shadow.textureHeight,data=shadow.mask;
    const x0=Math.round(px-blur),x1=Math.round(px+blur),y0=Math.round(py-blur),y1=Math.round(py+blur);
    const a=x0<0||x0>=w||y0<0||y0>=hh?0:data[(y0*w+x0)*4+3],b=x1<0||x1>=w||y0<0||y0>=hh?0:data[(y0*w+x1)*4+3];
    const c=x0<0||x0>=w||y1<0||y1>=hh?0:data[(y1*w+x0)*4+3],d=x1<0||x1>=w||y1<0||y1>=hh?0:data[(y1*w+x1)*4+3];
    const coverage=(a+b+c+d)/1020;
    return 1-.84*coverage;
  }
  const t=((shadow.x-shadow.lx)*rx+(shadow.y-shadow.ly)*ry)/len;
  if(t<=0||t>=1)return 1;
  const h=shadow.eye+(z-shadow.eye)*t-shadow.z;
  if(h<.06||h>shadow.height)return 1;
  const radius=h>shadow.height*.8?shadow.radius*.48:h<shadow.height*.19?shadow.radius*.65:shadow.radius;
  const dx=shadow.lx+rx*t-shadow.x,dy=shadow.ly+ry*t-shadow.y,q=(dx*dx+dy*dy)/(radius*radius);
  return q<1?1-.88*clamp((1-q)/.38,0,1):1;
}

function spriteRowBounds(pixels,width,height) {
  const bounds=new Int16Array(height*2);
  for(let y=0;y<height;y++){
    let first=width,last=-1;
    for(let x=0;x<width;x++)if(pixels[(y*width+x)*4+3]){
      first=Math.min(first,x);last=x;
    }
    bounds[y*2]=first;bounds[y*2+1]=last;
  }
  return bounds;
}

export function getEnemyFrame(enemy, count = 16) {
  if (!enemy?.moving || !Number.isFinite(enemy.walkCycle)) return 0;
  return Math.floor(((enemy.walkCycle % TAU) + TAU) % TAU / TAU * count) % count;
}

// A view describes which side of the creature the observer sees, not the
// direction in which the observer happens to turn their own camera.
export function getEnemyView(enemy, camera, count = 8) {
  if (!enemy || !camera) return 0;
  const yaw = Number.isFinite(enemy.yaw) ? enemy.yaw : 0;
  // Atlas cameras orbit +Z toward +X in model space. World yaw rotates +X
  // toward +Y, so the observer angle has the opposite handedness. Reversing
  // this sign swaps left/right profiles and makes lateral travel moonwalk.
  const angle = yaw-Math.atan2(camera.y-enemy.y,camera.x-enemy.x);
  return ((Math.round(angle/TAU*count)%count)+count)%count;
}

export function traceGeometryRay(x, y, dx, dy, limit = Infinity, boxes = WORLD.geometry || []) {
  const hits = [];
  const inverseX=Math.abs(dx)<1e-10?null:1/dx,inverseY=Math.abs(dy)<1e-10?null:1/dy;
  for (const box of boxes) {
    let enter = -Infinity, leave = Infinity, enterSide = 0, leaveSide = 0;
    if(inverseX===null){if(x<box.x1||x>box.x2)continue;}
    else{
      const a=(box.x1-x)*inverseX,b=(box.x2-x)*inverseX;
      enter=Math.min(a,b);leave=Math.max(a,b);
    }
    if(inverseY===null){if(y<box.y1||y>box.y2)continue;}
    else{
      const a=(box.y1-y)*inverseY,b=(box.y2-y)*inverseY,near=Math.min(a,b),far=Math.max(a,b);
      if(near>enter){enter=near;enterSide=1;}if(far<leave){leave=far;leaveSide=1;}
    }
    if(leave<Math.max(enter,0) || leave<=0 || enter>limit)continue;
    const inside=enter<=0,distance=inside?leave:enter,side=inside?leaveSide:enterSide;
    if(distance>limit || distance<=0)continue;
    const hitX=x+dx*distance,hitY=y+dy*distance;
    const face=side?(inside?(dy>0?'south':'north'):(dy>0?'north':'south'))
      :(inside?(dx>0?'east':'west'):(dx>0?'west':'east'));
    const u=side?(hitX-box.x1)/(box.x2-box.x1):(hitY-box.y1)/(box.y2-box.y1);
    hits.push({box,distance,entryDistance:Math.max(0,enter),exitDistance:leave,side,face,u:clamp(u,0,1),hitX,hitY});
  }
  return hits.sort((a,b)=>b.distance-a.distance);
}

export function projectGeometrySpan(box, distance, horizon, eye, projection, viewportHeight) {
  const safeDistance=Math.max(.0001,distance),base=box.base || 0,height=box.height || 0;
  const top=horizon+(eye-base-height)*projection/safeDistance;
  const bottom=horizon+(eye-base)*projection/safeDistance;
  return {top,bottom,start:Math.max(0,Math.ceil(top-.5)),end:Math.min(viewportHeight,Math.ceil(bottom-.5))};
}

export function geometryMaterialFace(box, face) {
  if(box.face && face!==box.face)return 'side';
  const axis=box.frontAxis || 'y';
  return ((axis==='x' && (face==='east'||face==='west')) ||
    (axis==='y' && (face==='north'||face==='south'))) ? 'front' : 'side';
}

export function orientTextureU(side, rayX, rayY, u) {
  return ((!side && rayX < 0) || (side && rayY > 0)) ? 1-u : u;
}

function monsterSprite(phase, view = 0) {
  const c = makeCanvas(128, 192), ctx = c.getContext('2d');
  const angle=view*TAU/8,cos=Math.cos(angle),sin=Math.sin(angle),swing=Math.sin(phase);
  const project=([x,y,z=0])=>[64+x*cos-z*sin,y+(x*sin+z*cos)*.07];
  const line = (points, width, shadow, highlight) => {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [color, size, offset] of [[shadow, width, 0], [highlight, width * .38, -1]]) {
      ctx.strokeStyle = color; ctx.lineWidth = size; ctx.beginPath();
      points.map(project).forEach(([x,y],index)=>index?ctx.lineTo(x+offset,y):ctx.moveTo(x+offset,y));
      ctx.stroke();
    }
  };
  const polygon=(points,color)=>{ctx.fillStyle=color;ctx.beginPath();points.map(project).forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();};
  const limbDepth=side=>side*18*sin;
  const sides=[-1,1].sort((a,b)=>limbDepth(a)-limbDepth(b));
  const arm=side=>{
    const gait=-side*swing,hand=[side*(30+gait*2),151-Math.max(0,gait)*4,gait*21];
    line([[side*18,62,0],[side*26,107,gait*12],hand],8,'#17241d','#647159');
    const [hx,hy]=project(hand);ctx.fillStyle='#66725b';ctx.beginPath();ctx.ellipse(hx,hy,3.5,6,0,0,TAU);ctx.fill();
    for(let finger=0;finger<3;finger++)line([[hand[0]-2+finger*2,hand[1]+3,hand[2]],[hand[0]-3+finger*2,hand[1]+13+finger,hand[2]]],1.3,'#172219','#6b765f');
  };
  for(const side of sides){
    const gait=side*swing,lift=Math.max(0,gait)*9,foot=[side*(10+gait*3),183-lift,gait*24];
    line([[side*10,123,0],[side*(12+gait*3),153-lift*.35,gait*12],foot],10,'#101917','#52614d');
    const [fx,fy]=project(foot);ctx.fillStyle='#0b1410';ctx.beginPath();ctx.ellipse(fx-sin*3,fy+2,Math.max(5,8*Math.abs(cos)+4*Math.abs(sin)),4,0,0,TAU);ctx.fill();
  }
  arm(sides[0]);
  const faces=[
    {depth:8*cos,points:[[-18,55,8],[18,55,8],[15,126,8],[4,134,8],[-5,128,8],[-16,131,8]],color:cos>0?'#405b49':'#233c2c'},
    {depth:-8*cos,points:[[-18,55,-8],[18,55,-8],[15,128,-8],[-15,131,-8]],color:'#243d2e'},
    {depth:-18*sin,points:[[-18,55,-8],[-18,55,8],[-16,131,8],[-15,131,-8]],color:'#20392a'},
    {depth:18*sin,points:[[18,55,-8],[18,55,8],[15,126,8],[15,128,-8]],color:'#2d4734'},
  ].sort((a,b)=>a.depth-b.depth);
  for(const face of faces)polygon(face.points,face.color);
  if(cos>.2){
    for(let y=77;y<116;y+=9)line([[-14,y,8],[14,y+3,8]],1,'#708269','#708269');
    const [bx,by]=project([9,70,9]);ctx.fillStyle='#b1aa80';ctx.fillRect(bx-4,by,8*Math.max(.35,cos),6);
    if(cos>.7){ctx.fillStyle='#24372b';ctx.font='4px monospace';ctx.fillText('CT',bx-3,by+4);}
    polygon([[-15,56,9],[-6,65,9],[0,55,10],[6,65,9],[15,56,9]],'#7d8d71');
  }else line([[0,62,-8],[0,121,-8]],1.2,'#52664b','#52664b');
  arm(sides[1]);
  line([[0,53,0],[0,44,1]],9,'#334b33','#8a9877');
  const headWidth=8+6*Math.abs(cos),faceX=64-sin*3;
  ctx.fillStyle=cos<-.2?'#344834':'#809071';ctx.beginPath();ctx.ellipse(64,27,headWidth,23,-.06,0,TAU);ctx.fill();
  ctx.fillStyle='#506849';for(const side of [-1,1]){const [ex,ey]=project([side*13,29,0]);ctx.beginPath();ctx.ellipse(ex,ey,2.5,5,0,0,TAU);ctx.fill();}
  if(cos>.2){
    const face=ctx.createLinearGradient(faceX-headWidth,10,faceX+headWidth,47);face.addColorStop(0,'#b0b597');face.addColorStop(.5,'#82936c');face.addColorStop(1,'#3a5036');
    ctx.fillStyle=face;ctx.beginPath();ctx.ellipse(faceX,26,headWidth-2,21,-.06,0,TAU);ctx.fill();
    for(const side of [-1,1]){const [ex,ey]=project([side*6,23,11]);ctx.fillStyle='#13241b';ctx.beginPath();ctx.ellipse(ex,ey,Math.max(2,4*cos),3.5,0,0,TAU);ctx.fill();ctx.fillStyle='#d8d3a0';ctx.fillRect(ex-.5,ey,1.5,1);}
    const [mx,my]=project([0,38,12]);ctx.fillStyle='#0d1c12';ctx.beginPath();ctx.ellipse(mx,my,4.5*Math.max(.45,cos),8,0,0,TAU);ctx.fill();
    ctx.fillStyle='#bec09b';for(let x=-3;x<=3;x+=2){ctx.fillRect(mx+x*cos,my-6,1,2);ctx.fillRect(mx+x*cos,my+3,1,2);}
    line([[0,24,13],[-2,31,15],[2,31,13]],1,'#526741','#526741');
  }else if(Math.abs(cos)<.2){
    const nose=64-sin*14;polygon([[0,23,9],[0,31,17],[0,33,9]],'#91a17b');
    ctx.fillStyle='#15281a';ctx.beginPath();ctx.ellipse(nose+sin*6,23,2,3,0,0,TAU);ctx.fill();
    ctx.fillStyle='#d8d3a0';ctx.fillRect(nose+sin*6,23,1,1);
    line([[0,37,11],[0,43,10]],2,'#122319','#122319');
  }else{
    line([[0,10,-10],[0,37,-11]],1,'#5b714d','#5b714d');
    polygon([[-6,36,-10],[5,39,-10],[4,47,-7],[-5,47,-7]],'#293f2a');
  }
  return c;
}

const FURNITURE=/^(cabinet|crate|kiosk|generator|door-metal|booth|booth-wall|bench-frame|locker-door|interior-(painted|drawers|enamel|fridge|wood|rack|vending|printer|bin|luggage|safety)|story-luggage|cardboard|tunnel-rib)$/;

function surfaceTexture(type, face, label='') {
  const c = makeCanvas(type === 'train' && face === 'side' ? 1024 : type==='wall-message'?864:type.startsWith('story-')||['booth-title','exit-sign','interior-diagram','interior-roster'].includes(type)?512:256,
    type==='locker-door'&&['front','side'].includes(face)?768:256);
  const ctx = c.getContext('2d'), w=c.width;
  ctx.fillStyle=type==='train'?'#9fa69b':'#56736c';ctx.fillRect(0,0,w,256);
  if(type.startsWith('story-')){
    const paper=['story-map','story-curfew','story-photos','story-documents','story-log'].includes(type);
    ctx.fillStyle=paper?'#b7ad8e':type==='story-luggage'?'#655642':'#3a493e';ctx.fillRect(0,0,w,256);
    if(paper){ctx.strokeStyle='#6c7058';ctx.lineWidth=3;ctx.strokeRect(8,8,w-16,240);}
    const visible=face==='front'||face==='top';
    const words=(value,x,y,size=21,color='#354638')=>{ctx.fillStyle=color;ctx.font=`bold ${size}px monospace`;ctx.fillText(value,x,y);};
    if(visible&&type==='story-map'){
      words(label.split('|')[0]||'CIVIL TRANSIT',20,33,22);
      ctx.lineWidth=8;
      for(const [i,color]of ['#556b54','#7c6544','#783e30'].entries()){
        ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(28,65+i*55);ctx.lineTo(140+i*75,65+i*55);ctx.lineTo(220+i*65,203-i*18);ctx.lineTo(480,203-i*18);ctx.stroke();
      }
      for(let i=0;i<9;i++){const x=44+i*52,y=83+(i%3)*45;ctx.fillStyle='#d1c5a2';ctx.beginPath();ctx.arc(x,y,6,0,TAU);ctx.fill();words(String(i+1).padStart(2,'0'),x+8,y+5,12);}
      ctx.fillStyle='#252e27';for(const [x,y,length]of [[64,106,123],[238,63,158],[330,145,135],[204,213,167]])ctx.fillRect(x,y,length,15);
      words('DISTRICT NAMES WITHHELD',20,244,17,'#753b2b');
    }else if(visible&&type==='story-curfew'){
      words('VISIT THE CENTRAL ARCADE',18,34,23,'#7a775c');ctx.fillStyle='#7c8569';ctx.fillRect(26,65,150,132);ctx.fillStyle='#a59976';for(let i=0;i<4;i++)ctx.fillRect(40+i*33,80,17,98);
      words('TRAVEL / SHOP / RETURN',195,204,17,'#887e61');
      ctx.fillStyle='#c2b494';ctx.fillRect(174,52,315,130);ctx.strokeStyle='#853e2e';ctx.lineWidth=5;ctx.strokeRect(180,58,303,118);
      words('CURFEW',203,105,43,'#833f2f');words('REMAIN INDOORS',198,137,25,'#673d2c');words('CIVIL AUTHORITY / 017',196,160,17,'#673d2c');
      words('ALL TRANSIT PERMITS SUSPENDED',19,237,18,'#633b2c');
    }else if(visible&&type==='story-photos'){
      words('SURVEILLANCE / BEFORE SEAL',18,28,21);
      for(let i=0;i<3;i++){const x=18+i*163;ctx.fillStyle='#d0c6a8';ctx.fillRect(x,43,151,170);ctx.fillStyle='#3c4841';ctx.fillRect(x+7,51,137,137);ctx.strokeStyle='#889381';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+12,180);ctx.lineTo(x+68,68);ctx.lineTo(x+139,180);ctx.moveTo(x+16,82);ctx.lineTo(x+132,82);ctx.stroke();ctx.fillStyle='#788775';ctx.fillRect(x+19,96,100,42);ctx.fillStyle='#273931';for(let j=0;j<4;j++)ctx.fillRect(x+24+j*23,104,15,20);words(`FRAME ${17+i}`,x+10,204,16);}
      ctx.fillStyle='#1d2922';ctx.fillRect(100,113,250,22);words('RESTRICTED ARCHIVE / COPY 01',20,241,18,'#733f2e');
    }else if(visible&&type==='story-documents'){
      ctx.fillStyle='#d1c4a1';ctx.fillRect(22,24,275,171);ctx.fillStyle='#8b977b';ctx.fillRect(39,61,71,86);words('IDENTITY PERMIT',38,49,20);words('ID / 017-01',127,82,17);words('DISTRICT:',127,113,17);ctx.fillStyle='#25382c';ctx.fillRect(126,123,150,16);
      ctx.fillStyle='#c1a777';ctx.fillRect(275,68,209,165);words('RATION CARD',292,96,21);for(let i=0;i<12;i++){ctx.strokeStyle='#58664d';ctx.strokeRect(293+(i%4)*44,112+Math.floor(i/4)*31,34,23);}words('ZONE 12',40,224,26,'#7d402d');words('EVACUATION TAG',191,243,18);
    }else if(visible&&type==='story-log'){
      ctx.fillStyle='#34463f';ctx.font='600 30px "Station Hand", "Segoe Print", cursive';ctx.fillText('Maintenance report 017',23,36);
      ctx.font='25px "Station Hand", "Segoe Print", cursive';
      for(const [i,line]of ['He follows the light.','Keep quiet. Break his line of sight.','The exit and the seals share power.','Once the locks open, leave.'].entries())ctx.fillText(line,24+(i%2)*4,82+i*32);
      ctx.strokeStyle='#5a473b';ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(25,185);ctx.lineTo(287,187);ctx.stroke();ctx.font='24px "Station Hand", "Segoe Print", cursive';ctx.fillText('Do not file the public copy.',23,237);
    }else if(visible&&type==='story-luggage'){
      ctx.fillStyle='#282f25';ctx.fillRect(64,0,20,256);ctx.fillRect(405,0,20,256);ctx.fillStyle='#c0b18c';ctx.fillRect(152,56,202,139);words('EVACUATION',165,84,22);words('ZONE 12',165,128,34);words('NO RETURN',165,163,22,'#7c3c2c');ctx.strokeStyle='#b2a480';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(254,0);ctx.lineTo(254,56);ctx.stroke();
    }else if(visible&&type==='story-clock'){
      ctx.fillStyle='#26392e';ctx.fillRect(0,0,w,256);ctx.fillStyle='#c5bfa1';ctx.beginPath();ctx.ellipse(w/2,128,200,119,0,0,TAU);ctx.fill();ctx.strokeStyle='#384638';ctx.lineWidth=4;
      for(let i=0;i<12;i++){const a=i*TAU/12;ctx.beginPath();ctx.moveTo(w/2+Math.sin(a)*173,128-Math.cos(a)*101);ctx.lineTo(w/2+Math.sin(a)*187,128-Math.cos(a)*111);ctx.stroke();}
      ctx.lineWidth=8;ctx.beginPath();ctx.moveTo(w/2,128);ctx.lineTo(w/2+Math.sin(2.2833*TAU/12)*100,128-Math.cos(2.2833*TAU/12)*62);ctx.moveTo(w/2,128);ctx.lineTo(w/2+Math.sin(17*TAU/60)*155,128-Math.cos(17*TAU/60)*95);ctx.stroke();
    }else if(visible&&(type==='story-recorder'||type==='story-radio')){
      ctx.strokeStyle='#78846e';ctx.lineWidth=5;ctx.strokeRect(12,12,w-24,232);
      if(type==='story-recorder'){
        if(face==='top'){
          for(const x of [143,363]){ctx.fillStyle='#9c9e86';ctx.beginPath();ctx.arc(x,98,72,0,TAU);ctx.fill();ctx.fillStyle='#333d32';ctx.beginPath();ctx.arc(x,98,39,0,TAU);ctx.fill();ctx.fillStyle='#b2b49a';ctx.beginPath();ctx.arc(x,98,9,0,TAU);ctx.fill();}
          ctx.strokeStyle='#242e26';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(143,158);ctx.lineTo(363,158);ctx.stroke();
        }else{for(let i=0;i<5;i++){ctx.fillStyle=i===0?'#81422e':'#8e947c';ctx.fillRect(30+i*92,60,70,78);}words('PLAY / STOP / REWIND',30,178,24,'#bdbb9b');}
        words('SUPERVISOR / TAPE 017',25,219,27,'#bdbb9b');
      }else if(face==='top'){
        ctx.fillStyle='#26382e';ctx.fillRect(112,63,285,40);ctx.strokeStyle='#77806a';ctx.lineWidth=6;ctx.strokeRect(122,50,265,32);words('CIVIL TRANSIT / 017',37,222,27,'#a6ad90');
      }else{
        ctx.fillStyle='#202c24';ctx.fillRect(28,30,241,191);ctx.fillStyle='#798470';for(let y=39;y<220;y+=12)ctx.fillRect(36,y,225,3);ctx.fillStyle='#b4ab7c';ctx.fillRect(290,40,191,47);ctx.fillStyle='#753c2c';ctx.fillRect(384,43,4,41);words('CIVIL TRANSIT',290,123,18,'#c6bea0');words('LOCKDOWN',290,155,23,'#b88556');ctx.fillStyle='#151f18';ctx.beginPath();ctx.arc(338,200,23,0,TAU);ctx.fill();ctx.beginPath();ctx.arc(440,200,23,0,TAU);ctx.fill();
      }
    }
  }else if(type.startsWith('interior-')){
    const palette={wood:'#776950',painted:'#4d6057',upholstery:'#4f5a47',enamel:'#a0a392',fridge:'#979d8c',drawers:'#596960',monitor:'#101b19',controls:'#43544b',records:'#8b8062',printer:'#92958a',vending:'#42574d',bin:'#4b5e55',luggage:'#675345',rack:'#384b43',cable:'#343d32',safety:'#a48f54',damp:'#28372e',tunnel:'#3b4641',parts:'#566a5a',cleaner:'#929c81',diagram:'#293c31',poster:'#b5a786',roster:'#b5ad91',firstaid:'#b0b4a1'};
    const material=type.slice(9);ctx.fillStyle=palette[material]||'#536157';ctx.fillRect(0,0,w,256);
    ctx.strokeStyle='#253c32';ctx.lineWidth=5;
    if(['painted','enamel','fridge','drawers','vending','rack','bin','luggage','printer'].includes(material)){
      ctx.strokeRect(6,6,w-12,244);ctx.fillStyle='#aab09c';ctx.fillRect(10,9,w-20,5);
    }
    if(material==='wood'){
      ctx.strokeStyle='#9a8967';ctx.lineWidth=2;for(let y=20;y<256;y+=27){ctx.beginPath();ctx.moveTo(0,y);ctx.bezierCurveTo(70,y-6,130,y+6,w,y);ctx.stroke();}
      ctx.fillStyle='#3f3b2b';ctx.fillRect(0,245,w,11);
    }
    if(material==='upholstery'){
      ctx.strokeRect(14,15,w-28,226);ctx.fillStyle='#8a8667';
      for(let x=24;x<w-20;x+=12){ctx.fillRect(x,22,5,1);ctx.fillRect(x,234,5,1);}
      ctx.fillStyle='#282f25';ctx.fillRect(33,121,48,5);ctx.fillStyle='#8f8461';ctx.fillRect(37,125,35,3);
    }
    if(material==='drawers'&&face==='front')for(let y=13;y<240;y+=58){ctx.strokeRect(13,y,w-26,52);ctx.fillStyle='#bbc0ab';ctx.fillRect(w*.35,y+18,w*.30,5);ctx.fillStyle='#cabd94';ctx.fillRect(24,y+34,35,10);}
    if(material==='fridge'&&face==='front'){
      ctx.strokeRect(12,12,w-24,71);ctx.strokeRect(12,88,w-24,154);ctx.fillStyle='#384b3e';ctx.fillRect(209,100,11,72);ctx.fillRect(209,27,11,34);
      ctx.strokeStyle='#69786b';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(42,125);ctx.lineTo(105,137);ctx.lineTo(84,161);ctx.stroke();
    }
    if(material==='monitor'){
      ctx.fillStyle='#182620';ctx.fillRect(12,12,w-24,232);ctx.strokeStyle='#526252';ctx.lineWidth=3;ctx.strokeRect(10,10,w-20,236);
      ctx.fillStyle='#304235';ctx.fillRect(24,214,62,3);ctx.fillStyle='#777755';ctx.fillRect(223,231,5,5);
      ctx.strokeStyle='#56604c';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(68,38);ctx.lineTo(92,84);ctx.lineTo(74,101);ctx.stroke();
    }
    if(material==='controls'&&(face==='front'||face==='top')){
      ctx.fillStyle='#192b24';ctx.fillRect(14,14,w-28,88);
      for(const x of [69,183]){
        ctx.fillStyle='#b6b398';ctx.fillRect(x-40,24,80,63);ctx.strokeStyle='#293a30';ctx.lineWidth=2;
        ctx.beginPath();ctx.arc(x,76,32,Math.PI,TAU);ctx.stroke();
        for(let i=0;i<7;i++){const a=Math.PI+i*Math.PI/6;ctx.beginPath();ctx.moveTo(x+Math.cos(a)*27,76+Math.sin(a)*27);ctx.lineTo(x+Math.cos(a)*32,76+Math.sin(a)*32);ctx.stroke();}
        ctx.strokeStyle='#783e2c';ctx.beginPath();ctx.moveTo(x,76);ctx.lineTo(x-19,52);ctx.stroke();
      }
      for(let y=122;y<229;y+=28)for(let x=22;x<237;x+=33){ctx.fillStyle=(x+y)%4?'#a8aa8d':'#7d6240';ctx.fillRect(x,y,12,10);ctx.fillStyle='#23352a';ctx.fillRect(x+3,y+2,6,4);}
    }
    if(material==='records'){
      for(let x=0;x<w;x+=32){ctx.fillStyle=['#8c8669','#746e50','#586957','#8b775b'][Math.floor(x/32)%4];ctx.fillRect(x+1,4,30,248);ctx.fillStyle='#c4baa0';ctx.fillRect(x+6,36,19,36);ctx.fillStyle='#313c2c';ctx.fillRect(x+13,146,6,6);}
      if(face==='top'){ctx.fillStyle='#b4ad91';ctx.fillRect(6,6,w-12,244);ctx.fillStyle='#646d52';for(let y=30;y<233;y+=19)ctx.fillRect(21,y,w-42,2);}
    }
    if(material==='printer'){ctx.fillStyle='#26382d';ctx.fillRect(22,21,w-44,42);ctx.fillRect(25,184,w-50,12);ctx.fillStyle='#c7bea0';ctx.fillRect(51,67,141,108);ctx.fillStyle='#4d5d48';for(let y=86;y<161;y+=13)ctx.fillRect(66,y,106,3);}
    if(material==='vending'&&face==='front'){
      ctx.fillStyle='#abb39a';ctx.font='bold 25px monospace';ctx.textAlign='center';ctx.fillText('DRINKS',128,42);
      ctx.fillStyle='#152b24';ctx.fillRect(22,57,153,133);for(let x=37;x<158;x+=37)for(let y=75;y<175;y+=41){ctx.fillStyle='#59694e';ctx.fillRect(x,y,17,25);}
      ctx.fillStyle='#aeab80';ctx.fillRect(199,97,16,8);ctx.fillRect(199,125,16,8);ctx.fillStyle='#192d22';ctx.fillRect(33,216,140,18);ctx.fillStyle='#9a8760';ctx.fillRect(62,144,118,18);ctx.fillStyle='#25372a';ctx.font='bold 12px monospace';ctx.fillText('OUT OF SERVICE',121,157);
    }
    if(material==='bin'){ctx.fillStyle='#14251e';ctx.fillRect(23,33,w-46,43);ctx.fillStyle='#9ca18a';ctx.fillRect(40,131,w-80,5);}
    if(material==='luggage'){ctx.fillStyle='#352f25';ctx.fillRect(0,48,w,14);ctx.fillRect(0,199,w,12);ctx.fillStyle='#a39770';ctx.fillRect(28,48,22,17);ctx.fillRect(w-50,48,22,17);}
    if(material==='rack'&&face==='front')for(let y=15;y<240;y+=38){ctx.strokeRect(13,y,w-26,31);ctx.fillStyle='#162b22';for(let x=22;x<170;x+=15)ctx.fillRect(x,y+8,7,3);ctx.fillStyle='#92986a';ctx.fillRect(219,y+10,5,5);}
    if(material==='cable'){ctx.fillStyle='#192b20';for(let y=3;y<256;y+=13)ctx.fillRect(0,y,w,4);}
    if(material==='safety'){ctx.fillStyle='#5e5836';for(let x=-256;x<w+256;x+=68){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+37,0);ctx.lineTo(x+293,256);ctx.lineTo(x+256,256);ctx.closePath();ctx.fill();}}
    if(material==='damp'){ctx.fillStyle='#394739';for(let i=0;i<80;i++)ctx.fillRect(hash(i,22)*w,hash(i,24)*256,8+hash(i,25)*21,2);}
    if(material==='tunnel'){ctx.fillStyle='#6c7363';ctx.fillRect(8,0,10,256);ctx.fillStyle='#252f28';ctx.fillRect(w-27,0,18,256);}
    if(material==='parts'){ctx.fillStyle='#a5aa91';ctx.fillRect(18,19,w-36,18);ctx.fillStyle='#24392b';for(let x=30;x<w-20;x+=39){ctx.fillRect(x,88,17,58);ctx.fillRect(x+4,76,9,12);}ctx.fillStyle='#bbb38e';ctx.fillRect(65,190,125,30);}
    if(material==='cleaner'){ctx.fillStyle='#455d49';ctx.fillRect(38,33,w-76,19);ctx.fillStyle='#bcc1a2';ctx.fillRect(42,88,w-84,96);ctx.fillStyle='#586e50';ctx.font='bold 18px monospace';ctx.textAlign='center';ctx.fillText('CLEANER',128,138);}
    if(material==='diagram'&&face==='front'){
      ctx.strokeStyle='#a7aa8e';ctx.lineWidth=4;ctx.strokeRect(5,5,w-10,246);ctx.fillStyle='#c5c6a4';ctx.font='bold 26px monospace';ctx.fillText('CIVIL / SIGNAL ROUTES',22,40);
      ctx.strokeStyle='#ad9859';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(42,170);ctx.lineTo(171,170);ctx.lineTo(225,108);ctx.lineTo(467,108);ctx.stroke();
      for(const [x,y,label]of [[55,170,'01'],[166,170,'02'],[281,108,'03'],[439,108,'EXIT']]){ctx.fillStyle='#a9b18b';ctx.fillRect(x-8,y-8,16,16);ctx.fillStyle='#bec4a3';ctx.font='20px monospace';ctx.fillText(label,x-16,y+38);}
    }
    if(material==='roster'&&face==='front'){
      ctx.fillStyle='#374738';ctx.font='bold 32px monospace';ctx.fillText('DUTY ROSTER / LAST SHIFT',16,44);ctx.strokeStyle='#6f785f';ctx.lineWidth=2;
      for(let y=65;y<245;y+=34){ctx.beginPath();ctx.moveTo(16,y);ctx.lineTo(w-16,y);ctx.stroke();}for(let x=150;x<w;x+=100){ctx.beginPath();ctx.moveTo(x,65);ctx.lineTo(x,235);ctx.stroke();}
      ctx.fillStyle='#5c6651';for(let i=0;i<12;i++)ctx.fillRect(27+(i%4)*116,80+Math.floor(i/4)*51,48,3);
    }
    if(material==='poster'&&face==='front'){
      ctx.fillStyle='#695d43';ctx.font='bold 21px monospace';ctx.fillText('A CITY',25,35);ctx.fillText('CONNECTED',25,61);ctx.fillStyle='#66775e';ctx.beginPath();ctx.moveTo(20,183);ctx.lineTo(128,82);ctx.lineTo(231,183);ctx.closePath();ctx.fill();ctx.fillStyle='#ad875f';ctx.fillRect(29,180,197,15);ctx.fillStyle='#4b5942';ctx.font='bold 22px monospace';ctx.fillText('PLATFORM 01',25,230);
    }
    if(material==='firstaid'&&face==='front'){ctx.strokeRect(8,8,w-16,240);ctx.fillStyle='#48634b';ctx.fillRect(104,41,48,174);ctx.fillRect(41,104,174,48);}
  }else if(type==='countertop'){
    ctx.fillStyle=face==='top'?'#87928c':'#485651';ctx.fillRect(0,0,w,256);
    ctx.fillStyle='#b4bcb4';ctx.fillRect(0,3,w,8);ctx.fillStyle='#303b37';ctx.fillRect(0,241,w,15);
    ctx.strokeStyle='#c0c7bb66';ctx.lineWidth=1;
    for(let i=0;i<45;i++){const x=hash(i,77)*w,y=hash(i,78)*256;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+hash(i,79)*35,y-4);ctx.stroke();}
    ctx.fillStyle='#63534199';for(let i=0;i<15;i++)ctx.fillRect(hash(i,80)*w,hash(i,81)*256,4,3);
  }else if(['evidence-door','evidence-pouch','battery-pack','drag-mark','containment-label','fuse-clue','distant-shadow'].includes(type)){
    const colors={'evidence-door':'#38463f','evidence-pouch':'#9b302b','battery-pack':'#8d9d70','drag-mark':'#263029','containment-label':'#b2a278','fuse-clue':'#968c68','distant-shadow':'#111913'};
    ctx.fillStyle=colors[type];ctx.fillRect(0,0,w,256);
    if(type==='evidence-pouch'){ctx.fillStyle='#c2ac83';ctx.fillRect(48,45,w-96,140);ctx.fillStyle='#342a25';ctx.font='bold 40px monospace';ctx.fillText('017',65,133);ctx.fillStyle='#242e29';ctx.fillRect(12,14,w-24,10);}
    if(type==='battery-pack'){ctx.fillStyle='#303a2c';ctx.fillRect(0,0,w,25);ctx.fillRect(0,231,w,25);ctx.fillStyle='#e0d9af';ctx.font='bold 38px monospace';ctx.fillText('+',w/2-14,100);ctx.fillRect(w/2-30,150,60,8);}
    if(['evidence-door','containment-label','fuse-clue'].includes(type)){ctx.fillStyle='#d4c995';ctx.font='bold 24px monospace';ctx.textAlign='center';for(const [i,line] of (type==='containment-label'?'CONTAINMENT 017|DO NOT RELEASE':label||'SPARE FUSE').split('|').entries())ctx.fillText(line,w/2,85+i*65);}
    if(type==='containment-label'){ctx.strokeStyle='#28352b';ctx.lineWidth=8;for(let i=0;i<5;i++){ctx.beginPath();ctx.moveTo(15+i*35,20);ctx.lineTo(64+i*35,240);ctx.stroke();}}
  }else if(['fuse-body','fuse-metal','note-paper','pickup-shadow','pickup-indicator','door-metal','corpse-cloth','corpse-skin','corpse-head','corpse-shoe'].includes(type)){
    const colors={'fuse-body':'#d6c79b','fuse-metal':'#8c9990','note-paper':'#c6b995','pickup-shadow':'#101810','pickup-indicator':'#b5ce8b','door-metal':'#40564c','corpse-cloth':'#3e4d48','corpse-skin':'#8a8977','corpse-head':'#96917e','corpse-shoe':'#171e1a'};
    ctx.fillStyle=colors[type];ctx.fillRect(0,0,w,256);
    if(type==='note-paper'&&face==='top'){
      // Joined pen strokes vary in height, pressure and spacing; never bars
      // pretending to be text. These tiny marks are cached into the surface.
      ctx.strokeStyle='#38483d';ctx.lineWidth=1.6;
      for(let row=0;row<9;row++){
        const y=35+row*21,end=155+hash(row,4)*72;
        for(let x=19;x<end;x+=21+hash(x,row)*7){
          ctx.globalAlpha=.60+hash(x,row)*.32;ctx.beginPath();ctx.moveTo(x,y);
          for(let k=0;k<4;k++){const xx=x+k*5,h=4+hash(xx,row)*9;ctx.bezierCurveTo(xx+1,y-h,xx+5,y-h,xx+4,y+1);}
          ctx.stroke();
        }
      }
      ctx.globalAlpha=1;ctx.strokeStyle='#75634455';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(w*.48,0);ctx.lineTo(w*.53,256);ctx.stroke();
      ctx.strokeStyle='#f3dfb24d';ctx.beginPath();ctx.moveTo(w*.48+2,0);ctx.lineTo(w*.53+2,256);ctx.stroke();
      ctx.strokeStyle='#66543e44';ctx.lineWidth=5;ctx.strokeRect(2,2,w-4,252);
    }
    if(type==='fuse-body'){ctx.fillStyle='#7b7153';ctx.fillRect(38,0,7,256);ctx.fillRect(w-42,0,7,256);if(face==='top'){ctx.font='bold 33px monospace';ctx.fillText('250V',69,155);}}
    if(type==='fuse-metal'){ctx.fillStyle='#bbc2ad';ctx.fillRect(0,22,w,15);ctx.fillRect(0,92,w,8);ctx.fillStyle='#526358';ctx.fillRect(0,206,w,26);}
    if(type==='door-metal'){ctx.strokeStyle='#829286';ctx.lineWidth=5;ctx.strokeRect(8,8,w-16,240);ctx.fillStyle='#293c31';ctx.fillRect(23,221,210,20);}
    if(type==='corpse-cloth'){ctx.fillStyle='#2f3e37';ctx.fillRect(0,0,w,38);ctx.fillStyle='#68756a';ctx.fillRect(68,91,50,32);ctx.fillStyle='#a49867';ctx.fillRect(73,96,32,8);ctx.strokeStyle='#23342d';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(w*.5,40);ctx.lineTo(w*.5,256);ctx.stroke();for(let y=67;y<240;y+=36){ctx.fillStyle='#7f8777';ctx.fillRect(125,y,4,4);}}
    if(type==='corpse-head'){
      ctx.fillStyle='#373b32';ctx.fillRect(0,0,w,59);for(let x=0;x<w;x+=11)ctx.fillRect(x,56,7,9+(x%4)*3);
      if(face==='front'){ctx.fillStyle='#595c50';ctx.fillRect(94,111,22,4);ctx.fillRect(139,113,22,4);ctx.fillStyle='#aca48d';ctx.fillRect(124,117,7,24);ctx.fillStyle='#665b50';ctx.fillRect(117,159,26,4);}
    }
    if(['corpse-cloth','corpse-head','corpse-skin','corpse-shoe'].includes(type)){
      const head=type==='corpse-head',cloth=type==='corpse-cloth';
      const cx=head?153:cloth?143:137,cy=head?157:cloth?142:166;
      ctx.fillStyle=cloth?'#482019':'#591c15';ctx.beginPath();
      for(let i=0;i<=36;i++){const a=i*Math.PI/18,r=1+Math.sin(i*7.4)*.18+Math.cos(i*2.9)*.12;const x=cx+Math.cos(a)*(head?36:57)*r,y=cy+Math.sin(a)*(head?33:66)*r;i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.fill();
      for(let i=0;i<95;i++){const x=hash(i,11)*w,y=55+hash(i,16)*191;if(hash(i,25)>.32){ctx.fillStyle=i%3?'#62251b':'#321614';ctx.fillRect(x,y,1+hash(i,39)*4,1+hash(i,44)*5);}}
      for(let i=0;i<9;i++){const x=cx-24+i*7;ctx.strokeStyle=i%3?'#561e17':'#763128';ctx.lineWidth=2+i%3;ctx.beginPath();ctx.moveTo(x,cy);ctx.lineTo(x+Math.sin(i)*3,Math.min(255,cy+43+hash(i,18)*51));ctx.stroke();}
      ctx.strokeStyle='#9d5840';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(cx-11,cy+14);ctx.lineTo(cx-6,cy+28);ctx.stroke();
    }
  }else if(type==='guard-blood'){
    ctx.fillStyle='#34140f';ctx.fillRect(0,0,w,256);
    for(let i=0;i<190;i++){ctx.fillStyle=i%4?'#4c1912':'#6b2a1c';ctx.beginPath();ctx.ellipse(hash(i,6)*w,hash(i,7)*256,4+hash(i,8)*23,2+hash(i,9)*8,hash(i,10)*6.28,0,TAU);ctx.fill();}
    ctx.strokeStyle='#995c43';ctx.lineWidth=1;for(let i=0;i<16;i++){const x=hash(i,13)*w,y=hash(i,14)*256;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+6,y+2);ctx.stroke();}
  }else if(type==='wall-message'){
    ctx.fillStyle='#4a5140';ctx.fillRect(0,0,w,256);
    ctx.fillStyle='#b2a37e';ctx.beginPath();ctx.moveTo(9,9);ctx.lineTo(w-15,6);ctx.lineTo(w-7,222);ctx.lineTo(w-44,211);ctx.lineTo(w-67,247);ctx.lineTo(129,242);ctx.lineTo(104,224);ctx.lineTo(13,246);ctx.closePath();ctx.fill();
    if(face==='front'){
      ctx.fillStyle='#948256';ctx.beginPath();ctx.arc(161,123,103,Math.PI,TAU);ctx.fill();
      for(const [x,y,r,shirt]of [[111,77,24,'#445746'],[207,82,23,'#586448'],[160,123,18,'#7b7251']]){
        ctx.fillStyle=shirt;ctx.beginPath();ctx.moveTo(x-r*1.5,214);ctx.lineTo(x-r*1.3,y+34);ctx.lineTo(x,y+21);ctx.lineTo(x+r*1.4,y+35);ctx.lineTo(x+r*1.6,214);ctx.closePath();ctx.fill();
        ctx.fillStyle='#d4bf93';ctx.beginPath();ctx.ellipse(x,y,r,r*1.23,0,0,TAU);ctx.fill();
        ctx.fillStyle='#3b4435';ctx.beginPath();ctx.arc(x,y-9,r,Math.PI,TAU);ctx.fill();ctx.fillRect(x-10,y-1,5,2);ctx.fillRect(x+6,y-1,5,2);ctx.fillRect(x-5,y+15,10,2);
      }
      ctx.strokeStyle='#c5b58c';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(125,119);ctx.lineTo(149,143);ctx.lineTo(177,140);ctx.lineTo(194,123);ctx.stroke();
      const lines=label.split('|');ctx.textAlign='center';ctx.fillStyle='#384a3c';ctx.font='bold 80px monospace';ctx.fillText(lines[0]||'ORDER',w*.67,105);ctx.font='bold 72px monospace';ctx.fillText(lines[1]||'IS SAFETY',w*.67,184);ctx.font='15px monospace';ctx.fillText('CIVIL AUTHORITY / A SECURE FUTURE',w*.67,217);
      ctx.strokeStyle='#ded0a65c';ctx.lineWidth=2;for(let i=0;i<22;i++){const x=hash(i,77)*w,y=hash(i,55)*256;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+11+hash(i,8)*44,y+hash(i,7)*5);ctx.stroke();}
    }
  }else if(type==='booth-notice'){
    ctx.fillStyle='#c5b992';ctx.fillRect(0,0,w,256);ctx.strokeStyle='#645c44';ctx.lineWidth=3;ctx.strokeRect(7,7,w-14,242);
    ctx.fillStyle='#3c4839';ctx.textAlign='center';ctx.font='600 23px "Station Hand", "Segoe Print", cursive';ctx.fillText('Emergency circuit',w/2,34);ctx.font='600 28px "Station Hand", "Segoe Print", cursive';ctx.fillText('3 fuses missing',w/2,65);
    ctx.font='18px "Station Hand", "Segoe Print", cursive';for(const [i,line]of ['Staff / Signal / Platform','Generator: North maintenance','Northeast corner'].entries())ctx.fillText(line,w/2+(i%2)*2,94+i*24);
    ctx.strokeStyle='#4d5942';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(48,213);ctx.lineTo(48,163);ctx.lineTo(201,163);ctx.moveTo(187,153);ctx.lineTo(201,163);ctx.lineTo(187,173);ctx.stroke();ctx.fillStyle='#753a2d';ctx.fillRect(206,152,24,22);ctx.font='11px monospace';ctx.fillText('N',34,177);ctx.fillText('INSTALL / LEVER / BOOTH TAPE / EXIT',w/2,240);
  }else if(type==='exit-sign'){
    ctx.fillStyle='#154b37';ctx.fillRect(0,0,w,256);ctx.strokeStyle='#d0d8b6';ctx.lineWidth=8;ctx.strokeRect(8,12,w-16,232);
    if(face==='front'){ctx.textAlign='center';ctx.fillStyle='#e2e7c9';ctx.font='bold 143px monospace';ctx.fillText('EXIT',213,183);ctx.strokeStyle='#e2e7c9';ctx.lineWidth=14;ctx.beginPath();ctx.moveTo(432,195);ctx.lineTo(432,73);ctx.moveTo(395,112);ctx.lineTo(432,73);ctx.lineTo(469,112);ctx.stroke();}
  }else if(type==='exit-panel'){
    ctx.fillStyle=face==='front'?'#637368':'#344a3e';ctx.fillRect(0,0,w,256);ctx.strokeStyle='#293e32';ctx.lineWidth=6;ctx.strokeRect(6,6,w-12,244);
    ctx.strokeStyle='#899587';ctx.lineWidth=3;ctx.strokeRect(17,20,w-34,216);ctx.fillStyle='#425848';ctx.fillRect(25,37,w-50,82);ctx.fillRect(25,165,w-50,59);
    ctx.fillStyle='#a39764';ctx.fillRect(29,127,w-58,21);ctx.fillStyle='#293e31';for(let x=35;x<w-30;x+=18)ctx.fillRect(x,133,8,9);
  }else if(['tool-steel','tool-handle','rag','cardboard','worktop'].includes(type)){
    ctx.fillStyle=({ 'tool-steel':'#8a9690','tool-handle':'#80513c',rag:'#777d67',cardboard:'#927e56',worktop:'#8f805d'})[type];ctx.fillRect(0,0,w,256);
    if(type==='tool-steel'){ctx.fillStyle='#c0c9b4';ctx.fillRect(0,15,w,22);ctx.fillStyle='#4e6657';ctx.fillRect(0,225,w,25);}
    if(type==='tool-handle'){ctx.fillStyle='#452f26';for(let x=22;x<w;x+=26)ctx.fillRect(x,0,6,256);}
    if(type==='rag'){ctx.strokeStyle='#455948';ctx.lineWidth=3;for(let y=15;y<256;y+=29){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y+11);ctx.stroke();}}
    if(type==='cardboard'){ctx.fillStyle='#4c4430';ctx.fillRect(0,0,w,8);ctx.fillRect(0,249,w,7);ctx.strokeStyle='#b9a071';ctx.lineWidth=2;for(let x=12;x<w;x+=16){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+2,256);ctx.stroke();}if(face==='front'){ctx.fillStyle='#baab84';ctx.fillRect(66,82,124,76);ctx.fillStyle='#5c5b41';ctx.font='bold 26px monospace';ctx.textAlign='center';ctx.fillText('PARTS',128,129);}}
    if(type==='worktop'){ctx.strokeStyle='#625c40';ctx.lineWidth=2;for(let y=9;y<256;y+=15){ctx.beginPath();ctx.moveTo(0,y);ctx.bezierCurveTo(70,y+5,180,y-4,w,y+1);ctx.stroke();}if(face==='top'){ctx.fillStyle='#3a453280';ctx.beginPath();ctx.ellipse(190,133,39,59,-.15,0,TAU);ctx.fill();ctx.fillStyle='#b3a27a';ctx.fillRect(28,11,117,9);ctx.fillStyle='#2c3c2d';for(const x of [9,245])for(const y of [13,242])ctx.fillRect(x,y,5,5);}}
  }else if(type==='train-bellows') {
    ctx.fillStyle='#202a27';ctx.fillRect(0,0,w,256);
    for(let x=0;x<w;x+=24){ctx.fillStyle='#546159';ctx.fillRect(x,8,7,240);ctx.fillStyle='#101b18';ctx.fillRect(x+10,0,9,256);}
  } else if(type==='train-bogie') {
    ctx.fillStyle='#101a17';ctx.fillRect(0,0,w,256);
    ctx.fillStyle='#34443b';ctx.fillRect(0,65,w,70);
    for(const x of [53,203]){ctx.fillStyle='#07110e';ctx.beginPath();ctx.ellipse(x,157,48,84,0,0,TAU);ctx.fill();ctx.fillStyle='#6d7767';ctx.beginPath();ctx.ellipse(x,157,22,40,0,0,TAU);ctx.fill();}
  } else if(type==='tunnel-rib') {
    ctx.fillStyle='#404940';ctx.fillRect(0,0,w,256);ctx.fillStyle='#74806b';ctx.fillRect(8,0,9,256);
    ctx.fillStyle='#18221c';ctx.fillRect(w-22,0,14,256);
    for(let y=18;y<256;y+=55){ctx.fillStyle='#92967c';ctx.fillRect(25,y,7,7);ctx.fillRect(w-32,y,7,7);}
  } else if(type==='train'&&(face==='top'||face==='bottom')) {
    ctx.fillStyle=face==='top'?'#65736b':'#19251f';ctx.fillRect(0,0,w,256);
    ctx.strokeStyle='#38493f';ctx.lineWidth=3;for(let x=20;x<w;x+=36){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,256);ctx.stroke();}
  } else if(type==='train') {
    ctx.fillStyle='#657770';ctx.fillRect(0,0,w,20);ctx.fillStyle='#354e46';ctx.fillRect(0,181,w,27);
    ctx.fillStyle='#b49854';ctx.fillRect(0,209,w,7);ctx.fillStyle='#394e46';ctx.fillRect(0,224,w,32);
    ctx.strokeStyle='#637870';ctx.lineWidth=2;for(let x=0;x<w;x+=64){ctx.beginPath();ctx.moveTo(x,18);ctx.lineTo(x,220);ctx.stroke();}
    if(face==='side') {
      for(let x=20;x<w-20;x+=96){
        ctx.fillStyle='#2b3e3b';ctx.fillRect(x,47,68,70);ctx.fillStyle='#0a1e1f';ctx.fillRect(x+5,52,58,59);
        ctx.fillStyle='#5c7c78';ctx.fillRect(x+8,55,3,51);ctx.strokeStyle='#6d817a';ctx.beginPath();ctx.moveTo(x+11,58);ctx.lineTo(x+60,90);ctx.stroke();
      }
      for(const x of [130,445,760]) {
        ctx.fillStyle='#778b80';ctx.fillRect(x,29,61,193);ctx.strokeStyle='#283e36';ctx.strokeRect(x,29,61,193);
        for(const dx of [5,34]){ctx.fillStyle='#182e2d';ctx.fillRect(x+dx,49,21,78);ctx.fillStyle='#526e64';ctx.fillRect(x+dx,142,21,69);}
        ctx.fillStyle='#2b453b';ctx.fillRect(x+29,29,3,191);ctx.fillStyle='#c9c8a1';ctx.fillRect(x+22,135,16,3);
      }
      ctx.fillStyle='#c7ceb4';ctx.font='bold 15px monospace';ctx.fillText('CIVIL TRANSIT  —  017',23,241);ctx.font='10px monospace';ctx.fillText('OUT OF SERVICE',w-133,241);
    } else {
      ctx.fillStyle='#203d36';ctx.fillRect(16,22,w-32,27);ctx.fillStyle='#d0c995';ctx.font='bold 15px monospace';ctx.textAlign='center';ctx.fillText('01  /  LAST TRAIN',w/2,41);
      ctx.fillStyle='#1b3330';ctx.fillRect(24,57,w-48,96);ctx.fillStyle='#091d21';ctx.fillRect(30,63,94,81);ctx.fillRect(132,63,94,81);
      ctx.strokeStyle='#5b7771';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(42,70);ctx.lineTo(111,105);ctx.moveTo(144,73);ctx.lineTo(215,109);ctx.stroke();
      ctx.fillStyle='#929d8b';ctx.fillRect(43,166,170,24);ctx.fillStyle='#e6ce87';ctx.fillRect(25,168,20,13);ctx.fillRect(211,168,20,13);
      ctx.fillStyle='#b4b897';ctx.font='bold 17px monospace';ctx.fillText('TRANSIT 017',w/2,207);ctx.fillStyle='#132921';ctx.fillRect(105,233,46,23);
    }
    ctx.fillStyle='#16281f';for(const x of [18,w-55]){ctx.fillRect(x,235,37,21);ctx.fillStyle='#667067';ctx.fillRect(x+5,239,27,5);ctx.fillStyle='#16281f';}
  } else if(type==='booth') {
    ctx.fillStyle='#465e51';ctx.fillRect(0,0,w,256);ctx.fillStyle='#223c2f';ctx.fillRect(0,222,w,34);
    ctx.strokeStyle='#71816a';ctx.lineWidth=3;for(let x=0;x<w;x+=64)ctx.strokeRect(x+4,13,56,196);
  } else {
    const wood=['crate','plank','worktop'].includes(type);
    ctx.fillStyle=wood?'#736046':'#4f6559';ctx.fillRect(0,0,w,256);
    if(face==='top'||face==='bottom'){
      ctx.fillStyle=wood?'#92764f':type.startsWith('bench')?'#718674':'#65786a';ctx.fillRect(0,0,w,256);
      ctx.strokeStyle=wood?'#57452f':'#364c41';ctx.lineWidth=2;
      for(let n=16;n<256;n+=32){ctx.beginPath();ctx.moveTo(0,n);ctx.lineTo(w,n+(wood?2:8));ctx.stroke();}
      if(type==='plank'){
        ctx.strokeStyle='#baa077';ctx.lineWidth=1;
        for(let n=4;n<256;n+=24){ctx.beginPath();ctx.moveTo(0,n);ctx.lineTo(w,n+3);ctx.stroke();}
        ctx.fillStyle='#332b1e';for(const x of [12,w-15])for(const y of [19,236])ctx.fillRect(x,y,3,3);
      }
      if(face==='bottom'){ctx.fillStyle='#18271a80';ctx.fillRect(0,0,w,256);}
    }else if(type==='booth-title'){
      ctx.fillStyle='#173a30';ctx.fillRect(0,0,w,256);ctx.strokeStyle='#aeb395';ctx.lineWidth=9;ctx.strokeRect(7,14,w-14,228);
      if(face==='front'){ctx.fillStyle='#e0d5a7';ctx.font='bold 108px monospace';ctx.textAlign='center';ctx.fillText(label||'TICKETS',w/2,170);}
    }else if(type==='booth-wall'||type==='booth-interior'){
      ctx.fillStyle=type==='booth-interior'?'#172e25':'#4b6556';ctx.fillRect(0,0,w,256);
      ctx.fillStyle='#1e382c';ctx.fillRect(0,232,w,24);ctx.strokeStyle='#84947e';ctx.lineWidth=3;ctx.strokeRect(6,6,w-12,244);
      for(let x=28;x<w;x+=64){ctx.fillStyle='#2b4435';ctx.fillRect(x,15,2,209);}
    }else if(type==='glass'){
      ctx.fillStyle='#5d8a83';ctx.fillRect(0,0,w,256);ctx.strokeStyle='#c3d2b8';ctx.lineWidth=3;
      ctx.beginPath();ctx.moveTo(8,31);ctx.lineTo(w-26,161);ctx.moveTo(13,43);ctx.lineTo(w-27,176);ctx.stroke();
      ctx.fillStyle='#bacdb830';ctx.fillRect(26,30,24,188);ctx.fillStyle='#203931';ctx.fillRect(141,46,3,142);
    }else if(type==='paper'){
      ctx.fillStyle='#bdb391';ctx.fillRect(0,0,w,256);ctx.strokeStyle='#77684d';ctx.lineWidth=4;ctx.strokeRect(6,7,w-12,241);
      if(face==='front'){
        ctx.fillStyle='#353c2c';ctx.textAlign='center';ctx.font='bold 32px monospace';ctx.fillText(label||'NOTICE',w/2,67);
        if(label!=='CLOSED'){ctx.fillStyle='#6b6449';for(let y=91;y<227;y+=19)ctx.fillRect(25,y,y===167?142:w-50,4);}
      }
    }else if(type==='locker-door'){
      const h=c.height;ctx.fillStyle='#617568';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#253e31';ctx.lineWidth=7;ctx.strokeRect(5,5,w-10,h-10);
      if(face==='front'){
        ctx.fillStyle='#243c2e';for(let y=141;y<255;y+=24)ctx.fillRect(35,y,w-70,12);
        ctx.fillStyle='#c5bc94';ctx.fillRect(86,50,84,54);ctx.fillStyle='#344434';ctx.textAlign='center';ctx.font='bold 36px monospace';if(label)ctx.fillText(label,128,91);
        ctx.fillStyle='#1d372a';ctx.fillRect(190,363,19,144);ctx.fillStyle='#b1ad8b';ctx.fillRect(194,372,5,114);
        ctx.strokeStyle='#9c8968';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(31,471);ctx.lineTo(120,444);ctx.lineTo(157,471);ctx.stroke();
      }
    }else if(type==='metal-frame'||type==='vice'){
      ctx.fillStyle=type==='vice'?'#61786a':'#3f594a';ctx.fillRect(0,0,w,256);ctx.fillStyle='#9ba993';ctx.fillRect(9,0,16,256);ctx.fillStyle='#1b3426';ctx.fillRect(w-20,0,14,256);
      if(type==='vice'){ctx.strokeStyle='#253d2d';ctx.lineWidth=3;for(let y=12;y<256;y+=24){ctx.beginPath();ctx.moveTo(30,y);ctx.lineTo(w-30,y);ctx.stroke();}}
    }else if(type==='worktop'||type==='countertop'){
      ctx.fillStyle=type==='worktop'?'#897152':'#777e6a';ctx.fillRect(0,0,w,256);
      if(face==='top'){
        ctx.strokeStyle=type==='worktop'?'#62513c':'#666e5d';ctx.lineWidth=1;
        for(let y=18;y<256;y+=31){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y+2);ctx.stroke();}
        ctx.strokeStyle='#3e433433';ctx.lineWidth=4;ctx.beginPath();ctx.arc(w*.72,83,24,.3,5.5);ctx.stroke();
        ctx.strokeStyle='#c1ad832e';ctx.lineWidth=2;
        for(let i=0;i<24;i++){const x=hash(i,42)*w,y=hash(i,43)*256;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+12+hash(i,44)*28,y-4);ctx.stroke();}
      }else{ctx.fillStyle='#b1a080';ctx.fillRect(0,0,w,12);ctx.fillStyle='#443f30';ctx.fillRect(0,223,w,33);}
    }else if(type.startsWith('fuse-slot')){
      ctx.fillStyle='#293e30';ctx.fillRect(0,0,w,256);ctx.strokeStyle='#b7b59a';ctx.lineWidth=9;ctx.strokeRect(7,7,w-14,242);
      ctx.fillStyle='#13281c';ctx.fillRect(46,27,w-92,202);
      if(type.includes('-on')){ctx.fillStyle='#dfd4a7';ctx.fillRect(79,39,98,178);ctx.fillStyle='#6a7254';ctx.fillRect(83,39,90,25);ctx.fillRect(83,192,90,25);}
    }else if(type.startsWith('power-status')){
      ctx.fillStyle=type.includes('-on')?'#9dc96c':'#633d29';ctx.fillRect(0,0,w,256);ctx.strokeStyle='#bdbe9b';ctx.lineWidth=13;ctx.strokeRect(8,8,w-16,240);
    }else if(type.startsWith('lever')){
      ctx.fillStyle='#1d3327';ctx.fillRect(0,0,w,256);ctx.fillStyle='#7c876d';ctx.fillRect(99,26,58,204);
      ctx.fillStyle='#b09d61';ctx.fillRect(44,type.includes('-on')?146:12,w-88,98);
    }else if(type==='cabinet'){
      ctx.fillStyle='#293e34';ctx.fillRect(0,0,w,14);ctx.fillRect(0,241,w,15);
      if(face==='front')for(let x=8;x<w;x+=80){
        ctx.strokeStyle='#283d31';ctx.lineWidth=3;ctx.strokeRect(x,17,74,219);
        ctx.fillStyle='#273b30';for(let y=32;y<65;y+=7)ctx.fillRect(x+12,y,47,3);
        ctx.fillStyle='#a69c74';ctx.fillRect(x+55,111,4,25);
      }
    }else if(type==='kiosk'){
      ctx.fillStyle='#253c31';ctx.fillRect(0,0,w,24);ctx.fillRect(0,224,w,32);
      if(face==='front'){
        ctx.fillStyle='#c1bea0';ctx.textAlign='center';ctx.font='bold 18px monospace';ctx.fillText(label||'TICKETS',w/2,47);
        ctx.fillStyle='#172b26';ctx.fillRect(29,61,w-58,67);ctx.fillStyle='#60704e';ctx.font='13px monospace';ctx.fillText(label==='INTERCOM'?'NO SIGNAL':'OUT OF SERVICE',w/2,99);
        ctx.fillStyle='#324735';ctx.fillRect(34,140,121,38);ctx.fillStyle='#aea382';for(let y=145;y<173;y+=10)for(let x=44;x<143;x+=24)ctx.fillRect(x,y,13,5);
        ctx.fillStyle='#b3a47a';ctx.fillRect(177,145,20,5);ctx.fillStyle='#15261e';ctx.fillRect(36,191,w-72,13);
      }
    }else if(type==='generator'){
      if(face==='front'){
        ctx.fillStyle='#23372c';ctx.fillRect(10,12,w-20,70);ctx.fillStyle='#c7c29e';ctx.textAlign='center';ctx.font='bold 17px monospace';ctx.fillText('POWER CONTROL',w/2,41);
        ctx.fillStyle='#897849';ctx.fillRect(30,56,55,9);ctx.fillRect(95,56,29,9);
        ctx.strokeStyle='#21382b';ctx.lineWidth=4;ctx.strokeRect(7,5,w-14,245);
        ctx.fillStyle='#c0a95d';ctx.font='14px monospace';ctx.fillText('HIGH VOLTAGE',98,214);
      }
    }else if(type==='exit'){
      ctx.fillStyle='#243d32';ctx.fillRect(0,0,w,256);
      if(face==='front'){
        ctx.fillStyle='#586e46';ctx.fillRect(8,8,w-16,35);ctx.fillStyle='#dde0bd';ctx.textAlign='center';ctx.font='bold 23px monospace';ctx.fillText('EXIT ↑',w/2,35);
        ctx.strokeStyle='#759080';ctx.lineWidth=5;ctx.strokeRect(10,50,113,192);ctx.strokeRect(133,50,113,192);
        ctx.fillStyle='#a6ae90';ctx.fillRect(39,148,179,6);
      }
    }else if((type==='broken-door'||type==='boarded-door')&&face==='side'){
      ctx.fillStyle='#3d5042';ctx.fillRect(0,0,w,256);ctx.fillStyle='#8a9782';ctx.fillRect(9,0,13,256);ctx.fillStyle='#243b2d';ctx.fillRect(w-24,0,17,256);
      ctx.fillStyle='#9a9878';ctx.fillRect(104,42,39,8);ctx.fillRect(104,200,39,8);
    }else if(type==='broken-door'||type==='boarded-door'){
      ctx.fillStyle='#3a4a3f';ctx.fillRect(0,0,w,256);ctx.strokeStyle='#889082';ctx.lineWidth=6;ctx.strokeRect(6,8,w-12,241);
      ctx.fillStyle='#111e17';ctx.beginPath();ctx.moveTo(53,35);ctx.lineTo(149,19);ctx.lineTo(177,61);ctx.lineTo(157,117);ctx.lineTo(105,95);ctx.lineTo(50,121);ctx.closePath();ctx.fill();
      ctx.strokeStyle='#a5aa90';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(53,35);ctx.lineTo(65,64);ctx.lineTo(91,57);ctx.moveTo(149,19);ctx.lineTo(138,62);ctx.lineTo(157,80);ctx.stroke();
      ctx.fillStyle='#aa9770';ctx.fillRect(210,136,9,24);ctx.strokeStyle='#704b34';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(44,149);ctx.lineTo(199,242);ctx.moveTo(172,157);ctx.lineTo(108,231);ctx.stroke();
      if(type==='boarded-door'&&face==='front'){
        for(const [y,angle] of [[81,.19],[147,-.22],[209,.08]]){
          ctx.save();ctx.translate(w/2,y);ctx.rotate(angle);ctx.fillStyle='#80633e';ctx.fillRect(-w/2,-17,w,34);
          ctx.strokeStyle='#b18b55';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-w/2,-9);ctx.lineTo(w/2,-6);ctx.moveTo(-w/2,10);ctx.lineTo(w/2,12);ctx.stroke();
          ctx.fillStyle='#28281b';for(const x of [-w/2+19,w/2-23]){ctx.fillRect(x,-10,4,4);ctx.fillRect(x,8,4,4);}ctx.restore();
        }
      }
    }else if(type==='plank'){
      ctx.fillStyle=face==='side'?'#5f4930':'#856845';ctx.fillRect(0,0,w,256);
      ctx.strokeStyle=face==='side'?'#b79768':'#aa8758';ctx.lineWidth=2;
      for(let y=13;y<256;y+=21){ctx.beginPath();ctx.moveTo(0,y);ctx.bezierCurveTo(w*.3,y+3,w*.7,y-2,w,y+2);ctx.stroke();}
      ctx.fillStyle='#443522';ctx.fillRect(0,0,w,8);ctx.fillRect(0,248,w,8);
      if(face==='front')for(const x of [12,w-16]){ctx.fillStyle='#241e19';ctx.fillRect(x,31,4,4);ctx.fillRect(x,217,4,4);}
    }else if(type==='crate'){
      ctx.strokeStyle='#3b3023';ctx.lineWidth=4;
      for(let y=0;y<256;y+=42){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
      ctx.strokeStyle='#a28a5c';ctx.lineWidth=2;for(let n=0;n<32;n++){const y=hash(n,14)*256;ctx.beginPath();ctx.moveTo(hash(n,9)*w,y);ctx.lineTo(hash(n,9)*w+42,y+3);ctx.stroke();}
      if(type==='crate'){ctx.fillStyle='#483e2d';ctx.fillRect(23,0,16,256);ctx.fillRect(w-39,0,16,256);}
      ctx.fillStyle='#24271d';for(let y=18;y<256;y+=42){ctx.fillRect(16,y,4,4);ctx.fillRect(w-20,y,4,4);}
    }else if(type==='bench-seat'||type==='bench-slat'){
      ctx.fillStyle=type==='bench-seat'?'#536d60':'#435d50';ctx.fillRect(0,0,w,256);
      ctx.fillStyle='#aab5a0';ctx.fillRect(0,5,w,14);
      ctx.fillStyle='#1d3329';ctx.fillRect(0,227,w,24);
      ctx.strokeStyle='#78917f';ctx.lineWidth=2;
      for(let x=16;x<w;x+=52){ctx.beginPath();ctx.moveTo(x,28);ctx.lineTo(x+3,215);ctx.stroke();}
      ctx.fillStyle='#9c9f83';for(const x of [15,w-19]){ctx.fillRect(x,40,4,4);ctx.fillRect(x,190,4,4);}
    }else if(type==='bench-frame'){
      ctx.fillStyle='#31483c';ctx.fillRect(0,0,w,256);
      ctx.fillStyle='#7f9580';ctx.fillRect(11,0,17,256);
      ctx.fillStyle='#182f25';ctx.fillRect(w-25,0,14,256);
      ctx.fillStyle='#b4bba2';for(let y=35;y<256;y+=87)ctx.fillRect(16,y,6,6);
    }else if(type==='sign'){
      ctx.fillStyle='#253b30';ctx.fillRect(0,0,w,256);
    }
  }
  // Bake edge wear into existing opaque materials; never add a render pass.
  if(['locker-body','locker-door','door-metal','bench-seat','bench-slat','metal-frame','kiosk','generator','interior-painted','interior-enamel','interior-drawers','interior-rack'].includes(type)){
    const h=c.height;
    ctx.fillStyle='#15251c26';ctx.fillRect(0,h*.88,w,h*.12);
    for(let i=0;i<42;i++){
      const x=i%2?hash(i,61)*w:(i%4? w-7:2),y=i%2?(i%3?h-6:3):hash(i,62)*h;
      ctx.fillStyle=i%3?'#a5a28a66':'#77533870';ctx.fillRect(x,y,2+hash(i,63)*9,1+hash(i,64)*3);
    }
  }
  // Painted furniture: light catches the top edge, dirt gathers low down, and
  // broad mottling keeps large panels from reading as one flat colour.
  if(FURNITURE.test(type)&&(face==='front'||face==='side')){
    const h=c.height,fade=ctx.createLinearGradient(0,0,0,h);
    fade.addColorStop(0,'#d9e2c414');fade.addColorStop(.3,'#00000000');fade.addColorStop(.72,'#0a100c2e');fade.addColorStop(1,'#0a0d0a8c');
    ctx.fillStyle=fade;ctx.fillRect(0,0,w,h);
    for(let i=0;i<16;i++){
      const r=26+hash(i,81)*58,x=hash(i,82)*w,y=hash(i,83)*h,blot=ctx.createRadialGradient(x,y,0,x,y,r),tone=i%3?'#10170f':'#b3b797';
      blot.addColorStop(0,tone+(i%3?'30':'16'));blot.addColorStop(1,tone+'00');ctx.fillStyle=blot;ctx.fillRect(x-r,y-r,r*2,r*2);
    }
    for(let i=0;i<7;i++){const x=hash(i,84)*w,top=hash(i,85)*h*.5,run=ctx.createLinearGradient(0,top,0,h);run.addColorStop(0,'#141a1200');run.addColorStop(.3,'#141a122c');run.addColorStop(1,'#141a1208');ctx.fillStyle=run;ctx.fillRect(x,top,2+hash(i,86)*5,h-top);}
    ctx.fillStyle='#dfe6c838';ctx.fillRect(0,0,w,3);ctx.fillStyle='#dfe6c81c';ctx.fillRect(0,0,3,h);
    ctx.fillStyle='#060a0766';ctx.fillRect(0,h-5,w,5);ctx.fillStyle='#060a0740';ctx.fillRect(w-4,0,4,h);
  }
  // Scratches and corrosion are generated once at construction, not per ray.
  if(!type.startsWith('corpse-')){ctx.globalAlpha=.18;for(let i=0;i<180;i++){const x=hash(i,2)*w,y=hash(i,7)*c.height;ctx.fillStyle=i%3?'#1f342a':'#b0a57c';ctx.fillRect(x,y,1+hash(i,9)*8,1+hash(i,11)*4);}ctx.globalAlpha=1;}
  return {data:ctx.getImageData(0,0,w,c.height).data,width:w,height:c.height};
}

function signSprite(title, detail,ratio=3.69,entrance=false) {
  const w=clamp(Math.round(160*ratio),384,1200),c=makeCanvas(w,160),ctx=c.getContext('2d');
  if(entrance){
    // Small aged enamel door labels, distinct from the station's large green
    // direction boards. No heavy frame or decorative second line.
    ctx.fillStyle='#c1bba2';ctx.fillRect(0,0,w,160);
    ctx.fillStyle='#374b40';ctx.fillRect(0,0,8,160);
    ctx.fillStyle='#777863';ctx.fillRect(8,155,w-8,5);
    ctx.fillStyle='#424b3c';for(const x of [12,w-12])ctx.fillRect(x,76,4,5);
    ctx.fillStyle='#26372e';ctx.textAlign='center';
    ctx.font=`bold ${Math.min(detail?53:62,Math.floor((w-50)/(title.length*.62)))}px monospace`;
    ctx.fillText(title,w/2,detail?74:100);
    if(detail){ctx.fillStyle='#454e3e';ctx.font=`${Math.min(25,Math.floor((w-50)/(detail.length*.62)))}px monospace`;ctx.fillText(detail,w/2,127);}
    return c;
  }
  ctx.fillStyle='#283e35';ctx.fillRect(0,0,w,160);ctx.strokeStyle='#8b927a';ctx.lineWidth=2;ctx.strokeRect(4,4,w-8,152);
  ctx.fillStyle='#b19b63';ctx.fillRect(14,13,w-28,3);ctx.fillStyle='#8b927a';ctx.fillRect(22,92,w-44,1);
  const arrow=title.includes('↑'),text=title.replace('↑','').trim();
  ctx.fillStyle='#e0dfbe';ctx.textAlign='center';ctx.font=`bold ${Math.min(54,Math.floor((w-(arrow?125:35))/(text.length*.62)))}px monospace`;ctx.fillText(text,arrow?w*.43:w/2,73);
  if(arrow){ctx.strokeStyle='#e0dfbe';ctx.lineWidth=6;const x=w*.9;ctx.beginPath();ctx.moveTo(x,85);ctx.lineTo(x,30);ctx.moveTo(x-17,48);ctx.lineTo(x,30);ctx.lineTo(x+17,48);ctx.stroke();}
  ctx.fillStyle='#c0c9ac';ctx.font=`${Math.min(26,Math.floor((w-35)/(detail.length*.62)))}px monospace`;ctx.fillText(detail,w/2,132);return c;
}

function wallTexture(style) {
  const c = makeCanvas(128, 128), ctx = c.getContext('2d');
  const pixels = ctx.createImageData(128, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const i = (y * 128 + x) * 4;
    const grit = (hash(x, y) - .5) * 11;
    const tx=x%32,ty=y%16,tile=(hash(Math.floor(x/32),Math.floor(y/16))-.5)*12;
    let col = y < 62 ? [163, 160, 140] : [63, 82, 71];
    if (style === 1) col = y < 62 ? [147, 146, 130] : [66, 75, 64];
    if (style === 2) col = [94, 99, 88];
    let shade = 1;
    if (style < 2) shade=tx===0||ty===0?.68:tx===1||ty===1?1.07:tx===31||ty===15?.89:1;
    if (style === 2) shade=x%32<1||y%64<1?.72:1;
    if (y >= 60 && y <= 64) {col=[153, 132, 83];shade=y===64?.7:1;}
    if (y > 116) {col=[43, 48, 40];shade=y===117?1.3:1;}
    if(style===4){col=[48,53,46];shade=(y%32<2||x%64<2)?.68:1;}
    const damp = Math.max(0, Math.sin(x * .07 + 1.4) * Math.sin(y * .04) - .28) * 38;
    const runoff=Math.max(0,hash(Math.floor(x/3),19)-.68)*Math.max(0,y-72)*1.2;
    for (let j = 0; j < 3; j++) pixels.data[i + j] = clamp(col[j] * shade + tile + grit - damp - runoff, 0, 255);
    pixels.data[i + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  ctx.strokeStyle = '#4f574377'; ctx.lineWidth = .65;
  ctx.beginPath(); ctx.moveTo(87, 0); ctx.lineTo(81, 23); ctx.lineTo(90, 33); ctx.lineTo(85, 49); ctx.stroke();
  if (style === 1 || style === 2) {
    ctx.strokeStyle='#323d32';ctx.beginPath();ctx.moveTo(22,64);ctx.lineTo(38,81);ctx.lineTo(31,106);ctx.lineTo(49,123);ctx.stroke();
    ctx.fillStyle='#383d2c';ctx.fillRect(96,74,2,43);
  }
  if (style === 3) {
    ctx.strokeStyle='#3a4035';ctx.beginPath();ctx.moveTo(53,18);ctx.lineTo(49,67);ctx.lineTo(61,98);ctx.stroke();
  }
  return ctx.getImageData(0, 0, 128, 128).data;
}

// Finished surface art, baked offline by tools/bake-station-art.py. Sizes are
// declared here so a decoded image is copied once at a known resolution.
const art=name=>({
  'wall-clean-a':'./assets/textures/wall-clean-a.webp','wall-clean-b':'./assets/textures/wall-clean-b.webp',
  'wall-clean-c':'./assets/textures/wall-clean-c.webp','wall-cracked':'./assets/textures/wall-cracked.webp',
  'wall-broken':'./assets/textures/wall-broken.webp','wall-rust':'./assets/textures/wall-rust.webp',
  'wall-tunnel':'./assets/textures/wall-tunnel.webp',floor:'./assets/textures/floor.webp',
  ceiling:'./assets/textures/ceiling.webp','ceiling-lamp':'./assets/textures/ceiling-lamp.webp',
  track:'./assets/textures/track.webp','locker-door':'./assets/textures/locker-door.webp'
})[name];
const WALL_ART=['wall-clean-a','wall-cracked','wall-broken','wall-rust','wall-tunnel','wall-clean-b','wall-clean-c'];
const GROUND_ART=[['floor',512,512],['ceiling',512,512],['ceiling-lamp',256,256],['track',640,128]];

function wallStyle(cellX,cellY){
  const h=Math.abs(cellX*7+cellY*13);
  return cellY>=32?4:h%17===0?3:h%7===0?1:h%11===0?2:[0,5,6][(cellX*5+cellY*3)%3];
}
// Wall pixels are either square or twice as tall as they are wide.
const wallWidth=data=>{const n=data.length/4,root=Math.sqrt(n);return Number.isInteger(root)?root:Math.sqrt(n/2);};

// Smaller copies stop fine tile joints shimmering in the distance, and read
// less memory there than the full-size texture would.
function withMips(surface,levels=3){
  const mips=[surface];
  for(let n=0;n<levels;n++){
    const from=mips[n],width=from.width>>1,height=from.height>>1,data=new Uint8ClampedArray(width*height*4);
    if(width<8||height<8)break;
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const a=(y*2*from.width+x*2)*4,b=a+from.width*4,o=(y*width+x)*4;
      for(let c=0;c<4;c++)data[o+c]=(from.data[a+c]+from.data[a+4+c]+from.data[b+c]+from.data[b+4+c]+2)>>2;
    }
    mips.push({data,width,height});
  }
  while(mips.length<=levels)mips.push(mips[mips.length-1]);
  surface.mips=mips;return surface;
}

// Plain stand-ins for the first frames, before the art has decoded.
function plainGround(name){
  const width=name==='track'?160:64,height=name==='track'?32:64,data=new Uint8ClampedArray(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=(y*width+x)*4,grit=(hash(x,y)-.5)*8;let colour;
    if(name==='floor')colour=x%16===0||y%16===0?[48,56,47]:((x>>4)+(y>>4))%2?[114,119,102]:[103,109,94];
    else if(name==='track'){const wx=1+x/32;colour=Math.abs(wx-2.45)<.065||Math.abs(wx-4.45)<.065?[143,154,139]:wx>5.45&&wx<5.8?[177,149,73]:y%11<2?[60,53,40]:[29,36,30];}
    else if(name==='ceiling-lamp'&&x>26&&x<36&&y>7&&y<57)colour=[178,192,149];
    else colour=x%32===0||y%32===0?[34,43,37]:[65,74,62];
    for(let c=0;c<3;c++)data[i+c]=colour[c]+grit;data[i+3]=255;
  }
  return withMips({data,width,height});
}

export class StationRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.torchFrames=null;
    // One embedded image decode, then small cached environment-graded overlays.
    // No filters, pixel grading or image decoding are needed during a frame.
    this.torchReady=Promise.resolve(false);
    if(typeof Image==='function'){
      const image=new Image();
      this.torchReady=new Promise(resolve=>{
        image.onload=()=>{this.prepareTorch(image);this.onAssetReady?.();resolve(true);};
        image.onerror=()=>resolve(false);
        image.src=TORCH_ASSET;
      });
    }
    this.width = 640; this.height = 400;
    this.renderScale=1;
    this.graphics='auto';this.maxRenderScale=1.15;this.targetFPS=60;
    this.frameCost=0;this.costSamples=0;this.qualityChangedAt=0;
    this.setFov(85);
    this.textures = [0, 1, 2, 3, 4].map(wallTexture);
    this.textures.push(this.textures[0],this.textures[0]);
    this.wallMips=new WeakMap();
    this.ground=Object.fromEntries(GROUND_ART.map(([name])=>[name,plainGround(name)]));
    this.artReady=typeof Image==='function'?this.loadArt():Promise.resolve(false);
    this.sprites = new Map([['enemy',monsterSprite(0)]]);
    this.enemyViews = typeof Image==='function'
      ? Array.from({length:8},()=>Array(8).fill(this.sprites.get('enemy')))
      : Array.from({length:8},(_,view)=>Array.from({length:16},(_,i)=>monsterSprite(i/16*TAU,view)));
    this.enemySize={width:.64,height:WORLD.enemyPhysics.height,base:0};
    this.creatureLoaded=false;this.creatureReady=Promise.resolve(false);
    // Decode sprite pixels once. Applying a canvas filter to hundreds of tiny
    // column draw calls was especially expensive when the creature was close.
    this.spritePixels=new WeakMap();
    this.spriteRowBounds=new WeakMap();
    for(const texture of new Set([...this.sprites.values(),...this.enemyViews.flat()])){
      const pixels=texture.getContext('2d').getImageData(0,0,texture.width,texture.height).data;
      this.spritePixels.set(texture,pixels);
      // Transparent margins grow to thousands of wasted samples when the
      // creature fills the screen. Cache exact occupied source-row bounds.
      this.spriteRowBounds.set(pixels,spriteRowBounds(pixels,texture.width,texture.height));
    }
    this.surfaces = new Map([...new Set([...WORLD.geometry.map(box=>box.type),...(WORLD.meshes||[]).map(mesh=>mesh.type)])].flatMap(type=>['side','front','top','bottom'].map(face=>[`${type}-${face}`,surfaceTexture(type,face)])));
    for(const box of WORLD.geometry.filter(box=>box.label))for(const face of ['front','side']){
      this.surfaces.set(`${box.id}-${face}`,surfaceTexture(box.type,face,box.label));
    }
    for(const type of ['fuse-slot','power-status','lever'])for(const state of ['on','off'])for(const face of ['front','side','top','bottom']){
      this.surfaces.set(`${type}-${state}-${face}`,surfaceTexture(`${type}-${state}`,face));
    }
    for(const sign of WORLD.geometry.filter(box=>['sign','interior-notice','overhead-sign'].includes(box.type))){
      const span=sign.frontAxis==='x'?sign.y2-sign.y1:sign.x2-sign.x1;
      const texture=signSprite(sign.name,sign.detail,span/sign.height,sign.entranceSign);
      this.surfaces.set(sign.id,{data:texture.getContext('2d').getImageData(0,0,texture.width,texture.height).data,width:texture.width,height:texture.height});
    }
    this.geometryMaterials=[new Map(),new Map()];
    this.geometryBounds=new Map();
    this.pickups=new Map(WORLD.objects.map(object=>[object.id,object]));
    this.noteAnchors=WORLD.objects.filter(object=>object.type==='note').map(note=>{
      const paper=WORLD.geometry.find(box=>box.pickupId===note.id&&!box.glowFor);
      // Mount the booth marker on the actual glass notice rather than its
      // interaction point, which sits farther out in the concourse.
      const anchor=note.mounted&&paper?{x:(paper.x1+paper.x2)/2,y:paper.y2+.012,z:paper.base+paper.height/2}
        :{x:note.x,y:note.y,z:note.mounted?(note.height??.12):.022};
      return {note,anchor};
    });
    for(const box of WORLD.geometry){
      this.geometryBounds.set(box,{
        x:(box.x1+box.x2)/2,y:(box.y1+box.y2)/2,
        radius:Math.hypot(box.x2-box.x1,box.y2-box.y1)/2
      });
      for(let powered=0;powered<2;powered++){
        const faces={keys:{}},stateful=['fuse-slot','power-status','lever'].includes(box.type);
        for(const face of ['front','side']){
          const key=['sign','interior-notice','overhead-sign'].includes(box.type)&&face==='front'?box.id:stateful?`${box.type}-${powered?'on':'off'}-${face}`:box.label?`${box.id}-${face}`:`${box.type}-${face}`;
          faces[face]=this.surfaces.get(key);
          faces.keys[face]=key;
        }
        faces.top=this.surfaces.get(`${box.type}-top`);faces.bottom=this.surfaces.get(`${box.type}-bottom`);
        faces.keys.top=`${box.type}-top`;faces.keys.bottom=`${box.type}-bottom`;
        this.geometryMaterials[powered].set(box,faces);
      }
    }
    this.lightmap = WORLD.map.map((row, y) => [...row].map((_, x) => {
      let value = .16;
      for (const l of WORLD.lights || []) value += (l.strength || .35) / (1 + ((x + .5 - l.x) ** 2 + (y + .5 - l.y) ** 2) * .38);
      return y>=32 ? .045 : Math.min(.72, value);
    }));
    this.bakeGround();
    this.resize();
    this.bodyMeshes=WORLD.geometry.some(box=>box.id==='corpse-head')?(WORLD.meshes||[]).filter(m=>!m.id.startsWith('interior-')):[];
    this.sceneMeshes=[...this.bodyMeshes,...(WORLD.meshes||[]).filter(m=>m.id.startsWith('interior-'))];
    this.meshBounds=new WeakMap();
    for(const mesh of this.sceneMeshes){
      const lo={x:Infinity,y:Infinity,z:Infinity},hi={x:-Infinity,y:-Infinity,z:-Infinity};
      for(const face of mesh.faces)for(const v of face)for(const axis of ['x','y','z']){lo[axis]=Math.min(lo[axis],v[axis]);hi[axis]=Math.max(hi[axis],v[axis]);}
      this.meshBounds.set(mesh,{x:(lo.x+hi.x)/2,y:(lo.y+hi.y)/2,z:(lo.z+hi.z)/2,radius:Math.hypot(hi.x-lo.x,hi.y-lo.y,hi.z-lo.z)/2});
    }
    this.meshShades=new WeakMap();
    for(const mesh of this.sceneMeshes)for(const f of mesh.faces){
      const a=f[0],b=f[1],c=f[2],ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z,vx=c.x-a.x,vy=c.y-a.y,vz=c.z-a.z;
      const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,length=Math.hypot(nx,ny,nz)||1;
      this.meshShades.set(f,.72+.28*Math.abs((nx*-.3+ny*.4+nz*.85)/length));
    }
  }
  loadArt(){
    const load=(name,width,height)=>new Promise((resolve,reject)=>{
      const image=new Image();
      image.onload=()=>{const ctx=makeCanvas(width,height).getContext('2d');ctx.drawImage(image,0,0,width,height);resolve({name,ctx,width,height});};
      image.onerror=()=>reject(new Error(`Art failed to load: ${name}`));
      image.src=art(name);
    });
    const pixels=({ctx,width,height})=>({data:ctx.getImageData(0,0,width,height).data,width,height});
    // Applied together, so the station never appears half finished.
    return Promise.all([...WALL_ART.map(name=>load(name,256,512)),...GROUND_ART.map(entry=>load(...entry)),load('locker-door',256,768)]).then(images=>{
      const byName=new Map(images.map(image=>[image.name,image]));
      this.textures=WALL_ART.map(name=>pixels(byName.get(name)).data);
      this.wallFaces=null;for(const data of this.textures)this.wallSurface(data);
      for(const [name] of GROUND_ART)this.ground[name]=withMips(pixels(byName.get(name)));
      // Every locker shares one door; numbered ones get their plate lettering.
      const door=byName.get('locker-door'),blank=withMips(pixels(door));
      Object.assign(this.surfaces.get('locker-door-front')||{},blank);
      for(const box of WORLD.geometry.filter(box=>box.type==='locker-door'&&box.label)){
        const canvas=makeCanvas(256,768),ctx=canvas.getContext('2d');
        ctx.drawImage(door.ctx.canvas,0,0);ctx.fillStyle='#2b382e';ctx.textAlign='center';ctx.font='bold 34px monospace';ctx.fillText(box.label,128,89);
        Object.assign(this.surfaces.get(`${box.id}-front`),withMips(pixels({ctx,width:256,height:768})));
      }
      this.onAssetReady?.();return true;
    }).catch(error=>{console.error(error);return false;});
  }
  wallSurface(data){
    let surface=this.wallMips.get(data);
    if(!surface){const width=wallWidth(data);surface=withMips({data,width,height:data.length/4/width});this.wallMips.set(data,surface);}
    return surface;
  }
  // Light that never moves is baked once: corners and the floor under
  // furniture darken, and each ceiling lamp leaves a soft pool.
  bakeGround(){
    const R=GROUND_RES,mw=WORLD.map[0].length,mh=WORLD.map.length,w=mw*R,h=mh*R;
    this.mapWidth=mw;this.mapHeight=mh;
    this.solidCells=new Uint8Array(mw*mh);this.lampCells=new Uint8Array(mw*mh);
    // Mostly the plain ceiling panels; a water-stained one here and there.
    this.panels=Uint8Array.from({length:mw*mh},(_,i)=>{const n=hash(i%mw+3,Math.floor(i/mw)+11);return n<.13?1:n<.45?0:n<.74?2:3;});
    const walls=new Float32Array(w*h),pool=new Float32Array(w*h);
    for(let y=0;y<mh;y++)for(let x=0;x<mw;x++){
      if(isWall(x,y)){this.solidCells[y*mw+x]=1;for(let j=0;j<R;j++)walls.fill(1,(y*R+j)*w+x*R,(y*R+j)*w+x*R+R);continue;}
      if(y>=32||(x+y)%5!==0)continue;
      this.lampCells[y*mw+x]=1;
      const reach=3*R,cx=(x+.49)*R,cy=(y+.5)*R,half=.38*R;
      for(let j=Math.max(0,Math.floor(cy-reach));j<Math.min(h,cy+reach);j++)for(let i=Math.max(0,Math.floor(cx-reach));i<Math.min(w,cx+reach);i++){
        const dx=(i+.5-cx)/R,dy=Math.max(0,Math.abs(j+.5-cy)-half)/R;pool[j*w+i]+=Math.exp(-(dx*dx+dy*dy)*.95);
      }
    }
    const props=walls.slice();
    for(const box of WORLD.geometry){
      const base=box.base||0,height=box.height;
      if(box.render===false||base>.32||height<.1||(box.opacity??1)<1||box.pickupId||box.candidateIndex!==undefined)continue;
      const weight=Math.min(1,.35+height)*(1-base*1.6);
      for(let j=Math.max(0,Math.floor(box.y1*R));j<Math.min(h,Math.ceil(box.y2*R));j++)for(let i=Math.max(0,Math.floor(box.x1*R));i<Math.min(w,Math.ceil(box.x2*R));i++)props[j*w+i]=Math.max(props[j*w+i],weight);
    }
    const shade=(solid,near,far)=>{
      const tight=softened(solid,w,h,3),wide=softened(solid,w,h,9),out=new Float32Array(w*h);
      for(let i=0;i<out.length;i++)out[i]=Math.max(.2,1-tight[i]*near-wide[i]*far)*(.84+Math.min(1.1,pool[i])*.4);
      return out;
    };
    this.floorShade=shade(props,.58,.42);this.ceilingShade=shade(walls,.36,.44);
  }
  // Light at the corners of map cells, averaged over the open cells around
  // each one, so brightness slides across walls instead of stepping.
  cornerLight(){
    if(this.cornerSource===this.lightmap)return this.corners;
    const vw=this.lightmap[0].length+1,vh=this.lightmap.length+1,out=new Float32Array(vw*vh);
    for(let y=0;y<vh;y++)for(let x=0;x<vw;x++){
      let sum=0,count=0;
      for(let j=y-1;j<=y;j++)for(let i=x-1;i<=x;i++)if(this.lightmap[j]?.[i]!==undefined&&!isWall(i,j)){sum+=this.lightmap[j][i];count++;}
      out[y*vw+x]=count?sum/count:.16;
    }
    this.cornerWidth=vw;this.cornerSource=this.lightmap;return this.corners=out;
  }
  lightAt(x,y){
    const corners=this.cornerLight(),vw=this.cornerWidth,ix=clamp(Math.floor(x),0,vw-2),iy=clamp(Math.floor(y),0,corners.length/vw-2);
    const fx=clamp(x-ix,0,1),fy=clamp(y-iy,0,1),i=iy*vw+ix;
    return (corners[i]*(1-fx)+corners[i+1]*fx)*(1-fy)+(corners[i+vw]*(1-fx)+corners[i+vw+1]*fx)*fy;
  }
  // Ends of one wall face. An end that meets another wall is an inside corner.
  wallEnds(openX,openY,side,wallX,wallY){
    const corners=this.cornerLight(),vw=this.cornerWidth,edgeX=side?openX:Math.max(openX,wallX),edgeY=side?Math.max(openY,wallY):openY;
    const low=corners[edgeY*vw+edgeX],high=corners[side?edgeY*vw+edgeX+1:(edgeY+1)*vw+edgeX];
    const lowWall=side?isWall(openX-1,openY):isWall(openX,openY-1),highWall=side?isWall(openX+1,openY):isWall(openX,openY+1);
    return [low*(lowWall?CORNER_SHADE:1),high*(highWall?CORNER_SHADE:1)];
  }
  // A polished floor mirrors the lamps. Called only where the reflected ray
  // lands on a lamp cell; walls between the two block it.
  lampGloss(wx,wy,rx,ry){
    const across=1-Math.abs(rx-(rx|0)-.49)/.44,along=1-Math.max(0,Math.abs(ry-(ry|0)-.5)-.12)/.37;
    if(across<=0||along<=0)return 0;
    for(let k=.2;k<1;k+=.2)if(this.solidCells[((wy+(ry-wy)*k)|0)*this.mapWidth+((wx+(rx-wx)*k)|0)])return 0;
    return across*across*across*along*along*(3-2*along);
  }
  loadCreature(){
    if(this.creatureRequested||typeof Image!=='function')return this.creatureReady;
    this.creatureRequested=true;
    const decode=(source,apply)=>new Promise(resolve=>{
      const image=new Image();
      image.onload=()=>{try{apply(image);this.onAssetReady?.();resolve(true);}catch(error){console.error('Creature asset preparation failed',error);resolve(false);}};
      image.onerror=()=>resolve(false);image.src=source;
    });
    this.creatureReady=Promise.all([
      decode(CREATURE_ATLAS,image=>this.prepareCreature(image)),
      decode(CREATURE_FACE,image=>{this.enemyFace=image;})
    ]).then(results=>results.every(Boolean));
    return this.creatureReady;
  }
  prepareCreature(image){
    const {width,height,views,frames,worldWidth,worldHeight,base}=CREATURE_META;
    if(image.width!==width*frames||image.height!==height*views)throw new Error('Creature atlas dimensions do not match metadata');
    const prepared=Array.from({length:views},(_,view)=>Array.from({length:frames},(_,frame)=>{
      const texture=makeCanvas(width,height),ctx=texture.getContext('2d');
      ctx.drawImage(image,frame*width,view*height,width,height,0,0,width,height);
      const pixels=ctx.getImageData(0,0,width,height).data;
      this.spritePixels.set(texture,pixels);this.spriteRowBounds.set(pixels,spriteRowBounds(pixels,width,height));
      return texture;
    }));
    this.enemyViews=prepared;this.sprites.set('enemy',prepared[0][0]);
    this.enemySize={width:worldWidth,height:worldHeight,base};this.creatureLoaded=true;
  }
  enemyTexture(enemy,player){
    const frames=this.enemyViews[getEnemyView(enemy,player,this.enemyViews.length)];
    if(!this.creatureLoaded)return frames[getEnemyFrame(enemy,frames.length)];
    const idleCount=CREATURE_META.idleFrames||1;
    const idlePhase=((enemy.animationTime||0)/(CREATURE_META.idleDuration||3.2)%1+1)%1;
    return frames[enemy.moving?getEnemyFrame(enemy,CREATURE_META.walkingFrames):CREATURE_META.idleFrame+Math.floor(idlePhase*idleCount)];
  }
  enemyBase(texture){
    this.spriteGroundRows??=new WeakMap();let row=this.spriteGroundRows.get(texture);
    if(row===undefined){
      const pixels=this.spritePixels.get(texture),rows=this.spriteRowBounds.get(pixels);
      row=texture.height-1;while(row>=0&&rows?.[row*2+1]<0)row--;
      this.spriteGroundRows.set(texture,row);
    }
    return row>=0?.003-this.enemySize.height*(1-(row+1)/texture.height):this.enemySize.base;
  }
  drawCreatureDeath(){
    const {ctx,width:W,height:H}=this;
    ctx.save();ctx.globalAlpha=1;
    ctx.fillStyle='#080b09';ctx.fillRect(0,0,W,H);
    if(this.enemyFace){const w=Math.min(W*1.25,H*1.28),h=w*this.enemyFace.height/this.enemyFace.width;ctx.drawImage(this.enemyFace,(W-w)/2,(H-h)/2,w,h);}
    else ctx.drawImage(this.sprites.get('enemy'),W*.18,-H*.18,W*.66,H*1.85);
    ctx.restore();
  }
  setFov(value) {
    this.fov=Number.isFinite(value)?clamp(value,60,110):85;
    this.planeScale=Math.tan(this.fov*Math.PI/360);
  }
  setGraphics(value){
    this.graphics=value==='low'?'low':'auto';
    this.maxRenderScale=this.graphics==='low'?.6:1.15;
    this.renderScale=Math.min(this.renderScale,this.maxRenderScale);
    this.targetFPS=this.graphics==='low'?30:60;
    this.frameCost=0;this.costSamples=0;this.qualityChangedAt=0;
    this.needsResize=true;
  }
  resize() {
    const ratio = Math.max(1,this.canvas.clientWidth) / Math.max(1,this.canvas.clientHeight);
    // Preserve the actual portrait aspect instead of stretching a 1:2 image.
    // Cap height too, so tall displays do not multiply the software pixel cost.
    const fullWidth=Math.min(800,Math.max(320,Math.round(400*ratio)),640*ratio);
    this.width=Math.max(1,Math.round(fullWidth*this.renderScale));
    this.height = Math.max(1,Math.round(this.width / ratio));
    this.canvas.width = this.width; this.canvas.height = this.height;
    this.frame = this.ctx.createImageData(this.width, this.height);
    this.z = new Float32Array(this.width);
    this.depth = new Float32Array(this.width*this.height);
    this.rayColumns=Array.from({length:this.width},()=>({}));
    this.geometryColumns=Array.from({length:this.width},()=>[]);
    this.spriteSourceColumns=new Int32Array(this.width);
    // The flashlight's screen-space shape is independent of camera position.
    // Build it once instead of taking two square roots per shaded pixel/frame.
    this.floorBeam=new Float32Array(this.width*this.height);
    this.wallBeam=new Float32Array(this.width*this.height);
    for(let y=0;y<this.height;y++){
      const sy=(y-this.height*.52)/(this.height*.57),vertical=sy*sy*.65;
      for(let x=0;x<this.width;x++){
        const sx=(x-this.width*.5)/(this.width*.48),nx=(2*(x+.5)/this.width-1)*1.08;
        const floorCone=Math.max(0,1-Math.sqrt(sx*sx*1.4+vertical));
        const wallCone=Math.max(0,1-Math.sqrt(nx*nx*1.4+vertical));
        this.floorBeam[y*this.width+x]=floorCone*floorCone*1.18;
        this.wallBeam[y*this.width+x]=wallCone*wallCone*1.18;
      }
    }
  }
  trackFrameTime(milliseconds,now,frameInterval=0) {
    if(!Number.isFinite(milliseconds)||milliseconds<0)return;
    // Include sustained main-thread pressure, not just the scene's own CPU
    // time. A deliberately capped 30 FPS mode must not penalise itself.
    if(this.targetFPS===60&&frameInterval>24&&frameInterval<250)milliseconds=Math.max(milliseconds,frameInterval*.65);
    this.frameCost=this.costSamples?this.frameCost*.92+milliseconds*.08:milliseconds;
    this.costSamples++;
    if(this.costSamples<24&&(this.costSamples<8||this.frameCost<45))return;
    const elapsed=now-this.qualityChangedAt;
    let scale=this.renderScale;
    if(this.frameCost>14&&elapsed>1500)scale=Math.max(.4,scale*Math.max(.65,Math.sqrt(10/this.frameCost)));
    else if(this.frameCost<6&&elapsed>6000)scale=Math.min(this.maxRenderScale,scale*1.1);
    if(this.graphics==='auto'){
      if(scale<=.45&&this.frameCost>18)this.targetFPS=30;
      else if(this.frameCost<8&&elapsed>6000)this.targetFPS=60;
    }
    if(Math.abs(scale-this.renderScale)<.025)return;
    this.renderScale=scale;this.qualityChangedAt=now;this.costSamples=0;this.frameCost=0;
    this.needsResize=true;
  }
  materialFaces(box,game){
    return this.geometryMaterials[(box.type==='fuse-slot'||box.type==='power-status')?Number(game.installed||game.power):Number(game.power)].get(box);
  }
  lightsStarting(){
    const game=this.lightGame;return Boolean(game?.power&&game.powerAt!==null&&game.elapsed-game.powerAt<4);
  }
  stationAmbient(light,x,y){
    const game=this.lightGame;
    if(!game?.power)return light*.38+.025;
    const age=game.powerAt===null?99:game.elapsed-game.powerAt;
    const section=.8+Math.floor(Math.max(0,y)/8)*.45;
    const startup=clamp((age-section)/.65,0,1);
    return light*.38+.025+(light*1.5+.1-light*.38-.025)*startup;
  }
  brightness(x, y, distance, sx, sy, flashlight, time, power) {
    const light = this.lightmap[Math.floor(y)]?.[Math.floor(x)] || .16;
    const cone = flashlight ? Math.max(0,1-Math.sqrt(sx*sx*1.4+sy*sy*.65)) : 0;
    const beam = cone*cone*1.18/(1+distance*distance*.043);
    const ambient = this.stationAmbient(light,x,y);
    return clamp((ambient+beam)/(1+distance*.082+distance*distance*.004),.025,1.22);
  }
  prepareShadowBounds(camera){
    this.shadowCamera=camera;const s=this.creatureShadow;
    if(!s){this.shadowBounds=null;return;}
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    const radius=Math.max(.38,(s.width||s.radius*2)/2+.04);
    for(const x of [s.x-radius,s.x+radius])for(const y of [s.y-radius,s.y+radius])for(const z of [s.z-.015,s.z+(s.base||0)+(s.imageHeight||s.height)]){
      const v=projectPoint({x,y,z,u:0,v:0},{x:camera.x,y:camera.y},camera.eye,camera.basis);
      if(v.z<.04){this.shadowBounds={left:0,right:this.width,top:0,bottom:this.height};return;}
      const sx=this.width*.5+v.x/v.z*camera.projection,sy=camera.centerY-v.y/v.z*camera.projection;
      left=Math.min(left,sx);right=Math.max(right,sx);top=Math.min(top,sy);bottom=Math.max(bottom,sy);
    }
    this.shadowBounds={left:Math.max(0,Math.floor(left)-2),right:Math.min(this.width,Math.ceil(right)+2),top:Math.max(0,Math.floor(top)-2),bottom:Math.min(this.height,Math.ceil(bottom)+2)};
  }
  walkBob(game,time,menu=false){
    if(game.hiding&&!menu)return 0; // standing still, braced against the door
    const m=game.locomotion;if(menu||!m)return Math.sin(time*1.3)*this.height*.0012;
    const side=Math.abs(m.strafe),amplitude=game.crouching?.0011:game.sprinting?.0028:.0022;
    return Math.sin(m.phase*2)*this.height*amplitude*m.amount*(1-side*.55)+Math.sin(time*1.3)*this.height*.00035;
  }
  render(game, time, {menu = false} = {}) {
    this.lightGame=game;
    const e=game.enemy,p0=game.player;
    this.creatureShadow=null;
    if(e&&!menu&&game.elapsed>15){
      const texture=this.enemyTexture(e,p0),distance=Math.max(.0001,Math.hypot(e.x-p0.x,e.y-p0.y));
      this.creatureShadow={x:e.x,y:e.y,z:e.z||0,radius:WORLD.enemyPhysics.radius,height:WORLD.enemyPhysics.height,cy:Math.cos(e.yaw),sy:Math.sin(e.yaw),lx:p0.x,ly:p0.y,eye:game.crouching?WORLD.crouchEyeHeight:WORLD.eyeHeight,
        nx:(e.x-p0.x)/distance,ny:(e.y-p0.y)/distance,distance,width:this.enemySize.width,imageHeight:this.enemySize.height,base:this.enemyBase(texture),mask:this.spritePixels.get(texture),textureWidth:texture.width,textureHeight:texture.height};
    }
    if(this.needsResize){this.resize();this.needsResize=false;}
    if(Math.abs(game.player.pitch||0)>.00001){this.renderPitched(game,time,{menu});return;}
    const ctx = this.ctx, W = this.width, H = this.height, data = this.frame.data;
    this.flicker=1;
    const p = game.player;
    const yaw = p.yaw + (menu ? Math.sin(time * .11) * .12 : 0);
    const forwardX = Math.cos(yaw), forwardY = Math.sin(yaw);
    const planeX = -forwardY * this.planeScale, planeY = forwardX * this.planeScale;
    const moving = game.moving && !menu;
    const bob = this.walkBob(game,time,menu);
    const projection = W / (2*this.planeScale);
    const horizon=H*.5+bob;
    this.prepareShadowBounds({x:p.x,y:p.y,eye:game.crouching&&!menu?WORLD.crouchEyeHeight:WORLD.eyeHeight,basis:cameraBasis(yaw,0),projection,centerY:horizon});
    const eye = game.crouching && !menu ? WORLD.crouchEyeHeight : WORLD.eyeHeight;
    const flashlight = menu || (game.flashlight && game.battery > 0);
    const surfacePixel = (i,r,g,b,shade,opacity,warm) => {
      const red=r*(shade+warm*WARM_R)+3,green=g*shade+5,blue=b*(shade-warm*WARM_B)+4;
      if(opacity>=1){data[i]=red;data[i+1]=green;data[i+2]=blue;}
      else{
        const under=1-opacity;
        data[i]=data[i]*under+red*opacity;data[i+1]=data[i+1]*under+green*opacity;data[i+2]=data[i+2]*under+blue*opacity;
      }
      data[i+3]=255;
    };
    const bounds=this.shadowBounds,shadowOn=Boolean(bounds&&this.creatureShadow);
    const castAt=(x,y,wx,wy,z)=>shadowOn&&x>=bounds.left&&x<=bounds.right&&y>=bounds.top&&y<=bounds.bottom?monsterShadowAt(this.creatureShadow,wx,wy,z,true):1;
    const rayColumns=this.rayColumns;
    for (let x = 0; x < W; x++) {
      const nx = 2 * (x+.5) / W - 1, rayX = forwardX + planeX * nx, rayY = forwardY + planeY * nx;
      let cellX = Math.floor(p.x), cellY = Math.floor(p.y);
      const deltaX = Math.abs(1 / rayX), deltaY = Math.abs(1 / rayY);
      const stepX = rayX < 0 ? -1 : 1, stepY = rayY < 0 ? -1 : 1;
      let sideX = (rayX < 0 ? p.x - cellX : cellX + 1 - p.x) * deltaX;
      let sideY = (rayY < 0 ? p.y - cellY : cellY + 1 - p.y) * deltaY;
      let side = 0;
      for (let steps = 0; steps < 80; steps++) {
        if (sideX < sideY) { sideX += deltaX; cellX += stepX; side = 0; }
        else { sideY += deltaY; cellY += stepY; side = 1; }
        if (isWall(cellX, cellY)) break;
      }
      const distance = Math.max(.08, side ? sideY - deltaY : sideX - deltaX);
      this.z[x] = distance;
      const wallH = WORLD.ceilingHeight*projection / distance, top = horizon+(eye-WORLD.ceilingHeight)*projection/distance;
      const bottom = horizon+eye*projection/distance;
      const column=rayColumns[x];
      column.nx=nx;column.rayX=rayX;column.rayY=rayY;column.cellX=cellX;column.cellY=cellY;
      column.side=side;column.distance=distance;column.wallH=wallH;column.top=top;column.bottom=bottom;
    }
    const materials=this.geometryMaterials[game.power?1:0];
    for(const column of this.geometryColumns)column.length=0;
    for(const box of WORLD.geometry){
      if(!this.boxVisible(box,game))continue;
      const bounds=this.geometryBounds.get(box),dx=bounds.x-p.x,dy=bounds.y-p.y,radius=bounds.radius;
      const depth=dx*forwardX+dy*forwardY,lateral=-dx*forwardY+dy*forwardX;
      if(!(depth+radius>0&&depth-radius<35&&Math.abs(lateral)<=Math.max(0,depth+radius)*this.planeScale+radius))continue;
      const faces=this.geometryMaterials[(box.type==='fuse-slot'||box.type==='power-status')?Number(game.installed||game.power):Number(game.power)].get(box);
      faces.front=this.surfaces.get(faces.keys.front);faces.side=this.surfaces.get(faces.keys.side);
      faces.top=this.surfaces.get(faces.keys.top);faces.bottom=this.surfaces.get(faces.keys.bottom);
      // Each camera ray tests only boxes whose projected footprint crosses
      // its column. Keep crossing/inside boxes in every column conservatively.
      let left=W,right=-1;
      for(const bx of [box.x1,box.x2])for(const by of [box.y1,box.y2]){
        const dx=bx-p.x,dy=by-p.y,depth=dx*forwardX+dy*forwardY;
        if(depth<=.001){left=0;right=W-1;break;}
        const screenX=W/2+(-dx*forwardY+dy*forwardX)/depth*projection;
        left=Math.min(left,Math.floor(screenX)-1);right=Math.max(right,Math.ceil(screenX)+1);
      }
      for(let x=Math.max(0,left);x<=Math.min(W-1,right);x++)this.geometryColumns[x].push(box);
    }
    for(let x=0;x<W;x++){
      const column=rayColumns[x];
      column.hits=traceGeometryRay(p.x,p.y,column.rayX,column.rayY,column.distance,this.geometryColumns[x]);
    }
    const drawGeometry=(x,pass)=>{
      const {nx,rayX,rayY}=rayColumns[x];
      const hits=rayColumns[x].hits;
      // Opaque surfaces go nearest first so covered pixels reject the expensive
      // texture/lighting work. Glass is then blended far-to-near over that image.
      for(let n=0;n<hits.length;n++){
        const hit=hits[pass===0?hits.length-1-n:n];
        const transparent=(hit.box.opacity??1)<1;
        if(transparent!==(pass===1))continue;
        const {box}=hit,span=projectGeometrySpan(box,hit.distance,horizon,eye,projection,H);
        const materialFace=geometryMaterialFace(box,hit.face);
        const faces=this.materialFaces(box,game),full=faces[materialFace],opacity=box.opacity??1;
        const across=hit.side?box.x2-box.x1:box.y2-box.y1;
        const surface=full.mips?full.mips[mipLevel(full.width/across*hit.distance/projection)]:full;
        const u=orientTextureU(hit.side,rayX,rayY,hit.u);
        const sx=clamp(Math.floor(u*surface.width),0,surface.width-1);
        const ambient=this.stationAmbient(this.lightAt(hit.hitX,hit.hitY),hit.hitX,hit.hitY);
        const beamFalloff=flashlight?1/(1+hit.distance*hit.distance*.043):0;
        const fog=1/(1+hit.distance*.082+hit.distance*hit.distance*.004),sideShade=hit.side?.8:1;
        const textureScaleY=surface.height/(span.bottom-span.top);
        for(let y=span.start;y<span.end;y++){
          if(hit.distance>this.depth[y*W+x]+.001)continue;
          const sy=clamp(Math.floor((y+.5-span.top)*textureScaleY),0,surface.height-1),ti=(sy*surface.width+sx)*4;
          const beam=beamFalloff?this.wallBeam[y*W+x]*beamFalloff*castAt(x,y,hit.hitX,hit.hitY,eye+(horizon-y-.5)*hit.distance/projection):0;
          const shade=box.emissive?.8:clamp((ambient+beam)*fog,.025,1.22)*sideShade;
          surfacePixel((y*W+x)*4,surface.data[ti],surface.data[ti+1],surface.data[ti+2],shade,opacity,box.emissive?0:beam*fog*sideShade);
          if(opacity>=1)this.depth[y*W+x]=hit.distance;
        }
        const base=box.base||0,topHeight=base+box.height;
        const capFace=eye>topHeight?'top':eye<base?'bottom':null;
        if(capFace){
          const capHeight=capFace==='top'?topHeight:base;
          const nearD=Math.max(.01,hit.entryDistance),nearY=horizon+(eye-capHeight)*projection/nearD;
          const farY=horizon+(eye-capHeight)*projection/hit.exitDistance;
          const topSurface=faces[capFace],midX=(box.x1+box.x2)/2,midY=(box.y1+box.y2)/2;
          const ambient=this.stationAmbient(this.lightAt(midX,midY),midX,midY),capShade=capFace==='bottom'?.65:1;
          const capScaleX=topSurface.width/(box.x2-box.x1),capScaleY=topSurface.height/(box.y2-box.y1);
          for(let y=Math.max(0,Math.ceil(Math.min(nearY,farY)-.5));y<Math.min(H,Math.ceil(Math.max(nearY,farY)-.5));y++){
            const d=(eye-capHeight)*projection/(y+.5-horizon);
            if(d<nearD-.001||d>hit.exitDistance+.001||d>this.depth[y*W+x])continue;
            const wx=p.x+rayX*d,wy=p.y+rayY*d;
            const sx=clamp(Math.floor((wx-box.x1)*capScaleX),0,topSurface.width-1);
            const sy=clamp(Math.floor((wy-box.y1)*capScaleY),0,topSurface.height-1),ti=(sy*topSurface.width+sx)*4;
            const capFog=1/(1+d*.082+d*d*.004);
            const beam=flashlight?this.wallBeam[y*W+x]/(1+d*d*.043)*castAt(x,y,wx,wy,capHeight):0;
            const shade=clamp((ambient+beam)*capFog,.025,1.22);
            surfacePixel((y*W+x)*4,topSurface.data[ti],topSurface.data[ti+1],topSurface.data[ti+2],box.emissive?.8:shade*capShade,opacity,box.emissive?0:beam*capFog*capShade);
            if(opacity>=1)this.depth[y*W+x]=d;
          }
        }
      }
    };
    this.depth.fill(Infinity);
    for(let x=0;x<W;x++)drawGeometry(x,0);
    // Project tiled floor and ceiling across the entire view before wall occlusion.
    for (let y = 0; y < H; y++) {
      const rowY=y+.5,floor = rowY > horizon;
      const distance = (floor ? eye : WORLD.ceilingHeight - eye) * projection / Math.max(.1, Math.abs(rowY - horizon));

      const stepX = distance * planeX * 2 / W, stepY = distance * planeY * 2 / W;
      const wx = p.x + distance * (forwardX - planeX + planeX/W), wy = p.y + distance * (forwardY - planeY + planeY/W);
      this.drawGroundRow(y,floor,distance,wx,wy,stepX,stepY,{p,eye,projection,flashlight,columns:rayColumns});
    }
    for (let x = 0; x < W; x++) {
      const {nx,rayX,rayY,cellX,cellY,side,distance,wallH,top,bottom}=rayColumns[x];
      const hitX = p.x + rayX * distance, hitY = p.y + rayY * distance;
      const along=clamp(side?hitX-cellX:hitY-cellY,0,1),u=orientTextureU(side,rayX,rayY,along);
      const [low,high]=this.wallEnds(side?cellX:cellX-(rayX<0?-1:1),side?cellY-(rayY<0?-1:1):cellY,side,cellX,cellY);
      const full=this.wallSurface(this.textures[wallStyle(cellX,cellY)]||this.textures[0]);
      const texture=full.mips[mipLevel(full.width*distance/projection)];
      const tx = clamp(Math.floor(u * texture.width),0,texture.width-1);
      const ambient=this.stationAmbient(low+(high-low)*along,hitX,hitY);
      const beamFalloff=flashlight?1/(1+distance*distance*.043):0;
      const fog=1/(1+distance*.082+distance*distance*.004),sideShade=side?.8:1;
      const wallTextureScaleY=texture.height/wallH;
      for (let y = Math.max(0, Math.ceil(top-.5)); y < Math.min(H, Math.ceil(bottom-.5)); y++) {
        if(distance>=this.depth[y*W+x])continue;
        const ty = clamp(Math.floor((y+.5 - top) * wallTextureScaleY), 0, texture.height-1), ti = (ty * texture.width + tx) * 4;
        const beam=beamFalloff?this.wallBeam[y*W+x]*beamFalloff*castAt(x,y,hitX,hitY,eye+(horizon-y-.5)*distance/projection):0;
        surfacePixel((y * W + x) * 4, texture.data[ti], texture.data[ti + 1], texture.data[ti + 2], clamp((ambient+beam)*fog,.025,1.22)*sideShade,1,beam*fog*sideShade);
        this.depth[y*W+x]=distance;
      }
      // Low furniture covers only its projected body. The far wall remains
      // visible above it, and depth is retained separately for every pixel.
    }
    this.drawBodyMeshes(game,{yaw,eye,bob,flashlight});
    for(let x=0;x<W;x++)drawGeometry(x,1);
    const objects = [];
    if (game.enemy && !menu && game.elapsed > 15) objects.push({...game.enemy, type: 'enemy'});
    const dims = {enemy:[this.enemySize.width,this.enemySize.height,this.enemySize.base]};
    objects.sort((a,b) => (b.x-p.x)**2 + (b.y-p.y)**2 - ((a.x-p.x)**2 + (a.y-p.y)**2));
    for (const obj of objects) {
      const dx = obj.x - p.x, dy = obj.y - p.y;
      const depth = dx * forwardX + dy * forwardY;
      if (depth < .16 || depth > 23) continue;
      const lateral = dx * -forwardY + dy * forwardX;
      const tex = obj.type==='enemy'?this.enemyTexture(obj,p):this.sprites.get(obj.type);
      const [sw,sh]=dims[obj.type],base=this.enemyBase(tex)+(obj.z||0);
      const width = sw * projection / depth, height = sh * projection / depth;
      const center = W / 2 + lateral / depth * projection;
      const top = horizon + (eye - base - sh) * projection / depth;
      const left = center - width / 2;
      if (left > W || left + width < 0) continue;
      const illumination = this.brightness(obj.x,obj.y,depth,(center-W/2)/(W*.48),0,flashlight,time,game.power);
      const shade=clamp(illumination*1.65,.16,1);
      const pixels=this.spritePixels.get(tex);
      let rowBounds=this.spriteRowBounds.get(pixels);
      if(!rowBounds){rowBounds=spriteRowBounds(pixels,tex.width,tex.height);this.spriteRowBounds.set(pixels,rowBounds);}
      const sourceColumns=this.spriteSourceColumns;
      const xStart=Math.max(0,Math.ceil(left-.5)),xEnd=Math.min(W,Math.ceil(left+width-.5));
      const yStart=Math.max(0,Math.ceil(top-.5)),yEnd=Math.min(H,Math.ceil(top+height-.5));
      const uStep=tex.width/width,vStep=tex.height/height;
      for(let x=xStart;x<xEnd;x++)sourceColumns[x]=clamp(Math.floor((x+.5-left)*uStep),0,tex.width-1);
      for(let y=yStart;y<yEnd;y++){
        const sourceY=clamp(Math.floor((y+.5-top)*vStep),0,tex.height-1),sourceRow=sourceY*tex.width;
        const first=rowBounds[sourceY*2],last=rowBounds[sourceY*2+1];
        if(last<first)continue;
        // Expand by one destination pixel at each edge, then use the cached
        // exact source sample to preserve alpha antialiasing at every FOV.
        const rowStart=Math.max(xStart,Math.floor(left+first/uStep-.5));
        const rowEnd=Math.min(xEnd,Math.ceil(left+(last+1)/uStep+.5));
        for(let x=rowStart;x<rowEnd;x++){
          const index=y*W+x;
          if(depth>this.depth[index]+.001)continue;
          const source=(sourceRow+sourceColumns[x])*4;
          const alpha=pixels[source+3];if(!alpha)continue;
          if(alpha>127)this.depth[index]=depth;
          const target=index*4;
          if(alpha===255){
            data[target]=pixels[source]*shade;data[target+1]=pixels[source+1]*shade;data[target+2]=pixels[source+2]*shade;
          }else{
            const opacity=alpha/255,inverse=1-opacity;
            data[target]=data[target]*inverse+pixels[source]*shade*opacity;
            data[target+1]=data[target+1]*inverse+pixels[source+1]*shade*opacity;
            data[target+2]=data[target+2]*inverse+pixels[source+2]*shade*opacity;
          }
        }
      }
    }
    ctx.putImageData(this.frame, 0, 0);
    if(!menu)this.drawNoteHighlights(game,{yaw,eye,bob},time);
    if (!menu && game.phase === 'playing') this.drawTorch(time,moving,game.sprinting,flashlight,game.crouching,game);
    if (game.threat > .3 && !menu) {
      const gradient = ctx.createRadialGradient(W/2,H/2,H*.2,W/2,H/2,W*.65);
      gradient.addColorStop(0,'#402a2200'); gradient.addColorStop(1,`rgba(83,20,14,${game.threat*.37})`);
      ctx.fillStyle = gradient; ctx.fillRect(0,0,W,H);
    }
    if (game.phase === 'dead') {
      ctx.fillStyle = '#140d09ab'; ctx.fillRect(0,0,W,H);
      this.drawCreatureDeath();
    }
  }
  refreshNoteSurfaces(){
    for(const type of ['note-paper','story-log','booth-notice'])for(const face of ['front','side','top','bottom'])this.surfaces.set(`${type}-${face}`,surfaceTexture(type,face));
    for(const box of WORLD.geometry.filter(b=>['note-paper','story-log','booth-notice'].includes(b.type)&&b.label))for(const face of ['front','side'])this.surfaces.set(`${box.id}-${face}`,surfaceTexture(box.type,face,box.label));
    for(const materials of this.geometryMaterials)for(const faces of materials.values())for(const face of ['front','side','top','bottom'])faces[face]=this.surfaces.get(faces.keys[face]);
  }
  boxVisible(box,game){
    if(box.render===false)return false;
    const open=game.power&&(game.powerAt===null||game.elapsed-game.powerAt>=3.5);
    if(box.closedCompartment&&open||box.requiresPower&&!open||box.installedOnly&&!game.installed)return false;
    if(box.candidateIndex!==undefined&&game.objects?.find(o=>o.id===box.pickupId)?.candidateIndex!==box.candidateIndex)return false;
    if(box.pickupId&&(game.collected?.has(box.pickupId)||(game.readNotes?.has(box.pickupId)&&(!box.persistAfterRead||box.glowFor))))return false;
    if(box.glowFor){const obj=game.objects?.find(o=>o.id===box.glowFor)||this.pickups?.get(box.glowFor)||WORLD.objects.find(o=>o.id===box.glowFor);if(!obj||Math.hypot(obj.x-game.player.x,obj.y-game.player.y)>1.8)return false;}
    return true;
  }
  noteHighlights(game,{yaw,eye,bob=0}){
    const p=game.player,W=this.width,H=this.height,basis=cameraBasis(yaw,p.pitch||0),projection=W/(2*this.planeScale),markers=[];
    for(const {note,anchor} of this.noteAnchors){
      if(game.readNotes?.has(note.id))continue;
      const distance=Math.hypot(note.x-p.x,note.y-p.y);if(distance>2.1)continue;
      const point=projectPoint(anchor,p,eye,basis);if(point.z<=.04)continue;
      const x=W*.5+point.x/point.z*projection,y=H*.5+bob-point.y/point.z*projection;
      const px=Math.floor(x),py=Math.floor(y);if(px<0||px>=W||py<0)continue;
      // At normal eye height a nearby floor paper can fall below the view.
      // Keep a small bottom-edge cue only along an unobstructed floor route.
      const below=py>=H&&!note.mounted&&clearSight(p.x,p.y,note.x,note.y);
      if(py>=H&&!below)continue;
      // Test the paper's actual world position against the completed depth
      // buffer so nearby walls, furniture and the creature hide the cue.
      if(!below&&point.z>this.depth[py*W+px]+.06)continue;
      markers.push({id:note.id,x,y:below?H-10:y,alpha:Math.min(1,(2.1-distance)/.45),label:below?'NOTE BELOW':note.id==='note-supervisor'?'RECORD':'READ'});
    }
    return markers;
  }
  drawNoteHighlights(game,camera,time){
    if(game.phase==='dead'||game.phase==='won')return;
    const ctx=this.ctx,size=Math.max(4,Math.round(this.height*.012));
    for(const marker of this.noteHighlights(game,camera)){
      ctx.save();ctx.globalAlpha=marker.alpha*.9;
      const x=Math.round(marker.x),y=Math.round(marker.y)-size*2;
      ctx.strokeStyle='#151e17';ctx.lineWidth=3;
      ctx.strokeRect(x-size,y-size,size*2,size*2.5);
      ctx.strokeStyle='#d4cd98';ctx.lineWidth=1;
      ctx.strokeRect(x-size,y-size,size*2,size*2.5);
      ctx.beginPath();ctx.moveTo(x-size*.5,y);ctx.lineTo(x+size*.5,y);ctx.moveTo(x-size*.5,y+size*.65);ctx.lineTo(x+size*.25,y+size*.65);ctx.stroke();
      ctx.font=`${Math.max(7,Math.round(this.height*.018))}px monospace`;ctx.textAlign='center';
      ctx.fillStyle='#101810d9';ctx.fillRect(x-size*6,y-size-12,size*12,10);
      ctx.fillStyle='#101810';ctx.fillText(marker.label,x+1,y-size-4+1);
      ctx.fillStyle='#d4cd98';ctx.fillText(marker.label,x,y-size-4);ctx.restore();
    }
  }
  drawBodyMeshes(game,{yaw,eye,bob,flashlight}){
    if(!this.sceneMeshes.length)return;
    const p=game.player,W=this.width,H=this.height,projection=W/(2*this.planeScale),basis=cameraBasis(yaw,0),triangles=[];
    for(const mesh of this.sceneMeshes){
      if(mesh.pickupId&&game.collected?.has(mesh.pickupId))continue;
      const bound=this.meshBounds.get(mesh);if(!this.sphereInView(bound.x,bound.y,bound.z,bound.radius,p,eye,basis))continue;
      const surface=this.surfaces.get(`${mesh.type}-front`);if(!surface)continue;
      for(const face of mesh.faces){
        const vertices=face.map(v=>projectPoint(v,p,eye,basis)),clipped=[];
        for(let i=0;i<vertices.length;i++){
          const a=vertices[i],b=vertices[(i+1)%vertices.length];if(a.z>=.04)clipped.push(a);
          if((a.z>=.04)!==(b.z>=.04)){const q=(.04-a.z)/(b.z-a.z);clipped.push({x:a.x+(b.x-a.x)*q,y:a.y+(b.y-a.y)*q,z:.04,u:a.u+(b.u-a.u)*q,v:a.v+(b.v-a.v)*q});}
        }
        if(clipped.length<3)continue;
        const mid=face[2],ambient=this.stationAmbient(this.lightAt(mid.x,mid.y),mid.x,mid.y);
        const vertices2=clipped.map(v=>({x:W*.5+v.x/v.z*projection,y:H*.5+bob-v.y/v.z*projection,q:1/v.z,u:v.u/v.z,v:v.v/v.z}));
        for(let i=1;i<vertices2.length-1;i++){const a=vertices2[0],b=vertices2[i],c=vertices2[i+1];triangles.push({a,b,c,surface,opacity:mesh.opacity??1,emissive:false,ambient,shadeFactor:this.meshShades.get(face),midDepth:3/(a.q+b.q+c.q)});}
      }
    }
    triangles.sort((a,b)=>a.midDepth-b.midDepth);for(const t of triangles)this.rasterTriangle(t,flashlight);
  }
  sphereInView(x,y,z,r,player,eye,basis){
    const dx=x-player.x,dy=y-player.y,dz=z-eye;
    const forward=dx*basis.cy+dy*basis.sy,depth=forward*basis.cp+dz*basis.sp;
    const lateral=-dx*basis.sy+dy*basis.cy,vertical=dz*basis.cp-forward*basis.sp;
    if(depth+r<.04||depth-r>38)return false;
    const h=this.planeScale,v=h*this.height/this.width;
    return Math.abs(lateral)<=depth*h+r*Math.sqrt(1+h*h)
      &&Math.abs(vertical)<=depth*v+r*Math.sqrt(1+v*v)+.03;
  }
  litSideFaces(box,face,vertices){
    // A long train/booth face can span several differently lit map cells.
    // Cache pieces at cell boundaries, retaining full-face texture coordinates.
    // Light is sampled at both ends of each piece and blended between them,
    // which matches the level raycaster without a lookup for every pixel.
    this.sideFaceCache??=new WeakMap();
    let cache=this.sideFaceCache.get(box);if(!cache||cache.source!==this.lightmap){cache={source:this.lightmap};this.sideFaceCache.set(box,cache);}
    if(cache[face])return cache[face];
    const [a,b,c,d]=vertices,axis=Math.abs(b[0]-a[0])>.000001?0:1;
    const span=b[axis]-a[axis],lo=Math.min(a[axis],b[axis]),hi=Math.max(a[axis],b[axis]),cuts=[0,1];
    for(let cell=Math.floor(lo)+1;cell<hi-.000001;cell++)cuts.push((cell-a[axis])/span);
    cuts.sort((x,y)=>x-y);
    const at=(v,w,t)=>{const point=v.map((value,i)=>value+(w[i]-value)*t);point.push(this.lightAt(point[0],point[1]));return point;},pieces=[];
    for(let i=1;i<cuts.length;i++){
      pieces.push([at(a,b,cuts[i-1]),at(a,b,cuts[i]),at(d,c,cuts[i]),at(d,c,cuts[i-1])]);
    }
    return cache[face]=pieces;
  }
  // Baked shade times cell light, at floor resolution. Rebuilt only if the
  // station's light layout itself is replaced.
  groundLight(floor){
    if(this.groundSource!==this.lightmap){
      const w=this.mapWidth*GROUND_RES,h=this.mapHeight*GROUND_RES;
      this.floorLight=new Float32Array(w*h);this.ceilingLight=new Float32Array(w*h);
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const i=y*w+x,light=this.lightAt((x+.5)/GROUND_RES,(y+.5)/GROUND_RES);
        this.floorLight[i]=light*this.floorShade[i];this.ceilingLight[i]=light*this.ceilingShade[i];
      }
      this.groundSource=this.lightmap;
    }
    return floor?this.floorLight:this.ceilingLight;
  }
  // One screen row of floor or ceiling. Distance is constant along the row, so
  // detail level, fog and beam falloff are settled once and only texture and
  // light are looked up per pixel. Both camera paths use it, so they agree.
  drawGroundRow(y,floor,t,wx,wy,stepX,stepY,{p,eye,projection,flashlight,columns}){
    const W=this.width,data=this.frame.data,depth=this.depth,mw=this.mapWidth,mh=this.mapHeight,solid=this.solidCells,lamps=this.lampCells;
    const fog=1/(1+t*.082+t*t*.004),beamFalloff=flashlight?fog/(1+t*t*.043):0,rowY=y+.5,far=t>25;
    // Rows compress with distance, so grazing floor needs coarser detail than
    // its width alone suggests.
    const footprint=t/projection*Math.max(1,t*.45),level=mipLevel(256*footprint),coarse=mipLevel(128*footprint);
    const main=this.ground[floor?'floor':'ceiling'].mips[level],pixels=main.data,size=main.width,scale=size/2,mask=size-1;
    const track=this.ground.track.mips[coarse],lampArt=this.ground['ceiling-lamp'].mips[level],panels=this.panels;
    const light=this.groundLight(floor),lw=mw*GROUND_RES,beamShape=this.floorBeam;
    const mirror=1+WORLD.ceilingHeight/eye,mirrorX=stepX*mirror,mirrorY=stepY*mirror,sheen=floor?t/(t+2.2)*.5:0;
    let rx=p.x+(wx-p.x)*mirror,ry=p.y+(wy-p.y)*mirror;
    const bounds=this.shadowBounds,shadowRow=bounds&&y>=bounds.top&&y<=bounds.bottom?this.creatureShadow:null,surfaceZ=floor?0:WORLD.ceilingHeight;
    // Outside the few seconds of generator start-up, station light is a plain
    // scale and offset for the whole row.
    const starting=this.lightsStarting(),gain=this.stationAmbient(1,1,1)-this.stationAmbient(0,1,1),lift=this.stationAmbient(0,1,1);
    for(let x=0;x<W;x++,wx+=stepX,wy+=stepY,rx+=mirrorX,ry+=mirrorY){
      if(columns){const column=columns[x];if(rowY>=column.top&&rowY<column.bottom)continue;}
      const index=y*W+x;
      if(columns&&t>=depth[index])continue;
      depth[index]=t;
      const i=index*4;
      // Walls always cover ground outside the open cells, so skip its shading.
      const cellX=wx|0,cellY=wy|0,cell=cellY*mw+cellX;
      if(far||!(wx>=0&&wy>=0&&wx<mw&&wy<mh)||solid[cell]){data[i]=5;data[i+1]=7;data[i+2]=6;data[i+3]=255;continue;}
      let art=pixels,ti,tint=1,polished=false;
      if(floor){
        if(wx>1&&wx<6&&wy>17&&wy<47){
          // The tactile strip ends with the platform; past it the ballast carries on.
          art=track.data;ti=(((wy*track.height|0)%track.height)*track.width+(((wy>=31.8&&wx>5.2?wx-2:wx)-1)/5*track.width|0))*4;
        }else{polished=true;ti=(((wy*scale|0)&mask)*size+((wx*scale|0)&mask))*4;}
      }else if(lamps[cell]){
        const u=wx-cellX,v=wy-cellY;art=lampArt.data;ti=((v*lampArt.height|0)*lampArt.width+(u*lampArt.width|0))*4;
        if(u>.43&&u<.55&&v>.12&&v<.88){
          const glow=this.stationAmbient(.48,wx,wy);
          data[i]=art[ti]*glow+3;data[i+1]=art[ti+1]*glow+5;data[i+2]=art[ti+2]*glow+4;data[i+3]=255;continue;
        }
      }else{
        const panel=panels[cell];
        ti=((((wy-cellY+(panel>>1))*scale|0)&mask)*size+(((wx-cellX+(panel&1))*scale|0)&mask))*4;if(wy>=32)tint=.4;
      }
      // Offsetting alternate pixels by half a sample hides the light grid.
      const lit=light[(wy*GROUND_RES+(x+y&1)*.5|0)*lw+(wx*GROUND_RES+(y&1)*.5|0)];
      let ambient=(starting?this.stationAmbient(lit,wx,wy):lit*gain+lift)*fog,beam=beamFalloff?beamShape[index]*beamFalloff:0,contact=1;
      if(shadowRow&&x>=bounds.left&&x<=bounds.right){
        if(beam)beam*=monsterShadowAt(shadowRow,wx,wy,surfaceZ,true);
        if(floor){contact=monsterShadowAt(shadowRow,wx,wy);ambient*=contact;}
      }
      const total=ambient+beam,shade=(total<.025?.025:total>1.22?1.22:total)*tint;
      let red=art[ti]*(shade+beam*WARM_R)+3,green=art[ti+1]*shade+5,blue=art[ti+2]*(shade-beam*WARM_B)+4;
      if(polished&&rx>=0&&ry>=0&&rx<mw&&ry<mh&&lamps[(ry|0)*mw+(rx|0)]){
        const gloss=this.lampGloss(wx,wy,rx,ry);
        if(gloss){
          const glow=gloss*sheen*this.stationAmbient(.48,rx,ry)*art[ti+1]/110*contact;
          red+=172*glow;green+=186*glow;blue+=150*glow;
        }
      }
      data[i]=red;data[i+1]=green;data[i+2]=blue;data[i+3]=255;
    }
  }
  renderPitched(game,time,{menu=false}={}){
    // True pinhole projection. A pitched ray changes horizontal direction by
    // row; projecting world faces avoids the horizon-shift approximation.
    const W=this.width,H=this.height,data=this.frame.data,depth=this.depth,p=game.player;
    const basis=cameraBasis(p.yaw+(menu?Math.sin(time*.11)*.12:0),p.pitch||0);
    const projection=W/(2*this.planeScale),eye=game.crouching&&!menu?WORLD.crouchEyeHeight:WORLD.eyeHeight;
    const moving=game.moving&&!menu,bob=this.walkBob(game,time,menu);
    const centerY=H*.5+bob,flashlight=menu||(game.flashlight&&game.battery>0);
    this.prepareShadowBounds({x:p.x,y:p.y,eye,basis,projection,centerY});
    this.flicker=1;
    // Floor/ceiling rays share their intersection distance across each row.
    // Positions advance linearly across the row, retaining the cheap plane pass.
    for(let y=0;y<H;y++){
      const vertical=(centerY-y-.5)/projection;
      const rz=basis.sp+vertical*basis.cp,rf=basis.cp-vertical*basis.sp;
      const floor=rz<0,t=Math.min(1e6,Math.abs((floor?-eye:WORLD.ceilingHeight-eye)/(rz||1e-9)));
      const stepX=-basis.sy*t/projection,stepY=basis.cy*t/projection;
      const wx=p.x+t*(basis.cy*rf-basis.sy*(.5-W*.5)/projection),wy=p.y+t*(basis.sy*rf+basis.cy*(.5-W*.5)/projection);
      this.drawGroundRow(y,floor,t,wx,wy,stepX,stepY,{p,eye,projection,flashlight,columns:null});
    }
    const opaque=[],transparent=[],near=.04;
    const emit=(world,surface,opacity=1,emissive=false,shadeFactor=1,noCreatureShadow=false,density=0)=>{
      if(!surface)return;
      let mx=0,my=0,mz=0;for(const v of world){mx+=v.x;my+=v.y;mz+=v.z;}mx/=world.length;my/=world.length;mz/=world.length;
      const dx=mx-p.x,dy=my-p.y,dz=mz-eye,horizontal=dx*basis.cy+dy*basis.sy;
      const cameraDepth=horizontal*basis.cp+dz*basis.sp;
      const radius=Math.hypot(world[2].x-world[0].x,world[2].y-world[0].y,world[2].z-world[0].z)/2;
      const farDepth=Math.max(0,cameraDepth+radius);
      if(cameraDepth+radius<near||Math.abs(-dx*basis.sy+dy*basis.cy)>farDepth*this.planeScale+radius
        ||Math.abs(dz*basis.cp-horizontal*basis.sp)>farDepth*this.planeScale*H/W+radius)return;
      const vertices=world.map(vertex=>projectPoint(vertex,p,eye,basis));
      const level=world[0].l===undefined?this.stationAmbient(this.lightAt(mx,my),mx,my):0;
      vertices.forEach((vertex,i)=>{vertex.l=world[i].l===undefined?level:this.stationAmbient(world[i].l,mx,my);});
      // Clip before perspective division, including faces crossing the camera.
      const clipped=[];
      for(let i=0;i<vertices.length;i++){
        const a=vertices[i],b=vertices[(i+1)%vertices.length];
        if(a.z>=near)clipped.push(a);
        if((a.z>=near)!==(b.z>=near)){
          const q=(near-a.z)/(b.z-a.z);
          clipped.push({x:a.x+(b.x-a.x)*q,y:a.y+(b.y-a.y)*q,z:near,u:a.u+(b.u-a.u)*q,v:a.v+(b.v-a.v)*q,l:a.l+(b.l-a.l)*q});
        }
      }
      if(clipped.length<3)return;
      const projected=clipped.map(v=>({x:W*.5+v.x/v.z*projection,y:centerY-v.y/v.z*projection,q:1/v.z,u:v.u/v.z,v:v.v/v.z,l:v.l/v.z}));
      const uneven=clipped.some(v=>Math.abs(v.l-clipped[0].l)>.0005),ambient=clipped[0].l,lod=density/projection;
      for(let i=1;i<projected.length-1;i++){
        const a=projected[0],b=projected[i],c=projected[i+1];
        const midDepth=3/(a.q+b.q+c.q);
        (opacity<1?transparent:opaque).push({a,b,c,surface,opacity,emissive,shadeFactor,ambient,uneven,lod,midDepth,noCreatureShadow});
      }
    };
    const quad=(coordinates,surface,opacity=1,emissive=false,shadeFactor=1,noCreatureShadow=false)=>{
      if(!surface)return;
      const [a,b]=coordinates,density=surface.mips?surface.width*Math.abs(b[3]-a[3])/(Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])||1):0;
      emit(coordinates.map(([x,y,z,u,v,l])=>({x,y,z,u,v,l})),surface,opacity,emissive,shadeFactor,noCreatureShadow,density);
    };
    if(!this.wallFaces||this.wallFacesSource!==this.lightmap){
      this.wallFaces=[];this.wallFacesSource=this.lightmap;
      for(let y=0;y<WORLD.map.length;y++)for(let x=0;x<WORLD.map[y].length;x++){
        if(isWall(x,y))continue;
        const z=WORLD.ceilingHeight;
        const sides=[[-1,0,[[x,y,0,0,1],[x,y+1,0,1,1],[x,y+1,z,1,0],[x,y,z,0,0]]],
          [1,0,[[x+1,y+1,0,0,1],[x+1,y,0,1,1],[x+1,y,z,1,0],[x+1,y+1,z,0,0]]],
          [0,-1,[[x+1,y,0,0,1],[x,y,0,1,1],[x,y,z,1,0],[x+1,y,z,0,0]]],
          [0,1,[[x,y+1,0,0,1],[x+1,y+1,0,1,1],[x+1,y+1,z,1,0],[x,y+1,z,0,0]]]];
        for(const [dx,dy,vertices] of sides)if(isWall(x+dx,y+dy)){
          const cx=x+dx,cy=y+dy,[low,high]=this.wallEnds(x,y,dy?1:0,cx,cy);
          // Match orientTextureU in the level raycaster. Otherwise the entire
          // wall texture reverses as soon as vertical look selects this path.
          for(const vertex of vertices){vertex[3]=1-vertex[3];vertex[5]=(dy?vertex[0]>x:vertex[1]>y)?high:low;}
          this.wallFaces.push({vertices,dx,dy,x:x+.5,y:y+.5,surface:this.wallSurface(this.textures[wallStyle(cx,cy)]||this.textures[0])});
        }
      }
    }
    for(const wall of this.wallFaces){
      if(Math.hypot(wall.x-p.x,wall.y-p.y)>35)continue;
      // The camera must be on the open side of this wall boundary.
      const v=wall.vertices[0];if((p.x-v[0])*wall.dx+(p.y-v[1])*wall.dy>0)continue;
      quad(wall.vertices,wall.surface,1,false,wall.dy?.8:1);
    }
    const materials=this.geometryMaterials[game.power?1:0];
    for(const box of WORLD.geometry){
      if(!this.boxVisible(box,game)||Math.hypot((box.x1+box.x2)/2-p.x,(box.y1+box.y2)/2-p.y)>38)continue;
      const bounds=this.geometryBounds.get(box);
      if(!this.sphereInView(bounds.x,bounds.y,(box.base||0)+box.height/2,Math.hypot(bounds.radius,box.height/2),p,eye,basis))continue;
      const faces=this.geometryMaterials[(box.type==='fuse-slot'||box.type==='power-status')?Number(game.installed||game.power):Number(game.power)].get(box);if(!faces)continue;
      const surface=face=>this.surfaces.get(faces.keys[face]);
      const {x1,x2,y1,y2}=box,z1=box.base||0,z2=z1+box.height,opacity=box.opacity??1;
      const inside=p.x>=x1&&p.x<=x2&&p.y>=y1&&p.y<=y2&&eye>=z1&&eye<=z2;
      const side=(face,vertices,factor=1)=>{
        const material=surface(geometryMaterialFace(box,face));
        for(const piece of this.litSideFaces(box,face,vertices))quad(piece,material,opacity,box.emissive,factor);
      };
      if(p.x<x1||inside)side('west',[[x1,y1,z1,0,1],[x1,y2,z1,1,1],[x1,y2,z2,1,0],[x1,y1,z2,0,0]]);
      if(p.x>x2||inside)side('east',[[x2,y2,z1,0,1],[x2,y1,z1,1,1],[x2,y1,z2,1,0],[x2,y2,z2,0,0]]);
      if(p.y<y1||inside)side('north',[[x2,y1,z1,0,1],[x1,y1,z1,1,1],[x1,y1,z2,1,0],[x2,y1,z2,0,0]],.8);
      if(p.y>y2||inside)side('south',[[x1,y2,z1,0,1],[x2,y2,z1,1,1],[x2,y2,z2,1,0],[x1,y2,z2,0,0]],.8);
      if(eye>z2||inside)quad([[x1,y1,z2,0,0],[x2,y1,z2,1,0],[x2,y2,z2,1,1],[x1,y2,z2,0,1]],surface('top'),opacity,box.emissive);
      if(eye<z1||inside)quad([[x1,y1,z1,0,0],[x2,y1,z1,1,0],[x2,y2,z1,1,1],[x1,y2,z1,0,1]],surface('bottom'),opacity,box.emissive,.65);
    }
    for(const mesh of this.sceneMeshes){
      if(mesh.pickupId&&game.collected?.has(mesh.pickupId))continue;
      const bound=this.meshBounds.get(mesh);if(!this.sphereInView(bound.x,bound.y,bound.z,bound.radius,p,eye,basis))continue;
      for(const face of mesh.faces)emit(face,this.surfaces.get(`${mesh.type}-front`),mesh.opacity??1,false,this.meshShades.get(face));
    }
    if(game.enemy&&!menu&&game.elapsed>15){
      const e=game.enemy,tex=this.enemyTexture(e,p),{width,height}=this.enemySize,base=this.enemyBase(tex)+(e.z||0);
      const dx=-basis.sy*width/2,dy=basis.cy*width/2;
      quad([[e.x-dx,e.y-dy,base,0,1],[e.x+dx,e.y+dy,base,1,1],[e.x+dx,e.y+dy,base+height,1,0],[e.x-dx,e.y-dy,base+height,0,0]],
        {data:this.spritePixels.get(tex),width:tex.width,height:tex.height},1,false,1.65,true);
    }
    opaque.sort((a,b)=>a.midDepth-b.midDepth);for(const triangle of opaque)this.rasterTriangle(triangle,flashlight);
    transparent.sort((a,b)=>b.midDepth-a.midDepth);for(const triangle of transparent)this.rasterTriangle(triangle,flashlight);
    this.ctx.putImageData(this.frame,0,0);
    if(!menu)this.drawNoteHighlights(game,{yaw:p.yaw,eye,bob},time);
    if(!menu&&game.phase==='playing')this.drawTorch(time,moving,game.sprinting,flashlight,game.crouching,game);
    if(game.threat>.3&&!menu){const glow=this.ctx.createRadialGradient(W/2,H/2,H*.2,W/2,H/2,W*.65);glow.addColorStop(0,'#402a2200');glow.addColorStop(1,`rgba(83,20,14,${game.threat*.37})`);this.ctx.fillStyle=glow;this.ctx.fillRect(0,0,W,H);}
    if(game.phase==='dead')this.drawCreatureDeath();
  }
  rasterTriangle(triangle,flashlight){
    const W=this.width,H=this.height,data=this.frame.data,depth=this.depth;
      let {a,b,c}=triangle;const {opacity,emissive,shadeFactor,uneven}=triangle;let {surface,ambient}=triangle;
      let area=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
      if(Math.abs(area)<1e-6)return;if(area<0){const swap=b;b=c;c=swap;area=-area;}
      const minX=Math.max(0,Math.ceil(Math.min(a.x,b.x,c.x)-.5)),maxX=Math.min(W-1,Math.floor(Math.max(a.x,b.x,c.x)-.5));
      const minY=Math.max(0,Math.ceil(Math.min(a.y,b.y,c.y)-.5)),maxY=Math.min(H-1,Math.floor(Math.max(a.y,b.y,c.y)-.5));
      if(minX>maxX||minY>maxY)return;
      // Most triangles sit at one detail level; only long walls span several.
      const mips=triangle.lod?surface.mips:null,lod=triangle.lod;let mixed=false;
      if(mips){const near=mipLevel(lod/Math.max(a.q,b.q,c.q)),far=mipLevel(lod/Math.min(a.q,b.q,c.q));surface=mips[near];mixed=near!==far;}
      const inv=1/area;
      const ax=-(c.y-b.y)*inv,ay=(c.x-b.x)*inv,bx=-(a.y-c.y)*inv,by=(a.x-c.x)*inv;
      const la=uneven?a.l-c.l:0,lb=uneven?b.l-c.l:0,lStep=ax*la+bx*lb;
      const qa=a.q-c.q,qb=b.q-c.q,ua=a.u-c.u,ub=b.u-c.u,va=a.v-c.v,vb=b.v-c.v;
      const qStep=ax*qa+bx*qb,uStep=ax*ua+bx*ub,vStep=ax*va+bx*vb;
      const tlA=c.y<b.y||(c.y===b.y&&c.x>b.x),tlB=a.y<c.y||(a.y===c.y&&a.x>c.x),tlC=b.y<a.y||(b.y===a.y&&b.x>a.x);
      const abMin=Math.min(a.y,b.y),abMax=Math.max(a.y,b.y),abSlope=(b.x-a.x)/(b.y-a.y||1);
      const bcMin=Math.min(b.y,c.y),bcMax=Math.max(b.y,c.y),bcSlope=(c.x-b.x)/(c.y-b.y||1);
      const caMin=Math.min(c.y,a.y),caMax=Math.max(c.y,a.y),caSlope=(a.x-c.x)/(a.y-c.y||1);
      for(let y=minY;y<=maxY;y++){
        // Scan only the triangle's row span instead of its entire rectangle.
        const py=y+.5;let left=Infinity,right=-Infinity;
        // Edge slopes are constant for the triangle. Avoid allocating three
        // arrays and dividing on every scanline, especially near furniture.
        if(py>=abMin&&py<abMax){const hit=a.x+(py-a.y)*abSlope;left=Math.min(left,hit);right=Math.max(right,hit);}
        if(py>=bcMin&&py<bcMax){const hit=b.x+(py-b.y)*bcSlope;left=Math.min(left,hit);right=Math.max(right,hit);}
        if(py>=caMin&&py<caMax){const hit=c.x+(py-c.y)*caSlope;left=Math.min(left,hit);right=Math.max(right,hit);}
        const start=Math.max(minX,Math.ceil(left-.5)),end=Math.min(maxX,Math.floor(right-.5));
        let wa=((c.x-b.x)*(py-b.y)-(c.y-b.y)*(start+.5-b.x))*inv;
        let wb=((a.x-c.x)*(py-c.y)-(a.y-c.y)*(start+.5-c.x))*inv;
        let q=c.q+wa*qa+wb*qb,u=c.u+wa*ua+wb*ub,v=c.v+wa*va+wb*vb,l=uneven?c.l+wa*la+wb*lb:0;
        for(let x=start;x<=end;x++,wa+=ax,wb+=bx,q+=qStep,u+=uStep,v+=vStep,l+=lStep){
          const wc=1-wa-wb;
          if(wa<-1e-8||wb<-1e-8||wc<-1e-8||Math.abs(wa)<1e-8&&!tlA||Math.abs(wb)<1e-8&&!tlB||Math.abs(wc)<1e-8&&!tlC)continue;
          const d=1/q,index=y*W+x;
          if(d>depth[index]+.0001)continue;
          if(mixed)surface=mips[mipLevel(lod*d)];if(uneven)ambient=l*d;
          const tx=clamp(Math.floor(u*d*surface.width),0,surface.width-1),ty=clamp(Math.floor(v*d*surface.height),0,surface.height-1),ti=(ty*surface.width+tx)*4;
          const alpha=surface.data[ti+3]/255*opacity;if(alpha<=0)continue;
          let cast=1,contact=1;
          if(this.creatureShadow&&!triangle.noCreatureShadow&&this.shadowCamera&&x>=this.shadowBounds.left&&x<=this.shadowBounds.right&&y>=this.shadowBounds.top&&y<=this.shadowBounds.bottom){
            const cam=this.shadowCamera,k=(x+.5-W*.5)/cam.projection,j=(cam.centerY-y-.5)/cam.projection,b=cam.basis;
            const rf=b.cp-j*b.sp,wx=cam.x+d*(b.cy*rf-b.sy*k),wy=cam.y+d*(b.sy*rf+b.cy*k),wz=cam.eye+d*(b.sp+j*b.cp);
            cast=monsterShadowAt(this.shadowBounds&&x>=this.shadowBounds.left&&x<=this.shadowBounds.right&&y>=this.shadowBounds.top&&y<=this.shadowBounds.bottom?this.creatureShadow:null,wx,wy,wz,true);contact=monsterShadowAt(this.shadowBounds&&x>=this.shadowBounds.left&&x<=this.shadowBounds.right&&y>=this.shadowBounds.top&&y<=this.shadowBounds.bottom?this.creatureShadow:null,wx,wy,wz);
          }
          const fog=1/(1+d*.082+d*d*.004),beam=flashlight?this.wallBeam[index]*cast/(1+d*d*.043)*fog:0;
          const shade=emissive?.8:clamp(ambient*contact*fog+beam,.025,1.22)*shadeFactor,warm=emissive?0:beam*shadeFactor;
          const red=surface.data[ti]*(shade+warm*WARM_R)+3,green=surface.data[ti+1]*shade+5,blue=surface.data[ti+2]*(shade-warm*WARM_B)+4;
          const target=index*4,inverse=1-alpha;
          // Opaque station surfaces do not need destination reads or blending.
          if(alpha===1){
            data[target]=red;data[target+1]=green;data[target+2]=blue;
          }else{
            data[target]=data[target]*inverse+red*alpha;
            data[target+1]=data[target+1]*inverse+green*alpha;
            data[target+2]=data[target+2]*inverse+blue*alpha;
          }
          if(opacity>=1&&surface.data[ti+3]>0)depth[index]=d;
        }
      }
  }
  prepareTorch(image){
    const source=makeCanvas(192,173),ctx=source.getContext('2d');
    ctx.drawImage(image,120,232,1134,1022,0,0,192,173);
    const pixels=ctx.getImageData(0,0,192,173).data;
    // Match the scene's muted olive palette, limited detail and stable grain.
    // Preserve alpha exactly, including antialiased edges; darkening an overlay
    // with globalAlpha would incorrectly make the hand see-through.
    this.torchLightFrames=Array.from({length:16},(_,level)=>{
      const frame=makeCanvas(192,173),fc=frame.getContext('2d'),out=fc.createImageData(192,173),gain=.08+level*.92/15;
      for(let i=0;i<pixels.length;i+=4){
        out.data[i+3]=pixels[i+3];if(!pixels[i+3])continue;
        const r=pixels[i],g=pixels[i+1],b=pixels[i+2],luma=r*.2126+g*.7152+b*.0722;
        const pixel=i/4,grain=(hash(pixel%192,Math.floor(pixel/192))-.5)*3.5;
        out.data[i]=Math.round(clamp((luma*.62+r*.38)*.92*gain+3+grain,0,252)/3)*3;
        out.data[i+1]=Math.round(clamp((luma*.62+g*.38)*.98*gain+5+grain,0,252)/3)*3;
        out.data[i+2]=Math.round(clamp((luma*.62+b*.38)*.86*gain+4+grain,0,252)/3)*3;
      }
      fc.putImageData(out,0,0);return frame;
    });
    this.torchFrames={on:this.torchLightFrames[9],off:this.torchLightFrames[4]};
  }
  torchShade(game,on){
    // Blend light cells so crossing a grid boundary does not snap the exposure.
    const x=game.player.x-.5,y=game.player.y-.5,ix=Math.floor(x),iy=Math.floor(y),fx=fract(x),fy=fract(y);
    const sample=(dx,dy)=>this.lightmap[iy+dy]?.[ix+dx]??.16;
    const light=(sample(0,0)*(1-fx)+sample(1,0)*fx)*(1-fy)+(sample(0,1)*(1-fx)+sample(1,1)*fx)*fy;
    const ambient=this.stationAmbient(light,x,y);
    return clamp(.06+ambient*.78+(on?.30:0),.08,1);
  }
  updateTorchMotion(time,moving,sprinting,crouching,player=null,locomotion=null){
    let m=this.torchMotion;
    if(!m||time<m.time){
      m=this.torchMotion={time,yaw:player?.yaw||0,pitch:player?.pitch||0,cycle:0,walk:0,run:0,crouch:crouching?1:0,equip:1,lookX:0,lookY:0,strafe:0};
    }
    const dt=clamp(time-m.time,0,.08),blend=1-Math.exp(-dt*11),lookBlend=1-Math.exp(-dt*14);
    const yaw=player?.yaw??m.yaw,pitch=player?.pitch??m.pitch;
    const yawDelta=Math.atan2(Math.sin(yaw-m.yaw),Math.cos(yaw-m.yaw));
    const lookX=dt?clamp(-yawDelta/dt*.45,-6,6):m.lookX;
    const lookY=dt?clamp((pitch-m.pitch)/dt*.35,-4,4):m.lookY;
    m.lookX+=(lookX-m.lookX)*lookBlend;m.lookY+=(lookY-m.lookY)*lookBlend;
    m.walk+=((moving?1:0)-m.walk)*blend;m.run+=((sprinting&&moving?1:0)-m.run)*blend;
    m.crouch+=((crouching?1:0)-m.crouch)*blend;m.equip*=Math.exp(-dt*10);
    m.strafe+=((moving?(locomotion?.strafe||0):0)-m.strafe)*blend;
    if(locomotion?.distance>0)m.cycle=locomotion.phase;else m.cycle+=dt*(7.5+4*m.run)*m.walk;
    const side=Math.abs(m.strafe);
    m.x=Math.sin(m.cycle)*m.walk*(2.5+1.5*m.run)*(1-side*.35)-m.strafe*3+Math.sin(time*1.2)*.45+m.lookX;
    m.y=Math.abs(Math.cos(m.cycle))*m.walk*(2.4+1.6*m.run)*(1-side*.55)+m.run*5+m.crouch*4+m.equip*38+Math.sin(time*1.3)*.6+m.lookY;
    m.angle=Math.sin(m.cycle)*m.walk*(.009+.005*m.run)+Math.sin(time*1.1)*.002+m.lookX*.002-m.strafe*.014;
    m.time=time;m.yaw=yaw;m.pitch=pitch;return m;
  }
  drawTorch(time,moving,sprinting,on,crouching=false,game=null) {
    if(!on){this.torchMotion=null;return;}
    const level=game&&this.torchLightFrames?Math.round((this.torchShade(game,on)-.08)/.92*15):null;
    const texture=level===null?this.torchFrames?.[on?'on':'off']:this.torchLightFrames[level];if(!texture)return;
    const ctx=this.ctx,W=this.width,H=this.height,scale=Math.min(H/340,W/530);
    const motion=this.updateTorchMotion(time,moving,sprinting,crouching,game?.player,game?.locomotion);
    ctx.save();ctx.translate(W*.96+motion.x*scale,H*1.015+motion.y*scale);
    ctx.scale(scale,scale);ctx.rotate(motion.angle);
    ctx.imageSmoothingEnabled=false;
    // The reference pose is already perspective-correct. One image and one
    // transform keep the fingers, torch and forearm attached at every pitch.
    ctx.drawImage(texture,-180,-162.1875,180,162.1875);ctx.restore();
  }

}
