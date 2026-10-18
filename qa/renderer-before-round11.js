import { WORLD, isWall } from '../world.js';

const TAU = Math.PI * 2;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const fract = (v) => v - Math.floor(v);
const hash = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
const makeCanvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
};

export function getEnemyFrame(enemy, count = 16) {
  if (!enemy?.moving || !Number.isFinite(enemy.walkCycle)) return 0;
  return Math.floor(((enemy.walkCycle % TAU) + TAU) % TAU / TAU * count) % count;
}

// A view describes which side of the creature the observer sees, not the
// direction in which the observer happens to turn their own camera.
export function getEnemyView(enemy, camera, count = 8) {
  if (!enemy || !camera) return 0;
  const yaw = Number.isFinite(enemy.yaw) ? enemy.yaw : 0;
  const angle = Math.atan2(camera.y-enemy.y,camera.x-enemy.x)-yaw;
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
    if(cos>.7){ctx.fillStyle='#24372b';ctx.font='4px monospace';ctx.fillText('LRT',bx-3,by+4);}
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

function surfaceTexture(type, face, label='') {
  const c = makeCanvas(type === 'train' && face === 'side' ? 1024 : type==='booth-title' ? 512 : 256, 256);
  const ctx = c.getContext('2d'), w=c.width;
  ctx.fillStyle=type==='train'?'#9fa69b':'#56736c';ctx.fillRect(0,0,w,256);
  if(type==='train-bellows') {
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
      ctx.fillStyle='#c7ceb4';ctx.font='bold 15px monospace';ctx.fillText('LRT  —  017',23,241);ctx.font='10px monospace';ctx.fillText('OUT OF SERVICE',w-133,241);
    } else {
      ctx.fillStyle='#203d36';ctx.fillRect(16,22,w-32,27);ctx.fillStyle='#d0c995';ctx.font='bold 15px monospace';ctx.textAlign='center';ctx.fillText('01  /  LAST TRAIN',w/2,41);
      ctx.fillStyle='#1b3330';ctx.fillRect(24,57,w-48,96);ctx.fillStyle='#091d21';ctx.fillRect(30,63,94,81);ctx.fillRect(132,63,94,81);
      ctx.strokeStyle='#5b7771';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(42,70);ctx.lineTo(111,105);ctx.moveTo(144,73);ctx.lineTo(215,109);ctx.stroke();
      ctx.fillStyle='#929d8b';ctx.fillRect(43,166,170,24);ctx.fillStyle='#e6ce87';ctx.fillRect(25,168,20,13);ctx.fillRect(211,168,20,13);
      ctx.fillStyle='#b4b897';ctx.font='bold 17px monospace';ctx.fillText('LRT 017',w/2,207);ctx.fillStyle='#132921';ctx.fillRect(105,233,46,23);
    }
    ctx.fillStyle='#16281f';for(const x of [18,w-55]){ctx.fillRect(x,235,37,21);ctx.fillStyle='#667067';ctx.fillRect(x+5,239,27,5);ctx.fillStyle='#16281f';}
  } else if(type==='booth') {
    ctx.fillStyle='#465e51';ctx.fillRect(0,0,w,256);ctx.fillStyle='#223c2f';ctx.fillRect(0,222,w,34);
    ctx.strokeStyle='#71816a';ctx.lineWidth=3;for(let x=0;x<w;x+=64)ctx.strokeRect(x+4,13,56,196);
  } else {
    const wood=['crate','plank','worktop','countertop'].includes(type);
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
      if(face==='front'){ctx.fillStyle='#e0d5a7';ctx.font='bold 82px monospace';ctx.textAlign='center';ctx.fillText(label||'TICKETS',w/2,162);}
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
      ctx.fillStyle='#617568';ctx.fillRect(0,0,w,256);ctx.strokeStyle='#253e31';ctx.lineWidth=7;ctx.strokeRect(5,5,w-10,246);
      if(face==='front'){
        ctx.fillStyle='#243c2e';for(let y=47;y<85;y+=8)ctx.fillRect(35,y,w-70,4);
        ctx.fillStyle='#c5bc94';ctx.fillRect(91,17,74,21);ctx.fillStyle='#344434';ctx.textAlign='center';ctx.font='bold 16px monospace';ctx.fillText(label||'01',128,33);
        ctx.fillStyle='#1d372a';ctx.fillRect(190,121,19,48);ctx.fillStyle='#b1ad8b';ctx.fillRect(194,124,5,38);
        ctx.strokeStyle='#9c8968';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(31,157);ctx.lineTo(120,148);ctx.lineTo(157,157);ctx.stroke();
      }
    }else if(type==='metal-frame'||type==='vice'){
      ctx.fillStyle=type==='vice'?'#61786a':'#3f594a';ctx.fillRect(0,0,w,256);ctx.fillStyle='#9ba993';ctx.fillRect(9,0,16,256);ctx.fillStyle='#1b3426';ctx.fillRect(w-20,0,14,256);
      if(type==='vice'){ctx.strokeStyle='#253d2d';ctx.lineWidth=3;for(let y=12;y<256;y+=24){ctx.beginPath();ctx.moveTo(30,y);ctx.lineTo(w-30,y);ctx.stroke();}}
    }else if(type==='worktop'||type==='countertop'){
      ctx.fillStyle='#9b8156';ctx.fillRect(0,0,w,256);ctx.fillStyle='#52432e';ctx.fillRect(0,216,w,40);
      ctx.strokeStyle='#c0a67c';ctx.lineWidth=3;for(let y=19;y<224;y+=57){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y+3);ctx.stroke();}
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
  // Scratches and corrosion are generated once at construction, not per ray.
  ctx.globalAlpha=.25;for(let i=0;i<180;i++){const x=hash(i,2)*w,y=hash(i,7)*256;ctx.fillStyle=i%3?'#1f342a':'#b0a57c';ctx.fillRect(x,y,1+hash(i,9)*8,1+hash(i,11)*4);}ctx.globalAlpha=1;
  return {data:ctx.getImageData(0,0,w,256).data,width:w,height:256};
}

function signSprite(title, detail) {
  const c=makeCanvas(384,104),ctx=c.getContext('2d');
  ctx.fillStyle='#263f37';ctx.fillRect(0,0,384,104);ctx.strokeStyle='#9ba68b';ctx.lineWidth=3;ctx.strokeRect(3,3,378,98);
  ctx.fillStyle='#d1d4b1';ctx.textAlign='center';ctx.font='bold 26px monospace';ctx.fillText(title,192,43);
  ctx.fillStyle='#a6b49b';ctx.font='14px monospace';ctx.fillText(detail,192,77);return c;
}

function wallTexture(style) {
  const c = makeCanvas(128, 128), ctx = c.getContext('2d');
  const pixels = ctx.createImageData(128, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const i = (y * 128 + x) * 4;
    const grit = (hash(x, y) - .5) * 20;
    let col = y < 62 ? [152, 156, 142] : [57, 81, 76];
    if (style === 1) col = y < 62 ? [129, 134, 128] : [62, 70, 65];
    if (style === 2) col = [84, 91, 89];
    let shade = 1;
    if (style < 2 && (x % 32 === 0 || y % 16 === 0)) shade = .52;
    if (style === 2 && (x % 32 < 2 || y % 64 < 2)) shade = .48;
    if (y >= 60 && y <= 64) col = [163, 144, 93];
    if (y > 116) col = [37, 43, 39];
    if(style===4){col=[43,49,43];shade=(y%32<2||x%64<2)?.55:1;}
    const damp = Math.max(0, Math.sin(x * .07 + 1.4) * Math.sin(y * .04) - .28) * 55;
    for (let j = 0; j < 3; j++) pixels.data[i + j] = clamp(col[j] * shade + grit - damp, 0, 255);
    pixels.data[i + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  ctx.strokeStyle = '#343b34'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(87, 0); ctx.lineTo(81, 23); ctx.lineTo(90, 33); ctx.lineTo(85, 49); ctx.stroke();
  if (style === 1 || style === 2) {
    ctx.strokeStyle='#323d32';ctx.beginPath();ctx.moveTo(22,64);ctx.lineTo(38,81);ctx.lineTo(31,106);ctx.lineTo(49,123);ctx.stroke();
    ctx.fillStyle='#383d2c';ctx.fillRect(96,74,2,43);
  }
  if (style === 3) {
    ctx.save(); ctx.translate(64, 40); ctx.rotate(-.1); ctx.fillStyle = '#37382c';
    ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center'; ctx.fillText('IT CAN HEAR YOU', 0, 0); ctx.restore();
  }
  return ctx.getImageData(0, 0, 128, 128).data;
}

function sprite(type, phase=0) {
  if(type==='enemy') return monsterSprite(phase);
  const c = makeCanvas(type === 'train' ? 384 : 128, 192), ctx = c.getContext('2d');
  const w = c.width;
  if (type === 'fuse') {
    const glow = ctx.createRadialGradient(64, 98, 8, 64, 98, 61);
    glow.addColorStop(0, '#dcbc5e66'); glow.addColorStop(1, '#dcbc5e00'); ctx.fillStyle = glow; ctx.fillRect(0, 0, w, 192);
    ctx.fillStyle = '#776e4e'; ctx.fillRect(46, 35, 36, 123); ctx.fillStyle = '#5a5340'; ctx.fillRect(48, 158, 32, 6); // 3D cylinder base on floor
    ctx.fillStyle = '#9e9464'; ctx.beginPath(); ctx.ellipse(64, 158, 16, 8, 0, 0, Math.PI*2); ctx.fill(); // round bottom
    ctx.fillStyle = '#e4d498'; ctx.fillRect(52, 42, 24, 110); ctx.fillStyle = '#e9bd57'; ctx.fillRect(56, 44, 16, 100);
    ctx.fillStyle = '#f0c760'; ctx.beginPath(); ctx.arc(64, 42, 10, 0, Math.PI*2); ctx.fill();
  } else if (type === 'note') {
    ctx.save(); ctx.translate(64, 95); ctx.rotate(-.06); ctx.fillStyle = '#bdb697'; ctx.fillRect(-40, -74, 80, 140);
    ctx.fillStyle = '#695e43'; ctx.fillRect(-31, -55, 56, 7); ctx.fillStyle = '#867c61';
    for (let y = -37; y < 42; y += 12) ctx.fillRect(-31, y, y === 11 ? 28 : 57, 2);
    ctx.fillStyle = '#655d45'; ctx.font = '9px monospace'; ctx.fillText('LRT / 02:17', -31, 55); ctx.restore();
  }
  return c;
}

export class StationRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.width = 640; this.height = 400;
    this.renderScale=1;
    this.frameCost=0;this.costSamples=0;this.qualityChangedAt=0;
    this.setFov(85);
    this.textures = [0, 1, 2, 3, 4].map(wallTexture);
    this.grit = Float32Array.from({length:4096},(_,i)=>hash(i%64,Math.floor(i/64))*8);
    this.sprites = new Map(['enemy','fuse','note'].map(t => [t, sprite(t)]));
    this.enemyViews = Array.from({length:8},(_,view)=>Array.from({length:16},(_,i)=>monsterSprite(i/16*TAU,view)));
    // Decode sprite pixels once. Applying a canvas filter to hundreds of tiny
    // column draw calls was especially expensive when the creature was close.
    this.spritePixels=new WeakMap();
    for(const texture of [...this.sprites.values(),...this.enemyViews.flat()]){
      this.spritePixels.set(texture,texture.getContext('2d').getImageData(0,0,texture.width,texture.height).data);
    }
    this.surfaces = new Map([...new Set(WORLD.geometry.map(box=>box.type))].flatMap(type=>['side','front','top','bottom'].map(face=>[`${type}-${face}`,surfaceTexture(type,face)])));
    for(const box of WORLD.geometry.filter(box=>box.label))for(const face of ['front','side']){
      this.surfaces.set(`${box.id}-${face}`,surfaceTexture(box.type,face,box.label));
    }
    for(const type of ['fuse-slot','power-status','lever'])for(const state of ['on','off'])for(const face of ['front','side','top','bottom']){
      this.surfaces.set(`${type}-${state}-${face}`,surfaceTexture(`${type}-${state}`,face));
    }
    for(const sign of WORLD.geometry.filter(box=>box.type==='sign')){
      const texture=signSprite(sign.name,sign.detail);
      this.surfaces.set(sign.id,{data:texture.getContext('2d').getImageData(0,0,texture.width,texture.height).data,width:texture.width,height:texture.height});
    }
    this.lightmap = WORLD.map.map((row, y) => [...row].map((_, x) => {
      let value = .16;
      for (const l of WORLD.lights || []) value += (l.strength || .35) / (1 + ((x + .5 - l.x) ** 2 + (y + .5 - l.y) ** 2) * .38);
      return y>=32 ? .045 : Math.min(.72, value);
    }));
    this.resize();
  }
  setFov(value) {
    this.fov=Number.isFinite(value)?clamp(value,60,110):85;
    this.planeScale=Math.tan(this.fov*Math.PI/360);
  }
  resize() {
    const ratio = Math.max(.5, this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight));
    const fullWidth=Math.min(800,Math.max(320,Math.round(400*ratio)));
    this.width=Math.round(fullWidth*this.renderScale);
    this.height = Math.round(this.width / ratio);
    this.canvas.width = this.width; this.canvas.height = this.height;
    this.frame = this.ctx.createImageData(this.width, this.height);
    this.z = new Float32Array(this.width);
    this.depth = new Float32Array(this.width*this.height);
    this.rayColumns=Array.from({length:this.width},()=>({}));
    this.geometryColumns=Array.from({length:this.width},()=>[]);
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
  trackFrameTime(milliseconds,now) {
    if(!Number.isFinite(milliseconds)||milliseconds<0)return;
    this.frameCost=this.costSamples?this.frameCost*.92+milliseconds*.08:milliseconds;
    this.costSamples++;
    if(this.costSamples<24)return;
    const elapsed=now-this.qualityChangedAt;
    let scale=this.renderScale;
    if(this.frameCost>14&&elapsed>1000)scale=Math.max(.55,scale*Math.max(.7,Math.sqrt(11/this.frameCost)));
    else if(this.frameCost<6&&elapsed>6000)scale=Math.min(1,scale*1.1);
    if(Math.abs(scale-this.renderScale)<.025)return;
    this.renderScale=scale;this.qualityChangedAt=now;this.costSamples=0;this.frameCost=0;
    this.needsResize=true;
  }
  brightness(x, y, distance, sx, sy, flashlight, time, power) {
    const light = this.lightmap[Math.floor(y)]?.[Math.floor(x)] || .16;
    const cone = flashlight ? Math.max(0,1-Math.sqrt(sx*sx*1.4+sy*sy*.65)) : 0;
    const beam = cone*cone*1.18/(1+distance*distance*.043);
    const ambient = (power ? light*1.5+.1 : light)*this.flicker;
    return clamp((ambient+beam)/(1+distance*.082+distance*distance*.004),.025,1.22);
  }
  render(game, time, {menu = false} = {}) {
    if(this.needsResize){this.resize();this.needsResize=false;}
    const ctx = this.ctx, W = this.width, H = this.height, data = this.frame.data;
    this.flicker=.985+.015*Math.sin(time*1.7);
    const p = game.player;
    const yaw = p.yaw + (menu ? Math.sin(time * .11) * .12 : 0);
    const forwardX = Math.cos(yaw), forwardY = Math.sin(yaw);
    const planeX = -forwardY * this.planeScale, planeY = forwardX * this.planeScale;
    const moving = game.moving && !menu;
    const bob = moving ? Math.sin(time * (game.sprinting ? 13 : 9)) * H * .004 : Math.sin(time * 1.3) * H * .0012;
    const projection = W / (2*this.planeScale);
    const horizon=H*.5+p.pitch*H*.35+bob;
    const eye = game.crouching && !menu ? WORLD.crouchEyeHeight : WORLD.eyeHeight;
    const flashlight = menu || (game.flashlight && game.battery > 0);
    const pixelColor = (i, r, g, b, shade) => {
      data[i] = r * shade + 3;
      data[i + 1] = g * shade + 5;
      data[i + 2] = b * shade + 4;
      data[i + 3] = 255;
    };
    const surfacePixel = (i,r,g,b,shade,opacity=1) => {
      if(opacity>=1){pixelColor(i,r,g,b,shade);return;}
      data[i]=data[i]*(1-opacity)+(r*shade+3)*opacity;
      data[i+1]=data[i+1]*(1-opacity)+(g*shade+5)*opacity;
      data[i+2]=data[i+2]*(1-opacity)+(b*shade+4)*opacity;
      data[i+3]=255;
    };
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
    const visibleGeometry=WORLD.geometry.filter(box=>{
      const dx=(box.x1+box.x2)/2-p.x,dy=(box.y1+box.y2)/2-p.y;
      const radius=Math.hypot(box.x2-box.x1,box.y2-box.y1)/2;
      const depth=dx*forwardX+dy*forwardY,lateral=-dx*forwardY+dy*forwardX;
      return depth+radius>0&&depth-radius<35&&Math.abs(lateral)<=Math.max(0,depth+radius)*this.planeScale+radius;
    });
    const materials=new Map();
    for(const column of this.geometryColumns)column.length=0;
    for(const box of visibleGeometry){
      const stateful=['fuse-slot','power-status','lever'].includes(box.type),faces={};
      for(const face of ['front','side']){
        const key=box.type==='sign'&&face==='front'?box.id:stateful?`${box.type}-${game.power?'on':'off'}-${face}`:box.label?`${box.id}-${face}`:`${box.type}-${face}`;
        faces[face]=this.surfaces.get(key);
      }
      faces.top=this.surfaces.get(`${box.type}-top`);faces.bottom=this.surfaces.get(`${box.type}-bottom`);
      materials.set(box,faces);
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
        const surface=materials.get(box)[materialFace],opacity=box.opacity??1;
        const u=orientTextureU(hit.side,rayX,rayY,hit.u);
        const sx=clamp(Math.floor(u*surface.width),0,surface.width-1);
        const light=this.lightmap[Math.floor(hit.hitY-rayY*.01)]?.[Math.floor(hit.hitX-rayX*.01)]||.16;
        const ambient=(game.power?light*1.5+.1:light)*this.flicker;
        const beamFalloff=flashlight?1/(1+hit.distance*hit.distance*.043):0;
        const fog=1/(1+hit.distance*.082+hit.distance*hit.distance*.004),sideShade=hit.side?.8:1;
        for(let y=span.start;y<span.end;y++){
          if(hit.distance>this.depth[y*W+x]+.001)continue;
          const sy=clamp(Math.floor((y+.5-span.top)/(span.bottom-span.top)*surface.height),0,surface.height-1),ti=(sy*surface.width+sx)*4;
          const shade=clamp((ambient+this.wallBeam[y*W+x]*beamFalloff)*fog,.025,1.22)*sideShade;
          surfacePixel((y*W+x)*4,surface.data[ti],surface.data[ti+1],surface.data[ti+2],shade,opacity);
          if(opacity>=1)this.depth[y*W+x]=hit.distance;
        }
        const base=box.base||0,topHeight=base+box.height;
        const capFace=eye>topHeight?'top':eye<base?'bottom':null;
        if(capFace){
          const capHeight=capFace==='top'?topHeight:base;
          const nearD=Math.max(.01,hit.entryDistance),nearY=horizon+(eye-capHeight)*projection/nearD;
          const farY=horizon+(eye-capHeight)*projection/hit.exitDistance;
          const topSurface=materials.get(box)[capFace];
          for(let y=Math.max(0,Math.ceil(Math.min(nearY,farY)-.5));y<Math.min(H,Math.ceil(Math.max(nearY,farY)-.5));y++){
            const d=(eye-capHeight)*projection/(y+.5-horizon);
            if(d<nearD-.001||d>hit.exitDistance+.001||d>this.depth[y*W+x])continue;
            const wx=p.x+rayX*d,wy=p.y+rayY*d;
            const sx=clamp(Math.floor((wx-box.x1)/(box.x2-box.x1)*topSurface.width),0,topSurface.width-1);
            const sy=clamp(Math.floor((wy-box.y1)/(box.y2-box.y1)*topSurface.height),0,topSurface.height-1),ti=(sy*topSurface.width+sx)*4;
            const light=this.lightmap[Math.floor(wy)]?.[Math.floor(wx)]||.16;
            const ambient=(game.power?light*1.5+.1:light)*this.flicker;
            const shade=clamp((ambient+(flashlight?this.wallBeam[y*W+x]/(1+d*d*.043):0))/(1+d*.082+d*d*.004),.025,1.22);
            surfacePixel((y*W+x)*4,topSurface.data[ti],topSurface.data[ti+1],topSurface.data[ti+2],shade*(capFace==='bottom'?.65:1),opacity);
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
      let wx = p.x + distance * (forwardX - planeX + planeX/W), wy = p.y + distance * (forwardY - planeY + planeY/W);
      const beamFalloff=flashlight?1/(1+distance*distance*.043):0;
      const fog=1/(1+distance*.082+distance*distance*.004);
      for (let x = 0; x < W; x++, wx += stepX, wy += stepY) {
        if(rowY>=rayColumns[x].top&&rowY<rayColumns[x].bottom)continue;
        const depthIndex=y*W+x;
        if(distance>=this.depth[depthIndex])continue;
        this.depth[depthIndex]=distance;
        const u = fract(wx), v = fract(wy), grit = this.grit[((Math.floor(wy*32)&63)<<6)+(Math.floor(wx*32)&63)];
        let r, g, b;
        if (floor) {
          const grout = u < .018 || v < .018 || Math.abs(u - .5) < .008 || Math.abs(v - .5) < .008;
          const checker = (Math.floor(wx * 2) + Math.floor(wy * 2)) % 2;
          r = grout ? 48 : 103 + checker * 11; g = grout ? 56 : 109 + checker * 10; b = grout ? 47 : 94 + checker * 8;
          // The track bed, sleepers, rails and tactile edge anchor the actual
          // volumetric train in the south platform rather than a floating card.
          if(wy>17&&wy<47&&wx>1&&wx<6){
            r=29+grit*2;g=36+grit*2;b=30+grit;
            if(fract(wy*3)<.19){r=60;g=53;b=40;}
            if(Math.abs(wx-2.45)<.065||Math.abs(wx-4.45)<.065){r=143;g=154;b=139;}
          }
          if(wx>5.45&&wx<5.8&&wy>17&&wy<31.8){r=177;g=149;b=73;if(Math.floor(wy*12)%2===0)r-=22;}
        } else {
          const seam = u < .027 || v < .027;
          r = seam ? 34 : 65; g = seam ? 43 : 74; b = seam ? 37 : 62;
          if(wy>=32){r=24;g=30;b=25;}
          if (wy<32 && u > .43 && u < .55 && v > .12 && v < .88 && (Math.floor(wx) + Math.floor(wy)) % 5 === 0 && distance < 17) {
            const shine = game.power ? .72 : .27 + Math.sin(time * 1.1 + Math.floor(wy)) * .012;
            pixelColor((y * W + x) * 4, 178, 192, 149, shine); continue;
          }
        }
        const light=this.lightmap[Math.floor(wy)]?.[Math.floor(wx)]||.16;
        const ambient=(game.power?light*1.5+.1:light)*this.flicker;
        const shade=distance>25?.025:clamp((ambient+this.floorBeam[y*W+x]*beamFalloff)*fog,.025,1.22);
        pixelColor((y * W + x) * 4, r + grit, g + grit, b + grit, shade);
      }
    }
    for (let x = 0; x < W; x++) {
      const {nx,rayX,rayY,cellX,cellY,side,distance,wallH,top,bottom}=rayColumns[x];
      const hitX = p.x + rayX * distance, hitY = p.y + rayY * distance;
      let u = fract(side ? hitX : hitY);
      u=orientTextureU(side,rayX,rayY,u);
      const h = Math.abs(cellX * 7 + cellY * 13);
      const style = cellY>=32 ? 4 : h % 17 === 0 ? 3 : h % 7 === 0 ? 1 : h % 11 === 0 ? 2 : 0;
      const texture = this.textures[style];
      const tx = clamp(Math.floor(u * 128),0,127);
      const light=this.lightmap[Math.floor(hitY-rayY*.01)]?.[Math.floor(hitX-rayX*.01)]||.16;
      const ambient=(game.power?light*1.5+.1:light)*this.flicker;
      const beamFalloff=flashlight?1/(1+distance*distance*.043):0;
      const fog=1/(1+distance*.082+distance*distance*.004),sideShade=side?.8:1;
      for (let y = Math.max(0, Math.ceil(top-.5)); y < Math.min(H, Math.ceil(bottom-.5)); y++) {
        if(distance>=this.depth[y*W+x])continue;
        const ty = clamp(Math.floor((y+.5 - top) / wallH * 128), 0, 127), ti = (ty * 128 + tx) * 4;
        const shade=clamp((ambient+this.wallBeam[y*W+x]*beamFalloff)*fog,.025,1.22)*sideShade;
        pixelColor((y * W + x) * 4, texture[ti], texture[ti + 1], texture[ti + 2], shade);
        this.depth[y*W+x]=distance;
      }
      // Low furniture covers only its projected body. The far wall remains
      // visible above it, and depth is retained separately for every pixel.
    }
    for(let x=0;x<W;x++)drawGeometry(x,1);
    const objects = WORLD.objects.filter(o => (o.type === 'fuse' && !game.collected?.has(o.id)) || (o.type === 'note' && !game.readNotes?.has(o.id)));
    if (game.enemy && !menu && game.elapsed > 15) objects.push({...game.enemy, type: 'enemy'});
    const dims = {fuse: [.2,.12,0], note: [.25,.35,0], enemy:[.64,1.85,0]};
    objects.sort((a,b) => (b.x-p.x)**2 + (b.y-p.y)**2 - ((a.x-p.x)**2 + (a.y-p.y)**2));
    for (const obj of objects) {
      const dx = obj.x - p.x, dy = obj.y - p.y;
      const depth = dx * forwardX + dy * forwardY;
      if (depth < .16 || depth > 23) continue;
      const lateral = dx * -forwardY + dy * forwardX;
      const [sw, sh, base] = dims[obj.type];
      const width = sw * projection / depth, height = sh * projection / depth;
      const center = W / 2 + lateral / depth * projection;
      const top = horizon + (eye - base - sh) * projection / depth;
      const left = center - width / 2;
      const tex = obj.type==='enemy'?this.enemyViews[getEnemyView(obj,p)][getEnemyFrame(obj)]:this.sprites.get(obj.type);
      if (left > W || left + width < 0) continue;
      const illumination = this.brightness(obj.x,obj.y,depth,(center-W/2)/(W*.48),0,flashlight,time,game.power);
      const distanceToObj = Math.hypot(dx, dy);
      const nearGlow = obj.type === 'note' && distanceToObj < 3 ? 1.4 : 1;
      const shade=obj.type==='fuse'?clamp(illumination+.25,.3,1)*nearGlow:obj.type==='note'?clamp(illumination*2.2,.3,1.1)*nearGlow:clamp(illumination*1.65,.16,1);
      const pixels=this.spritePixels.get(tex);
      const xStart=Math.max(0,Math.ceil(left-.5)),xEnd=Math.min(W,Math.ceil(left+width-.5));
      const yStart=Math.max(0,Math.ceil(top-.5)),yEnd=Math.min(H,Math.ceil(top+height-.5));
      const uStep=tex.width/width,vStep=tex.height/height;
      for(let y=yStart;y<yEnd;y++){
        const sourceRow=clamp(Math.floor((y+.5-top)*vStep),0,tex.height-1)*tex.width;
        for(let x=xStart;x<xEnd;x++){
          const index=y*W+x;
          if(depth>this.depth[index]+.001)continue;
          const source=(sourceRow+clamp(Math.floor((x+.5-left)*uStep),0,tex.width-1))*4;
          const alpha=pixels[source+3];if(!alpha)continue;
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
      if (obj.type === 'note' && distanceToObj < 3) {
        ctx.save(); ctx.strokeStyle = 'rgba(180,210,140,0.85)'; ctx.lineWidth = 4; ctx.shadowColor = '#b4d28c'; ctx.shadowBlur = 14;
        ctx.strokeRect(left - 4, top - 4, width + 8, height + 8); ctx.restore();
      }
    }
    ctx.putImageData(this.frame, 0, 0);
    if (!menu && game.phase === 'playing' && game.flashlight) this.drawTorch(time,moving,game.sprinting,flashlight);
    if (game.threat > .3 && !menu) {
      const gradient = ctx.createRadialGradient(W/2,H/2,H*.2,W/2,H/2,W*.65);
      gradient.addColorStop(0,'#402a2200'); gradient.addColorStop(1,`rgba(83,20,14,${game.threat*.37})`);
      ctx.fillStyle = gradient; ctx.fillRect(0,0,W,H);
    }
    if (game.phase === 'dead') {
      ctx.fillStyle = '#140d09ab'; ctx.fillRect(0,0,W,H);
      const face = this.sprites.get('enemy'); ctx.globalAlpha = .8; ctx.drawImage(face,W*.18,-H*.18,W*.66,H*1.85); ctx.globalAlpha = 1;
    }
  }
  drawTorch(time,moving,sprinting,on) {
    const ctx = this.ctx, W = this.width, H = this.height;
    ctx.save(); ctx.translate(W*.83 + (moving ? Math.sin(time*7)*4 : 0),H*.91 + (moving ? Math.abs(Math.sin(time*(sprinting?13:9)))*6 : 0)); ctx.rotate(-.32);
    const body = ctx.createLinearGradient(-30,0,25,0); body.addColorStop(0,'#0b100e'); body.addColorStop(.45,'#334039'); body.addColorStop(.62,'#18231d'); body.addColorStop(1,'#090e0b');
    ctx.fillStyle = '#181e18'; ctx.beginPath(); ctx.ellipse(1,31,31,38,.16,0,TAU); ctx.fill();
    ctx.fillStyle = body; ctx.fillRect(-17,-12,34,86);
    ctx.fillStyle = '#121b16'; ctx.fillRect(-25,-34,50,25); ctx.fillStyle = '#455149'; ctx.fillRect(-26,-35,52,5);
    ctx.fillStyle = on ? '#a7ad85' : '#2b392d'; ctx.fillRect(-22,-39,44,5);
    ctx.strokeStyle = '#354034'; ctx.lineWidth = 2; for(let y=1;y<65;y+=7){ctx.beginPath();ctx.moveTo(-16,y);ctx.lineTo(16,y);ctx.stroke();}
    ctx.restore();
  }
}
