function prankEquipment(api){
  const {CONTACT3, Mischief, P, T, announce, berry, bookIncident, fx, gap, ink, local, model, now, once,
    open, place, position, sound, state, step, tell, visible, white} = api;
  function vend(o){
    const q=Number.isFinite(o.px)?{x:o.px,y:o.py}:place(o);
    if(gap(rat,q)>1.7*T||!once('机器'+Math.round(q.x)+'/'+Math.round(q.y)))return;
    const a=Math.atan2(rat.y-q.y,rat.x-q.x),out=step(q,a,gap(q,rat)*.84);
    if(!open(out,5)){out.x=rat.x;out.y=rat.y;}
    state.world.dispensers.push({out,a,count:0,next:now(),o});
    tell(out,'卡货了？');
  }
  function dispense(){
    state.world.dispensers=state.world.dispensers.filter(v=>{
      if(now()<v.next)return true;
      const n=++v.count;
      v.next=now()+[0,.35,.42,.73,0][n];
      const amount=n===4?5:1;
      for(let i=0;i<amount;i++){
        const m=model('汽水罐',(box,disc)=>{
          disc(berry,0,0,0,.07,.204);disc(white,0,0,0,.071,.053);
          for(const s of [-1,1])disc(0xbcd7dd,0,s*.103,0,.072,.014);
        });
        const dest=step(v.out,v.a+(i-(amount-1)/2)*.54,T*(.51+i%2*.37));
        const target=open(dest,6)&&visible(v.out,dest)?dest:v.out;
        position(m,v.out,.74);
        fx(m,.45,(m,u)=>{
          position(m,{x:v.out.x+(target.x-v.out.x)*u,y:v.out.y+(target.y-v.out.y)*u},.11+.63*(1-u*u),u*4);
          m.rotation.z=5*u;
        });
        state.world.landings.push({target,at:now()+.43,i:n+i});
      }
      sound(v.out,'clank');
      if(n===4){
        const fee=bookIncident('prankVending',null,{at:{x:v.out.x/T,z:v.out.y/T}});
        tell(v.out,'整排爆货！'+(fee?' '+fee:''),'#ffda78',18);
        G.shake=Math.max(G.shake||0,.5);G.shakeT=.12;
        announce('vending');
      }
      return n!==4;
    });
    state.world.landings=state.world.landings.filter(e=>{
      if(now()<e.at)return true;
      if(open(e.target,5))ItemStore.dropFood({...e.target,type:e.i%2?'milk':'coffee',floor:G.floor,seed:e.i});
      return false;
    });
  }
  function stool(){
    return model('万向轮办公椅',(box,disc,dot)=>{
      box(0x275677,0,.44,0,.498,.089,.481);
      box(0x275677,0,.755,-.243,.494,.544,.075);disc(ink,0,.24,0,.054,.33);
      for(let j=0;j<5;j++){
        const a=2*P*j/5;
        box(ink,.14*Math.cos(a),.113,.14*Math.sin(a),.29,.042,.041,-a);
        dot(ink,.277*Math.cos(a),.056,.277*Math.sin(a),.052,.053,.046);
      }
    });
  }
  function officeChair(o){
    const seat=place(o),n=G.npcs.find(n=>local(n)&&n.post?.seat?.seed===o.seed&&
      n.seatMix>.18&&gap(n,seat)<.67*T&&n.state==='walk');
    if(!n||state.world.chair||gap(rat,n)>1.56*T||!once('轮子'+o.seed))return;
    const m=position(stool(),n);
    // 本层座椅采用实例合批。滑行时仅隐藏本椅，原工位仍然保留，损坏的椅子不还原。
    const release=CITYPARTS.holdInstances(o);
    // 选择通往过道的方向，避免坐着的人正面撞向自己的桌板。
    const aim=Math.atan2(n.y-rat.y,n.x-rat.x);
    let a=aim,score=-1;
    for(let j=0;j<12;j++){
      const angle=aim+j*P/6;
      // 首个检查点越过自己的椅面。移动时仍由 CONTACT3 逐段挡住桌腿和隔断。
      let i=2;
      while(i<=10&&open(step(n,angle,i*T*.34),10))i++;
      const rank=i+.6*Math.cos(angle-aim);
      if(rank>score){score=rank;a=angle;}
    }
    state.world.chair={o,m,n,a,release,speed:11.5};
    n.post.docked=false;n.post.returning=true;
    n.bubble={txt:'刹车失灵我去隔壁开会！！',max:2.2,life:2.2};
    {
      const fee=bookIncident('prankChair',null,{at:{x:n.x/T,z:n.y/T}});
      tell(n,'办公椅弹射漂移！'+(fee?' '+fee:''),'#ffe088',17);
    }
    sound(n,'turn');announce('officeChair');
  }
  function endChair(){
    const b=state.world.chair;
    if(!b)return;
    b.release();
    b.n.seatMix=0;
    if(b.n.post){b.n.post.docked=false;b.n.post.returning=true;}
    state.world.root.remove(b.m);state.world.chair=null;
  }
  function roll(dt){
    const b=state.world.chair;
    if(!b)return;
    const {n,a,o}=b;
    if(o.broken || o._hidden || o.destroyed || n.state!=='walk'||!local(n)||b.speed<.9){endChair();return;}
    const x=n.x,y=n.y,d=b.speed*dt*T;
    n.vx=n.vy=0;n.seatMix=1;
    CONTACT3.move(n,Math.cos(a)*d,Math.sin(a)*d,11,o);
    n.ang+=dt*7.2;
    position(b.m,n,0,n.ang-P/2);
    // 失控办公椅撞到其他同事直接保龄球撞翻！
    for(const peer of G.npcs||[]){
      if(peer===n||!local(peer)||peer.state==='slip'||gap(peer,n)>.85*T)continue;
      beginHumanSlip(peer,1.7,Math.cos(a)*290,Math.sin(a)*290);peer.path=[];
      peer.ratIncidentUntil=now()+1.8;
      Mischief.beginSlide(peer,n);
      bookIncident('npcSlips',null,{at:{x:peer.x/T,z:peer.y/T}});
      peer.bubble={txt:'谁在办公室飙椅？！',life:1.9,max:1.9};
    }
    b.speed-=dt*4.2;
    if(Math.hypot(n.x-x,n.y-y)<d*.28){sound(n,'hit');endChair();}
  }
  return {vend, dispense, stool, officeChair, endChair, roll};
}
