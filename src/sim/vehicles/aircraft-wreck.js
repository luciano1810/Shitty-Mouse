// 世界坐标用于角色与碰撞。碎片和廊桥只在事故局部坐标中运动。
// 主残骸按 90 Hz 子步积分，旋转与支撑面查询由实例的姿态接口提供。
function aircraftWreckMotion(pose,bounce){
  const vec=(x,y,z)=>({x,y,z});
  function toWorld(a,v){
    const o=a.origin;
    return {x:o.x+a.c*v.x+a.s*v.z,y:o.y+v.y,z:o.z-a.s*v.x+a.c*v.z,base:o.y,scope:'street'};
  }
  function throwFragments(a,n,craterZ){
    let seed=(Math.abs(a.origin.x*391+a.origin.z*261)|0)+1;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    a.debris.length=0;
    for(let i=0;i<n;i++){
      const stone=i%4===0,kind=stone?2:i%3===1?1:0;
      const t=i*2.399+rand()*.6,dx=Math.cos(t),dz=Math.sin(t),launch=rand();
      const big=!stone&&i%7===1;
      const len=stone?.24+rand()*.79:big?1.6+rand()*1.44:.42+rand()*1.13;
      const v=5+rand()*9+(big?2:0);
      const pos=vec(dx*(stone?3.7:1.36),stone?.33:.65+rand()*2.2,
        stone?dz*4+craterZ:rand()*25-10.8);
      const velocity=vec(dx*v,3.9+launch*11.48,dz*v-a.distance*.49);
      const scale=kind===0?vec(len,.27*len,len*(.45+rand()*.4)):
        kind===1?vec(len,.141,.17):vec(len,len*(.37+rand()*.45),len*.82);
      a.debris.push({kind,pos,velocity,scale,tint:rand(),
        roll:rand()*Math.PI,spin:4+rand()*9,yaw:t,age:-(i%5)*.071-rand()*.18,bounces:0,
        hot:!stone&&i%3===0&&launch>.34,ground:.035+scale.y*.46});
    }
  }
  function contact(a,p){
    if(!p.contact)return;
    const world=toWorld(a,p.position);
    const yaw=a.yaw+pose.heading(p);
    if(p.owner._hidden&&!G.inBuilding&&!G.floor&&!a.moving){
      // Do not cage a surviving player under a slab as it settles.
      const x=rat.x/TILE-world.x,z=rat.y/TILE-world.z,c=Math.cos(yaw),s=Math.sin(yaw);
      if(Math.abs(c*x-s*z)<p.d.box[0]/2+.49&&Math.abs(s*x+c*z)<p.d.box[1]/2+.49)return;
    }
    p.owner._hidden=false;
    world.y=a.origin.y+p.d.box[2]*.51;
    p.contact(world,yaw);
  }
  function integrate(a,p,dt,slide){
    if(p.sleep){
      if(p.owner._hidden&&p.contact)contact(a,p);
      return;
    }
    const {d,v,spin,position:at}=p;
    at.x+=v.x*dt;at.z+=v.z*dt-slide*d.drift;
    v.y-=9.81*dt;at.y+=v.y*dt;
    const normal=pose.rotate(p,dt);
    let base=0;
    for(const pt of d.support)base=Math.max(base,-(normal.x*pt.x+normal.y*pt.y+normal.z*pt.z));
    if(at.y<=base+.02){
      at.y=base+.02;
      if(v.y< -1.6){
        if(p.bounces++===0){
          // A long wing settles on the skin rather than balancing on its tip.
          pose.settle(p);
          bounce(a,toWorld(a,at),d.box);
        }
        v.y=-v.y*(d.box?.2:.31);
        v.x*=.54;v.z*=.54;spin.x*=.47;spin.y*=.47;spin.z*=.47;
      }else if(v.y<=0){
        v.y=0;
        const drag=Math.exp(-dt*5);
        v.x*=drag;v.z*=drag;spin.x*=drag;spin.y*=drag;spin.z*=drag;
      }
      if(a.age>2.67&&v.x*v.x+v.y*v.y+v.z*v.z<.012&&spin.x*spin.x+spin.y*spin.y+spin.z*spin.z<.02){
        p.sleep=true;contact(a,p);
      }
    }
  }
  function advanceDebris(a,dt){
    for(const p of a.debris){
      if(p.sleep)continue;
      p.age+=dt;
      if(p.age<0)continue;
      const {pos,velocity:v}=p;
      v.y-=9.81*dt;
      const drag=Math.exp(-dt*.26);
      v.x*=drag;v.z*=drag;
      pos.x+=v.x*dt;pos.y+=v.y*dt;pos.z+=v.z*dt;
      p.roll+=p.spin*dt;
      if(pos.y<=p.ground&&v.y<=0){
        pos.y=p.ground;
        v.y*=-.32;v.x*=.55;v.z*=.55;p.spin*=.41;
        if(++p.bounces>=3||v.y<.74){p.roll=0;p.sleep=true;}
      }
    }
  }
  function step(a,dt){
    a.age+=dt;
    const k=Math.min(1,a.age/a.skid),slide=a.distance*k*(2-k);
    for(const p of a.pieces)integrate(a,p,dt,slide-a.lastSlide);
    a.lastSlide=slide;
    for(const b of a.bridge){
      if(b.bounces>=2)continue;
      b.vy-=9.81*dt;b.position.y+=b.vy*dt;
      b.rotation.z+=dt*.47;b.rotation.y+=dt*.13;
      if(b.position.y<1.33){b.position.y=1.33;b.vy*=-.22;b.bounces++;}
    }
    advanceDebris(a,dt);
  }
  function advance(a,dt,visible){
    if(a.rest){
      a.age+=dt;
      if(visible)for(const p of a.pieces)if(p.contact&&p.owner._hidden)contact(a,p);
      return false;
    }
    for(let remaining=dt;remaining>1e-7;remaining-=1/90)step(a,Math.min(remaining,1/90));
    if(a.age>5.65){
      a.rest=true;
      for(const p of a.pieces){p.sleep=true;contact(a,p);}
      for(const p of a.debris){p.sleep=true;p.roll=0;p.pos.y=p.ground;}
    }
    return true;
  }
  return {toWorld,throwFragments,advance};
}
