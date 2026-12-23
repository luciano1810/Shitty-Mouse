function luggageModel({state,atFloor,ready,scanning}){
  const {Kit,branch,PI}=TIDE_KIT,t=TIDE_SITE.terminal;
  const x=TIDE_T1.baggage,ivory=0xf9e9c8,blue=0x14364a,amber=0xf8b63a;
  function carousel(o,tasks,path,len){
    const g=branch(o.group,'无主行李'),k=new Kit(g,0);
    for(let i=0;i<4;i++){
      const r=.48-.092*i;
      k.ellipse(.024*i,.084+i*.087,0,r,.184,r*.86,0x824728+i*0x0e0905,'matte');
    }
    k.beam([-.11,.11,0],[-.18,.51,0],.009,ivory);
    k.box(-.18,.476,0,.199,.124,.018,amber);
    k.box(-.18,.473,.011,.146,.026,.001,blue);
    k.finish();
    tasks.push((time,s)=>{
      const b=s.luggage?.belt[o.number];
      g.visible=!!b&&!o.broken;
      if(!g.visible){if(b)b.x=null;return;}
      if(b.slot==null){
        let distance=Infinity;
        for(let i=0;i<10;i++){
          const d=(i+.5)*len/10,[u,v]=path(d+time*.58+o.number*6);
          const gap=Math.hypot(u-b.u,v-b.v);
          if(gap<distance){distance=gap;b.slot=d;}
        }
      }
      const [u,v,yaw]=path(b.slot+time*.58+o.number*6),f=clamp((time-b.at)/.49,0,1);
      b.x=u;b.z=v;
      g.position.set(b.u+(u-b.u)*f,.606*f+.62*Math.sin(f*PI),b.v+(v-b.v)*f);
      g.rotation.y=yaw;
    });
  }
  function arrivals(root,tasks){
    const host=branch(root,'接机牌'),h=new Kit(host,0);
    h.box(0,0,0,1.04,.441,.04,amber);
    h.sign(0,0,.023,.987,.39,'鼠先生','MR. MOUSE',0,'#173747');
    h.finish();
    const bag=branch(root,'托运接驳箱'),k=new Kit(bag,0);
    k.box(0,.142,0,.795,.126,.671,blue);
    for(const sign of [-1,1]){
      k.box(sign*.387,.302,0,.055,.31,.661,amber);
      k.box(0,.302,sign*.304,.786,.31,.058,amber);
      k.box(0,.447,sign*.31,.804,.031,.071,blue);
      for(const end of [-1,1])k.cyl(sign*.322,.087,end*.246,.082,.055,blue,'rubber',0,PI/2);
    }
    k.sign(-.418,.308,0,.513,.203,'托运','01  ↔  02',-PI/2);
    k.finish();
    const lid=branch(bag,'开箱',.38,.453,0),l=new Kit(lid,0);
    l.box(-.38,0,0,.823,.079,.688,amber);
    l.box(-.38,-.04,0,.709,.021,.575,blue);
    l.box(-.38,-.057,0,.08,.019,.571,ivory);
    l.finish();
    tasks.push((time,s)=>{
      const a=state(s),n=atFloor(0)&&G.npcs.find(n=>n.welcomesMouse);
      host.visible=!!n&&ready(n);
      if(host.visible){
        host.position.set(n.x/TILE-t.x0+Math.cos(n.ang)*.34,1.16+.016*Math.sin(time*2),n.y/TILE-t.y0+Math.sin(n.ang)*.34);
        host.rotation.y=PI/2-n.ang;
      }
      bag.position.set(x,.008,a.z);
      lid.rotation.z=-1.79+a.lift*2.2;
    });
  }
  // Side-on fluoroscope, drawn on the scanner itself with luminous geometry.
  // The animated line scans the vertebrae, two pairs of legs and a cheese wedge.
  function scanner(o,tasks,lane){
    const frame=branch(o.group,'安检成像',-.35,2.69,-.93,-PI+.61);
    const k=new Kit(frame,0);
    k.box(0,-.5,0,.093,.39,.082,blue);
    k.box(0,0,0,1.816,1.05,.117,blue);
    k.box(0,0,.061,1.727,.961,.016,0x0a2536,'emit');
    for(let i=-8;i<=8;i++)k.box(i*.1,0,.071,.003,.911,.001,0x17404c,'emit');
    for(let i=-4;i<=4;i++)k.box(0,i*.1,.071,1.676,.003,.001,0x17404c,'emit');
    k.sign(0,.39,.076,1.59,.126,'T1    /    X-RAY    0'+(1+TIDE_T1.screening.indexOf(lane)),'',0,'#113947','#98f7e9',null);
    k.finish();
    const image=branch(frame,'鼠类骨架与奶酪',0,0,.083),m=new Kit(image,0);
    const bone=0xb9fff7,shadow=0x629eaf;
    const point=(x,y,r,c=bone,z=0)=>m.ellipse(x,y,z,r*2,r*2,.007,c,'emit');
    function line(points,r=.009,c=bone){
      for(let i=1;i<points.length;i++)m.beam([...points[i-1],0],[...points[i],0],r,c,'emit');
    }
    const spine=[];
    for(let i=0;i<=16;i++){
      const u=i/16,bx=-.34+.754*u,by=.112+.109*Math.sin(u*PI);
      spine.push([bx,by]);point(bx,by,.02);
      if(i<10)line([[bx,by],[bx+.026,by-.078],[bx+.011,by-.152],[bx-.039,by-.21]],.007);
    }
    line(spine);
    const tail=[];
    for(let i=0;i<=17;i++){
      const v=i/17,u=.408+.39*Math.sin(v*2.44),w=.108-.403*v+.036*Math.sin(v*6.28);
      tail.push([u,w]);point(u,w,.015-v*.009);
    }
    line(tail,.006,shadow);
    m.ellipse(-.46,.107,0,.276,.219,.009,bone,'emit');
    line([[-.52,.145],[-.684,.014],[-.578,-.019],[-.457,.018]],.022);
    point(-.511,.115,.045,blue,.012);
    point(-.379,.154,.026,blue,.012);
    line([[-.648,.012],[-.651,-.043]],.013);
    m.ellipse(.356,.058,0,.165,.119,.009,bone,'emit',0,0,-.44);
    for(const shift of [-.092,0]){
      const c=shift?shadow:bone;
      for(const leg of [[[-.301,.1],[-.21+shift,-.064],[-.345+shift,-.237]],
        [[.367,.056],[.211+shift,-.104],[.399+shift,-.201],[.284+shift,-.302]]]){
        line(leg,.013,c);
        const [u,v]=leg.at(-1);
        for(const [i,j] of leg)point(i,j,.021,c);
        for(let toe=0;toe<3;toe++)line([[u,v],[u-.09,v-.016-toe*.013]],.007,c);
      }
    }
    m.panel([[-.079,-.136,.018],[.16,-.136,.018],[.149,.021,.018]], [0,0,1],.006,amber,'emit');
    for(const [u,v] of [[.019,-.102],[.113,-.035],[.102,-.105]])point(u,v,.015,0x9a5108,.027);
    m.finish();
    const cursor=branch(image,'扫描线'),beam=new Kit(cursor,0);
    beam.box(0,-.05,.04,.008,.706,.002,0x3fe3cd,'emit');beam.finish();
    const bag=branch(frame,'旅客随身行李',0,0,.083),film=new Kit(bag,0);
    film.box(0,-.065,0,.885,.492,.011,0x29899a,'emit');
    film.box(0,-.065,.01,.818,.432,.011,0x104460,'emit');
    for(const sign of [-1,1]){
      film.box(.139*sign,.206,0,.034,.106,.008,0x76dac9,'emit');
      film.box(.312*sign,-.069,.021,.023,.436,.01,0x55c9ba,'emit');
    }
    film.box(0,.245,0,.304,.028,.008,0x76dac9,'emit');
    film.box(-.163,-.027,.024,.153,.25,.009,0xf5be68,'emit',0,0,.17);
    film.ellipse(.123,-.059,.024,.201,.195,.009,0x8cded9,'emit');
    film.finish();
    const stripe=branch(bag,'扫描线'),lineKit=new Kit(stripe,0);
    lineKit.box(0,-.03,.04,.012,.69,.002,0x3fe3cd,'emit');lineKit.finish();
    tasks.push((time,s)=>{
      const a=s.luggage?.scan;
      image.visible=!!a&&a.lane===lane&&time-a.at<13&&!o.broken;
      if(image.visible)cursor.position.x=.79*Math.sin((time-a.at)*3.28-PI/2);
      bag.visible=!image.visible&&!o.broken&&scanning(lane);
      if(bag.visible)stripe.position.x=.53*Math.sin(time*3.92);
    });
  }
  return {arrivals,scanner,carousel};
}
