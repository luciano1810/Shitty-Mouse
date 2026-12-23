// 新湾城 — the public concourse and the paid rail area have separate lifts.
const NEWBAY=(()=>{
  const id='xinwancheng',ink=0x143f47,stone=0xede6d9,gold=0xb68253;
  const {Kit}=TIDE_KIT,pi=Math.PI;
  let facade;
  const fixtures=new Map(),lining=[];
  function enclosure(k,skin){
    lining.length=0;
    const liner=new THREE.BoxGeometry().toNonIndexed();
    for(let l=0;l<3;l++){
      const base=3.6*l,h=l===2?2.79:3.6;
      for(const {x,z,w,yaw} of newBayShell.edges){
        if(!l&&Math.abs(x-newBayTree.x)<(z<221?8:6)&&Math.abs(z-221)>15)continue;
        // Breaches remove whole triangles, just like the outer skin.
        skin.piece(liner,TIDE_KIT.frame(x,base+h/2,z,yaw).scale(new THREE.Vector3(w,h+.035,.21)),stone,'stone');
        lining.push({x,z,w,yaw,level:l+2,broken:false});
      }
    }
    // Bridge the recessed returns up to the two street thresholds.
    for(const [z,d,w] of [[203.29,.84,16],[238.11,2.08,12]])
      k.box(newBayTree.x,-.114,z,w,.302,d,stone);
    // Wrap the paid lift, leaving its moving cabin and door pockets hollow.
    for(const sign of [-1,1]){
      k.box(629.15+sign*1.34,1.4,216.5,.10,17.4,2.78,stone);
      k.box(629.15,1.4,216.5+sign*1.34,2.61,17.4,.10,stone);
    }
  }
  function contacts(p){
    for(const args of fixtures.get(p.level)||[])CONTACT3.bayFixture(p,...args);
    // The preview lobby participates in street contacts too. Keep the jambs
    // solid on both approaches without closing the outermost metre of floor.
    for(const b of newBayShops.bays)if(b.level===p.level){
      CONTACT3.bayFixture(p,b.x,b.z-.245,4.8,.49,0,2.45,0,false);
      CONTACT3.bayFixture(p,b.x,b.z-.65,2.79,.39,0,.5,0,false);
      for(const s of [-1,1])CONTACT3.bayFixture(p,b.x+s*1.878,b.z-.52,1.04,.22,0,2.42,0,false);
    }
    if(p.level===2)for(const {cx,nz,piers} of newBayArcades){
      for(const [u,v,w,h,d] of piers)CONTACT3.bayFixture(p,cx-u,221+nz*v,w,d,0,h,0,false);
    }
    if(p.level===6)for(const [x,z,w,d,h] of lobbyFurniture)
      CONTACT3.bayFixture(p,newBayTree.x+x,224.2+z,w,d,0,h,0,false);
    if(p.level>=2&&p.level<=4){
      for(const e of lining)if(e.level===p.level)
        CONTACT3.bayFixture(p,e.x,e.z,e.w,.21,0,3.6,e.yaw,false,e);
      const {offset,half,toe,top}=newBayGallery;
      for(const side of [-1,1]){
        const x=newBayTree.x+side*offset;
        for(const d of [-1,1])CONTACT3.bayFixture(p,x+d*half,221,.1,top-toe,0,1.15,0,false);
        // Keep side entries out of the stair void. The two mouths are
        // traversed by galleryFlight before ordinary room collision.
        CONTACT3.bayFixture(p,x,221,half*2,top-toe-.96,0,3.3,0,false);
        if(p.level===4)CONTACT3.bayFixture(p,x,toe,half*2,.1,0,1.1,0,false);
      }
      if(p.level>2){
        const {x,z,w,d}=newBayEntry();
        CONTACT3.bayFixture(p,x,z,w+.14,d+.14,0,3.4,0,false);
        const rx=newBayAtrium.rx+.05,rz=newBayAtrium.rz+.05;
        for(let i=0;i<72;i++){
          const a=(i+.5)*pi/36,u=rx*Math.sin(a),v=rz*Math.cos(a);
          CONTACT3.bayFixture(p,newBayTree.x+rx*Math.cos(a),221+rz*Math.sin(a),
            Math.hypot(u,v)*pi/36+.03,.15,0,newBayAtrium.top,Math.atan2(-v,-u),false,{parapet:true});
        }
      }
    }
    if(p.level===2){
      const {hub}=newBayEntry();
      // The street walls stop at the actual face of the entrance, not at
      // the next metre of the indoor grid. Leave the turning apron open.
      const q=CITY3D.entryPoint(hub,0,(BAYENTRY.outer-1.46)/2);
      CONTACT3.bayFixture(p,q.x,q.z,BAYENTRY.outer+1.46,3.03,0,3.08,0,false);
      for(const b of [-1.86,3.48]){
        const q=CITY3D.entryPoint(hub,4.18,b);
        CONTACT3.bayFixture(p,q.x,q.z,.19,.19,0,3.23,0,true);
      }
    }
    if(p.level===0){
      for(const x of [600,606,612,618,629,635,641])CONTACT3.bayFixture(p,x,237.49,4.7,1,0,1.09,0,false);
      const {x,half,top,run}=newBayMarketSteps;
      for(const s of [-1,1])CONTACT3.bayFixture(p,x+s*half,top-run/2-.3,.17,run+.75,0,1.12,0,false);
      CONTACT3.bayFixture(p,x,top-run-.34,2*half,.23,0,1.12,0,false);
    }
    if(p.level<=4)CONTACT3.bayFixture(p,629.15,216.5,2.78,2.78,0,3.4,0,false);
    if(p.level===1)for(const [x,z,kind] of newBayRoads.parked){
      const spec=A3.fleet[kind];
      CONTACT3.bayFixture(p,x,z,spec.wid*1.16,spec.len*1.16,0,1.42,0,false);
    }
  }
  function breach(h){
    if(!facade)return;
    const changes=[],removed=lining.filter(e=>!e.broken&&e.level===h.lv+2&&
      Math.abs((e.x-h.cx)*h.nz-(e.z-h.cz)*h.nx)<1.16&&Math.abs((e.x-h.cx)*h.nx+(e.z-h.cz)*h.nz)<5.2);
    for(const e of removed)e.broken=true;
    for(const m of facade.children){
      if(!m._kitBaked)continue;
      const attr=m.geometry.attributes.position,a=attr.array;
      for(let j=0;j<a.length;j+=9){
        const y=(a[j+1]+a[j+4]+a[j+7])/3;
        if(y<h.base-.05||y>h.base+3.27)continue;
        const dx=(a[j]+a[j+3]+a[j+6])/3-h.cx,dz=(a[j+2]+a[j+5]+a[j+8])/3-h.cz;
        if(Math.abs(dx*h.nz-dz*h.nx)>1.16||Math.abs(dx*h.nx+dz*h.nz)>5.2)continue;
        changes.push([attr,j,a.slice(j,j+9)]);
        for(let i=3;i<9;i++)a[j+i]=a[j+i%3];
      }
      attr.needsUpdate=true;
    }
    return ()=>{for(const e of removed)e.broken=false;for(const [attr,j,tri] of changes){attr.array.set(tri,j);attr.needsUpdate=true;}};
  }
  // The display model is cut away below grade. In play the two basements
  // have retaining walls, an enclosed transfer shaft and a full lift lobby.
  // Local north-facing view. Keep the entire 3.4 m doorway unobstructed.
  const lobbyFurniture=[
    [-3.61,.16,3.6,.29,2.88],[3.61,.16,3.6,.29,2.88],
    [-3.14,.64,2.35,.64,.46],[3.02,.59,1.51,.59,1.67],
    [-4.88,.62,1,.69,.71],[4.88,.62,1,.69,.71]
  ];
  function stationLobby(k){
    const oak=0xba804a,edge=0xebbe83,light=0xffebba,frame=0x18373b;
    k.at(newBayTree.x,16.25,224.2,0,()=>{
      // The ceiling fins turn down into the wall panelling at each end.
      k.box(0,2.994,1.18,10.83,.105,2.36,frame);
      for(let j=0;j<15;j++){
        const z=.13+j*.15;
        k.box(0,2.899,z,10.78,.108,.084,j%3===1?edge:oak);
        if(j===3||j===13)k.box(0,2.837,z,10.61,.018,.061,light,'emit');
      }
      for(const s of [-1,1]){
        const u=3.61*s;
        k.box(u,1.44,.12,3.6,2.88,.21,frame);
        for(let i=-12;i<=12;i++)k.box(u+i*.143,1.74,.252,.104,2.15,.062,i%3?oak:0xd0975e);
        k.box(u,.337,.22,3.59,.67,.176,ink);
        k.box(u,.68,.264,3.59,.036,.148,edge);
        k.box(1.78*s,1.29,.16,.042,2.53,.043,light,'emit');
        k.box(u,2.64,.316,3.49,.049,.135,light,'emit');
        // Cast planters with a brass lip and two layers of foliage.
        k.box(s*4.88,.335,.62,.98,.67,.67,0x456462);
        k.box(s*4.88,.685,.62,1,.056,.69,edge);
        for(let j=-2;j<=2;j++)for(const d of [-1,1]){
          k.ellipse(s*4.88+j*.16,.81+.03*Math.cos(j),.62+d*.12,.26,.35,.29,j%2?0x69975c:0x89af6c);
          k.ellipse(s*4.88+j*.146,1.07+.087*Math.sin(j),.62+d*.09,.148,.81,.105,
            d===1?0x49815a:0x336547,'stone',0,d*.26,-j*.29);
        }
        // Bronze joints and a tactile strip lead into the fare hall.
        k.box(s*1.57,.008,1.31,.036,.012,2.62,gold);
        for(let i=0;i<7;i++)k.box(s*1.27,.014,.2+i*.33,.155,.021,.264,0xd3a04e);
      }
      for(const z of [.22,.32,.42])k.box(0,.013,z,2.95,.017,.047,0xe4b75c);
      // Route diagram over the bench. Use the rail plan for adjacent stops.
      const line=CITY3D.railways.find(l=>l.id==='red');
      const index=line.stations.findIndex(s=>s.id==='central');
      k.box(-3.32,1.72,.33,2.85,1.36,.097,frame);
      k.box(-3.32,1.72,.387,2.74,1.24,.027,0xf6e7c7);
      k.sign(-3.32,2.114,.409,2.74,.42,'R   海湾线','',0,'#154049','#ffefcf');
      k.box(-3.32,1.677,.419,2.61,.037,.022,0xb78846);
      for(const d of [-1,0,1]){
        const x=-3.32+d*.88;
        k.cyl(x,1.677,.443,d?.058:.094,.039,frame,'metal',pi/2);
        k.cyl(x,1.677,.465,d?.032:.056,.015,d?stone:0xe7b74f,'metal',pi/2);
        k.sign(x,1.382,.423,.84,.236,line.stations[index+d].name,'',0,'#f6e7c7','#16393c',null);
      }
      for(const dx of [-.85,.85]){
        k.box(-3.14+dx,.212,.64,.112,.424,.53,frame);
        k.box(-3.14+dx,.56,.63,.058,.39,.47,frame);
      }
      for(let i=0;i<5;i++)k.box(-3.14,.417,.388+i*.126,2.35,.086,.109,i%2?oak:edge);
      for(let i=0;i<3;i++)k.box(-3.14,.583+i*.117,.354,2.35,.094,.064,oak);
      // Recessed information kiosk with a lit screen and physical controls.
      k.sign(3.06,2.19,.337,1.86,.393,'列车查询','',0,'#154049','#ffefcf');
      k.box(3.02,.82,.559,1.49,1.64,.504,frame);
      k.box(3.02,.44,.804,1.34,.641,.072,0x447274);
      k.box(3.02,1.19,.803,1.29,.65,.072,0x122d36);
      k.sign(3.02,1.221,.858,1.14,.496,'到站时间','R  海湾线     B  中央线',0,'#1e545a','#ffde88');
      k.box(3.02,.839,.75,1.51,.063,.277,edge);
      k.box(2.817,.571,.847,.607,.103,.027,frame);
      k.box(2.817,.592,.866,.56,.024,.013,light,'emit');
      for(let i=0;i<3;i++)k.cyl(3.29+i*.11,.583,.855,.034,.04,i===0?0x75dec4:edge,'emit',pi/2);
    });
  }
  function underground(k){
    const {left,right,north,south,garageLeft,garageRight}=newBayRoads.basement;
    const tile=0xe3ded1,wall=0xd3d6cb,steel=0x394e52,light=0xfff0c7;
    const core=newBayCore;
    const {x,half,top,run,steps}=newBayMarketSteps;
    const toe=top-run;
    const blue=CITY3D.railways.find(l=>l.id==='blue').stations.find(s=>s.id==='central-b');
    const base=blue.hallHeight,dy=(-7.2-base)/steps,dz=run/steps;
    const start=blue.z+14;
    // The stair belongs to the permanent shell so neither landing vanishes
    // when control passes between the rail and retail movement systems.
    k.box(x,base-.14,(start+toe)/2,half*2,.28,toe-start+.18,tile);
    for(let j=0;j<steps;j++){
      const z=toe+j*dz,h=base+dy*(j+1);
      k.box(x,h-.15,z+dz/2,2*half,.3,dz+.006,tile);
      k.box(x,h+.005,z+.033,2*half,.012,.059,0xd19640);
    }
    k.box(x,-6.83,start+.02,half*2,1.43,.16,wall);
    for(const s of [-1,1]){
      const a=x+s*half;
      k.box(a,(base-6.12)/2,(start+top)/2,.14,-6.12-base,top-start+.07,wall);
      k.box(a,-6.11,(start+top)/2,.17,.079,top-start+.08,steel);
      k.box(a-s*.12,base+dy*steps/2+.84,top-run/2,.068,.075,Math.hypot(run,dy*steps),steel,'metal',0,-Math.atan2(dy*steps,run));
      for(let j=0;j<=5;j++){
        const z=toe+j*run/5,h=base+dy*steps*j/5+.84;
        k.beam([a,h-.1,z],[a-s*.12,h,z],.027,steel);
      }
      k.box(a,-5.56,top,.16,3.27,.16,ink);
    }
    k.sign(x,-4.78,top+.1,3.03,.64,'B   中央线  ↓','B3  站厅     /     B4  站台',0,'#133b55');
    k.box(x,-7.18,top+.22,2.96,.028,.28,0xe5ae4e);
    for(let i=0;i<7;i++)k.box(628.7+i*.84,-7.186,232.2,.61,.014,.091,gold);
    k.box(x,-7.186,230.3,.09,.014,3.86,gold);
    for(const s of [-1,1]){
      k.box(x+s*.25,-7.183,231.96,.65,.016,.083,gold,'metal',s*.68);
      k.box(x+s*(half-.09),-6.45,top+.09,.054,1.34,.038,light,'emit');
    }
    // A flush threshold bridges the narrow seam between 5F and the red hall.
    k.box(newBayTree.x,16.168,224.13,3.6,.16,.58,tile);
    for(const s of [-1,1])k.box(newBayTree.x+s*1.78,17.76,224.24,.14,3.04,.21,ink);
    k.sign(newBayTree.x,18.81,224.42,3.49,.66,'R   海湾线  ↑','5F  站厅     /     4F  站台',0,'#143f47');
    stationLobby(k);
    for(const level of [0,1]){
      const end=level?south:newBayRoads.basement.marketSouth;
      const y=level?-3.6:-7.2,accent=level?0x954d32:0x176360;
      const floor=(l,t,r,b)=>k.box((l+r)/2,y-.16,(t+b)/2,r-l,.32,b-t,tile);
      slabPanels3(left-.2,north-.2,right+.2,end+.2,level?core:[[x-half,start,x+half,top]],floor);
      // Back the ceiling even where the sculpted storey above steps in.
      slabPanels3(left-.2,north-.2,right+.2,end+.2,core,(l,t,r,b)=>
        k.box((l+r)/2,y+3.235,(t+b)/2,r-l,.11,b-t,0xeae5d8));
      function face(x,z,len,yaw){
        k.at(x,y,z,yaw,()=>{
          k.box(0,1.63,-.12,len+.02,3.7,.24,wall);
          k.box(0,.13,.012,len,.26,.04,steel);
          k.box(0,1.07,.015,len,.48,.05,accent);
          k.box(0,1.36,.017,len,.035,.05,gold);
          k.box(0,2.98,.06,len,.12,.14,accent);
          for(let i=1,n=Math.ceil(len/3.6);i<n;i++)k.box(len*(i/n-.5),1.55,.015,.026,2.91,.035,0xaab5ae);
        });
      }
      face((left+right)/2,north,right-left+.46,0);
      face(left,(north+end)/2,end-north,pi/2);
      face(right,(north+end)/2,end-north,-pi/2);
      if(level){
        face((left+garageLeft)/2,south,garageLeft-left+.04,pi);
        face((right+garageRight)/2,south,right-garageRight+.04,pi);
      }else{
        face((left+right)/2,end,right-left+.46,pi);
        // Six metres of clear forecourt, with both destinations readable
        // while facing south out of the car. East is on the left.
        k.box(623.5,y+1.39,end-.066,5.95,1.17,.09,steel);
        k.sign(623.5,y+1.39,end-.13,5.8,1.08,'←  B 中央线       生鲜区  →','B3  站厅                  B2  海风超市',pi,'#175652');
        // Low directional markings remain visible from the player's camera.
        for(const s of [-1,1]){
          for(const d of [-1,1])k.box(623.5+s*1.46,y+.018,232.2+d*.134,.54,.018,.087,
            gold,'metal',s*d*.62);
          k.box(623.5+s*3.36,y+.018,232.2,2.72,.018,.077,gold);
        }
        for(const z of [233.15,236.65])k.box(619,y+3.118,z,48,.1,.15,light,'emit');
        for(const x of [600,606,612,618,629,635,641]){
          k.box(x,y+.36,237.49,4.6,.72,.98,accent);
          k.box(x,y+.73,237.49,4.7,.09,1,0xbd8961);
          for(let j=-4;j<=4;j++){
            k.box(x+j*.5,y+.846,237.5,.46,.16,.86,0x855531);
            for(const v of [-.21,.21])k.ellipse(x+j*.5,y+.98,237.5+v,.38,.26,.37,
              [0xd79032,0x9fb64a,0xd86344][(j+x)%3]);
          }
        }
      }
      // Keep the paid transfer lift isolated from the public concourses.

      for(const x of [597,609,621,633,641]){
        k.box(x,y+3.14,221.15,.19,.07,14.5,light,'emit');
        k.box(x,y+3.14,231,.16,.07,2.7,light,'emit');
      }
      for(const x of [608,634])k.box(x,y+3.12,231,21,.085,.18,light,'emit');
      for(const x of (level?[599,609,639]:[599,611,637]))k.sign(x,y+1.86,end-.05,3.4,.68,
        level?'B1   湾巷书市':'B2   海风超市','',pi,level?'#844435':'#175652');
    }
  }
  function forecourts(k,ox,oz){
    const street=(x,z,w,d,h,c,round=false)=>{
      if(round)k.cyl(x,.038+h/2,z,w/2,h,c,'stone');
      else k.box(x,.038+h/2,z,w,h,d,c);
      CONTACT3.cityPart(x,z,w,d,.038,h,0,round);
    };
    // Follow the root balls and seat plinths of the shared design at street level.
    for(const s of [-1,1]){
      for(let i=0;i<4;i++){
        const bed=newBayPlanter(s,i);
        CONTACT3.cityPart(ox-bed.x,oz-bed.z,2*bed.r,2*bed.r,0,.29,0,true);
        CONTACT3.cityPart(ox-s*8,oz-22-2.6*i,1.5,.68,0,.48);
      }
      for(const u of [12,20,28]){
        CONTACT3.cityPart(ox-u*s,244,6.4,3.25,0,.64);
        CONTACT3.cityPart(ox-u*s,241.86,4.8,.72,0,.64);
      }
    }
    // Paving inlays continue the two entrances. Leave the board sightline
    // and the chapter-three ribbon ceremony clear of furniture and trees.
    for(const [x,z,dir,length] of [[624.5,203,-1,12],[619.5,239,1,5]]){
      for(const s of [-1,1]){
        const line=t=>[x+s*(2.55+1.6*t*t*t),z+dir*t*length];
        for(let i=0;i<16;i++){
          const [a,b]=line(i/16),[u,v]=line((i+1)/16);
          k.box((a+u)/2,.041,(b+v)/2,Math.hypot(a-u,b-v)+.003,.006,.084-i*.003,0x828889,
            'stone',Math.atan2(b-v,u-a));
        }
        for(let i=1;i<length;i+=3){
          const [a,b]=line(i/length);
          k.box(a-s*.16,.043,b,.086,.009,.39,0xffedbd,'emit');
        }
      }
    }
    for(const x of [580.6,657.13])for(const z of [208,225,235]){
      street(x,z,1.42,3.48,.49,stone);
      k.box(x,.56,z,1.26,.11,3.32,0x537f55);
      k.cyl(x,1.44,z,.109,1.78,0x895f41);
      k.ellipse(x,2.93,z,2.05,2.84,2.1,0x508957);
      k.ellipse(x+.32,3.29,z-.23,1.58,2.3,1.63,0x90ad63);
      street(x,z+2.36,1.34,.62,.43,0xaf8154);
    }
    for(const [x,z,yaw,txt,sub] of [[614.7,195,pi,'新湾城   北门','商场  ·  地铁换乘'],
      [624,244,0,'新湾城   南门','商场客梯   /   B1 停车场']]){
      street(x,z,1.58,.32,2.05,ink);
      k.sign(x,1.54,z+.17*Math.cos(yaw),1.48,.66,txt,sub,yaw);
      k.box(x,2.11,z,1.6,.05,.34,0xffebb4,'emit');
    }
  }

  function build(){
    const root=new THREE.Group(),mall=new THREE.Group(),k=new Kit(mall,0),T=THREE;
    root.userData.mall=mall;root.add(mall);
    facade=new T.Group();mall.add(facade);
    const skin=new Kit(facade,0);
    k.readableBack=true;
    root.name='海湾中央站 · 新湾城';
    const {x:ox,z:oz}=newBayFrame;
    const transform=new T.Matrix4().makeRotationY(pi).setPosition(ox,0,oz);
    const {shape,paneAt,label}=newBayGeometry(T,mesh);
    fixtures.clear();
    const {floors}=CITY3D.getBuilding(id);
    let group=2,level=null;
    function layer(name,offset,floor,part){
      group=part;
      level=floor;
    }
    // Collect solids from the same modelling calls as the rendered shops.
    function solid(level,x,y,z,w,h,d,yaw=0,disc=false){
      if(level==null||h<.025||w===2.4&&d<.43)return;
      const base=floors[level].y,lo=y-base-h/2;
      if(lo>2.45||lo+h<.11)return;
      if(!fixtures.has(level))fixtures.set(level,[]);
      const [wx,wz]=newBayFrame.point(x,z);
      fixtures.get(level).push([wx,wz,w,d,lo,lo+h,yaw,disc]);
    }
    function mesh(geo,c,x=0,y=0,z=0,r=0,rz=0){
      geo.rotateZ(rz).rotateY(r).translate(x,y,z);
      geo=shape(geo,group,x,y,z);
      const wall=group===7||group===8&&geo.type!=='ExtrudeGeometry'&&y>0;
      if(wall&&geo.index)geo=geo.toNonIndexed();
      (wall?skin:k).piece(geo,transform.clone(),parseInt(c,16),c==='90ced6'?'glass':'stone');
    }
    function box(c,x,y,z,w,h,d,r,rz){solid(level,x,y,z,w,h,d,r);mesh(new T.BoxGeometry(w,h,d),c,x,y,z,r,rz);}
    function cyl(c,x,y,z,r,h,t=r){solid(level,x,y,z,2*r,h,2*r,0,true);mesh(new T.CylinderGeometry(t,r,h,24),c,x,y,z);}
    function sign(text,x,y,z,w,h,hanging=false,yaw=0){
      const [a,b,angle]=label(group,x,y,z,yaw);
      // Model labels are annotations. Hang store names above the open shopfront.
      if(group>=3&&group<=5){
        if(text==='客梯'||text==='步梯'||text==='下楼')return;
        if(group===5)y-=.56;
        h=.52;w=4.4;
      }
      if(group>=12){h=.54;w=Math.min(4.4,w);}
      k.sign(ox-a,y,oz-b,w,h,text,'',pi+angle,'#143f47','#fffdf1','#cba271');
    }
    // A whole stocked island shares one solid, including the recessed toe kick.
    function stockShelf(x,y,z,produce){
      solid(level,x,y+.63,z,3.5,1.26,1.12);
      const timber=0xb77943,frame=produce?0x235952:0x543f36;
      const colors=produce?[0xa3bc52,0xe69a36,0xc55235,0x76a25a,0xf0c054]:
        [0x3b7278,0xbc653c,0xd5ad60,0xf8e6c6,0x42506a,0x813f46];
      const put=(u,v,w,a,b,d,c)=>k.box(ox-x+u,y+v,oz-z+w,a,b,d,c);
      put(0,.13,0,3.39,.26,.98,frame);
      put(0,.72,0,3.46,1.06,.085,frame);
      for(const side of [-1,1])put(side*1.71,.73,0,.08,1.05,1.1,timber);
      for(let j=0;j<3;j++){
        const h=.285+.335*j;
        put(0,h,0,3.5,.063,1.12,timber);
        for(const s of [-1,1]){
          for(let i=0;i<6;i++){
            const u=(i-2.5)*.552,t=Math.floor(Math.abs(x))+i+j*2+(s+1);
            if(produce){
              put(u,h+.103,.29*s,.52,.142,.47,frame);
              for(const a of [-1,1])put(u+a*.119,h+.202,.31*s,.218,.128+.04*((t+a)%3),.35,colors[t%5]);
            }else{
              for(let a=-1;a<=1;a++)put(u+a*.168,h+.162,.268*s,.151,.248+.024*Math.cos(a+t),.375,colors[(t+a)%6]);
            }
            put(u,h+.004,.561*s,.15,.049,.01,0xfff4cc);
          }
        }
      }
    }
    const shop=(l,i)=>BAY_INTERIORS.shop(k,l,i,solid.bind(null,l+2));
    const counter=(x,y,label,i,j)=>BAY_INTERIORS.counter(k,x,y,label,i,j,solid.bind(null,1-i));
    const parts=newBayParts({T,stockShelf,shop,counter,white:'fffdf1',mesh,box,cyl,sign,paneAt,layer,metal:'213e49',
      clear:'90ced6',directX:-9.685263,directZ:4.5,roof:newBayRoof,indoor:true});
    parts.landscape();
    parts.galleries();
    enclosure(k,skin);
    parts.annex();
    underground(k);
    BAY_INTERIORS.common(k);
    parts.envelope();
    slabPanels3(ox-11.4,221,ox+11.4,238,newBayCore,(l,t,r,b)=>
      k.box((l+r)/2,10.32,(t+b)/2,r-l,.44,b-t,0xf5f5ed));
    k.sign(624.5,2.98,202.87,4.35,.65,'北门    NORTH','',pi);
    k.sign(619.5,2.98,239.2,4.35,.65,'南门    SOUTH','',0);
    forecourts(k,ox,oz);
    const road=new Kit(root,0);
    road.readableBack=true;newBayRoads.build(road);road.finish();skin.finish();
    k.finish();
    for(const m of [...mall.children,...facade.children])if(m._kitBaked){
      const base=m.material;
      m.material=base.clone();m.material.side=T.DoubleSide;m.material.tideSurface=base.tideSurface;
    }
    return root;
  }

  // These primitives are emitted by the regular furniture batch, so breakage
  // and collisions include the appliance as well as the counter below it.
  function workbench(o,box,cyl){
    const key=o.bayKey,s=o.front,steel=0x29434a,oak=0xb07949;
    const audio=['mix','sound','listen'].includes(key);
    const office=['review','dispatch','draft','print','bind','map'].includes(key);
    const base=audio?0x493556:office?0x275966:0x35685b;
    // The backing stays inside the workstation footprint, clear of the aisle.
    box(base,.96,2.19,.075,0,.04,-s*.445);
    for(const x of [-.46,.46])box(oak,.045,2.21,.065,x,.04,-s*.394);
    box(gold,.98,.045,.146,0,2.2,-s*.405,'metal');
    box(0xffedbe,.84,.025,.098,0,2.168,-s*.398,'emit');
    if(audio){
      for(let i=-5;i<=5;i++){
        const h=.1+.27*Math.abs(Math.sin(i*2.3+.65));
        box(steel,.059,1.16,.04,i*.074,.983,-s*.379);
        box(i%2?0x78dbca:0xffc874,.032,h,.026,i*.074,1.83-h/2,-s*.342,'emit');
      }
    }else if(office){
      box(0xdcd9c2,.73,.441,.035,0,1.648,-s*.39);
      for(let j=0;j<4;j++)box(steel,.52-j*.066,.027,.016,-j*.033,1.731+j*.074,-s*.36);
    }else{
      box(oak,.8,.045,.24,0,1.63,-s*.29);
      for(let i=-2;i<=2;i++){
        cyl(i%2?stone:0x80a689,.058,.212,i*.145,1.675,-s*.276);
        cyl(gold,.061,.032,i*.145,1.887,-s*.276);
      }
    }
    box(base,.91,.82,.75,0,.04,0);
    box(oak,.99,.074,.84,0,.86,0);
    for(const x of [-.22,.22]){
      box(steel,.41,.63,.024,x,.14,.38*s);
      box(gold,.19,.028,.035,x,.65,.4*s,'metal');
    }
    const screen=(w,h,y)=>{
      box(steel,w,h,.08,0,y,-.25*s);
      box(0x92ddc7,w-.065,h-.066,.016,0,y+.033,-.202*s,'emit');
      for(let i=0;i<4;i++)box(0x215060,w*(.33+i*.09),.017,.009,0,y+.068+i*.049,-.19*s);
    };
    if(audio){
      box(steel,.88,.102,.44,0,.94,.068*s);
      for(let i=-4;i<=4;i++){
        box(0xb0abab,.012,.012,.26,i*.087,1.05,.065*s);
        box(i%2?gold:stone,.052,.038,.059,i*.087,1.062,Math.sin(i*2)*.112);
      }
      for(const x of [-.327,.327]){
        box(steel,.22,.46,.2,x,.94,-.25*s);
        for(const h of [1.06,1.27])box(0x87999d,.119,.12,.025,x,h,-.14*s);
      }
      screen(.38,.27,1.14);
    }else if(key==='weigh'){
      cyl(0xadb6b5,.34,.102,0,.942,0);
      cyl(0x596a60,.305,.043,0,1.05,0);
      for(let i=0;i<5;i++)cyl(i%2?0xde8a36:0x87be56,.086,.147,.18*Math.cos(i*1.257),1.1,.18*Math.sin(i*1.257));
      screen(.46,.18,1.31);
    }else if(key==='print'||key==='bind'){
      box(steel,.82,.28,.59,0,.94,0);
      box(stone,.78,.07,.54,0,1.23,0);
      box(ink,.65,.075,.046,0,1.04,s*.298);
      box(0xfffaed,.49,.016,.19,0,1.05,s*.32);
    }else if(key==='draft'||key==='map'||key==='review'){
      box(0x508bab,.79,.019,.6,0,.94,0);
      for(let i=-2;i<=2;i++)box(stone,.42+.11*Math.cos(i),.01,.014,.041*i,.961,i*.094);
      for(const x of [-.36,.36])box(stone,.045,.048,.56,x,.967,0);
    }else if(office){
      screen(.86,.46,1.12);
      box(steel,.63,.035,.22,0,.94,s*.13);
    }else if(key==='brew'){
      box(steel,.63,.59,.37,0,.94,-s*.18);
      box(gold,.56,.23,.25,0,1.28,s*.07);
      for(const x of [-.146,.146])cyl(stone,.098,.16,x,.94,s*.126);
    }else{
      box(steel,.85,.04,.64,0,.94,0);
      cyl(stone,.3,.048,0,.99,0);
      cyl(key==='prep'?0x92b653:0xe2a041,.24,.078,0,1.04,0);
      if(key==='cook'){
        box(steel,.86,.41,.1,0,1.12,-s*.3);
        box(0xf19a47,.6,.12,.025,0,1.31,-s*.24,'emit');
      }
    }
  }
  const actions={
    cold:'领取冰鲜虾',weigh:'称配菜',spice:'取海苔碎',
    map:'查找旧版地图',ticket:'查看寄存凭条',bind:'装订旅行手册',bag:'开启寄存柜',
    lost:'领取寻物委托',water:'给花盆浇水',departures:'查两线到站时间',guide:'查询委托进度',
    sound:'录制钟声',listen:'试听海浪',sample:'切换音色并试听',mix:'合成进站曲',
    prep:'清洗食材',cook:'烤制焗饭',snack:'尝一块奶酪',meal:'领取焗饭',
    brew:'喝手冲咖啡',draft:'绘制疏导图',pause:'歇脚恢复体力',print:'打印校样',
    sync:'同步客流数据',dispatch:'发布疏导图',review:'校对站台方向'
  };
  function decorate(group,p){
    const k=new Kit(group,0),x=p.x0,z=p.y0;
    k.readableBack=true;
    BAY_INTERIORS.wallBays(k,p.level);
    const tones=[0x286257,0x843f38,ink,0x4a4469,0x934729,0x345962,0x263952];
    if(p.level===6){
      k.sign(p.flight.x-p.flight.mid,.51,p.flight.front+.026,1.18,.43,'下楼  →','4F  共享办公',0,'#193d43');
    }
    const tone=tones[p.level],bg='#'+tone.toString(16),indicators=[];
    for(const a of p.bayPoints){
      const side=a.front,px=x+a.gx,pz=z+a.gz;
      const ceiling=p.level<2?3.18:p.level<4?3.3:p.level===4?2.6:p.level===5?4.26:3.7;
      const signY=p.level===4?2.387:2.57,signH=p.level===4?.34:.53;
      for(const dx of [-.7,.7])k.cyl(px+dx,(ceiling+signY+signH*.45)/2,pz,.019,ceiling-signY-signH*.45,ink);
      k.box(px,signY,pz,2.25,signH,.098,tone);
      k.sign(px,signY,pz+.055*side,2.21,signH-.02,a.label,p.level===4?'':p.label+'  /  '+actions[a.key],side>0?0:pi,bg);
      const index=jobs.findIndex(j=>j.some(q=>q[0]===a.key));
      if(index>=0){
        const step=jobs[index].findIndex(q=>q[0]===a.key);
        for(const [status,color] of [[0,0x708381],[1,0xffc651],[2,0x67e5b2]]){
          const lamp=new THREE.Group(),kit=new Kit(lamp,0);
          kit.box(px,signY-signH/2-.018,pz,2.17,.044,.106,color,'emit');
          kit.finish();group.add(lamp);
          indicators.push({lamp,a,index,step,status});
        }
      }
      if(a.key&&a.key!=='exit'){
        k.box(px,(p.surfaceY||0)+.016,pz+side,1.17,.016,.7,tone);
        k.box(px,(p.surfaceY||0)+.03,pz+side*1.32,1.16,.015,.05,gold);
      }
    }
    if(p.level!==0)k.sign(623.5,2.58,231,4.8,.59,
      p.label+'   '+p.tenant,'客梯      NEW BAY CITY      楼梯 →',0,bg);
    k.finish();
    const refresh=()=>{
      for(const {lamp,a,index,step,status} of indicators){
        const n=G.newBay?.steps?.[index]||0;
        lamp.visible=!a.object?.broken&&status===(n===step?1:n>step?2:0);
      }
    };
    refresh();return refresh;
  }
  function nearby(p){
    if(G.floor||G.inPipe||rat.deck||CITYBREACH.ruined(id)||CITYGAME.onStairs())return [];
    const out=[];
    function add(key,label,x,z,r){
      const dist=Math.hypot(rat.x-40*x,rat.y-40*z);
      if(dist<=r*40)out.push({kind:'street',ref:{newBay:key},label,verb:label,x:x*40,y:z*40,r:r*40,dist,
        anchor:{x,z,base:p?.floorY||0,h:1.55,hx:.42,hz:.35}});
    }
    if(p)for(const b of newBayShops.bays)if(b.level===p.level){
      if(b.pages)add(b.key,'翻阅《'+b.title+'》',b.x,b.z-.92,1.34);
      else add('pause','歇脚恢复体力',b.x,b.z-.92,1.34);
    }
    if(p?.level>=2&&p.level<=4)for(const i of [0,2,3,5]){
      const {x,z,s}=newBayShops.store(p.level-2,i);
      if((rat.x/TILE-x)*s> -5.24)continue;
      const l=p.level-2;
      add(['pickup','audition','tray'][l],['查看自提单','试听进站曲','敲响餐盘'][l],x-s*5.43,z,1.74);
    }
    if(p?.level===6&&rat.y/TILE>225.03){
      add('departures',actions.departures,newBayTree.x+3.02,225.19,1.18);
      add('pause','候车区歇脚',newBayTree.x-3.14,225.27,1.1);
    }
    if(p)for(const a of p.bayPoints){
      const x=p.x0+a.gx,z=p.y0+a.gz;
      if(!a.key||a.object?.broken||(rat.y/40-z)*a.front<.3)continue;
      const label=a.key==='dispatch'&&G.newBay?.steps?.[3]===5?'查两线到站时间':
        a.key==='mix'&&G.newBay?.steps?.[2]===3?'回放进站曲':actions[a.key];
      add(a.key,label||a.label,x,z+a.front*.68,1.18);
    }
    return out;
  }
  // Each errand has its own cursor so a transfer or a second errand never
  // overwrites a delivery. Rewards are once per run, including after re-entry.
  const jobs=[
    [['cold','B2 冷链取货','领到一盒冰鲜虾'],['weigh','B2 蔬果称重','配好两份蔬菜'],['prep','3F 备餐台','洗净食材'],['cook','3F 焗饭厨房','焗饭出炉'],['meal','3F 取餐窗口','分到一份芝士焗饭']],
    [['lost','1F 失物招领','接到寻找旅行手册的委托'],['bag','B1 行李寄存','凭寄存条取回散页'],['map','B1 旧版地图','找到缺失的海湾折页'],['bind','B1 装帧工作室','修好手册，已送回招领处']],
    [['sound','2F 录音间','录下到站钟声'],['listen','2F 唱片试听','选好海浪底音'],['mix','2F 混音台','完成新湾城进站曲']],
    [['draft','4F 共享工位','绘好换乘疏导图'],['print','4F 图纸室','取到校样'],['review','5F 评审室','通过双线换乘评审'],['sync','5F 设备间','同步两线数据'],['dispatch','5F 调度席','疏导图已发布']]
  ];
  function use(key){
    const state=G.newBay||(G.newBay={steps:[0,0,0,0]});
    const tell=t=>{UI3.toast(t,'info',4);return true;};
    const preview=()=>{
      const notes=state.chime?[392,494,587,784]:[523,659,784];
      notes.forEach((hz,i)=>AU.tone(AU.now()+i*.18,hz,hz,.31,'sine',.06));
    };
    if(key?.startsWith('read')){
      const book=newBayShops.bays.find(b=>b.key===key);
      if(!book)return false;
      const page=state[key]||0;
      state[key]=(page+1)%book.pages.length;
      return tell('《'+book.title+'》 '+(page+1)+'/'+book.pages.length+'  '+book.pages[page]);
    }
    if(key==='pickup')return tell(state.steps[1]>=4?'旅行手册已送回招领处。':'07 号柜 · 取件凭条请到 1F 失物招领处领取。');
    if(key==='audition'){preview();return tell(state.chime?'试听四音和弦':'试听三音钟声');}
    if(key==='tray'){
      if(state.tray>G.t)return true;
      state.tray=G.t+2;
      AU.tone(AU.now(),1270,690,.24,'triangle',.11);
      addNoise(15,rat.x,rat.y);return tell('餐盘叮当作响');
    }
    if(key==='departures')return tell(BAYRAIL.newBayTimes());
    if(key==='ticket')return tell(['先到 1F 失物招领取凭条','凭条 07  ·  去本层东侧行李寄存柜','已取散页  ·  西侧书架找旧版地图','去本层装帧工作室合订','旅行手册已送回 1F'][state.steps[1]]);
    if(key==='spice'){
      if(state.steps[0]>=4)return tell('本次焗饭已出炉');
      if(state.seaweed)return tell('已装好一包海苔碎');
      state.seaweed=true;sfx.click();return tell('带上了海苔碎，3F 焗饭可以加料');
    }
    if(key==='sample'){
      state.chime=!state.chime;preview();
      return tell(state.chime?'已切换为四音和弦  ·  可在混音台回放':'已切换为三音钟声  ·  可在混音台回放');
    }
    if(key==='mix'&&state.steps[2]===3){preview();return tell('回放新湾城进站曲');}
    if(key==='snack'||key==='pause'){
      if(state[key]>G.t)return tell('稍后再来 · '+Math.ceil(state[key]-G.t)+' 秒');
      state[key]=G.t+60;
      if(key==='snack'){eatIngredient('cheese',CFG.eatGain*.4);sfx.eat();return tell('试吃了一小块奶酪');}
      rat.stamina=Math.min(CFG.staminaMax,rat.stamina+CFG.staminaMax*.42);
      rat.tired=Math.max(0,rat.tired-.3);
      return tell(G.inBuilding?.level===6?'候车区歇脚 · 疲劳减轻':'休息了一会儿，疲劳减轻');
    }
    if(key==='guide')return tell(jobs.map((j,i)=>j[state.steps[i]]?.[1]||'已办结').join('  ·  '));
    if(key==='brew'||key==='water'){
      if(state[key]>G.t)return tell('稍后再来 · '+Math.ceil(state[key]-G.t)+' 秒');
      state[key]=G.t+45;
      if(key==='brew'){rat.stamina=CFG.staminaMax;return tell('手冲咖啡 · 体力已恢复');}
      rat.tired=Math.max(0,rat.tired-.55);return tell('浇灌花园 · 疲劳降低');
    }
    const i=jobs.findIndex(j=>j.some(a=>a[0]===key));
    if(i<0)return false;
    const j=jobs[i],n=state.steps[i],step=j[n];
    if(!step)return tell(key==='dispatch'?BAYRAIL.newBayTimes():'这项委托已经完成');
    if(step[0]!==key)return tell('下一站 · '+step[1]);
    state.steps[i]++;
    if(key==='mix')preview();
    else if(key==='sound')AU.tone(AU.now(),880,880,.53,'sine',.055);
    else if(key==='listen')for(const dt of [0,.34,.72])AU.tone(AU.now()+dt,350,110,.62,'sine',.033);
    else sfx.click();
    if(j[n+1])return tell(step[2]+'  →  '+j[n+1][1]);
    if(key==='meal'){
      eatIngredient('cheese',CFG.eatGain*(state.seaweed?1.35:1));sfx.eat();
      if(state.seaweed)rat.tired=Math.max(0,rat.tired-.4);
    }
    rat.stamina=CFG.staminaMax;
    return tell((key==='meal'&&state.seaweed?'海苔鲜虾焗饭 · 加料恢复':step[2])+(G.pursuit?' · 体力已恢复':' · +100 分'));
  }
  return {build,decorate,nearby,use,breach,contacts,workbench};
})();
