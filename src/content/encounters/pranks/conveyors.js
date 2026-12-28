function prankConveyors(api){
  const {CITYGAME, CONTACT3, P, T, add, allowed, announce, berry, coordinates, ink, local, model, now,
    position, saffron, sound, state, step, teal, tell} = api;
  function walkway(q,gym){
    if(!q)return;
    const length=gym?1.95:3.6,scale=length/3.6;
    const m=model(gym?'双人跑台':'中庭循环扶梯',(box,disc,dot)=>{
      box(ink,0,.047,0,length+.16,.088,1.16);
      for(const z of [-.556,.556]){
        box(teal,0,.089,z,length+.13,.13,.048);
        if(gym){
          box(ink,.85,.58,z,.07,1.05,.076);
          box(berry,.58,.94,z,.58,.068,.064);
        }else{
          for(const x of [-1.72,0,1.72])box(0x98acb3,x,.41+x*.053,z,.045,.72,.05);
          box(ink,0,.802,z,3.55,.08,.074,0,.053);
        }
      }
      if(gym){
        box(ink,.85,1.14,0,.16,.24,1.16);
        box(0x61e8b2,.76,1.17,0,.025,.118,.59);
        for(const z of [-.42,.42])dot(berry,.754,1.1,z,.029,.038,.038);
      }else for(const x of [-1.78,1.78])box(saffron,x,.113,0,.063,.046,1.07);
    });
    const b=add(gym?'gym':'belt',q,gym?'启动双人跑步机':'反转扶梯',m);
    b.length=length;b.steps=[];b.phase=0;b.dir=gym?-1:1;b.loads=[];
    const count=gym?7:12;
    for(let i=0;i<count;i++){
      const stepMesh=model('履带踏板',(box)=>{
        box(0x57616a,0,0,0,.293,.062,1.048);
        box(saffron,.119,.034,0,.029,.013,1.026);
        for(let j=-2;j<=2;j++)box(0x364552,0,.033,j*.17,.207,.009,.02);
      });
      stepMesh.scale.x=scale*12/count;
      b.steps.push(stepMesh);
    }
    return b;
  }
  const modulo=(v,d)=>(v%d+d)%d;
  // 老商场夹层使用另一套楼梯空间。污迹仍由 CITYGAME 持有和计时，
  // 带轮底下临时失去踩滑能力，重新露出时恢复原余量。
  function oldBelt(){
    const s=rat.stairway?.s;
    if(!s?.mall)return;
    for(const p of CITYGAME.transitPiles()){
      if(!p.fromRat||p.debris||p.fresh<=0)continue;
      if(!p.conveyor){
        const u=p.x/T-s.x;
        if(u<0||u>s.run||!(p.grip>0))continue;
        p.conveyor={start:now(),u};
        if(!p.trail)announce('escalator',{p});
      }
      const k=p.conveyor;
      if(!p.grip&&!k.under)continue;
      const u=modulo(k.u+(now()-k.start)*.87,s.run+.52);
      if(u>s.run){
        if(!k.under){k.grip=p.grip;k.under=true;p.grip=0;}
        p.deckY=-.65;
      }else{
        if(k.under){k.under=false;p.grip=k.grip;}
        p.x=(s.x+u)*T;
        p.deckY=Math.ceil(u/s.run*s.steps-.00001)*s.rise/s.steps+.01;
      }
    }
  }
  const treadHeight=(b,x)=>b.key==='gym'?.14:.152+(x+b.length/2)*.05;
  function beltTick(b,dt){
    const gym=b.key==='gym',speed=gym?(b.on>now()?4.6:0):.89;
    b.phase+=dt*speed*b.dir;
    b.steps.forEach((m,i)=>{
      const d=modulo(i*b.length/b.steps.length+b.phase,b.length)-b.length/2;
      position(m,step(b,b.a,d*T),treadHeight(b,d)-.037,b.a);
    });
    const [u,v]=coordinates(b,rat);
    if(Math.abs(u)<=b.length/2&&Math.abs(v)<(b.width?b.width/2:.57)&&allowed()&&!state.world.cart?.rider){
      rat.prankLift=b.skyline?Math.max(0,b.top-(rat.jumpY||0)):treadHeight(b,u);
      if(!gym)CONTACT3.move(rat,Math.cos(b.a)*T*speed*b.dir*dt,Math.sin(b.a)*T*speed*b.dir*dt,11);
    }
    if(gym){
      if(!speed||!allowed()||Math.abs(u)>1.04||Math.abs(v)>(b.width?b.width/2:.64))return;
      // 抵消向前的步幅，侧移和后退仍可下机；追上来的猫同样在带上追跑。
      for(const a of [rat,...G.cats]){
        if(a!==rat&&(!local(a)||a.state!=='chase'||a.slideT>0))continue;
        const [x,z]=coordinates(b,a);
        if(Math.abs(x)>1.16||Math.abs(z)>.66)continue;
        const c=Math.cos(b.a),s=Math.sin(b.a),v=a.vx*c+a.vy*s;
        if(v<=2||a.dashT>0||a.spray)continue;
        const backwards=Math.min(v,CFG.runSpeed*1.5)*dt;
        CONTACT3.move(a,-c*backwards,-s*backwards,a===rat?11:12);
        if(a!==rat){
          a.prankLift=b.top??.14;state.world.lifted.add(a);
          if(!b.pair){b.pair=true;tell(b,'本次追逐里程 0 米');announce('treadmill');}
        }
      }
      return;
    }
    for(const p of G.poops){
      if(!local(p)||p.debris||p.grip<=0||!p.fromRat||p.trail||b.loads.some(k=>k.p===p))continue;
      const [x,z]=coordinates(b,p);
      if(Math.abs(x)>1.8||Math.abs(z)>.55)continue;
      b.loads.push({p,pos:x+1.8,z});
      announce('escalator',{p});
    }
    b.loads=b.loads.filter(k=>{
      const p=k.p;
      if(!G.poops.includes(p)||p.fresh<=0||(!k.under&&p.grip<=0)){p.prankLift=0;return false;}
      k.pos=modulo(k.pos+b.dir*speed*dt,b.length+.46);
      const hidden=k.pos>b.length;
      if(hidden&&!k.under){k.grip=p.grip;p.grip=0;}
      if(!hidden&&k.under){p.grip=k.grip;sound(b,'turn');}
      k.under=hidden;
      const x=Math.min(k.pos,b.length)-b.length/2;
      const loc=step(step(b,b.a,x*T),b.a+P/2,k.z*T);
      Object.assign(p,loc,{prankLift:hidden?-.54:treadHeight(b,x)});
      return true;
    });
  }
  return {walkway, oldBelt, beltTick};
}
