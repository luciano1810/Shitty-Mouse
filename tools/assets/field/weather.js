// 同一机位固定实际材质、雨停排水与损毁状态。仅在隔离的 Godot 工程载入。
// views material-kitchen=12 material-linen-night=14 material-rest=11 material-taps=13
// views daylight-street=17 daylight-bead-rain=71 daylight-lamps-night=34 daylight-roof=16 daylight-avenue=26 daylight-evening-night=26 daylight-city-night=17
// views rainfall-channel-rain=71 district-hospitalBed-rain=66
// views weathering-heat=243 weathering-scuff=98
{
  function outside(x,z){
    if(G.inBuilding)CITYGAME.leaveBuilding();
    switchFloor(0);
    CITYGAME.goto(x-.5,z-.5);
    Object.assign(rat,{x:x*TILE,y:z*TILE,jumpY:0,vx:0,vy:0,inv:180});
  }
  function materialReport(){
    const channels={},used={};
    for(const [key,lib] of Object.entries({atelierLibrary,frontageLibrary,kerbLibrary,livingLibrary,
      marketLibrary,mobilityLibrary,uniformLibrary,fancyRatLibrary})){
      const marks={};
      for(const s of lib.slots||[])marks[s.name]=[s.finish,s.rough,s.metal,s.ao,s.normal];
      channels[key]=marks;
    }
    R3.scene.traverseVisible(o=>{
      if(!o.material)return;
      for(const m of Array.isArray(o.material)?o.material:[o.material]){
        const v=m?.tideSurface;
        if(!v)continue;
        const k=v.packed?'atlas'+v.family:v.kind;
        used[k]=(used[k]||0)+1;
      }
    });
    note('channels',{used,slots:view==='kitchen'?channels:undefined});
  }
  routes.material=angle=>{
    const [id,level,x,z,u,d,h,v,fov]={
      kitchen:['bld-residential-west-072',0,26.53,224.5,-.62,2.8,1.45,.76,49],
      taps:['bld-residential-west-072',0,25.49,224.5,.47,1.21,1.312,.86,44],
      linen:['bld-residential-west-073',1,35.51,174.5,-.4,1.29,1.05,.712,62],
      rest:['bld-residential-west-073',0,34.5,164.5,1.247,1.735,.902,.548,55]
    }[angle];
    if(G.inBuilding)CITYGAME.leaveBuilding();
    if(!CITYGAME.enterBuilding(id,level))throw Error('missing home '+id);
    const {plan:p}=CITYGAME.current(),y=CITYGAME.floorBaseY()+(p.surfaceY||0);
    storage={kind:'material'};
    Object.assign(rat,{x:(x-.66)*TILE,y:(z+1.04)*TILE,vx:0,vy:0,inv:120,jumpY:0});
    look([x+u,y+h,z+d],[x,y+v,z],fov);
    report=materialReport;
  };
  const moisture=()=>{const s=DAY3.view;return [+s.rain.toFixed(4),+s.wet.toFixed(4),+s.runoff.toFixed(4)];};
  function drain(){
    const at={6:'storm',16:'drop',25:'clear',31:'start',39:'trace',54:'late'};
    const log=[];
    drive=()=>{
      if(frames===23)WX.set('clear',{instant:true});
      // 只推进光照/地表水的积分，同一盏灯、同一条街，不跳跃人物和交通时间。
      if(frames>24)R3.setMood(G.weather,.55,false,0);
      Tide.fieldShot=at[frames]?label+'-'+at[frames]:'';
      if(at[frames])log.push([frames,...moisture()]);
    };
    report=()=>{
      const end=moisture();
      note('drain',{log,end});
      check(log[0][1]>0 && log[2][1]===0 && log[2][3]>end[2] && end[2]<.08,'water film');
    };
  }
  routes.rainfall=()=>{
    const x=727,z=539.6;
    outside(x+3.7,z-2.09);
    look([x-2.17,.368,z-1.79],[x+2.11,.39,z-.02],60);
    drain();
  };
// views snowfall-street=48 snowfall-street-night=48
  routes.snowfall=()=>{
    const x=727,z=539.6;
    outside(x+1,z-.4);
    WX.set('snow',{instant:true});
    look([x-2.17,1.36,z-1.79],[x+2.11,.16,z-.02],60);
  };
  routes.daylight=angle=>{
    const b=CITY3D.getBuilding('bld-downtown-019'),q=CB3.buildingAt(b.id);
    const {cx:x,cz:z,nx,nz}=BuildingDoors.threshold(b);
    const at=(v,u,h)=>[x+nx*v+nz*u,h,z+nz*v-nx*u];
    const [px,,pz]=at(1.83,2.43,0);
    const [d,u,h,a,k,fov]={
      street:[4.29,-4.33,1.62,2.11,3.46,59],bead:[1.264,4.163,.376,.78,.438,62],
      lamps:[5.4,-2.61,1.95,1.63,2.716,62],roof:[11.61,6.794,q.height+7.5,-8.4,q.height,54],
      avenue:[48.21,27.141,19.01,-6.2,11.11,51],evening:[48.21,27.141,19.01,-6.2,11.11,51],
      city:[246.4,175.19,94.1,-7.33,13.21,23]
    }[angle];
    const eye=at(d,u,h);
    if(d>26)outside(eye[0],eye[2]);else outside(px,pz);
    look(eye,at(a,angle==='bead'?3.91:0,k),fov);
    if(angle==='bead')drain();
    else report=()=>note('palette',{id:b.id,lod:q._farActive?2:q.lod,eye,sky:DAY3.view.day,light:DAY3.view.lamps});
  };
  routes.weathering=angle=>{
    if(angle==='scuff'){
      const b=CITY3D.getBuilding('bld-residential-west-074'),o=BuildingDoors.threshold(b);
      const {cx:x,cz:z,nx,nz}=o;
      const wall=CityWalls.edge(b,Math.floor(x+nz*3.11-nx*.5),Math.floor(z-nx*3.11-nz*.5),0);
      const p=wall||o;
      outside(p.cx+nx*2.17,p.cz+nz*2.17);
      look([p.cx+nx*3.11+nz*.876,1.57,p.cz+nz*3.11-nx*.876],[p.cx,1.64,p.cz],54);
      if(!wall){note('edge',o);return;}
      drive=()=>{
        if(frames===8||frames===26||frames===41){
          CITYBREACH.hit(b,wall.x,wall.z,frames===41?16:1,false,true,0,true);
          CITYBREACH.update();
        }
        Tide.fieldShot=({5:'-new',20:'-scraped',33:'-fractured',52:'-burst'})[frames]?
          label+({5:'-new',20:'-scraped',33:'-fractured',52:'-burst'})[frames]:'';
      };
      report=()=>note('edge', [p.cx,p.cz,wall.x,wall.z,CITYBREACH.stats()]);
      return;
    }
    switchFloor(0);
    const choices=MAP[0].objs.filter(o=>o.kind==='sofa'&&!o.broken&&o.w>=(o.h||1));
    const target=choices.find(o=>{
      const c=fixtureCenter(o);
      return [1,1.65,2.05].every(k=>!/[#V]/.test(MAP[0].grid[Math.floor(c.z+k*(o.flip?-1:1))]?.[Math.floor(c.x)]??'#'));
    })||choices[0];
    const {x,z}=fixtureCenter(target),f=target.flip?-1:1;
    outside(x-.89,z+1.78*f);
    look([x+.38,1.028,z+2.33*f],[x,.487,z],49);
    const log=[],phases=[.08,.245,.54,.785,.99],ids=['smoke','faded','seared','coal','down'];
    let last=0;
    drive=()=>{
      Tide.fieldShot=frames===9?label+'-new':'';
      if(frames===12){
        const fire=TideFire.light({x:x-.33,z:z-.38*f,base:0,scope:'street'},14,false,3,true);
        check(!!fire,'no flame');
      }
      const heat=target.charred||0;
      if(heat!==last){
        log.push([frames,heat]);
        last=heat;
      }
      if(phases.length&&heat>=phases[0]){
        Tide.fieldShot=label+'-'+ids.shift();phases.shift();
      }
    };
    report=()=>{note('heat',{x,z,f,log});check(!phases.length,'burn stalled');};
  };
}
