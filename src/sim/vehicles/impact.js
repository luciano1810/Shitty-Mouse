// 撞出护栏、车钩受力、倾覆、触地和刮擦共用子步。渲染、道路与损伤由现场提供。
function impactMotion({scatter,effects,impactCars,street,facade,guard,deckBelow,buildingAt,
                       ground,land,roofImpact,gapAt,breachEdge}){
  // 模型绕重心旋转，p 保留事故所在的路面基准。汽车前向为 +Z，列车为 +X。
  function pose(b){
    const pivot=b.train?1.13:.4;
    const p=b.p;
    const q={x:p.x,y:p.y,z:p.z,yaw:b.yaw,slope:b.train?-b.roll:-b.pitch,roll:b.train?-b.pitch*b.dir:b.roll};
    const up=RigidSupport.point(q,0,pivot,0);
    q.x+=p.x-up.x;q.y+=p.y+pivot-up.y;q.z+=p.z-up.z;
    if(b.surface)RigidSupport.seat(q,b.points,b.surface);
    return q;
  }
  function couplerPoint(b,front){
    const s=(front?1:-1)*b.dir*3.46;
    const cp=Math.cos(b.pitch),sp=Math.sin(b.pitch);
    const fx=Math.cos(b.yaw)*cp,fz=-Math.sin(b.yaw)*cp;
    return {x:b.p.x+fx*s,y:b.p.y+.62-(front?1:-1)*sp*3.46,z:b.p.z+fz*s};
  }
  function stepCouplers(dt,bodies,couplers,stats){
    for(let i=couplers.length-1;i>=0;i--){
      const link=couplers[i],a=link.lead,b=link.follow;
      if(link.snapped||!bodies.includes(a)||!bodies.includes(b)){
        couplers.splice(i,1);continue;
      }
      if(b.age<=b.delay)continue;
      const tail=couplerPoint(a,false),nose=couplerPoint(b,true);
      const dx=tail.x-nose.x,dy=tail.y-nose.y,dz=tail.z-nose.z;
      const dist=Math.hypot(dx,dy,dz);
      if(dist>2.05||a.wall||b.wall||(a.rest>0&&!b.rest&&dist>1.35)){
        link.snapped=true;stats.couplerSnaps++;
        const mx=(tail.x+nose.x)*.5,my=(tail.y+nose.y)*.5,mz=(tail.z+nose.z)*.5;
        scatter({x:mx,y:my,z:mz},'#ffbe55',10,1.15);
        effects.scatter({x:mx,y:my,z:mz,base:Math.min(a.p.y,b.p.y),scope:'street'},'fire',10,1.25);
        couplers.splice(i,1);
        continue;
      }
      if(dist<.24)continue;
      const ux=dx/dist,uy=dy/dist,uz=dz/dist;
      const pull=Math.min(18,(dist-.24)*14.5)*dt;
      // 前车下坠和外偏通过车钩把后车车头拉向缺口，形成真实的折叠出轨轨迹。
      b.vx+=ux*pull*1.32;b.vz+=uz*pull*1.32;
      if(b.airborne||b.overhanging)b.vy+=uy*pull*1.15;
      a.vx-=ux*pull*.36;a.vz-=uz*pull*.36;
      const bFwdX=Math.cos(b.yaw)*b.dir,bFwdZ=-Math.sin(b.yaw)*b.dir;
      const cross=bFwdX*uz-bFwdZ*ux;
      b.yawRate=clamp(b.yawRate-cross*pull*2.4,-2.4,2.4);
      if(dy<-.18){
        b.pitchRate=clamp(b.pitchRate+(-dy)*pull*1.55,-1.2,2.1);
      }
    }
  }

  function simulate(b,dt,stats){
    b.age+=dt;
    const t=b.age-b.delay,p=b.p;
    if(t<=0)return false;
    if(b.wet){
      p.y-=dt*2.6;b.pitch=clamp(b.pitch+dt*.85,-1.3,1.35);
      return p.y<-4.2;
    }
    if(b.rest>0){
      // 触地以后犁地滑行减速，持续刨起碎石与擦地火花，不允许残骸穿墙或悬空。
      const k=Math.exp((b.train?-3.6:-5)*dt),x=p.x+b.vx*dt,z=p.z+b.vz*dt;
      const q=ground({x,y:p.y+.35,z});
      if(b.onDeck&&q.y<p.y-.55){
        b.rest=0;b.airborne=true;b.vy=-.4;b.surface=null;
        return false;
      }
      if(Math.abs(q.y-p.y)<.42 && !buildingAt(x,z)){p.x=x;p.z=z;p.y=q.y;}
      b.vx*=k;b.vz*=k;b.yaw+=b.yawRate*dt*.45;b.yawRate*=k;
      b.rest-=dt;
      if(b.train){
        b.roll+=(b.targetRoll-b.roll)*(1-Math.exp(-8*dt));
        b.pitch*=Math.exp(-9*dt);
        b.scrapeTick-=dt;
        if(b.scrapeTick<=0&&Math.hypot(b.vx,b.vz)>1.1){
          b.scrapeTick=.09;
          const sp={x:p.x,y:p.y+.18,z:p.z,base:p.y,scope:'street'};
          scatter(sp,'#ffb347',5,.72);
          effects.scatter(sp,'stone',6,.85);
          effects.plume(sp,'dust',.85,.95);
          street(p,1.85,b.fromRat);
          impactCars(p.x,p.y,p.z,2.35,b.fromRat);
        }
        if(b.rest<=0&&p.y<2.0){
          const dx=Math.cos(b.yaw),dz=-Math.sin(b.yaw),off=b.length*.34;
          impactCars(p.x,p.y,p.z,2.2,b.fromRat);
          impactCars(p.x+dx*off,p.y,p.z+dz*off,1.85,b.fromRat);
          impactCars(p.x-dx*off,p.y,p.z-dz*off,1.85,b.fromRat);
        }
      }else{
        b.roll*=k;b.pitch*=k;
      }
      return b.rest<=0;
    }

    // 汽车在高架桥面滑向护栏阶段
    if(!b.train && !b.airborne && t<b.launch){
      p.x+=b.vx*dt;p.z+=b.vz*dt;b.yaw+=b.yawRate*dt;
      const top=deckBelow(p.x,p.z,p.y+.55);
      if(top && top.y>p.y-.48)p.y=top.y;
      return false;
    }

    // 列车脱轨滑行、撞破高架防撞胸墙与悬臂绕桥缘倾覆阶段
    if(b.train && !b.airborne){
      if(!b.flying){
        // 地下、地面和站台低速脱轨：在轨行区内剧烈颠簸折停，保留三维歪斜车体。
        const k=Math.exp(-4.6*t);
        p.x+=b.vx*dt*k;p.z+=b.vz*dt*k;b.yaw+=b.yawRate*dt*k;
        b.roll=b.side*(.18+.08*Math.sin(t*14))*(1-.3*k);
        return t>.68;
      }
      p.x+=b.vx*dt;p.z+=b.vz*dt;
      b.yaw+=b.yawRate*dt;
      b.latMoved=Math.abs((p.x-b.x0)*b.nx+(p.z-b.z0)*b.nz);
      const alongMoved=(p.x-b.x0)*Math.cos(b.yaw)-(p.z-b.z0)*Math.sin(b.yaw);
      const curS=b.mileage+alongMoved;
      const overGap=b.intoGap || gapAt(b.line,curS);

      if(!overGap && !b.parapetBroken && b.latMoved>=.42){
        b.parapetBroken=true;
        stats.parapets+=breachEdge(b.line,b.side,curS,4.8,b.fromRat,Math.hypot(b.vx,b.vz)>10.5);
        // 撞碎混凝土胸墙时的动量损耗与外翻冲击角速度
        b.vx*=.88;b.vz*=.88;
        b.rollRate+=b.side*.78;
        b.yawRate+=-b.side*b.dir*.22;
        scatter({x:p.x,y:p.y+.45,z:p.z},'#ffd074',14,1.15);
      }

      if(overGap){
        // 断桥缺口：前转向架悬空后立即受重力绕断口边缘俯冲，绝不向上跳起！
        if(t>=b.launch){
          b.overhanging=true;
          b.vy-=12.6*dt;p.y+=b.vy*dt;
          b.pitchRate=clamp(b.pitchRate+1.75*dt,-.8,1.95);
          b.pitch=clamp(b.pitch+b.pitchRate*dt,-.9,1.22);
          b.roll=clamp(b.roll+b.rollRate*dt,-1.45,1.45);
          if(t>=b.launch+.18||b.y0-p.y>.42)b.airborne=true;
        }
        return false;
      }

      if(b.latMoved<.46){
        // 轨枕道床刮擦阶段：轮缘啃碎轨枕，迸发连续火星
        b.scrapeTick-=dt;
        if(b.scrapeTick<=0){
          b.scrapeTick=.065;
          scatter({x:p.x,y:p.y+.12,z:p.z},'#ffae42',4,.65);
        }
        b.roll=clamp(b.roll+b.side*.55*dt,-1.2,1.2);
        return false;
      }

      if(b.latMoved<1.68){
        // 悬臂倾覆阶段：外侧车轮越出高架胸墙断口，重心悬挑产生向下重力力矩与外翻角加速度，底架刮擦箱梁边缘喷射火花！
        b.overhanging=true;
        const overhang=clamp((b.latMoved-.46)/1.22,0,1);
        b.vy-=11.8*overhang*dt;
        p.y+=b.vy*dt;
        b.rollRate=clamp(b.rollRate+b.side*3.35*overhang*dt,-2.8,2.8);
        b.pitchRate=clamp(b.pitchRate+(.92+(b.carIndex===0?.38:.12))*overhang*dt,-1.1,1.85);
        b.roll=clamp(b.roll+b.rollRate*dt,-1.48,1.48);
        b.pitch=clamp(b.pitch+b.pitchRate*dt,-.85,1.15);
        b.scrapeTick-=dt;
        if(b.scrapeTick<=0){
          b.scrapeTick=.055;
          scatter({x:p.x-b.nx*b.side*.65,y:p.y+.08,z:p.z-b.nz*b.side*.65},'#ffc45c',6,.88);
        }
        return false;
      }
      b.airborne=true;
    }

    // 完全腾空坠落阶段
    if(!b.air){
      if(!b.train && b.edge){
        guard(b.edge.x,b.edge.y,b.edge.z,1.88,b.fromRat);
        scatter(p,'#edac52',8,.75);
        b.vy=1.35;
      }
    }
    b.air+=dt;
    const before=p.y;
    p.x+=b.vx*dt;p.z+=b.vz*dt;
    b.vy-=(b.train?13.2:12.6)*dt;
    p.y+=b.vy*dt;
    b.yaw+=b.yawRate*dt;
    if(b.train){
      b.rollRate=clamp(b.rollRate+b.side*.42*dt,-2.6,2.6);
      const velPitch=Math.atan2(Math.max(0,-b.vy),Math.max(1.8,Math.hypot(b.vx,b.vz)));
      b.pitch=clamp(b.pitch+b.pitchRate*dt*.65+(velPitch*.78-b.pitch)*(1-Math.exp(-3.2*dt)),-.95,1.28);
      b.roll=clamp(b.roll+b.rollRate*dt,-1.58,1.58);
    }else{
      b.roll+=dt*b.side*3.45;
      b.pitch=Math.atan2(-b.vy,Math.max(.5,Math.hypot(b.vx,b.vz)));
    }
    if(b.air<.05 && !b.droppedGap && !b.train)return false;

    const wall=buildingAt(p.x,p.z);
    if(wall && p.y<=wall.height && !b.wall){
      if(before>=wall.height-.001){
        // 落在屋顶时保留这个标高，不伤害楼下街面。
        p.y=wall.height+.03;
        roofImpact(b);
        return true;
      }
      facade({...p,y:p.y+.68},b.train?3.2:1.65,b.fromRat);
      p.x-=b.vx*dt;p.z-=b.vz*dt;
      b.vx*=-.22;b.vz*=-.22;
      b.yawRate=-b.yawRate*.55+b.side*.85;
      b.rollRate*=-.45;
      b.wall=true;
      scatter(p,'#aaa49c',18,1.2);
    }
    const floor=ground({...p,y:before});
    if(p.y<=floor.y && b.vy<0)land(b,floor);
    return false;
  }
  return {stepCouplers,simulate,pose};
}
