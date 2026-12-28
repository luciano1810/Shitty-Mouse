function cityStairs(space,passage,look,transfer){
  const {flightAt}=look;
  const {floorAt,boarding,disembark,follow}=passage;
  const {prepareFloor,activate,restoreStairs}=transfer;
  function overlapFlight(group,from,to,visible){
    const name=to>from?'ci3:stairs-down':'ci3:stairs-up';
    for(const suffix of ['',':arrivals']){
      const mesh=group.getObjectByName(name+suffix);
      if(mesh)mesh.visible=visible;
    }
  }
  function climbFloor(to){
    if(!space.current || space.ride || space.climb || !G.inBuilding || !space.current.building.floors[to])return false;
    const s=flightAt(space.current.plan,rat.x/TILE,rat.y/TILE),from=space.current.level;
    if(s?.arrivals && !s.axis && !s.frame && !from)return false;
    const pos=LANDING3.local(s,rat.x/TILE,rat.y/TILE);
    if(!s || LANDING3.localDelta(s,rat.vx,rat.vy).z>=0 || pos.z>s.front || pos.z<s.front-.061 ||
       to-from!==LANDING3.laneAt(s,pos.x,HERO3.active.body) || to===from)return false;
    const current=space.current.plan,flight=LANDING3.segment(current,s,to-from);
    if(!flight)return false;
    if(space.current.plan.museum&&WorldManager.concourse()?.peer===MuseumPlan.id)
      WorldManager.releaseConcourse();
    const room=CityRooms.acquire(space.current.building,to),{plan}=room;
    if(plan.skyline)LANDING3.selectLift(plan,s.arrivals?1:0);
    const shaft=s.arrivals?'arrivalStairs':'stairs';
    if(!LANDING3.segment(plan,s.arrivals?plan.arrivalFlight:plan.flight,from-to)||
       !BuildingDamage.aligned(current,plan,shaft)||
       !BuildingDamage.landing(current,shaft,to-from)||!BuildingDamage.landing(plan,shaft,from-to)){
      CityRooms.put(room);
      return false;
    }
    const cats=boarding(2.7);
    space.climb={...room,from,to,s:flight,cats,k:0,index:to>from?0:(flight.landings||1)-1};
    for(const c of cats)c.entry.travel=0;
    const group=prepareFloor(space.climb).group;
    const b=space.current.building;
    if(plan.lift)space.elevatorRig?.previewLanding(group);
    if(current.lift?.fixedLanding||current.hospital)WorldManager.refreshConcourse();
    space.climb.residents=G.pursuit?WorldManager.previewCats(b,to,plan,()=>
      CITYCATS.preview(b,to,plan,space.climb.grid)):[];
    // 楼梯门楣的导视在出发层和到达层可能恰好贴住镜头，离开梯段后再显示。
    if(!current.skyline&&!current.hospital&&!current.tvTower&&!current.policeStation&&!current.museum)for(const layer of [group,space.current.built?.group]){
      if(layer?.userData.stairLabel)layer.userData.stairLabel.visible=false;
    }
    // 共享梯段只保留一份，两层共用出发层灯光，防止爬梯中重新编译着色器。
    overlapFlight(group,from,to,false);
    const previewName=to>from?'ci3:landing-preview':'ci3:lower-preview';
    // 目标层包含整层的楼梯间。双翼共用层要同时撤下两侧同向的井壁预览。
    space.climb.proxies=[];
    space.current.built?.group?.traverse(node=>{
      if(node.name!==previewName||!node.visible)return;
      node.visible=false;
      space.climb.proxies.push(node);
    });
    // 电视塔各层都有实际门厅。转过平台时，目标层的灯和指示牌已经在原位。
    if(!current.skyline&&!current.hospital&&!current.tvTower&&!current.policeStation&&!current.planningHall)for(const l of group.userData.lights||[])l.visible=false;
    const curGal=space.current.built?.group?.userData?.gallery;
    const dstGal=group.userData.gallery;
    // 挑空厅平时有一层远景。两层都已挂载时，各自只显示本层，折返和到达均恢复。
    if(current.musicHall&&from&&to){
      for(const floor of [space.current.built.group,group]){
        const far=floor.userData.musicPeer;
        if(far?.visible){far.visible=false;space.climb.proxies.push(far);}
      }
    }
    if(curGal){
      if(dstGal)dstGal.group.visible=false;
      for(const layer of [curGal.levels?.[to],curGal.slabs?.[to+1]]){
        if(layer && layer.visible){
          layer.visible=false;
          space.climb.proxies.push(layer);
        }
      }
    }
    if(from===(b.streetLevel||0)){
      CBAY.setIndoor(b.id);
      CB3.setIndoor(b.id);
    }
    G.inBuilding.riding=true;
    return true;
  }
  function leaveStairs(arrived){
    const t=space.climb;
    space.elevatorRig?.previewLanding(null);
    restoreStairs();
    if(!t.gallery)overlapFlight(t.built.group,t.from,t.to,true);
    const model=t.built.group.userData;
    if(model.stairLabel)model.stairLabel.visible=true;
    if(arrived){
      // 目标层按绝对标高建立物品和角色。此时不能把走过的高度再加到新楼面一次。
      space.climbLift=0;space.climb=null;
      activate(t,{walk:true});
      AU.emit('floor',{from:t.from,to:t.to});
    }else{
      if(t.from===(t.building.streetLevel||0)){CBAY.setIndoor(null);CB3.setIndoor(null);}
      if(WorldManager.concourse()?.plan===t.plan)WorldManager.releaseConcourse();
      CityRooms.put(t);
    }
    space.climb=null;space.climbLift=0;
    G.inBuilding.riding=false;
    disembark(t);
  }
  // 直跑楼梯只约束横向净宽，脚下标高按沿梯段的实际位置取样。
  function enterGallery(x,z,dx,dz){
    const {level:l,plan,building}=space.current;
    const inset=.055+HERO3.active.body.waist;
    let g,to,base;
    if(plan.newBay){
      const {toe,top,offset,rail,steps}=newBayGallery,center=newBayTree.x;
      const axis=center+Math.sign(x-center)*offset;
      if(l<2||l>4||Math.abs(x-axis)>rail-inset)return false;
      const up=z>=toe-Math.max(.38,dz)&&z<=toe+.49&&dz>0&&l<4;
      const down=z<=top+Math.max(.38,-dz)&&z>=top-.49&&dz<0&&l>2;
      if(!up&&!down)return false;
      to=l+(up?1:-1);
      if(!StructuralFalls.galleryOpen(building.id,l,to,axis))return false;
      g=LANDING3.straight([axis,toe],[axis,top],rail,steps);
      base=floorAt(Math.min(l,to))+(Math.min(l,to)===2?.038:0);
    }else{
      for(const f of plan.galleryFlights){
        const up=l===f.lower,d=up?1:-1;
        const gap=up?-f.along(x,z):f.along(x,z)-f.run;
        const forward=d*(dx*f.dx+dz*f.dz);
        if(gap>Math.max(.22,forward)||gap<-.32||Math.abs(f.cross(x,z))>f.rail-inset)continue;
        if(forward<=Math.abs(dx*f.dz-dz*f.dx)*.4||!BuildingDamage.flightOpen(building.id,f))continue;
        g=f;to=up?(g.upper??l+1):g.lower;base=floorAt(g.lower)+.012;
        break;
      }
      if(!g)return false;
    }
    const room=CityRooms.acquire(building,to);
    space.climb={...room,gallery:g,residents:[],proxies:[],s:null,from:l,to,
      cats:[],k:0,base,rise:floorAt(Math.max(l,to))+(g.cut?.012:0)-base};
    const destination=prepareFloor(space.climb).group;
    if(room.plan.lift)space.elevatorRig?.previewLanding(destination);
    if(plan.lift?.fixedLanding)WorldManager.refreshConcourse();
    for(const light of destination.userData.lights||[])light.visible=false;
    G.inBuilding.riding=true;
    return true;
  }
  function stepGallery(dx,dz){
    const {gallery:g,from,to,base,rise}=space.climb;
    const edge=g.rail-.055-HERO3.active.body.waist;
    const x=rat.x/TILE+dx,z=rat.y/TILE+dz;
    const next=g.along(x,z),forward=dx*g.dx+dz*g.dz;
    const [u,v]=g.point(next,clamp(g.cross(x,z),-edge,edge));
    rat.x=u*TILE;rat.y=v*TILE;
    const t=clamp(next/g.run,0,1);
    space.climb.k=to>from?t:1-t;
    space.climbLift=base+rise*t-floorAt(from);
    if(next>=g.run&&forward>0||next<=0&&forward<0)leaveStairs(space.climb.k>.5);
  }
  function stepStairs(dx,dz){
    const {s,from,to}=space.climb;
    const a=LANDING3.local(s,rat.x/TILE,rat.y/TILE);
    const {x:u,z:v}=LANDING3.localDelta(s,dx,dz);
    const p=LANDING3.walk(s,a.x,a.z,u,v,HERO3.active.body,space.climb.index);
    const end=LANDING3.world(s,p.x,p.z);
    rat.x=end.x*TILE;rat.y=end.z*TILE;
    space.climb.index=p.index;
    const h=LANDING3.height(s,p.x,p.z,p.index);
    space.climb.k=to>from?h:1-h;
    space.climbLift=(floorAt(to)-floorAt(from))*space.climb.k;
    if(p.z>=s.front && v>0)leaveStairs(space.climb.k>.5);
  }
  function moveVertical(dt){
    if(!space.current||space.ride)return false;
    const {plan}=space.current;
    const x=rat.x/TILE,z=rat.y/TILE,dx=rat.vx*dt/TILE,dz=rat.vy*dt/TILE;
    if(!dx&&!dz)return !!space.climb;
    const s=flightAt(plan,x,z);
    const a=LANDING3.local(s,x,z),{x:across,z:forward}=LANDING3.localDelta(s,dx,dz);
    const approach=s&&forward<0&&a.z+forward<=s.front+.014&&a.z>=s.front-.061&&
      Math.abs(a.x-s.x)<=s.half+Math.abs(across);
    if(!space.climb&&!approach){
      if(!plan.newBay&&!plan.galleryFlights)return false;
      if(!enterGallery(x,z,dx,dz))return false;
    }

    return walkSurface(dx,dz,(du,dv)=>{
      if(space.climb?.gallery)return stepGallery(du,dv);
      if(space.climb)return stepStairs(du,dv);
      const px=rat.x,pz=rat.y;
      CONTACT3.move(rat,du*TILE,dv*TILE,11);
      const q=LANDING3.local(s,rat.x/TILE,rat.y/TILE);
      if(!approach||q.z>s.front||q.z>=LANDING3.local(s,px/TILE,pz/TILE).z)return;
      const lane=LANDING3.laneAt(s,q.x,HERO3.active.body);
      if(!lane||!climbFloor(space.current.level+lane)){
        rat.x=px;rat.y=pz;
        return false;
      }
      stepStairs(0,0);
    });
  }

  function updateClimb(dt){
    // 追击猫按路程追到同一踏步。玩家停下或折返时，猫也不会靠计时器换层。
    const {s,from,to,cats}=space.climb;
    const here=LANDING3.local(s,rat.x/TILE,rat.y/TILE);
    const up=to>from,progress=LANDING3.progress(s,here.x,here.z,space.climb.index);
    const count=s.landings||1;
    const length=2*count*(Math.hypot(s.run,s.rise*.5)+s.mid+(s.turn-s.back)*.5)+
      2*(count-1)*(s.mid+s.front-(s.toe??s.front));
    const start=LANDING3.onPath(s,up?0:1),first=LANDING3.world(s,start.x,start.z);
    for(const c of cats){
      const e=c.entry;
      const dist=Math.hypot(c.x-first.x*TILE,c.y-first.z*TILE);
      if(!e.travel && dist>1.5){
        const step=c.stun?0:Math.min(1,dt*c.def.speed/dist);
        follow(c,c.x+(first.x*TILE-c.x)*step,c.y+(first.z*TILE-c.y)*step,floorAt(from),dt);
        continue;
      }
      const pace=c.stun?0:c.def.speed*dt/(length*TILE);
      e.travel+=clamp((up?progress:1-progress)-e.travel,-pace,pace);
      const p=LANDING3.onPath(s,up?e.travel:1-e.travel);
      const dest=LANDING3.world(s,p.x,p.z);
      follow(c,dest.x*TILE,dest.z*TILE,floorAt(Math.min(from,to)+p.fraction),dt);
    }
  }
  return {climbFloor,moveVertical,updateClimb};
}
