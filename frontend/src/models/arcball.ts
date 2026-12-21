/** Right-handed viewer coordinates: x right, y up, z toward the viewer. */
export type Vec3 = [number,number,number];
export type Quaternion = [number,number,number,number]; // [w,x,y,z]
export const dot=(a:Vec3,b:Vec3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const cross=(a:Vec3,b:Vec3):Vec3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export function unit(v:Vec3):Vec3 {
  const magnitude=Math.hypot(...v);
  return magnitude===0?[0,0,0]:[v[0]/magnitude,v[1]/magnitude,v[2]/magnitude];
}
export function normalize(q:Quaternion):Quaternion {
  const length=Math.hypot(...q);
  return length===0?[1,0,0,0]:q.map(v=>v/length) as Quaternion;
}
export function multiply(a:Quaternion,b:Quaternion):Quaternion {
  const [w,x,y,z]=a,[s,i,j,k]=b;
  return normalize([w*s-x*i-y*j-z*k,w*i+x*s+y*k-z*j,w*j-x*k+y*s+z*i,w*k+x*j-y*i+z*s]);
}
export function axisAngle(axis:Vec3, radians:number):Quaternion {
  const [x,y,z]=unit(axis), s=Math.sin(radians/2);
  return normalize([Math.cos(radians/2),x*s,y*s,z*s]);
}
export function rotate(q:Quaternion,v:Vec3):Vec3 {
  const [w,x,y,z]=q, u:Vec3=[x,y,z];
  const a=cross(u,v),b=cross(u,a);
  return [v[0]+2*(w*a[0]+b[0]),v[1]+2*(w*a[1]+b[1]),v[2]+2*(w*a[2]+b[2])];
}
/** Map a point in the view plane onto the front hemisphere, clamping to the rim. */
export function trackball(x:number,y:number):Vec3 {
  const length=Math.hypot(x,y);
  return length>=1?[x/length,y/length,0]:[x,y,Math.sqrt(Math.max(0,1-length*length))];
}
/** Shortest rotation taking unit vector a to b (including antipodal points). */
export function between(a:Vec3,b:Vec3):Quaternion {
  const cosine=Math.max(-1,Math.min(1,dot(a,b)));
  if(cosine>1-1e-14)return [1,0,0,0];
  if(cosine< -1+1e-12){
    const perpendicular=unit(cross(a,Math.abs(a[0])<0.9?[1,0,0]:[0,1,0]));
    return [0,...perpendicular];
  }
  return normalize([1+cosine,...cross(a,b)]);
}
export const INITIAL_VIEW=multiply(axisAngle([1,0,0],-70*Math.PI/180),axisAngle([0,0,1],-125*Math.PI/180));
