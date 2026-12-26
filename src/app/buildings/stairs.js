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
    if(s?.arrivals && !from)return false;
    if(!s || rat.vy>=0 || rat.y/TILE>s.front || rat.y/TILE<s.front-.061 ||
       to-from!==LANDING3.laneAt(s,rat.x/TILE,HERO3.active.body) || to===from)return false;
    const current=space.current.plan,flight=LANDING3.segment(current,s,to-from);
    if(!flight)return false;
    const room=CityRooms.acquire(space.current.building,to),{plan}=room;
    const shaft=s.arrivals?'arrivalStairs':'stairs';
    if(!LANDING3.segment(plan,s.arrivals?plan.arrivalFlight:plan.flight,from-to)||
       !BuildingDamage.aligned(current,plan,shaft)||
       !BuildingDamage.landing(current,shaft,to-from)||!BuildingDamage.landing(plan,shaft,from-to)){
      CityRooms.put(room);
      return false;
    }
    const cats=boarding(2.7);
    space.climb={...room,from,to,s:flight,cats,k:0};
    for(const c of cats)c.entry.travel=0;
    const group=prepareFloor(space.climb).group;
    const b=space.current.building;
    space.climb.residents=G.pursuit?WorldManager.previewCats(b,to,plan,()=>
      CITYCATS.preview(b,to,plan,space.climb.grid)):[];
    // 楼梯门楣的导视在出发层和到达层可能恰好贴住镜头，离开梯段后再显示。
    for(const layer of [group,space.current.built?.group]){
      if(layer?.userData.stairLabel)layer.userData.stairLabel.visible=false;
    }
    // 共享梯段只保留一份，两层共用出发层灯光，防止爬梯中重新编译着色器。
    overlapFlight(group,from,to,false);
    const previewName=to>from?'ci3:landing-preview':'ci3:lower-preview';
    space.climb.preview=space.current.built?.group?.getObjectByName(previewName);
    if(space.climb.preview)space.climb.preview.visible=false;
    for(const l of group.userData.lights||[])l.visible=false;
    const curGal=space.current.built?.group?.userData?.gallery;
    const dstGal=group.userData.gallery;
    space.climb.proxies=[];
    if(curGal){
      if(dstGal)dstGal.group.visible=false;
      for(const layer of [curGal.levels?.[to],curGal.slabs?.[to+1]]){
        if(layer && layer.visible){
          layer.visible=false;
          space.climb.proxies.push(layer);
        }
      }
    }
    if(!from && to>0){
      CBAY.setIndoor(b.id);
      CB3.setIndoor(b.id);
    }
    G.inBuilding.riding=true;
    rat.dashT=0;
    return true;
  }
  function leaveStairs(arrived){
    const t=space.climb;
    restoreStairs();
    if(!t.gallery)overlapFlight(t.built.group,t.from,t.to,true);
    const model=t.built.group.userData;
    if(model.stairLabel)model.stairLabel.visible=true;
    if(arrived){
      activate(t,{walk:true});
      AU.emit('floor',{from:t.from,to:t.to});
    }else{
      if(!t.from && t.to>0){CBAY.setIndoor(null);CB3.setIndoor(null);}
      CityRooms.put(t);
    }
    space.climb=null;space.climbLift=0;
    G.inBuilding.riding=false;
    disembark(t);
  }
  // 中庭的两段直梯共用八米水平行程。
  function galleryFlight(dt,input){
    const x=rat.x/TILE,z=rat.y/TILE,l=space.current.level;
    const {toe,top,offset,rail}=newBayGallery,center=newBayTree.x;
    const axis=center+Math.sign(x-center)*offset;
    const limit=rail-.055-HERO3.active.body.waist;
    if(!space.climb){
      if(l<2||l>4||Math.abs(x-axis)>limit||rat.jumpY>.04)return false;
      const up=z>=toe-.38&&z<=toe+.49&&input.y>0&&l<4;
      const down=z<=top+.38&&z>=top-.49&&input.y<0&&l>2;
      if(!up&&!down)return false;
      const to=l+(up?1:-1),room=CityRooms.acquire(space.current.building,to);
      if(!StructuralFalls.galleryOpen(space.current.building.id,l,to,axis)){
        CityRooms.put(room);
        return false;
      }
      const lower=Math.min(l,to),base=floorAt(lower)+(lower===2?.038:0);
      space.climb={...room,gallery:true,residents:[],proxies:[],s:null,from:l,to,axis,
        cats:[],k:0,base,rise:floorAt(lower+1)-base};
      // 透过梯口能同时看到另一层的落脚点。
      const destination=prepareFloor(space.climb).group;
      for(const light of destination.userData.lights||[])light.visible=false;
      rat.dashT=0;
      G.inBuilding.riding=true;
    }
    if(!space.climb.gallery)return false;
    const speed=(input.run?3.3:2.35)*dt/Math.max(1,Math.hypot(input.x,input.y));
    const next=z+input.y*speed;
    rat.x=clamp(x+input.x*speed,space.climb.axis-limit,space.climb.axis+limit)*TILE;
    rat.y=next*TILE;
    rat.vx=(rat.x-x*TILE)/dt;rat.vy=(next-z)*TILE/dt;
    const t=clamp((next-toe)/(top-toe),0,1);
    space.climb.k=space.climb.to>space.climb.from?t:1-t;
    space.climbLift=space.climb.base+space.climb.rise*t-floorAt(space.climb.from);
    if(next>=top&&input.y>0||next<=toe&&input.y<0)leaveStairs(space.climb.k>.5);
    return true;
  }
  function stepStairs(dx,dz){
    const {s,from,to}=space.climb;
    const p=LANDING3.walk(s,rat.x/TILE,rat.y/TILE,dx,dz,HERO3.active.body);
    rat.x=p.x*TILE;rat.y=p.z*TILE;
    const h=LANDING3.height(s,p.x,p.z);
    space.climb.k=to>from?h:1-h;
    space.climbLift=(floorAt(to)-floorAt(from))*space.climb.k;
    if(p.z>=s.front && dz>0)leaveStairs(space.climb.k>.5);
  }
  // 入口前的最后一步仍检查房间的墙、门和人物。将高速冲刺分段，不能从
  // 一侧穿过中间扶手，或一步冲过狭小楼梯口。松开方向就留在当前踏步。
  function moveVertical(dt,input){
    if(!space.current)return false;
    if(space.ride || CITYUI.isPickerOpen()){
      rat.vx=rat.vy=rat.dashT=0;
      return true;
    }
    if(space.current.plan.newBay&&dt>0&&galleryFlight(dt,input))return true;
    const s=flightAt(space.current.plan,rat.x/TILE,rat.y/TILE);
    if(!s)return false;
    if(space.climb){
      rat.dashT=0;
      const v=Math.hypot(input.x,input.y);
      const grade=rat.y/TILE>s.turn?Math.abs(floorAt(space.climb.to)-floorAt(space.climb.from))*.5/s.run:0;
      const speed=(input.run?3.35:2.17)*CFG.stairSpeedScale/Math.max(1,v);
      const dx=input.x*speed,dz=input.y*speed/Math.hypot(1,grade);
      rat.vx=dx*TILE;rat.vy=dz*TILE;
      if(!v)return true;
      const parts=Math.max(1,Math.ceil(Math.hypot(dx,dz)*dt/.043));
      for(let i=0;i<parts && space.climb;i++)stepStairs(dx*dt/parts,dz*dt/parts);
      return true;
    }
    const x=rat.x/TILE,z=rat.y/TILE,dx=rat.vx*dt/TILE,dz=rat.vy*dt/TILE;
    if(dz>=0 || z+dz>s.front+.014 || z<s.front-.061 || Math.abs(x-s.x)>s.half+Math.abs(dx))return false;
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.042));
    for(let i=0;i<steps;i++){
      const px=rat.x,pz=rat.y;
      CONTACT3.move(rat,dx*TILE/steps,dz*TILE/steps,11);
      if(rat.y/TILE>s.front || rat.y>=pz)continue;
      const lane=LANDING3.laneAt(s,rat.x/TILE,HERO3.active.body);
      if(!lane || !climbFloor(space.current.level+lane)){
        rat.x=px;rat.y=pz;
      }else stepStairs(0,0);
      break;
    }
    return true;
  }

  function updateClimb(dt){
    // 追击猫按路程追到同一踏步。玩家停下或折返时，猫也不会靠计时器换层。
    const {s,from,to,cats}=space.climb;
    const up=to>from,progress=LANDING3.progress(s,rat.x/TILE,rat.y/TILE);
    const length=2*(Math.hypot(s.run,Math.abs(floorAt(to)-floorAt(from))*.5)+s.mid+(s.turn-s.back)*.5);
    const first=LANDING3.onPath(s,up?0:1);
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
      follow(c,p.x*TILE,p.z*TILE,floorAt(Math.min(from,to)+p.fraction),dt);
    }
  }
  return {climbFloor,moveVertical,updateClimb};
}
