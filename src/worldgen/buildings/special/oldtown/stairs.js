// u 沿梯段中心线，v 向外侧。折返平台的极坐标只用于记录位置和追踪，
// 玩家在矩形平台上按世界坐标自由行走，不会被吸到预设的弧线上。
const OldStairs = (() => {
  'use strict';
  function shape(o){
    const x=o.x+o.w*.5,z=o.y+o.h*.5;
    if(o.kind==='escalator'){
      const run=Math.max(o.w,o.h)-.12,width=Math.min(Math.min(o.w,o.h)-.109,1.163);
      return {o,mall:true,run,width,side:width/2-.062,steps:13,rise:2.15,
        x:x-run/2,z,deck:1.645,span:1.55};
    }
    // 北端两层共用等深的前室。东跑向南上行，平台西转，西跑向北上行。
    const width=(o.w-.12)/2,radius=width/2,flight=2.97;
    const start=o.y+.5,turn=start+flight,end=o.y+o.h-.06;
    return {o,mall:false,width,radius,side:radius-.096,steps:18,rise:FLOOR1_Y,
      x:x+radius,topX:x-radius,mid:x,z:start,turn,end,flight,
      run:flight*2+Math.PI*radius};
  }
  function local(s,x,z){
    if(s.mall)return {u:x-s.x,v:z-s.z};
    if(z>s.turn){
      const dx=x-s.mid,dz=z-s.turn;
      return {u:s.flight+s.radius*Math.atan2(dz,dx),v:Math.hypot(dx,dz)-s.radius};
    }
    return x>s.mid?{u:z-s.z,v:x-s.x}:{u:s.run-(z-s.z),v:s.topX-x};
  }
  function point(s,u,v){
    if(s.mall)return {x:s.x+u,z:s.z+v,y:clamp(u/s.run,0,1)*s.rise};
    const half=s.rise/2;
    if(u<=s.flight)return {x:s.x+v,z:s.z+u,y:Math.max(0,u)*half/s.flight};
    if(u>=s.run-s.flight){
      const d=s.run-u;
      return {x:s.topX-v,z:s.z+d,y:s.rise-Math.max(0,d)*half/s.flight};
    }
    const angle=(u-s.flight)/s.radius,r=s.radius+v;
    return {x:s.mid+r*Math.cos(angle),z:s.turn+r*Math.sin(angle),y:half};
  }
  // 靠近中柱时先滑到平台，再允许横穿。两端对称，倒退和中途折返都不换层。
  function walk(s,x,z,dx,dz,r){
    const pad=s.radius-s.side+r;
    let px=clamp(x+dx,s.mid-s.width+pad,s.mid+s.width-pad);
    let pz=Math.min(z+dz,s.end-pad);
    if(pz<s.turn+pad&&Math.abs(px-s.mid)<pad){
      if(z>=s.turn+pad)pz=s.turn+pad;
      else px=s.mid+(x>s.mid?pad:-pad);
    }
    return local(s,px,pz);
  }
  return {shape,local,point,walk};
})();
