// Static station furnishings in metres. One conservative, visible-footprint
// collider per assembly; separate render parts retain open supports and depth.
export function createInteriors(){
  const geometry=[],meshes=[],groups=[];
  let group=null;
  const part=(id,type,x1,y1,x2,y2,base,height,extra={})=>{
    const box={id:`interior-${id}`,type,name:id.replaceAll('-',' '),x1,y1,x2,y2,base,height,solid:false,metres:true,interior:true,...extra};
    geometry.push(box);return box;
  };
  const begin=(id,room,name,x1,y1,x2,y2,height)=>{
    group={id,room,name,x1,y1,x2,y2,height};groups.push(group);
    part(`${id}-collision`,'metal-frame',x1,y1,x2,y2,0,height,{solid:true,render:false,assembly:id});
    return group;
  };
  const piece=(suffix,type,x1,y1,x2,y2,z,h,extra={})=>part(`${group.id}-${suffix}`,type,x1,y1,x2,y2,z,h,{assembly:group.id,...extra});
  const table=(id,room,name,x1,y1,x2,y2,h=.76)=>{
    begin(id,room,name,x1,y1,x2,y2,h);piece('top','interior-wood',x1,y1,x2,y2,h-.065,.065);
    for(const [i,x]of [x1+.06,x2-.13].entries())for(const [j,y]of [y1+.06,y2-.13].entries())piece(`leg-${i}-${j}`,'metal-frame',x,y,x+.07,y+.07,0,h-.065);
  };
  const chair=(id,room,name,x1,y1,x2,y2,h=.9,fallen=false,front='south')=>{
    begin(id,room,name,x1,y1,x2,y2,h);group.front=fallen?null:front;const seat=.43;
    if(fallen){piece('seat','interior-upholstery',x1,y1,x1+.09,y2,.12,.40);piece('back','interior-wood',x1,y2-.09,x2,y2,.09,.08);piece('frame','metal-frame',x1+.05,y1+.06,x2,y1+.12,.16,.05);return;}
    piece('seat','interior-upholstery',x1,y1,x2,y2,seat,.065);
    piece('back','interior-upholstery',x1,y1,x2,y1+.08,seat+.12,h-seat-.12);
    for(const [i,x]of [x1+.045,x2-.09].entries())for(const [j,y]of [y1+.045,y2-.09].entries())piece(`leg-${i}-${j}`,'metal-frame',x,y,x+.045,y+.045,0,seat);
    for(const [i,x]of [x1+.045,x2-.09].entries())piece(`post-${i}`,'metal-frame',x,y1+.02,x+.045,y1+.07,seat,h-seat);
    if(front==='north')for(const b of geometry.filter(b=>b.assembly===id&&b.render!==false)){const lo=b.y1;b.y1=y1+y2-b.y2;b.y2=y1+y2-lo;}
  };
  const shelf=(id,room,name,x1,y1,x2,y2,h,front=null)=>{
    begin(id,room,name,x1,y1,x2,y2,h);
    // Explicit opening directions prevent aspect-ratio guesses facing a wall.
    front??=(x2-x1)<(y2-y1)?'west':'south';group.front=front;
    if(front==='west')piece('back','interior-painted',x2-.045,y1,x2,y2,0,h);
    if(front==='east')piece('back','interior-painted',x1,y1,x1+.045,y2,0,h);
    if(front==='south')piece('back','interior-painted',x1,y1,x2,y1+.045,0,h);
    if(front==='north')piece('back','interior-painted',x1,y2-.045,x2,y2,0,h);
    for(const [i,x]of [x1,x2-.045].entries())for(const [j,y]of [y1,y2-.045].entries())piece(`post-${i}-${j}`,'metal-frame',x,y,x+.045,y+.045,0,h);
    for(let i=0;i<4;i++){
      const z=.09+i*(h-.15)/3;piece(`shelf-${i}`,'interior-painted',x1,y1,x2,y2,z,.035);
      if(i<3){const x=x1+.12,y=y1+.12,type=['03','10'].includes(room)?'interior-parts':room==='09'?'interior-cleaner':room==='01'?'interior-upholstery':room==='05'?'interior-luggage':'interior-records';piece(`stock-${i}`,type,x,y,Math.min(x+.40,x2-.08),Math.min(y+.30,y2-.08),z+.035,.20);}
    }
  };
  const cabinet=(id,room,name,x1,y1,x2,y2,h,type='interior-drawers',front='east')=>{
    begin(id,room,name,x1,y1,x2,y2,h);group.front=front;piece('body','interior-painted',x1,y1,x2,y2,0,h);
    const axis=['east','west'].includes(front)?'x':'y';
    if(front==='east')piece('front',type,x2-.015,y1+.02,x2+.002,y2-.02,.04,h-.08,{frontAxis:axis,face:front});
    if(front==='south')piece('front',type,x1+.02,y2-.015,x2-.02,y2+.002,.04,h-.08,{frontAxis:axis,face:front});
    if(front==='west')piece('front',type,x1-.002,y1+.02,x1+.015,y2-.02,.04,h-.08,{frontAxis:axis,face:front});
    if(front==='north')piece('front',type,x1+.02,y1-.002,x2-.02,y1+.015,.04,h-.08,{frontAxis:axis,face:front});
  };
  const deskMonitor=(id,x,y,z)=>{
    part(`${id}-stand`,'metal-frame',x+.12,y+.10,x+.31,y+.26,z,.10);
    part(`${id}-case`,'interior-painted',x,y,x+.48,y+.17,z+.10,.34);
    part(`${id}-screen`,'interior-monitor',x+.025,y+.171,x+.455,y+.182,z+.12,.29,{face:'south'});
  };
  const notice=(id,title,detail,x1,y1,x2,y2,z=1.35,h=.48,face='south')=>part(id,z>=2.35?'overhead-sign':'interior-notice',x1,y1,x2,y2,z,h,{name:title,detail,face,frontAxis:['east','west'].includes(face)?'x':'y'});
  const cylinder=(id,type,x,y,z,r,h,axis='z')=>{
    const faces=[],n=10;
    const point=(i,end)=>{const a=i/n*Math.PI*2,c=Math.cos(a)*r,s=Math.sin(a)*r;return axis==='z'?{x:x+c,y:y+s,z:z+end*h,u:i/n,v:1-end}:axis==='x'?{x:x+end*h,y:y+c,z:z+s,u:i/n,v:1-end}:{x:x+c,y:y+end*h,z:z+s,u:i/n,v:1-end};};
    for(let i=0;i<n;i++)faces.push([point(i,0),point(i+1,0),point(i+1,1),point(i,1)]);
    faces.push(Array.from({length:n},(_,i)=>point(n-i-1,0)),Array.from({length:n},(_,i)=>point(i,1)));
    meshes.push({id:`interior-${id}`,type,faces});
  };
  // 01 / staff room: kitchenette, resting area, personal storage.
  cabinet('A1','01','Kitchen counter',1.15,1.30,1.80,3.70,.90);
  geometry.find(b=>b.id==='interior-A1-body').height=.84;
  geometry.find(b=>b.id==='interior-A1-front').render=false;
  for(let i=0;i<3;i++){
    piece(`door-${i}`,'interior-enamel',1.785,1.34+i*.77,1.805,2.07+i*.77,.05,.77);
    piece(`handle-${i}`,'tool-steel',1.806,1.86+i*.77,1.833,1.98+i*.77,.61,.025);
  }
  for(const [n,x1,y1,x2,y2]of [['l',1.15,1.30,1.29,3.70],['r',1.65,1.30,1.80,3.70],['a',1.29,1.30,1.65,2.12],['b',1.29,2.78,1.65,3.70]])piece(`top-${n}`,'worktop',x1,y1,x2,y2,.90,.04);
  // Four raised edges and a recessed bottom make a real shallow sink bowl.
  piece('sink-base','interior-enamel',1.29,2.12,1.65,2.78,.875,.01);
  for(const [n,x1,y1,x2,y2]of [['l',1.25,2.08,1.29,2.82],['r',1.65,2.08,1.69,2.82],['a',1.29,2.08,1.65,2.12],['b',1.29,2.78,1.65,2.82]])piece(`sink-${n}`,'tool-steel',x1,y1,x2,y2,.93,.025);
  piece('tap','tool-steel',1.25,2.41,1.28,2.47,.95,.19);
  cabinet('A2','01','Refrigerator',1.15,6.30,1.85,7.35,1.75,'interior-fridge','north');
  table('A3','01','Break table',2.35,6.30,4.45,7.15);
  part('table-cup','interior-enamel',3.80,6.65,3.91,6.76,.76,.13);
  part('break-folder','interior-records',2.60,6.52,2.99,6.80,.76,.035);
  chair('A4','01','Fallen chair',2.35,5.55,3.00,6.00,.52,true);
  chair('A6','01','Spare break chair',3.45,5.55,4.05,6.00,.83);
  shelf('A5','01','Employee cubbies',4.45,1.15,5.80,1.60,1.65);
  part('staff-roster','interior-roster',1.018,4.0,1.045,5.10,1.22,.48,{face:'east',frontAxis:'x'});
  for(let i=0;i<3;i++)part(`coat-hook-${i}`,'tool-steel',5.88,2.9+i*.32,5.97,2.94+i*.32,1.58,.035);
  part('staff-hanging-coat','interior-upholstery',5.91,3.12,5.96,3.55,1.06,.50);
  part('staff-coat-sleeve','interior-upholstery',5.90,3.04,5.96,3.66,1.43,.11);
  // 02 / security: monitors are physical cases on stands, screens stay dark.
  table('B1','02','Security desk',7.30,1.30,9.75,2.05);
  deskMonitor('cctv-left',7.60,1.51,.76);deskMonitor('cctv-right',8.30,1.51,.76);
  part('desk-radio','interior-controls',9.10,1.55,9.53,1.86,.76,.18);
  chair('B2','02','Security chair',8.20,2.30,8.80,2.90,.95,false,'north');
  part('security-keyboard','interior-controls',7.85,1.84,8.40,2.00,.76,.025);
  part('security-drawer-unit','interior-drawers',9.04,1.36,9.64,1.98,.06,.61,{assembly:'B1',face:'south',frontAxis:'y'});
  cabinet('B3','02','Filing cabinet',7.20,6.00,7.85,7.40,1.25);
  notice('security-board','KEY REGISTER','SECURITY / INCIDENT LOG',7.55,1.018,9.75,1.045,1.42,.44);
  for(let i=0;i<4;i++){part(`security-key-hook-${i}`,'tool-steel',8.01+i*.30,1.04,8.04+i*.30,1.12,1.22,.025);part(`security-key-tag-${i}`,'interior-enamel',7.99+i*.30,1.10,8.07+i*.30,1.12,1.13,.08);}
  part('security-wall-map','interior-diagram',10.0,1.018,10.8,1.045,1.35,.50,{face:'south',frontAxis:'y'});
  Object.assign(geometry.at(-1),{type:'story-map',label:'ARCHIVE MAP|DISTRICTS WITHHELD'});
  // 03 / maintenance: new equipment complements the existing workshop.
  shelf('C1','03','Parts shelf',17.20,3.10,19.50,3.65,1.8);
  begin('C2','03','Cable reel',25.00,4.10,25.65,4.75,.65);
  cylinder('cable-reel','interior-cable',25.325,4.425,.04,.28,.52);
  cylinder('reel-top','interior-wood',25.325,4.425,.56,.32,.07);
  cylinder('reel-bottom','interior-wood',25.325,4.425,.01,.32,.04);
  shelf('C3','03','Workshop shelf',27.05,7.05,27.70,7.80,1.65);
  cabinet('C4','03','Electrical spares',23.10,1.20,24.30,1.80,1.40,'interior-rack','south');
  notice('workshop-board','REPAIR BAY','ISOLATE CIRCUIT BEFORE WORK',23.3,7.96,25.7,7.985,1.42,.40,'north');
  // 04 / ticket office: accounting station, not another public ticket booth.
  table('D1','04','Ticket office desk',1.20,9.25,2.90,10.00);
  part('receipt-printer','interior-printer',1.49,9.40,1.94,9.77,.76,.25);
  part('office-ledger','interior-records',2.15,9.50,2.65,9.84,.76,.05);
  cabinet('D2','04','Ledger cabinet',1.20,12.00,1.80,13.25,1.35);
  shelf('D3','04','Ticket stock shelves',3.20,15.20,4.65,15.75,1.65,'north');
  chair('D4','04','Ticket office chair',2.10,10.40,2.70,11.00,.90,false,'north');
  part('office-cash-tray-base','interior-painted',2.26,9.33,2.70,9.70,.76,.02);
  for(let i=0;i<4;i++)part(`office-cash-divider-${i}`,'metal-frame',2.28+i*.125,9.33,2.30+i*.125,9.70,.78,.035);
  notice('office-records','TICKET ACCOUNTS','SHIFT ENDED / UNCLAIMED STOCK',1.018,10.3,1.045,11.3,1.48,.40,'east');
  // 05 / waiting area: a public room with clear circulation between benches.
  cabinet('E1','05','Vending machine',10.90,9.30,11.60,10.15,1.85,'interior-vending','south');
  cabinet('E2','05','Waiting room bin',10.80,14.90,11.40,15.50,.75,'interior-bin','north');
  shelf('E4','05','Lost property stand',6.30,9.20,6.85,9.70,1.20,'east');
  begin('E3','05','Abandoned luggage',6.30,14.80,6.90,15.45,.50);
  piece('case','interior-luggage',6.34,14.84,6.86,15.40,.03,.43);
  piece('handle','tool-handle',6.52,15.02,6.68,15.07,.46,.035);
  notice('waiting-timetable','DEPARTURES','ALL SERVICES SUSPENDED',8.0,9.018,10.3,9.045,1.40,.56);
  part('waiting-advert','interior-poster',6.02,10.0,6.045,10.7,1.35,.50,{face:'east',frontAxis:'x'});
  Object.assign(geometry.at(-1),{type:'story-curfew',label:'CURFEW|REMAIN INDOORS'});
  Object.assign(geometry.find(b=>b.id==='interior-E3-case'),{type:'story-luggage',label:'ZONE 12|EVACUATION'});
  // 06 / signal control: a sloping operator panel with actual depth.
  begin('F1','06','Control console',23.15,9.25,24.90,9.95,1.1);
  group.front='south';
  piece('base','interior-painted',23.15,9.25,24.90,9.95,0,.72);
  const p=(x,y,z,u,v)=>({x,y,z,u,v});
  meshes.push({id:'interior-console-slope',type:'interior-controls',faces:[
    [p(23.15,9.25,1.1,0,0),p(24.9,9.25,1.1,1,0),p(24.9,9.95,.77,1,1),p(23.15,9.95,.77,0,1)],
    [p(23.15,9.25,.72,0,1),p(23.15,9.95,.72,1,1),p(23.15,9.95,.77,1,0),p(23.15,9.25,1.1,0,0)],
    [p(24.9,9.95,.72,0,1),p(24.9,9.25,.72,1,1),p(24.9,9.25,1.1,1,0),p(24.9,9.95,.77,0,0)],
    [p(24.9,9.25,.72,0,1),p(23.15,9.25,.72,1,1),p(23.15,9.25,1.1,1,0),p(24.9,9.25,1.1,0,0)],
  ]});
  chair('F2','06','Control chair',23.80,10.25,24.35,10.80,.9,false,'north');
  cabinet('F3','06','Equipment rack',27.10,13.40,27.70,14.80,1.9,'interior-rack','west');
  notice('signal-board','CONTROL ROOM','ROUTE INDICATIONS',20.50,9.018,22.30,9.045,1.98,.44);
  part('signal-diagram','interior-diagram',23.15,9.018,24.45,9.045,1.48,.58,{face:'south',frontAxis:'y'});
  part('supervisor-recorder','story-recorder',25.14,10.84,25.56,11.17,.025,.09,{label:'SUPERVISOR|TAPE 017',face:'south'});
  // 07 / booth: one short queue rail, and shallow counter detail clear of body.
  begin('G1','07','Queue rail',8.00,20.50,9.00,20.58,1.0);
  for(const x of [8.04,8.90]){piece(`post-${x}`,'metal-frame',x,20.50,x+.06,20.58,0,1);piece(`foot-${x}`,'metal-frame',x-.04,20.50,x+.10,20.58,0,.035);}
  piece('rail','metal-frame',8.04,20.51,8.96,20.57,.92,.05);
  part('booth-receipt-tray','interior-records',10.38,19.33,10.78,19.47,1.116,.04);
  part('attendant-radio','story-radio',8.37,19.04,8.76,19.28,1.116,.20,{label:'CIVIL TRANSIT|LOCKDOWN',face:'south',frontAxis:'y'});
  notice('concourse-map','STATION INFORMATION','STAFF - SIGNAL CONTROL - EXIT',10.15,17.018,11.75,17.045,1.4,.48);
  Object.assign(geometry.at(-1),{type:'story-map',label:'PUBLIC TRANSIT|DISTRICT REMOVED'});
  part('concourse-clock','story-clock',10.90,17.018,11.50,17.04,1.98,.48,{label:'CURFEW / 02:17',face:'south',frontAxis:'y'});
  // 08 / platform: keep the rail view and narrow side passages clear.
  cabinet('H1','08','Platform bin',7.90,30.20,8.45,30.75,.75,'interior-bin','north');
  notice('platform-case','PLATFORM 01','DO NOT CROSS THE SAFETY LINE',8.97,26.8,8.99,28.3,1.30,.50,'west');
  part('platform-first-aid','interior-firstaid',8.92,29.0,8.99,29.60,1.15,.60,{face:'west',frontAxis:'x'});
  part('platform-speaker','interior-rack',8.80,27.4,8.99,27.65,2.38,.18,{face:'west',frontAxis:'x'});
  for(const y of [24.0,28.0,30.8])part(`platform-line-${y}`,'interior-safety',5.65,y,5.74,y+1.4,.003,.003);
  // 09 / service bay: compact tools and cleaning equipment at the perimeter.
  begin('I1','09','Maintenance cart',26.30,18.50,27.15,19.20,.9);
  piece('tray','interior-painted',26.30,18.50,27.15,19.20,.74,.06);
  for(const [i,x]of [26.34,27.07].entries())for(const [j,y]of [18.54,19.12].entries())piece(`leg-${i}-${j}`,'metal-frame',x,y,x+.045,y+.045,.07,.67);
  piece('lower','interior-painted',26.34,18.54,27.11,19.16,.20,.04);
  piece('bucket','interior-enamel',26.48,18.67,26.78,18.95,.80,.10);
  shelf('I2','09','Utility shelf',27.20,21.70,27.80,23.40,1.75);
  begin('I3','09','Utility sink',23.15,25.15,24.25,25.75,.9);
  group.front='north';
  piece('base','interior-painted',23.15,25.15,24.25,25.75,0,.78);
  piece('bowl','interior-enamel',23.24,25.24,24.16,25.67,.81,.015);
  for(const [n,x1,y1,x2,y2]of [['l',23.15,25.15,23.24,25.75],['r',24.16,25.15,24.25,25.75],['a',23.24,25.15,24.16,25.24],['b',23.24,25.67,24.16,25.75]])piece(`rim-${n}`,'interior-enamel',x1,y1,x2,y2,.825,.09);
  piece('tap','tool-steel',23.65,25.64,23.69,25.69,.915,.18);
  part('utility-soap','interior-cleaner',24.17,25.31,24.24,25.43,.915,.15,{assembly:'I3'});
  // 10 / service aisle: removed the long overhead wall pipes, tray and their
  // obsolete label. Compact storage opens east toward the usable floor.
  shelf('J1','10','Service storage',17.18,23.00,17.72,24.20,1.32,'east');
  // Thin, wall-flush plaque at the east face of the service-aisle partition.
  part('service-shift-board','interior-roster',17.002,20.10,17.009,20.90,1.28,.40,{face:'east',frontAxis:'x'});
  // Local damp patches are thin, depth-tested floor surfaces, never blockers.
  for(const [id,x,y,w,h]of [['kitchen',1.85,3.05,.43,.7],['service',17.13,23.0,.5,1.1],['utility',24.3,25.15,.45,.55]]){
    const n=12,inner=[],outer=[],center={x:x+w/2,y:y+h/2,z:.003,u:.5,v:.5};
    const at=(i,scale)=>{const a=i/n*Math.PI*2,r=scale*(1+.10*Math.sin(i*2.4));return {x:center.x+Math.cos(a)*w*.45*r,y:center.y+Math.sin(a)*h*.45*r,z:.003,u:.5+Math.cos(a)*.5,v:.5+Math.sin(a)*.5};};
    for(let i=0;i<n;i++){inner.push([center,at(i,.68),at(i+1,.68)]);outer.push([at(i,.68),at(i+1,.68),at(i+1,1),at(i,1)]);}
    meshes.push({id:`interior-damp-${id}-core`,type:'interior-damp',opacity:.30,faces:inner},{id:`interior-damp-${id}-edge`,type:'interior-damp',opacity:.14,faces:outer});
  }
  // 11 / concourse: two-sided overhead wayfinding, clear of the 2.3m creature.
  // Entrance plaques sit on the approach side of a real wall, beside (never
  // across) each doorway. Names match the attendant's fuse directions.
  for(const [id,title,detail,x1,y1,x2,y2,face] of [
    ['security','SECURITY','STAFF ROOM THROUGH HERE',13.008,2.22,13.030,3.90,'east'],
    ['staff','STAFF ROOM','NORTHWEST / STAFF FACILITIES',7.008,3.28,7.030,4.93,'east'],
    ['generator','GENERATOR ROOM','NORTH MAINTENANCE',15.970,5.12,15.992,6.90,'west'],
    ['workshop','WORKSHOP','REPAIR BENCH / SPARE PARTS',22.10,4.970,24.10,4.992,'north'],
    ['waiting','WAITING AREA','TICKET OFFICE THROUGH HERE',13.008,10.22,13.030,11.90,'east'],
    ['office','TICKET OFFICE','STATION ACCOUNTS',6.008,14.05,6.030,15.72,'east'],
    ['signal','SIGNAL CONTROL','EAST WING',15.970,10.12,15.992,11.90,'west'],
    ['service','SERVICE CORRIDOR','PLATFORM SERVICE BAY AHEAD',15.970,19.10,15.992,20.90,'west'],
    ['service-bay','PLATFORM SERVICE BAY','SOUTHEAST / UTILITY ROOM',21.970,20.08,21.992,21.90,'west'],
  ]){
    const span=title.length>15?1.12:.92,cx=(x1+x2)/2,cy=(y1+y2)/2;
    const axisX=['east','west'].includes(face);
    const guidance=['security','waiting','generator','service'].includes(id)?detail:'';
    const sign=notice(`entrance-${id}`,title,guidance,
      axisX?x1:cx-span/2,axisX?cy-span/2:y1,
      axisX?x2:cx+span/2,axisX?cy+span/2:y2,
      1.62,guidance?.24:.20,face);
    sign.entranceSign=true;
  }
  for(const [y,title,detail]of [[8.5,'NORTH EXIT ↑','STAFF / MAINTENANCE'],[16.5,'NORTH EXIT ↑','SIGNAL CONTROL / WAITING'],[20,'PLATFORM 01','TICKETS / SERVICE BAY']]){
    notice(`wayfinding-${y}`,title,detail,13.20,y,15.80,y+.045,2.38,.20,'south');
    notice(`wayfinding-back-${y}`,y===20?'NORTH EXIT ↑':'PLATFORM 01','CIVIL TRANSIT / ZONE 01',13.20,y-.018,15.80,y-.003,2.38,.20,'north');
    for(const x of [13.35,15.60])part(`sign-hanger-${y}-${x}`,'metal-frame',x,y,x+.025,y+.025,2.58,.06);
  }
  // 12 / exit: shallow conduit and floor evacuation bars around existing gate.
  part('exit-conduit','interior-cable',15.91,1.35,15.96,3.20,.12,2.30);
  part('exit-emergency-fixture','interior-enamel',13.035,1.7,13.10,2.10,1.85,.20);
  part('exit-floor-mark','interior-safety',13.45,3.3,15.55,3.45,.003,.003);
  // 13 / tunnel: structural bands sit flush against existing walls. No new
  // uprights encroach on the tight body clearances beside the second carriage.
  for(const y of [33.5,37.5,41.5,45.5]){
    part(`tunnel-west-${y}`,'interior-tunnel',1.005,y,1.03,y+.13,0,2.65);
    part(`tunnel-east-${y}`,'interior-tunnel',5.97,y,5.995,y+.13,0,2.65);
    part(`tunnel-crown-${y}`,'interior-tunnel',1.02,y,5.98,y+.13,2.60,.045);
  }
  part('tunnel-cable','interior-cable',1.035,32.0,1.07,46.7,1.84,.07);
  return {geometry,meshes,groups};
}
