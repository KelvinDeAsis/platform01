// Angles are radians; positive pitch looks up. Both input and projection use
// the same camera basis, including floor-level interaction targets.
export const PITCH_LIMIT = 80 * Math.PI / 180;
export function wrapYaw(angle) {
  if(!Number.isFinite(angle))return 0;
  // Arithmetic wrapping keeps the 2000 Hz input path free of trig calls.
  const wrapped=angle%(Math.PI*2);
  return wrapped>Math.PI?wrapped-Math.PI*2:wrapped< -Math.PI?wrapped+Math.PI*2:wrapped;
}
export function applyLook(player,dx,dy,sensitivity=1) {
  if(!Number.isFinite(dx)||!Number.isFinite(dy))return;
  player.yaw=wrapYaw(player.yaw+dx*.0026*sensitivity);
  player.pitch=Math.max(-PITCH_LIMIT,Math.min(PITCH_LIMIT,(player.pitch||0)-dy*.002*sensitivity));
}
export function cameraBasis(yaw,pitch=0) {
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
  return {cy,sy,cp,sp};
}
export function projectPoint(point,player,eye,basis) {
  const dx=point.x-player.x,dy=point.y-player.y,dz=point.z-eye;
  const forward=dx*basis.cy+dy*basis.sy;
  return {x:-dx*basis.sy+dy*basis.cy,y:dz*basis.cp-forward*basis.sp,
    z:forward*basis.cp+dz*basis.sp,u:point.u||0,v:point.v||0};
}
