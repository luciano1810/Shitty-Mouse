// 公路桥板、轨道箱梁、站台顶板和护墙碎块保持各自的外形和冲击。
// 每块只落地一次。落地后遇到弹坑扩大，重新用实铺表面托住底面和板端。
function fallingPanels({gravity,water,sink,duration,ground,sea,land}){
  function support(f){
    if(!f.points){
      const nx=Math.ceil(f.w/1.2),nz=Math.ceil(f.d/1.2);
      f.points=[];
      for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
        const x=f.w*(i/nx-.5),z=f.d*(j/nz-.5);
        f.points.push({x,y:-f.h*.5,z});
        if((i===0||i===nx)&&(j===0||j===nz))f.points.push({x,y:f.h*.5,z});
      }
    }
    f.slope=-f.pitch;
    f.revision=RoadCuts.revision;
    RigidSupport.seat(f,f.points,ground);
  }
  return function advance(f,dt){
    f.age+=dt;
    if(f.age<=f.delay)return true;
    if(f.sea){
      f.y-=dt*sink;
      return f.y>=-3.5;
    }
    if(f.settled){
      if(f.revision!==RoadCuts.revision)support(f);
      f.settled-=dt;
      return f.settled>0;
    }
    f.vy-=gravity*dt;
    f.x+=f.vx*dt;f.y+=f.vy*dt;f.z+=f.vz*dt;
    f.roll+=dt*f.spin;f.pitch+=dt*f.pitchSpin;
    const wet=sea(f.x,f.z),y=wet?water:ground(f.x,f.z);
    if(f.vy<0&&f.y<=y+Math.hypot(f.w,f.h,f.d)*.5){
      if(wet){
        if(f.y>y+f.h*.36)return true;
        f.sea=true;
        land(f,y);
        return sink>0;
      }
      const h=f.y;
      support(f);
      if(h>f.y){f.y=h;return true;}
      f.roll*=.35;f.pitch*=.28;
      support(f);
      f.settled=duration(f);
      land(f,y);
    }
    return f.y>=-5;
  };
}
