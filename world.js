import { createInteriors } from './interiors.js';
// Platform 01, a sealed European underground station. One-metre grid cells.
const width = 29;
const height = 48;
const floor = Array.from({ length: height }, () => Array(width).fill('#'));
const carve = (x1, y1, x2, y2) => {
  for (let y = y1; y <= y2; y++) {
    for (let x = x1; x <= x2; x++) floor[y][x] = '.';
  }
};

// A broad spine joins six wings through narrow fire doors.
carve(13, 1, 15, 25);
for (const [top, bottom] of [[1, 7], [9, 15], [17, 25]]) {
  carve(1, top, 11, bottom);
  carve(17, top, 27, bottom);
}
for (const y of [4, 12, 21]) {
  carve(12, y, 16, y);
}

// Partitions create hiding places, short corridors, and recognisable rooms.
for (let y = 1; y <= 7; y++) if (y !== 5) floor[y][6] = '#';
for (let x = 17; x <= 27; x++) if (x !== 21) floor[5][x] = '#';
for (let y = 9; y <= 15; y++) if (y !== 13) floor[y][5] = '#';
for (let x = 17; x <= 27; x++) if (x > 19 && x !== 25) floor[12][x] = '#';
// The south concourse opens directly onto Platform 01. The train can be seen
// from the arrival point, with a wide aisle around its track bed.
carve(1, 17, 15, 25);
// A longer platform reveals the carriage joint before the line enters a deep,
// narrow tunnel. The rest of the station keeps its original connections.
carve(1, 26, 8, 31);
carve(1, 32, 5, 46);
for (let y = 17; y <= 25; y++) if (y !== 22) floor[y][22] = '#';

// The rail seating has an open underside. Separate slats, seat and supports
// give the raycaster real gaps instead of painting a bench on one solid box.
const benchParts = (id, name, x1, y1, x2, y2, facing='south') => {
  const part = (suffix, type, bx1, by1, bx2, by2, base, height) => ({
    id: `${id}-${suffix}`, type, name, x1: bx1, y1: by1, x2: bx2, y2: by2,
    base, height, solid: true, frontAxis: 'y',
  });
  const parts = [
    part('seat', 'bench-seat', x1, y1, x2, y2, .40, .085),
    part('lower-slat', 'bench-slat', x1 + .08, y1, x2 - .08, y1 + .075, .56, .075),
    part('upper-slat', 'bench-slat', x1 + .08, y1, x2 - .08, y1 + .075, .72, .085),
    part('left-leg', 'bench-frame', x1 + .10, y2 - .20, x1 + .20, y2 - .07, 0, .40),
    part('right-leg', 'bench-frame', x2 - .20, y2 - .20, x2 - .10, y2 - .07, 0, .40),
    part('left-backpost', 'bench-frame', x1 + .10, y1, x1 + .20, y1 + .075, .40, .42),
    part('right-backpost', 'bench-frame', x2 - .20, y1, x2 - .10, y1 + .075, .40, .42),
    part('footrail', 'bench-frame', x1 + .16, y2 - .13, x2 - .16, y2 - .09, .09, .045),
  ];
  if(facing==='north')for(const box of parts){const low=box.y1;box.y1=y1+y2-box.y2;box.y2=y1+y2-low;}
  return parts;
};

const loosePlanks = [
  [17.10, 25.76, 19.30, 25.89, 0],
  [17.27, 25.65, 19.18, 25.78, .058],
  [17.16, 25.77, 19.08, 25.90, .116],
  [17.40, 25.67, 19.03, 25.80, .174],
].map(([x1, y1, x2, y2, base], index) => ({
  id: `loose-plank-${index + 1}`, type: 'plank', name: 'Loose platform plank',
  x1, y1, x2, y2, base, height: .045, solid: true, frontAxis: 'y',
}));

const propPart = (id,type,x1,y1,x2,y2,base,height,extra={}) => ({
  id,type,name:type.replaceAll('-',' '),x1,y1,x2,y2,base,height,solid:true,...extra,
});
const boothParts = [
  propPart('ticket-booth','booth',8.1,19.28,11.1,19.45,0,.43),
  propPart('booth-counter','countertop',8.08,19.28,11.12,19.65,.43,.055),
  propPart('booth-left','booth-wall',8.1,17.8,8.20,19.45,0,.94),
  propPart('booth-right-front','booth-wall',11.0,18.95,11.1,19.45,0,.94),
  propPart('booth-right-back','booth-wall',11.0,17.8,11.1,18.12,0,.94),
  propPart('booth-entry-header','metal-frame',11.0,18.12,11.1,18.95,.89,.05,{solid:false}),
  propPart('booth-service-door','door-metal',11.0,18.12,11.1,18.95,0,.94),
  propPart('booth-back','booth-interior',8.2,17.8,11.0,17.9,0,.94),
  propPart('booth-glass','glass',8.20,19.36,9.68,19.41,.52,.34,{opacity:.25,solid:false}),
  propPart('booth-glass-right','glass',10.38,19.36,11.0,19.41,.52,.34,{opacity:.25,solid:false}),
  propPart('booth-mullion','metal-frame',9.57,19.34,9.63,19.43,.485,.455),
  propPart('booth-roof','booth-wall',8.08,17.78,11.12,19.47,.94,.035,{solid:false}),
  propPart('booth-title','booth-title',8.95,19.42,10.25,19.44,.82,.115,{face:'south',label:'TICKETS',solid:false}),
];
const lockerParts = Array.from({length:3},(_,index)=>{
  const y1=1.2+index*.635,y2=y1+.615;
  return [
    propPart(index?'staff-lockers-body-'+index:'staff-lockers','cabinet',11.1,y1,11.75,y2,.035,.90,{frontAxis:'x'}),
    propPart('locker-door-'+index,'locker-door',11.075,y1+.014,11.105,y2-.014,.05,.875,{frontAxis:'x',face:'west',label:String(index+1).padStart(2,'0')}),
    propPart('locker-foot-'+index,'metal-frame',11.22,y1+.07,11.65,y2-.07,0,.035),
  ];
}).flat();
const workbenchParts = [
  propPart('workbench-top','worktop',23.25,6.55,25.70,7.28,.45,.07),
  ...[23.34,25.48].flatMap((x,index)=>[6.65,7.10].map((y,j)=>propPart(`workbench-leg-${index}-${j}`,'metal-frame',x,y,x+.115,y+.105,0,.45))),
  propPart('workbench-rail','metal-frame',23.4,7.13,25.55,7.19,.15,.045),
  propPart('workbench-vice-base','metal-frame',24.97,6.64,25.27,6.9,.52,.045),
  propPart('workbench-vice-fixed','vice',25.06,6.70,25.26,6.82,.565,.12),
  propPart('workbench-vice-jaw','vice',24.94,6.70,25.02,6.82,.565,.12),
  propPart('workbench-vice-screw','metal-frame',24.77,6.735,25.09,6.765,.59,.028),
  propPart('workbench-wrench','tool-steel',24.08,6.84,24.55,6.90,.521,.018,{solid:false}),
  propPart('workbench-wrench-jaw-left','tool-steel',24.48,6.81,24.60,6.84,.521,.021,{solid:false}),
  propPart('workbench-wrench-jaw-right','tool-steel',24.48,6.90,24.60,6.93,.521,.021,{solid:false}),
  propPart('workbench-driver-shaft','tool-steel',24.12,7.08,24.46,7.105,.521,.014,{solid:false}),
  propPart('workbench-driver-grip','tool-handle',23.94,7.055,24.15,7.13,.521,.038,{solid:false}),
  propPart('workbench-rag','rag',24.56,6.96,24.86,7.15,.521,.009,{solid:false}),
];
const openBoxParts=(id,x,y,w,d,z,h)=>[
  propPart(`${id}-bottom`,'cardboard',x,y,x+w,y+d,z,.025,{metres:true}),
  propPart(`${id}-left`,'cardboard',x,y,x+.025,y+d,z+.025,h,{metres:true,frontAxis:'x',face:'west'}),
  propPart(`${id}-right`,'cardboard',x+w-.025,y,x+w,y+d,z+.025,h,{metres:true,frontAxis:'x',face:'east'}),
  propPart(`${id}-back`,'cardboard',x+.025,y,x+w-.025,y+.025,z+.025,h,{metres:true,face:'north'}),
  propPart(`${id}-front`,'cardboard',x+.025,y+d-.025,x+w-.025,y+d,z+.025,h,{metres:true,face:'south'}),
  propPart(`${id}-flap`,'cardboard',x-.10,y,x+.025,y+d,z+h+.025,.012,{metres:true,solid:false}),
];
const workshopStorage=[
  ...openBoxParts('table-empty-box',23.40,6.62,.42,.36,.884,.22),
  ...openBoxParts('maintenance-empty-box-1',19.32,7.25,.55,.55,0,.38),
  ...openBoxParts('maintenance-empty-box-2',20.02,7.37,.46,.48,0,.28),
  ...[17.2,17.86,18.52].flatMap((x,i)=>[
    propPart(`maintenance-locker-${i}`,'cabinet',x,7.38,x+.60,7.93,.055,1.78,{metres:true,frontAxis:'y'}),
    propPart(`maintenance-locker-door-${i}`,'locker-door',x+.014,7.35,x+.586,7.385,.075,1.74,{metres:true,face:'north',frontAxis:'y',label:`M${i+1}`}),
    propPart(`maintenance-locker-foot-${i}`,'metal-frame',x+.06,7.44,x+.54,7.84,0,.055,{metres:true}),
  ]),
];
// Extra lockers reuse the maintenance locker model against a free wall. They
// give each dead-end wing a hiding place without narrowing creature routes.
const wallLocker=(id,x,y,face)=>{
  const north=face==='north',w=north?.60:.55,d=north?.55:.60,frontAxis=north?'y':'x';
  return [
    propPart(`wall-locker-${id}`,'cabinet',x,y,x+w,y+d,.055,1.78,{metres:true,frontAxis}),
    north?propPart(`wall-locker-${id}-door`,'locker-door',x+.014,y-.03,x+w-.014,y+.005,.075,1.74,{metres:true,face,frontAxis})
      :propPart(`wall-locker-${id}-door`,'locker-door',x-.03,y+.014,x+.005,y+d-.014,.075,1.74,{metres:true,face,frontAxis}),
    propPart(`wall-locker-${id}-foot`,'metal-frame',x+.06,y+.06,x+w-.06,y+d-.06,0,.055,{metres:true}),
  ];
};
const wallLockers=[
  ['generator',23.80,4.38,'north'],['waiting',11.38,13.20,'west'],
  ['signal-east',27.38,9.15,'west'],['signal-south',24.20,15.38,'north'],
  ['concourse',10.20,25.38,'north'],['service',26.60,25.38,'north'],
  ['service-aisle',20.60,25.38,'north'],
];
// x/y is the view through the door, just outside the solid leaf. Leaving puts
// the player at stand, a verified free position facing back into the room.
const lockerSpot=(id,doorX,doorY,face)=>{
  const dx=face==='west'?-1:0,dy=face==='north'?-1:0,x=doorX+dx*.03,y=doorY+dy*.03;
  return {id:`locker-${id}`,type:'locker',name:'Locker',x,y,yaw:Math.atan2(dy,dx),height:1.3,mounted:true,stand:{x:x+dx*.37,y:y+dy*.37}};
};
const lockerSpots=[
  ...[0,1,2].map(i=>lockerSpot(`staff-${i+1}`,11.075,1.2+i*.635+.3075,'west')),
  ...[17.2,17.86,18.52].map((x,i)=>lockerSpot(`maintenance-${i+1}`,x+.30,7.35,'north')),
  ...wallLockers.map(([id,x,y,face])=>face==='north'?lockerSpot(id,x+.30,y-.03,face):lockerSpot(id,x-.03,y+.30,face)),
];
const exitParts=[
  propPart('exit','exit-panel',13.25,1.06,14.48,1.14,0,2.15,{metres:true,frontAxis:'y',face:'south'}),
  propPart('exit-right','exit-panel',14.51,1.06,15.75,1.14,0,2.15,{metres:true,frontAxis:'y',face:'south'}),
  ...[13.17,15.75].map((x,i)=>propPart(`exit-jamb-${i}`,'metal-frame',x,1,x+.08,1.22,0,2.32,{metres:true})),
  propPart('exit-frame-head','metal-frame',13.17,1,15.83,1.22,2.24,.08,{metres:true,solid:false}),
  propPart('exit-sign','exit-sign',13.88,1.145,15.12,1.175,1.87,.26,{metres:true,solid:false,face:'south'}),
  ...[13.42,14.70].flatMap((x,i)=>[
    propPart(`exit-panic-bar-${i}`,'tool-steel',x,1.145,x+.85,1.20,.96,.07,{metres:true}),
    ...[.30,1.61].map((z,j)=>propPart(`exit-hinge-${i}-${j}`,'tool-steel',i?15.66:13.28,1.14,i?15.73:13.35,1.185,z,.14,{metres:true})),
  ]),
];
const powerDetails = [
  ...[2.00,2.34,2.68].map((y,index)=>propPart(`power-fuse-slot-${index}`,'fuse-slot',27.525,y,27.55,y+.22,.40,.22,{face:'west',frontAxis:'x',solid:false})),
  propPart('power-status','power-status',27.52,2.03,27.55,2.20,.74,.06,{face:'west',frontAxis:'x',solid:false}),
  propPart('power-lever','lever',27.48,2.97,27.57,3.075,.60,.22,{face:'west',frontAxis:'x'}),
];

const railParts = [
  ...[18.1,29.25].map((y,index)=>({
    id:index?'train-carriage-02':'abandoned-train',type:'train',
    name:`TRANSIT 017 — carriage ${index+1}`,x1:2.15,y1:y,x2:4.75,y2:y+10.8,
    base:.10,height:1.04,solid:true,
  })),
  propPart('train-articulation','train-bellows',2.29,28.9,4.61,29.25,.30,2.02),
  ...[19.4,26.7,30.55,37.85].map((y,index)=>
    propPart(`train-bogie-${index}`,'train-bogie',2.19,y,4.71,y+1.25,0,.42)),
  ...[31.8,35.4,39,42.6,46.2].flatMap((y,index)=>[
    propPart(`tunnel-rib-${index}-left`,'tunnel-rib',1,y,1.19,y+.25,0,2.65),
    propPart(`tunnel-rib-${index}-right`,'tunnel-rib',5.81,y,6,y+.25,0,2.65),
    propPart(`tunnel-rib-${index}-head`,'tunnel-rib',1.19,y,5.81,y+.25,2.56,.09,{solid:false}),
  ]),
  propPart('tunnel-warning','sign',6.05,31.96,7.95,31.98,1.65,.28,
    {solid:false,face:'north',name:'TUNNEL 01',detail:'NO PUBLIC ACCESS / LIVE RAIL'}),
];

// A real opening in the damaged leaf, a frame and separate hardware. The
// lower panel still closes the doorway for bodies while the upper gap is real.
const damagedDoorParts=[
  propPart('damaged-door','door-metal',10.35,15.78,11.75,15.89,0,1.04),
  propPart('damaged-door-left','door-metal',10.35,15.78,10.70,15.89,1.04,.84),
  propPart('damaged-door-right','door-metal',11.42,15.78,11.75,15.89,1.04,.84),
  propPart('damaged-door-head','door-metal',10.70,15.78,11.42,15.89,1.70,.18),
  propPart('damaged-door-frame-left','metal-frame',10.27,15.75,10.35,15.96,0,2.04),
  propPart('damaged-door-frame-right','metal-frame',11.75,15.75,11.83,15.96,0,2.04),
  propPart('damaged-door-frame-top','metal-frame',10.27,15.75,11.83,15.96,1.96,.08,{solid:false}),
  propPart('damaged-door-handle','metal-frame',11.52,15.72,11.67,15.78,.88,.045),
  ...[.28,1.48].map((z,i)=>propPart(`damaged-door-hinge-${i}`,'metal-frame',10.31,15.73,10.42,15.80,z,.14)),
];
const boardedDoorParts=[
  propPart('boarded-store-door','door-metal',27.84,20,27.96,21.4,0,2.05,{frontAxis:'x',face:'west'}),
  ...[20,21.32].map((y,i)=>propPart(`boarded-frame-${i}`,'metal-frame',27.72,y,27.97,y+.08,0,2.17)),
  propPart('boarded-frame-head','metal-frame',27.72,20,27.97,21.4,2.09,.08,{solid:false}),
  ...[.62,1.17,1.71].map((z,i)=>propPart(`boarded-plank-${i}`,'plank',27.65-i*.012,20.04+i*.05,27.84,21.36-i*.035,z,.15,{frontAxis:'x'})),
  propPart('boarded-handle','metal-frame',27.79,21.16,27.84,21.29,.88,.045),
];
const corpseParts=[
  propPart('corpse-chair-seat','bench-seat',8.65,18.10,9.22,18.70,.84,.08),
  propPart('corpse-chair-back','bench-slat',8.65,18.10,9.22,18.18,.92,.73),
  ...[8.72,9.1].map((x,i)=>propPart(`corpse-chair-leg-${i}`,'metal-frame',x,18.17,x+.06,18.64,0,.84)),
  propPart('corpse-torso','corpse-cloth',8.72,18.25,9.17,18.66,.92,.24),
  propPart('corpse-upper-torso','corpse-cloth',8.72,18.42,9.17,18.85,1.16,.23),
  propPart('corpse-shoulders','corpse-cloth',8.67,18.60,9.22,18.97,1.32,.16),
  propPart('corpse-neck','corpse-skin',8.96,18.84,9.09,19.02,1.43,.07),
  propPart('corpse-head','corpse-head',8.96,18.89,9.20,19.18,1.41,.21),
  ...[8.67,9.13].flatMap((x,i)=>[
    propPart(`corpse-arm-${i}`,'corpse-cloth',x,18.45,x+.10,18.84,1.21,.28),
    propPart(`corpse-hand-${i}`,'corpse-skin',x,18.77,x+.11,18.92,1.13,.12),
    propPart(`corpse-thigh-${i}`,'corpse-cloth',x+.02,18.63,x+.16,19.03,.76,.22),
    propPart(`corpse-shin-${i}`,'corpse-cloth',x+.02,18.91,x+.16,19.05,.18,.60),
    propPart(`corpse-shoe-${i}`,'corpse-shoe',x,18.88,x+.18,19.16,.01,.17),
  ]),
];

export const WORLD = {
  ceilingHeight: 2.65,
  eyeHeight: 1.5,
  crouchEyeHeight: .95,
  map: floor.map(row => row.join('')),
  spawn: { x: 10.8, y: 23.4, yaw: -2.55 },
  enemyPhysics: {radius:.40,height:2.30,acceleration:2.8,braking:5.5,turnRate:2.5,gravity:18,strideDistance:.635},
  enemySpawn: { x: 3.5, y: 11.5 },
  geometry: [
    ...railParts,
    ...boothParts,
    ...corpseParts,
    {id:'guard-blood',type:'guard-blood',x1:8.37,y1:18.27,x2:9.72,y2:19.87,base:.012,height:.002,solid:false,render:false},
    ...benchParts('waiting-bench-north', 'Waiting bench', 7.2, 10.1, 9.4, 10.65),
    ...benchParts('waiting-bench-south', 'Waiting bench', 7.2, 13.7, 9.4, 14.25,'north'),
    ...lockerParts,
    ...wallLockers.flatMap(spot=>wallLocker(...spot)),
    { id: 'signal-relays', type: 'cabinet', name: 'Signal relays', x1: 20.4, y1: 9.15, x2: 22.4, y2: 9.75, base: 0, height: .92, solid: true, frontAxis: 'y' },
    { id: 'control-cabinet', type: 'cabinet', name: 'Electrical cabinet', x1: 20.4, y1: 15.15, x2: 22.0, y2: 15.75, base: 0, height: .92, solid: true, frontAxis: 'y' },
    { id: 'platform-crate', type: 'crate', name: 'Maintenance crate', x1: 6.05, y1: 17.2, x2: 6.8, y2: 17.95, base: 0, height: .46, solid: true },
    { id: 'concourse-crate', type: 'crate', name: 'Cable supplies', x1: 11.8, y1: 25.15, x2: 12.6, y2: 25.8, base: 0, height: .46, solid: true },
    ...benchParts('platform-bench', 'Service platform bench', 24.0, 17.2, 26.2, 17.8),
    { id: 'platform-intercom', type: 'kiosk', name: 'Emergency intercom', label: 'INTERCOM', x1: 17.1, y1: 18.1, x2: 17.65, y2: 18.8, base: 0, height: .91, solid: true, frontAxis: 'x' },
    { id: 'ticket-machine', type: 'kiosk', name: 'Ticket machine', x1: 15.15, y1: 23.5, x2: 15.75, y2: 24.3, base: 0, height: .92, solid: true, frontAxis: 'x', face: 'west' },
    { id: 'maintenance-crate', type: 'crate', name: 'Service equipment', x1: 21.10, y1: 7.10, x2: 21.85, y2: 7.85, base: 0, height: .46, solid: true },
    ...workbenchParts,
    ...workshopStorage,
    ...damagedDoorParts,...boardedDoorParts,
    ...loosePlanks,
    { id: 'generator', type: 'generator', name: 'Emergency generator', x1: 27.55, y1: 1.8, x2: 27.93, y2: 3.2, base: 0, height: .95, solid: true, frontAxis: 'x', face: 'west' },
    ...powerDetails,
    ...exitParts,
    {id:'wall-order',type:'wall-message',name:'ORDER IS SAFETY',label:'ORDER|IS SAFETY',x1:6.008,x2:6.027,y1:10.80,y2:12.70,base:1.16,height:.56,solid:false,face:'east',frontAxis:'x'},
    {id:'booth-maintenance-notice',type:'booth-notice',name:'Emergency circuit notice',x1:10.44,x2:10.96,y1:19.415,y2:19.425,base:1.43,height:.43,metres:true,solid:false,face:'south',frontAxis:'y',pickupId:'note-booth',persistAfterRead:true},
    { id: 'sign-platform', type: 'sign', name: 'PLATFORM 01', detail: 'LINE 01 / SERVICE SUSPENDED', x1: 6.0, y1: 17.01, x2: 7.65, y2: 17.035, base: .61, height: .23, solid: false, face: 'south', frontAxis: 'y' },
    { id: 'sign-north', type: 'sign', name: 'NORTH EXIT ↑', detail: 'CIVIL DEFENCE / EMERGENCY EXIT', x1: 13.01, y1: 14.15, x2: 13.035, y2: 15.65, base: .61, height: .23, solid: false, face: 'east', frontAxis: 'x' },
    { id: 'sign-staff', type: 'sign', name: 'STAFF ONLY', detail: 'PLATFORM 01', x1: 7.5, y1: 1.01, x2: 9.15, y2: 1.035, base: .61, height: .23, solid: false, face: 'south', frontAxis: 'y' },
    { id: 'sign-control', type: 'sign', name: 'SIGNAL CONTROL', detail: 'AUTHORISED STAFF', x1: 24.7, y1: 9.01, x2: 26.7, y2: 9.035, base: .61, height: .23, solid: false, face: 'south', frontAxis: 'y' },

    { id: 'sign-maintenance', type: 'sign', name: 'MAINTENANCE', detail: 'EMERGENCY CIRCUIT', x1: 27.965, y1: 2.3, x2: 27.99, y2: 3.85, base: .61, height: .23, solid: false, face: 'west', frontAxis: 'x' },

  ],
  // Usable surfaces on solid props. Unlike objects, x/y is a point on the prop
  // rather than walkable floor; stand is the floor position used to reach it.
  fixtures: [
    ...lockerSpots,
    // near is the creature-width position from which it inspects the noise.
    {id:'lure-radio',type:'lure',x:9.31,y:2.09,height:.85,mounted:true,name:'Security desk radio',action:'Set off alarm',stand:{x:9.31,y:2.45},near:{x:9.5,y:2.5}},
    {id:'lure-intercom',type:'lure',x:17.68,y:18.45,height:1.3,mounted:true,name:'Emergency intercom',action:'Set off alarm',stand:{x:18.05,y:18.45},near:{x:18.5,y:18.5}},
    {id:'lure-ticket-machine',type:'lure',x:15.12,y:23.9,height:1.3,mounted:true,name:'Ticket machine',action:'Set off alarm',stand:{x:14.75,y:23.9},near:{x:14.5,y:23.5}},
  ],
  objects: [
    { id: 'fuse-staff', type: 'fuse', x: 3.5, y: 2.5, name: 'Staff room fuse', color: '#e9bd57', candidates:[{x:3.5,y:2.5,clue:'Spare fuse beside the staff desk.'},{x:4.5,y:3.5,clue:'Spare fuse by the staff storage.'},{x:3.5,y:4.5,clue:'Spare fuse beside the break-room equipment.'}] },
    { id: 'fuse-control', type: 'fuse', x: 26.5, y: 10.5, name: 'Signal control fuse', color: '#e9bd57', candidates:[{x:26.5,y:10.5,clue:'Spare fuse by the signal desk.'},{x:24.5,y:11.5,clue:'Spare fuse below the signal diagram.'},{x:19.5,y:10.5,clue:'Spare fuse beside the relay rack.'}] },
    { id: 'fuse-platform', type: 'fuse', x: 25.5, y: 24.5, name: 'Platform fuse', color: '#e9bd57', candidates:[{x:25.5,y:24.5,clue:'Spare fuse by the service storage.'},{x:24.5,y:19.5,clue:'Spare fuse beside the platform bench.'},{x:26.5,y:22.5,clue:'Spare fuse near the boarded service door.'}] },
    { id: 'generator', type: 'generator', x: 27.25, y: 2.5, name: 'Emergency generator', color: '#578276' },
    { id:'generator-lever',type:'lever',x:27.25,y:3.12,height:1.42,name:'Generator lever' },
    { id:'booth-battery',type:'battery',x:10.78,y:19.96,height:1.20,mounted:true,name:'Flashlight battery pack' },
    { id:'evidence-tape',type:'tape',x:10.01,y:19.96,height:1.24,mounted:true,name:'Red evidence pouch / cassette 017' },
    { id: 'exit', type: 'exit', x: 14.5, y: 1.4, name: 'Civil-defence exit', color: '#58baa2' },
    {
      id:'note-booth',type:'note',x:10.70,y:19.96,height:1.645,mounted:true,name:'Attendant’s maintenance notice',persistAfterRead:true,repeatable:true,
      text:'PLATFORM 01 — EMERGENCY CIRCUIT\n\nTHREE CERAMIC FUSES MISSING\n1. Staff room — northwest.\n2. Signal control — east wing.\n3. Platform service bay — southeast.\n\nGENERATOR ROOM: NORTH MAINTENANCE, NORTHEAST CORNER.\nFollow the main concourse north, then turn east.\n\nInstall all three fuses in the panel, then pull the separate generator lever. Return here for the red evidence pouch in the powered compartment. Take its cassette to the north civil-defence exit.\n\nWARNING: perimeter containment locks share this circuit. Once powered, they release too. Recover the booth cassette, then leave through the north exit.',color:'#ccbfa5',
    },
    {
      id: 'note-reception', type: 'note', x: 11.6, y: 17.28, name: 'Station closure notice',persistAfterRead:true,repeatable:true,
      text: 'PLATFORM 01 — EMERGENCY STATION CLOSURE\n\nThe north civil-defence exit runs on the emergency circuit. Find the three ceramic fuses in the staff room, signal control, and platform service bay. Bring them to the generator in north maintenance, in the northeast corner.\n\nThis circuit also releases the station’s perimeter containment locks. After installing the fuses, pull the separate lever. Recover the cassette from the powered booth compartment before reaching the north exit. Sound carries through the tunnels.',
      color: '#ccbfa5',
    },
    {
      id: 'note-ward', type: 'note', x: 1.28, y: 14.45, name: 'A guard\u2019s warning',
      text: 'It stopped outside the ticket office again.\n\nI switched off the flashlight, crouched behind the partition, and held still. It passed.\n\nIt follows light. It follows footsteps. Break its line of sight before you hide. A corner is worth more than a locked door.\n\nThe lockers still open. It walks straight past, as long as it did not see me climb in. And it goes to noise: the desk radio, the intercom, the ticket machine. Each one worked once.\n\nI can still hear it breathing.',
      color: '#ccbfa5',
    },
    {
      id: 'note-maintenance', type: 'note', x: 18.5, y: 1.28, name: 'Maintenance log',
      text: 'EMERGENCY CIRCUIT — THREE FUSES REQUIRED\n\nInstall the fuses, then pull the separate lever. The generator opens the booth evidence compartment. Recover its cassette before escaping north. Its startup relay is loud. The same circuit opens the perimeter containment locks. Return to the ticket booth for the red evidence pouch once the power is on.\n\nFlashlight batteries recover slowly while switched off. The platform lights will not keep you safe.',
      color: '#ccbfa5',
    },
    {
      id:'note-containment',type:'note',x:24.6,y:6.4,name:'Maintenance report 017',paperType:'story-log',label:'MAINTENANCE|REPORT 017',
      text:'MAINTENANCE REPORT 017 / RESTRICTED APPENDIX\n\nRelay inspection: containment programme suspended after subject deterioration.\nObserved changes: severe swelling, pale diseased skin, loss of speech. Amber eye response persists. Clothing restraints no longer fit.\n\nSubject orientates toward exposed light, moving silhouettes and footfall vibration. Obstruct sightlines. Reduce light and noise.\n\nThe civil-defence exit and perimeter seals share the emergency supply. Restoring power releases both. No remote isolation remains.\n\nPUBLIC COPY: replace all references to "subject" with "ventilation equipment".',color:'#ccbfa5',
    },
    {
      id:'note-supervisor',type:'note',x:25.35,y:11.0,height:.12,mounted:true,name:'Supervisor’s reel recorder',repeatable:true,
      text:'SUPERVISOR RECORDING / TAPE 017\n\n"I don’t know if anyone will find this. I can hear him in the corridor. He keeps stopping outside the door.\n\nThey called him Subject Zero One. He was a detainee. He never volunteered for any of this. I saw what they were doing to him, and I kept signing the reports.\n\nThe train was supposed to take everyone out. Then the order came to hold it. They sealed the station while we were still down here.\n\nHe follows the light now. Footsteps, too. If you hear him, turn your flashlight off. Get out of sight. Stay still.\n\nListen. The emergency circuit powers the exit, but the containment locks are on it too. When you restore power, those locks will open. Go straight to the north civil-defence exit.\n\nPlease. Don’t wait for someone to tell you it’s safe. Nobody’s coming."',color:'#ccbfa5',
    },
  ],
  lights: [
    { x: 14.5, y: 23.5, color: '#829583', strength: 0.45 },
    { x: 14.5, y: 16.5, color: '#8ea797', strength: 0.32 },
    { x: 14.5, y: 8.5, color: '#9eab9f', strength: 0.32 },
    { x: 9.5, y: 20.5, color: '#b19768', strength: 0.25 },
    { x: 5.5, y: 21.5, color: '#9da68a', strength: 0.4 },
    { x: 8.5, y: 4.5, color: '#788d85', strength: 0.2 },
    { x: 19.5, y: 10.5, color: '#9b916f', strength: 0.2 },
    { x: 25.5, y: 2.5, color: '#6f9d8b', strength: 0.25 },
    { x: 19.5, y: 23.5, color: '#68838d', strength: 0.18 },
  ],
  rooms: [
    { name: 'STAFF ROOM', x: 3.5, y: 4.5 },
    { name: 'SECURITY', x: 9.5, y: 4.5 },
    { name: 'MAINTENANCE', x: 23.5, y: 3.5 },
    { name: 'TICKET OFFICE', x: 3.5, y: 12.5 },
    { name: 'WAITING AREA', x: 8.5, y: 12.5 },
    { name: 'SIGNAL CONTROL', x: 23.5, y: 10.5 },
    { name: 'TICKET CONCOURSE', x: 9.5, y: 21.5 },
    { name: 'PLATFORM 01', x: 6.5, y: 22.5 },
    { name: 'PLATFORM SERVICE', x: 25.5, y: 22.5 },
    { name: 'MAIN CONCOURSE', x: 14.5, y: 24.5 },
    { name: 'NORTH EXIT', x: 14.5, y: 1.5 },
  ],
};

// Use metres for vertical projection as well as floor coordinates. The old
// one-unit ceiling and half-unit eye compressed tall station assets into wide
// boxes and placed the player's camera almost level with a bench seat.
for(const box of WORLD.geometry){
  // Put the bench against the rear edge to keep a full metre clear in front;
  // both the creature footprint and navigation cell centres can reach storage.
  if(box.id.startsWith('workbench-')||box.id.startsWith('table-empty-box-')){box.y1+=.45;box.y2+=.45;}
  if(box.metres)continue;
  let scale=1;
  if(box.id==='ticket-booth'||box.id.startsWith('booth-'))scale=2.3;
  else if(box.id.startsWith('staff-lockers')||box.id.startsWith('locker-'))scale=1.95;
  else if(box.type==='cabinet')scale=1.95;
  else if(box.id==='generator'||box.id.startsWith('power-'))scale=1.85;
  else if(box.id.startsWith('workbench-'))scale=1.7;
  else if(box.type==='kiosk')scale=1.9;
  else if(box.type==='train')scale=2.2;
  else if(box.type==='exit')scale=2.3;
  else if(['broken-door','boarded-door'].includes(box.type))scale=2.1;
  box.base*=scale;box.height*=scale;
  if(box.type==='sign')box.base=1.65;
  if(box.id==='sign-maintenance')box.base=2.10;

}

// Physical collision proxies stay static. Curved body surfaces are generated
// once as low-poly meshes and render through the same depth buffer as scenery.
const interiors=createInteriors();
WORLD.geometry.push(...interiors.geometry);
WORLD.geometry.push(
  propPart('radio-support-top','countertop',8.32,18.98,8.84,19.34,1.075,.041,{metres:true}),
  ...[8.35,8.76].map((x,i)=>propPart(`radio-support-leg-${i}`,'metal-frame',x,19.02,x+.05,19.27,0,1.075,{metres:true})),
  propPart('evidence-compartment-base','metal-frame',9.70,19.07,10.36,19.61,1.116,.025,{metres:true,solid:false}),
  propPart('evidence-compartment-back','metal-frame',9.70,19.07,10.36,19.10,1.14,.32,{metres:true,solid:false}),
  ...[9.70,10.33].map((x,i)=>propPart(`evidence-compartment-side-${i}`,'metal-frame',x,19.10,x+.03,19.61,1.14,.32,{metres:true,solid:false})),
  propPart('evidence-compartment-roof','countertop',9.70,19.07,10.36,19.61,1.46,.025,{metres:true,solid:false}),
  propPart('evidence-compartment-door','evidence-door',9.73,19.59,10.33,19.62,1.14,.32,{metres:true,solid:false,closedCompartment:true,face:'south',label:'EVIDENCE 017|POWER RELEASE'}),
  propPart('evidence-pouch','evidence-pouch',9.83,19.25,10.21,19.53,1.142,.075,{metres:true,solid:false,pickupId:'evidence-tape',requiresPower:true,face:'south',label:'017'}),
  propPart('generator-ready','interior-notice',27.49,2.24,27.52,2.58,1.34,.15,{metres:true,solid:false,face:'west',frontAxis:'x',name:'READY',detail:'PULL LEVER',installedOnly:true,emissive:true}),
);
for(const [i,y] of [2,2.34,2.68].entries()){
  WORLD.geometry.push(propPart(`installed-fuse-${i}`,'fuse-body',27.48,y+.045,27.53,y+.175,.80,.25,{solid:false,installedOnly:true}));
  for(const [j,z] of [.755,1.05].entries())WORLD.geometry.push(propPart(`installed-fuse-cap-${i}-${j}`,'fuse-metal',27.475,y+.04,27.535,y+.18,z,.05,{solid:false,installedOnly:true}));
}
WORLD.geometry.push(propPart('evidence-cassette','tool-handle',9.91,19.28,10.13,19.48,1.217,.028,{solid:false,pickupId:'evidence-tape',requiresPower:true}));
WORLD.interiorGroups=interiors.groups;
for(const box of WORLD.geometry)if(box.id.startsWith('corpse-')&&!box.id.startsWith('corpse-chair'))box.render=false;
const meshes=[];
function ellipsoid(id,type,center,radii,tilt=0){
  const faces=[],sides=10,rings=6,ct=Math.cos(tilt),st=Math.sin(tilt);
  const point=(i,j)=>{
    const theta=i/sides*Math.PI*2,phi=j/rings*Math.PI;
    const x=Math.sin(theta)*Math.sin(phi)*radii[0],y=-Math.cos(theta)*Math.sin(phi)*radii[1],z=Math.cos(phi)*radii[2];
    return {x:center[0]+x,y:center[1]+y*ct+z*st,z:center[2]+z*ct-y*st,u:i/sides,v:j/rings};
  };
  for(let j=0;j<rings;j++)for(let i=0;i<sides;i++)faces.push([point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)]);
  meshes.push({id,type,faces});
}
function limb(id,type,a,b,r1,r2=r1){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],length=Math.hypot(dx,dy,dz),d=[dx/length,dy/length,dz/length];
  const ref=Math.abs(d[2])>.9?[1,0,0]:[0,0,1];
  let u=[d[1]*ref[2]-d[2]*ref[1],d[2]*ref[0]-d[0]*ref[2],d[0]*ref[1]-d[1]*ref[0]],ul=Math.hypot(...u);u=u.map(v=>v/ul);
  const v=[d[1]*u[2]-d[2]*u[1],d[2]*u[0]-d[0]*u[2],d[0]*u[1]-d[1]*u[0]],faces=[],n=8;
  const p=(i,end)=>{const t=i/n*Math.PI*2,r=end?r2:r1,c=end?b:a;return {x:c[0]+r*(u[0]*Math.cos(t)+v[0]*Math.sin(t)),y:c[1]+r*(u[1]*Math.cos(t)+v[1]*Math.sin(t)),z:c[2]+r*(u[2]*Math.cos(t)+v[2]*Math.sin(t)),u:i/n,v:end};};
  for(let i=0;i<n;i++)faces.push([p(i,0),p(i+1,0),p(i+1,1),p(i,1)]);
  meshes.push({id,type,faces});
}
ellipsoid('body-pelvis','corpse-cloth',[8.96,18.37,.94],[.23,.19,.15]);
ellipsoid('body-chest','corpse-cloth',[8.96,18.48,1.20],[.235,.16,.30],.38);
ellipsoid('body-head','corpse-head',[9.01,18.88,1.40],[.105,.115,.16],1.0);
limb('body-neck','corpse-skin',[8.98,18.59,1.39],[9.01,18.83,1.41],.047);
for(const [side,x] of [[0,8.77],[1,9.15]]){
  const elbow=side?[9.31,18.67,1.08]:[x-.08,18.67,1.13];
  limb(`body-upper-arm-${side}`,'corpse-cloth',[x,18.48,1.36],elbow,.077,.06);
  limb(`body-forearm-${side}`,'corpse-cloth',elbow,side?[9.32,18.87,.88]:[x-.04,18.85,1.02],.061,.045);
  ellipsoid(`body-hand-${side}`,'corpse-skin',side?[9.32,18.94,.84]:[x-.04,18.91,1.0],[.06,.10,.033]);
  limb(`body-thigh-${side}`,'corpse-cloth',[x,18.40,.91],[x,18.88,.81],.105,.08);
  limb(`body-shin-${side}`,'corpse-cloth',[x,18.88,.81],[x,18.97,.16],.073,.045);
  ellipsoid(`body-shoe-${side}`,'corpse-shoe',[x,19.03,.10],[.083,.19,.082]);
}
// Irregular floor pool is a depth-tested mesh, not a billboard or collider.
const pool=[],cx=8.98,cy=19.05,n=24;
const poolPoint=i=>{const a=i/n*Math.PI*2,r=1+.12*Math.sin(i*2.4)+.09*Math.cos(i*4.1),x=cx+Math.cos(a)*.61*r,y=cy+Math.sin(a)*.72*r;return {x,y,z:.014,u:(x-8.2)/1.55,v:(y-18.15)/1.8};};
for(let i=0;i<n;i++)pool.push([{x:cx,y:cy,z:.014,u:.5,v:.5},poolPoint(i),poolPoint((i+1)%n)]);
meshes.push({id:'guard-blood-pool',type:'guard-blood',faces:pool});
// Both hands rest loosely below the shoulders.
WORLD.meshes=[...meshes,...interiors.meshes];
limb('interior-battery-cylinder','battery-pack',[10.78,19.53,1.116],[10.78,19.53,1.2744],.045);
ellipsoid('interior-battery-cap','fuse-metal',[10.78,19.53,1.2744],[.0462,.0462,.0072]);
WORLD.meshes.push(...meshes.slice(-2).map(mesh=>({...mesh,pickupId:'booth-battery'})));

// Collectibles are low physical volumes, not camera-facing images. Their
// renderer visibility follows the same IDs used by interaction and reading.
for(const template of WORLD.objects.filter(o=>['fuse','note'].includes(o.type)&&!o.mounted))for(const [candidateIndex,position] of (template.candidates||[template]).entries()){
  const object={...template,...position};
  const {x,y,id,type}=object,w=type==='fuse'?.18:.16,h=type==='fuse'?.07:.22;
  const add=(suffix,material,x1,y1,x2,y2,base,height,extra={})=>WORLD.geometry.push(
    propPart(`${id}-${candidateIndex}-${suffix}`,material,x1,y1,x2,y2,base,height,{solid:false,pickupId:id,pickupType:type,candidateIndex:template.candidates?candidateIndex:undefined,persistAfterRead:object.persistAfterRead===true,...extra}));
  if(type==='fuse'){
    add('body','fuse-body',x-.12,y-.055,x+.12,y+.055,.018,.09);
    add('ridge','fuse-body',x-.12,y-.035,x+.12,y+.035,.108,.015);
    for(const [a,b,n] of [[-.18,-.12,0],[.12,.18,1]])add(`cap-${n}`,'fuse-metal',x+a,y-.06,x+b,y+.06,.012,.11);
    add('shadow','pickup-shadow',x-.20,y-.08,x+.20,y+.08,.003,.003,{opacity:.32});
  }else add('sheet',object.paperType||'note-paper',x-w,y-h,x+w,y+h,.006,.007,{label:object.label||''});
}

export function isWall(x, y) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return true;
  return WORLD.map[Math.floor(y)]?.[Math.floor(x)] !== '.';
}

export function isSolid(x, y) {
  if (isWall(x, y)) return true;
  return WORLD.geometry.some(box => box.solid && x >= box.x1 && x <= box.x2 && y >= box.y1 && y <= box.y2);
}

export function canOccupy(x, y, radius = .18) {
  if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(radius)||radius<0)return false;
  const left=x-radius,right=x+radius,top=y-radius,bottom=y+radius;
  for(let cy=Math.floor(top);cy<=Math.floor(bottom);cy++)for(let cx=Math.floor(left);cx<=Math.floor(right);cx++){
    if(isWall(cx+.5,cy+.5)&&left<cx+1&&right>cx&&top<cy+1&&bottom>cy)return false;
  }
  for(const box of WORLD.geometry){
    if(box.solid&&left<box.x2&&right>box.x1&&top<box.y2&&bottom>box.y1)return false;
  }
  return true;
}

function segmentHitsBox(a, b, box, radius) {
  // Scalar slabs avoid allocating nested arrays for every collision candidate.
  let enter=0,leave=1;
  const dx=b.x-a.x,dy=b.y-a.y;
  const minX=box.x1-radius,maxX=box.x2+radius;
  const minY=box.y1-radius,maxY=box.y2+radius;
  if(Math.abs(dx)<.0000001){if(a.x<=minX||a.x>=maxX)return false;}
  else {
    const t1=(minX-a.x)/dx,t2=(maxX-a.x)/dx;
    enter=Math.max(enter,Math.min(t1,t2));leave=Math.min(leave,Math.max(t1,t2));
    if(enter>=leave-.0000001)return false;
  }
  if(Math.abs(dy)<.0000001){if(a.y<=minY||a.y>=maxY)return false;}
  else {
    const t1=(minY-a.y)/dy,t2=(maxY-a.y)/dy;
    enter=Math.max(enter,Math.min(t1,t2));leave=Math.min(leave,Math.max(t1,t2));
    if(enter>=leave-.0000001)return false;
  }
  return enter<1-.0000001&&leave>.0000001;
}

export function bodyClearPath(a, b, radius = .18) {
  if(!a||!b||!canOccupy(a.x,a.y,radius)||!canOccupy(b.x,b.y,radius))return false;
  const minX=Math.floor(Math.min(a.x,b.x)-radius),maxX=Math.floor(Math.max(a.x,b.x)+radius);
  const minY=Math.floor(Math.min(a.y,b.y)-radius),maxY=Math.floor(Math.max(a.y,b.y)+radius);
  for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
    if(isWall(x+.5,y+.5)&&segmentHitsBox(a,b,{x1:x,y1:y,x2:x+1,y2:y+1},radius))return false;
  }
  for(const box of WORLD.geometry)if(box.solid&&segmentHitsBox(a,b,box,radius))return false;
  return true;
}

// The renderer and regression tests use the same physical box boundaries.
// Ray directions need not be normalised: distance is the parameter along ray.
export function raycastGeometry(x, y, dx, dy, limit = Infinity) {
  let nearest = null;
  let nearestDistance = limit;
  for (const box of WORLD.geometry) {
    let enter = -Infinity;
    let leave = Infinity;
    let side = 0;
    let valid = true;
    for (const [origin, direction, min, max, axis] of [[x, dx, box.x1, box.x2, 0], [y, dy, box.y1, box.y2, 1]]) {
      if (Math.abs(direction) < 0.000001) {
        if (origin < min || origin > max) { valid = false; break; }
        continue;
      }
      const first = (min - origin) / direction;
      const second = (max - origin) / direction;
      const near = Math.min(first, second);
      const far = Math.max(first, second);
      if (near > enter) { enter = near; side = axis; }
      leave = Math.min(leave, far);
      if (enter > leave) { valid = false; break; }
    }
    if (!valid || leave < 0 || enter < 0 || enter >= nearestDistance) continue;
    nearestDistance = enter;
    const hitX = x + dx * enter;
    const hitY = y + dy * enter;
    const u = side ? (hitX - box.x1) / (box.x2 - box.x1) : (hitY - box.y1) / (box.y2 - box.y1);
    nearest = { box, distance: enter, side, u, x: hitX, y: hitY };
  }
  return nearest;
}

export function clearSight(x1, y1, x2, y2) {
  return bodyClearPath({x:x1,y:y1},{x:x2,y:y2},0);
}

// Cache only static centre-to-centre navigation checks. Validate the exact map
// and solid bounds on each search so editor/test mutations invalidate the graph.
let navigationCache=null;
function navigationGraph(radius) {
  const bounds=[];
  for(const box of WORLD.geometry)if(box.solid)bounds.push(box.x1,box.y1,box.x2,box.y2);
  const cache=navigationCache;
  if(cache&&cache.rows.length===WORLD.map.length&&cache.rows.every((row,i)=>row===WORLD.map[i])
    &&cache.bounds.length===bounds.length&&bounds.every((value,i)=>Object.is(value,cache.bounds[i]))){
    if(!cache.profiles.has(radius))cache.profiles.set(radius,{walkable:new Map(),edges:new Map()});
    return cache.profiles.get(radius);
  }
  const graph={walkable:new Map(),edges:new Map()};
  navigationCache={rows:WORLD.map.slice(),bounds,profiles:new Map([[radius,graph]])};
  return graph;
}

// Breadth-first search is sufficient for this small, uniform-cost floor plan.
export function findPath(start, end, radius=.18) {
  if (!start || !end || isSolid(start.x, start.y) || isSolid(end.x, end.y)) return [];
  const graph=navigationGraph(radius);
  const walkable = (x, y) => {
    const key=`${x},${y}`;
    if(!graph.walkable.has(key))graph.walkable.set(key,canOccupy(x,y,radius));
    return graph.walkable.get(key);
  };
  const traverse = (a, b) => bodyClearPath(a,b,radius);
  const resolveCell = point => {
    const x=Math.floor(point.x),y=Math.floor(point.y);
    if(walkable(x+.5,y+.5)&&traverse(point,{x:x+.5,y:y+.5}))return {x,y};
    // A box may occupy the cell centre without occupying a legal position at
    // its edge. Connect that position to a nearby free centre with body margin.
    const candidates=[];
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      const centre={x:x+dx+.5,y:y+dy+.5};
      if(walkable(centre.x,centre.y)&&traverse(point,centre))candidates.push(centre);
    }
    candidates.sort((a,b)=>Math.hypot(a.x-point.x,a.y-point.y)-Math.hypot(b.x-point.x,b.y-point.y));
    return candidates.length?{x:Math.floor(candidates[0].x),y:Math.floor(candidates[0].y)}:null;
  };
  const source=resolveCell(start),target=resolveCell(end);
  if(!source||!target)return [];
  const {x:sx,y:sy}=source;
  const {x:ex,y:ey}=target;
  const key = (x, y) => y * width + x;
  const first = key(sx, sy);
  const last = key(ex, ey);
  const queue = [{ x: sx, y: sy }];
  const previous = new Map([[first, null]]);
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    const cellKey = key(cell.x, cell.y);
    if (cellKey === last) break;
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const x = cell.x + dx;
      const y = cell.y + dy;
      const nextKey = key(x, y);
      if (previous.has(nextKey)||!walkable(x+.5,y+.5)) continue;
      const edgeKey=cellKey*width*height+nextKey;
      if(!graph.edges.has(edgeKey))graph.edges.set(edgeKey,traverse({x:cell.x+.5,y:cell.y+.5},{x:x+.5,y:y+.5}));
      if(!graph.edges.get(edgeKey))continue;
      previous.set(nextKey, cellKey);
      queue.push({ x, y });
    }
  }
  if (!previous.has(last)) return [];
  const result = [];
  for (let current = last; current !== null; current = previous.get(current)) {
    result.push({ x: (current % width) + 0.5, y: Math.floor(current / width) + 0.5 });
  }
  return result.reverse();
}
