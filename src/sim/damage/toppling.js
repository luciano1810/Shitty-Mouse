// 倒下的树木、灯杆和塔吊在接地时触发伤害。离开视野、降低画质都不会取消着地。
const Toppling=(()=>{
  const fallen=[],limit=42;
  function toppleProp(p,kind,dirX,dirZ,dims={},onLand=null){
    const l=Math.hypot(dirX||0,dirZ||0);
    const dx=l>1e-4?dirX/l:Math.cos(p.x*3.7+p.z*5.1),dz=l>1e-4?dirZ/l:Math.sin(p.x*3.7+p.z*5.1);
    const yaw=Math.atan2(dx,dz);
    const rec={
      x:p.x,z:p.z,base:p.base??0,scope:p.scope,kind,
      dx,dz,yaw,age:0,landed:false,onLand,
      len:dims.len??4.2,rad:dims.rad??.22,
      topW:dims.topW??0,topH:dims.topH??0,topD:dims.topD??0,
      color:dims.color??0x5a636c,topColor:dims.topColor??0x78828c,
      duration:dims.duration??.9,stay:dims.stay??22
    };
    fallen.push(rec);
    return rec;
  }
  function advance(dt){
    for(let i=fallen.length-1;i>=0;i--){
      const f=fallen[i];
      f.age+=dt;
      const totalLife=f.duration+f.stay;
      if(f.age>=f.duration&&!f.landed){
        f.landed=true;
        const tipX=f.x+f.dx*f.len,tipZ=f.z+f.dz*f.len;
        const midX=f.x+f.dx*f.len*.52,midZ=f.z+f.dz*f.len*.52;
        f.onLand?.(tipX,tipZ,midX,midZ,f);
        f.onLand=null;
      }
      if(f.age>=totalLife)fallen.splice(i,1);
    }
    // 只淘汰已落地的表现，正在下落的构件保留到结算完毕。
    while(fallen.length>limit){
      const oldest=fallen.findIndex(f=>f.landed);
      if(oldest<0)break;
      fallen.splice(oldest,1);
    }
  }
  return {fallen,limit,toppleProp,advance,reset(){fallen.length=0;}};
})();
