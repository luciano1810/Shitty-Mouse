// 南港二期在原测绘平面绘制，场地边界和塔吊在世界坐标中查询。
function yardLayout(plan){
  const grade=.16;
  const footprint={x0:92,z0:411,x1:105,z1:427};
  // 双跑楼梯的两座平台与受力梁分开，楼板在梯井处真实留洞。
  const well={x0:92.91,x1:97.34,mid:94.38,z0:422.22,z1:425.68,split:423.95};
  // 市政沥青标高与场内硬地相差约 14 cm。人员、车行两个入口共用找坡层。
  const apron={x0:103.24,x1:113.47,z0:392.99,z1:395.01,start:.028};
  function gradeAt(x,z){
    if(plan.contains(x,z))return grade;
    if(!plan.contains(x,z,2.1))return null;
    [x,z]=plan.local(x,z);
    const a=apron;
    if(x<a.x0 || x>a.x1 || z<a.z0 || z>a.z1)return null;
    return a.start+(z-a.z0)/(a.z1-a.z0)*(grade-a.start);
  }
  function inFrame(x,z){
    const f=plan.frame;
    return x>=f.x0 && x<=f.x1 && z>=f.z0 && z<=f.z1;
  }
  function inStairwell(x,z){
    return x>=well.x0 && x<well.x1 && z>well.z0 && z<well.z1;
  }
  function stairY(x,z,last){
    [x,z]=plan.local(x,z);
    const w=well,H=plan.storey;
    const inside=inStairwell(x,z);
    const u=clamp((w.x1-x)/(w.x1-w.mid),0,1);
    // 取离脚底最近的一跑。只根据实际水平位移爬升，可停步、倒退或在平台掉头。
    const lift=inside?(z<w.split?u:2-u)*H/2:0;
    const level=clamp(Math.round((last-grade-lift)/H),0,plan.floors-(inside?1:0));
    return grade+level*H+lift;
  }
  function stairView(x,z){
    [x,z]=plan.local(x,z);
    const w=well,u=w.x1-x,v=z-w.split;
    if(u<=-1.2 || x<w.x0 || z<=w.z0 || z>=w.z1)return null;
    const s={alongX:true,azimuth:plan.yaw,run:w.x1-w.mid,depth:w.x1-w.x0-.04,lane:w.split-w.z0-.04,
      center:.047,rise:plan.storey};
    return {s,u,v,gap:u<0?-u:undefined};
  }
  return {plan,grade,footprint,well,apron,gradeAt,inFrame,inStairwell,stairY,stairView};
}
