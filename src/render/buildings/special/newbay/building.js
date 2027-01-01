// 从开局到重开保留同一个内衬表。破洞同时移除内衬接触与对应三角形。
function newBayBuilding({layout,nearestPanel,cityPart,actions,jobs,fixtureAnim}){
  const id='xinwancheng',ink=0x143f47,stone=0xede6d9,gold=0xb68253;
  const {Kit}=TIDE_KIT,pi=Math.PI;
  let facade,silhouette,roadRoot;
  const displays=[[],[]];
  const {lining}=layout;
  const streetWalls=[];
  function streetEnvelope(){
    streetWalls.length=0;
    const b=CITY3D.getBuilding(id);
    for(const {x,z,w,d,yaw} of newBayFrontage.panels){
      const bayWall=nearestPanel(b,x,z,0);
      const panel={x,z,w,d,yaw,bayWall,level:2,broken:false,get _hidden(){return BuildingDamage.ruined(id);}};
      streetWalls.push(panel);
      cityPart(x,z,w,d,0,3.6,yaw,false,panel);
    }
    // 门廊也要在尚未预载大堂时挡住碰撞和相机。
    const frame={get broken(){return BuildingDamage.ruined(id);}};
    for(const {cx,nz,piers} of newBayArcades)
      for(const [u,v,w,h,d] of piers)cityPart(cx-u,newBayFrame.z+nz*v,w,d,0,h,0,false,frame);
  }
  function enclosure(k,skin){
    lining.length=0;
    const liner=new THREE.BoxGeometry().toNonIndexed();
    for(let l=0;l<3;l++){
      const base=3.6*l,h=l===2?2.79:3.6;
      for(const {x,z,w,yaw} of newBayShell.edges){
        if(!l&&Math.abs(x-newBayTree.x)<(z<221?8:6)&&Math.abs(z-221)>15)continue;
        // Match the collision lining. One cut record opens every intersecting panel.
        skin.piece(liner,TIDE_KIT.frame(x,base+h/2,z,yaw).scale(new THREE.Vector3(w,h+.035,.21)),stone,'stone');
        lining.push({x,z,w,yaw,level:l+2,broken:false});
      }
      BAY_CONCOURSE.southWall(skin,l+2);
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
  function breach(h){
    if(!facade)return;
    const removed=lining.concat(streetWalls).filter(e=>!e.broken&&e.level===h.lv+2&&
      Math.abs((e.x-h.cx)*h.nz-(e.z-h.cz)*h.nx)<1.16&&Math.abs((e.x-h.cx)*h.nx+(e.z-h.cz)*h.nz)<5.2);
    for(const e of removed)e.broken=true;
    // A pane can span several metres. A triangle-centre test could remove
    // only half of it, or leave the entire glass over a real wall breach.
    const dx=Math.abs(h.nx)>.5;
    const hole=BuildingCuts.box(h.cx,h.cz,h.base-.05,h.base+3.27,dx?10.4:2.32,dx?2.32:10.4);
    // The shell leans at different angles. Chipped edges share a world
    // position through the outer tile, the display and its actual backing.
    hole.extents.w=.115;
    for(const layer of [facade,silhouette])layer.traverse(m=>BuildingCuts.aperture(m,hole));
    return ()=>{
      for(const e of removed)e.broken=false;
      BuildingCuts.unpatch(hole);
    };
  }
  function section(cut,floor){
    // B1/B2 have 320 mm slabs and a suspended lining reaching 420 mm
    // below the finished floor. Clear the back face along with the slab.
    SectionView.floorCuts(facade.parent,floor,floor.level!==2,floor.level<=2?.533:.39);
    // The parking roof is authored by the road kit, alongside the ramps.
    if(floor.level===2)for(const mesh of roadRoot.children){
      if(mesh._kitBaked)for(const gap of floor.viewCuts)BuildingCuts.aperture(mesh,gap);
    }
    // The fixed islands use the same centre-cell support test as room
    // furnishing. One owner's ranges include both the rack and its contents.
    for(const o of displays[floor.level]||[]){
      if(!o.broken&&floor.lost(o.x,o.z))CITYPARTS.remove(o);
    }
    if(!cut)return;
    facade.parent.traverse(mesh=>BuildingCuts.aperture(mesh,cut));
    const {center,extents}=cut;
    const gone=lining.concat(streetWalls).filter(e=>!e.broken&&e.level===floor.level&&
      Math.abs(e.x-center.x)<extents.x&&Math.abs(e.z-center.z)<extents.z);
    for(const e of gone)e.broken=true;
    return ()=>{for(const e of gone)e.broken=false;};
  }
  function stationLobby(k){
    const oak=0xba804a,edge=0xebbe83,light=0xffebba,frame=0x18373b;
    k.at(newBayTree.x,16.25,224.2,0,()=>{
      // The ceiling fins turn down into the wall panelling at each end.
      k.box(0,2.994,1.18,10.83,.105,2.36,frame);
      for(let j=0;j<15;j++){
        const z=.13+j*.15;
        k.box(0,2.899,z,10.78,.108,.084,j%3===1?edge:oak,'wood');
        for(const s of [-1,1])k.box(5.314*s,2.898,z,.089,.115,.095,frame,'metal');
        if(j===3||j===13)k.box(0,2.837,z,10.61,.018,.061,light,'emit');
      }
      for(const s of [-1,1]){
        const u=3.61*s;
        k.box(u,1.44,.12,3.6,2.88,.21,frame);
        for(let i=-12;i<=12;i++)k.box(u+i*.143,1.74,.252,.104,2.15,.062,i%3?oak:0xd0975e,'wood');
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
  function underground(k,upper){
    const {left,right,north,south,garageLeft,garageRight}=newBayRoads.basement;
    const tile=0xe3ded1,wall=0xd3d6cb,steel=0x394e52,light=0xfff0c7;
    const core=newBayCore;
    const {x,half,top,run,steps}=newBayMarketSteps;
    const toe=top-run;
    const blue=CITY3D.stationIndex.levels.get('central-b');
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
    // 站厅和商场方向的牌面统一由车站模型装在门柱之间。
    k.box(x,-7.18,top+.22,2.96,.028,.28,0xe5ae4e);
    for(let i=0;i<7;i++)k.box(628.7+i*.84,-7.186,232.2,.61,.014,.091,gold);
    k.box(x,-7.186,230.3,.09,.014,3.86,gold);
    for(const s of [-1,1]){
      k.box(x+s*.25,-7.183,231.96,.65,.016,.083,gold,'metal',s*.68);
      k.box(x+s*(half-.09),-6.45,top+.09,.054,1.34,.038,light,'emit');
    }
    // A flush threshold bridges the narrow seam between 5F and the red hall.
    upper.box(newBayTree.x,16.168,224.13,3.6,.16,.58,tile);
    for(const s of [-1,1])upper.box(newBayTree.x+s*1.78,17.76,224.24,.14,3.04,.21,ink);
    stationLobby(upper);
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
      BAY_INTERIORS.ceiling(level,k);
      for(const x of (level?[599,609,639]:[599,611,637]))k.sign(x,y+1.86,end-.05,3.4,.68,
        level?'B1   湾巷书市':'B2   海风超市','',pi,level?'#844435':'#175652');
    }
  }
  function build(){
    const root=new THREE.Group(),mall=new THREE.Group(),T=THREE;
    const upper=TIDE_KIT.branch(mall,'新湾城 · 地上主体'),k=new Kit(upper,0,true);
    const basement=TIDE_KIT.branch(mall,'新湾城 · 地下商场围护');
    const lower=new Kit(basement,0,true);
    lower.readableBack=true;
    mall.matrixAutoUpdate=false;
    root.userData.mall=mall;root.add(mall);
    facade=new T.Group();mall.add(facade);
    const skin=new Kit(facade,0,true);
    k.readableBack=true;
    root.name='海湾中央站 · 新湾城';
    const {x:ox,z:oz}=newBayFrame;
    const transform=new T.Matrix4().makeRotationY(pi).setPosition(ox,0,oz);
    const {shape,paneAt,label}=newBayGeometry(T,mesh);
    // The distant shell shares the actual bent panels, rail openings and
    // roof contours. Do not register duplicate solids, signs or shop layouts.
    silhouette=new T.Group();
    const outer=new Kit(silhouette,0,true);
    silhouette.name='新湾城 · 远景围护';
    const broad=newBayGeometry(T,coarse,6.4);
    // 陶板、压顶与深色金属窗按同一色表切档，保留雨天玻璃反射。
    const tones={ede6d9:0x988c7b,fffdf1:0xaba497,f5f5ed:0xa09d8e,e4d3bc:0xa08a71,
      adbdbf:0x829598,'87a98a':0x597e62,'26434a':0x426978};
    const roofFinish=new Map([
      ...['26434a','375a70','42687c','203c4d'].map(c=>[c,'pane']),
      ...['334854','b88b5d','d2aa70','a9b7bb','899ea4','8198ae','758b9c','627982','afbac1'].map(c=>[c,'metal']),
      ...['66816a','75945e','627f53','86a468','8c9c57','73935e','536b5b'].map(c=>[c,'matte'])
    ]);
    const surface=c=>roofFinish.get(c)||'stone';
    function coarse(geo,c,x=0,y=0,z=0,r=0,rz=0){
      if(group===9&&geo.type==='CylinderGeometry'&&geo.parameters.radiusBottom<.2)return;
      if(geo.userData.pane&&c==='d2aa70')return;
      geo.rotateZ(rz).rotateY(r).translate(x,y,z);
      const tint=c==='90ced6'?0x517b81:tones[c]??parseInt(c,16);
      outer.piece(broad.shape(geo,group,x,y,z),transform.clone(),tint,surface(c));
    }
    layout.clear();
    const {floors}=CITY3D.getBuilding(id);
    let group=2,level=null;
    const solid=layout.solid.bind(null,floors);
    function layer(name,offset,floor,part){
      group=part;
      level=floor;
    }
    function mesh(geo,c,x=0,y=0,z=0,r=0,rz=0){
      geo.rotateZ(rz).rotateY(r).translate(x,y,z);
      const apron=!!geo.userData.apron;
      geo=shape(geo,group,x,y,z);
      const wall=!apron&&(group===7||group===8&&geo.type!=='ExtrudeGeometry'&&y>0);
      const glass=geo.userData.displayGlass;
      if(wall&&geo.index)geo=geo.toNonIndexed();
      (wall?skin:group===14||group===15?lower:k).piece(geo,transform.clone(),tones[c]??parseInt(c,16),glass?'tint':c==='90ced6'?'glass':surface(c));
    }
    function box(c,x,y,z,w,h,d,r,rz){solid(level,x,y,z,w,h,d,r);mesh(new T.BoxGeometry(w,h,d),c,x,y,z,r,rz);}
    function cyl(c,x,y,z,r,h,t=r){solid(level,x,y,z,2*r,h,2*r,0,true);mesh(new T.CylinderGeometry(t,r,h,r<.14?9:r<.56?14:24),c,x,y,z);}
    function sign(text,x,y,z,w,h,hanging=false,yaw=0){
      const [a,b,angle]=label(group,x,y,z,yaw);
      // Model labels are annotations. Hang store names above the open shopfront.
      if(group>=3&&group<=5){
        if(text==='客梯'||text==='步梯'||text==='下楼')return;
        if(group===5)y-=.56;
        h=.52;w=4.4;
      }
      if(group>=12){h=.54;w=Math.min(4.4,w);}
      (group===14||group===15?lower:k).sign(ox-a,y,oz-b,w,h,text,'',pi+angle,'#143f47','#fffdf1','#cba271');
    }
    // A whole stocked island shares one solid, including the recessed toe kick.
    // The two underground shopping floors can be culled separately. Product
    // transforms use the original shelf footprint and have no contact records.
    const islands=displays.map((rows,l)=>{
      rows.length=0;
      const group=TIDE_KIT.branch(mall,'新湾城 · B'+(2-l)+' 商架');
      return {group,shelves:new Kit(group,0),goods:new FixtureInstances()};
    });
    const fruitFinish=SURFACE3.apply(new T.MeshStandardMaterial({vertexColors:true}),'mixedProp',true);
    const leaf=new T.IcosahedronGeometry(.5,0);
    const fruitColors=[0x93b449,0xe59332,0xd14834,0x78a737,0xe8bd43];
    const crates=Array.from({length:fruitColors.length*2},(_,variant)=>{
      const i=variant%fruitColors.length,color=fruitColors[i];
      const pear=i===0||i===3;
      const levels=[119,37,0].map((pixels,lod)=>{
        const parts=[];
        const body=lod===2?leaf:FORM3.loft('y',lod===1?
          [[0,.26,.26],[.47,.5,.5],[1,.27,.27]]:
          [[0,.22,.22],[.12,.392,.392],[.39,.5,.5],[.66,pear?.385:.49,pear?.385:.49],
            [.94,pear?.214:.326,pear?.214:.326,.034],[.89,.07,.07]],lod?6:10);
        for(let a=-1;a<=1;a++)for(const row of [-1,1]){
          if(variant>=fruitColors.length&&(a===row||a===0&&row===(i%2?1:-1)))continue;
          const h=.144+.013*((6+i+a+row)%3)+(pear?.024:0),x=a*.163+.008*row,z=row*.094+.009*a;
          RIG.addPart(parts,body,color,x,lod===2?h/2:0,z,0,a+i,.057*a,.161,h,.179);
          if(!lod){
            RIG.addPart(parts,leaf,0x583b20,x,h*.963,z,0,0,.16*a,.016,.042,.016);
            RIG.addPart(parts,leaf,0x477437,x+.019*row,h,z,.26,i,.36*row,.061,.017,.035);
          }
        }
        const geometry=RIG.bake(parts);geometry.computeBoundingSphere();
        return {geometry,pixels};
      });
      const geometry=levels[0].geometry;geometry.lods=levels;
      return {name:'新湾城 · 鲜果',geometry,material:fruitFinish,castShadow:false,receiveShadow:true};
    });
    function stockShelf(x,y,z,produce){
      const {shelves}=islands[level];
      const owner={fragments:[],level,x:ox-x,z:oz-z,core:true,broken:false};
      displays[level].push(owner);
      solid(level,x,y+.63,z,3.5,1.26,1.12,0,false,owner);
      shelves.object(owner,()=>fillShelf(owner,x,y,z,produce));
    }
    function fillShelf(owner,x,y,z,produce){
      const {shelves,goods}=islands[level];
      if(!produce){
        // Paired bookcases use the same owner for their covers, joinery and
        // contact, including after the fixture breaks or changes detail.
        const style=Math.abs(Math.round(x*3+z))%3;
        for(const side of [-1,1]){
          goods.place(ReadingRoomModels.shelf(3.46,.54,style),ox-x,y,oz-z+.27*side,
            1,.65,1,side===1?0:pi,null,owner);
          shelves.box(ox-x,y+1.19,oz-z+.54*side,3.43,.023,.017,0xffdfa1,'emit');
        }
        shelves.box(ox-x,y+1.246,oz-z,3.5,.028,1.12,0x68412e,'wood');
        return;
      }
      const timber=0xb77943,frame=0x235952;
      const put=(u,v,w,a,b,d,c)=>shelves.box(ox-x+u,y+v,oz-z+w,a,b,d,c,'wood');
      put(0,.13,0,3.39,.26,.98,frame);
      put(0,.72,0,3.46,1.06,.085,frame);
      for(const side of [-1,1])put(side*1.71,.73,0,.08,1.05,1.1,timber);
      for(let j=0;j<3;j++){
        const h=.285+.335*j;
        put(0,h,0,3.5,.063,1.12,timber);
        for(const s of [-1,1]){
          for(let i=0;i<6;i++){
            // 只使用货架局部坐标，避免进出商场、切档或破坏后重新洗牌。
            const u=(i-2.5)*.552;
            const seed=Math.round(29*x+71*z+197*level)+137*j+43*s;
            const t=(Math.imul((seed+31*i)^0x9e37,2654435761)>>>9);
            const low=t%5===0;
            put(u,h+.055,.29*s,.52,.046,.47,frame);
            for(const a of [-1,1])put(u,h+.092,.29*s+a*.222,.52,.105,.023,frame);
            for(const edge of [-1,1])put(u+edge*.249,h+.089,.29*s,.02,.083,.42,timber);
            goods.place(crates[(t>>4)%5+(low?5:0)],ox-x+u,y+h+.078,oz-z+.298*s,1,1,1,t%2?pi:0,null,owner);
            put(u,h+.004,.561*s,.15,.049,.01,low?0xffcf78:0xfff4cc);
            put(u-.047,h+.005,.569*s,.032,.033,.008,low?0xbb4230:frame);
            put(u+.024,h+.005,.569*s,.057,.012,.008,0x493923);
          }
        }
      }
    }
    // Separate upper shop fittings from the load-bearing shell. Keep them
    // visible through voids, open stairs and any damaged section.
    const gallery=TIDE_KIT.branch(mall,'新湾城 · 地上店铺');
    const fronts=TIDE_KIT.branch(mall,'新湾城 · 商铺中景');
    const shopRows=[0,1,2].map(i=>{
      const group=TIDE_KIT.branch(gallery,'新湾城 · '+(i+1)+'F 店铺');
      const kit=new Kit(group,16,true);
      const front=TIDE_KIT.branch(fronts,'新湾城 · '+(i+1)+'F 店面');
      kit.readableBack=true;
      return {group,kit,front,strip:new Kit(front,0)};
    });
    // 远处透过弧面玻璃仍能看见店铺分隔、檐带与柜台，省去货架、商品和灯具。
    const shop=(l,i)=>{
      const strip=shopRows[l].strip;
      BAY_INTERIORS.shop(shopRows[l].kit,l,i,solid.bind(null,l+2));
      const {x,z,s,style:[,,color]}=newBayShops.store(l,i);
      const height=l===2?2.54:3.16;
      strip.at(x,newBayFrame.heights[l+2],z,s*pi/2,()=>{
        strip.box(0,height/2,-4.45,6.6,height,.16,0x60544d);
        for(const t of [-1,1]){
          strip.box(t*3.23,height/2,0,.14,height,9,0xdbcfc1);
          strip.box(t*2.29,1.08,4.325,1.76,2.16,.61,ink);
        }
        strip.box(0,(height+2.1)/2,4.38,6.64,height-2.1,.54,color);
        strip.box(0,2.17,4.66,6.6,.085,.1,gold);
        strip.box(0,.56,-2.68,4.31,1.12,1.23,0xae7550);
      });
    };
    const counter=(x,y,label,i,j)=>BAY_INTERIORS.counter(lower,x,y,label,i,j,solid.bind(null,1-i));
    const parts=newBayParts({T,stockShelf,shop,counter,white:'fffdf1',mesh,box,cyl,sign,paneAt,layer,metal:'213e49',
      clear:'90ced6',directX:-9.685263,directZ:4.5,roof:newBayRoof,indoor:true});
    streetEnvelope();
    parts.galleries();
    enclosure(k,skin);
    parts.annex();
    underground(lower,k);
    const block=(level,x,y,z,w,h,d,yaw,disc)=>solid(level,ox-x,y,oz-z,w,h,d,yaw,disc);
    BAY_CONCOURSE.build(0,lower,block);
    lower.finish();
    const decor=TIDE_KIT.branch(mall,'新湾城 · 公共区陈设');
    const furniture=new Kit(decor,0,true);
    furniture.readableBack=true;
    for(let i=2;i<=6;i++){
      BAY_INTERIORS.ceiling(i,furniture);
      BAY_CONCOURSE.build(i,furniture,block);
    }
    furniture.finish();
    parts.envelope();
    slabPanels3(ox-11.4,221,ox+11.4,238,newBayCore,(l,t,r,b)=>
      k.box((l+r)/2,10.32,(t+b)/2,r-l,.44,b-t,tones.f5f5ed));
    k.sign(624.5,2.98,202.87,4.35,.65,'北门    NORTH','',pi);
    k.sign(619.5,2.98,239.2,4.35,.65,'南门    SOUTH','',0);
    // Street furniture stays with the pavement through shell damage and LOD changes.
    const gardens=newBayForecourts(root,cityPart);
    roadRoot=new T.Group();
    roadRoot.name='新湾城 · 地下道路';
    root.add(roadRoot);
    const buried=TIDE_KIT.branch(roadRoot,'新湾城 · 隧道内衬');
    const road=new Kit(roadRoot,0,true),liner=new Kit(buried,0,true);
    road.readableBack=true;buildNewBayRoads(road,cityPart,liner);
    liner.finish();road.finish();skin.finish();
    for(const row of shopRows){
      row.kit.finish();
      row.strip.finish();
    }
    for(const {group,shelves,goods} of islands){
      shelves.finish();goods.finish(group);
    }
    k.finish();
    const parked=roadRoot.children.filter(m=>m.name.startsWith('新湾城 B1 · '));
    newBayParts({T,layer,mesh:coarse,paneAt:broad.paneAt,white:'fffdf1',metal:'213e49',clear:'90ced6',
      indoor:true,directX:-9.685263,directZ:4.5,roof:args=>newBayRoof({...args,lod:5}),
      box(c,x,y,z,w,h,d,r,rz){
        // 窗楣、楼板和挑檐留在远景，细于一个像素的百叶与扶手由近景层绘制。
        if(Math.max(w,h,d)>1.16&&Math.max(Math.min(w,h),Math.min(Math.max(w,h),d))>.106)coarse(new T.BoxGeometry(w,h,d),c,x,y,z,r,rz);
      },
      cyl(c,x,y,z,r,h,t=r){if(r>.38)coarse(new T.CylinderGeometry(t,r,h,6),c,x,y,z);},
      sign(){} }).envelope();
    outer.finish();
    // 预热唯一一份远处外壳。冷启动第一眼看到商场时，不等附近商铺和街道上传完。
    for(const mesh of silhouette.children)if(mesh.isMesh)mesh.userData.farLOD=true;
    const near=mall.children.slice();
    mall.add(silhouette);
    silhouette.visible=false;
    root.userData.detail=(eye,inside,damaged,projection=1.8,undergroundOnly=false,openFloor=false)=>{
      const distance=Math.hypot(eye.x-ox,eye.z-oz);
      // 以约 72 米宽的商场投影决定远景，长焦保留中景，切换区间避免来回闪动。
      const slant=Math.hypot(distance,Math.max(0,eye.y-19));
      const size=36*projection/Math.max(1,slant);
      gardens.visible=!undergroundOnly&&(slant<135||size>.36);
      if(!mall.visible)return;
      const roadView=!inside&&!damaged&&newBayRoads.roadView(eye.x,eye.y,eye.z);
      const low=roadView&&distance>43&&projection<2.55||
        !inside&&eye.y>=0&&slant>72&&
        (slant>315||size<(silhouette.visible?.87:.765));
      if(low!==silhouette.visible){
        for(const part of near)part.visible=!low;
        silhouette.visible=low;
      }
      // A damaged facade alone cannot expose the garage. Underground
      // fittings are only needed below grade, through shafts or missing slabs.
      const lowerView=eye.y<0||openFloor||inside&&eye.y<4&&newBayCore.some(([l,t,r,b])=>
        eye.x>=l-7&&eye.x<=r+7&&eye.z>=t-7&&eye.z<=b+7);
      basement.visible=!low&&!roadView&&lowerView;
      upper.visible=facade.visible=!low&&!undergroundOnly;
      const shops=!low&&!undergroundOnly&&(openFloor||eye.y>-.65);
      // 站台与车厢所在的轨道层有完整楼板；从窗外仍能看见商铺中景和檐带。
      const platform=!inside&&!damaged&&eye.y>newBayFrame.heights[5]&&eye.y<newBayFrame.heights[6]&&
        Math.abs(eye.z-oz)<5.5&&Math.abs(eye.x-ox)<46;
      // Shop interiors and furnishings occupy the same near shell on both
      // sides of the glass. A lateral step past a pier cannot swap the row.
      const local=inside||distance<(gallery.visible?76:69)||size>1.05;
      gallery.visible=shops&&!roadView&&!platform&&local;
      // Actual shelves sit on the eye's storey. Keep the other shopfronts
      // across a void, including both adjacent levels on the escalator.
      for(let i=0;i<shopRows.length;i++){
        const h=newBayFrame.heights[i+2]+1.6;
        shopRows[i].group.visible=gallery.visible&&(Math.abs(eye.y-h)<(i===0?6.35:4.92)||openFloor&&i===0);
        shopRows[i].front.visible=!shopRows[i].group.visible;
      }
      fronts.visible=shops;
      decor.visible=!low&&!roadView&&!undergroundOnly&&local;
      // 保留地下视点和坡道的视线。地上以实际四个出入口判定，隧道盖板外不提交深埋内衬。
      buried.visible=openFloor||eye.y<0||newBayRoads.portals.some(([l,t,r,b])=>{
        const x=Math.max(0,l-eye.x,eye.x-r),z=Math.max(0,t-eye.z,eye.z-b);
        // 深埋的平直路段只可能从开口纵向看入。俯视时放宽，保留路肩和坡口。
        const cross=r-l>b-t?z:x;
        return cross<8+eye.y&&x*x+z*z<36*36;
      });
      for(let i=0;i<islands.length;i++)
        islands[i].group.visible=!low&&!roadView&&distance<96&&(openFloor&&i===1||
          lowerView&&Math.abs(eye.y-newBayFrame.heights[i]-1)<5.4);
      // 停车位只有南口的三岔道和 B1 两处视线入口。其余车道被实墙与楼板遮住。
      const garage=lowerView||roadView&&Math.abs(eye.z-241)<11&&eye.x<614;
      for(const car of parked)car.visible=garage;
    };
    const finishes=new Map();
    for(const m of [...near,...upper.children,...decor.children,...basement.children,...shopRows.flatMap(r=>[...r.group.children,...r.front.children]),...facade.children,...silhouette.children])if(m._kitBaked){
      const base=m.material;
      if(m.parent===facade&&base.tideSurface?.kind==='glass')m._facadePane=true;
      if(!finishes.has(base)){
        const mat=base.clone();mat.side=T.DoubleSide;mat.tideSurface=base.tideSurface;
        if(m.name==='T1 / tint')mat.opacity=.377;
        finishes.set(base,mat);
      }
      m.material=finishes.get(base);
    }
    return root;
  }

  // These primitives are emitted by the regular furniture batch, so breakage
  // and collisions include the appliance as well as the counter below it.
  function workbench(o,box,cyl){
    const key=o.bayKey,s=o.front,steel=0x29434a,oak=0xb07949;
    const audio=['mix','sound','listen'].includes(key);
    const office=['review','dispatch','draft','print','bind','map','ticket'].includes(key);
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
      for(let i=0;i<16;i++){
        const a=2*pi*i/16;
        box(0xa3b6ad,.06,.036,.06,.274*Math.cos(a),1.092,.274*Math.sin(a),'metal');
      }
      screen(.46,.18,1.31);
    }else if(key==='ticket'){
      for(const a of [-1,1]){
        const x=a*.208,c=a===1?0x93573b:ink;
        box(c,.357,.453,.271,x,.94,.022);
        box(gold,.363,.031,.275,x,1.176,.022,'metal');
        for(const t of [-1,1])box(steel,.029,.061,.035,x+t*.083,1.395,.027,'metal');
        box(steel,.192,.032,.04,x,1.447,.026,'metal');
        box(stone,.087,.123,.019,x+.071,1.221,.162);
      }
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
  function decorate(group,p){
    const k=new Kit(group,0),x=p.x0,z=p.y0;
    k.readableBack=true;
    BAY_INTERIORS.wallBays(k,p.level);
    const tones=[0x286257,0x843f38,ink,0x4a4469,0x934729,0x345962,0x263952];
    if(p.level===6){
      k.sign(p.flight.x-p.flight.mid,.51,p.flight.front+.026,1.18,.43,'下楼  →','4F  共享办公',0,'#193d43');
    }
    const tone=tones[p.level],bg='#'+tone.toString(16),indicators=[],handoffs=[];
    for(const a of p.bayPoints){
      const side=a.front,px=x+a.gx,pz=z+a.gz;
      const ceiling=p.level===4?2.6:p.ceilY-p.floorY;
      const signY=p.level===4?2.387:2.57,signH=p.level===4?.34:.53;
      for(const dx of [-.7,.7])k.cyl(px+dx,(ceiling+signY+signH*.45)/2,pz,.019,ceiling-signY-signH*.45,ink);
      k.box(px,signY,pz,2.25,signH,.098,tone);
      // The sign has a solid back box. Put one readable face on each side.
      k.readableBack=false;
      for(const face of [side,-side])k.sign(px,signY,pz+.055*face,2.21,signH-.02,a.label,
        p.level===4?'':p.label+'  /  '+actions[a.key],face>0?0:pi,bg);
      k.readableBack=true;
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
      // Job goods are not searchable loot. Bind the visible consignment
      // to the original errand cursor so re-entry never replenishes it.
      if(['cold','weigh','spice','map','bag','bind'].includes(a.key)){
        const o=p.objs[a.slot],step=jobs[index]?.findIndex(q=>q[0]===a.key);
        const done=()=>a.key==='spice'?!!G.newBay?.seaweed:(G.newBay?.steps[index]||0)>step;
        const parcel=TIDE_KIT.branch(group,'新湾城 · '+a.label+'交接');
        const goods=new Kit(parcel,0);
        const x=px+.184;
        if(a.key==='weigh'){
          for(let j=0;j<5;j++){
            const a=j*1.257,x=px+.136*Math.cos(a),z=pz+.136*Math.sin(a);
            const c=[0xc3cf58,0xef9849,0x719e5b,0xcb6135,0x94b846][j];
            goods.ellipse(x,1.177,z,.167,.159,.163,c,'matte');
            goods.box(x+.015,1.254,z,.065,.014,.029,0x407842,'matte',a,0,.45);
          }
        }else if(a.key==='map'||a.key==='bind'){
          const top=a.key==='map'?.978:1.304;
          for(let j=0;j<3;j++){
            const h=top+j*.009;
            goods.box(px-.147,h,pz+.11*side,.396,.009,.27,j===1?0x658368:stone,'paper',.1*j);
            goods.box(px-.178,h+.005,pz+.09*side,.183,.004,.049,0x327785,'paper',.1*j);
          }
        }else if(a.key==='cold'){
          const h=1.044,z=pz+.103*side;
          goods.box(x,h,z,.264,.178,.103,0xd85a38,'matte');
          goods.box(x,h+.091,z,.279,.018,.115,0xdde5df,'matte');
          goods.box(x,h,z+.056*side,.182,.084,.006,0xddedf1,'matte');
          goods.box(x,h,z+.062*side,.079,.036,.006,0xd85a38,'matte');
        }else if(a.key==='bag'){
          const z=pz+.445*side;
          goods.box(x,1.21,z,.166,.221,.016,0xf2d69c,'matte');
          goods.box(x,1.313,z,.074,.035,.079,0x68462b,'metal');
          for(let i=0;i<3;i++)goods.box(x,1.161+i*.034,z+.012*side,.104,.012,.006,ink,'matte');
        }
        goods.finish();
        handoffs.push({o,parcel,done,claimed:done(),at:null});
      }
      if(a.key&&a.key!=='exit'){
        k.box(px,(p.surfaceY||0)+.016,pz+side,1.17,.016,.7,tone);
        k.box(px,(p.surfaceY||0)+.03,pz+side*1.32,1.16,.015,.05,gold);
      }
    }
    if(p.level!==0){
      const top=p.level===4?2.68:p.ceilY-p.floorY;
      const high=Math.min(top-.26,2.74);
      for(const dx of [-1.82,1.82])k.cyl(623.5+dx,(top+high)/2,230.55,.017,top-high,gold);
      k.box(623.5,high,230.55,4.85,.5,.12,0x392f28,'metal');
      k.box(623.5,high-.24,230.55,4.82,.027,.139,0xffd999,'emit');
      k.sign(623.5,high,230.617,4.8,.46,
      p.label+'   '+p.tenant,'客梯      NEW BAY CITY      楼梯 →',0,'#253b39','#ffedc9',null);
    }
    k.finish();
    const refresh=(t=0)=>{
      for(const q of handoffs){
        if(q.o.broken||q.o._hidden){q.parcel.visible=false;continue;}
        const claimed=q.done();
        if(claimed&&!q.claimed)q.at=t;
        q.claimed=claimed;
        if(q.at!==null){
          const age=t-q.at,k=Math.max(0,Math.min(1,age/.19,(.68-age)/.26));
          fixtureAnim(q.o)?.set(k);
          const u=clamp(age/.47,0,1);
          q.parcel.position.set(0,Math.sin(u*Math.PI)*.104,.52*u*q.o.front);
          if(age>=.68)q.at=null;
        }
        q.parcel.visible=!claimed||q.at!==null&&t-q.at<.47;
        if(!q.parcel.visible&&q.o.bayKey==='spice'&&!q.sold){
          fixtureAnim(q.o)?.take();
          q.sold=true;
        }
      }
      for(const {lamp,a,index,step,status} of indicators){
        const n=G.newBay?.steps?.[index]||0;
        lamp.visible=!p.objs[a.slot].broken&&status===(n===step?1:n>step?2:0);
      }
    };
    refresh();return refresh;
  }
  return {build,decorate,breach,section,workbench};
}
