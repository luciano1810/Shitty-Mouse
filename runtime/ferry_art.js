// 潮声号 · 双体客轮。船体以米建造，乘客、登船梯和观景甲板共用随船坐标。
const TIDE_FERRY_ART=(()=>{
  'use strict';
  const {Kit,branch,PI}=TIDE_KIT;
  const {deck:d,salons,benches,people}=TIDE_VESSEL;
  const ink=0x133343,sea=0x08676b,turq=0x16a398,mint=0x89cbb8,hull=0xeeeeda,
    snow=0xfaf5df,gold=0xffb42c,orange=0xe76233,red=0xc84229,steel=0x98a8a8,
    tyre=0x182c35,timber=0xae7951,slate=0x36556a,glass=0x659da7,linen=0xffe69e;
  const label=(k,x,y,z,w,h,name,sub,yaw=0,bg='#10434d')=>
    k.sign(x,y,z,w,h,name,sub,yaw,bg,'#fff2cc','#ffb735');
  function rail(k,a,b,h=1.07){
    const [x,y,z]=a,dx=b[0]-x,dy=b[1]-y,dz=b[2]-z,n=Math.ceil(Math.hypot(dx,dz)/1.24);
    for(let i=0;i<=n;i++)
      k.cyl(x+dx*i/n,y+dy*i/n+h/2,z+dz*i/n,.026,h,hull);
    for(const f of [.19,.53,1])k.beam([x,y+h*f,z],[b[0],b[1]+h*f,b[2]],f===1?.037:.017,
      f===1?timber:hull,f===1?'wood':'metal');
  }
  function ring(k,u,y,v){
    const r=.338;
    for(let j=0;j<24;j++){
      const a=j*PI/12,b=(j+1)*PI/12;
      k.beam([u+r*Math.cos(a),y+r*Math.sin(a),v],[u+r*Math.cos(b),y+r*Math.sin(b),v],
        .068,j%6<2?snow:orange,'rubber');
    }
    for(const s of [-1,1])k.box(u+s*.205,y-.244,v,.04,.217,.183,ink);
  }
  function hullShell(k){
    // Swept longitudinals with inset keels, flared stems and a broad
    // rubbing strake. The four ends are tapered instead of flat transoms.
    const stations=[[-13.15,.037],[-12.83,.48],[-12.27,.79],[-11.46,.95],[-9.93,1],
      [9.93,1],[11.46,.95],[12.27,.79],[12.83,.48],[13.15,.037]];
    for(const s of [-1,1]){
      const base=2.69*s;
      for(const side of [-1,1]){
        const sections=[[-1.22,.51,red],[-.11,.94,ink],[.225,1.01,turq],
          [.31,1.02,sea],[.628,1.02,ink],[.76,1.016,hull],[.865,1.01]];
        for(let i=0;i<stations.length-1;i++){
          const [u,r]=stations[i],[w,q]=stations[i+1];
          const point=(x,shape,y,b)=>[x*(1+Math.min(0,y)*.065),y,base+side*shape*b];
          for(let j=0;j<sections.length-1;j++){
            const [a,o,c]=sections[j],[b,p]=sections[j+1];
            const quad=[point(u,r,a,o),point(w,q,a,o),point(w,q,b,p),point(u,r,b,p)];
            if(side<0)quad.reverse();
            k.panel(quad,[0,0,side],.042,c,'gloss');
          }
        }
      }
      for(const side of [-1,1]){
        k.panel([[side*10,.858,base-1.02],[side*10,.858,base+1.02],
          [side*12.38,.858,base+.78],[side*13.15,.858,base],[side*12.38,.858,base-.78]],
          [0,1,0],.086,hull);
      }
      for(const x of [-11.2,-8.6,-5.47,-2.47,2.47,5.47,8.6,11.2]){
        k.cyl(x,.475,s*3.747,.15,.62,tyre,'rubber');
        k.cyl(x,.49,s*3.747,.154,.076,slate);
        k.beam([x,.766,s*3.738],[x,1.34,s*3.48],.015,steel);
      }
    }
    k.box(0,.693,0,24.55,.418,6.79,hull,'gloss');
    k.box(0,d.y-.055,0,24.55,.11,d.hinge*2,0xb7865f,'wood');
    for(let i=-19;i<=19;i++)k.box(0,d.y,i*.178,24.53,.0018,.008,0x805942,'wood');
    for(const s of [-1,1]){
      const edge=3.504*s;
      for(const sign of [-1,1]){
        const start=s>0?1.34:0;
        rail(k,[sign*start,d.y,edge],[sign*12.12,d.y,edge]);
        const mid=sign*(12.22+start)/2;
        k.box(mid,.877,edge,12.22-start,.286,.147,hull,'gloss');
        k.box(mid,1.008,edge,12.22-start,.045,.16,sea);
        k.box(mid,d.y,edge-s*.174,12.22-start,.004,.069,gold,'matte');
        ring(k,sign*6.47,d.y+.66,s*3.522);
        for(const j of [-1,1])k.cyl(sign*11.326+j*.127,1.124,s*3.112,.069,.333,steel);
        k.box(sign*11.326,1.29,s*3.112,.664,.086,.159,slate);
      }
      rail(k,[12.106*s,d.y,-3.503],[12.106*s,d.y,3.503]);
    }
    for(const s of [-1,1]){
      k.box(0,d.y,1.296*s,15.4,.004,.051,0xf5ce70,'matte');
      k.box(1.183*s,d.y,2.362,.061,.004,2.42,gold,'matte');
      for(const j of [0,1])k.box(s*.219,d.y,2.53-j*.874,.574,.004,.09,snow,'matte',s*.594);
    }
  }
  function glassBay(k,l,h,v){
    const s=Math.sign(v),w=h-l,u=(l+h)*.5,y=d.y;
    k.box(u,y+.407,v,w,.814,.115,hull,'gloss');
    k.box(u,y+.149,v,w,.16,.141,sea);
    k.box(u,y+.755,v,w,.081,.202,timber,'wood');
    k.box(u,y+1.531,v,w,1.486,.042,glass,'tint');
    k.box(u,y+2.516,v,w,.515,.137,sea,'gloss');
    k.box(u,y+2.328,v,w,.071,.187,turq);
    for(const a of [.836,2.244])k.box(u,y+a,v,w,.078,.103,ink);
    const count=Math.max(3,Math.ceil(w/1.27));
    for(let i=0;i<=count;i++)k.box(l+w*i/count,y+1.55,v,.076,1.516,.111,i===0||i===count?hull:ink);
    for(const i of [-1,1])k.box(u+i*w*.475,y+1.463,v-s*.055,.073,2.74,.129,snow);
  }
  function lounge(k,l,h,i){
    const y=d.y,u=(l+h)*.5;
    for(const s of [-1,1]){
      glassBay(k,l,h,s*1.915);
      for(const x of [l,h]){
        k.box(x,y+1.36,s*1.48,.109,2.72,.956,hull,'gloss');
        k.box(x,y+.29,s*1.477,.114,.373,.959,turq);
        k.box(x,y+1.508,s*1.453,.122,.921,.697,slate,'gloss');
        k.box(x,y+1.169,s*1.015,.143,2.338,.078,ink);
      }
      k.box(u,y+2.691,s*.921,h-l-.21,.069,.117,linen,'emit');
      LIGHT3.bar(k.root,u,y+2.60,s*.921,h-l-.21,0,.76,null,null,3.02);
    }
    for(const x of [l,h]){
      k.box(x,y+2.548,0,.123,.488,2.07,hull);
      const sign=Math.sign(x-u);
      label(k,x+.069*sign,y+2.529,0,1.986,.412,i?'B   后客舱':'A   前客舱','PASSENGER SALOON',sign*PI/2);
    }
    k.box(u,y,0,h-l,.004,1.832,0x437974,'matte');
    for(const s of [-1,1])k.box(u,y+.001,s*.871,h-l,.004,.027,0xd6d197,'matte');
  }
  function chairBank(k,{u,v,n,w,level}){
    const y=level?d.roof:d.y,s=Math.sign(v);
    k.box(u,y+.271,v,w,.113,.329,ink);
    for(let i=0;i<n;i++){
      const x=u+(i-(n-1)/2)*.828,c=level?0xb27948:i%2?0x246070:0x27747f;
      k.box(x,y+.405,v,.79,.129,.568,c,level?'wood':'matte');
      k.box(x,y+.736,v+s*.258,.792,.593,.119,c,level?'wood':'matte',0,s*.11);
      if(!level)k.box(x,y+.94,v+s*.219,.49,.156,.102,0xeee8ce);
      k.box(x-.394,y+.586,v-.014*s,.043,.046,.522,steel);
      k.box(x-.394,y+.503,v+.147*s,.043,.216,.039,steel);
    }
    for(const a of [-1,1])k.box(u+a*w*.364,y+.164,v,.106,.328,.456,slate);
  }
  function promenade(k){
    const {start,end,v,half}=d.climb,h=d.roof-d.y;
    const slab=(l,r,a,b)=>{
      k.box((l+r)/2,d.roof-.103,(a+b)/2,r-l,.206,b-a,0xc8ab80,'wood');
      k.box((l+r)/2,d.roof-.17,(a+b)/2,r-l,.168,b-a,hull,'gloss');
    };
    slab(-7.76,7.81,v+half,3.429);
    slab(-7.76,start,-3.429,v+half);slab(end,7.81,-3.429,v+half);
    // Ramped promenade with low non-slip grooves and continuous handrails.
    k.panel([[start,d.y-.056,v-half],[start,d.y-.056,v+half],[end,d.roof-.056,v+half],
      [end,d.roof-.056,v-half]],[0,1,0],.112,slate,'metal');
    const slope=Math.atan2(h,end-start);
    for(let j=0;j<29;j++){
      const f=(j+.5)/29;
      k.box(start+(end-start)*f,d.y+h*f-.005,v,.065,.012,half*1.88,
        j%7?steel:gold,'metal',0,0,slope);
    }
    for(const s of [-1,1]){
      rail(k,[start,d.y,v+s*half],[end,d.roof,v+s*half]);
      rail(k,[-7.69,d.roof,3.354*s],[7.69,d.roof,3.354*s]);
      rail(k,[s*7.69,d.roof,-3.354],[s*7.69,d.roof,3.354]);
      k.box(.02,d.roof-.149,3.42*s,15.62,.475,.135,sea,'gloss');
      k.box(.02,d.roof+.032,3.422*s,15.62,.059,.145,gold);
      label(k,0,d.roof-.111,3.502*s,5.73,.476,'潮 声 号    ·    T I D E   L I N E','',s>0?0:PI);
      for(const x of [-6.77,7.558])k.cyl(x,d.y+1.447,3.374*s,.059,2.957,sea);
      // Encapsulated life rafts and their cradles on the observation deck.
      const z=s*2.04;
      k.box(-6.88,d.roof+.169,z,1.21,.308,.88,slate);
      k.cyl(-6.88,d.roof+.59,z,.38,1.27,snow,'gloss',0,PI/2);
      for(const j of [-1,1]){
        k.cyl(-6.88+j*.415,d.roof+.59,z,.391,.055,orange,'rubber',0,PI/2);
        k.ellipse(-6.88+j*.628,d.roof+.59,z,.164,.725,.725,hull);
      }
      ring(k,s*4.328,d.roof+.591,3.363);
    }
    rail(k,[start,d.roof,v-half],[start,d.roof,v+half]);
    rail(k,[start,d.roof,v+half],[end,d.roof,v+half]);
    k.box(end,d.y+h/2,v,.082,h,half*2,sea);
    label(k,start-.025,d.roof-.145,v,1.31,.395,'观景甲板 ↑','SUN DECK',-PI/2);
    // Striped canvas over the forward seating bank, separate from the
    // solid deck slab. Its uprights run behind seats rather than in aisles.
    for(const x of [-5.016,-1.854])for(const s of [-1,1])
      k.cyl(x,d.roof+1.226,s*2.474,.044,2.48,hull);
    for(let j=0;j<11;j++)for(const s of [-1,1]){
      const x=-5.42+j*.396;
      k.box(x,d.roof+2.536,s*1.431,.4,.045,2.937,j%2?hull:turq,'matte',0,.084*s);
      k.box(x,d.roof+2.328,s*2.881,.397,.22,.038,j%2?hull:turq,'matte');
    }
  }

  function bridge(g,k){
    const [l,h]=d.cabin,x=(l+h)/2,w=h-l,y=d.y;
    for(const s of [-1,1]){
      glassBay(k,l,h,2.04*s);
      k.box(h,y+1.345,s*1.448,.118,2.69,1.212,hull);
      k.box(h+.068,y+1.18,s*1.448,.023,1.017,.793,ink);
      k.box(h+.084,y+1.18,s*1.448,.021,.938,.711,glass,'gloss');
      k.cyl(h+.084,y+1.02,s*.833,.04,2.098,sea);
      k.box(x,y+2.421,s*2.167,w+.57,.28,.212,sea);
      k.cyl(l+.318,y+2.83,s*1.86,.123,.211,s>0?0xff5333:0x4bfbb6,'emit');
    }
    k.box(h,y+2.392,0,.142,.642,1.753,sea);
    label(k,h+.075,y+2.306,0,1.63,.414,'驾驶室','CREW  ONLY',PI/2,'#913822');
    k.box(l,y+.568,0,.14,1.136,4.135,hull);
    k.box(l-.082,y+.328,0,.05,.284,4.139,sea);
    for(let i=-2;i<=2;i++){
      k.box(l-.124,y+1.769,i*.813,.078,1.342,.746,glass,'tint',0,0,.194);
      k.box(l-.124,y+1.769,i*.813-.39,.089,1.34,.068,ink,'metal',0,0,.194);
      k.beam([l-.134,y+1.185,i*.813-.16],[l-.244,y+1.773,i*.813+.188],.021,ink);
    }
    k.box(x-.055,y+2.557,0,w+.68,.27,4.386,ink);
    k.box(x-.116,y+2.737,0,w+.764,.179,4.52,hull);
    label(k,l-.082,y+.706,0,2.927,.526,'潮 声 号    /    07','TIDE BAY   ·   07',-PI/2);
    // Bridge electronics, brass wheel and navigation lights.
    k.box(-11.059,y+.359,0,1.024,.718,3.839,sea);
    k.box(-11.076,y+.778,0,1.112,.126,3.891,slate);
    for(let j=-2;j<=2;j++){
      k.box(-10.984,y+1.012,j*.687,.151,.416,.588,ink,'matte',0,0,.211);
      k.box(-10.883,y+1.012,j*.687,.058,.33,.528,0x13575e,'gloss',0,0,.211);
      for(let i=-2;i<=2;i++)k.box(-10.849,y+1.027,j*.687+i*.083,.034,.16+.073*Math.sin(j+i*2),.034,
        i?mint:gold,'emit',0,0,.211);
      for(let i=-2;i<=2;i++)k.cyl(-10.674,y+.854,j*.687+i*.082,.024,.055,i===2?red:snow);
    }
    const wheel=branch(g,'驾驶室 · 舵轮',d.wheel,y+.861,0),rim=new Kit(wheel,0);
    rim.cyl(-.134,0,0,.073,.361,gold,'metal',0,PI/2);
    for(let j=0;j<24;j++){
      const a=j*PI/12;
      rim.box(0,.303*Math.cos(a),.303*Math.sin(a),.053,.069,.091,j%4===0?gold:timber,'wood',0,a);
      if(j%4===0)rim.box(0,.182*Math.cos(a),.182*Math.sin(a),.054,.436,.047,hull,'metal',0,a);
    }
    rim.finish();
    const mast=y+2.824;
    k.cyl(x,mast+1.445,0,.081,2.89,hull,'metal',0,0,.57);
    for(const s of [-1,1]){
      k.beam([x-.371,mast,s*.78],[x,mast+1.57,0],.036,steel);
      k.box(x+.33,mast+.422,1.148*s,.974,.74,.588,sea,'metal',0,0,.155);
      k.box(x+.28,mast+.718,1.148*s,1.038,.27,.648,ink,'metal',0,0,.155);
      k.cyl(x-.33,mast+.39,.815*s,.209,.63,snow);
      k.ellipse(x-.33,mast+.71,.815*s,.421,.328,.421,hull);
    }
    k.box(x,mast+1.76,0,.089,.079,2.085,hull);
    k.cyl(x,mast+2.898,0,.087,.157,orange,'emit');
    k.cyl(x-.16,mast+1.981,0,.142,.372,steel);
    const radar=branch(g,'旋转雷达',x-.16,mast+2.19,0),a=new Kit(radar,0);
    a.box(0,0,0,1.632,.167,.139,hull);a.box(0,.028,0,.205,.2,.211,sea);a.finish();
    return {wheel,radar};
  }
  function boarding(g){
    const plank=branch(g,'跳板',0,d.y,d.hinge),a=new Kit(plank,0);
    a.box(0,-.036,d.span*.5,d.width,.072,d.span,steel,'metal');
    for(let j=0;j<21;j++)a.box(0,-.0045,(j+.5)*d.span/21,d.width-.18,.013,.049,0xdaddce,'metal');
    for(const s of [-1,1]){
      a.box((d.width*.5-.042)*s,-.0145,d.span*.5,.084,.033,d.span,gold,'matte');
      // Fixed posts stay on the ship when the boarding plate folds upright.
      const x=(d.width*.5+.069)*s;
      const k=new Kit(g,0);
      k.box(x,d.y+1.286,d.hinge,.111,2.57,.132,sea);
      k.box(x,d.y+.441,d.hinge,.177,.168,.184,gold);
      k.cyl(x,d.y+2.614,d.hinge,.082,.166,linen,'emit');k.finish();
    }
    a.finish();
    return plank;
  }
  function travelers(g){
    const guests=people.map((seat,i)=>{
      const n=spawnNPC(['commuter','tourist','walker','tourist'][i%4],0,0,{seed:npcHash32('vessel-07-'+i)});
      const shirt=['#bb5a38','#1f7476','#b6a070','#3c6091','#efbd56','#864668','#478373','#e4e7d7'][i%8];
      Object.assign(n.look,{shirt,hasUmb:false,bag:false,prop:!seat.sit&&i%2?'bag':'none',
        apron:false,phone:i%3===1,takeaway:seat.sit&&i%5===0,scale:.939+.024*(i%5)});
      n.look.sig=npcLookKey(n.look);n.state='walk';n.vx=n.vy=0;n.seatMix=+seat.sit;
      n.bob=i*1.232;n.ang=Math.PI/2-seat.yaw;n.t=0;n.carries=n.look.takeaway;
      const body=RIGHUMAN.createHuman(n.look),place=branch(g,'潮声号 · 旅客 '+(i+1),seat.u,
        (seat.level?d.roof:d.y)+.003,seat.v,seat.yaw);
      place.add(body.group);
      const floor=new Kit(place,0);
      floor.ellipse(0,.005,seat.sit?.324:0,.517,.006,.477,ink,'shadow');floor.finish();
      body.update(n,.034);
      return {n,body,seat,place};
    });
    let before=-1;
    return (distance,t,accident,bx,bz,by)=>{
      const dt=Math.max(0,Math.min(.12,t-before));
      if(!accident){
        if(distance>20 && typeof CL3!=='undefined' && !CL3.inView(bx,bz,by+2))return;
        const interval=distance>55?.25:distance>25?.066:0;
        if(interval && t>=before && t-before<interval)return;
      }
      before=t;
      for(const [i,{n,body,seat,place}] of guests.entries()){
        const k=t*(.55+.056*(i%4))+i*4.31;
        const beat=(t+i*5.43)%(13+i%4);
        n.surge=.21*Math.sin(k);
        n.activity=null;
        if(!accident){
          if(n.look.takeaway&&beat<3.7){n.activity='sip';n.activityPhase=beat/3.7;}
          else if(n.look.phone&&beat<6.6){n.activity='phoneCheck';n.activityPhase=beat/6.6;}
          else if(seat.sit&&i%4===2&&beat>7){n.activity='doze';n.activityPhase=(beat-7)/(6+i%4);}
          else if(!seat.sit&&beat>5&&beat<9){n.activity='lookAround';n.activityPhase=(beat-5)/4;}
        }
        const r=TIDE_FERRY.passenger(),dx=(r?.u??0)-seat.u,dz=(r?.v??0)-seat.v;
        const near=r&&Number(r.upper)===seat.level&&dx*dx+dz*dz<4.6&&Math.cos(n.ang)*dx+Math.sin(n.ang)*dz>.2;
        if(near)n.activity=null;
        n.attention=near?.31:0;
        const angle=near?Math.atan2(dz,dx)-n.ang:.31*Math.sin(k*.71);
        n.gazeOffset=(n.gazeOffset||0)+(clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-1.01,1.01)-
          (n.gazeOffset||0))*(1-Math.exp(-dt*6));
        n.lookDown=near?.56:n.activity==='phoneCheck'?.36:.08+.065*Math.cos(k);
        n.bob+=dt*(1.87+.06*(i%5));
        const state=accident?'panic':'walk';
        n.t=n.state===state?n.t+dt:0;n.state=state;
        if(!seat.sit)place.rotation.y=seat.yaw+Math.sin(k*.42)*.29;
        // A loss of balance starts at a different point in each person's
        // stride. Keep the feet on deck and lean against the initial heel.
        const heel=accident?TIDE_FERRY.boat().roll||0:0;
        const lean=clamp(-heel*.55+.045*Math.sin(k*3.1),-.39,.28)*clamp(n.t*2.3-i*.053,0,1);
        place.rotation.x=accident?lean*Math.cos(seat.yaw):0;
        place.rotation.z=accident?lean*Math.sin(seat.yaw):0;
        body.update(n,dt);
      }
    };
  }
  function build(root){
    const g=branch(root,'F · 潮声号'),k=new Kit(g,0);
    hullShell(k);promenade(k);
    const lamps=[-1,1].map(s=>LIGHT3.fixture(g,s*(d.width*.5+.069),d.y+2.44,d.hinge,.66,5.2,false,1.18));
    salons.forEach(([l,h],i)=>lounge(k,l,h,i));
    benches.forEach(q=>chairBank(k,q));
    const {wheel,radar}=bridge(g,k);
    // Overhead wayfinding faces the jetty, well above the boarding opening.
    label(k,0,3.394,2.168,3.1,.475,'←   客 舱    A     /     B    客 舱   →','TIDE BAY  ·  FERRY',0,'#114457');
    for(const s of [-1,1])k.cyl(1.196*s,3.673,2.168,.017,.204,ink);
    d.paving=CR3.walkLayer();k.finish(d.paving,d.y-.002,d.y+.012);
    const plank=boarding(g),crew=TIDE_CAPSIZE.build(root,g),peopleDraw=travelers(g);
    return (b,visible,eye,t)=>{
      g.visible=visible;crew(b,visible);
      if(!visible)return;
      const sinking=TIDE_CAPSIZE.active();
      for(const lamp of lamps)lamp.visible=!sinking;
      for(const bar of g.lightBars)bar.disabled=sinking;
      g.position.set(b.x,b.y,b.z);g.rotation.set(b.roll||0,b.yaw,b.pitch||0,'YXZ');
      peopleDraw(Math.hypot(b.x-eye.x,b.z-eye.z),t,sinking,b.x,b.z,b.y);
      wheel.rotation.x=sinking?2*Math.sin(t*7):.086*Math.sin(t*1.14);
      radar.rotation.y=t*1.28;
      plank.rotation.x=TIDE_FERRY.rampAngle();
    };
  }
  return {build};
})();
