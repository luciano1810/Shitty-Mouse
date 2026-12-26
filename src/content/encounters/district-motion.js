function districtMotion(api){
  'use strict';
  const P=Math.PI, T=TILE;
  const {allowed, disruptEvent, triggerImpact, gap, groundAt, impactCars, nearbyCats, openSpot} = api;
  function perform(ev,m,t,dt){
    // 动态演出
    if(ev.id==='hygiene_award'){
      if(!ev.disrupted){
        ev.x+=Math.cos(t*.55)*dt*28;
        m.position.x=ev.x/T;
        if(nearbyCats(ev.x,ev.y,1.9*T).some(c=>c.hunt||c.slideT>0))disruptEvent(ev,'cat');
      }else if(m.cart){
        m.cart.rotation.z+=(.45-m.cart.rotation.z)*Math.min(1,dt*8);
        MeshKit.rest(m.cart);
      }
    }else if(ev.id==='inflatable_cat'&&m.body){
      if(!ev.disrupted){
        m.body.rotation.z=Math.sin(t*4.2)*.18;
        m.body.scale.y=1+Math.sin(t*6)*.05;
      }else{
        const u=Math.min(1,(t-ev.disruptAt)/4.5);
        m.body.rotation.z=Math.sin(t*22)*(1.1-u*.7);
        m.body.rotation.y+=dt*(12*(1-u));
        m.body.scale.y=Math.max(.18,1-u*.82);
      }
    }else if(ev.id==='quilt_line'&&ev.disrupted&&m.quilt){
      if(ev.victim&&!ev.victim.dead&&t-ev.disruptAt<5){
        m.quilt.position.set((ev.victim.x-ev.x)/T,.85,(ev.victim.y-ev.y)/T);
        m.quilt.rotation.y+=dt*4;
      }else{
        const prev=m.quilt.position.y;
        m.quilt.rotation.x=Math.min(P/2,m.quilt.rotation.x+dt*4);
        MeshKit.rest(m.quilt);
        m.quilt.position.y=Math.max(prev-dt*3,m.quilt.position.y);
      }
    }else if(ev.id==='square_dance'&&m.actors){
      const sp=ev.disrupted?18:4.2;
      m.actors.forEach((a,i)=>{
        a.rotation.y=ev.disrupted?(t*14+i):(Math.sin(t*sp+i)*.6);
        a.position.y=Math.abs(Math.sin(t*sp+i))*(ev.disrupted?.34:.12);
      });
    }else if(ev.id==='dog_leash_tangle'&&m.dogs){
      const sp=ev.disrupted?9.5:2.2;
      m.dogs.forEach((d,i)=>{
        const a=t*sp+i*P;
        const r=ev.disrupted?(.65+Math.sin(t*8)*.25):1.35;
        d.position.set(Math.cos(a)*r,0,Math.sin(a)*r);
        d.rotation.y=-a;
      });
      if(m.rope){
        const [a,b]=m.dogs;
        // 两端与项圈接点对齐，中心留出绳弧。模型本地 +X 为绳长。
        const x=d=>d.position.x+Math.sin(d.rotation.y)*.203;
        const z=d=>d.position.z+Math.cos(d.rotation.y)*.203;
        const dx=x(b)-x(a),dz=z(b)-z(a);
        m.rope.position.set((x(a)+x(b))*.5,.314,(z(a)+z(b))*.5);
        m.rope.scale.x=Math.hypot(dx,dz);
        m.rope.rotation.y=-Math.atan2(dz,dx);
      }
      if(ev.disrupted&&m.actors){
        m.actors.forEach((w,i)=>{
          w.position.x*=Math.max(.35,1-dt*2);
          w.rotation.y+=dt*8*(i?1:-1);
        });
      }
      // 跑穿过两狗之间直接触发麻花打结
      if(!ev.disrupted&&allowed()&&gap(rat,ev)<1.55*T&&(rat.sprinting||rat.dashT>0)){
        disruptEvent(ev,'weave');
      }
    }else if(ev.id==='street_busker'&&m.busker){
      m.busker.rotation.y+=dt*(ev.disrupted?13:3.5);
      if(ev.disrupted&&m.actors)m.actors.forEach((a,i)=>{a.position.y=Math.abs(Math.sin(t*14+i))*.28;});
    }else if(ev.id==='matchmaking_corner'&&ev.disrupted&&m.umbrellas){
      m.umbrellas.forEach((u,i)=>{u.rotation.z+=(1.3*(i-1||1)-u.rotation.z)*Math.min(1,dt*8);MeshKit.rest(u);});
    }else if(ev.id==='soap_bubble'&&m.drone){
      if(!ev.disrupted){
        m.drone.position.y=2.35+Math.sin(t*4)*.22;
        m.drone.rotation.y+=dt*2;
      }else if(!ev.droneCrashed){
        m.drone.position.y=Math.max(.26,m.drone.position.y-dt*4.5);
        m.drone.rotation.z+=dt*9;
        if(m.drone.position.y<=.28){
          ev.droneCrashed=true;
          triggerImpact(ev,ev.x,ev.y,{r:1.7,amount:8,blast:true,glass:true,shake:.3,label:'送餐无人机坠毁'});
        }
      }
    }else if(ev.id==='school_balloons'&&ev.disrupted&&m.bunch){
      m.bunch.position.y=Math.min(18,m.bunch.position.y+dt*4.5);
      m.bunch.position.x+=Math.sin(t*4)*dt*1.2;
    }else if(ev.id==='viaduct_top'&&m.top){
      if(!ev.disrupted){
        m.top.rotation.y+=dt*12;
      }else if(!ev.topStopped){
        m.top.rotation.y+=dt*26;
        if(ev.topVx==null){const a=rat.ang||0;ev.topVx=Math.cos(a)*7.5;ev.topVy=Math.sin(a)*7.5;ev.topLife=0;}
        ev.topLife+=dt;
        const nx=ev.x+ev.topVx*dt*T,ny=ev.y+ev.topVy*dt*T;
        if(!openSpot(nx,ny,14,ev.part)||ev.topLife>=2.4){
          ev.topStopped=true;
          m.top.rotation.z=.72;
          triggerImpact(ev,nx,ny,{r:2.0,amount:10,crashCars:true,shake:.4,scatter:'stone',label:'巨型失控陀螺撞毁设施'});
        }else{
          ev.x=nx;ev.y=ny;m.position.set(ev.x/T,groundAt(ev.x,ev.y),ev.y/T);
        }
      }
    }else if(ev.id==='coffee_relay'&&m.actors){
      m.actors.forEach((a,i)=>{
        if(!ev.disrupted)a.position.y=Math.abs(Math.sin(t*8+i))*.09;
        else a.rotation.x+=(1.3-a.rotation.x)*Math.min(1,dt*9);
      });
    }else if(ev.id==='taichi_squad'&&m.actors){
      m.actors.forEach((a,i)=>{
        if(!ev.disrupted)a.rotation.y=Math.sin(t*1.1+i*.2)*.45;
        else a.rotation.x+=(1.25-a.rotation.x)*Math.min(1,dt*1.8); // 慢动作滑倒
      });
    }else if(ev.id==='goose_patrol'&&m.geese){
      m.geese.forEach((g,i)=>{
        const sp=ev.disrupted?9:2.2;
        const a=t*sp+i*1.4;
        EncounterBirds.animateBird(g,t,i*1.9,false,true,ev.disrupted?.263:0);
        const stride=Math.sin(t*(ev.disrupted?21:9)+i)*.39;
        g.legL.rotation.x=stride;g.legR.rotation.x=-stride;
        const clearance=.015*Math.abs(stride)-.061*stride*stride;
        g.position.set(Math.cos(a)*(ev.disrupted?2.6:1.1),clearance,Math.sin(a)*(ev.disrupted?2.6:1.1));
        g.rotation.y=-a;
      });
    }else if(ev.id==='forklift_drift'&&m.lift&&ev.disrupted){
      if(!ev.forkCrashed){
        if(ev.forkYaw==null){ev.forkYaw=m.rotation.y||0;ev.forkLife=0;}
        ev.forkLife+=dt;
        ev.forkYaw+=dt*.55;
        const nx=ev.x+Math.sin(ev.forkYaw)*8.2*dt*T,ny=ev.y+Math.cos(ev.forkYaw)*8.2*dt*T;
        let hitCar=false;
        impactCars(nx/T,groundAt(nx,ny),ny/T,1.6,(c)=>{if(c?.active)hitCar=true;});
        if(!openSpot(nx,ny,18,ev.part)||hitCar||ev.forkLife>=2.0){
          ev.forkCrashed=true;
          m.lift.rotation.set(-.18,0,.38);
          triggerImpact(ev,nx,ny,{r:2.6,amount:14,blast:true,glass:true,crashCars:true,shake:.55,label:'货场失控叉车撞毁'});
        }else{
          ev.x=nx;ev.y=ny;m.position.set(ev.x/T,groundAt(ev.x,ev.y),ev.y/T);
          m.rotation.y=ev.forkYaw;
        }
      }
    }else if(ev.id==='crab_auction'&&m.crab&&ev.disrupted){
      const elapsed=t-ev.disruptAt,drop=Math.min(1,Math.max(0,(elapsed-.176)/.336));
      m.crab.position.x=2.32*Math.min(1,elapsed*2.26);
      m.crab.position.y=.98*(1-drop*drop)+.037*Math.abs(Math.sin(elapsed*13));
      m.crab.position.z=Math.sin(elapsed*4)*.49;
    }else if(ev.id==='seagull_raid'&&m.gulls){
      m.gulls.forEach((g,i)=>{
        EncounterBirds.animateBird(g,t,i*1.3,true,false);
        const a=t*(ev.disrupted?7:2.4)+i*1.25;
        const r=ev.disrupted?2.4:1.8;
        const h=ev.disrupted?(.85+Math.abs(Math.sin(t*8+i))*1.4):(2.6+(i%2)*.4);
        g.position.set(Math.cos(a)*r,h,Math.sin(a)*r);
        g.rotation.y=-a;
      });
    }else if(ev.id==='dried_fish'&&m.rack&&ev.disrupted){
      m.rack.rotation.x+=(1.42-m.rack.rotation.x)*Math.min(1,dt*10);
      MeshKit.rest(m.rack);
    }else if(ev.id==='sandcastle_contest'&&m.castle&&ev.disrupted){
      m.castle.scale.y=Math.max(.18,m.castle.scale.y-dt*2.4);
    }else if(ev.id==='shrimp_paste'&&m.jars&&ev.disrupted){
      m.jars.rotation.z+=(1.35-m.jars.rotation.z)*Math.min(1,dt*10);
      MeshKit.rest(m.jars);
    }else if(ev.id==='birdwatching_masters'&&m.birds){
      m.birds.forEach((egret,i)=>{
        EncounterBirds.animateBird(egret,t,i*1.9,ev.disrupted,!ev.disrupted);
        if(ev.disrupted){
          const a=(t-ev.disruptAt)*2.9+i*2.1,r=3.2;
          egret.position.set(Math.cos(a)*r,2.4+Math.min(2.2,(t-ev.disruptAt)*1.8)+Math.sin(t*5+i)*.35,Math.sin(a)*r);
          egret.rotation.y=-a+P/2;
        }else{
          const a=t*.42+i*2.1;
          egret.position.set((i-1)*1.15+Math.sin(a)*.45,0,1.65+Math.cos(a)*.35);
          egret.rotation.y=Math.cos(a)*.6+P;
        }
      });
    }else if(ev.id==='wetland_sketch'&&m.easels&&ev.disrupted){
      m.easels.forEach((e,i)=>{e.rotation.x+=(1.35-e.rotation.x)*Math.min(1,dt*9);MeshKit.rest(e);});
    }else if(ev.id==='camping_mattress'&&m.mat&&ev.disrupted){
      if(!ev.matStopped){
        const nz=m.mat.position.z+dt*5.8;
        const wx=ev.x+Math.sin(m.rotation.y||0)*nz*T,wy=ev.y+Math.cos(m.rotation.y||0)*nz*T;
        if(nz>=4.8||!openSpot(wx,wy,14,ev.part)){
          ev.matStopped=true;
          triggerImpact(ev,wx,wy,{r:1.7,amount:7,shake:.28,label:'充气床垫弹射撞毁'});
        }else{
          m.mat.position.z=nz;
          m.mat.position.y=.4+Math.abs(Math.sin(t*14))*.45;
          m.mat.rotation.y+=dt*7;
        }
      }
    }else if(ev.id==='cliff_meditation'&&m.actors&&ev.disrupted){
      m.actors.forEach((a,i)=>{
        const dir=(i-2)*.45;
        a.position.x+=Math.sin(dir)*dt*3.2;
        a.position.z+=Math.cos(dir)*dt*3.2;
        a.position.y=Math.abs(Math.sin(t*11+i))*.65; // 保持盘腿像青蛙一样蹦着逃跑
      });
    }else if(ev.id==='wig_escape'&&m.wig&&ev.disrupted){
      if(ev.victim&&!ev.victim.dead){
        m.wig.position.set((ev.victim.x-ev.x)/T,.58,(ev.victim.y-ev.y)/T);
      }else{
        m.wig.position.x+=dt*3.5;
        m.wig.position.y=1.2+Math.sin(t*9)*.35;
      }
      m.wig.rotation.y+=dt*6;
    }else if(ev.id==='tidal_selfie'&&m.wave&&ev.disrupted){
      m.wave.visible=true;
      m.wave.position.z=-2+Math.min(4.2,(t-ev.disruptAt)*4.5);
    }else if(ev.id==='rc_regatta'&&m.boats){
      m.boats.forEach((b,i)=>{
        const sp=ev.disrupted?7.5:1.8,a=t*sp+i*2.1,r=ev.disrupted?2.6:1.2;
        b.position.set(Math.cos(a)*r,0,Math.sin(a)*r+.8);
        b.rotation.y=-a;
      });
    }else if(ev.id==='windchime_alley'&&m.chimes){
      const amp=ev.disrupted?1.1:.16,sp=ev.disrupted?26:4;
      m.chimes.forEach((c,i)=>{c.rotation.z=Math.sin(t*sp+i)*amp;});
    }else if(ev.id==='robot_launch'&&m.bot&&ev.disrupted){
      if(!ev.botDown){
        if(t-ev.disruptAt>=1.8){
          ev.botDown=true;
          m.bot.rotation.set(1.38,0,.45);
          MeshKit.rest(m.bot,.285);
          triggerImpact(ev,ev.x,ev.y,{r:1.9,amount:9,blast:true,glass:true,shake:.35,label:'发布会防摔机器人失控砸毁舞台'});
        }else{
          m.bot.rotation.z=Math.sin(t*14)*1.15;
          m.bot.rotation.y+=dt*12;
          MeshKit.rest(m.bot,.286+Math.abs(Math.sin(t*10))*.35);
        }
      }
    }else if(ev.id==='geiger_panic'&&m.helmet&&ev.disrupted){
      const u=Math.min(1,(t-ev.disruptAt)*.84);
      m.helmet.rotation.z=u*6.951;
      m.helmet.position.x=1.331*u;
      m.helmet.position.z=.033+.55*u;
      MeshKit.rest(m.helmet,.496*(1-u*u)+4.72*u*(1-u));
    }else if(ev.id==='zero_days_sign'&&m.zero&&ev.disrupted){
      const u=t-ev.disruptAt;
      m.zero.visible=u>.36||Math.floor(u*10)%2===0;
    }
    // 冲刺撞击直接搅乱随机事件
    if(!ev.disrupted&&rat.dashT>0&&allowed()&&gap(rat,ev)<1.9*T){
      disruptEvent(ev,'dash');
    }
  }
  return {perform};
}
