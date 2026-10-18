// LRT's abandoned station. Coordinates are measured in one-metre grid cells.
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
const benchParts = (id, name, x1, y1, x2, y2) => {
  const part = (suffix, type, bx1, by1, bx2, by2, base, height) => ({
    id: `${id}-${suffix}`, type, name, x1: bx1, y1: by1, x2: bx2, y2: by2,
    base, height, solid: true, frontAxis: 'y',
  });
  return [
    part('seat', 'bench-seat', x1, y1, x2, y2, .40, .085),
    part('lower-slat', 'bench-slat', x1 + .08, y1, x2 - .08, y1 + .075, .56, .075),
    part('upper-slat', 'bench-slat', x1 + .08, y1, x2 - .08, y1 + .075, .72, .085),
    part('left-leg', 'bench-frame', x1 + .10, y2 - .20, x1 + .20, y2 - .07, 0, .40),
    part('right-leg', 'bench-frame', x2 - .20, y2 - .20, x2 - .10, y2 - .07, 0, .40),
    part('left-backpost', 'bench-frame', x1 + .10, y1, x1 + .20, y1 + .075, .40, .42),
    part('right-backpost', 'bench-frame', x2 - .20, y1, x2 - .10, y1 + .075, .40, .42),
    part('footrail', 'bench-frame', x1 + .16, y2 - .13, x2 - .16, y2 - .09, .09, .045),
  ];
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
  propPart('ticket-booth','booth',8.1,17.8,11.1,19.45,0,.43),
  propPart('booth-counter','countertop',8.08,19.31,11.12,19.50,.43,.055),
  propPart('booth-left','booth-wall',8.1,17.8,8.20,19.45,.43,.51),
  propPart('booth-right','booth-wall',11.0,17.8,11.1,19.45,.43,.51),
  propPart('booth-back','booth-interior',8.2,17.8,11.0,17.9,.43,.51),
  propPart('booth-glass','glass',8.20,19.36,11.0,19.41,.52,.34,{opacity:.25,solid:false}),
  propPart('booth-mullion','metal-frame',9.57,19.34,9.63,19.43,.485,.455),
  propPart('booth-roof','booth-wall',8.08,17.78,11.12,19.47,.94,.035),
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
  propPart('workbench-tool','metal-frame',23.75,6.84,24.06,6.9,.52,.023,{solid:false}),
];
const powerDetails = [
  ...[2.00,2.34,2.68].map((y,index)=>propPart(`power-fuse-slot-${index}`,'fuse-slot',27.525,y,27.55,y+.22,.40,.22,{face:'west',frontAxis:'x',solid:false})),
  propPart('power-status','power-status',27.52,2.03,27.55,2.20,.74,.06,{face:'west',frontAxis:'x',solid:false}),
  propPart('power-lever','lever',27.48,2.97,27.57,3.075,.15,.22,{face:'west',frontAxis:'x'}),
];

const railParts = [
  ...[18.1,29.25].map((y,index)=>({
    id:index?'train-carriage-02':'abandoned-train',type:'train',
    name:`LRT 017 — carriage ${index+1}`,x1:2.15,y1:y,x2:4.75,y2:y+10.8,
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

export const WORLD = {
  ceilingHeight: 2.65,
  eyeHeight: 1.5,
  crouchEyeHeight: .95,
  map: floor.map(row => row.join('')),
  spawn: { x: 10.8, y: 23.4, yaw: -2.55 },
  enemySpawn: { x: 3.5, y: 11.5 },
  geometry: [
    ...railParts,
    ...boothParts,
    ...benchParts('waiting-bench-north', 'Waiting bench', 7.2, 9.15, 9.4, 9.7),
    ...benchParts('waiting-bench-south', 'Waiting bench', 7.2, 15.2, 9.4, 15.75),
    ...lockerParts,
    { id: 'signal-relays', type: 'cabinet', name: 'Signal relays', x1: 20.4, y1: 9.15, x2: 22.4, y2: 9.75, base: 0, height: .92, solid: true, frontAxis: 'y' },
    { id: 'control-cabinet', type: 'cabinet', name: 'Electrical cabinet', x1: 20.4, y1: 15.15, x2: 22.0, y2: 15.75, base: 0, height: .92, solid: true, frontAxis: 'y' },
    { id: 'platform-crate', type: 'crate', name: 'Maintenance crate', x1: 6.05, y1: 17.2, x2: 6.8, y2: 17.95, base: 0, height: .46, solid: true },
    { id: 'concourse-crate', type: 'crate', name: 'Cable supplies', x1: 11.8, y1: 25.15, x2: 12.6, y2: 25.8, base: 0, height: .46, solid: true },
    ...benchParts('platform-bench', 'Service platform bench', 24.0, 17.2, 26.2, 17.8),
    { id: 'platform-intercom', type: 'kiosk', name: 'Emergency intercom', label: 'INTERCOM', x1: 17.1, y1: 18.1, x2: 17.65, y2: 18.8, base: 0, height: .91, solid: true, frontAxis: 'x' },
    { id: 'ticket-machine', type: 'kiosk', name: 'Ticket machine', x1: 15.15, y1: 23.5, x2: 15.75, y2: 24.3, base: 0, height: .92, solid: true, frontAxis: 'x', face: 'west' },
    { id: 'maintenance-crate', type: 'crate', name: 'Service equipment', x1: 26.15, y1: 6.05, x2: 26.9, y2: 6.8, base: 0, height: .46, solid: true },
    ...workbenchParts,
    { id: 'damaged-door', type: 'broken-door', name: 'Dislodged service door', x1: 10.35, y1: 15.72, x2: 11.75, y2: 15.97, base: 0, height: .89, solid: true, frontAxis: 'y' },
    { id: 'boarded-store-door', type: 'boarded-door', name: 'Boarded storeroom', x1: 27.75, y1: 20.0, x2: 27.97, y2: 21.4, base: 0, height: .94, solid: true, frontAxis: 'x', face: 'west' },
    ...loosePlanks,
    { id: 'generator', type: 'generator', name: 'Emergency generator', x1: 27.55, y1: 1.8, x2: 27.93, y2: 3.2, base: 0, height: .95, solid: true, frontAxis: 'x', face: 'west' },
    ...powerDetails,
    { id: 'exit', type: 'exit', name: 'North exit gate', x1: 13.25, y1: 1.0, x2: 15.75, y2: 1.14, base: 0, height: 1, solid: true, frontAxis: 'y', face: 'south' },
    { id: 'sign-platform', type: 'sign', name: 'PLATFORM 01', detail: 'LINE 01 / SERVICE SUSPENDED', x1: 6.0, y1: 17.01, x2: 7.65, y2: 17.035, base: .61, height: .23, solid: false, face: 'south', frontAxis: 'y' },
    { id: 'sign-north', type: 'sign', name: 'NORTH EXIT ↑', detail: 'LRT / EMERGENCY EXIT', x1: 13.01, y1: 14.15, x2: 13.035, y2: 15.65, base: .61, height: .23, solid: false, face: 'east', frontAxis: 'x' },
    { id: 'sign-staff', type: 'sign', name: 'STAFF ONLY', detail: 'LRT / LINE 01', x1: 7.5, y1: 1.01, x2: 9.15, y2: 1.035, base: .61, height: .23, solid: false, face: 'south', frontAxis: 'y' },
    { id: 'sign-control', type: 'sign', name: 'SIGNAL CONTROL', detail: 'AUTHORISED STAFF', x1: 24.7, y1: 9.01, x2: 26.7, y2: 9.035, base: .61, height: .23, solid: false, face: 'south', frontAxis: 'y' },

    { id: 'wall-notice', type: 'sign', name: 'NOTICE', detail: 'STATION CLOSED', x1: 11.4, y1: 17.012, x2: 11.8, y2: 17.028, base: .61, height: .23, solid: false, face: 'south', frontAxis: 'y' },
    { id: 'wall-warning', type: 'sign', name: 'WARNING', detail: 'LIVE RAIL', x1: 1.012, y1: 14.25, x2: 1.028, y2: 14.63, base: .61, height: .23, solid: false, face: 'east', frontAxis: 'x' },
    { id: 'wall-circuit', type: 'sign', name: 'CIRCUIT', detail: 'EMERGENCY', x1: 18.3, y1: 1.012, x2: 18.7, y2: 1.028, base: .61, height: .23, solid: false, face: 'south', frontAxis: 'y' },
    { id: 'sign-maintenance', type: 'sign', name: 'MAINTENANCE', detail: 'EMERGENCY CIRCUIT', x1: 27.965, y1: 2.3, x2: 27.99, y2: 3.85, base: .61, height: .23, solid: false, face: 'west', frontAxis: 'x' },

  ],
  objects: [
    { id: 'fuse-staff', type: 'fuse', x: 3.5, y: 2.5, name: 'Staff room fuse', color: '#e9bd57' },
    { id: 'fuse-control', type: 'fuse', x: 26.5, y: 10.5, name: 'Signal control fuse', color: '#e9bd57' },
    { id: 'fuse-platform', type: 'fuse', x: 25.5, y: 24.5, name: 'Platform fuse', color: '#e9bd57' },
    { id: 'generator', type: 'generator', x: 27.25, y: 2.5, name: 'Emergency generator', color: '#578276' },
    { id: 'exit', type: 'exit', x: 14.5, y: 1.4, name: 'North exit gate', color: '#58baa2' },
    {
      id: 'note-reception', type: 'note', x: 11.6, y: 17.28, name: 'Station closure notice',
      text: 'LRT — EMERGENCY STATION CLOSURE\n\nThe north exit gate runs on the emergency circuit. Find the three ceramic fuses in the staff room, signal control, and platform service bay. Bring them to the generator in the north maintenance room. Then leave through the north exit.\n\nDo not run unless you have to. Sound carries through the tunnels.',
      color: '#ccbfa5',
    },
    {
      id: 'note-ward', type: 'note', x: 1.28, y: 14.45, name: 'A guard\u2019s warning',
      text: 'It stopped outside the ticket office again.\n\nI switched off the torch, crouched behind the partition, and held still. It passed.\n\nIt follows light. It follows footsteps. Break its line of sight before you hide. A corner is worth more than a locked door.\n\nI can still hear it breathing.',
      color: '#ccbfa5',
    },
    {
      id: 'note-maintenance', type: 'note', x: 18.5, y: 1.28, name: 'Maintenance log',
      text: 'EMERGENCY CIRCUIT — THREE FUSES REQUIRED\n\nThe generator will unlock the north exit gate. The startup relay is loud. Once the power is on, leave immediately.\n\nTorch cells recover slowly while switched off. The platform lights will not keep you safe.',
      color: '#ccbfa5',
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
  let enter=0,leave=1;
  for(const [origin,direction,min,max] of [
    [a.x,b.x-a.x,box.x1-radius,box.x2+radius],
    [a.y,b.y-a.y,box.y1-radius,box.y2+radius],
  ]){
    if(Math.abs(direction)<.0000001){if(origin<=min||origin>=max)return false;continue;}
    const t1=(min-origin)/direction,t2=(max-origin)/direction;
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

// Breadth-first search is sufficient for this small, uniform-cost floor plan.
export function findPath(start, end) {
  if (!start || !end || isSolid(start.x, start.y) || isSolid(end.x, end.y)) return [];
  const walkable = (x, y) => canOccupy(x,y,.18);
  const traverse = (a, b) => bodyClearPath(a,b,.18);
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
      if (previous.has(nextKey)||!walkable(x+.5,y+.5)||!traverse({x:cell.x+.5,y:cell.y+.5},{x:x+.5,y:y+.5})) continue;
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
