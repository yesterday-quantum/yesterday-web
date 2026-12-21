import {test} from 'node:test';
import assert from 'node:assert/strict';
import {axisAngle,between,cross,dot,INITIAL_VIEW,multiply,rotate,trackball,type Vec3,type Quaternion} from './arcball';
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-10,`${a} != ${b}`);
const same=(a:Vec3,b:Vec3)=>a.forEach((v,i)=>near(v,b[i]));
test('right-handed quarter turns about three axes',()=>{
  same(rotate(axisAngle([1,0,0],Math.PI/2),[0,1,0]),[0,0,1]);
  same(rotate(axisAngle([0,1,0],Math.PI/2),[0,0,1]),[1,0,0]);
  same(rotate(axisAngle([0,0,1],Math.PI/2),[1,0,0]),[0,1,0]);
});
test('trackball maps center, front hemisphere and rim to unit vectors',()=>{
  same(trackball(0,0),[0,0,1]);
  same(trackball(2,0),[1,0,0]);
  near(Math.hypot(...trackball(0.3,-0.6)),1);
});
test('drag from center to right or up turns the visible ball accordingly',()=>{
  for(const [x,y] of [[0.4,0],[0,0.4],[-0.3,-0.4]]){
    const target=trackball(x,y);
    same(rotate(between(trackball(0,0),target),[0,0,1]),target);
  }
});
test('drag along rim rolls around viewing axis',()=>{
  same(rotate(between(trackball(1,0),trackball(0,1)),[1,0,0]),[0,1,0]);
  same(rotate(between(trackball(1,0),trackball(0,1)),[0,0,1]),[0,0,1]);
});
test('antipodal and identical positions remain finite',()=>{
  same(rotate(between([1,0,0],[-1,0,0]),[1,0,0]),[-1,0,0]);
  same(rotate(between([0,0,1],[0,0,1]),[1,0,0]),[1,0,0]);
});
test('repeated composition preserves orthogonal right-handed axes and vector length',()=>{
  let q:Quaternion=INITIAL_VIEW;
  for(let i=0;i<1000;i++)q=multiply(between(trackball(0.2,0.1),trackball(-0.2,0.3)),q);
  near(Math.hypot(...q),1);
  const x=rotate(q,[1,0,0]), y=rotate(q,[0,1,0]), z=rotate(q,[0,0,1]);
  near(dot(x,y),0);near(dot(x,z),0);near(dot(y,z),0);
  same(cross(x,y),z);
  near(Math.hypot(...rotate(q,[0.2,0.3,0.4])),Math.hypot(0.2,0.3,0.4));
});
