function prankRides(api){
  const {CITYDAMAGE, CONTACT3, Capture, Mischief, P, T, add, allowed, announce, berry, bookIncident,
    coordinates, gap, ink, local, model, now, npcDropFood, once, place, position, saffron, scatter,
    sound, step, teal, tell, visible} = api;
  function revolving(q){
    if(!q)return;
    const frame=position(model('礼宾旋转门',(box,disc)=>{
      disc(0x9e8250,0,.032,0,.986,.043);
      for(const s of [-1,1])box(ink,0,1.02,s*.935,.104,2.04,.11);
      disc(teal,0,2.063,0,.998,.108);disc(saffron,0,2.136,0,.95,.035);
    }),q);
    const rot=model('三翼转门',(box,disc)=>{
      disc(ink,0,1,0,.051,1.99);
      for(let i=0;i<3;i++){
        const a=i*P*2/3;
        for(const h of [.106,.89,1.87])box(h===.89?saffron:ink,Math.cos(a)*.476,h,Math.sin(a)*.476,.872,.042,.035,-a);
        box(0x8ca6b4,Math.cos(a)*.91,1,Math.sin(a)*.91,.047,1.8,.041,-a);
      }
    });
    const b=add('door',q,'拨快旋转门',rot);b.angle=0;b.frame=frame;
    return b;
  }
  function spin(b,dt){
    const units=G.pursuit.map===MAP[G.floor]?G.pursuit.units:[];
    if(!b.rider&&b.cool<=now()){
      const a=G.cats.concat(G.owners,units).find(n=>local(n)&&!n.altitude&&n.role!=='tank'&&!n.onFire&&!(n.slideT>0||n.slipT>0)&&
        (n.state==='chase'||n.hunt||n.state==='hunt')&&gap(n,b)<T*.96&&visible(b,n));
      if(a){
        b.rider=a;b.until=now()+1.63;announce('turnstile');sound(b,'turn');
        if(once('转门'+Math.round(b.x)+'/'+Math.round(b.y))){
          const fee=bookIncident('prankDoor',null,{at:{x:b.x/T,z:b.y/T}});
          tell(b,'旋转门夹人急停！'+(fee?' '+fee:''),'#ffe08a',17);
        }
      }
    }
    b.angle+=dt*(b.rider?7.71:b.boost>now()?5:1.05);
    position(b.m,b,0,b.angle);
    const a=b.rider;
    if(!a)return;
    if(!local(a)||gap(a,b)>1.56*T||a.slipT>0||a.slideT>0||now()>=b.until||Capture.active()){
      b.rider=null;b.cool=now()+3.5;return;
    }
    const dest=step(b,b.angle+P/3,.61*T),d=gap(a,dest),f=Math.min(1,dt*T*7.5/Math.max(.001,d));
    CONTACT3.move(a,(dest.x-a.x)*f,(dest.y-a.y)*f,11);
    a.ang=b.angle+P*.83;
    if(a.def?.eye!=null||a.stray!=null)a.stun=Math.max(a.stun||0,.075);
    if(a.role){a.attack=null;a.cooldown=Math.max(a.cooldown||0,.4);}
  }

  // 商场仅使用已知畅通的短坡道。高速移动继续走主角原本的分段接触检测。
  function shopping(q){
    if(!q)return;
    const base=model('下行斜坡',(box)=>{
      box(0x608189,0,.074,0,3.44,.078,.94,0,-.045);
      for(const x of [-1.4,-.72,0,.72,1.4])for(const s of [-1,1])
        box(saffron,x,.129-x*.045,s*.107,.314,.019,.077,s*.55,-.045);
    });
    position(base,q,0,q.a);
    const m=model('超市购物车',(box,disc,dot)=>{
      for(const s of [-1,1]){
        for(const t of [-1,1]){
          dot(ink,t*.37,.074,s*.266,.066,.069,.035);
          box(0x8fabad,t*.394,.37,s*.271,.035,.471,.036);
        }
        for(let i=0;i<4;i++)box(teal,0,.18+i*.124,s*.27,.814,.036,.029);
        for(let i=-2;i<=2;i++)box(0x718791,i*.129,.364,s*.269,.026,.398,.024);
      }
      box(0x687d85,0,.145,0,.832,.035,.56);box(berry,-.411,.612,0,.056,.059,.65);
      for(let i=0;i<4;i++)box(teal,.398,.176+i*.124,0,.029,.033,.542);
    });
    const b=add('cart',{...step(q,q.a,-1.35*T),a:q.a},'钻进购物车',m,.141);
    b.ramp=q;b.speed=0;b.rider=false;b.hit=new Set();
    return b;
  }
  function cartTick(b,dt){
    if(!b.rider)return;
    if(!allowed()||rat.spray||rat.pushed||now()>b.end){b.rider=false;return;}
    const v=Math.hypot(rat.vx,rat.vy);
    if(v>18){
      const delta=Math.atan2(rat.vy,rat.vx)-b.a;
      b.a+=clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-dt*2.9,dt*2.9);
    }
    const [u,z]=coordinates(b.ramp,rat);
    const downhill=Math.abs(z)<.7&&Math.abs(u)<1.94&&Math.cos(b.a-b.ramp.a)>.5;
    b.speed=clamp(b.speed+dt*(downhill?19:-1.1),3.6,10.6);
    const d=Math.max(0,b.speed*T-v)*dt,x=rat.x,y=rat.y;
    CONTACT3.move(rat,d*Math.cos(b.a),d*Math.sin(b.a),11);
    rat.prankLift=.18+(downhill?.12-u*.045:0);
    b.x=rat.x;b.y=rat.y;
    position(b.m,b,rat.prankLift-.16,b.a);
    for(const o of b.goods){
      if(o.broken||b.hit.has(o)||gap(b,place(o))>1.63*T||
        !visible(b,place(o),o))continue;
      b.hit.add(o);
      if(once('货架'+o.x+'/'+o.y)){
        scatter(b,4);sound(b,'clank');announce('shopping');
        if(once('购物车定损')){
          const fee=bookIncident('prankCart',null,{at:{x:b.x/T,z:b.y/T}});
          tell(b,'超市大扫荡！'+(fee?' '+fee:''),'#ffcf6b',18);
        }
        CITYDAMAGE.damage(o,4,false,true);
      }
    }
    // 骑购物车横冲直撞可以把路过顾客和猫撞飞保龄球！
    for(const n of G.npcs||[]){
      if(!local(n)||n.state==='slip'||n.seatMix||gap(n,b)>1.05*T)continue;
      beginHumanSlip(n,1.9,Math.cos(b.a)*340,Math.sin(b.a)*340);n.path=[];
      n.ratIncidentUntil=now()+2.0;
      npcDropFood(n,12);
      Mischief.beginSlide(n,b);
      bookIncident('npcSlips',null,{at:{x:n.x/T,z:n.y/T}});
      tell(n,'借过借过！购物车失控啦！','#ffe08a',16);sound(n,'hit');
    }
    if(d>1&&Math.hypot(rat.x-x,rat.y-y)<d*.24){b.rider=false;sound(b,'hit');}
  }
  return {revolving, spin, shopping, cartTick};
}
