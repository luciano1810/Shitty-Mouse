function prankHotel(api){
  const {CONTACT3, Capture, Evidence, P, T, add, addNoise, announce, berry, bookIncident, coordinates, fx,
    gap, ink, lane, local, model, now, npcPanic, npcStartle, once, open, place, position, px, saffron,
    scatter, sound, state, step, diningSeat, teal, tell, visible, white} = api;
  function copier(q){
    if(!q)return;
    state.world.copy=add('copy',q,'踩一下复印键',model('自助复印机',(box,disc)=>{
      box(0xd5d9cb,0,.155,0,.705,.31,.51);
      box(ink,0,.32,0,.76,.072,.53);box(0x8febcd,0,.364,0,.582,.024,.417);
      box(ink,0,.244,.259,.6,.057,.033);box(white,0,.238,.315,.342,.014,.133);
      disc(berry,-.308,.376,.163,.049,.034);disc(teal,-.308,.376,.049,.039,.03);
      box(white,0,.559,-.255,.685,.433,.05,0,0,-.22);
    }));
  }
  function photos(b,wedding=false){
    const hero=rat.hero;
    const tint=hero==='hamster'?0xd2a15a:hero==='capybara'?0x96552d:0x756a70;
    const count=wedding?1:16;
    for(let i=0;i<count;i++){
      const m=model((wedding?'婚礼合照':'复印件')+hero,(box,disc,dot)=>{
        box(white,0,0,0,.382,.011,.316);
        box(wedding?0x82b2b0:0xd0cdcb,0,.007,-.016,.346,.005,.24);
        if(wedding){
          for(const s of [-1,1]){
            if(s>0)dot(white,.086,.011,-.044,.061,.004,.079);
            dot(s===-1?ink:white,.086*s,.013,0,.059,.004,.076);
            dot(0x4b2e20,.086*s,.014,-.063,.047,.005,.052);
            dot(0xf8b991,.086*s,.018,-.051,.037,.004,.034);
            for(const e of [-1,1]){
              dot(ink,.086*s+.015*e,.023,-.053,.004,.002,.006);
              dot(berry,.086*s+.01*e,.022,-.005,.011,.003,.009);
            }
            dot(berry,.086*s,.023,-.038,.007,.002,.003);
            dot(berry,.009*s,.012,-.091,.012,.002,.012);
          }
          box(berry,0,.012,-.083,.02,.003,.02,P/4);
        }
        const color=wedding?tint:0x52494b;
        for(const s of [-1,1]){
          dot(color,s*.03,.023,wedding?.053:-.022,.047,.003,wedding?.038:.064);
          dot(0xb77c76,s*.055,.026,wedding?.027:.043,.016,.003,.02);
        }
        if(wedding){
          dot(tint,0,.029,.037,.066,.004,.05);
          for(const s of [-1,1]){
            dot(ink,s*.026,.034,.032,.007,.003,.01);
            dot(white,s*.025,.038,.029,.002,.002,.003);
          }
          dot(0xffa098,0,.035,.057,.01,.003,.007);
        }else if(hero==='rat')box(0x986864,.039,.028,.061,.134,.004,.011,-.48);
        if(!wedding)for(const s of [-1,1])dot(color,s*.044,.02,-.084,.023,.005,.024);
      });
      const a=P/2+((i*7)%16-7.5)*.139,d=.92+(i%5)*.4,land=step(b,a,d*T);
      const slot=step(b,P/2,.35*T);
      const dest=open(land,3)&&visible(b,land)?land:step(b,P/2,.53*T);
      position(m,slot,.24);
      m.visible=false;
      if(wedding){
        m.castShadow=false;
        state.world.photo={m,start:now()};
      }
      fx(m,wedding?4:10,(m,u)=>{
        if(wedding)return;
        const t=clamp((u*10-i*.071)/.84,0,1);
        if(!t)return;
        m.visible=true;
        const q={x:slot.x+(dest.x-slot.x)*t,y:slot.y+(dest.y-slot.y)*t};
        position(m,q,.027+i*.001+.212*(1-t)+.36*Math.sin(t*P),(a+3)*t);
        m.rotation.z=.69*Math.sin(t*P*3);
      });
    }
    sound(b,wedding?'click':'turn');
    if(wedding){
      G.flash=Math.max(G.flash||0,.22);
      G.shake=Math.max(G.shake||0,.6);G.shakeT=.14;
      const fee=once('婚礼抢镜定损')
        ? bookIncident('prankWedding',null,{at:{x:b.x/T,z:b.y/T}})
        : '';
      tell(b,'婚礼砸场抢镜！'+(fee?' '+fee:''),'#ff9ab8',20);
      addNoise(28,b.x,b.y);
      // 婚礼宾客全员炸锅四散，新郎新娘当场崩溃！
      for(const n of b.people||[]){
        if(!local(n)||n.burning)continue;
        if(!n.skyline)n.post=null;
        npcStartle(n,2);
        npcPanic(n,2,false,b);
        n.bubble={txt:n.kindName==='新郎'?'摄影师把老鼠P掉！押金能退吗？！':n.kindName==='新娘'?'我的婚礼啊！！':'快抓那只鼠！',life:2.6,max:2.6};
      }
      scatter(b,4);
    }else{
      const fee=once('复印机定损')
        ? bookIncident('prankCopy',null,{at:{x:b.x/T,z:b.y/T}})
        : '';
      tell(b,'已复印 16 份臀印！'+(fee?' '+fee:''),'#ffe08a',18);
      addNoise(18,b.x,b.y);
      for(const n of G.npcs||[]){
        if(!local(n)||gap(n,b)>4.8*T)continue;
        npcStartle(n,1);
        n.bubble={txt:'谁拿公司机器印了十六份屁股？！',life:2.3,max:2.3};
      }
    }
    announce(wedding?'wedding':'copy');
  }

  // Present the instant print at the right edge of the lens. The arch, guests
  // and photographer remain in the room and cannot stand in front of the print.
  function frame(camera){
    if(!state.world?.photo)return;
    const {m,start}=state.world.photo;
    const age=now()-start;
    if(age>=4||!m.parent){state.world.photo=null;return;}
    const appear=clamp(Math.min(age/.18,(4-age)/.27),0,1);
    const extent=.34*Math.tan(camera.fov*P/360);
    m.visible=state.world.root.visible&&appear>.01&&!Capture.active()&&!G.over;
    m.scale.setScalar(Math.min(1.78,camera.aspect*1.25)*extent*(.7+.3*appear));
    m.position.set(extent*camera.aspect*(1.42-.75*appear),-.018,-.34);
    m.position.applyQuaternion(camera.quaternion).add(camera.position).sub(state.world.root.position);
    m.quaternion.copy(camera.quaternion);
    m.rotateZ(-.109-.38*(1-appear));m.rotateX(P/2);
  }
  function guests(b,wedding){
    const id=wedding?'wedding':'buffet',people=G.npcs.filter(n=>n.party===id);
    if(people.length||!once('客人'+id))return people;
    const pts=MAP[0].free.map(v=>px(v.x+.5,v.y+.5)).filter(v=>gap(v,b)>.85*T&&gap(v,b)<2.55*T&&
      gap(v,rat)>.78*T&&gap(v,state.world.plan.spawn)>1.2*T&&open(v,12)&&visible(v,b,b.table)&&
      !G.npcs.concat(G.owners).some(n=>gap(n,v)<.72*T));
    pts.sort((a,c)=>gap(a,b)-gap(c,b));
    if(wedding){
      const posts=[-.96,.96].map(s=>step(b,b.a||0,s*T));
      const clear=pts.filter(v=>posts.every(q=>gap(q,v)>.44*T));
      if(clear.length>=2)pts.splice(0,pts.length,...clear);
      // Two people side by side, clear of the arch feet and the lens.
      const pair=[-.52,.52].map(s=>step(step(b,b.a||0,s*T),(b.a||0)-P/2,.28*T));
      if(pair.every(q=>open(q,12)&&visible(q,b)&&gap(rat,q)>.39*T)){
        const background=pts.filter(q=>{
          const [side,front]=coordinates(b,q);
          return (front<0||Math.abs(side)>1.15)&&pair.every(p=>gap(p,q)>.66*T);
        });
        pts.splice(0,pts.length,...pair,...background);
      }
    }
    for(const v of pts){
      if(people.length===(wedding?3:4))break;
      const i=people.length,n=spawnNPC(i===0?'commuter':'tourist',v.x/T-.5,v.y/T-.5,{seed:npcHash32(state.world.key+id+i)});
      n.carries=false;n.party=id;n.ang=wedding?(b.a||0)+P/2:Math.atan2(b.y-n.y,b.x-n.x);
      n.post={...v,ang:n.ang,type:wedding?'queue':'sit',clock:0,duration:6,table:wedding?null:b.table};
      n.kindName=wedding?['新郎','新娘','伴郎'][i]:'住店食客';
      if(wedding){
        Object.assign(n.look,{shirt:i===1?'#fff8e4':i===0?'#213250':'#953e4e',pants:i===1?'#fffaf1':'#242437',
          top:i===1?'shirt':'suit',hat:null,hatKind:null,bag:false,apron:false,prop:'none',hasUmb:false});
        n.look.sig=npcLookKey(n.look);
      }else n.seatMix=1;
      n.familiar=true;
      G.npcs.push(n);people.push(n);
    }
    return people;
  }
  function hotel(p,center){
    if(!p.level){
      const q=lane(1.8,center)||lane(0,center);
      if(!q)return;
      const b=add('wedding',q,'挤进婚礼合照',model('婚礼拱门',(box,disc,dot)=>{
        box(berry,0,.034,0,2.15,.032,1.25);
        for(const s of [-1,1]){
          box(white,s*.96,1,0,.082,2.03,.083);
          disc(saffron,s*.96,.126,0,.211,.207);
        }
        for(let i=-7;i<=7;i++){
          const x=i*.138,h=2.04+.34*(1-x*x);
          dot(i%2?white:berry,x,h,0,.128,.119,.12);
          dot(teal,x+.048,h-.098,0,.094,.072,.086);
        }
        box(ink,0,.544,.596,.038,1.05,.04);box(ink,0,1.071,.596,.299,.189,.182);
        dot(0xaccde9,0,1.076,.509,.077,.073,.073);
      }));
      b.people=guests(b,true);state.world.wedding=b;
    }else if(p.program==='restaurant'){
      // 自助餐岛摆在餐厅中央的空地，四周留出围坐和起身的空间。
      const island=lane(0,center,1.19);
      const table=island?null:p.objs.find(o=>!o.broken&&['diningtable','table'].includes(o.kind));
      const q=island||(table?place(table):lane(0,center));
      if(!q)return;
      const b=add('buffet',q,'掀自助餐盖',model(table?'自助餐拼盘':'自助餐桌',(box,disc,dot)=>{
        if(!table){disc(0x653826,0,-.42,0,.091,.78);disc(white,0,-.04,0,.53,.064);}
        for(let i=0;i<4;i++){
          const x=i%2?.165:-.165,z=i<2?.135:-.135;
          disc(white,x,.032,z,.132,.032);
          for(let j=-1;j<=1;j++)dot([berry,saffron,teal][j+1],x+j*.053,.087,z,.055,.061,.053);
        }
      }),table?(CONTACT3.bounds(table)?.high||.846):.81);
      b.table=table;b.people=guests(b,false);state.world.buffet=b;
      b.stools=b.people.map(n=>position(diningSeat(),n,0,n.ang-P/2));
      if(state.panels.has(state.world.key+'/撤餐'))b.m.visible=false;
    }
  }
  function evacuate(b,p){
    if(b.m?.visible===false||b.table?.broken||!once('撤餐'))return;
    if(b.m)b.m.visible=false;
    b.label=null;
    const source=p||Evidence.begin('prank','酒店自助餐',null);
    for(const n of b.people){
      if(!local(n)||n.burning||gap(n,b)>4*T)continue;
      if(!n.skyline)n.post=null;
      n.carries=false;
      Evidence.within(source,npcStartle,n,1);
      npcPanic(n,2,false,b);
    }
    const fee=bookIncident('prankBuffet',null,{source,at:{x:b.x/T,z:b.y/T}});
    scatter(rat,8);sound(rat,'clank');
    G.shake=Math.max(G.shake||0,.7);G.shakeT=.16;
    tell(rat,'五星自助餐全掀了！'+(fee?' '+fee:''),'#ffbe55',20);
    announce('buffet',{p});
  }
  return {copier, photos, frame, hotel, evacuate};
}
