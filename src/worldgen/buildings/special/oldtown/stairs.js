/* 老宅是一跑直梯，老商场是带夹层的扶梯。u 沿上行方向、v 横跨踏步。
   走在梯下时仍用模型真实的下沿碰撞，只有从正确一端踏入才接手高度。 */
const OldStairs = (() => {
  'use strict';
  function shape(o){
    const mall=o.kind==='escalator',run=Math.max(o.w,o.h)-.12;
    const width=Math.min(Math.min(o.w,o.h)-.109,mall?1.163:.92);
    const x=o.x+o.w*.5,z=o.y+o.h*.5;
    return {o,mall,run,width,side:width/2-.062,steps:mall?13:18,
      rise:mall?2.15:FLOOR1_Y,x:x-(mall?run/2:0),z:z-(mall?0:run/2),
      deck:mall?1.645:0,span:mall?1.55:0};
  }
  function local(s,x,z){
    return s.mall?{u:x-s.x,v:z-s.z}:{u:z-s.z,v:x-s.x};
  }
  function point(s,u,v){
    return {x:s.x+(s.mall?u:v),z:s.z+(s.mall?v:u),y:clamp(u/s.run,0,1)*s.rise};
  }

  return {shape, local, point};
})();
