// views homeview-stack homeview-corner homeview-morning homeview-tilt homeview-sunset-night homeview-glass-rain homeview-sill homeview-inside homeview-exit homeview-break=43 homeview-back=20
// views cityglass-solid cityglass-oldtown cityglass-inside
// views homeview-fade2-night homeview-fade6-night homeview-fade10-night homeview-stack-night cityglass-solid-night
// views homeview-fade14 homeview-fade10 homeview-fade8 homeview-fade6 homeview-fade4 homeview-fade2
// views highcuts-full highcuts-left=38 highcuts-center=12 highcuts-right=16 highcuts-alley=15 highcuts-dusk-night highcuts-storm-rain
// views roofline-first roofline-second=25 roofline-third=32 roofline-return=44 roofline-pad roofline-padmid=24 roofline-padfar=28 roofline-hotel-night roofline-hotelmid-night=20 roofline-hotelfar-night=25
// views roofline-step roofline-stepmid=28 roofline-stepfar=24 roofline-rod roofline-rodmid=20 roofline-rodfar=24
// views variety-block variety-sides variety-downtown variety-river variety-towers-night variety-towers-rain
{
  let resident,damaged,high,previous;
  function selectTower(kind,design){
    return CITY3D.allBuildings.map(q=>CB3.buildingAt(q.id))
      .filter(b=>b&&!b.replaced&&!b.ruined&&skylineFeature(b)===kind&&(design==null||b.crownDesign===design))
      .sort((a,b)=>b.height-a.height)[0];
  }
  function hole(b,x,z,level){
    for(let n=0;n<7;n++)if(CITYBREACH.hit(b,x,z,9,false,true,level))return true;
    return false;
  }
  routes.cityglass=angle=>{
    const city=CITY3D.allBuildings.filter(b=>b.production==='standard'&&b.district==='downtown'&&
      !b.landmark&&!b.liveInterior&&!b.complex&&b.kind!=='parking');
    const solid=city.filter(opaqueDowntownWindows);
    note('downtown',{eligible:city.length,solid:solid.length,street:solid.filter(b=>b.infill).length});
    if(angle==='oldtown'){
      const mesh=R3.scene.getObjectByName('w3:windows');
      const m=new THREE.Matrix4();
      mesh.getMatrixAt(Math.floor(mesh.count/2),m);
      const e=m.elements,x=e[12],y=e[13],z=e[14],nx=e[8],nz=e[10];
      CITYGAME.goto(x+nx,z+nz);
      look([x+nx*1.29,y+.09,z+nz*1.29],[x,y-.04,z],48);
      note('old town',{count:mesh.count,x,z});
      return;
    }
    const b=observed=solid.map(b=>CB3.buildingAt(b.id)).find(b=>b&&!b.replaced&&b.floorCount>2);
    CB3.windowRows(b.id,0);
    const {pane,rows}=b.shell.windowView;
    const row=rows.find(r=>r.level>0),a=row.panes[Math.floor(row.panes.length/2)];
    const {cx,cy,cz,nx,nz}=a;
    if(angle==='inside'){
      check(CITYGAME.enterBuilding(b.id,row.level),'downtown entry');
      look([cx-2*nx,cy,cz-2*nz],[cx,cy,cz],62);
      report=()=>{
        let count=0;
        R3.scene.traverseVisible(m=>{if(m.name.endsWith(':solidPane')&&!m.material.transparent)count++;});
        check(count>0,'missing opaque lining');
        note('inside',{id:b.id,level:row.level,count});
      };
      return;
    }
    CITYGAME.goto(cx+nx*2,cz+nz*2);
    look([cx+nx*2,cy,cz+nz*2],[cx,cy,cz],62);
    report=()=>{
      const room=R3.scene.getObjectByName('wreck:room:'+b.id+':'+row.level);
      check(!room&&!pane.material.transparent&&pane.material.depthWrite,'opaque room');
      note('solid',{id:b.id,room:!!room,level:row.level});
    };
  };
  routes.homeview=angle=>{
    if(!resident){
      const b=CB3.buildingAt('bld-residential-west-083');
      CB3.rooftop(b.id);
      const row=b.shell.windowView.rows.find(r=>r.edge.nx<-.99&&r.level===1);
      const plan=FloorPlans.generate(b.raw,row.level);
      const interest=o=>['sofa','bed','doublebed','desk','dresser','wardrobe','bookshelf','table','diningtable','fridge','cabinet','stove','tv','workstation'].includes(o.kind);
      const list=[];
      for(const a of row.panes)for(const o of plan.objs.filter(interest)){
        const x=o.x+o.w*.5,z=o.y+o.h*.5;
        const cost=Math.abs(a.cx-x)+Math.abs(a.cz-z)*2.4+Math.max(0,1.9-(x-a.cx))*4;
        list.push({a,x,z,cost,o});
      }
      const pick=list.sort((p,q)=>p.cost-q.cost)[0];
      resident={b,row,...pick};
      note('row',{id:b.id,layer:row.level,program:plan.program,objs:plan.objs.map(o=>o.kind),panes:row.panes.length,
        target:pick?.o.kind,at:[pick?.x,pick?.z],shape:[b.w,b.d,b.floorCount]});
    }
    const {b,row,a,x,z}=resident;
    if(['inside','parlor','outward'].includes(angle)){
      check(CITYGAME.enterBuilding(b.id,row.level),'home entry');
      const y=CITYGAME.floorBaseY();
      if(angle==='outward')look([x+.48,y+1.37,z+2.12],[a.cx,y+1.53,a.cz],61);
      else look([a.cx+1.056,y+1.42,a.cz+.18],[x,y+1.04,z],68);
      report=()=>note('room',{floor:y,id:b.id,kind:resident.o.kind,slot:resident.o.x+','+resident.o.y});
      return;
    }
    CITYGAME.goto(a.cx-1.3,a.cz);
    rat.inv=60;
    observed=b;
    const {cx,cy,cz}=a;
    // 保持窗片在画面上的大小不变，只改变镜头到玻璃的距离。
    if(angle.startsWith('fade')){
      const meters=Number(angle.slice(4));
      look([cx+row.inset-meters,cy,cz],[cx+row.inset,cy,cz],Math.atan(1.12/meters)*360/Math.PI);
      report=()=>{
        const room=R3.scene.getObjectByName('wreck:room:'+b.id+':'+row.level);
        const entries=[...b.shell.windowView.pane.material._tideMats.values()];
        const passes=entries.map(e=>[e.flags&1,e.last]);
        const fixtures=room?.lightBars?.filter(l=>l.windowPane)||[];
        const active=(Tide.lighting.bars||[]).filter(([x,y,z])=>fixtures.some(l=>
          Math.abs(l.x-x)+Math.abs(l.y+row.base-y)+Math.abs(l.z-z)<.01));
        note('window fade',{meters,room:!!room,passes,lit:a.lit,fixtures:fixtures.length,
          lights:active.map(l=>l[3]),lamps:Tide.lighting.lamps});
        if(!Tide.lighting.lamps||meters>=WINDOW_FADE.opaque)check(!active.length,'stray preview light');
        if(Tide.lighting.lamps&&meters<=6&&a.lit)check(active.length>0&&active.length<=4,'night ceiling lights');
        if(meters!==WINDOW_FADE.opaque)check(entries.some(e=>(e.flags&1)===(meters<WINDOW_FADE.opaque?1:0)),'missing window material');
        if(meters<=WINDOW_FADE.opaque)check(room?.getObjectByName('ci3:furniture-group'),'late window room');
      };
      return;
    }
    const [d,t,e]=({stack:[9,1.85,1.1],corner:[6.4,-6.3,.61],morning:[2.26,.25,0],
      tilt:[1.54,-.71,-.16],glass:[3.68,1.5,.25],sill:[.81,.08,-.09],sunset:[2.11,.36,.04],
      exit:[2.26,.25,0],openings:[2.68,.14,.02],late:[1.97,-.14,0],clear:[2.86,-.57,.11],break:[3.9,1.2,.19],back:[9.1,-3.5,1.8]})[angle];
    if(['break','clear'].includes(angle)&&!damaged){
      rat.hero='capybara';
      const j=Math.floor(cz);
      damaged=[j,j+1].filter(k=>hole(b.raw,b.raw.x0,k,1));
      CITYBREACH.update();
      check(damaged.length,'no damaged panels');
    }
    look([cx-d,cy+e,cz+t],d<1.5?[x,3.2+1.04,z]:[cx+.51,cy-.121,cz],d<1.5?72:d>4?57:51);
    report=()=>{
      const root='wreck:room:'+b.id+':'+row.level;
      const scene=R3.scene.getObjectByName(root),window=b.shell.getObjectByName('cb3:through-glass:'+b.id+':'+row.level);
      const body=scene?.getObjectByName('ci3:furniture-group');
      note('window',{loc:[cx,cy,cz],active:!!window,furniture:body?.children.length,rooms:R3.scene.children.filter(o=>o.name.startsWith('wreck:room:')).length});
      if(d<4)check(window&&body?.children.length,'missing real window room');
    };
  };
  routes.highcuts=angle=>{
    if(!high){
      const b=selectTower('office');
      high={b};
      CB3.rooftop(b.id);
    }
    const {b}=high;
    const x=b.x0,z=Math.floor(b.cz);
    observed=b;
    CITYGAME.goto(x-1.7,z);
    rat.inv=120;rat.hero='capybara';
    if(angle!=='full'&&!high.strikes){
      high.strikes=[];
      for(const l of [4,3,2,1])for(const k of [-1,0]){
        if(hole(b.raw,b.raw.x0,z+k,l))high.strikes.push([l,k]);
      }
      CITYBREACH.update();
      note('holes',{id:b.id,loc:[x,z],hits:high.strikes});
    }
    const offset=({cleared:.56,sill:-.31,east:5.06,wet:2.1,after:-3.71,left:-6.8,center:.4,right:6.3,alley:9.7,storm:2.4,dusk:-1.58})[angle]||.3;
    const d=angle==='sill'?2.57:angle==='alley'?6:angle==='center'?9.42:13.2;
    look([x-d,angle==='alley'?4.57:9.1,z+offset],[x+.35,9.66,z],angle==='alley'?52:67);
    if(angle==='sill')look([x-d,8.17,z+offset],[x+1.9,7.46,z+.61],65);
    report=()=>{
      const levels=[];
      for(let i=1;i<=4;i++)if(R3.scene.getObjectByName('wreck:room:'+b.id+':'+i)?.getObjectByName('ci3:furniture-group'))levels.push(i);
      note('levels',{levels,ruined:b.ruined});
      if(angle!=='full')check(levels.length===4,'view missing '+levels);
    };
  };
  routes.roofline=angle=>{
    const kind=(angle.startsWith('pad')||angle==='terrace')?'helipad':angle.startsWith('hotel')?'hotel':
       (angle.startsWith('step')||angle==='horizon')?'landmark':angle.startsWith('rod')?'spire':'office';
    const b=observed=selectTower(kind,kind==='office'?2:null),top=b.tiers.at(-1);
    CB3.rooftop(b.id);
    const bb=FacadeShape.polyBBox(top.poly),x=(bb.x0+bb.x1)/2,z=(bb.z0+bb.z1)/2;
    const mast=roofMast(b,kind);
    const aim=top.y1+(mast?(mast.base+mast.h)*.38:.76),width=Math.max(bb.w,bb.d,mast?.h||0,14);
    const d=angle==='third'||angle==='terrace'||angle==='horizon'||angle.endsWith('far')?330:angle==='second'||angle.endsWith('mid')?112:Math.max(23,width*1.19);
    const from=previous?.key===b.id?previous.d:d;
    const trail=[];
    previous={d,key:b.id};
    drive=t=>{
      const u=from+(d-from)*t,p=kind==='helipad'?.86:.34;
      look([x-.63*u,aim+p*u,z+.77*u],[x,aim,z],Math.atan(width*.61/u)*360/Math.PI);
    };
    drive(0);
    post=()=>{
      const lod=b._farActive?2:b.lod;
      if(trail.at(-1)!==lod)trail.push(lod);
      if((lod===0)===!!b.crownVisible)check(false,'lost or duplicate roof '+lod);
    };
    report=()=>note('roof',{id:b.id,kind,trail,slots:b.crownParts.length,mast});
  };
  routes.variety=angle=>{
    const b=observed=selectTower('office'),x=b.cx,z=b.cz;
    const [dx,h,dz]=({block:[65,112,80],sides:[142,125,31],downtown:[-188,162,-102],river:[-290,188,-142],towers:[156,146,-253]})[angle];
    look([x+dx,h,z+dz],[x,31,z],angle==='block'?49:35);
    report=()=>note('district',{id:b.id,camera:cam.position,styles:8});
  };
}
// views highcuts-cleared=197 highcuts-sill highcuts-east highcuts-wet-rain highcuts-after-night roofline-horizon roofline-terrace
// views homeview-parlor homeview-outward homeview-clear=146 homeview-openings homeview-late-night
// views roofs-red roofs-saw roofs-hvac roofs-garden roofs-tank roofs-corner-rain roofs-wall-night
// views supports-house supports-househit=163 supports-flats supports-flatshit=147 supports-warehouse supports-warehousehit=153 supports-mid supports-rain-rain supports-dark-night
// views supports-parking supports-underground supports-parkhit=172 supports-north=122 supports-void supports-after
// views oldrow-lane oldrow-above oldrow-end oldrow-split=185 oldrow-wet-rain oldrow-repaired
// views floorfill-apartment floorfill-lobby floorfill-medical floorfill-restaurant floorfill-hotel floorfill-office
{
  const stock=()=>CITY3D.allBuildings.map(q=>CB3.buildingAt(q.id)).filter(b=>b&&!b.replaced&&!b.ruined);
  const warm=b=>{observed=b;CITYGAME.goto(b.x0-2,b.cz);CB3.rooftop(b.id);rat.inv=80;};
  const strike=(b,x,z,l)=>{
    for(let i=0;i<9;i++)if(CITYBREACH.hit(b,x,z,10,false,true,l))return true;
    return false;
  };
  const struck=new Set();
// views roofs-petal roofs-trees roofs-weave-rain supports-walkout=198 supports-girders supports-stress=29
// views roofs-meadow roofs-grove roofs-dusk-night roofs-deck roofs-valve roofs-risers-rain supports-lower supports-lowerhit=109 supports-below
  routes.roofs=angle=>{
    const condition={
      red:b=>b.kind==='house',corner:b=>b.kind==='house',
      hvac:b=>!b.highrise&&!b.complex&&b.cat==='office'&&b.kind!=='parking'&&b.style.roof!=='garden',
      ...Object.fromEntries(['wall','meadow','grove','dusk','petal','trees','weave'].map(k=>[k,b=>b.style.roof==='garden'])),
      ...Object.fromEntries(['deck','valve','risers'].map(k=>[k,b=>b.style.roof==='tank']))
    }[angle]||((b)=>b.style.roof===angle);
    const b=stock().filter(b=>!b.raw.complex&&condition(b)).sort((a,b)=>b.w*b.d-a.w*a.d)[0];
    if(!b)throw Error('missing roof '+angle);
    warm(b);
    const t=b.tiers.at(-1),bb=FacadeShape.polyBBox(t.poly);
    const x=(bb.x0+bb.x1)/2,z=(bb.z0+bb.z1)/2,y=t.y1;
    const radius=Math.max(bb.w,bb.d)*.65;
    const door=b.rooftop?.items.find(o=>o.kind==='hatch');
    if(angle==='petal'||angle==='weave')look([x-.192*bb.w,y+.71,z-.103*bb.d],[x-.251*bb.w,y+.16,z-.25*bb.d],57);
    else if(angle==='grove')look([x-.28,y+1.19,z-1.99],[x-.221*bb.w,y+.31,z-.275*bb.d],59);
    else if(angle==='dusk')look([x+2.51,y+1.69,z+4.32],[x,y+.78,z-.68],57);
    else if(angle==='valve')look([x-3.51,y+1.38,z+1.91],[x-1.26,y+.81,z],51);
    else if(angle==='risers')look([x-4.22,y+3.05,z+5.73],[x-.81,y+1.84,z],64);
    else if(angle==='corner')look([bb.x0-1.84,y+1.66,bb.z0-1.32],[bb.x0+.65,y+.38,bb.z0+.52],51);
    else if(angle==='red')look([x-3.17,y+2.39,bb.z0-2.71],[x,y+.39,bb.z0+.64],48);
    else if(angle==='hvac'&&door)look([door.x+3,y+3.49,door.z+4],[door.x,y+.27,door.z],63);
    else look([x-radius*.7,y+radius*1.05,z+radius*.96],[x,y+.46,z],61);
    note('roof',{id:b.id,kind:b.kind,roof:b.style.roof,items:b.rooftop?.items.map(o=>o.kind),tiers:b.tiers.length});
  };
  routes.supports=angle=>{
    const kind=angle.startsWith('house')?'house':angle.startsWith('warehouse')?'warehouse':
      ['parking','parkhit','underground','lower','lowerhit','below','walkout','girders','stress'].includes(angle)?'parking':
      ['north','void','after'].includes(angle)?'mall':'flats';
    if(kind==='mall'){
      const id='bld-downtown-019',b=CB3.buildingAt(id);
      if(angle==='after')CITYGAME.afterReset();
      if(!CITYGAME.enterBuilding(id,1))throw Error('cannot enter gallery');
      const {plan:p}=CITYGAME.current(),a=p.atrium,y=FloorPlans.FLOOR_H*2;
      if(angle==='north'){
        const zone=CITYBREACH.bearingStatus(b.raw).zones.find(q=>q.id==='nw');
        for(const key of zone.cells){
          const [x,z]=key.split(':')[1].split(',').map(Number);
          CITYBREACH.hit(b.raw,x,z,30,true,true,2,true);
        }
        G.t+=1.76;CITYBREACH.update();
      }
      const u=b.cx-a.w/2,v=b.cz-a.h/2;
      look(angle==='void'?[u+.71,y+.46,v+2.66]:[u+3.59,y-1.71,v+4.04],[u-.74,y+.84,v-.98],68);
      report=()=>{
        const floors=b.raw.floors.map((_,i)=>BuildingDamage.floor(id,i)?.removed||0);
        note('gallery',{floors});
        check(angle==='after'?!floors.some(Boolean):floors[2]&&floors[3]&&!floors[1],'gallery floor state');
      };
      return;
    }
    const b=kind==='flats'?CB3.buildingAt('bld-residential-west-083'):
      stock().filter(b=>b.kind===kind&&b.floorCount>=2).sort((a,b)=>b.floorCount-a.floorCount)[0]||
      stock().filter(b=>b.kind===kind||kind==='warehouse'&&b.kind==='factory')[0];
    if(!b)throw Error('missing '+kind);
    warm(b);
    const x=b.x0,z=b.raw.y0,l=b.floorCount>1?1:0,base=FLOOR1_Y*l;
    Object.assign(rat,{hero:'capybara',inv:80,x:(x-1.45)*TILE,y:(z+2.6)*TILE});
    if((angle.endsWith('hit')||angle==='walkout')&&!struck.has(b.id)){
      const result=[];
      for(const [u,v] of [[0,1],[1,0],[0,2]])if(strike(b.raw,x+u,z+v,l))result.push([u,v]);
      CITYBREACH.update();struck.add(b.id);check(result.length,'no corner hits');
      note('hits',{id:b.id,result});
    }
    if(angle==='walkout')look([x-1.41,base+1.93,z+1.71],[x+1.21,base+.93,z+1.88],75);
    else if(angle==='girders')look([x+2.27,.81,z+1.71],[x+.69,base*1.69,z+1.45],68);
    else if(angle==='stress'||angle.startsWith('lower'))look([x-2.45,base+1.92,z-.7],[x+.79,base+1.18,z+1.72],74);
    else if(angle==='below')look([x+1.19,.87,z+1.41],[x+1.49,base*3,z+1.95],74);
    else if(angle==='underground')look([x+1.41,1.31,z+1.18],[b.cx,1.69,b.cz],74);
    else if(angle==='mid')look([x-18,14,z-15],[b.cx,3.9,b.cz],45);
    else if(angle==='rain')look([x-2.94,base+1.43,z-1.42],[x+.69,base+1.31,z+1.03],64);
    else look([x-5.37,base+2.35,z-4.53],[x+.95,base+1.48,z+1.27],58);
    report=()=>{
      const levels=b.raw.floors.map((_,i)=>BuildingDamage.floor(b.id,i)?.removed||0);
      note('structure',{id:b.id,kind:b.kind,levels,triangles:b.shellTriangles,holes:BuildingDamage.states.get(b.id)?.holes.size});
      check(!!b.shell&&!b.ruined,'lost neighboring bays');
    };
  };
  let row;
  routes.oldrow=(angle,mode)=>{
    if(!row){
      const lots=CITY3D.infill.concat(CITY3D.fringe.lots).filter(b=>b.floorCount>1&&CBAY.shellFor(b.id)?.length);
      const pairs=[];
      for(const b of lots){
        const {cx,cz,nx,nz}=BuildingDoors.threshold(b);
        const along=c=>c.x0*nz-c.y0*nx;
        for(const c of lots){
          if(c===b||b.dir!==c.dir||b.floorCount===c.floorCount)continue;
          const a=BuildingDoors.threshold(c);
          const offset=Math.abs((a.cx-cx)*nx+(a.cz-cz)*nz),dist=Math.abs(along(c)-along(b));
          if(offset<2&&dist<22)pairs.push({b,c,score:offset*2+dist+Math.hypot(cx-148,cz-21)*.012});
        }
      }
      row=pairs.sort((a,b)=>a.score-b.score)[0];
    }
    const {b,c}=row;
    const {cx:x,cz:z,nx,nz}=BuildingDoors.threshold(b);
    const a=BuildingDoors.threshold(c),u=(a.cx-x)*nz-(a.cz-z)*nx;
    const pos=(d,t,h)=>[x+nx*d+nz*t,h,z+nz*d-nx*t];
    if(angle==='repaired')CITYGAME.afterReset();
    if(mode!=='camera'){
      CITYGAME.goto(x+nx*1.3,z+nz*1.3);
      Object.assign(rat,{inv:60,hero:'capybara'});
    }
    if(angle==='split'){
      for(const [q,s] of [[b,Math.sign(u)],[c,-Math.sign(u)]]){
        const door=BuildingDoors.threshold(q);
        const px=nx?door.x:nz*s>0?q.x1:q.x0,pz=nz?door.z:-nx*s>0?q.y1:q.y0;
        if(!strike(q,px,pz,1))strike(q,px-s*nz,pz+s*nx,1);
      }
      CITYBREACH.update();
    }
    const [d,t,h]=({lane:[7.5,-.51,3.18],above:[8.5,.33,Math.max(b.height,c.height)+6],
      end:[4.4,.87,6.4],split:[6.77,.23,4.28],wet:[5.2,.54,4.48],repaired:[6.77,.23,4.28]})[angle];
    look(pos(d,u*t,h),pos(-.54,u*.5,angle==='above'?b.height:4.36),70);
    report=()=>note('seam',[b,c].map(q=>[q.id,q.dir,q.height,BuildingDamage.states.get(q.id)?.holes.size||0]));
  };
  routes.floorfill=angle=>{
    const candidates=[];
    for(const b of stock()){
      if(b.raw.complex||b.raw.enterable===false)continue;
      const level=b.raw.floors.findIndex(f=>f.program===angle);
      if(level<0)continue;
      candidates.push({b,level});
    }
    const {b,level}=candidates.sort((a,b)=>b.b.w*b.b.d-a.b.w*a.b.d)[0]||{};
    if(!b||!CITYGAME.enterBuilding(b.id,level))throw Error('no large suite '+angle);
    rat.inv=60;
    const p=CITYGAME.current().plan,y=CITYGAME.floorBaseY();
    let best={dist:0};
    for(let j=1;j<p.h-1;j++)for(let i=1;i<p.w-1;i++){
      if(/[X#DV]/.test(p.grid[j][i]))continue;
      for(const start of [.31,-.31,1.26,-1.26,2.17,-2.17,2.69,-2.69]){
        const dx=Math.cos(start),dz=Math.sin(start);
        let d=.21;
        for(;d<22;d+=.47){
          const x=Math.floor(i+.5+dx*d),z=Math.floor(j+.5+dz*d);
          if(x<1||z<1||x>=p.w-1||z>=p.h-1||p.grid[z][x]==='#')break;
        }
        if(d>best.dist)best={i,j,dx,dz,dist:d};
      }
    }
    const {i,j,dx,dz}=best,x=p.x0+i+.5,z=p.y0+j+.5;
    look([x,y+1.47,z],[x+dx*4.1,y+1.12,z+dz*4.1],69);
    note('large',{id:b.id,level,shape:[p.w,p.h],program:p.program,area:p.w*p.h,items:p.objs.length,clear:best.dist,rows:p.windowRows?.length});
  };
}
