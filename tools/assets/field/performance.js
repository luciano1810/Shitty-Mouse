// 只用于尚无连续记录的 77–80 项。镜头切换不重置地块或清理残骸。
// views rush-rooms=132 rush-journey-night=184
// views stress-cascade=353 stress-return=76 stress-reopen=67
// views panorama-wave=1428
// 已有往返、重建和完整波及进程的记录。以下只取超额画段。
// views rush-quay-night=61 stress-pivot=331 panorama-crest=680
// 保持同样的进站速度和加载过程，仅截取到换乘厅。连续计时期间不回读截图。
// views rush-landing-night=37
{
  const downtown='bld-downtown-019';
  function arrive(x,z){
    if(G.inBuilding)CITYGAME.leaveBuilding();
    switchFloor(0);
    CITYGAME.goto(x-.5,z-.5);
    Object.assign(rat,{x:x*TILE,y:z*TILE,vx:0,vy:0,jumpY:0,inv:90});
  }
  function measured(after){
    const m=globalThis.fieldMeter;
    let submitted=0,peak=0,maxCold=0,top=[],nonempty=0,peakFrame=0;
    const pre={made:m.made.slice(),freed:m.freed.slice(),lookups:m.lookups,obscured:m.obscured,
      shadowOnly:m.shadowOnly,shadows:m.shadows,instances:m.instances};
    const original=post,samples=[];
    post=()=>{
      original?.();
      if(m.cold>maxCold)maxCold=m.cold;
      if(m.submits>0)nonempty++;
      submitted+=m.triangles;
      if(m.triangles>peak){
        peak=m.triangles;peakFrame=frames;
        top=Object.entries(Tide.triSample||{}).sort((a,b)=>b[1][0]-a[1][0]).slice(0,10);
      }
      if(frames%45===15||Tide.fieldShot)samples.push([frames,m.triangles,m.submits,+m.cold.toFixed(3),
        m.instances-pre.instances,m.obscured-pre.obscured,m.shadowOnly-pre.shadowOnly,m.rooms.discarded]);
    };
    report=()=>{
      const move=(arr,prev)=>arr.map((v,i)=>v-prev[i]);
      const dup=Object.keys(m.decodes).filter(k=>m.decodes[k]>1);
      const reloaded=Object.keys(m.atlases).filter(k=>m.atlases[k].uploads>1);
      note('performance',{frames:frames,nonempty,avg:Math.round(submitted/frames),peak,peakFrame,
        maxCold,top,instances:m.instances-pre.instances,shadows:m.shadows-pre.shadows,
        shadowOnly:m.shadowOnly-pre.shadowOnly,lookups:m.lookups-pre.lookups,obscured:m.obscured-pre.obscured,
        allocated:move(m.made,pre.made),released:move(m.freed,pre.freed),room:m.rooms,
        atlases:Object.keys(m.atlases).length,dup,reloaded,samples});
      note('textures',{sizes:m.textureSizes,cumulativeTexels:m.uploadPixels});
      note('library',{decodedBytes:m.decodedBytes,decodes:m.decodes,parts:m.parts,pages:m.atlases});
      check(!dup.length&&!reloaded.length,'duplicate model resources');
      after?.();
    };
  }
  function entrance(b){
    const {cx:x,cz:z,nx,nz}=BuildingDoors.threshold(b);
    return (d,u,h)=>[x+nx*d+nz*u,h,z+nz*d-nx*u];
  }
  const goTo=(at,d=2.31,u=2.56)=>{const [x,,z]=at(d,u,0);arrive(x,z);};
  function names(shots){
    const which=shots[frames];
    Tide.fieldShot=which?label+'-'+which:'';
  }
  routes.rush=angle=>{
    const b=CITY3D.getBuilding(downtown),at=entrance(b);
    goTo(at);
    if(angle==='rooms'){
      const choices=CITY3D.allBuildings.filter(t=>t.id.startsWith('bld-downtown-')&&
        t.enterable!==false&&t.floors?.length&&t.entrance&&!t.infill&&!t.complex&&CB3.buildingAt(t.id));
      const sequence=[b,...choices.filter(t=>t!==b).slice(0,13)];
      // Revisit one warm room, then exceed the actual twelve-room cache.
      sequence.splice(2,0,b);sequence.push(b);
      const visited=[];
      let current,door;
      drive=()=>{
        const slot=Math.floor(frames/8),phase=frames%8;
        const target=sequence[slot];
        Tide.fieldShot='';
        if(!target)return;
        if(!phase){
          current=target;
          door=entrance(current);
          goTo(door);
          look(door(4.01,1.21,1.38),door(-1.03,0,1.44),61);
        }
        if(phase===3){
          if(!CITYGAME.enterBuilding(current.id,current.streetLevel||0))throw Error('entry '+current.id);
          visited.push(current.id);
          const y=CITYGAME.floorBaseY()+(CITYGAME.current().plan.surfaceY||0);
          look(door(-1.15,.19,y+1.28),door(-6.1,-1.33,y+1.13),71);
        }
        if([0,4,10,15].includes(slot)&&[2,7].includes(phase))Tide.fieldShot=label+'-'+slot+(phase===2?'a':'b');
        rat.inv=90;
      };
      measured(()=>{
        note('mounted',visited);
        check(visited.length===sequence.length&&fieldMeter.rooms.peak<=12,'room cache capacity');
      });
      return;
    }
    // 高速跨过老城、高架、新湾、商街和码头。各帧在生产相机投影下提交。
    const stops=[[25,2.3,25],[122,5.6,92],[338,22,139],[505,38,125],[626,2.88,187],
      [688,17,193],[811,12,161],[1011,22,306],[1203,52,487],[1306,21,632],
      [1286,3.5,613],[1294,7,574],[1160,17,434]];
    const pt=t=>{
      const f=Math.max(0,Math.min(.999999,t))*(stops.length-1);
      const a=stops[Math.floor(f)],c=stops[Math.ceil(f)];
      return a.map((x,j)=>x+(c[j]-x)*(f-Math.floor(f)));
    };
    let segment=-1;
    const tiers=[];
    drive=t=>{
      if(angle==='landing')t=(123+64*frames/63)/187;
      if(angle==='quay')t=(123+64*t)/187;
      const u=t*(stops.length-1),eye=pt(t),aim=pt(t+.028);
      if(segment!==Math.floor(u)){
        segment=Math.floor(u);
        arrive(eye[0],eye[2]);
      }
      const direction=Math.hypot(aim[0]-eye[0],aim[2]-eye[2]);
      aim[1]=eye[1]-Math.min(eye[1]-.7,direction*.32);
      if(8.87<u&&u<10.67)look(eye,[1299,2.9,638],48);
      else if(u>11.35)look(eye,[1012,8.4,376],52);
      else look(eye,aim,64);
      const counts=[0,0,0];
      for(const x of CITY3D.allBuildings){
        const m=CB3.buildingAt(x.id);
        if(!m)continue;
        if(m._farActive)counts[2]++;
        else if(m.chunk.visible&&m.group.visible&&m.lod>=0&&m.lod<2)counts[m.lod]++;
      }
      if(frames%10===4)tiers.push([frames,...counts]);
      if(angle==='landing')Tide.fieldShot='';
      else if(angle==='quay')names({29:'approach',35:'corner',42:'exit'});
      else names({10:'town',23:'road',36:'hills',53:'cross',64:'mall',81:'bay',94:'horizon',121:'harbour',137:'quay',152:'lane',177:'return'});
    };
    measured(()=>note('tiers',tiers));
  };
  const casualties=b=>[b,...CITY3D.allBuildings.filter(t=>t.id!==b.id&&t.id.startsWith('bld-downtown-')&&
    CB3.buildingAt(t.id)&&!t.infill&&!t.complex&&t.floorCount>1)
    .sort((a,c)=>Math.hypot(a.x0-b.x0,a.y0-b.y0)-Math.hypot(c.x0-b.x0,c.y0-b.y0)).slice(0,6)];
  function collapse(b){
    const zones=CITYBREACH.bearingStatus(b).zones;
    for(const z of zones){
      const [n,p]=z.cells[0].split(':'),[x,y]=p.split(',').map(Number);
      CITYBREACH.hit(b,x,y,30,true,true,Number(n),true);
    }
  }
  routes.stress=angle=>{
    const b=CITY3D.getBuilding(downtown),q=CB3.buildingAt(b.id),at=entrance(b),group=casualties(b);
    const estate=()=>group.map(o=>[o.id,CITYBREACH.ruined(o.id),Ruins.sites.get(o.id)?.parts.length||0]);
    const wide=()=>look(at(21.2,17.5,11.9),at(-4.11,1,7.4),68);
    if(angle==='reopen'){
      goTo(at);wide();
      drive=()=>{
        if(frames===18)look(at(5.21,-2.11,1.377),at(0,0,1.68),53);
        if(frames===32){
          if(!CITYGAME.enterBuilding(b.id,b.streetLevel||0))throw Error('cannot return to restored building');
          const y=CITYGAME.floorBaseY()+(CITYGAME.current().plan.surfaceY||0);
          look(at(-1.417,.18,y+1.655),at(-6.175,.271,y+.95),67);
        }
        if(frames===55){
          CITYGAME.leaveBuilding();
          look(at(7.27,3.54,1.722),at(-1.1,0,2.729),63);
        }
        names({12:'block',29:'gate',49:'room'});
      };
      measured(()=>{
        const progress=StoryArchive.loadArchive();
        note('reload',{progress,estate:estate(),status:CITYBREACH.stats()});
        check(progress.bestChapter>=2&&estate().every(v=>!v[1]&&!v[2])&&!q.ruined,'repair or story reload');
      });
      return;
    }
    if(angle==='return'){
      const parts=Ruins.sites.get(b.id)?.parts;
      if(!parts?.length){check(false,'requires stress-cascade');return;}
      const target=parts.filter(o=>!o.broken).sort((a,c)=>c.low-a.low)[0];
      const elevation=target.low+.32,dir=at(2.8,0,0);
      const inspect=()=>{
        const dx=dir[0]-target.x,dz=dir[2]-target.z,d=Math.hypot(dx,dz)||1;
        look([target.x+6*dx/d,elevation+4.78,target.z+6*dz/d],[target.x,elevation,target.z],58);
      };
      drive=()=>{
        if(frames===0){arrive(85,63);look([85,3.13,63],[98,1.843,70],64);}
        if(frames===13){goTo(at,4.7,-2.55);inspect();}
        if(frames===31){
          CITYDAMAGE.damage(target,1000,false,true,{x:target.x,z:target.z,y:elevation,base:0,scope:'street'});
        }
        if(frames===57)wide();
        names({10:'away',27:'plate',38:'chip',52:'gap'});
      };
      measured(()=>{
        note('revisit',{plate:target.kind,broken:target.broken,sites:estate()});
        check(estate().every(v=>v[1]&&v[2])&&target.broken,'ruin left after travelling');
      });
      return;
    }
    StoryArchive.reached(2);
    goTo(at,5.91,-2.71);wide();
    const events=[];
    drive=()=>{
      const i=(frames-23)/6;
      if(Number.isInteger(i)&&group[i])collapse(group[i]);
      if(frames===58)look(at(9.211,-3.6,3.55),at(-2.62,.96,4.49),75);
      if(frames===116)wide();
      if(frames===204)look(at(6.82,3.33,3.113),at(-2.306,.932,1.722),62);
      if(frames===266)look([q.cx-32,65,q.cz+38],[q.cx,3.36,q.cz],62);
      if(frames===318)wide();
      if(frames%15===0)events.push([frames,CITYBREACH.stats()]);
      if(angle==='pivot')names({187:'dust',307:'above',318:'cut'});
      else names({18:'before',55:'crack',81:'tilt',108:'drop',139:'collapse',169:'base',194:'dust',240:'rubble',299:'pan'});
    };
    measured(()=>{
      if(angle==='pivot')return;
      note('sequence',{events,group:estate(),progress:StoryArchive.loadArchive()});
      check(group.length===7&&estate().every(v=>v[1]&&v[2])&&!CITYBREACH.stats().collapsing,'seven building collapse');
    });
  };
  routes.panorama=angle=>{
    // This capture must be last. The production event itself ends the game.
    if(G.inBuilding)CITYGAME.leaveBuilding();
    switchFloor(0);
    TIDE_DISTRICT.startWave();
    const bookmarks=angle==='crest'?[.48,1.526,7.8,8.15,10.1]:[.48,1.526,3.9,6.45,7.44,9.76,11.531,13.51,15.174,16.927,18.79,20.97,21.69];
    const cuts=[];
    cam.fov=57;cam.updateProjectionMatrix();
    TIDE_DISTRICT.camera(cam);
    drive=()=>{
      TIDE_DISTRICT.camera(cam);
      const age=TIDE_DISTRICT.show()?.age||0;
      Tide.fieldShot='';
      if(bookmarks.length&&age>=bookmarks[0]){
        const n=bookmarks.shift();
        Tide.fieldShot=label+'-'+Math.round(n*100);
        const s=TIDE_DISTRICT.status();
        cuts.push([frames,age,s.phase,s.count,s.total]);
      }
      if(TIDE_DISTRICT.done()){
        Tide.fieldFrames=frames+1;Tide.fieldDone=true;
      }
    };
    measured(()=>{
      const s=TIDE_DISTRICT.status();
      note('wave',{cuts,status:s});
      if(angle==='crest')return;
      check(s.phase==='done'&&s.total===s.count&&s.completed===s.regions,'whole-city event');
    });
  };
}
