// 跟随站台标高、轿厢和列车转弯，退出观赏视角时保留当前朝向。
function railCamera({session,pos,inConcourse,inVestibule,nearestGate,elevatedTrain,contactFrame,city}){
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
        now.lerp(out.pos,(1-t)**2);
        cam.quaternion.slerp(out.q,(1-t)**2);
        if(t>=1)session.previousView=null;
      }
      return;
    }
    const fx=Math.sin(rig.yaw),fz=Math.cos(rig.yaw);
    const x=rat.x/TILE,z=rat.y/TILE,hub=hubOf(s.st);
    const flight=s.mode==='flight',stair=flight||s.mode==='stairs';
    const concourse=inConcourse(s);
    const landing=flight || s.mode==='lobby' && (!concourse || Math.abs(s.a)<2 && s.b> -1.75 && s.b<8.4);
    let rise=0,range=stair?clamp(rig.dist*.53,1.25,2.05):2.51;
    const pitch=stair?clamp(rig.pitch+.17,.55,1.05):clamp(rig.pitch,.22,.87);
    const near=(a,v,low,high)=>{
      if(v>1e-4)range=Math.min(range,(high-a)/v);
      if(v<-1e-4)range=Math.min(range,(low-a)/v);
    };
    if(s.mode==='train'&&s.scenic){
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
        s.scenic.blend=dt>0?Math.min(1,(s.scenic.blend||0)+dt*3.2):1;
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
    if(s.mode==='train'){
      const c=Math.cos(s.tangent),d=Math.sin(s.tangent),t=s.train;
      const n=fz*c-fx*d;
      const along=s.priority?nearestGate(s.along)+s.priority.x:s.along;
      const cross=s.priority?s.priority.z:s.cross;
      range=1.65;
      near(along,fx*c+fz*d,-10.38,10.38);
      const intoDoor=!s.priority && t.open && n*sideOf(t)>0 && Math.abs(along-nearestGate(along))<.54;
      if(!intoDoor)near(cross,n,-.896,.896);
    }else if(s.mode==='track'||s.mode==='trackSteps'){
      const onSteps=s.mode==='trackSteps';
      const p=onSteps?pos(s.st,s.u,s.v,0):s.track.at(s.mileage);
      const dv=fz*p.dx-fx*p.dz;
      const v=onSteps?s.v:s.offset;
      const clear=(p.y<0?3.32:5.26)+(onSteps?0:RailSection.spread(s.track,s.mileage));
      if(onSteps)near(v,dv,-7.46,7.46);
      else near(v,dv,-clear,clear);
    }else if(s.bayOrigin){
      const {a,b}=city.entryLocal(session.bayCab.hub,x,z);
      near(a,-fx,-1.13,1.13);near(b,-fz,-1.12,1.12);
    }else if(s.mode==='lift'||s.mode==='choose'||s.mode==='lobby'||s.mode==='flight'){
      const f=hub.facing,da=f.x*fx+f.z*fz,db=(f.x*fz-f.z*fx)*hub.stairSide;
      if(s.mode==='lift'||s.mode==='choose'){
        near(s.a,da,-1.13,1.13);near(s.b,db,-1.12,1.12);
      }else{
        // 平层和楼梯口共用视线。第一阶两侧可以看进梯段，不能隔着扶手或轿厢拍摄。
        const {bottom,turn,outer}=StationEntry;
        for(let t=.055;t<=range;t+=.055){
          const a=s.a+da*t,b=s.b+db*t;
          // 帆影汇北翼允许从梯井背面绕行，也可隔着敞开的边界望进商场。
          if(concourse && z+fz*t>=session.marina.z && Math.abs(x+fx*t-session.marina.x)<session.marina.clear && session.marina.open())continue;
          if(b>=bottom-.065 && Math.abs(a)<1.46 && (!concourse||b<=outer+.18)){
            const to=s.level+Math.sign(a);
            if(b>outer-.18 || b<turn+.13 && Math.abs(a)<.145 || !flight && !hub.accessLevels[to]){
              range=t-.043;break;
            }
            if(!flight && b>bottom){
              const grade=.5*(hub.accessLevels[to].y-hub.accessLevels[s.level].y)/(turn-bottom);
              rise=Math.max(rise,grade*(b-bottom));
            }
          }else if(flight?Math.abs(a)>1.39 || b<1.60:!inVestibule(s,a,b)){
            range=t-.043;break;
          }
        }
        if(flight){
          near(s.a,da,-1.39,1.39);
          near(s.b,db,1.60,outer-.18);
          const span=clamp(s.b+db*range,bottom,turn)-clamp(s.b,bottom,turn);
          rise=Math.max(0,span*s.grade);
        }
      }
    }else{
      const aim=lineOf(s.st).at(s.st.s+s.u);
      const du=fx*aim.dx+fz*aim.dz,dv=fz*aim.dx-fx*aim.dz;
      if(s.mode==='hall'){
        const aisle=s.st.id==='central-b'&&s.u>13&&Math.abs(rat.x/TILE-newBayMarketSteps.x)<1.65;
        const door=s.st.id==='central'&&Math.abs(rat.x/TILE-newBayTree.x)<1.8;
        near(s.u,du,s.st.hallLeft+.18,aisle?s.st.hallRight+9:s.st.hallRight+.31);
        near(s.v,dv,aisle?s.st.x-newBayMarketSteps.x-1.42:-7.55,aisle?s.st.x-newBayMarketSteps.x+1.42:door?10:7.55);
      }else if(s.mode==='platform'){
        const link=s.dir>0 && s.st.terminalLink;
        const splay=link && (s.v>7.54 || dv>.01 && Math.abs(s.u+du*(7.54-s.v)/dv)<1.44);
        if(s.st.island)near(s.v,dv,-3.52,3.52);
        else near(s.dir*s.v,s.dir*dv,2.54,splay?link.end-.07:7.54);
      }else{
        if(s.st.island)near(s.v,dv,-1.2,1.2);
        else near(s.v*s.dir,dv*s.dir,4.9,7.38);
      }
    }
    const arm=clamp(range,landing?.055:.18,2.56);
    const hero=HERO3.active,origin=hero.body.height*.79;
    const frame=contactFrame();
    const seatLift=frame?.lift||0;
    let desired=stair?clamp(.39+arm*Math.tan(pitch),1.34,1.85):
      .39+clamp(Math.max(.65,arm)*Math.tan(pitch),landing?.69:.38,1.49);
    if(s.mode==='train')desired=Math.min(desired,1.92-seatLift);
    // 先按未平滑的理想臂长求确定性碰撞目标，再做阻尼，避免角落/座椅上射线斜率随收近回弹抽搐。
    let targetRange=arm,targetHeight=desired,targetAim=hero.eye+.145;
    let frameDu=0,frameDv=0,framePad=.061;
    if(frame){
      const {c,s:sn,u,v,space}=frame;
      frameDu=fx*c+fz*sn;frameDv=fz*c-fx*sn;
      // 在长椅或低踏板下收低视点。镜头起点的余量不能超过头顶的净空。
      if(!seatLift && space.blocked(u,v,hero.body.waist,Math.max(.49,targetAim))){
        targetHeight=hero.body.height+.032;targetAim=hero.body.height*.56;
      }
      framePad=s.mode==='platform'?Math.min(.061,hero.body.height*.19):.061;
      const originS=origin+seatLift,dx=frameDu*targetRange,dz=frameDv*targetRange;
      let f=space.limit(u,v,dx,dz,targetHeight+seatLift,originS,framePad);
      // 楼梯底部优先降低镜头再缩短跟随距离，避免钻进梯下或转身时镜头贴到后脑。
      if(s.mode==='platform' && f<1){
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
    if(landing){
      // 回望上坡时给最近的踏步前缘留净空。贴墙、折返时让角色留在取景中心。
      targetHeight=Math.max(targetHeight,.76+rise,1.04);
      targetAim=hero.body.height*.72;
    }
    if(!session.previousView){
      session.previousView={pos:now.clone(),q:cam.quaternion.clone(),range:clamp(Math.hypot(now.x-x,now.z-z),.2,3),
        height:clamp(now.y-s.y,.42,2.16),aim:targetAim,time:0};
    }
    const view=session.previousView;
    const kIn=1-Math.exp(-28*dt),kOut=1-Math.exp(-14*dt);
    view.range=clamp(view.range+(targetRange-view.range)*(targetRange<view.range?kIn:kOut),.055,stair||landing?arm:arm+.22);
    view.height+=(targetHeight-view.height)*(targetHeight<view.height?kIn:kOut);
    const curAim=view.aim??targetAim;
    view.aim=curAim+(targetAim-curAim)*(targetAim<curAim?kIn:kOut);
    let renderRange=Math.min(arm,view.range),elevation=view.height,aim=view.aim;
    // 末帧只保护渲染位姿不穿墙，不回写 view.range，避免形成反馈震荡。
    if(frame){
      const {u,v,space}=frame;
      const originS=origin+seatLift;
      const safe=space.limit(u,v,frameDu*renderRange,frameDv*renderRange,elevation+seatLift,originS,framePad);
      if(safe<1){
        renderRange=Math.max(.055,renderRange*safe);
        elevation=origin+(elevation-origin)*safe;
      }
    }
    const base=flight?s.plane:s.y;
    if(landing){
      elevation=Math.max(elevation,.76+rise,1.04);
      aim=hero.body.height*.72;
    }
    now.set(x+fx*renderRange,base+elevation,z+fz*renderRange);
    const ahead=landing?Math.min(.29,renderRange*.17):stair?Math.min(.34,.09+renderRange*.18):.48;
    cam.lookAt(x-fx*ahead,base+aim,z-fz*ahead);
    view.pos.copy(now);view.q.copy(cam.quaternion);view.time=0;
  }
  return {frame};
}
