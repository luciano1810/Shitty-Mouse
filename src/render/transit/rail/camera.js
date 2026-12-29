// 跟随站台标高、轿厢和列车转弯，退出观赏视角时保留当前朝向。
function railCamera({session,pos,inConcourse,inVestibule,liftAt,musicWall,streetEdge,nearestGate,elevatedTrain,contactFrame,city}){
  const {sideOf}=RailTrain;
  const {hubOf,lineOf}=city.stationIndex;
  // 在同一个第三人称镜头里进站、上下楼和乘车。只改变镜头臂长和俯角，
  // 不换观察层，不跳去驾驶室。轿厢与车厢的位移原样传给相机。
  function frame(cam,dt,rig,toast){
    if(!cam)return;
    const s=session.active,now=cam.position;
    if(!s){
      if(session.previousView){
        const out=session.previousView;
        out.time+=dt;
        const t=clamp(out.time/.23,0,1);
        if(out.branch){
          // 出口交接时沿用上帧的相对构图。角色继续向前走，相机不滞留在门内。
          // 街面跟拍已做过防穿墙，不能把镜头插值回实心井壁背后。
          const x=rat.x/TILE,z=rat.y/TILE,range=Math.hypot(now.x-x,now.z-z);
          const scale=range>.001?1-Math.max(0,1-out.range/range)*(1-t)**2:1;
          now.x=x+(now.x-x)*scale;now.z=z+(now.z-z)*scale;
          now.y=CityMath.lerp(now.y,out.pos.y,(1-t)**2);
        }else now.lerp(out.pos,(1-t)**2);
        cam.quaternion.slerp(out.q,(1-t)**2);
        if(t>=1)session.previousView=null;
      }
      return;
    }
    const fx=Math.sin(rig.yaw),fz=Math.cos(rig.yaw);
    const x=rat.x/TILE,z=rat.y/TILE,hub=s.entry||hubOf(s.st);
    const mode=s.bayOrigin||s.mode;
    const flight=mode==='flight',stair=flight||mode==='stairs';
    const concourse=inConcourse(s);
    const lift=mode==='lift'||mode==='choose';
    const cab=lift||mode==='lobby'?liftAt(s):null;
    // 折返后的最后一级以所到层为准。直梯开门期间楼层取自实际轿厢。
    const floor=cab?cab.level:flight&&Math.sign(s.a)!==s.first?s.other:s.level;
    const corridor=s.entry&&floor===0;
    const landing=flight||!!cab||mode==='lobby'&&(!concourse&&!corridor||Math.abs(s.a)<2&&s.b> -1.75&&s.b<8.4);
    // 站厅、车厢、道床和检修梯沿用同一帧的俯仰、缩放和跳跃高度。
    const walk=rig.walkFrame();
    let rise=0,range=walk.range;
    let frame=contactFrame(),adjacent=null;
    if(corridor){
      frame??={space:hub.space,u:x,v:z,c:1,s:0};
      const [gx,gz]=hub.route[0];
      if(Math.hypot(x-gx,z-gz)<range+StationEntry.jinghu[hub.branch].half+.35)
        adjacent={space:s.st.hallSpace,...StationEntry.hallLocal(s.st,lineOf(s.st),x,z)};
    }
    // 只为实际穿过敞开边界的镜头放宽约束，立柱和售货机仍按站厅实体避让。
    const opening=hub?.id==='west'&&!hub._entryRuined&&!s.st._ruined&&!BuildingDamage.ruined(hub.buildingId)&&
      (mode==='hall'||mode==='lobby'&&hub.accessLevels[s.level]?.id===s.st.id)&&
      StationEntry.openingView(s.st.id,x,z,fx,fz,range+.25);
    const arcade=opening?.gate;
    const near=(a,v,low,high)=>{
      if(v>1e-4)range=Math.min(range,(high-a)/v);
      if(v<-1e-4)range=Math.min(range,(low-a)/v);
    };
    if(mode==='train'&&s.scenic){
      const t=s.train;
      if(!elevatedTrain(t)){
        s.scenic=null;
        toast('列车驶入地下隧道，已返回车厢视角','info',3);
      }else{
        const front=t.dir||1,midCar=t.cars[1],leadCar=t.cars[front>0?0:2]||midCar;
        const focusX=midCar.position.x*.62+leadCar.position.x*.38;
        const focusY=midCar.position.y*.62+leadCar.position.y*.38+1.65;
        const focusZ=midCar.position.z*.62+leadCar.position.z*.38;
        const dist=clamp(9.5+(rig.dist||3.2)*2.8,11.5,28);
        const spitch=clamp(rig.pitch??.26,-.08,.92);
        const horiz=dist*Math.cos(spitch),vert=dist*Math.sin(spitch)+1.5;
        const tx=focusX+fx*horiz,ty=focusY+vert,tz=focusZ+fz*horiz;
        if(!session.previousView){
          session.previousView={pos:now.clone(),q:cam.quaternion.clone(),range:dist,height:vert,time:0};
        }
        const view=session.previousView;
        s.scenic.blend=Math.min(1,(s.scenic.blend||0)+dt*3.2);
        const b=s.scenic.blend,smooth=b*b*(3-2*b);
        if(smooth<1){
          const startX=x+fx*1.2,startY=s.y+.95,startZ=z+fz*1.2;
          now.set(startX+(tx-startX)*smooth,startY+(ty-startY)*smooth,startZ+(tz-startZ)*smooth);
        }else{
          now.set(tx,ty,tz);
        }
        cam.lookAt(focusX,focusY,focusZ);
        view.scenic=true;
        view.pos.copy(now);view.q.copy(cam.quaternion);view.time=0;
        return;
      }
    }
    if(session.previousView)session.previousView.scenic=false;
    if(mode==='train'){
      const c=Math.cos(s.tangent),d=Math.sin(s.tangent),t=s.train;
      const n=fz*c-fx*d;
      const along=s.priority?nearestGate(s.along)+s.priority.x:s.along;
      const cross=s.priority?s.priority.z:s.cross;
      near(along,fx*c+fz*d,-10.38,10.38);
      const intoDoor=!s.priority && t.open && n*sideOf(t)>0 && Math.abs(along-nearestGate(along))<.54;
      if(!intoDoor)near(cross,n,-.896,.896);
    }else if(mode==='track'||mode==='trackSteps'){
      const onSteps=mode==='trackSteps';
      const p=onSteps?pos(s.st,s.u,s.v,0):s.track.at(s.mileage);
      const dv=fz*p.dx-fx*p.dz;
      const v=onSteps?s.v:s.offset;
      const cut=!onSteps&&s.track.cut;
      const inCut=cut&&s.mileage>=s.track.portal&&s.mileage<cut.end;
      const clear=inCut&&s.y+rat.jumpY<0?cut.half-.10:(p.y<0?3.32:5.26)+(onSteps?0:RailSection.spread(s.track,s.mileage));
      if(onSteps)near(v,dv,-7.46,7.46);
      else near(v,dv,-clear,clear);
    }else if(lift||mode==='lobby'||mode==='flight'){
      const f=hub.facing,da=f.x*fx+f.z*fz,db=(f.x*fz-f.z*fx)*hub.stairSide;
      // 平层和楼梯口共用视线。第一阶两侧可以看进梯段，不能隔着扶手或轿厢拍摄。
      const {bottom,turn,outer,wanxinli:{redNorth}}=StationEntry;
      if(s.entry&&hub.accessLevels[floor].id==='street'){
        if(hub.branch==='music')range=musicWall(x,z,fx,fz,range,.11);
        // 街面将两座井道作为实体。朝门外走时让机位提前退出轿厢，反向同理。
        if(da<-.001&&s.a>1.5){
          const t=(s.a-1.5)/-da;
          const gap=1.61-Math.abs(s.b+db*t);
          const weight=CityMath.smooth01(gap/.21)*CityMath.smooth01(1-(streetEdge(hub)-s.a)/.96);
          range=CityMath.lerp(range,Math.min(t,range),weight);
        }
      }
      // 门缝按两片门的实际退让量展开。切换选层、运行、开门均保留玩家原有镜头。
      if(cab){
        const face=cab.faces[floor];
        if(face*da>.001){
          const t=(1.12-face*s.a)/(face*da);
          const gap=cab.open*.997-Math.abs(s.b+db*t)-.12;
          range=Math.min(range,t+range*CityMath.smooth01(gap/.42));
        }
      }
      // 角色仍在连桥时，镜头可以越过同高的站厅边线，继续检测厅内实物。
      let hallBeyond=false;
      if(mode==='lobby'&&s.st.id==='west'&&hub.accessLevels[s.level]?.id==='west'&&
          fz>0&&z+fz*range>=redNorth.z){
        const cross=x+fx*(redNorth.z-z)/fz;
        hallBeyond=cross>=redNorth.x0&&cross<redNorth.bridgeEnd;
        if(hallBeyond)
          frame={space:s.st.hallSpace,...StationEntry.hallLocal(s.st,lineOf(s.st),x,z)};
      }
      for(let t=.055;t<=range;t+=.055){
        const a=s.a+da*t,b=s.b+db*t;
        if(s.entry&&flight&&b>=bottom&&Math.abs(a)>1.39){range=t-.043;break;}
        // 长廊与梯前平台的交界允许视线连续穿过。斜墙按实际旋转后的接触面裁切。
        if(corridor&&(Math.abs(a)>4.02||b< -1.41||b>bottom&&Math.abs(a)>1.48))continue;
        if(s.entry&&hub.accessLevels[floor]?.venue&&a>1.66&&b>-.99&&b<2.71)continue;
        // 帆影汇北翼允许从梯井背面绕行，也可隔着敞开的边界望进商场。
        if(concourse && z+fz*t>=session.marina.z && Math.abs(x+fx*t-session.marina.x)<session.marina.clear && session.marina.open())continue;
        if(hallBeyond&&z+fz*t>=redNorth.z)break;
        if(arcade&&t>=opening.at){
          range=Math.min(range,opening.at+2.51*opening.extra);
          continue;
        }
        if(b>=bottom-.065 && Math.abs(a)<1.46 && (!concourse||b<=outer+.18)){
          const to=floor+Math.sign(a);
          if(b>outer-.18 || b<turn+.13 && Math.abs(a)<.145 || !flight && !hub.accessLevels[to]){
            range=t-.043;break;
          }
          if(!flight && b>bottom){
            const grade=.5*(hub.accessLevels[to].y-hub.accessLevels[floor].y)/(turn-bottom);
            rise=Math.max(rise,grade*(b-bottom));
          }
        }else if(flight&&!s.entry?Math.abs(a)>1.39 || b<1.60:!inVestibule(s,a,b,true,floor)){
          range=t-.043;break;
        }
      }
      if(flight){
        if(!s.entry){
          near(s.a,da,-1.39,1.39);
          near(s.b,db,1.60,outer-.18);
        }
        const span=clamp(s.b+db*range,bottom,turn)-clamp(s.b,bottom,turn);
        rise=Math.max(0,span*s.grade);
      }
    }else{
      const aim=lineOf(s.st).at(s.st.s+s.u);
      const du=fx*aim.dx+fz*aim.dz,dv=fz*aim.dx-fx*aim.dz;
      if(mode==='hall'){
        const aisle=s.st.id==='central-b'&&s.u>13&&Math.abs(rat.x/TILE-newBayMarketSteps.x)<1.65;
        // 沿镜头射线计算门柱余量。站墙与门槛之间也能回望商场。
        const door=s.st.id==='central'&&!BuildingDamage.ruined('xinwancheng')&&
          StationEntry.openingView(s.st.id,x,z,fx,fz,range+.45,1,.12);
        const {greenNorth,greenWest,redNorth}=StationEntry.wanxinli;
        let west=0,north=0;
        if(s.st.branches){
          const {stadium:w,music:n}=StationEntry.jinghu;
          for(const [gate,entry,from,dir,across,slope] of [[w,s.st.branches.stadium,s.u,du,s.v,dv],[n,s.st.branches.music,s.v,dv,s.u,du]]){
            if(dir>=-.0001||entry._entryRuined)continue;
            const t=Math.max(0,(gate.at-from)/dir);
            const d=across+t*slope;
            const gap=Math.min(d-gate.lo,gate.hi-d);
            if(t>range+.4||gap<=.09)continue;
            const extra=(range+.4)*CityMath.smooth01((gap-.09)/.22);
            adjacent={space:entry.space,u:x,v:z,c:1,s:0};
            if(gate===w)west=extra;
            else north=extra;
          }
        }
        near(s.u,du,s.st.hallLeft+(.18-(arcade===greenNorth?2.78*opening.extra:west)),aisle?s.st.hallRight+9:s.st.hallRight+.31);
        const south=door?Math.max(0,s.v+dv*range-7.55)*door.extra:arcade===greenWest?2.75*opening.extra:0;
        near(s.v,dv,aisle?s.st.x-newBayMarketSteps.x-1.42:-7.55-(arcade===redNorth?2.75*opening.extra:north),
          aisle?s.st.x-newBayMarketSteps.x+1.42:7.55+south);
      }else if(mode==='platform'){
        const link=s.dir>0 && s.st.terminalLink;
        const splay=link && (s.v>7.54 || dv>.01 && Math.abs(s.u+du*(7.54-s.v)/dv)<1.44);
        if(s.st.island)near(s.v,dv,-3.52,3.52);
        else near(s.dir*s.v,s.dir*dv,2.54,splay?link.end-.07:7.54);
      }else{
        if(s.st.island)near(s.v,dv,-1.2,1.2);
        else near(s.v*s.dir,dv*s.dir,4.9,7.38);
      }
    }
    const arm=clamp(range,Math.min(walk.range,landing?.055:.18),walk.range);
    const hero=HERO3.active,origin=hero.body.height*.79;
    const seatLift=frame?.lift||0;
    let desired=hero.eye+(walk.height-hero.eye)*arm/walk.range;
    if((s.entry||cab)&&!flight){
      // 轿门过梁与通道顶板不等高，高俯角时保留门楣净空。
      const atDoor=CityMath.smooth01((2.40-Math.max(Math.abs(s.a),Math.abs(s.b)))/.86);
      desired=clamp(desired,.14,2.88-.72*atDoor);
    }
    if(mode==='train')desired=Math.min(desired,1.92-seatLift);
    // 先按未平滑的理想臂长求确定性碰撞目标，再做阻尼，避免角落/座椅上射线斜率随收近回弹抽搐。
    let targetRange=arm,targetHeight=desired,targetAim=hero.eye+(walk.aim-hero.eye)*arm/walk.range;
    // 过门前后都按实际射线同时检测两侧实物。站厅是轨道坐标，通道是世界坐标。
    const pad=ScreenProjection.lensRadius(cam);
    const framePad=mode==='platform'?Math.min(pad,hero.body.height*.19):pad;
    const limit=(p,d,h)=>p.space.limit(p.u,p.v,(fx*p.c+fz*p.s)*d,(fz*p.c-fx*p.s)*d,h+seatLift,origin+seatLift,framePad);
    const clip=(d,h)=>adjacent?Math.min(limit(frame,d,h),limit(adjacent,d,h)):limit(frame,d,h);
    if(frame){
      const {c,s:sn,u,v,space}=frame;
      // 在长椅或低踏板下收低视点。镜头起点的余量不能超过头顶的净空。
      if(!seatLift && space.blocked(u,v,hero.body.waist,Math.max(.49,targetAim))){
        targetHeight=hero.body.height+.032;targetAim=hero.body.height*.56;
      }
      let f=clip(targetRange,targetHeight);
      // 楼梯底部优先降低镜头再缩短跟随距离，避免钻进梯下或转身时镜头贴到后脑。
      if(mode==='platform' && f<1){
        const originS=origin+seatLift,dx=(fx*c+fz*sn)*targetRange,dz=(fz*c-fx*sn)*targetRange;
        const reach=space.limit(u,v,dx,dz,originS,originS,framePad);
        if(reach>f+.025){
          let low=origin,high=targetHeight;
          for(let i=0;i<6;i++){
            const mid=(low+high)/2;
            if(space.limit(u,v,dx*reach,dz*reach,mid+seatLift,originS,framePad)<.999)high=mid;
            else low=mid;
          }
          f=reach;targetHeight=low;
        }else targetHeight=origin+(targetHeight-origin)*f;
        targetAim=Math.min(targetAim,targetHeight*.85);
      }else if(f<1)targetHeight=origin+(targetHeight-origin)*f;
      targetRange=Math.max(.055,Math.min(arm,targetRange*f));
    }
    // 只有真正看向上坡或站在梯段上时才需要踏步净空。平地贴墙时逐渐抬高。
    const clearance=rise+.76*CityMath.smooth01(rise/.38);
    if(landing){
      const close=CityMath.smooth01((1.05-arm)/.8);
      targetHeight=Math.max(clearance,CityMath.lerp(targetHeight,Math.max(1.04,targetHeight),close));
      targetAim=CityMath.lerp(targetAim,hero.body.height*.72,close);
    }
    const view=session.previousView??={pos:now.clone(),q:cam.quaternion.clone(),time:0};
    if(view.range==null){
      view.range=clamp(Math.hypot(view.pos.x-x,view.pos.z-z),.055,3);
      view.height=clamp(view.pos.y-s.y,.11,2.50);
      view.aim=targetAim;
    }
    const kIn=1-Math.exp(-28*dt),kOut=1-Math.exp(-14*dt);
    view.range=clamp(view.range+(targetRange-view.range)*(targetRange<view.range?kIn:kOut),.055,stair||landing?arm:arm+.22);
    view.height+=(targetHeight-view.height)*(targetHeight<view.height?kIn:kOut);
    const curAim=view.aim??targetAim;
    view.aim=curAim+(targetAim-curAim)*(targetAim<curAim?kIn:kOut);
    let renderRange=Math.min(arm,view.range),elevation=view.height,aim=view.aim;
    // 末帧只保护渲染位姿不穿墙，不回写 view.range，避免形成反馈震荡。
    if(frame){
      const safe=clip(renderRange,elevation);
      if(safe<1){
        renderRange=Math.max(.055,renderRange*safe);
        elevation=origin+(elevation-origin)*safe;
      }
    }
    const base=flight?s.plane:s.y;
    if(landing&&!frame)elevation=Math.max(elevation,clearance);
    // 阻尼和上坡抬升后再检验镜头近裁面。仅缩短实际视线，不改玩家的偏航或俯仰输入。
    if(hub?._wellSpace&&(flight||lift||mode==='lobby')){
      const f=hub.facing,da=fx*f.x+fz*f.z,db=(fz*f.x-fx*f.z)*hub.stairSide;
      const eye=origin+Math.max(0,s.y-base);
      const safe=hub._wellSpace.limit(s.a,s.b,da*renderRange,db*renderRange,base+elevation,base+eye,pad);
      renderRange*=safe;
      elevation=eye+(elevation-eye)*safe;
      aim=eye+(aim-eye)*safe;
    }
    now.set(x+fx*renderRange,base+elevation,z+fz*renderRange);
    const ahead=walk.ahead*renderRange/walk.range;
    cam.lookAt(x-fx*ahead,base+aim,z-fz*ahead);
    view.pos.copy(now);view.q.copy(cam.quaternion);view.time=0;view.branch=!!s.entry||!!hub?._wellSpace;
  }
  return {frame};
}
