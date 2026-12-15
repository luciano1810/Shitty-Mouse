// 帆影汇 · 四楼列车花园。玻璃顶的长边借用机场快线站台的钢架，
// 东侧落在三楼商业翼的圆角外沿，南边从写字楼北门穿过有顶步道进入。
// 世界坐标，以米为单位。摆设、破坏和近身接触都取自同一份构件清单。
const TIDE_MARINA_GLASSHOUSE=(()=>{
  'use strict';
  const {Kit,branch,PI}=TIDE_KIT,F=TIDE_MARINA_FORM;
  const deck=F.storey*3+.012,up=[0,1,0],f=F.facing,shape=F.garden;
  const white=0xf5edd8,porcelain=0xe8dfc6,paver=0xdaceb8,wood=0xa76e43,dark=0x123747,
    brass=0xc68e4b,orange=0xbf543b,sun=0xe6a23a,teal=0x247773,light=0xffe1a8,glass=0x84bec6;
  const leaves=[0x26544b,0x377352,0x65954f,0x90a844,0x508854],flower=[0xffc160,0xd46646,0xf9d5a2];
  const {cos,sin,hypot}=Math;
  const zone=[],facilities=[],fixtures=[];
  let room;
  const offset=(p,dy)=>[p[0],p[1]+dy,p[2]];
  const mix=(p,q,t)=>p.map((v,i)=>v+(q[i]-v)*t);
  const axis=(x,z)=>f.x*(x-F.shaft.x)+f.z*(z-F.shaft.z);
  const west=z=>F.shaft.x+(19.48-f.z*(z-F.shaft.z))/f.x;
  const westFloor=z=>shape[0][0]+(shape.at(-1)[0]-shape[0][0])*(z-shape[0][1])/(F.y0-shape[0][1]);
  const top=(x,z)=>18.83-.286*(axis(x,z)-19.48)+.285*cos((z-619)*.18);
  function roof(k){
    const band=[];
    let p=shape[0];
    band.push([west(p[1]),p[0],p[1]]);
    for(const q of shape.slice(1,-1)){
      const n=Math.ceil(hypot(p[0]-q[0],p[1]-q[1])/2.09);
      for(let j=1;j<=n;j++){
        const [x,z]=mix(p,q,j/n);
        band.push([west(z),x,z]);
      }
      p=q;
    }
    const point=([a,b,z],t)=>{
      const x=a+(b-a)*t;
      return [x,top(x,z)+.043*(b-a)*sin(PI*t),z];
    };
    for(let i=0;i<band.length;i++){
      const [a,b,z]=band[i],count=8;
      for(let j=0;j<count;j++){
        const v=j/count,w=(j+1)/count;
        const r=point(band[i],v),s=point(band[i],w);
        k.beam(offset(r,-.085),offset(s,-.085),.098,white,'metal',true);
        if(i%2===0)k.beam(offset(r,-.185),offset(s,-.185),.026,light,'emit',true);
        if(!i)continue;
        const t=point(band[i-1],v),u=point(band[i-1],w);
        const blinds=j===7||i%4===1&&j>0&&j<5;
        k.panel([t,r,s,u],up,.041,blinds?white:(i+j)%4===0?0x649faa:glass,
          blinds?'metal':(i+j)%4===0?'tint':'glass');
        k.beam(r,t,.036,j%2?brass:white,'metal',true);
        if(j===7){
          k.beam(u,s,.128,white,'metal',true);
          k.beam(offset(u,-.144),offset(s,-.144),.049,brass,'metal',true);
        }
        if(!j)k.beam(t,r,.149,dark,'metal',true);
      }
      // The rail glazing already closes the high western edge. A folded
      // plinth joins the glass floor line to that curtain wall below it.
      const X=westFloor(z);
      if(i){
        const [A,,Z]=band[i-1],x=westFloor(Z);
        k.panel([[A,12.718,Z],[a,12.718,z],[X,12.64,z],[x,12.64,Z]],up,.094,white,'metal');
      }
      const hp=top(b,z);
      if(i%2===0&&b-a>3.8){
        k.beam([b,hp-1.74,z],offset(point(band[i],.78),-.18),.093,brass);
        if(b-a>9)k.beam([a,top(a,z)-1.69,z],offset(point(band[i],.18),-.19),.086,white);
      }
    }
    const row=band.at(-1);
    // Walk straight out of the fourth-floor lobby under an inhabited loggia.
    // Both side passages stay open for the 4F terrace circulation loop.
    const [lo,hi]=F.gardenGate;
    const y=12.437;
    for(let i=0;i<8;i++){
      const p=point(row,i/8),q=point(row,(i+1)/8);
      const a=[p[0],y,p[2]],b=[q[0],y,q[2]];
      k.panel([a,b,q,p],[0,0,1],.026,glass,'glass');
      k.beam(p,a,.063,white,'metal',true);
      k.beam(a,b,.103,white,'metal',true);
      k.beam(mix(p,a,.57),mix(q,b,.57),.039,dark,'metal',true);
    }
    const z=F.y0;
    for(const [a,b] of [[1285.13,lo],[lo,hi],[hi,1312.85]]){
      const n=Math.ceil((b-a)/1.27);
      for(let i=0;i<n;i++){
        const x=a+(b-a)*i/n,t=a+(b-a)*(i+1)/n;
        const p=[x,y,z],q=[t,y,z],r=[t,y+.182,z+5.01],s=[x,y+.182,z+5.01];
        k.panel([p,s,r,q],up,.049,i%3===0?white:glass,i%3===0?'metal':'tint');
        k.beam(p,s,.076,dark,'metal',true);
        k.beam(offset(p,-.083),offset(s,-.083),.019,light,'emit',true);
        k.beam(p,q,.102,brass,'metal',true);
        k.beam(r,s,.071,white,'metal',true);
      }
    }
    for(const d of [lo,hi]){
      k.box(d,deck+1.395,z,.216,2.79,.333,white,'metal');
      k.box(d,deck+1.395,z+.172,.094,2.79,.024,brass,'metal');
      k.beam([d,deck+1.832,z],[d+(d===lo?-1.06:1.06),y-.081,z],.071,brass,'metal',true);
    }
    const mid=(lo+hi)*.5;
    k.box(mid,y-.21,z,hi-lo,.494,.223,dark,'metal');
    k.sign(mid,y-.223,z+.122,6.517,.448,'列 车 花 园   /   SKY GARDEN       ↑   观车台','',0,'#143941','#fff0cd','');
    k.sign(mid,y-.223,z-.122,6.517,.448,'→   办公大堂   ·   商场电梯        海风露台   ←','',PI,'#143941','#fff0cd','');
    k.box(1296.8,12.188,638.627,2.887,.462,.124,dark,'metal',-PI/2);
    k.sign(1296.734,12.188,638.627,2.72,.401,'列车花园   ↑    A','',-PI/2,'#27564e','#fff2c9','');
    for(const z of [637.48,639.78])k.box(1296.8,12.45,z,.047,.319,.047,brass,'metal');
  }

  function build(shell,owners){
    room=branch(shell,'4F 列车花园 · 帆影汇与机场快线共享玻璃顶',-F.x0,0,-F.y0);
    const k=new Kit(room,0);
    function piece(type,x,z,w,d,yaw,h,draw,solid=true){
      const a=CITYPARTS.asset(type,'city');
      a.bypassTile=true;
      const u=Math.abs(cos(yaw)),v=Math.abs(sin(yaw));
      CITYPARTS.bounds(a,x,deck,z,w*u+d*v,h,w*v+d*u);
      owners.push(a);
      if(solid){
        zone.push({x,z,w,d,yaw,h,owner:a});
        const tag=type==='planter'?'tree':type==='platformSign'?'console':type;
        fixtures.push({x,z,w,d,owner:a,tag});
      }
      k.object(a,()=>k.at(x,deck,z,yaw,()=>draw(a)));
      return a;
    }
    k.panel(shape.slice().reverse().map(([x,z])=>[x,deck-.25,z]),up,.5,paver,'stone');
    for(let z=615;z<636;z+=1.5){
      const a=westFloor(z)+.036,b=z<622?shape[0][0]+(z-613.25)*.4:1314.57;
      k.box((a+b)/2,deck+.0005,z,b-a,.001,.014,0xa39989,'stone');
    }
    for(const [x,z] of [[1304.5,635.98],...F.gardenStops].slice(0,-1)){
      const [X,Z]=F.gardenStops.find(([,v])=>v<z);
      const len=hypot(X-x,Z-z);
      for(const d of [-.744,.744])k.box((X+x)/2+d,deck+.0014,(Z+z)/2,.037,.002,len,brass,'metal',Math.atan2(X-x,Z-z));
    }
    // Edges of the garden are full-height ordinary windows over a continuous
    // low sill. Broken bays open to view. The fixed rail survives above the quay.
    function wall(p,q,kind){
      const [x,z]=p,dx=q[0]-x,dz=q[1]-z,w=hypot(dx,dz),yaw=Math.atan2(-dz,dx);
      const [a,b]=F.gardenGate;
      if(kind==='door'&&q[0]<a&&x>b){
        wall(p,[b,z],'door');wall([a,z],q,'door');return;
      }
      const n=Math.ceil(w/1.88);
      for(let j=0;j<n;j++){
        const P=mix(p,q,j/n),Q=mix(p,q,(j+1)/n),X=(P[0]+Q[0])/2,Z=(P[1]+Q[1])/2;
        const H=([x,z])=>kind==='door'?12.433:kind==='track'?12.701:top(x,z);
        const u=H(P)-deck,v=H(Q)-deck,L=w/n;
        piece('glass',X,Z,L,.098,yaw,Math.max(u,v),()=>{
          k.panel([[-L/2,.476,0],[L/2,.476,0],[L/2,v,0],[-L/2,u,0]],[0,0,1],.032,
            kind==='track'?0x95bec6:glass,'glass');
          k.box(-L/2,u/2,0,.078,u,.153,dark,'metal');
          k.box(-L/2+.022,u/2,-.108,.041,u,.106,brass,'metal');
          for(let h=2.39;h<Math.min(u,v)-.32;h+=1.69)k.box(0,h,0,L,.052,.062,white,'metal');
        },false);
      }
      const X=x+dx/2,Z=z+dz/2;
      k.at(X,deck,Z,yaw,()=>{
        k.box(0,.253,0,w,.505,.25,dark,'metal');
        k.box(0,.51,0,w,.069,.32,wood,'wood');
        k.box(0,.431,-.128,w,.022,.029,light,'emit');
        k.box(0,1.04,0,w,.049,.067,brass,'metal');
      });
      zone.push({x:X,z:Z,w:w+.025,d:.227,yaw,h:1.07,owner:null});
    }
    for(let i=0;i<shape.length;i++)wall(shape[i],shape[(i+1)%shape.length],
      i===shape.length-1?'track':i===shape.length-2?'door':'bay');
    roof(k);

    const tones=[teal,brass,orange];
    function planter(x,z,r,H,n){
      piece('planter',x,z,2*r,2*r,0,H+.68,()=>{
        k.cyl(0,.237,0,r*.86,.47,n%2?dark:white,'stone',0,0,1.14);
        k.cyl(0,.458,0,r+.031,.065,wood,'wood');
        k.cyl(0,.51,0,r*.88,.081,0x5c4535,'matte');
        k.cyl(0,.364,0,r+.003,.033,brass);
        for(let i=0;i<17;i++){
          const a=i*2.41+n,h=.53+.158*cos(a*3.624),d=r*(.75+.073*sin(a*1.594));
          const X=d*cos(a),Z=d*sin(a);
          k.ellipse(X,.68,Z,r*.62,h,r*.431,leaves[i%5],'matte',-a,0,-.84);
          if(i%3===0)k.ellipse(X,.811+h*.28,Z,.168,.181,.138,flower[(i+n)%3],'matte');
        }
        k.beam([0,.535,0],[.061,H*.64,.097],.083,0x68412c,'wood');
        for(let i=0;i<8;i++){
          const a=i*2.39+n,dx=r*.972*cos(a),dz=r*.972*sin(a);
          const y=H-.133*i;
          k.beam([.05,Math.min(y*.74,H*.62),.062],[dx*.79,y,dz*.79],.047,wood,'wood');
          k.ellipse(dx*.67,y,dz*.67,r*1.33,.76+.195*cos(i),r*1.178,leaves[(i+n)%5],'matte',a,0,.19*cos(a));
          k.ellipse(dx,y-.151,dz,r*.86,.696,r*.746,leaves[(i+n+1)%5],'matte',a);
        }
      });
    }
    for(const [i,[x,z,r,H]] of [[1298.21,633.38,1.23,4.355],[1302.34,627.91,.875,3.874],
      [1306.51,622.23,.676,3.027],[1312.854,620.94,.842,3.477],[1313.29,628.71,.913,3.921],
      [1312.81,633.86,1.038,3.109],[1309.32,632.63,.793,2.968]].entries())planter(x,z,r,H,i);
    for(const [x,z,c] of [[1302,630.17,teal],[1311.41,630.72,orange],[1304.29,625.98,0x36536a],
      [1300.94,633.32,teal],[1312.1,623.45,teal]]){
      const w=2.241;
      const chair=piece('bench',x,z,w,.736,0,1.122,()=>{
        for(const v of [-.829,.829]){
          k.box(v,.189,.04,.137,.38,.583,dark,'metal');
          k.box(v,.056,.04,.286,.109,.498,brass,'metal');
        }
        k.box(0,.384,0,w,.11,.708,wood,'wood');
        for(let i=-1;i<2;i++){
          k.box(i*.737,.471,.037,.714,.133,.593,c,'cloth');
          k.box(i*.737,.766,-.268,.715,.539,.122,c,'cloth',0,-.147);
        }
        for(const s of [-1,1]){
          k.box(s*1.096,.524,0,.059,.431,.64,brass,'metal');
          k.box(s*1.096,.745,0,.063,.056,.677,wood,'wood');
        }
      });
      facilities.push({owner:chair,action:'gardenRest',label:'花园长椅歇脚',seats:3,
        x,z,hx:w/2,hz:.368,base:deck,height:1.044,front:1});
    }
    // Two live platform feeds share the real train schedule and the player's
    // normal interact button. There are no extra trains or pre-rendered clips.
    function consoleAt(x,z,code){
      const line=CITY3D.railways.find(l=>l.code===code);
      if(!line)return;
      const air=code==='A',color=air?0x644697:0xab4034;
      const a=piece('platformSign',x,z,2.31,.641,0,2.316,()=>{
        k.box(0,.139,0,2.309,.278,.64,dark,'metal');
        for(const s of [-1,1]){
          k.box(s*.909,1.105,-.178,.143,2.21,.148,brass,'metal');
          k.box(s*.902,1.358,-.084,.084,1.375,.118,white,'metal');
        }
        k.box(0,1.607,-.049,2.312,1.355,.214,dark,'metal');
        k.box(0,2.247,.065,2.263,.051,.027,color,'metal');
        k.box(0,.76,.132,2.175,.113,.355,wood,'wood',0,.123);
        k.box(0,.84,.112,.516,.036,.291,0x9fd9c5,'emit',0,.123);
        for(const dx of [-.699,.699])k.cyl(dx,.823,.169,.067,.032,sun);
        k.sign(0,1.975,.069,2.18,.399,air?'A  机场快线   ·   白帆机场':'R  海湾线   ·   望潮街',
          'LIVE    /    PLATFORM VIEW',0,air?'#594183':'#9a4035','#fff2cd','');
        // Small graphic of the matching train above the viewing console.
        k.box(0,1.362,.069,2.192,.737,.015,0x1c4a56,'metal');
        k.box(0,1.388,.087,1.834,.397,.018,white,'metal');
        k.box(0,1.276,.104,1.858,.063,.021,color,'metal');
        for(let i=-3;i<=3;i++)k.box(i*.242,1.465,.112,.205,.153,.02,0x245566,'metal');
        for(const s of [-1,1]){
          k.box(s*.604,1.155,.102,.231,.081,.022,0x152934,'metal');
          k.box(s*.863,1.312,.128,.066,.051,.03,0xffde99,'emit');
        }
        k.box(0,1.089,.089,2.054,.026,.024,brass,'metal');
      });
      a.railDir=1;
      fixtures.at(-1).code=code;
      facilities.push({owner:a,action:'gardenRail',label:'看'+line.name+'站台实况',line,
        dest:line.stations.at(-1).name,x,z,hx:1.155,hz:.32,base:deck,height:2.271,front:1});
    }
    consoleAt(1310,618.934,'A');consoleAt(1312.18,625.28,'R');
    // Slender light tubes hang between real transverse beams, above the
    // planting, not across the sightline of the gallery's observation deck.
    for(let i=0;i<21;i++){
      const t=i/20,z=620.1+14.62*t,x=1311.191-9.5*t+1.563*sin(2*PI*t),y=13.47+.662*cos(2.75*PI*t);
      const start=top(x,z)+.03,stop=y+.652;
      k.beam([x,start,z],[x,stop,z],.011,dark);
      k.cyl(x,stop, z,.073,.173,tones[i%3]);
      k.cyl(x,y+.31,z,.045,.602,light,'emit');
      k.cyl(x,y,z,.054,.062,brass);
    }
    k.finish();
  }
  function contacts(plan){
    for(const r of zone)CONTACT3.wall(plan,r.x,r.h*.5,r.z,r.w,r.h,r.d,r.yaw,r.owner);
  }
  let live=null;
  function watch(ref){
    if(live?.ref===ref){live=null;return '已回到列车花园。';}
    if(!ref.line||ref.owner.broken)return '';
    const stop=ref.line.stations.find(s=>s.hubId==='marina');
    const trip=BAYRAIL.departure(stop,ref.owner.railDir);
    if(!trip)return '该方向暂不提供站台实况。';
    live={x:rat.x,y:rat.y,player:rat,start:G.t,ref,stop,side:trip.side};
    return trip.label+'。移动或再次操作退出实况。';
  }
  function camera(cam){
    if(!live)return;
    const {player,start,x,y,ref,stop}=live;
    const dt=G.t-start;
    if(dt>10||dt<0||rat!==player||Math.hypot(rat.x-x,rat.y-y)>.078*TILE||
       G.inBuilding?.id!==F.id||G.inBuilding.level!==3||G.over||G.floor||rat.deck||
       ref.owner.broken||ref.owner._hidden||G.inBuilding.riding||!TIDE_MARINA.open()){
      live=null;
      return;
    }
    // A real view along the waiting track. Exit immediately on movement.
    const eye=ref.line.at(stop.s-15.66,live.side*4.62),look=ref.line.at(stop.s-1.38,live.side*3.77);
    cam.position.set(eye.x,eye.y+2.18,eye.z);
    cam.lookAt(look.x,look.y+2.02,look.z);
    cam.updateMatrixWorld(true);
  }
  return {build,contacts,fixtures:()=>fixtures,services:()=>facilities,watch,camera,watching:()=>live?.ref?.line?.code||''};
})();

