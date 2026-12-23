/* 潮湾轨道交通。u 为沿轨里程，v 为横向距离。站台、楼梯、车门、换乘
   通道都在城市的真实坐标中。线站与实体站场分开，望潮街红绿线同层换乘。 */
const BAYRAIL = (function(){
  'use strict';
  const TILE=40, clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const headway=30, dwell=10, accel=3.55, spacing=BAYTRACK.profile.spacing;
  const islandSeats=[-3.7,4.4];
  const platformY=BAYTRACK.profile.platform, start=6, end=15.7, stairV=6.08;
  const {trackEdge,platformEdge,platformEnd}=BAYTRACK.profile;
  const stringer=1.27,beamWidth=.18;
  const carFloor=.587,carOrigin=platformY-carFloor;
  const wheelRadius=.188,axleY=BAYTRACK.profile.railTop-carOrigin+wheelRadius;
  const trains=[], stops=[], boards=[];
  const lines=new Map(), hubs=new Map(), levels=new Map(), services=new Map(), cabins=new Map();
  const pendingPiers=new Map(), stationRestores=[];
  let root,cube,body,luminous,pt,box,segment,post,panel,solid,color,railContact,captureStation;
  let city,previousView=null,marina=null,marinaPreview=false;
  let time=0,active=null,reentry=0,hud=null,lastHud='',lastBoard=-1;
  let announcement=0;
  function announce(){
    if(time<announcement)return;
    announcement=time+6;
    UI3.toast('车站广播　请注意脚下安全','info',2.6);
    const t=AU.now();
    for(const [offset,note] of [[0,659.25],[.19,523.25]])AU.tone(t+offset,note,note,.55,'sine',.071);
  }
  const dark='#413d39', steel='#9e9c92', ivory='#f4eee0', teal='#63584d', mint='#9bdfbb', amber='#f4c776';
  const number=side=>side>0?'1':'2';
  const lineOf=st=>lines.get(st.lineId);
  const hubOf=st=>hubs.get(st.hubId);
  const service=(st,side)=>services.get(st.id+':'+side);
  const ink=(st,side)=>service(st,side)?.line.color||'#98a5ad';
  const routeTitle=s=>s?s.terminal.name+'方向':'对侧站台候车';
  function floorName(st){
    if(st.underground)return '地下站厅';
    if(st.atGrade)return '地面站 · 夹层站厅';
    const hub=hubOf(st);
    const upper=hub.accessLevels.filter(v=>v.id && v.id!=='street' && !v.marina && v.y>0);
    if(upper.length>1)return st.id===upper.at(-1).id?'上层站厅':'下层站厅';
    return hub.lines.length>1?'高架站厅':'站厅';
  }
  const lineNames=st=>st.platforms.map(k=>lines.get(levels.get(k).lineId).name).join(' · ');
  const pos=(st,u,v,h)=>{const p=lineOf(st).at(st.s+u,v);p.y+=h;return p;};
  function place(p){rat.x=p.x*TILE;rat.y=p.z*TILE;active.y=p.y;}
  function stopMoving(){rat.vx=rat.vy=rat.dashT=0;}
  function stationCode(st){return st.platforms.map(k=>levels.get(k).code).join(' / ');}
  function initStops(city){
    for(const hub of city.stations)hubs.set(hub.id,hub);
    for(const l of city.railways){
      lines.set(l.id,l);
      l.stations.forEach(st=>{
        st.island=st.hubId==='central';
        levels.set(st.id,st);
      });
    }
    stops.push(...city.railStops);
  }
  const physical=st=>st.shared?hubOf(st):st;
  const levelFor=(hub,id)=>stops.find(st=>st.hubId===hub.id && st.platforms.some(k=>levels.get(k).lineId===id));
  const hubRuined=hub=>!!hub && (hub._entryRuined || stops.filter(s=>s.hubId===hub.id).every(s=>s._ruined));

  function registerStationPier(stationId,o,support){
    let bag=pendingPiers.get(stationId);
    if(!bag)pendingPiers.set(stationId,bag=[]);
    bag.push({o,support});
  }

  function collapseHubEntry(hub,p){
    if(!hub || hub._entryRuined)return;
    hub._entryRuined=true;
    const fromRat=!!(typeof Evidence!=='undefined'&&Evidence.active);
    for(const o of hub._entryParts||[])if(!o.broken)CITYPARTS.remove(o);
    if(hub._entryPanels)CITYPARTS.remove(hub._entryPanels);
    for(const it of hub._entryItems||[]){
      if(it.m && it.m[13]>=-.35)BAYTRACK.hideItem(it);
    }
    const cab=cabins.get(hub.id);
    const hasUnderground=stops.some(s=>s.hubId===hub.id&&s.underground);
    if(cab && !hasUnderground){
      const prevVis=cab.frame.visible;
      cab.frame.visible=false;
      stationRestores.push(()=>{cab.frame.visible=prevVis;});
    }
    const center=city.entryPoint(hub,2.2,.8);
    const groundY=window.CR3?.rawPaving?.(center.x,center.z)??city.walkHeightAt?.(center.x,center.z)??0;
    const yaw=Math.atan2(hub.facing.x,hub.facing.z);
    BAYTRACK.addStationRuin({x:center.x,y:groundY,z:center.z},yaw,7.5,6.2);
    const fxAt={x:center.x,y:groundY+.8,z:center.z,base:groundY,scope:'street'};
    if(typeof WRECK3!=='undefined'){
      WRECK3.scatter(fxAt,'stone',36,1.65);
      WRECK3.scatter(fxAt,'glass',20,1.55);
      WRECK3.plume(fxAt,'dust',2.6,2.7);
    }
    window.TideDynamics?.emit('collapse',{...fxAt,y:groundY+2.4},18,4.6);
    if(typeof CITYDAMAGE!=='undefined')CITYDAMAGE.record('stationEntryCollapse',fxAt,true,fromRat);
    if(active && active.st?.hubId===hub.id && ['lobby','lift','choose','flight'].includes(active.mode) && active.y>-2){
      const out=city.entryPoint(hub,5.2,0);
      rat.x=out.x*TILE;rat.y=out.z*TILE;
      active=null;reentry=time+.5;
      stopMoving();
    }
    if(Math.hypot(center.x-rat.x/TILE,center.z-rat.y/TILE)<72){
      G.shake=Math.max(G.shake,1.15);G.shakeT=.42;
      sfx.crashBreak();addNoise(30,center.x*TILE,center.z*TILE);
      if(typeof CITY_NEWS!=='undefined'&&CITY_NEWS.breaking){
        CITY_NEWS.breaking(hub.name+'地铁出入口坍塌封口！',
          '站口通道阻断，周边客流紧急疏散',{topic:'stationCollapse',where:hub.name});
      }
    }
    stationRestores.push(()=>{
      hub._entryRuined=false;
      hub._entryBrokenBearings?.clear();
    });
  }

  function onEntryBearingBroken(hub,o,p){
    if(!hub)return;
    hub._entryBrokenBearings??=new Set();
    hub._entryBrokenBearings.add(o);
    const total=hub._entryBearings?.length||4;
    if(p && Math.hypot(p.x-rat.x/TILE,p.z-rat.y/TILE)<40){
      addText(p.x*TILE,p.z*TILE-36,'站口承重柱损毁 '+hub._entryBrokenBearings.size+'/'+total,'#ffae52',16);
    }
    if(hub._entryBrokenBearings.size>=total && !hub._entryRuined){
      collapseHubEntry(hub,p);
    }
    return ()=>{hub._entryBrokenBearings?.delete(o);};
  }

  function collapseStation(st,p){
    if(!st || st._ruined)return;
    st._ruined=true;
    const fromRat=!!(typeof Evidence!=='undefined'&&Evidence.active);
    for(const o of st._parts||[])if(!o.broken)CITYPARTS.remove(o);
    if(st._shellPanels)CITYPARTS.remove(st._shellPanels);
    for(const it of st._shellItems||[])BAYTRACK.hideItem(it);
    const rail=lineOf(st);
    BAYTRACK.collapseStationTrack(rail,st,fromRat);
    // 同层换乘站（如望潮街）同时停运共站另一条线
    for(const platId of st.platforms||[]){
      const plat=levels.get(platId);
      const otherLine=plat && lines.get(plat.lineId);
      if(otherLine && otherLine!==rail && !BAYTRACK.hold(otherLine)){
        BAYTRACK.stationFault(otherLine,st,trains);
      }
    }
    const center=rail.at(st.s);
    const fxAt={x:center.x,y:center.y+.8,z:center.z,base:Math.max(0,center.y),scope:'street'};
    window.TideDynamics?.emit('collapse',{x:center.x,y:Math.max(2.5,center.y+2.5),z:center.z,base:0,scope:'street'},26,7.5);
    if(typeof CITYDAMAGE!=='undefined')CITYDAMAGE.record('stationCollapse',fxAt,true,fromRat);
    if(active && (active.st===st || active.st?.id===st.id)){
      const h=active.y;
      active=null;reentry=time+.5;
      stopMoving();
      if(h>.5)G.fall={height:h,speed:0};
    }
    const hub=hubOf(st);
    if(hub && hub.id!=='marina' && !hub._entryRuined && stops.filter(s=>s.hubId===hub.id).every(s=>s._ruined)){
      collapseHubEntry(hub,p);
    }
    if(Math.hypot(center.x-rat.x/TILE,center.z-rat.y/TILE)<90){
      G.shake=Math.max(G.shake,1.35);G.shakeT=.55;
      if(typeof C3!=='undefined'&&C3.kick)C3.kick(1.45,.45);
      sfx.crashBreak();addNoise(36,center.x*TILE,center.z*TILE);
      if(typeof CITY_NEWS!=='undefined'&&CITY_NEWS.breaking){
        CITY_NEWS.breaking(st.name+'承重结构尽毁，地铁站坍塌！',
          '轨道线路紧急停运，救援与查勘力量已出动',{topic:'stationCollapse',where:st.name});
      }
    }
    lastBoard=-1;
    stationRestores.push(()=>{
      st._ruined=false;
      st._brokenBearings?.clear();
    });
  }

  function onStationBearingBroken(stationId,o,p,support=null){
    const st=stops.find(s=>s.id===stationId)||levels.get(stationId);
    const saved=[];
    if(support && p){
      const grid=typeof MAP!=='undefined'?MAP.ground?.grid:null;
      if(grid){
        const gx=Math.floor(p.x),gz=Math.floor(p.z);
        for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
          const row=grid[gz+dz];
          if(row?.[gx+dx]==='V'&&Math.hypot(gx+dx+.5-p.x,gz+dz+.5-p.z)<1.6){
            saved.push([row,gx+dx,'V']);row[gx+dx]='c';
          }
        }
      }
    }
    if(st){
      st._brokenBearings??=new Set();
      st._brokenBearings.add(o);
      const total=st._bearings?.length||1;
      if(p && Math.hypot(p.x-rat.x/TILE,p.z-rat.y/TILE)<48){
        addText(p.x*TILE,p.z*TILE-36,st.name+' 承重结构损毁 '+st._brokenBearings.size+'/'+total,'#ffae52',16);
      }
      if(st._brokenBearings.size>=total && !st._ruined){
        collapseStation(st,p);
      }
    }
    return ()=>{
      for(const [row,gx,ch] of saved)if(row[gx]==='c')row[gx]=ch;
      st?._brokenBearings?.delete(o);
    };
  }


  // 实体倒计时牌。与候车提示、进站制动、开关门共用下面的发车时刻。
  function board(st,dir,p,dx,dz,width,owner=null){
    const cv=document.createElement('canvas');cv.width=640;cv.height=128;
    const texture=new THREE.CanvasTexture(cv);texture.encoding=THREE.sRGBEncoding;
    const mat=new THREE.MeshBasicMaterial({map:texture,toneMapped:false});
    const surface=new THREE.PlaneGeometry(width,width*.2);
    const faces=[];
    for(const side of [-1,1]){
      const mesh=new THREE.Mesh(surface,mat);faces.push(mesh);
      mesh.position.set(p.x+dx*.049*side,p.y,p.z+dz*.049*side);
      mesh.rotation.y=Math.atan2(dx*side,dz*side);root.add(mesh);
    }
    if(owner)owner.beforeBreak=()=>{
      for(const face of faces)face.visible=false;
      return ()=>{lastBoard=-1;};
    };
    boards.push({st,dir,texture,faces,owner,g:cv.getContext('2d'),text:''});
  }
  let boardCursor=0,boardPending=false,boardKey='',boardX=NaN,boardZ=NaN;
  function updateBoards(){
    const n=boards.length;
    if(!n)return;
    const rx=rat.x/TILE,rz=rat.y/TILE;
    const under=(active?.y??0)<-.1;
    const key=(active?active.st?.id||1:0)+':'+(under?1:0);
    const moved=!(Math.hypot(rx-boardX,rz-boardZ)<=3);
    const tick=Math.floor(time*4);
    if(lastBoard===tick && !boardPending && key===boardKey && !moved)return;
    lastBoard=tick;boardKey=key;
    if(moved){boardX=rx;boardZ=rz;}
    const strict=!!(typeof Tide!=='undefined'&&Tide.strictVerify);
    const limit=strict?n:(active?4:2);
    let redrawn=0,pending=false,nextCursor=boardCursor%n;
    for(let i=0;i<n;i++){
      const idx=(boardCursor+i)%n,b=boards[idx];
      const dist=Math.hypot(b.st.x-rx,b.st.z-rz);
      const visible=!b.owner?.broken && !b.st._ruined && dist<49 &&
        (!b.st.underground || under);
      if(!visible){
        for(const mesh of b.faces)mesh.visible=false;
        continue;
      }
      const fp=b.faces[0].position;
      const live=!b.text || active || (dist<=28 && (dist<=20 || typeof CL3==='undefined' || CL3.inView(fp.x,fp.z,4.5,fp.y)));
      if(live){
        const info=arrival(b.st,b.dir),str=countdown(info);
        if(b.text!==str){
          if(redrawn<limit){
            redrawn++;
            nextCursor=(idx+1)%n;
            b.text=str;
            const g=b.g,accent=ink(b.st,b.dir),svc=service(b.st,b.dir);
            g.fillStyle='#0c1b24';g.fillRect(0,0,640,128);
            g.fillStyle=accent;g.fillRect(0,0,9,128);
            g.font='bold 44px "PingFang SC", sans-serif';g.textBaseline='middle';
            g.fillText(svc?svc.line.code+'  '+routeTitle(svc):'请到 '+number(-b.dir)+' 站台乘车',25,65,397);
            g.textAlign='right';g.fillStyle='#ffda93';g.font='bold 46px "PingFang SC",monospace';
            g.fillText(str,613,65,170);g.textAlign='left';
            b.texture.needsUpdate=true;
          }else{
            pending=true;
          }
        }
      }
      const show=!!b.text;
      for(const mesh of b.faces)mesh.visible=show;
    }
    boardCursor=nextCursor;
    boardPending=pending;
  }
  function station(st){
    const v=(u,d,h)=>pos(st,u,d,h);
    const rail=lineOf(st),hub=hubOf(st),p0=rail.at(st.s);
    const H=st.hallHeight;
    const {half,lip,wall,wallWidth}=city.railSection;
    const level=(u,d,h)=>{const p=v(u,d,0);p.y=H+h;return p;};
    // 机场站 1 站台与 T1 共墙。只收进靠航站楼的一边，反侧站厅入口和楼梯位置不变。
    const attached=st.id===TIDE_SITE.terminal.station;
    const collapsible=!st.underground && hub!==marina?.hub && !attached;
    st._shellItems=[];st._parts=[];st._bearings=[];st._brokenBearings=new Set();st._ruined=false;
    const shellPanels=CITYPARTS.asset('stationShell','station');shellPanels.noIndex=true;
    st._shellPanels=shellPanels;
    if(collapsible){
      for(const rec of pendingPiers.get(st.id)||[]){
        st._bearings.push(rec.o);
        st._parts.push(rec.o);
      }
    }
    const useHallBearings=collapsible && (st.atGrade || st._bearings.length<2);
    const stPanel=(text,sub,p,dx,dz,w,h,bg,ink)=>{
      if(collapsible && !CITYPARTS.current())CITYPARTS.frame(shellPanels,()=>panel(text,sub,p,dx,dz,w,h,bg,ink));
      else panel(text,sub,p,dx,dz,w,h,bg,ink);
    };
    const stPart=(type,fn,scope='street')=>{
      const o=CITYPARTS.group(type,fn,'station',scope);
      o.stationId=st.id;
      st._parts.push(o);
      return o;
    };
    const terminalEdge=TIDE_SITE.terminal.stationOffset;
    const hallEdge=attached?terminalEdge-.276:Infinity;
    // The market slab starts at -7.52. Keep the B3 soffit and all
    // longitudinal/transverse trim beneath it, including the end returns.
    const market=st.id==='central-b',office=st.id==='central'?newBayTree.x-st.x:null;
    const aisle=market?st.x-newBayMarketSteps.x:0;
    const overhead=h=>market?h-.92*clamp((h-2.24)/1.38,0,1):h;
    const cross=(u,l,r,y,t,h,c,emit=false)=>{
      const top=overhead(y+h/2),bottom=overhead(y-h/2),mid=(top+bottom)/2;
      segment(level(u,l,mid),level(u,Math.min(r,hallEdge),mid),t,top-bottom,c,emit);
    };
    const span=(a,b,o,h,w,t,c,emit=false)=>segment(v(a,o,h),v(b,o,h),w,t,c,emit);
    const hallSpan=(a,b,o,h,w,t,c,emit=false)=>{
      const top=overhead(h+t/2),bottom=overhead(h-t/2),mid=(top+bottom)/2;
      segment(level(a,o,mid),level(b,o,mid),w,top-bottom,c,emit);
    };
    // 站厅从两侧站台上方跨线，楼面下方留出接触网和车顶净空。
    const link=BAYENTRY.layout(city,st);
    // 骑楼站等偏置入口的折角跨过了原来的站厅端墙。端墙连同柱基一起
    // 退到通道外，楼板随之延伸，保持外侧的连续围护。
    const left=Math.min(-6,link.lo-.88);
    // At the crossing the stairs descend toward decreasing mileage. The
    // opposite end of the hall extends over the platform to the lift.
    const right=st.island?14:start;
    st.hallRight=right;
    const approach=(u,side,pad)=>side===st.side && link.cut(u-pad,u+pad);
    st.hallLeft=left;
    // 各层独立的局部接触面，纵向是沿轨道里程，横向是站台偏移。
    const hall=st.hallSpace=CONTACT3.localSpace();
    const platform=st.platformSpace=CONTACT3.localSpace();
    if(attached)st.terminalLink=TIDE_STATION_LINK.build(root,platform,p0,p0.y+platformY);
    const floorCut=attached?7.83-hallEdge:0,capCut=attached?8.325-hallEdge:0;
    if(attached)hall.box((left+start)/2,hallEdge-.13,start-left,.14,0,1.16);
    if(st.island){
      for(const sign of [-1,1])hall.box(left,sign*4.51,.14,6.42,0,2.9);
      if(market){
        for(const [a,b] of [[-7.78,aisle-newBayMarketSteps.half],[aisle+newBayMarketSteps.half,7.78]]){
          hall.box(right,(a+b)/2,.2,b-a,0,3.25);
          cross(right,a,b,1.62,.2,3.24,'#e7e0d2');
        }
      }else hall.box(right,0,.14,15.54,0,3.9);
    }else{
      hall.box(left,-floorCut*.5,.12,15.54-floorCut,0,1.16);
      hall.box(start,0,.14,9.36,0,1.12);
    }
    function ceilingBar(a,b){
      LIGHT3.bar(root,(a.x+b.x)/2,(a.y+b.y)/2-.1,(a.z+b.z)/2,
        b.x-a.x,b.z-a.z,1.18,st,CITYPARTS.current());
    }
    const buildStationBody=()=>{
    for(let i=left;i<right;i+=1.5){
      const j=Math.min(right,i+1.5);
      if(st.island)baySlab(st,hallSpan,i,j,7.83,-.21,.42,'#d9d4c9');
      else hallSpan(i-.022,j+.022,-floorCut*.5,-.21,15.66-floorCut,.42,'#d9d4c9');
      // 帆影两座站厅共用采光屋盖，保留檐下边梁和吊灯。
      const drawHallRoof=()=>{
        if(st.island){
          // The elevated concourse is already enclosed by the glazed saddle.
          if(st.underground)baySlab(st,hallSpan,i,j,8.25,4.2,.25,'#deddd4');
        }
        else if(hub!==marina?.hub)hallSpan(i-.03,j+.03,-capCut*.5,4.2,16.65-capCut,.25,dark);
        for(const side of [-1,1]){
          hallSpan(i-.015,j+.015,Math.min(side*7.8,hallEdge-.18),4.06,.22,.35,teal);
          hallSpan(i-.02,j+.02,Math.min(side*7.94,hallEdge-.04),4.13,.055,.066,mint,true);
          hallSpan(i,j,side*3,4.02,.25,.06,'#ffecc8',true);
          ceilingBar(level(i,side*3,overhead(4.02)),level(j,side*3,overhead(4.02)));
        }
      };
      if(collapsible)stPart('stationCanopy',drawHallRoof);
      else drawHallRoof();
      for(const side of [-1,1]){
        const parapet=Math.min(side*7.69,hallEdge-.13);
        // 只在实际开口处断开矮墙、压顶和齐鼠身高的线路色带，不能按格子中心整段推断。
        const rim=(a,b)=>{
          if(b-a<.002)return;
          const drawRim=()=>{
            if(st.island){
              hallSpan(a,b,parapet,2.09,.18,4.18,'#e6e1d6');
              hallSpan(a,b,parapet-side*.106,.6,.05,1.2,'#496464');
              hallSpan(a,b,parapet-side*.12,1.23,.06,.05,'#cba87c');
              hallSpan(a,b,parapet-side*.14,3.76,.12,.07,'#ffefcd',true);
              return;
            }
            hallSpan(a,b,parapet,.53,.11,1.05,'#afa699');
            hallSpan(a,b,parapet,1.11,.14,.09,ivory);
            hallSpan(a,b,parapet-side*.08,.29,.078,.12,rail.color,true);
          };
          if(collapsible)stPart('stationWall',drawRim);
          else drawRim();
        };
        if(office!==null&&side===1&&i<office+1.8&&j>office-1.8){
          rim(i,office-1.8);rim(office+1.8,j);
        }else if(side===st.side && link.cut(i,j)){
          rim(i,Math.min(j,link.lo));rim(Math.max(i,link.hi),j);
        }else rim(i,j);
      }
    }
    for(const u of [left+.13,right-.13]){
      cross(u,-7.78,7.78,-.56,.39,.4,steel);
      cross(u,-7.76,7.76,3.98,.34,.23,ivory);
      for(const side of [-1,1]){
        const d=Math.min(side*7.54,hallEdge-.16);
        const col=level(u,d,0),bottom=v(u,d,-.11);
        const cap=approach(u,side,.21)||office!==null&&side===1&&Math.abs(u-office)<1.85?H-.21:H+overhead(4.1);
        if(collapsible){
          const co=stPart('stationColumn',()=>{
            post(col,bottom.y,cap,.24,ivory);
            platform.box(u,d,.24,.24,0,cap-v(u,0,platformY).y);
          });
          if(useHallBearings){
            st._bearings.push(co);
            co.beforeBreak=()=>onStationBearingBroken(st.id,co,col);
          }
        }else{
          post(col,bottom.y,cap,.24,ivory);
          platform.box(u,d,.24,.24,0,cap-v(u,0,platformY).y);
        }
      }
    }
    if(st.island){
      if(!market)cross(right,-7.78,7.78,2.04,.2,4.14,'#e7e0d2');
      for(const sign of [-1,1])cross(left,sign*1.31,sign*7.76,2.04,.16,4.14,'#e7e0d2');
    }else{
      cross(left,-7.77,7.77,.58,.12,1.15,'#b7ac9b');
      cross(right,-4.68,4.68,.56,.14,1.12,steel);
    }
    // 分格铺装和导盲带从电梯延续到两侧下行楼梯，顶灯沿通道布置。
    for(let u=Math.ceil(left);u<right;u+=1.5){
      cross(u,-7.69,7.69,.003,.016,.006,'#948d83');
    }
    for(let d=-7.5;d<=Math.min(7.5,hallEdge);d+=1.5)hallSpan(left,right,d,.003,.018,.006,'#948d83');
    for(const sg of [-1,1]){
      hallSpan(left,right,sg*6.02,3.96,.21,.08,'#ffeccf',true);
      for(const u of [left+.45,right-.5]){
        if(approach(u,sg,.22))continue;
        const d=Math.min(sg*7.47,hallEdge-.17),p=level(u,d,0);
        post(p,H,H+overhead(3.92),.31,'#cfbfaa');
        hall.box(u,d,.31,.31,0,3.92);
        post(p,H+.82,H+1.19,.326,rail.color,true);
      }
    }
    if(st.atGrade){
      // 地面终点站设分段可破坏实体外墙、采光窗与大站名牌。
      for(const sg of [-1,1]){
        for(let seg=-half;seg<half;seg+=6){
          const segEnd=Math.min(half,seg+6);
          stPart('stationWall',()=>{
            railContact(span(seg,segEnd,sg*wall,.22,wallWidth,.98,'#8a9d9d'));
            span(seg,segEnd,sg*7.79,2.43,.12,1.18,'#645c55');
            span(seg,segEnd,sg*7.83,3.14,.25,.11,rail.color,true);
            for(let j=seg;j<=segEnd;j+=2)span(j-.045,j+.045,sg*7.8,2.24,.17,3.48,ivory);
          });
        }
        stPart('stationSign',()=>{
          panel(st.name,stationCode(st),level(0,sg*7.93,2.07),p0.dz,-p0.dx,5,1.54,teal);
        });
      }
    }
    // 大堂入口、通行闸机和两块方向屏。
    const exitU=clamp(st.exitOffset||0,left+1.3,5.1);
    st.exitU=exitU;
    const stopAlong=rail.at(st.s+exitU);
    const {center,edge,half:bridgeSide}=BAYENTRY.passage;
    const rim=st.exitDistance-center;
    // 桥面与转角平台搭接，桥侧栏杆只做到平台的外沿。与站厅贴合的短廊不设横杆。
    if(rim>7.66)cross(exitU,st.side*7.6,st.side*rim,-.141,2.63,.28,'#c9c1b3');
    const guideU=market?exitU+2.29:exitU;
    if(rim>5.53)cross(guideU,st.side*5.53,st.side*rim,.026,.16,.034,'#dbac50',true);
    if(!link.connected)for(const i of [-1,1]){
      const u=exitU+i*bridgeSide,endV=st.side*(st.exitDistance-edge);
      cross(u,st.side*7.67,endV,.52,.12,1.03,steel);
      cross(u,st.side*7.67,endV,1.05,.13,.06,ivory);
    }
    const transfers=hub.lines.filter(id=>levelFor(hub,id)!==st);
    const liftLabel=transfers.length?'换乘 '+transfers.map(id=>{
      const line=lines.get(id),dest=levelFor(hub,id);
      return line.code+(dest.hallHeight>st.hallHeight?' ↑':' ↓');
    }).join(' / '):'出站  '+(H>0?'↓':'↑');
    const transferNote=hub.id==='marina'?'3F 餐饮  ↓   1F 商场 · 轮渡  ↓':
      transfers.length===1?lines.get(transfers[0]).name+' · 楼梯 / 直梯':
      transfers.length?'楼梯 · 直梯 · 街面出口':'楼梯 · 直梯';
    stPanel(liftLabel,transferNote,level(guideU,st.side*7.35,2.54),-stopAlong.dz,stopAlong.dx,market?1.94:2.95,market?.65:.89,hub===marina?.hub?'#133849':'#392f2b');
    if(!st.island)stPanel(st.name,lineNames(st)+'   ·   '+stationCode(st),level(left+.16,0,2.17),p0.dx,p0.dz,5,1.45,'#453c33');
    if(st.platforms.length>1){
      const a=service(st,1),b=service(st,-1);
      stPanel(a.line.code+' 1 站台  /  '+b.line.code+' 2 站台','同层换乘 · '+a.line.name+' / '+b.line.name,
        level(3.42,0,2.63),p0.dx,p0.dz,4.45,.92,'#254451');
    }
    // 靠站厅后墙设置小卖机。机器前不占导盲带，旁边的通道可通往对侧站台。
    const vend=left+.48;
    st.vending=stPart('vending',()=>{
      cross(vend,3.02,4.52,1.13,.91,2.26,'#50473c');
      hall.box(vend+.027,3.77,.966,1.5,0,2.26);
      cross(vend+.455,3.05,4.5,2.11,.06,.22,rail.color,true);
      cross(vend+.45,3.13,4.14,1.48,.07,.96,'#97c6bf',true);
      for(let row=0;row<3;row++){
        for(let i=0;i<5;i++){
          const p=level(vend+.5,3.23+i*.19,0),y=H+1.07+row*.3;
          post(p,y,y+.22,.123,['#ee8c61','#55b3af','#f7cf75','#568ed0','#faf5d2'][(row+i)%5]);
        }
        cross(vend+.51,3.13,4.15,1.05+row*.3,.065,.036,ivory);
      }
      cross(vend+.48,3.19,4.09,.53,.08,.31,'#10202d');
      cross(vend+.50,3.18,4.1,.38,.1,.042,rail.color,true);
      cross(vend+.47,4.21,4.39,1.34,.08,.25,mint,true);
      panel('补给站','牛奶  ·  点心',level(vend+.45,3.76,2.63),p0.dx,p0.dz,1.95,.66,'#664335');
    },'metro');
    // 三组闸机之间各留两米净宽，触点也用于角色避让。
    st.seats=new Map();
    st.gates=[-4.1,-1.38,1.38,4.1];
    for(const u of st.gates){
      stPart('turnstile',()=>{
        hall.box(u,-3.28,.32,1.4,0,1.09);
        cross(u,-3.98,-2.58,.51,.32,1.02,'#a49e96');
        cross(u,-3.95,-2.62,1.057,.31,.064,'#433e39');
        cross(u,-3.96,-3.67,1.1,.24,.035,mint,true);
      },'metro');
    }
    if(st.island){
      const jade='#255351',brass='#d8ad70';
      for(let i=-half;i<half;i++){
        baySlab(st,span,i,i+1,3.6,platformY-.4,.8,'#ded7c7');
        // Cover both track bays and close the stair head right up to the
        // concourse. Leave only the train portals and the stair opening.
        if(i>=right||i< -16)span(i-lip,i+1+lip,0,4.29,15.6,.25,ivory);
        if(i>=-16&&i<left){
          hallSpan(i,i+1,0,4.2,3.08,.25,ivory);
          for(const k of [-1,1]){
            span(i-lip,i+1+lip,k*4.59,4.39,6.22,.25,ivory);
            hallSpan(i,i+1,k*1.41,1.43,.16,5.54,'#ded9ca');
          }
        }
        for(const sign of [-1,1]){
          span(i,i+1,sign*3.18,platformY+.012,.16,.025,brass);
          span(i,i+1,sign*3.52,platformY+.018,.09,.036,ivory,true);
          span(i,i+1,sign*2.46,4.04,.14,.08,'#ffedc9',true);
          span(i,i+1,sign*7.56,2.2,.22,4.8,'#d2d4ca');
          span(i,i+1,sign*7.42,1.06,.08,1.93,'#385356');
          if(i%3===0)span(i,i+.06,sign*7.39,3,.12,2.12,steel);
        }
      }
      for(const sign of [-1,1]){
        const leg=service(st,sign);
        // Return the lining into the approach tunnel beyond the platform end.
        // The portal spans the 19 m platform cap and the last wide track segment.
        if(st.underground){
          const a=sign*half,b=sign*(half+2.26);
          span(a,b,0,4.29,15.6,.25,ivory);
          for(const k of [-1,1]){
            span(a,b,k*7.56,2.2,.22,4.8,'#d2d4ca');
            segment(v(a,k*7.08,1.85),v(a,k*7.67,1.85),.26,5.08,steel);
          }
        }
        const stop=v(sign*(half-.1),0,0);
        segment(v(sign*(half-.1),-3.46,2.2),v(sign*(half-.1),3.46,2.2),.17,4.4,'#ded9ca');
        stPanel(st.name,st.code+'  '+rail.name,v(sign*(half-.22),0,2.34),stop.dx,stop.dz,3.54,.96,jade);
        const screen=v(3.6,sign*2.72,3.07);
        board(st,sign,screen,-screen.dz,screen.dx,3.64);
        for(const u of [-10,-1,12.7]){
          const p=v(u,sign*2.47,3.12);
          stPanel(number(sign)+'  '+routeTitle(leg),'下一站  '+leg.dest.name,p,-p.dz,p.dx,3.48,.8,jade);
          for(const du of [-1.18,1.18]){
            const rod=v(u+du,sign*2.47,3.52);
            post(rod,rod.y,rod.y+.55,.046,steel);
          }
        }
        for(const u of [-spacing,0,spacing]){
          span(u-.68,u+.68,sign*3.4,platformY+.02,.15,.04,'#f2d49a',true);
        }
      }
      cross(-16,-1.51,1.51,1.5,.16,5.4,'#ded9ca');
      for(const u of islandSeats){
        const seat=stPart('bench',()=>{
          for(let i=-3;i<=3;i++)span(u-1,u+1,.11*i,platformY+.424,.097,.072,i%2?'#c49057':'#b58253');
          for(const side of [-1,1]){
            const a=u+.72*side;
            span(u-.95,u+.95,.24*side,platformY+.34,.065,.092,dark);
            segment(v(a,-.35,platformY+.053),v(a,.35,platformY+.053),.123,.083,dark);
            for(const d of [-.24,.24]){
              const leg=v(a,d,platformY);
              post(leg,leg.y,leg.y+.36,.092,dark);
            }
          }
          platform.box(u,0,2,.78,0,.46);
        },'metro');
        st.seats.set(u,seat);
      }
      buildBayLanding(st,hall,platform,stPanel);
      if(market){
        stPanel('新湾城  ↑','B2   海风超市',level(right-.16,aisle,2.64),-p0.dx,-p0.dz,2.92,.6,jade);
        hallSpan(right-4,right,aisle,.014,.14,.022,brass);
      }else{
        stPanel('新湾城  ↑','5F   运行中心',level(office,7.46,2.58),p0.dz,-p0.dx,3.39,.61,jade);
        hallSpan(office-1.8,office+1.8,7.69,3.55,.21,1.31,'#e6e1d6');
      }
    }
    for(const side of [-1,1]){
      const dir=side,svc=service(st,side),ac=st.island?'#947343':ink(st,side),sz=st.island?0:side*stairV;
      if(st.island&&side<0)continue;
      const sharedWall=attached && side===1;
      if(!st.island){
      const recessEdge=sharedWall?terminalEdge:7.77;
      // 北端半米伸出幕墙，防坠护墙从端栏接回 T1 转角。
      if(sharedWall && half>st.terminalLink.centre)
        span(-half,-st.terminalLink.centre,terminalEdge-.172,1.2,.14,1.11,teal);
      // 两侧站台与轨道同步取样。支撑横梁落在轨道梁上；外侧雨棚与侧墙按 4m 分段可独立爆破。
      for(let chunk=-half;chunk<half;chunk+=4){
        const chunkEnd=Math.min(half,chunk+4);
        const drawOuter=()=>{
          for(let i=chunk;i<chunkEnd;i++){
            const band=(o,y,w,t,c,emit=false)=>span(i-lip,i+1+lip,o*side,y,w,t,c,emit);
            if(!sharedWall){
              band(7.69,1.18,.17,1.11,'#ab9982');
              band(7.71,1.78,.15,.09,ivory);
              band(7.73,.24,.17,.49,teal);
            }
          }
        };
        const drawCanopy=()=>{
          // Match the breakable canopy sections and the change of width at the stairs.
          if(hub!==marina?.hub){
            for(const [lo,hi,d,y] of [[-half,left,4.26,3.85],[6,16,3.28,3.94],[16,half,4.26,3.85]]){
              const a=Math.max(chunk,Math.ceil(lo)),b=Math.min(chunkEnd,Math.ceil(hi));
              if(b>a)ceilingBar(v(a,side*d,y),v(b,side*d,y));
            }
          }
          for(let i=chunk;i<chunkEnd;i++){
            const band=(o,y,w,t,c,emit=false)=>span(i-lip,i+1+lip,o*side,y,w,t,c,emit);
            if(hub!==marina?.hub && (i<left || i>=16)){
              const edge=sharedWall?hallEdge:side===st.side?Math.min(8.105,link.edge(i-lip,i+1+lip)):8.105;
              band((edge+2.295)*.5,4.03,edge-2.295,.24,dark);
              band(edge-.095,3.95,.17,.31,teal);
              band(edge-.015,3.87,.065,.09,ac,true);
              band(4.26,3.85,.22,.08,'#ffefc8',true);
              if(i%5===-3 || i===17){
                const p=v(i,side*6.88,0);
                post(p,p.y+.59,p.y+4.01,.22,ivory);
                platform.box(i,side*6.88,.22,.22,0,3.35);
                segment(v(i,side*6.88,3.09),v(i,side*2.65,3.91),.14,.17,ivory);
              }
            }else if(hub!==marina?.hub && i>=6){
              band(3.65,4.08,2.36,.18,dark);
              band(3.28,3.94,.12,.09,ivory,true);
            }
          }
        };
        if(collapsible){
          if(!sharedWall)stPart('stationWall',drawOuter);
          stPart('stationCanopy',drawCanopy);
        }else{
          drawOuter();drawCanopy();
        }
        for(let i=chunk;i<chunkEnd;i++){
          const band=(o,y,w,t,c,emit=false)=>span(i-lip,i+1+lip,o*side,y,w,t,c,emit);
          const recess=BAYTRACK.recesses.some(u=>i===u-1||i===u);
          // 街面的边缘碰撞直接读取站台板，不能把两端外侧的空地圈起来。
          const slab=recess?band((recessEdge+3.83)/2,.255,recessEdge-3.83,.80,'#cdc8bb'):
            band(5.18,.255,5.19,.80,'#cdc8bb');
          if(st.atGrade)railContact(slab);
          if(recess){
            band(3.92,.683,.12,.047,'#ffba42',true);
          }else{
            band(2.78,.68,.24,.038,'#ffc255',true);
            band(3.10,.674,.073,.029,'#dfddd0');
          }
          // T1 东墙本身是站台背墙，沿墙只保留踢脚和扶手。门洞处两者同时断开。
          if(sharedWall){
            const cut=TIDE_STATION_LINK.half,back=terminalEdge-.172;
            const a=i<0?i-lip:Math.max(i-lip,cut),b=i<0?Math.min(i+1+lip,-cut):i+1+lip;
            if(b>a){
              span(a,b,back,platformY+.128,.073,.256,teal);
              span(a,b,back,platformY+.96,.079,.075,ivory);
              if(i%2===0 && Math.abs(i)>cut){
                const p=v(i,back,platformY);
                post(p,p.y+.246,p.y+.96,.055,steel);
              }
            }
          }
          if(i%4===0){
            const tip=sharedWall?hallEdge:side*7.8;
            segment(v(i,side*1.9,-1.1),v(i,tip,-.11),.46,.41,steel);
            segment(v(i,side*2.5,-.25),v(i,tip,-.25),.56,.42,steel);
          }
        }
      }
      // 检修梯切入站台，避开车门和主楼梯的落脚点。
      for(const u of BAYTRACK.recesses){
        for(let j=0;j<BAYTRACK.profile.steps;j++){
          const w=2.51+(j+.5)*1.36/BAYTRACK.profile.steps,h=BAYTRACK.stepTop(j+1);
          span(u-.999,u+.999,w*side,h-.083,.278,.166,j%2?'#969283':'#afa99d');
          span(u-.999,u+.999,(w-.115)*side,h+.008,.047,.015,'#fed17b',true);
        }
        for(const k of [-1,1]){
          for(let j=0;j<4;j++)span(u+k*.81-.085,u+k*.81+.085,side*(4.03+j*.11),.681,.113,.043,j%2?dark:amber);
          segment(v(u+k*.32,side*4.38,.68),v(u,side*4.08,.68),.079,.022,amber,true);
        }
        stPanel('↓  检修梯','注意列车',v(u,side*3.54,3.16),-p0.dz,p0.dx,2.01,.76,'#684224','#ffdf92');
      }
      for(const u of [-half,half]){
        // 防坠矮槛与站台梁连为一体。上层的两扇护栏可分别撞坏，留出真实缺口。
        const front=2.71,back=sharedWall?terminalEdge-.172:7.7,middle=(front+back)/2;
        const sill=segment(v(u,side*front,.776),v(u,side*back,.776),.19,.25,'#a99a83');
        if(st.atGrade)railContact(sill);
        platform.box(u,side*middle,.19,back-front,0,.246);
        for(const [a,b] of [[front,middle],[middle,back]]){
          stPart('platformFence',o=>{
            const beam=(h,w,t,c)=>segment(v(u,side*a,h),v(u,side*b,h),w,t,c);
            beam(1.706,.119,.096,ivory);
            beam(1.326,.074,.092,ac);
            beam(.935,.089,.077,steel);
            for(const d of [a+.06,b-.06])segment(v(u,side*d,.87),v(u,side*d,1.736),.098,.10,steel);
            platform.box(u,side*(a+b)/2,.12,b-a,.227,1.10);
            o.feet=[];
            for(let n=0;n<=16;n++){
              const p=v(u,side*(a+(b-a)*n/16),0);
              o.feet.push({x:p.x,z:p.z,r:.068});
            }
          },'metro');
        }
      }
      stPart('platformNameSign',()=>{
        const face=rail.at(st.s-12);
        for(const u of [-14.25,-9.75]){
          const p=v(u,side*7.21,0);
          post(p,p.y+platformY,p.y+3.42,.125,steel);
          platform.box(u,side*7.21,.125,.125,0,3.42-platformY);
        }
        panel(st.name,lineNames(st)+'   ·   '+stationCode(st),v(-12,side*7.10,2.8),
          -face.dz,face.dx,5.13,1.3,'#493e35');
      },'metro');
      for(const u of [-16,-9]){
        const seat=stPart('bench',()=>{
          for(let i=-2;i<=2;i++)span(u-1,u+1,side*(6.03+.098*i),1.102,.088,.063,i%2?'#a07552':'#bc976f');
          span(u-.956,u+.956,side*6.03,1.049,.101,.065,dark);
          platform.box(u,side*6.03,2,.481,1.016-platformY,1.134-platformY);
          for(const d of [-.72,.72]){
            const p=v(u+d,side*6.03,0);
            post(p,p.y+platformY,p.y+1.066,.074,dark);
            platform.box(u+d,side*6.03,.074,.074,0,.411);
            segment(v(u+d,side*5.846,.685),v(u+d,side*6.214,.685),.089,.058,dark);
            const back=v(u+d,side*6.262,0);
            post(back,back.y+1.043,back.y+1.567,.046,dark);
          }
          for(let i=0;i<3;i++)span(u-.974,u+.974,side*6.224,1.306+.103*i,.043,.092,'#b18868');
          platform.box(u,side*6.224,1.948,.052,.592,.903);
        },'metro');
        st.seats.set(u*side,seat);
      }
      board(st,dir,level(4.95,side*4.37,2.91),p0.dx,p0.dz,5.45);
      // 立式显示屏的支座、横梁与动态屏幕同步损毁。站厅仍可查看停运信息。
      const sign=stPart('platformSign',()=>{
        const p=v(-5.25,side*7.12,0);
        post(p,p.y+platformY,p.y+3.62,.19,steel);
        platform.box(-5.25,side*7.12,.19,.19,0,3.62-platformY);
        segment(v(-5.25,side*7.12,3.58),v(-5.25,side*2.65,3.58),.13,.143,teal);
        segment(v(-5.25,side*7.05,3.07),v(-5.25,side*2.65,3.07),.086,.925,dark);
      },'metro');
      const face=rail.at(st.s-5.25);
      board(st,dir,v(-5.25,side*4.85,3.07),face.dx,face.dz,4.34,sign);
      // 同一站场的每条实际运营线路有一台独立控制柜。望潮街两线各管一侧。
      if(svc && (side>0 || service(st,1)?.line!==svc.line)){
        stPart('platformKiosk',o=>{
          const u=3.34,d=side*7.21,p=rail.at(st.s+u);
          span(u-.49,u+.49,d,platformY+.737,.594,1.474,'#788c91');
          platform.box(u,d,.98,.594,0,1.474);
          span(u-.404,u+.404,d-side*.30,platformY+.729,.034,1.295,'#344a56');
          span(u-.312,u+.312,d-side*.32,platformY+1.079,.028,.14,ac,true);
          for(let j=0;j<5;j++)span(u-.30,u+.30,d-side*.32,platformY+.24+j*.061,.036,.027,steel);
          panel(svc.line.code+'  站台控制','设备区',v(u,d-side*.321,platformY+.79),-p.dz,p.dx,.756,.335,'#19384a');
          o.beforeBreak=()=>BAYTRACK.stationFault(svc.line,svc.st,trains);
        },'metro');
      }
      }
      const top=st.island?left:start,foot=st.island?-end:end,mid=st.island?-12.7:12.7;
      if(st.island){
        const towards=sign=>routeTitle(service(st,sign)).replace(/站方向$/,'方向');
        cross(top+.07,-1.92,1.92,2.54,.16,.89,'#153939');
        stPanel(rail.code+'  '+rail.name+'  ↓  乘车','1  '+towards(1)+'    2  '+towards(-1),
          level(top+.17,0,2.54),p0.dx,p0.dz,3.71,.81,'#153939');
        for(const d of [-1,1]){
          cross(top+.12,d*1.34,d*1.42,1.07,.14,2.14,'#385556');
          cross(top+.16,d*1.32,d*1.35,1.07,.08,2.14,'#ffefce',true);
        }
        stPanel('↑  换乘直梯',st.underground?'海湾线   4F / 5F':'中央线   B3 / B4',
          level(5.2,0,2.82),p0.dx,p0.dz,3.18,.86,'#153939');
        for(const d of [-1,1]){
          const rod=level(5.2,d,3.24);
          post(rod,rod.y,H+4.09,.048,steel);
        }
        cross(mid,-1.35,1.35,1.35,.21,2.95,'#dfd8c8');
        for(const k of [-1,1]){
          hallSpan(-16,left,k*1.27,3.87,.1,.08,'#ffedcb',true);
          hallSpan(-16,left,k*1.318,.55,.042,.86,'#537274');
        }
        for(const u of [top-1,mid+1])ceilingBar(level(u,-1.1,3.88),level(u,1.1,3.88));
        for(const d of [1,-1])stPanel(number(d)+'  '+towards(d),'',
          level(mid+.14,0,1.54+d*.29),p0.dx,p0.dz,2.52,.57,'#153939');
      }else{
        const guide=st.terminalLink && side>0?'T1 出发厅  ·  '+routeTitle(svc):routeTitle(svc);
        stPanel(svc?svc.line.code+'  '+number(dir)+' 站台 ↓':'折返线',guide,level(start,sz,2.57),p0.dx,p0.dz,2.87,1.03,ac,'#0c2531');
        hallSpan(left+.6,start-.1,sz,.014,.18,.026,ac,true);
        cross(12.7,sz-1.83,sz+1.83,1.35,.21,2.95,'#b6a793');
        cross(12.56,sz-1.82,sz+1.82,2.54,.10,.14,ac,true);
        stPanel(svc?svc.line.code+'  '+routeTitle(svc):'对侧乘车',svc?'↓  '+number(dir)+' 站台'+(st.terminalLink?'  ·  T1 出发厅':''):'请到 '+number(-dir)+' 站台',
          level(12.52,sz,1.30),p0.dx,p0.dz,sharedWall?2.77:3.43,1.31,'#353330',svc?ac:ivory);
      }
      // 立柱落在两根梯梁的轴线上，留出靠轨道一侧的通行带。
      for(const k of [-1,1]){
        const off=sz+stringer*k,p=level(mid,off,0),floor=v(mid,off,platformY).y;
        post(p,floor-.035,H+2.82,.16,steel);
        platform.box(mid,off,.16,.16,0,H+2.82-floor);
      }
      for(let row=0;row<2;row++){
        for(let i=-4;i<=4;i++)cross(top+Math.sign(foot)*(-.82+row*.23),sz+i*.207-.069,sz+i*.207+.069,.031,.144,.048,'#ddb56b');
      }
      if(!st.island)for(const u of [2.63,4.12])for(const x of [-1,1]){
        segment(level(u-.29,sz+.3*x,.032),level(u+.12,sz,.032),.085,.025,ac,true);
      }
      if(!st.island)cross(1.22,side*.36,sz,.013,.19,.026,ac,true);
      // 外侧楼梯到达站台，靠轨道一侧保留连续候车带。楼梯两边均有扶手。
      const steps=28,treadWidth=2.48,treadDepth=.29,overlap=.005;
      for(let j=0;j<steps;j++){
        const a=top+(foot-top)*j/steps,b=top+(foot-top)*(j+1)/steps;
        const p=stairPoint(st,a,sz),floorA=v(a,sz,platformY).y,floorB=v(b,sz,platformY).y;
        const tread=(o,h)=>{const t=v(o,sz,0);t.y=h;return t;};
        const l=Math.min(a,b)-overlap,r=Math.max(a,b)+overlap,y=p.y-.14;
        segment(tread(l,y),tread(r,y),treadWidth,treadDepth,j%2?'#d0c9b9':'#bfb7a8');
        // 踏步自身水平，下方站台可能有纵坡。只占用板厚，板底留给小动物穿行。
        platform.span(l,r,sz,treadWidth,y-(a<b?floorA:floorB),y-(a<b?floorB:floorA),treadDepth,foot);
        segment(tread(b-.047,p.y+.012),tread(b,p.y+.012),2.45,.022,'#e1cc91');
        for(const railSide of [-1,1]){
          const off=sz+stringer*railSide;
          const A=stairPoint(st,a,off),B=stairPoint(st,b,off);
          // segment 的厚度垂直于梁；转为竖直截面后再与角色高度比较。
          const scale=Math.hypot(1,(B.y-A.y)/Math.hypot(B.x-A.x,B.z-A.z));
          const beam=(dy,w,h,c)=>{
            segment(pt(A.x,A.y+dy,A.z),pt(B.x,B.y+dy,B.z),w,h,c);
            if(a<b)platform.span(a,b,off,w,A.y+dy-floorA,B.y+dy-floorB,h*scale);
            else platform.span(b,a,off,w,B.y+dy-floorB,A.y+dy-floorA,h*scale);
          };
          beam(-.29,beamWidth,.67,steel);
          beam(1.02,.105,.101,ivory);
          if(j%4===0){
            post(A,A.y-.2,A.y+1.04,.075,dark);
            platform.box(a,off,.075,.075,A.y-.2-floorA,A.y+1.04-floorA);
          }
        }
      }
      stPanel('↑ 站厅',hub.id==='marina'?'换乘  /  1F 商场 · 轮渡':hub.lines.length>1?'换乘  ·  出口':'出站电梯',v(foot,sz,3.01),p0.dx,p0.dz,2.51,.96,'#463e34');
      if(st.island)continue;
      // 候车处与实际车门中心对齐。
      for(const u of [-spacing,0,spacing]){
        span(u-.94,u+.94,side*3.4,.684,.23,.04,ac,true);
        for(const d of [-.92,.92])segment(v(u+d,side*3.38,.69),v(u+d,side*4.1,.69),.073,.04,ac,true);
      }
    }
    };
    if(collapsible && captureStation)captureStation(st._shellItems,buildStationBody);
    else buildStationBody();
    if(hub===marina?.hub)st.marinaInterior=TIDE_MARINA_STATION.stationInterior(root,st,rail);
  }

  function stairPoint(st,u,v){
    const p=pos(st,u,v,0);
    const foot=st.island?-end:end,top=st.island?st.hallLeft:start;
    p.y=st.hallHeight+(pos(st,foot,v,platformY).y-st.hallHeight)*clamp((u-top)/(foot-top),0,1);
    return p;
  }

  // 各线路的头、中、尾车厢各烘焙一次。门沿车外轨道滑动，窗和贯通道留出开口。
  const rollingStock=new Map();
  let cabinBody,cabinLight,cabinGlass,doorBox;
  function bakeCarriage(boxes,lights,head,tail,band){
    if(!cabinLight){
      cabinBody.vertexColors=true;
      doorBox=cube.clone();
      const finishUV=new Float32Array(doorBox.attributes.position.count*2);
      for(let i=0;i<finishUV.length;i+=2)finishUV[i]=SURFACE3.codes.gloss;
      doorBox.setAttribute('uv',new THREE.BufferAttribute(finishUV,2));
      doorBox.setAttribute('color',new THREE.BufferAttribute(
        new Float32Array(doorBox.attributes.position.count*3).fill(1),3));
      cabinLight=luminous.clone();cabinLight.vertexColors=true;
      cabinGlass=new THREE.MeshStandardMaterial({color:0x749593,metalness:.17,roughness:.167,
        transparent:true,opacity:.216,depthWrite:false,side:THREE.DoubleSide});
      SURFACE3.apply(cabinGlass,'glass',true);
    }
    const paint=[],emit=[],chrome='#a6b0b4',tire='#384049';
    const part=RIG.addPart;
    for(const b of boxes){
      let g;
      if(b.c==='#867661'||b.c==='#9a846a')g=FORM3.cushion(b.l,b.h,b.w);
      else if(b.l===.045 && b.h>1.9)g=RIG.cylG(.022,.022,b.h,10);
      else if(b.l>6 && b.h===.042)g=RIG.cylG(.021,.021,b.l,10);
      else if(b.c==='#e8be70')g=RIG.torusG(.072,.013,6,15);
      else if(b.l>6.8 && b.h>.16)g=FORM3.bevel(b.l,b.h,b.w,.079);
      else if(b.h>.08 && b.w>.08 && b.l>.10)g=FORM3.bevel(b.l,b.h,b.w,b.y>2.75 ? .056:.014);
      else g=RIG.boxG(b.l,b.h,b.w);
      part(paint,g,b.c,b.x,b.y,b.z,0,0,b.l>6 && b.h===.042?Math.PI/2:0);
      if(b.slot)paint.at(-1).slot=b.slot;
    }
    for(const b of lights)part(emit,RIG.boxG(b.l,b.h,b.w),b.c,b.x,b.y,b.z);
    for(const s of [-1,1]){
      // 轮缘、车轴与转向架随车厢俯仰。站台侧玻璃仍能透视车外。
      for(const m of [-1,1]){
        const x=BAYTRACK.profile.bogie*s+m*BAYTRACK.profile.axle;
        part(paint,RIG.cylG(.052,.052,1.41,10),tire,x,axleY,0,Math.PI/2);
        for(const d of [-1,1]){
          const z=d*BAYTRACK.profile.halfGauge;
          part(paint,RIG.cylG(wheelRadius,wheelRadius,.126,20),tire,x,axleY,z,Math.PI/2);
          part(paint,RIG.cylG(.151,.151,.026,16),'#596873',x,axleY,z+d*.063,Math.PI/2);
          part(paint,RIG.cylG(.105,.105,.026,16),chrome,x,axleY,z+d*.076,Math.PI/2);
          part(paint,RIG.cylG(.059,.059,.041,12),tire,x,axleY,z+d*.111,Math.PI/2);
        }
        part(paint,RIG.boxG(2.424,.028,.163),chrome,s*2.142,1.39,m*.994);
        // 橡胶风挡与内饰压条在转弯时随车厢折叠，贯通道保持原来的净宽。
        if(!(s>0?head:tail)){
          for(let i=0;i<4;i++){
            const a=s*(3.392+i*.067);
            part(paint,RIG.boxG(.035,1.988,.405),'#30393d',a,1.586,m*.78);
            part(paint,RIG.boxG(.035,.043,.633),'#30393d',a,2.491,m*.309);
          }
        }
        for(const x0 of [1.104,2.102,2.158,3.19]){
          part(paint,RIG.boxG(.029,.814,.112),'#283337',s*x0,1.799,m*1.01);
        }
        // 接线盒与车轴的端盖同轴，二系悬挂落在轴间的构架上。
        const bx=BAYTRACK.profile.bogie*s,bz=m*.777;
        part(paint,FORM3.bevel(1.24,.105,.101,.024),'#303d45',bx,.307,bz);
        for(const d of [-1,1]){
          const ax=bx+d*BAYTRACK.profile.axle;
          part(paint,FORM3.bevel(.159,.129,.094,.018),tire,ax,axleY,bz);
          part(paint,RIG.cylG(.041,.041,.038,10),chrome,ax,axleY,bz+m*.056,Math.PI/2);
          part(paint,RIG.cylG(.067,.067,.128,10),'#58636c',bx+d*.192,.321,bz);
        }
        for(const sign of [-1,1]){
          part(paint,RIG.cylG(.043,.043,.058,10),chrome,s*poleU,sign>0?2.566:.618,m*poleV);
          paint.at(-1).slot='pole:'+s+':'+m;
        }
      }
      if(s>0?head:tail){
        // 车头下部为连续截面。前窗后倾，立柱、雨刷和外缘胶条共用同一斜率。
        const front=s>0 ? 0:Math.PI, frame='#313b46', shell='#dce0dd';
        part(paint,FORM3.loft('x',[
          [3.306,.524,1.021,.991],[3.398,.526,1.024,.991],
          [3.476,.514,.999,.992],[3.527,.476,.942,1.007],
          [3.56,.392,.846,1.036],[3.573,.331,.763,1.03]
        ],24,.318),shell,0,0,0,0,front);
        part(paint,FORM3.bevel(.112,.134,1.892,.047),tire,s*3.488,.498,0);
        part(paint,FORM3.bevel(.16,.218,1.845,.065),band,s*3.505,.82,0);
        part(paint,FORM3.bevel(.182,.11,1.782,.035),frame,s*3.496,.657,0);
        part(paint,FORM3.bevel(.229,.501,2.012,.075),frame,s*3.383,2.424,0);
        part(paint,FORM3.bevel(.199,.144,2.015,.045),shell,s*3.395,2.695,0);
        part(paint,FORM3.bevel(.042,.175,1.263,.015),'#171f25',s*3.504,2.396,0);
        part(emit,FORM3.bevel(.018,.049,.849,.006),'#ffdaa1',s*3.526,2.396,0);
        const screenX=y=>s*(3.478-(y-1.848)*.131);
        function wind(set,g,color,y,z,dx=0){
          part(set,g,color,screenX(y)+s*dx,y,z,0,0,s*.13);
        }
        wind(paint,FORM3.bevel(.179,.082,1.925,.031),frame,1.477,0);
        wind(paint,FORM3.bevel(.164,.074,1.956,.026),frame,2.199,0);
        for(const k of [-1,1]){
          wind(paint,FORM3.bevel(.187,.81,.15,.042),frame,1.836,k*.929);
          const y=1.124,z=k*.687;
          part(paint,FORM3.bevel(.14,.173,.409,.062),frame,s*3.518,y,z);
          for(const j of [-1,1]){
            const lamp=s>0 ? (j===1?'#fff6da':'#c6e5ee'):'#ec5947';
            part(paint,RIG.cylG(.069,.069,.032,15),chrome,s*3.583,y,z+j*.085,0,0,Math.PI/2);
            part(emit,RIG.cylG(.051,.051,.017,15),lamp,s*3.601,y,z+j*.085,0,0,Math.PI/2);
          }
          RIG.addSeg(paint,new THREE.Vector3(screenX(1.508)+.033*s,1.508,k*.547),
            new THREE.Vector3(screenX(1.642)+.033*s,1.642,k*.407),.011,.009,frame,6);
          wind(paint,RIG.boxG(.018,.019,.597),frame,1.642,k*.407,.033);
        }
        for(let j=-1;j<=1;j++)part(paint,FORM3.bevel(.033,.031,.634,.009),
          j===0?chrome:frame,s*3.582,1.091+j*.062,0);
      }
      for(let i=-4;i<=4;i++)
        part(paint,RIG.boxG(.053,.024,.30),tire,-.22+i*.14,2.934,s*.293);
    }
    const finish=SURFACE3.codes;
    for(const p of paint){
      if(['#867661','#9a846a','#ca4767','#e15a77'].includes(p.c))p.finish=finish.cloth;
      else if(p.c==='#30393d'||p.c==='#283337'||p.c==='#3c4448')p.finish=finish.rubber;
      else if(p.c===chrome||p.c==='#a4aeb0'||p.c===tire||p.slot?.startsWith('pole:')||p.g.type==='CylinderGeometry')p.finish=finish.metal;
      else p.finish=finish.gloss;
    }
    const skin=RIG.bake(paint),slots={};
    let first=0;
    for(const {g,slot} of paint){
      const end=first+g.attributes.position.count*3;
      if(slot)(slots[slot]??=[]).push([first,end]);
      first=end;
    }
    skin.userData.slots=slots;
    return [[skin,cabinBody],[RIG.bake(emit),cabinLight]];
  }
  const cabin=CONTACT3.localSpace();
  const seatU=2.14,seatV=.754,poleU=1.035,poleV=.54;
  for(const mid of [-spacing,0,spacing])for(const k of [-1,1])for(const side of [-1,1]){
    cabin.box(mid+k*seatU,side*1.01,2.56,.13,-.01,2.05);
    // 车内碰撞坐标通用，座椅和扶杆的损坏状态取决于当前列车及车厢。
    const owner=type=>({get broken(){
      return active?.train?.cars[1-mid/spacing]?.fittings[type+':'+k+':'+side]?.broken;
    }});
    const seat=owner('seat');
    cabin.box(mid+k*seatU,side*.81,2.15,.23,.027,.46,false,seat);
    cabin.box(mid+k*seatU,side*seatV,2.13,.393,.401,.501,false,seat);
    cabin.box(mid+k*poleU,side*poleV,.046,.046,0,2.02,true,owner('pole'));
    if(Math.abs(mid+k*3.51)<10.6)cabin.box(mid+k*3.51,.77*side,.43,.37,0,2.015);
    else cabin.box(mid+k*3.39,0,.16,2,0,2.04);
  }
  function carriage(head,tail,band){
    const group=new THREE.Group(),boxes=[],lights=[],doors=[];
    const piece=(x,y,z,l,h,w,c,light=false)=>(light?lights:boxes).push({x,y,z,l,h,w,c});
    const enamel='#e6e9e5',chrome='#a4aeb0',trim='#445059',rubber='#3c4448';
    piece(0,.44,0,6.90,.26,2.08,'#3d484f');
    piece(0,carFloor-.024,0,6.86,.048,2.04,'#a3a6a1');
    piece(0,2.71,0,6.92,.18,2.08,enamel);
    piece(-.22,2.85,0,2.28,.15,1.34,chrome);
    for(const side of [-1,1]){
      piece(0,2.60,side*.61,6.74,.047,.149,'#fff5dc',true);
      LIGHT3.bar(group,0,2.54,side*.61,6.74,0,.62,null,null,2.94);
      piece(0,2.43,side*.95,6.81,.34,.127,enamel);
      piece(0,2.43,side*.88,6.81,.065,.035,band);
      piece(0,2.25,side*.4,6.37,.042,.042,chrome);
      piece(0,.609,side*.86,1.77,.041,.083,'#dec064');
      piece(0,carFloor+.003,side*1.019,1.762,.011,.134,chrome);
      for(const t of [.98,1.02,1.06])piece(0,carFloor+.01,side*t,1.762,.007,.008,trim);
      for(const t of [.207,.243,.279])piece(0,2.619,side*t,6.28,.013,.018,'#596673');
      for(let j=-2;j<=2;j++){
        piece(j*1.134,2.594,side*.61,.026,.071,.172,chrome);
        piece(j*1.134,carFloor,side*.378,.009,.004,.738,'#737d80');
      }
      for(const k of [-1,1]){
        const z=side*1.01,x=k*seatU;
        piece(x,.96,z,2.56,.87,.105,enamel);
        piece(x,.82,z,2.6,.25,.127,band);
        piece(x,2.42,z,2.55,.42,.105,enamel);
        piece(x,2.484,side*1.063,2.53,.063,.012,band);
        piece(x,1.007,side*1.064,2.53,.031,.012,chrome);
        piece(x,1.36,z,2.47,.059,.128,trim);
        piece(x,2.22,z,2.47,.052,.128,trim);
        piece(k*2.13,1.78,z,.072,.94,.125,trim);
        for(const q of [1.0,3.29])piece(k*q,1.78,z,.15,1,.143,enamel);
        // 转向架构架跨在两条车轴之间，轮缘下半部露出并接触轨面。
        piece(k*2.16,.285,side*.499,1.36,.126,.115,'#23323c');
        piece(k*2.16,.237,side*.578,.49,.146,.185,'#38414a');
        piece(k*2.16,.248,side*.695,.838,.073,.048,'#4e5a63');
        const first=boxes.length;
        piece(x,.83,side*.81,2.15,.43,.23,chrome);
        piece(x,.944,side*.696,2.132,.076,.188,trim);
        for(let j=0;j<7;j++)piece(x+(j-3)*.286,.764,side*.694,.213,.041,.021,'#586069');
        for(let j=-1;j<=1;j++){
          const priority=side===k&&j===k,center=x+.708*j;
          piece(center,1.04,side*seatV,.702,.094,.393,priority?'#ca4767':'#867661');
          piece(center,1.244,side*.916,.702,.336,.072,priority?'#e15a77':'#9a846a');
          if(priority){
            for(const sign of [-1,1])piece(center+sign*.063,1.306,side*.875,.09,.051,.016,'#fff1dd');
            for(let m=0;m<4;m++)piece(center,1.26-.041*m,side*.875,.252-.063*m,.043,.016,'#fff1dd');
          }
        }
        for(let i=first;i<boxes.length;i++)boxes[i].slot='seat:'+k+':'+side;
        piece(k*poleU,1.584,side*poleV,.045,2.03,.045,chrome);
        boxes.at(-1).slot='pole:'+k+':'+side;
        for(let n=0;n<3;n++){
          piece(k*(1.35+n*.69),2.156,side*.40,.036,.174,.024,trim);
          piece(k*(1.35+n*.69),2.0,side*.40,.164,.044,.064,'#e8be70');
        }
      }
      piece(0,2.57,side,1.86,.16,.105,band);
      piece(0,2.39,side*.851,1.74,.212,.042,trim);
      piece(0,2.38,side*.816,1.19,.056,.025,'#ffdd9f',true);
      const nose=side===1?head:tail;
      if(!nose){
        for(const k of [-1,1])piece(side*3.51,1.59,.77*k,.43,2.01,.37,rubber);
        piece(side*3.51,.51,0,.47,.15,1.58,rubber);
        piece(side*3.51,2.57,0,.47,.16,1.58,rubber);
      }
      for(const k of [-1,1]){
        const leaf=(y,w,h,c,off=0,d=.049,z=1.113)=>doors.push({side,k,y,w,h,c,z:side*z,d,off});
        leaf(.95,.879,.819,enamel);
        leaf(2.318,.879,.276,enamel);
        for(const m of [-1,1]){
          leaf(1.77,.104,.821,enamel,m*.387);
          leaf(1.77,.028,.821,trim,m*.334,.053);
          leaf(1.77+m*.402,.676,.026,trim,0,.053);
        }
        leaf(.82,.879,.25,band,0,.058);
        leaf(1.392,.078,1.86,rubber,-k*.409,.055);
        leaf(1.187,.023,.216,chrome,-k*.299,.077);
        leaf(2.288,.192,.039,'#b7b1a3',0,.054);
      }
    }
    const matrix=new THREE.Matrix4();
    const key=band+(head?'-front':tail?'-tail':'-mid');
    if(!rollingStock.has(key))rollingStock.set(key,bakeCarriage(boxes,lights,head,tail,band));
    for(const [geometry,material] of rollingStock.get(key))group.add(new THREE.Mesh(geometry,material));
    // 同车型平时共用一个车体。只为受损车厢复制顶点，最后一块复原时归还共享模型。
    const body=group.children[0],shared=body.geometry;
    group.fittings={};
    let cuts=0;
    for(const [slot,ranges] of Object.entries(shared.userData.slots)){
      const o=group.fittings[slot]=CITYPARTS.asset(slot.split(':')[0],'cabin');
      o.beforeBreak=()=>{
        if(!cuts++)body.geometry=shared.clone();
        for(const [a,b] of ranges)CITYPARTS.bind(o,body.geometry.attributes.position,a,b);
        return ()=>{
          o.fragments.length=0;
          if(!--cuts){body.geometry.dispose();body.geometry=shared;}
        };
      };
    }
    const leaves=new THREE.InstancedMesh(doorBox,cabinBody,doors.length);
    leaves.frustumCulled=false;group.add(leaves);
    doors.forEach((d,i)=>leaves.setColorAt(i,color(d.c)));
    // 同一透明批次包含侧窗、前窗和随门扇平移的玻璃。
    const panes=new THREE.InstancedMesh(cube,cabinGlass,8+Number(head)+Number(tail));
    panes.frustumCulled=false;group.add(panes);
    let fixed=0;
    for(const side of [-1,1]){
      for(const k of [-1,1]){
        matrix.makeScale(2.32,.819,.013).setPosition(k*2.142,1.783,side*1.005);
        panes.setMatrixAt(fixed++,matrix);
      }
      if(side>0?head:tail){
        matrix.makeRotationZ(side*.13).scale(new THREE.Vector3(.019,.782,1.836));
        panes.setMatrixAt(fixed++,matrix.setPosition(side*(3.478-.002*.131),1.85,0));
      }
    }
    let was=-2;
    group.userData.open=value=>{
      if(value===was)return;
      was=value;
      doors.forEach((d,i)=>{
        const slide=Math.max(0,value*d.side)*.86;
        matrix.makeScale(d.w,d.h,d.d);
        matrix.setPosition(d.k*(.444+slide)+d.off,d.y,d.z);
        leaves.setMatrixAt(i,matrix);
      });
      let index=fixed;
      for(const side of [-1,1])for(const k of [-1,1]){
        const slide=Math.max(0,value*side)*.86;
        matrix.makeScale(.657,.802,.013).setPosition(k*(.444+slide),1.77,side*1.113);
        panes.setMatrixAt(index++,matrix);
      }
      panes.instanceMatrix.needsUpdate=true;
      leaves.instanceMatrix.needsUpdate=true;
    };
    group.userData.open(0);
    return group;
  }

  // 同一时刻表驱动列车、电子屏、站台乘降与驾驶室窗口。
  function makeTrains(){
    for(const line of lines.values()){
      const chain=line.stations,n=chain.length,legs=[];
      const runLength=2*(chain[n-1].s-chain[0].s);
      const count=Math.ceil((runLength/17.5+2*(n-1)*(dwell+accel))/headway);
      const period=count*headway,running=period-2*(n-1)*(dwell+accel);
      let cursor=0;
      for(let i=0;i<2*n-2;i++){
        const dir=i<n-1?1:-1,j=dir===1?i:2*n-2-i;
        const st=chain[j],dest=chain[j+dir],platform=physical(st);
        const turn=j===0||j===n-1,side=(turn?-dir:dir)*st.orient;
        const distance=Math.abs(dest.s-st.s),seconds=distance/runLength*running+accel;
        const leg={st,dest,turn,platform,line,side,dir,distance,start:cursor,seconds,terminal:chain[dir===1?n-1:0]};
        legs.push(leg);services.set(platform.id+':'+side,leg);
        cursor+=dwell+seconds;
      }
      for(let i=0;i<count;i++){
        const cars=[];
        for(let k=0;k<3;k++){
          const car=carriage(k===0,k===2,line.color);
          car.name='rail:'+line.id+':'+i+':'+k;root.add(car);cars.push(car);
        }
        trains.push({line,period,legs,cars,clock:0,s:0,phase:i*headway+(line.number-1)*6.5,stop:null});
      }
    }
  }
  // 终点折返时，出发列车驶过站外渡线后才回到行车方向的右轨。
  function onTrack(t,s){
    return t.line.at(s,BAYTRACK.pathOffset(t,s));
  }
  function advance(t,player){
    const now=(t.clock+t.phase)%t.period;
    t.cycle=Math.floor((t.clock+t.phase)/t.period);
    let leg=t.legs[0];
    for(const l of t.legs)if(now>=l.start)leg=l;
    const elapsed=now-leg.start;
    const f=clamp((elapsed-dwell)/leg.seconds,0,1), a=Math.min(.42,accel/leg.seconds);
    const progress=(f<a?f*f/(2*a):f>1-a?1-a-(1-f)*(1-f)/(2*a):f-a/2)/(1-a);
    t.leg=leg;t.dir=leg.dir;
    t.s=leg.st.s+progress*leg.distance*t.dir;
    t.speed=leg.distance/leg.seconds*Math.min(1,f/a,(1-f)/a)/(1-a);
    t.stop=elapsed<dwell?leg.platform:null;
    t.next=physical(leg.dest);
    t.left=dwell-elapsed;
    t.eta=dwell+leg.seconds-elapsed;
    t.door=clamp(Math.min(elapsed-.32,dwell-.32-elapsed)/.55,0,1);
    const fault=BAYTRACK.fault(t.line);
    if(fault || t.slide)t.door=0;
    t.open=t.door>.999;
    // 停运时不再接受上车。已在别的列车中的玩家等车停稳后能从原车门疏散。
    const evacuate=fault && active?.train===t;
    if(evacuate)t.door=clamp((time-fault.at-1.18)/.56,0,1);
    const doorSide=sideOf(t);
    const doorVal=doorSide*t.door;
    const isActiveTrain=active?.train===t;
    const hiddenUnderground = !isActiveTrain && !t.stop && t.line.underground && !(active && (active.y ?? 0) < 1);
    if (hiddenUnderground){
      for(let i=0;i<t.cars.length;i++)t.cars[i].visible=false;
      return;
    }
    // 用固定里程标识三节车，终点换向只交换驾驶端，不镜像整列客舱。
    for(let i=0;i<t.cars.length;i++){
      const car=t.cars[i];
      const s=t.s+(1-i)*spacing;
      const p=onTrack(t,s);
      const d2=(player.x-p.x)**2+(player.z-p.z)**2;
      const visibleLevel=p.y>=-2 || (active?.y??0)<1 && active;
      car.visible=!!(visibleLevel && d2<226*226 && (d2<42*42 || CL3.inView(p.x,p.z,12,p.y)));
      car.position.set(p.x,p.y+carOrigin,p.z);
      if(car.visible || isActiveTrain || d2<52*52){
        const a=onTrack(t,s+2.5),b=onTrack(t,s-2.5);
        car.rotation.set(0,-Math.atan2(a.z-b.z,a.x-b.x),Math.atan2(a.y-b.y,Math.hypot(a.x-b.x,a.z-b.z)),'YXZ');
        if(car._lastDoor!==doorVal){
          car._lastDoor=doorVal;
          car.userData.open(doorVal);
        }
      }else{
        car.rotation.set(0,-Math.atan2(p.dz,p.dx),0,'YXZ');
      }
    }
  }
  function arrival(st,side){
    const leg=service(st,side);
    if(!leg)return {eta:Infinity,train:null,open:false,remaining:0};
    if(BAYTRACK.hold(leg.line))return {eta:Infinity,train:null,open:false,remaining:0,blocked:true};
    let eta=Infinity,train=null;
    for(const t of trains){
      if(t.line!==leg.line)continue;
      if(t.leg===leg && t.stop)return {eta:0,train:t,open:t.open,remaining:t.left};
      const d=(leg.start-(t.clock+t.phase)%t.period+t.period)%t.period;
      if(d<eta){train=t;eta=d;}
    }
    return {eta,train,open:false,remaining:0};
  }
  function seconds(n){return String(Math.max(0,Math.ceil(n))).padStart(2,'0')+' 秒';}
  function countdown(info){
    if(info.blocked)return '本局停运';
    if(!info.train)return '不载客';
    return info.eta>0 ? seconds(info.eta) : info.open ? '开门 '+seconds(info.remaining-.87) :
      info.remaining<2 ? '关门中' : '到站';
  }

  // Use the actual boarding side, including a terminal's turnback. Map
  // directions refer to the line, whereas signs refer to the physical stop.
  function departure(st,dir){
    if(!st)return null;
    const platform=physical(st);
    for(const side of [-1,1]){
      const leg=service(platform,side);
      if(leg?.st!==st||leg.dir!==dir)continue;
      const info=arrival(platform,side);
      return {side:side*st.orient,platform:number(side),destination:leg.terminal.name,
        label:leg.line.code+' '+routeTitle(leg)+' · '+number(side)+' 站台 · '+countdown(info)};
    }
    return null;
  }

  const hubFloor=(hub,id)=>hub.accessLevels.findIndex(v=>v.id===id);
  const lobby=(s,a,b)=>{s.a=a;s.b=b;s.mode='lobby';};
  const ready=(cab,i)=>cab.level===i && cab.phase==='open';
  function signal(hub,i){
    const cab=cabins.get(hub.id);
    if(cab.phase==='open' && cab.level!==i)cab.go(i);
  }
  // The north arcade and the public lift overlap at grade. Only this
  // threshold can hand control directly from the retail floor to BAYENTRY.
  const bayLobby=()=>G.inBuilding?.id==='xinwancheng'&&G.inBuilding.level===2&&
    !G.inBuilding.riding&&!CITYGAME.onStairs();
  // Take over before the nose hits the raised edge of the tactile paving.
  const apronEdge=hub=>hub.id==='central'?4.52+CONTACT3.mouse.reach+.1:4.52;
  function stepInside(hub,r,called=false){
    if(active || !hub || !hubs.has(hub.id) || hubRuined(hub) || r.bayTunnel ||
       G.inBuilding&&!(hub.id==='central'&&bayLobby()) || G.floor!==0 || r.deck)return false;
    const {a,b}=city.entryLocal(hub,r.x/TILE,r.y/TILE),cab=cabins.get(hub.id);
    if(called){
      if(a<1.24 || a>6.6 || b< -2.6 || b>3.85)return false;
      signal(hub,cab.ground);
      if(!ready(cab,cab.ground))UI3.toast('已呼叫电梯');
    }
    // 地图上的站口位于 a≈3.8 的门楣下。按键进站覆盖整块入口，
    // 普通路过仍只在越过内侧门槛时切换到站内步行。
    if(hub.id==='central'&&a<1.72)return called;
    if(a<1.26 || a>(called||hub.id==='central'?apronEdge(hub):3.28) || b< -1.34 || b>3.04)return called;
    if(!called && (a>2.28 && r.vx*hub.facing.x+r.vy*hub.facing.z>=0))return false;
    if(G.inBuilding&&!CITYGAME.leaveBuilding({walk:true}))return false;
    active={mode:'lobby',st:hub,a,b,level:cab.ground,y:.13,dir:0,u:0,v:0};
    signal(hub,cab.ground);
    return true;
  }
  function enter(st){return stepInside(st,rat,true);}
  function terminalOpen(v){
    return !!levels.get(TIDE_SITE.terminal.station)?.terminalLink && TIDE_STATION_LINK.open(v);
  }
  function fromTerminal(v,r){
    if(active || r!==rat || r.deck || G.inBuilding || G.floor!==0 || !Number.isFinite(v) || !terminalOpen(v))return false;
    const st=levels.get(TIDE_SITE.terminal.station),link=st.terminalLink;
    const [x,z]=TIDE_SITE.local(r.x/TILE,r.y/TILE);
    if(!(Math.abs(x-TIDE_SITE.terminal.w)<=1 && Math.abs(z-v)<=.35))return false;
    const u=v-link.centre,w=clamp(link.start-x,link.end-.31,link.end);
    active={mode:'platform',st,line:lineOf(st),level:hubFloor(hubOf(st),st.id),
      dir:1,u,v:w,preferred:st.lineId,grace:time+.25};
    previousView=null;
    place(pos(st,u,w,platformY));
    return true;
  }
  // The indoor solver uses a different coordinate frame. Release the rail
  // owner only at the actual doorway and keep this platform if entry fails.
  function toTerminal(s,u){
    const link=s.st.terminalLink,v=link.centre+u;
    if(!terminalOpen(v))return false;
    place(pos(s.st,u,link.end,platformY));
    active=null;
    if(!TIDE_AIRPORT.fromPlatform(v,rat)){active=s;return false;}
    previousView=null;reentry=time+.18;nearPerson=null;
    return true;
  }
  // 北翼站厅与商场 3F 共用一整层。跨过共有边界时接续室内控制，保留移动方向和实际落点。
  const inConcourse=s=>!!marina && s.mode==='lobby' && s.st===marina.hub && s.level===marina.level;
  function marinaBridgeOpen(){return !!marina?.open();}
  function previewMarina(visible){
    if(visible===marinaPreview || typeof TIDE_MARINA==='undefined')return;
    marinaPreview=visible;
    TIDE_MARINA.previewBridge(visible);
  }
  function marinaBridge(x,z){
    if(active || G.inBuilding || G.floor!==0 || rat.deck || !marinaBridgeOpen() ||
        !Number.isFinite(x+z) || Math.abs(x-marina.x)>marina.clear || Math.abs(z-marina.z)>.76)return false;
    const st=marina.hub;
    z=Math.min(z,marina.z-.005);
    const {a,b}=city.entryLocal(st,x,z);
    active={mode:'lobby',st,a,b,level:marina.level,y:marina.height(z),dir:0,u:0,v:0};
    place({x,z,y:active.y});
    previousView=null;nearPerson=null;
    return true;
  }
  function toMarina(s,x,z){
    if(!marinaBridgeOpen())return false;
    place({x,z,y:marina.height(z)});
    active=null;
    if(!TIDE_MARINA.enterBridge(x,z)){active=s;return false;}
    reentry=time+.18;nearPerson=null;
    return true;
  }
  function nearby(r){
    if(active || r.bayTunnel || G.inBuilding&&!bayLobby() || G.floor!==0 || r.deck)return [];
    return [...hubs.values()].filter(st=>(!G.inBuilding||st.id==='central')&&!hubRuined(st) && Math.hypot(st.entrance.x+.5-r.x/TILE,st.entrance.y+.5-r.y/TILE)<6)
      .map(st=>({kind:'station',ref:st,x:(st.entrance.x+.5)*TILE,y:(st.entrance.y+.5)*TILE,r:46,label:st.name}));
  }
  function interior(s){return Math.abs(s.a)<.91 && Math.abs(s.b)<1.08;}
  // Independent paid-side connector. Never add retail floors to the shared
  // street lift, whose cabin and stairwell remain owned by BAYENTRY.
  const bayLandings=[
    ['central-b','platform','B4','中央线站台'],['central-b','hall','B3','中央线站厅'],
    ['central','platform','4F','海湾线站台'],['central','hall','5F','海湾线站厅']
  ];
  let bayCab;
  function buildBayCab(env){
    const red=levels.get('central'),blue=levels.get('central-b');
    if(!red||!blue)return;
    // Project the physical crossing onto each line. Local +a points west on
    // every floor, even though the underground tracks run north/south.
    const shaft={x:blue.x,z:red.z};
    for(const st of [red,blue]){
      let u=0;
      for(let i=0;i<4;i++){
        const q=pos(st,u,0,0);
        u+=(shaft.x-q.x)*q.dx+(shaft.z-q.z)*q.dz;
      }
      st.bayU=u;
    }
    const stops=bayLandings.map(([id,mode,badge,label])=>{
      const st=levels.get(id);
      return {id,st,mode,badge,label,y:mode==='hall'?st.hallHeight:pos(st,st.bayU,0,platformY).y};
    });
    const hub={id:'central-transfer',shaft,facing:{x:-1,z:0},stairSide:1};
    bayCab=BAYENTRY.cabin(hub,env,1,stops,[1,1,1,1]);
    bayCab.reset();
  }
  function baySlab(st,bar,i,j,half,y,h,c){
    const lo=st.bayU-1.4,hi=st.bayU+1.4;
    const tile=(a,b,d,w)=>{if(b>a)bar(a-.006,b+.006,d,y,w,h,c);};
    tile(i,Math.min(j,lo),0,2*half);
    tile(Math.max(i,hi),j,0,2*half);
    for(const sign of [-1,1])tile(Math.max(i,lo),Math.min(j,hi),sign*(half+1.4)/2,half-1.4);
  }
  function buildBayLanding(st,hall,platform,sign){
    const {x,z}=bayCab.hub.shaft;
    bayCab.levels.forEach(({st:station,mode,y,badge},index)=>{
      if(station!==st)return;
      const space=mode==='hall'?hall:platform;
      const local=(a,b,w,d,owner)=>{
        if(st.underground)space.box(st.bayU-b,a,d,w,0,3,false,owner);
        else space.box(st.bayU-a,-b,w,d,0,3,false,owner);
      };
      const wall=(a,b,w,d,c)=>{
        const height=mode==='hall'?(st.underground?3.25:4.16):st.hallHeight-y;
        box(x-a,y+height/2,z-b,w,height,d,c);
        local(a,b,w,d);
      };
      wall(-1.42,0,.14,2.96,'#295053');
      for(const k of [-1,1]){
        wall(0,k*1.42,2.82,.14,'#295053');
        wall(1.4,k*1.23,.18,.43,'#295053');
        box(x-1.51,y+1.22,z+k*1.04,.04,2.44,.048,'#d1ac75');
      }
      box(x-1.4,y+2.76,z,.18,.94,2.68,'#295053');
      box(x-1.4,y-.085,z,.4,.17,2.16,'#ddd5be');
      box(x-1.53,y+1.12,z+1.23,.08,.36,.19,'#f7cd77',true);
      sign(badge+'  换乘直梯','B4   B3   4F   5F',{x:x-1.52,y:y+2.77,z},-1,0,2.54,.72,'#153939');
      // The same gate blocks feet and camera until the car is level and open.
      local(1.34,0,.25,2.12,{get broken(){return ready(bayCab,index);}});
    });
  }
  function bayLevel(s){
    return bayCab.levels.findIndex(l=>l.st===s.st&&l.mode===(s.bayOrigin||s.mode));
  }
  function bayInside(s){
    if(!s.st.island||!(s.bayOrigin||s.mode==='hall'||s.mode==='platform'))return false;
    const {a,b}=city.entryLocal(bayCab.hub,rat.x/TILE,rat.y/TILE);
    return Math.abs(a)<.89&&Math.abs(b)<1.04;
  }
  // Only change movement ownership as the player's feet cross a shared sill.
  // All positions remain in city metres, including intermediate stair heights.
  function enterBayPassage(r,dt){
    const lv=G.inBuilding.level;
    if((lv!==0&&lv!==6)||r.vy>=0||CITYGAME.onStairs()||G.inBuilding.riding)return false;
    const st=levels.get(lv?'central':'central-b');
    if(!st||st._ruined)return false;
    const d=newBayMarketSteps,x=r.x/TILE,z=r.y/TILE;
    const sill=lv?224.42:d.top;
    if(z<sill-.12||z+r.vy*dt/TILE>sill||Math.abs(x-(lv?newBayTree.x:d.x))>(lv?1.68:d.half)-HERO3.active.body.waist)return false;
    if(!CITYGAME.leaveBuilding({curb:true}))return false;
    active={st,dir:1,line:lineOf(st),preferred:st.lineId,level:hubFloor(hubOf(st),st.id),grace:time+.3};
    intoHall(active,x,z);
    if(!lv)active.y=-7.2;
    previousView=null;nearPerson=null;
    return true;
  }
  function leaveBayPassage(s,x,z){
    if(CITYBREACH.ruined('xinwancheng'))return false;
    active=null;
    if(!CITYGAME.enterBuilding('xinwancheng',s.st.underground?0:6,{passage:true})){
      active=s;return false;
    }
    rat.x=x*TILE;rat.y=z*TILE;
    previousView=null;nearPerson=null;reentry=time+.18;
    return true;
  }
  function walkBayPassage(s,dx,dz){
    const st=s.st,blue=st.underground,d=newBayMarketSteps;
    const centre=blue?d.x:newBayTree.x,half=blue?d.half:1.75;
    const seam=blue?st.z+st.hallRight:st.z+7.69;
    const sill=blue?d.top:224.42;
    const x=rat.x/TILE+dx,z=rat.y/TILE+dz;
    if(z<seam-.56||Math.abs(rat.x/TILE-centre)>half)return false;
    const clear=half-HERO3.active.body.waist-.09;
    if(z<seam&&Math.abs(x-centre)>clear)return false;
    const a=clamp(x,centre-clear,centre+clear);
    if(z>=sill&&dz>0&&leaveBayPassage(s,a,z))return true;
    const b=Math.min(z,sill);
    intoHall(s,a,b);
    if(blue)s.y+=(-7.2-st.hallHeight)*clamp(1+(b-d.top)/d.run,0,1);
    place({x:a,y:s.y,z:b});
    return true;
  }
  function newBayTimes(){
    return ['central','central-b'].map(id=>departure(levels.get(id),1)?.label||'暂停服务').join('  /  ');
  }
  function bayTarget(s){
    if(!s.st.island||!['platform','hall'].includes(s.mode))return null;
    const i=bayLevel(s),{a,b}=city.entryLocal(bayCab.hub,rat.x/TILE,rat.y/TILE);
    const open=ready(bayCab,i),inside=bayInside(s);
    if(open ? !inside : a<1.2||a>2.83||Math.abs(b)>1.49)return null;
    const p=city.entryPoint(bayCab.hub,inside ? .4 : 1.53,inside ? .89 : -1.21);
    p.y=s.y;
    return {i,p,label:inside?'电梯选层':bayCab.phase==='open'?'呼叫换乘直梯':'换乘直梯运行中'};
  }
  function useBay(s,point){
    if(!ready(bayCab,point.i)){
      if(bayCab.go(point.i))UI3.toast('已呼叫换乘直梯 · 请在门外等候');
      else UI3.toast('换乘直梯正在运行');
      return;
    }
    if(!bayInside(s))return;
    const options=[];
    bayLandings.forEach(([id,mode,badge,label],key)=>{
      const st=levels.get(id);
      if(!st||st._ruined||st===s.st&&mode===s.mode)return;
      options.push({key,st,mode,badge,label});
    });
    if(!options.length)return;
    G3.clearInput(true);stopMoving();
    s.bayOrigin=s.mode;s.mode='choose';s.options=options;s.index=0;
    renderHUD();
  }
  function requestLift(s){
    const hub=hubOf(s.st),cab=cabins.get(hub.id);
    if(!cab.levels[s.level].id)return;
    if(!ready(cab,s.level)){signal(hub,s.level);return;}
    if(!interior(s))return;
    const options=[];
    for(const id of hub.lines){
      const to=levelFor(hub,id),line=lines.get(id);
      if(!to || to._ruined || to.id===cab.levels[s.level].id)continue;
      const platform=to.platforms.length>1?number(service(to,1)?.line===line?1:-1)+' 站台 · ':'';
      options.push({line,to,key:line.number,label:line.name+'  ·  '+platform+floorName(to)});
    }
    if(hub===marina?.hub && s.level!==marina.level && marina.open()){
      options.push({key:5,to:cab.levels[marina.level],line:null,label:'帆影汇 3F · 餐饮商场'});
    }
    if(s.level!==cab.ground)options.push({key:0,to:null,line:null,badge:hub.id==='marina'?'1F':'出',
      label:hub.id==='marina'?'1F 商场 · 轮渡':'街面出口'});
    G3.clearInput(true);
    s.options=options;s.index=0;s.mode='choose';stopMoving();
    if(options.length===1)choose(options[0].key);
    renderHUD();
  }
  function choose(key){
    const s=active;
    if(!s||s.mode!=='choose')return;
    if(key===-1){s.mode=s.bayOrigin||'lobby';delete s.bayOrigin;renderHUD();return;}
    if(s.bayOrigin){
      const dest=s.options.find(o=>o.key===key);
      if(!dest)return;
      if(dest.st._ruined||!bayInside(s)||!bayCab.go(key)){
        s.mode=s.bayOrigin;delete s.bayOrigin;
      }else{
        s.mode='lift';stopMoving();sfx.click();
        UI3.toast('换乘直梯  ·  前往 '+dest.badge+' '+dest.label);
      }
      renderHUD();return;
    }
    const opt=s.options.find(o=>o.key===key);
    if(!opt)return;
    const hub=hubOf(s.st),cab=cabins.get(hub.id),goal=opt.to?hubFloor(hub,opt.to.id):cab.ground;
    if(!interior(s)||!cab.go(goal))return;
    s.mode='lift';s.to=opt.to;s.line=opt.line;
    stopMoving();renderHUD();
  }
  function keydown(e){
    const s=active;
    if(s?.scenic && !G3.paused && !CITYUI.isOpen() && !G.over && !e.repeat && e.code==='Escape'){
      s.scenic=null;sfx.click();e.preventDefault();return true;
    }
    if(!s || s.mode!=='choose' || G3.paused || CITYUI.isOpen()||G.over)return false;
    const c=e.code;
    const up=c==='KeyW'||c==='ArrowUp';
    if(up||c==='KeyS'||c==='ArrowDown'){
      s.index=(s.index+(up?-1:1)+s.options.length)%s.options.length;
      renderHUD();
    }else if(!e.repeat && c==='Escape')choose(-1);
    else if(!e.repeat && (c==='KeyE'||c==='Enter'))choose(s.options[s.index].key);
    e.preventDefault();return true;
  }
  function reachLevel(s,i){
    const hub=hubOf(s.st),level=hub.accessLevels[i];
    s.level=i;s.y=level.y;s.mode='lobby';s.st=levels.get(level.id)||hub;
    if(level.marina){s.preferred=null;s.line=null;return;}
    if(level.id){
      s.preferred=s.line && levelFor(hub,s.line.id)===s.st?s.line.id:s.st.lineId;
      s.line=level.id==='street'?null:lines.get(s.preferred);
    }
  }
  function intoHall(s,x,z){
    const st=s.st,l=lineOf(st);
    let u=st.exitU;
    for(let i=0;i<3;i++){
      const p=l.at(st.s+u);
      u+=(x-p.x)*p.dx+(z-p.z)*p.dz;
    }
    const p=l.at(st.s+u);
    s.u=u;s.v=(z-p.z)*p.dx-(x-p.x)*p.dz;
    s.y=st.hallHeight;s.mode='hall';
  }
  // 站口与站厅同一世界坐标。这里的开口就是轿门、转角平台和连廊边界。
  function inVestibule(s,a,b){
    const hub=hubOf(s.st),cab=cabins.get(hub.id),i=s.level,l=cab.levels[i];
    if(i===cab.ground && a>=1.72)return true;
    if(i===cab.ground&&hub.id==='central'&&b>1.64&&b<2.87&&a>=1.21)return true;
    const link=l.id && i!==cab.ground && !l.marina ? BAYENTRY.layout(city,s.st) : null;
    const out=a*(link?.face??1);
    if(l.id && ready(cab,i)){
      if(Math.abs(a)<=1.02 && Math.abs(b)<=1.02)return true;
      if(Math.abs(b)<.84 && out<=1.98 && out>.95)return true;
    }
    if(b>=1.63 && b<=BAYENTRY.bottom+.001 && Math.abs(a)<1.31)return true;
    if(!l.id)return false;
    if(i===cab.ground)return b>=1.65 && b<2.83 && a>1.21;
    if(l.marina)return a>1.2 && a<2.36 && b>=1.66 && b<2.78 || marina.inside(a,b);
    if(out>=1.17 && out<=2.99 && b>=1.66 && b<2.78)return true;
    if(out>=1.67 && out<=2.99 && b>=(link.axial?-1.06:-2.84) && b<2.78)return true;
    if(s.st.id==='central-b'&&a>=-2.99&&a<=1.17&&b>=-3.26&&b<=-1.62)return true;
    if(!link.axial && b<=-1.65 && b>=-2.85 && a>=-2.71 && a<1.10)return true;
    return link.bridge(a,b);
  }
  function entryMove(s,dx,dz){
    const hub=hubOf(s.st),cab=cabins.get(hub.id),f=hub.facing,{bottom,turn,outer}=BAYENTRY;
    const da=dx*f.x+dz*f.z,db=(dz*f.x-dx*f.z)*hub.stairSide;
    let a=s.a+da,b=s.b+db;
    if(s.mode==='lobby'){
      const street=s.level===cab.ground;
      if(street&&hub.id==='central'){
        // The exit used to drop the centre inside a post or the return
        // wall before the indoor collision solver had taken the body back.
        const limit=CONTACT3.mouse.reach+.13;
        for(const post of [-1.86,3.48]){
          const x=a-4.18,z=b-post,d=Math.hypot(x,z);
          if(d<limit&&d>.0001){a+=x*(limit-d)/d;b+=z*(limit-d)/d;}
        }
        if(a<1.53+CONTACT3.mouse.reach&&s.a>=1.72&&(b< -1.24||b>2.82)){
          if(da<0&&s.b>=-1.24&&s.b<=2.82)b=s.b;
          else if(db>0&&b>2.82||db<0&&b< -1.24)b=clamp(b,-1.24,2.82);
        }
      }
      if(street && a>=1.73 && (a>apronEdge(hub) || hub.id!=='central' && a>3.48 && da>0 || b< -1.44 || b>3.16)){
        const p=city.entryPoint(hub,a,b);
        rat.x=p.x*TILE;rat.y=p.z*TILE;
        active=null;reentry=time+.18;
        if(hub.id==='central'&&p.z>203&&!CITYBREACH.ruined('xinwancheng'))
          CITYGAME.enterBuilding('xinwancheng',2,{passage:true});
        return;
      }
      const step=Math.sign(a),next=s.level+step;
      if(b>bottom && s.b<=bottom && Math.abs(a)>.22 && Math.abs(a)<1.27 &&
          cab.levels[next] && db>0 && s.b>2.55){
        s.mode='flight';s.first=step;s.other=next;
      }else{
        if(!inVestibule(s,a,b)){
          if(inVestibule(s,a,s.b))b=s.b;
          else if(inVestibule(s,s.a,b))a=s.a;
          else{a=s.a;b=s.b;}
        }
        if(inConcourse(s)){
          const p=city.entryPoint(hub,a,b);
          const q=marina.space.clip(p.x,p.z,rat.ang);
          if(q.z>=marina.z && Math.abs(q.x-marina.x)<=marina.clear && dz>0){
            if(toMarina(s,q.x,q.z))return;
            q.z=marina.z-.29;
          }
          const t=city.entryLocal(hub,q.x,q.z);
          if(inVestibule(s,t.a,t.b)){a=t.a;b=t.b;}
          s.y=marina.height(city.entryPoint(hub,a,b).z);
        }else if(!street && cab.levels[s.level].id){
          const link=BAYENTRY.layout(city,s.st);
          if(link.bridge(a,b,true)){
            const p=city.entryPoint(hub,a,b);
            intoHall(s,p.x,p.z);
          }
        }
        if(Math.abs(b)<1 && Math.abs(a)<2.29 && cab.levels[s.level].id && !ready(cab,s.level))
          signal(hub,s.level);
      }
    }
    if(s.mode==='flight'){
      a=clamp(a,-1.23,1.23);b=Math.min(b,outer-.28);
      // 先进入转角平台才能横穿，不能穿过中间扶手或在两跑之间上下串层。
      if(b<turn+.24){
        if(Math.abs(a)<.24 && s.b>=turn+.24)b=turn+.24;
        else if(s.b<turn+.24 && Math.sign(s.a)*a<.24)a=Math.sign(s.a)*.24;
      }
      const k=clamp((b-bottom)/(turn-bottom),0,1);
      const first=Math.sign(a)===s.first;
      const y0=cab.levels[s.level].y,y1=cab.levels[s.other].y;
      const from=first?y0:y1,to=first?y1:y0;
      s.y=BAYENTRY.footY(from,to,b);
      // 脚踩实踏面，镜头沿同一跑的坡线跟随，避免每跨一级都抖动。
      s.grade=(to-from)*.5/(turn-bottom);
      s.plane=from+(to-from)*.5*k;
      if(b<=bottom)reachLevel(s,first?s.level:s.other);
    }
    if(hub.id==='central'&&s.level===cab.ground&&s.mode==='lobby')
      s.y=.13-.092*clamp((a-4.48)/(apronEdge(hub)-4.48),0,1);
    s.a=a;s.b=b;
    const p=city.entryPoint(hub,a,b);
    place({...p,y:s.y});
  }

  const nearestGate=u=>spacing*clamp(Math.round(u/spacing),-1,1);
  const sideOf=t=>(t.stop?.island?-1:1)*(t.leg.turn?-t.dir:t.dir);
  const exitOnly=t=>!t.disabled && t.door>.999 && BAYTRACK.hold(t.line);
  const atDoor=s=>Math.abs(s.u-nearestGate(s.u))<1.16 && (s.st.island?Math.abs(s.v)>2:Math.abs(s.v)<4.87);
  const walkTo=(x,y,step)=>x+clamp(y-x,-step,step);
  function crossDoor(s,t,u,w){
    // 列车的纵向以线路里程为正。共站的两条线按相反的里程方向使用同一座站台。
    s.train=t;s.mode='train';
    s.along=u*t.leg.st.orient;
    s.cross=(w-1.36)*sideOf(t);s.entering=true;
    s.tangent=null;
    placeInCar(s);
  }
  function placeInCar(s){
    const t=s.train;
    // 按每节刚性车厢的实际姿态求落脚点，弯道上不在两座车之间漂移。
    const car=t.cars[1-Math.round(s.along/spacing)];
    if(s.priority&&car.fittings[s.priority.slot]?.broken)s.priority=null;
    const delta=s.priority?.x??(s.along-nearestGate(s.along)),cross=s.priority?.z??s.cross;
    const a=-car.rotation.y,grade=car.rotation.z,dx=Math.cos(a),dz=Math.sin(a);
    if(s.tangent!=null && typeof C3!=='undefined'){
      const angle=s.tangent-a;
      C3.yaw+=Math.atan2(Math.sin(angle),Math.cos(angle));
    }
    s.tangent=a;
    place({x:car.position.x+delta*dx*Math.cos(grade)-dz*cross,
      z:car.position.z+delta*dz*Math.cos(grade)+dx*cross,
      y:car.position.y+carFloor+delta*Math.sin(grade)+(s.priority?.504:0)});
  }
  function leaveOnTrack(s){
    const t=s.train;
    s.priority=null;s.scenic=null;
    s.mode='track';s.track=t.line;s.mileage=t.s+s.along;
    s.offset=BAYTRACK.pathOffset(t,s.mileage)+s.cross;
    s.entering=false;s.train=null;s.tangent=null;
    place(BAYTRACK.walk(s,0,0,0));
  }
  function alight(s){
    const t=s.train;
    if(t && exitOnly(t) && !t.stop){leaveOnTrack(s);return;}
    if(!t?.stop || !t.open && !exitOnly(t))return;
    if(t.stop.hubId!==s.st.hubId && typeof questTick==='function')questTick('citytrip',1);
    s.st=t.stop;s.line=t.line;s.preferred=t.line.id;
    s.level=hubFloor(hubOf(s.st),s.st.id);
    s.mode='platform';s.dir=t.leg.side;s.tangent=null;
    s.u=s.along*t.leg.st.orient;
    s.v=s.dir*(s.st.island?3.2:1.36+Math.abs(s.cross));
    s.train=null;s.scenic=null;s.grace=time+.35;
    place(pos(s.st,s.u,s.v,platformY));
    if(s.dir===1 && s.st.terminalLink){
      if(terminalOpen())UI3.toast('沿黄色箭头直行至站台中部，过闸即到 T1 出发厅','info',4);
      else UI3.toast('T1 直达闸口已关闭，请从站厅下楼绕行','warn',4);
    }
  }
  function carMove(s,dx,dz,dt){
    const t=s.train,bearing=s.tangent||0,ux=Math.cos(bearing),uz=Math.sin(bearing);
    if(s.priority){
      if(Math.hypot(dx,dz)<.0001){placeInCar(s);return;}
      s.priority=null;
    }
    if(s.scenic){
      if(Math.hypot(dx,dz)<.0001){placeInCar(s);return;}
      s.scenic=null;
    }
    const step=dt*4.3,side=sideOf(t),unlocked=t.open && t.left>1 || exitOnly(t);
    let u=s.along+dx*ux+dz*uz,v=s.cross+dz*ux-dx*uz;
    if(s.entering){
      // 只有从站台走过门槛后才向过道收步，避免在门槛上反复切换站台和车厢。
      u=s.along;v=walkTo(s.cross,0,step);
      if(Math.abs(v)<.035)s.entering=false;
    }
    u=clamp(u,-10.22,10.22);
    const offset=Math.abs(u-nearestGate(u));
    const canExit=unlocked && offset<.68 && !s.entering;
    if(!s.entering){
      const q=cabin.clip(u,v,rat.ang-bearing);
      u=q.x;v=q.z;
    }
    const slot='seat:'+Math.sign(u-nearestGate(u))+':'+Math.sign(v);
    const car=t.cars[1-Math.round(u/spacing)];
    const width=offset<.74?.79:offset>3.10?.356:car?.fittings[slot]?.broken?.76:.362;
    if(s.entering || canExit && v*side>0){
      s.cross=v;
    }else s.cross=clamp(v,-width,width);
    s.along=u;
    if(canExit && s.cross*side>=1.31){
      alight(s);return;
    }
    placeInCar(s);
  }
  // 旅客调度与玩家所在模式无关，站厅、站台和列车共用同一组实例。
  // 站内的人、掉落物和污迹有各自所在的楼层或车厢。不把它们加入
  // 地面碰撞表，否则车开过房屋时会隔着楼板触发拾取和围观。
  const transit={people:[],foods:[],poops:[]};
  const localPoint=new THREE.Vector3();
  let commuters=null,nearPerson=null;
  function currentCar(s){
    return s.train?.cars[1-Math.round(s.along/spacing)] || null;
  }
  function cabinHit(at,amount){
    const s=active;
    if(s?.mode!=='train'||s.entering)return false;
    const car=currentCar(s);
    if(!car)return false;
    const tip=localPoint.set(at.x,at.y,at.z).sub(car.position).applyQuaternion(car.quaternion.clone().invert());
    const k=Math.sign(tip.x),side=Math.sign(tip.z);
    for(const type of ['pole','seat']){
      const o=car.fittings[type+':'+k+':'+side];
      if(!o || o.broken)continue;
      const d=type==='pole'?Math.hypot(tip.x-k*poleU,tip.z-side*poleV):
        Math.hypot(Math.max(0,Math.abs(tip.x-k*seatU)-1.07),Math.max(0,Math.abs(tip.z-side*seatV)-.196));
      if(d>.16)continue;
      CITYDAMAGE.damage(o,amount,false,true,{...at,car});
      return true;
    }
    return false;
  }
  function sameSpace(a,b){
    if(a.railLift || b.railLift)return a.railLift===b.railLift;
    if(a.onTrack || b.onTrack)return !!a.onTrack===!!b.onTrack && Math.abs(a.deckY-b.deckY)<.35;
    if(a.railCar || b.railCar)return a.railCar===b.railCar;
    return a.railStation===b.railStation && Math.abs(a.deckY-b.deckY)<.44;
  }
  function reachable(s,a){
    if(!s || !['hall','platform','stairs','train'].includes(s.mode))return false;
    if(s.train || a.railCar)return currentCar(s)===a.railCar;
    if(a.railLift)return a.railLift===liftAt(s);
    if(s.st!==a.railStation || Math.abs(s.y-a.deckY)>.44)return false;
    // 站台上不能隔着两股轨道互相影响。
    if(s.mode==='platform'&&!s.st.island){
      const track=pos(s.st,s.u,0,platformY);
      if(((a.y/TILE-track.z)*track.dx-(a.x/TILE-track.x)*track.dz)*s.dir<2.38)return false;
    }
    return true;
  }
  function attach(item,car,st,y){
    item.railCar=car;item.railStation=st;item.deckY=y;
    if(car){
      const local=localPoint.set(item.x/TILE,y,item.y/TILE).sub(car.position)
        .applyQuaternion(car.quaternion.clone().invert());
      item.localX=clamp(local.x,-3.4,3.4);
      item.localZ=clamp(local.z,-.4,.4);
    }
  }
  function dropFood(n,food){
    food.x=n.x;food.y=n.y;
    attach(food,n.railCar,n.railStation,n.deckY);
    transit.foods.push(food);
  }
  function liftAt(s){
    if(s.bayOrigin||bayInside(s))return bayCab;
    if(s.mode==='lift' || s.mode==='choose' || s.mode==='lobby' && interior(s)){
      return cabins.get(hubOf(s.st).id);
    }
    return null;
  }
  function drop(poo){
    const s=active;
    if(!s)return;
    Stains.prepare(poo,'metal');
    const car=currentCar(s);
    attach(poo,car,s.st,s.y);
    poo.railLift=liftAt(s);
    // 踏步和导盲带高于行走平面。车厢内只沿过道稍微后移，避免落到座椅下面。
    if(car){
      poo.localX=clamp(poo.localX-.34*Math.cos(rat.ang-s.tangent),-3.28,3.28);
      if(s.priority)poo.localZ=s.cross;
      if(!poo.trail || !car.spill){
        car.spill={p:poo,side:poo.localX>0?-1:1,at:G.t,until:G.t+16,retarget:true};
        if(!poo.trail)announce();
      }
    }else if(s.mode==='track'){
      const t=s.track.at(s.mileage);
      const u=s.mileage-.32*(Math.cos(rat.ang)*t.dx+Math.sin(rat.ang)*t.dz);
      const p=s.track.at(u,s.offset);
      poo.x=p.x*TILE;poo.y=p.z*TILE;poo.deckY=p.y+BAYTRACK.footing(s.offset,BAYTRACK.spread(s.track,u))+.012;
      // 同一动作只让列车判定一次，沿途的小滴保留外观和脚底接触。
      if(!poo.trail)BAYTRACK.drop(s,poo,u);
    }else if(!poo.railLift){
      poo.deckY+=s.mode==='stairs' || s.mode==='flight' ? .072 : .035;
    }
    transit.poops.push(poo);
    if(transit.poops.length>POOP_MAX)transit.poops.shift().expired=true;
    if(poo.trail || poo.onTrack || poo.railLift)return;
    if(s.mode==='platform')announce();
    for(const n of transit.people){
      if(!reachable(s,n) || n.state==='slip' || n.state==='downed')continue;
      const d=Math.hypot(n.x-rat.x,n.y-rat.y);
      if(d<135){
        n.stinkUntil=Math.max(n.stinkUntil||0,G.t+3.2);
        n.stinkFrom={x:poo.x,y:poo.y};
        npcSay(n,'gross',true);
      }
      if(d<65)npcStartle(n,1);
    }
  }
  function carFloorPoint(car,x,z,out){
    return out.set(x,carFloor,z).applyQuaternion(car.quaternion).add(car.position);
  }
  function moveBelongings(dt){
    for(const list of [transit.poops,transit.foods]){
      for(let i=list.length-1;i>=0;i--){
        const o=list[i],car=o.railCar;
        if(o.expired){list.splice(i,1);continue;}
        if(o.railLift)o.deckY=o.railLift.y;
        if(car){
          carFloorPoint(car,o.localX,o.localZ,localPoint);
          o.x=localPoint.x*TILE;o.y=localPoint.z*TILE;o.deckY=localPoint.y;
        }
        if(list===transit.poops){
          ageStain(o,dt);
        }else{
          o.born+=dt;o.pop=Math.min(1,o.pop+dt*5);
          if(dt && reachable(active,o) && Math.hypot(o.x-rat.x,o.y-rat.y)<18)eat(o,i,list);
        }
      }
    }
  }
  function witness(n){
    for(const other of transit.people){
      if(other===n || other.state!=='walk' || !sameSpace(n,other))continue;
      if(!other.railCanSee || other.alarm || Math.hypot(other.x-n.x,other.y-n.y)>136)continue;
      npcWitness(other,n);
    }
  }
  // 车门附近保留点按互动，避免进出车厢时误触乘客。
  function passengerKey(s,n){
    if(!n || s.entering)return false;
    // 上车后默认站在过道中央，走到乘客跟前才切换为与人互动。
    if(s.mode==='train'){
      const center=Math.abs(s.along-nearestGate(s.along))<.26 && Math.abs(s.cross)<.2;
      return !center && !s.train.open &&
        Math.hypot(n.x-rat.x,n.y-rat.y)<.72*TILE;
    }
    if(s.mode==='platform' && atDoor(s))return false;
    return (s.mode==='hall' || s.mode==='platform' || s.mode==='stairs') && (n.carries || !amenity(s));
  }
  function passengerTarget(){
    const n=nearPerson;
    if(!n || !n.railCanSee || n.reactCd>0 || !reachable(active,n) ||
       Math.hypot(n.x-rat.x,n.y-rat.y)>1.32*TILE)return null;
    return {kind:'npc',ref:n,x:n.x,y:n.y,r:22,button:passengerKey(active,n)?'E':'点按',
      label:n.name+' · '+n.persona.label,verb:n.carries?'顺走'+FOOD[n.carry].name:'吓唬',
      hint:n.carries?'靠近时可以抢走手里的食物':'会惊动周围的乘客'};
  }
  function passengerAction(s){
    const n=nearPerson;
    if(!n || n.state==='slip' || n.state==='downed')return false;
    const t=passengerTarget();
    if(!t)return false;
    if(typeof I3!=='undefined' && !I3.busy())I3.play('npc',t,null);
    const taken=npcSteal(n);
    if(taken){n.stolen=6;rat.stamina=CFG.staminaMax;}
    n.reactCd=.7;
    witness(n);
    if(taken)UI3.toast('拿到'+FOOD[n.carry].name,'good');
    return true;
  }
  function passengerSight(s,p){
    // 使用所在层的局部坐标检查视线，站厅的闸机、售货机和车厢挡板不能被看穿。
    const eye=(p.sit>.5?1.11:1.54)*p.actor.look.scale;
    if(s.train)return cabin.limit(s.along,s.cross,p.localX+nearestGate(s.along)-s.along,
      p.localZ-s.cross,eye,.23)>.99;
    const space=s.mode==='hall'?s.st.hallSpace:s.mode==='platform'?s.st.platformSpace:null;
    if(!space)return true;
    const q=pos(s.st,s.u,s.v,0),dx=p.x-q.x,dz=p.z-q.z;
    return space.limit(s.u,s.v,dx*q.dx+dz*q.dz,dz*q.dx-dx*q.dz,eye,.23)>.99;
  }
  function passengerActivity(n,p){
    const routine=DAILY3.rail(n);
    n.activity=null;
    if(n.state!=='walk' || n.attention || n.aisle && !p.sit || p.idleTime<.52 || n.doorway)return;
    // 排队时偶尔看一眼进站方向，坐稳后才拿出手机。相位属于乘客本人。
    const u=(p.idleTime-.52+(p.id*7%17)*.41)%(8.1+p.id%6);
    if(p.atMachine){n.activity='browse';n.activityPhase=Math.min(1,(p.idleTime-.52)/2.8);}
    else if(routine.id==='late' && u<5.5){
      n.activity=p.sit?'doze':'yawnStretch';n.activityPhase=u/5.5;
    }else if((routine.id==='rush'||routine.id==='orient') && u<3.2 && !p.sit){
      n.activity='survey';n.activityPhase=u/3.2;
    }else if(routine.id==='break' && p.sit && u<4.2){
      n.activity='phoneCheck';n.activityPhase=u/4.2;
    }else if(u<3.6 && !n.carries && (n.persona.oblivious || n.kind==='commuter' || p.id%5===0)){
      n.activity='phoneCheck';n.activityPhase=u/3.6;
    }else if(u>4 && u<6.7 && p.stage==='waiting'){
      n.activity='survey';n.activityPhase=(u-4)/2.7;
    }
  }
  // 只让同一候车队列的邻座或同一车厢里相向的乘客搭话。列车到站、队伍移动
  // 或注意到玩家时立即让路。始终由通勤路线掌管身体位置。
  function passengerConversations(dt){
    const people=transit.people;
    for(const n of people){
      if(n.meeting){npcTalk(n,dt);continue;}
      if(!n.canChat || n.socialCd || n.attention || n.activity || n.persona.oblivious)continue;
      const p=commuters.people[n.railId];
      for(const o of people){
        if(n===o || !o.canChat || o.meeting || o.socialCd || o.attention || o.activity ||
            o.persona.oblivious || !sameSpace(n,o))continue;
        const q=commuters.people[o.railId];
        const x=o.x-n.x,y=o.y-n.y,d=Math.hypot(x,y);
        if(d<26 || d>81)continue;
        if(n.railCar){
          if(x*Math.cos(n.ang)+y*Math.sin(n.ang)<d*.3 || x*Math.cos(o.ang)+y*Math.sin(o.ang)>-d*.3)continue;
          if(cabin.limit(p.localX,p.localZ,q.localX-p.localX,q.localZ-p.localZ,
              o.seatMix?1.13:1.5,n.seatMix?1.13:1.5)<.99)continue;
        }else if(!p.flow || p.flow!==q.flow || d>46)continue;
        npcBeginMeeting(n,o,2.7+(n.seed%9)*.12);
        npcTalk(n,dt);
        break;
      }
    }
  }
  function tickPassenger(p,dt,visible){
    const n=p.actor;
    if(BAYFALL.update(p,dt))return;
    // 上下车的交互都以脚迈过门槛为界，走出过道时仍属于原车厢。
    n.railCar=p.st?p.departing:p.car;n.railStation=n.railCar?null:p.st;n.deckY=p.y;
    n.x=p.x*TILE;n.y=p.z*TILE;
    n.railCanSee=visible && reachable(active,n);
    n.seatMix=p.sit;
    const seat=active?.priority;
    n.sideEye=seat&&p.car===seat.car&&p.sit>.5&&Math.abs(p.localX-seat.x)<1.27?
      Math.max(0,seat.until-time):0;
    if(n.sideEye&&!seat.spoken){
      seat.spoken=true;
      n.bubble={txt:'这位……呃……您坐。',life:2.2,max:2.2};
      if(typeof TideSpeech!=='undefined')TideSpeech.npc(n,n.bubble.txt,'chat');
    }
    n.grade=p.grade;
    n.surge=p.car?p.surge*Math.cos(p.yaw-p.car.rotation.y):0;
    n.brace=p.brace;
    // 门框位于车厢中心线外约一米，接近时收臂、屈膝，跨过去再直起身。
    n.aisle=!!p.car || p.stage==='alighting';
    n.doorway=clamp(Math.min((p.threshold-.14)/.48,(1.83-p.threshold)/.5),0,1);
    // 运动速度取自步行路线或相对车厢的位移。车速不应让座位上的人奔跑。
    n.walkSpeed=p.pace*TILE;n.vx=Math.sin(p.yaw)*n.walkSpeed;n.vy=Math.cos(p.yaw)*n.walkSpeed;
    if(!n.placed){n.ang=Math.PI/2-p.yaw;n.placed=true;}
    if(p.brace && dt<=0)alignHandhold(n,p);
    if(dt<=0)return;
    if(n.state!=='walk' || n.railCanSee || n.meeting || n.bubble || n.noticeCd || n.reactCd || n.culpritT>0 || n.fear>0 ||
        n.alarm || n.attention || n.gazeOffset || n.listening || n.seenT || n.evidence)npcTickEmotion(n,dt);
    const d=n.railCanSee?Math.hypot(n.x-rat.x,n.y-rat.y):Infinity;
    const free=n.state!=='slip' && n.state!=='downed' && !active?.entering;
    if(n.railCanSee || n.seesRat || n.familiar || n.evidence)npcObserve(n,d,dt,free && d<244 && passengerSight(active,p));
    if(n.alarm)npcAlarm(n,dt);
    if(free && d<23 && rat.dashT>0 && !(rat.smashCool>0)){
      rat.smashCool=.4;rat.dashT=0;
      npcKnockDown(n,Math.atan2(n.y-rat.y,n.x-rat.x));
    }else if(free && d<19 && n.carries && n.stolen<=0 && Math.hypot(rat.vx,rat.vy)>120){
      if(npcSteal(n)){n.stolen=6;witness(n);}
    }else if(n.state==='walk' && n.railCanSee && !active.entering){
      npcReactToRat(n,d,dt);
    }else if(n.state==='notice' && n.t>n.noticeTime)npcAfterNotice(n);
    else if(n.state==='rage' && n.seesRat && d<24 && n.kickCd<=0)npcKickRat(n);
    else if(n.state==='slip' || n.state==='downed'){
      const key=n.state==='slip'?'slipT':'downT';
      n[key]-=dt;
      if(n[key]<=0){n.state='flee';n.t=0;n.fear=.9;}
    }else if(n.state!=='walk' && n.t>(n.state==='curious'?3.1:n.state==='rage'?3:1.65)){
      n.state='walk';n.t=0;n.noticeCd=2.2;
    }
    if(free && visible && !p.sit && p.stage!=='boarding' && transit.poops.length && n.state!=='downed'){
      npcSlipCheck(n,dt,transit.poops);
      if(n.state==='slip')announce();
      if(n.state==='slip' && p.st)BAYFALL.begin(p,lineOf(p.st));
    }
    passengerActivity(n,p);
    n.canChat=!['late','rush'].includes(n.routine.id) && n.railCanSee && n.state==='walk' && !n.fear && !n.seesRat && !n.alarm &&
      !n.listening && p.idleTime>1 && (p.stage==='waiting' || p.stage==='riding' && !active.train?.stop);
    let face=Math.PI/2-p.yaw;
    if(!n.seatMix && !n.doorway && n.walkSpeed<9 && n.attention &&
        (n.meeting && !n.aisle || d<155 && (n.listening || n.state==='notice' || n.state==='curious' || n.state==='rage'))){
      const delta=n.lookAngle-face;
      face=p.brace?face+clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-.43,.43):n.lookAngle;
    }
    n.ang+=Math.atan2(Math.sin(face-n.ang),Math.cos(face-n.ang))*(1-Math.exp(-dt*10));
    if(p.brace)alignHandhold(n,p);
  }
  function alignHandhold(n,p){
    // 按本帧更新后的朝向反算扶杆位置，转弯和回头时手掌都能留在原处。
    const a=Math.PI/2-n.ang-p.car.rotation.y,dx=poleU-p.localX,dz=-poleV-p.localZ;
    n.poleX=dx*Math.cos(a)-dz*Math.sin(a);
    n.poleZ=dx*Math.sin(a)+dz*Math.cos(a);
  }
  function createCrowd(){
    const geo=typeof CL3!=='undefined' && CL3.peopleGeometry?.();
    if(!geo)return;
    const crowd=BAYCOMMUTERS.create({city,trains,stops,service,sideOf,pos,stairPoint,
      spacing,platformY,stairV,start,end,dwell,headway,poops:transit.poops});
    const group=new THREE.Group(),meshes={},mat=new THREE.Matrix4();
    const head=body.clone();head.vertexColors=true;head.onBeforeCompile=body.onBeforeCompile;
    for(const name of ['torso','hair','head','leg','thigh','arm','bag']){
      const count=crowd.people.length*(['leg','thigh','arm'].includes(name)?2:1);
      const mesh=new THREE.InstancedMesh(geo[name]||cube,name==='head'?head:body,count);
      mesh.frustumCulled=false;mesh.name='metro:'+name;mesh.count=0;group.add(mesh);meshes[name]=mesh;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    }
    root.add(group);
    const rot=new THREE.Matrix4(),scale=new THREE.Vector3();
    function step(name,x,y,z,yaw,s,col,swing=0,h=s,d=s){
      const mesh=meshes[name],i=mesh.count++;
      mat.makeRotationY(yaw);
      if(swing)mat.multiply(rot.makeRotationX(swing));
      mat.scale(scale.set(s,h,d));mat.setPosition(x,y,z);
      mesh.setMatrixAt(i,mat);mesh.setColorAt(i,color(col));
    }
    const farLeft={},farRight={};
    function person(p){
      const {id,x,z,sit}=p,n=p.actor;
      const lying=n.dead || n.state==='slip' || n.state==='downed' || n.state==='poopBuried' || n.state==='poopFaint';
      const bag=n.carries && !lying;
      const yaw=Math.PI/2-n.ang;
      const swing=Math.cos(p.phase-.19)*.41*(n.stepWeight||0);
      const {shirt:c,pants,scale:s,hair,skin}=p.actor.look;
      const hip=RIGHUMAN.gaitPose(farLeft,farRight,p.phase,n.stepLength||.54,n.runMix||0,
        n.stepWeight||0,p.grade,0);
      const y=p.y+(.47-.86*s)*sit+(hip-.832)*s*(1-sit)+.003*Math.sin(time*1.8+id);
      step('torso',x,y,z,yaw,s,c);
      const glance=n.ang-n.lookAngle;
      const look=yaw+(n.attention?clamp(Math.atan2(Math.sin(glance),Math.cos(glance)),-.9,.9):
        Math.sin(time*(.84+.04*(id%5))+id)*(.3-.22*p.walk));
      step('head',x,y,z,look,s,skin);
      step('hair',x,y+.01,z,look,s,hair);
      const co=Math.cos(yaw),si=Math.sin(yaw);
      for(const sign of [-1,1]){
        const r=sign*s,hipX=x+co*.093*r,hipZ=z-si*.093*r;
        const foot=sign<0?farLeft:farRight;
        const bend=foot.thigh*(1-sit)-1.47*sit,forward=-.407*s*Math.sin(bend),drop=.407*s*Math.cos(bend);
        step('thigh',hipX+si*forward*.5,y+.86*s-drop*.5,hipZ+co*forward*.5,yaw,.15*s,pants,bend,.44*s,.17*s);
        const shin=(foot.thigh+foot.knee+.18*foot.ankle)*(1-sit)+.14*sit;
        step('leg',hipX+si*forward,y+.86*s-drop,hipZ+co*forward,yaw,s,pants,shin,.53*s,s);
        step('arm',x+co*.224*r,y+1.335*s,z-si*.224*r,yaw,s,c,bag&&sign<0?-.34:-sign*swing*.75-.47*sit);
      }
      if(bag)step('bag',x-co*.28+si*.21,y+.69*s,z+si*.28+co*.21,yaw,.23,'#e7b569',0,.26,.18);
    }
    return {...crowd,group,meshes,person};
  }
  // 动作、寻路和交互照常计算。等镜头完成贴墙/车厢校正后再提交远景实例。
  const farPeople=[],crowdBound=new THREE.Sphere(new THREE.Vector3(),1.52);
  function renderCrowd(view){
    if(!commuters)return;
    const {group,meshes,person}=commuters;
    for(const m of Object.values(meshes))m.count=0;
    for(const p of farPeople){
      crowdBound.center.set(p.x,p.y+.95,p.z);
      if(view.intersectsSphere(crowdBound))person(p);
    }
    group.visible=meshes.torso.count>0;
    for(const m of Object.values(meshes)){
      if(m.count>0 || m._hadInstances){
        m.instanceMatrix.needsUpdate=true;
        if(m.instanceColor)m.instanceColor.needsUpdate=true;
      }
      m._hadInstances=m.count>0;
    }
  }
  function updateCrowd(dt){
    farPeople.length=0;
    const previous=nearPerson;
    nearPerson=null;transit.people.length=0;
    if(!commuters)commuters=createCrowd();
    if(!commuters)return;
    const {people}=commuters;
    commuters.update(dt);
    moveBelongings(dt);
    let nearest=1.31;
    const x=rat.x/TILE,z=rat.y/TILE;
    for(const p of people){
      if(p.gone){p.visible=false;p.detail=false;continue;}
      const dx=x-p.x,dz=z-p.z,d2=dx*dx+dz*dz;
      p.visible=p.car?(!p.car.userData?.derailed && p.car.visible && d2<210*210):
        (!p.st || p.st._near) && (p.y>=-2 || (active?.y??1)<1) && d2<185*185 && ((active && d2<42*42) || d2<24*24 || CL3.inView(p.x,p.z,4.5,p.y));
      const n=p.actor;
      if(!p.visible && !n.railFall && n.state==='walk' && !n.meeting && !n.bubble &&
         !n.alarm && !n.seesRat && !n.evidence && !(n.fear>0) && !n.attention && !n.noticeCd && !n.reactCd){
        n.railCar=p.st?p.departing:p.car;n.railStation=n.railCar?null:p.st;
        n.deckY=p.y;n.x=p.x*TILE;n.y=p.z*TILE;n.railCanSee=false;n.seatMix=p.sit;
        p.detail=false;
        continue;
      }
      tickPassenger(p,dt,p.visible);
      // 同一帧只用一个模型。近景和地面 NPC 使用同一套服装、骨架和动作。
      const h=(active?.y??0)-p.y;
      p.detail=!!(p.visible && !G.inBuilding && d2+h*h<(n.railFall?32*32:p.detail?15*15:12*12));
      if(!p.detail && n.meeting)npcEndMeeting(n);
      if(!p.visible)continue;
      if(p.detail)transit.people.push(n);
      else farPeople.push(p);
      if(!n.railCanSee || n.reactCd>0 || d2>1.31**2 || n.state==='downed' || n.state==='slip')continue;
      const d=Math.sqrt(d2)-(previous===n ? .1 : 0);
      if(d<nearest){nearest=d;nearPerson=n;}
    }
    if(dt>0)passengerConversations(dt);
    if(typeof EventNPCs!=='undefined'&&EventNPCs.syncRail)EventNPCs.syncRail(dt,transit.people);
  }
  const supplies=new Map();
  // 只在玩家按键时上座。保留过道内的落脚点，按移动键先下座再走原来的碰撞路径。
  function prioritySeat(s){
    if(s.mode!=='train'||s.entering||s.train.disabled)return null;
    if(s.priority)return s.priority;
    const car=currentCar(s),u=s.along-nearestGate(s.along),k=Math.sign(u);
    if(!car||Math.abs(Math.abs(u)-seatU-.708)>.46||s.cross*k<.045)return null;
    const slot='seat:'+k+':'+k;
    if(car.fittings[slot]?.broken)return null;
    return {car,slot,x:k*(seatU+.708),z:k*.71,until:time+2.5};
  }
  function islandSeat(s){
    if(!s.st.island||s.mode!=='platform'||Math.abs(s.v)>1.4||rat.jumpY>.05)return;
    return islandSeats.find(u=>Math.abs(s.u-u)<1.15&&!s.st.seats.get(u)?.broken);
  }
  function leaveSeat(s){
    const {u,v}=s.bench;
    s.bench=null;s.u=u;s.v=v;
    place(pos(s.st,u,v,platformY));
  }
  function restOnSeat(s,dt){
    const seat=s.bench;
    if(s.st.seats.get(seat.at)?.broken){leaveSeat(s);return;}
    seat.t=Math.min(1,seat.t+dt/.29);
    const k=seat.t*seat.t*(3-2*seat.t),side=Math.sign(seat.v)||1;
    s.u=seat.u+k*(clamp(seat.u,seat.at-.66,seat.at+.66)-seat.u);
    s.v=seat.v+k*(side*.055-seat.v);
    seat.lift=.46*k+.246*Math.sin(Math.PI*k);
    const q=pos(s.st,s.u,s.v,platformY+seat.lift);
    rat.ang=Math.atan2(q.dx*side,-q.dz*side);
    place(q);
  }
  function amenity(s){
    if(s.mode==='hall' && !s.st.vending?.broken && s.u<s.st.hallLeft+2.46 && Math.abs(s.v-3.76)<1.13)return 'vend';
    if(s.mode==='platform'&&s.st.island){
      if(islandSeat(s)!=null)return 'bench';
      return '';
    }
    if(s.mode==='platform' && Math.abs(s.v)>4.5){
      for(const u of [-16,-9])if(Math.abs(s.u-u)<1.33 && !s.st.seats.get(u*s.dir)?.broken)return 'bench';
    }
    return '';
  }
  const elevatedTrain=t=>!!(t&&!t.disabled&&!t.line?.underground&&(t.cars?.[1]?.position?.y??0)>=.2);
  // 走到高架地铁车头最前方可触发第三人称列车观赏视角；驶入地下隧道自动退出。
  function scenicFront(s){
    if(s.mode!=='train'||s.entering||!elevatedTrain(s.train))return null;
    const t=s.train,front=t.dir||1,car=t.cars[front>0?0:2];
    if(!car)return null;
    if(s.scenic)return {car,front,active:true};
    if(s.along*front<7.8)return null;
    return {car,front,active:false};
  }
  function toggleScenic(s,spot){
    if(s.scenic){
      s.scenic=null;
      sfx.click();
      return;
    }
    s.priority=null;
    stopMoving();
    const front=spot.front;
    const dirAngle=(s.tangent||0)+(front>0?0:Math.PI);
    rat.ang=dirAngle;
    if(typeof C3!=='undefined'){
      // 切到车头右前方 3/4 英雄视角，方便俯瞰高架列车与城海天际线，且支持鼠标拖拽自由环绕
      C3.yaw=Math.atan2(Math.cos(dirAngle),Math.sin(dirAngle))+.56;
      C3.pitch=.26;
    }
    s.scenic={entered:time};
    placeInCar(s);
    sfx.click();
    if(typeof UI3!=='undefined'&&UI3.toast){
      UI3.toast('拖动旋转镜头 · 滚轮缩放 · 按 E / Esc / 移动退出','info',4);
    }
  }
  // 车门只供步行通行，交互键留给电梯、乘客和站内设施。
  function target(){
    const s=active;
    if(!s || s.mode==='choose' || s.entering)return null;
    const action=(label,p,r,h)=>({kind:'railAction',ref:s,x:p.x*TILE,y:p.z*TILE,label,
      anchor:{x:p.x,z:p.z,base:p.y,r,h}});
    if(s.bayOrigin&&s.mode==='lift')return null;
    const atSeat=s.bench?.at??islandSeat(s);
    if(atSeat!=null)return action(s.bench?'起身':'坐下歇脚',pos(s.st,atSeat,0,platformY),.86,.66);
    const bay=bayTarget(s);
    if(bay)return action(bay.label,bay.p,.72,2.42);
    const scenic=scenicFront(s);
    if(scenic){
      const anchor=localPoint.set(scenic.front*3.32,1.48,0).applyQuaternion(scenic.car.quaternion).add(scenic.car.position);
      return action(scenic.active?'退出看风景':'看看风景',anchor,.45,.45);
    }
    const seat=prioritySeat(s);
    if(seat){
      const anchor=localPoint.set(seat.x,1.09,seat.z).applyQuaternion(seat.car.quaternion).add(seat.car.position);
      return action(s.priority?'离开爱心专座':'坐上爱心专座',anchor,.35,.27);
    }
    const mEvt=typeof DistrictPlay!=='undefined'&&DistrictPlay.metroOffer&&DistrictPlay.metroOffer();
    if(mEvt)return mEvt;
    if(s.mode==='lobby' && interior(s)){
      const hub=hubOf(s.st),cab=cabins.get(hub.id);
      if(ready(cab,s.level) && cab.levels[s.level].id)
        return action('电梯选层',{...city.entryPoint(hub,0,0),y:s.y},.52,1.35);
    }
    if(inConcourse(s)){
      const p=marina.facility(rat.x/TILE,rat.y/TILE);
      if(p){
        if(!p.food)return action('坐下歇脚',p,.46,.73);
        if(!(supplies.get(p.key)>time))return action(p.food==='milk'?'取牛奶':'取奶酪',p,.48,1.08);
      }
      if(s.a>1.34 && s.a<2.68 && Math.abs(s.b)<1.08 && !ready(cabins.get(s.st.id),s.level))
        return action('呼叫电梯',{...city.entryPoint(s.st,1.49,.91),y:s.y},.16,1.21);
      return null;
    }
    const passenger=passengerTarget();
    if(passenger && passengerKey(s,nearPerson))return passenger;
    const at=amenity(s);
    if(at==='vend' && !(supplies.get(s.st.hubId)>time)){
      const p=pos(s.st,s.st.hallLeft+.48,3.77,0);
      p.y=s.st.hallHeight;
      return action('取牛奶',p,.68,2.26);
    }
    if(at==='bench')return action('坐下歇脚',pos(s.st,s.u< -12?-16:-9,s.dir*6.03,platformY),.88,.72);
    return passenger;
  }
  function refresh(s){
    const p=inConcourse(s)?marina.facility(rat.x/TILE,rat.y/TILE):null;
    const at=p?(p.food?'vend':'bench'):amenity(s);
    if(!at)return false;
    if(at==='vend'){
      const key=p?.key||s.st.hubId,food=p?.food||'milk';
      if(supplies.get(key)>time){UI3.toast('正在补货');return true;}
      supplies.set(key,time+45);
      eatIngredient(food,CFG.eatGain);
      UI3.toast(food==='milk'?'拿到牛奶':'拿到奶酪','good');
      sfx.eat();
    }else{
      rat.tired=Math.max(0,rat.tired-.55);
      sfx.click();
    }
    rat.stamina=CFG.staminaMax;
    return true;
  }
  function interact(fromCard=false){
    const s=active;
    if(!s)return false;
    if(G3.catchState())return true;
    if(s.bayOrigin&&s.mode==='lift')return true;
    if(s.bench){leaveSeat(s);sfx.click();return true;}
    const at=islandSeat(s);
    if(at!=null&&!fromCard){
      stopMoving();s.bench={at,u:s.u,v:s.v,t:0,lift:0};
      refresh(s);UI3.toast('坐下歇脚 · 体力已恢复');return true;
    }
    if(fromCard){passengerAction(s);return true;}
    const bay=bayTarget(s);
    if(bay){useBay(s,bay);return true;}
    const scenic=scenicFront(s);
    if(scenic){toggleScenic(s,scenic);return true;}
    if(s.scenic){s.scenic=null;sfx.click();return true;}
    const seat=prioritySeat(s);
    if(seat){
      s.priority=s.priority?null:seat;
      stopMoving();placeInCar(s);sfx.click();
      return true;
    }
    if(typeof DistrictPlay!=='undefined'&&DistrictPlay.metroUse&&DistrictPlay.metroUse())return true;
    if(s.mode==='choose'){choose(s.options[s.index].key);return true;}
    if(s.mode==='lobby'){
      if(inConcourse(s) && (refresh(s) || s.a< -1 || s.a>2.68 || Math.abs(s.b)>1.08))return true;
      requestLift(s);
    }
    else if(!passengerKey(s,nearPerson) || !passengerAction(s))refresh(s);
    return true;
  }
  // 站厅和两侧站台各有独立坐标。楼梯、转角也要分层，防止隔层接上追踪。
  function catZone(s=active){
    if(!s)return null;
    const {st,mode,dir}=s;
    const zone={st,mode,y:s.y,car:currentCar(s),train:s.train||null,lift:liftAt(s),
      onTrack:mode==='track' || mode==='trackSteps',crossing:s.entering};
    if(mode==='track'){
      const line=s.track;
      return {...zone,key:line,u:s.mileage,v:s.offset,aisle:s.offset,point(u,v){
        const flare=BAYTRACK.spread(line,u);
        if(Math.abs(v)>trackEdge+flare || flare===3.6&&Math.abs(v)<3.79 || u<2 || u>line.drawEnd-(line.underground?2:0))return null;
        const p=line.at(u,v);
        p.y+=BAYTRACK.footing(v,flare);
        return p;
      }};
    }
    if(mode!=='hall' && mode!=='platform'){
      zone.key=st.id+':'+mode+':'+s.level+(mode==='lobby'?'':':'+dir);
      if(inConcourse(s) && !zone.lift){
        zone.u=s.a;zone.v=s.b;
        zone.point=(a,b)=>{
          if(!inVestibule(s,a,b) || Math.abs(a)<1.43 && Math.abs(b)<1.4)return null;
          const p=city.entryPoint(st,a,b);
          if(marina.space.blocked(p.x,p.z,.247,.45))return null;
          return {...p,y:marina.height(p.z)};
        };
      }
      return zone;
    }
    const hall=mode==='hall';
    const catBlocked=(u,v)=>st.platformSpace.blocked(u,v,.247,.45);
    zone.trailBlocked=!hall && Math.abs(s.u)>=start && Math.abs(s.u)<end && catBlocked(s.u,s.v);
    return {...zone,key:st.id+':'+(hall?'hall':dir),u:s.u,v:s.v,hall,aisle:hall?0:dir*(st.island?2.18:4.2),point(u,v){
      if(hall){
        if(u<st.hallLeft+.55 || u>st.hallRight || Math.abs(v)>7.24)return null;
        if(st.hallSpace.blocked(u,v,.27,.45))return null;
        const p=pos(st,u,v,0);p.y=st.hallHeight;return p;
      }
      const w=v*dir;
      if(st.island)return Math.abs(u)>platformEnd||Math.abs(v)>3.31||catBlocked(u,v)?null:pos(st,u,v,platformY);
      const outer=TIDE_STATION_LINK.apron;
      if(Math.abs(u)>platformEnd || w<platformEdge || w>outer || catBlocked(u,v) ||
        BAYTRACK.serviceU(u)!=null && w<3.87)return null;
      return pos(st,u,v,platformY);
    }};
  }
  // 失去目标后等轿门打开，先对准门中央，再沿本层实际开门方向走到前室。
  function catLiftExit(cab){
    if(cab===bayCab){
      const {st,mode}=cab.levels[cab.level];
      return [.78,1.52,2.02].map(a=>({...city.entryPoint(cab.hub,a,0),y:cab.y,mode,
        u:st.bayU-(st.underground?0:a),v:st.underground?a:0,
        key:st.id+':'+(mode==='hall'?'hall':1),lift:a<1.4?cab:null}));
    }
    const st=levels.get(cab.levels[cab.level].id)||cab.hub;
    const face=cab.faces[cab.level];
    return [.78,1.52,1.98].map(a=>({
      ...city.entryPoint(cab.hub,face*a,0),y:cab.y,mode:'lobby',
      u:face*a,v:0,
      key:st.id+':lobby:'+cab.level,lift:a<1.4?cab:null
    }));
  }
  function nearDrain(){
    if(!active)return false;
    const door=TideSewer.railDoor,pt=lines.get(door.line).at(door.s);
    return Math.hypot(rat.x/TILE-pt.x,rat.y/TILE-pt.z)<48;
  }
  function fromDrain(along,offset){
    const door=TideSewer.railDoor,st=levels.get(door.station);
    if(active || !st || Math.abs(along)>door.half-.17)return false;
    const track=lineOf(st);
    active={st,track,mode:'track',mileage:door.s+along,offset:-offset,
      level:hubFloor(hubOf(st),st.id),preferred:st.lineId};
    previousView=null;
    place(BAYTRACK.walk(active,0,0,0));
    return true;
  }

  // 轨道和站台分别按身体半径留边。腾空跨边时切换局部坐标，保留脚底世界高度。
  function jumpToPlatform(s,p,dx,dz){
    const island=s.st.island,across=(dz*p.dx-dx*p.dz)*s.offset;
    if(s.mode!=='track'||Math.abs(s.u)>platformEnd||!(rat.jumpY>0))return;
    if(island?Math.abs(s.offset)>3.83||across>=0:Math.abs(s.offset)<trackEdge||across<=0)return;
    const v=s.dir*(island?3.34:platformEdge),q=pos(s.st,s.u,v,platformY);
    if(p.y+rat.jumpY<q.y || BAYTRACK.trainAt(p.x,p.z,p.y,HERO3.active.body.waist,true))return;
    rat.jumpY+=p.y-q.y;
    s.mode='platform';s.v=v;s.grace=time+.23;
    s.level=hubFloor(hubOf(s.st),s.st.id);
    place(q);
  }

  function stationMove(s,dx,dz){
    const st=s.st,p=lineOf(st).at(st.s+s.u);
    const du=dx*p.dx+dz*p.dz,dv=dz*p.dx-dx*p.dz;
    const lane=stringer-beamWidth/2-HERO3.active.body.waist-.004;
    let u=s.u+du,v=s.v+dv;
    if(s.mode==='trackSteps'){place(BAYTRACK.stair(s,du,dv));return;}
    if(s.mode==='hall'){
      if(st.island&&walkBayPassage(s,dx,dz))return;
      u=clamp(u,st.hallLeft+(st.island?0:.55),st.hallRight);
      v=clamp(v,-7.24,st.id==='central-b'?7.39:7.24);
      const q=st.hallSpace.clip(u,v,rat.ang-Math.atan2(p.dz,p.dx));
      u=q.x;v=q.z;
      if(v*st.side>=6.86 && dv*st.side>0 && BAYENTRY.layout(city,st).fromHall(u)){
        const hub=hubOf(st),q=pos(st,u,v,0),local=city.entryLocal(hub,q.x,q.z);
        s.level=hubFloor(hub,st.id);
        lobby(s,local.a,local.b);s.u=u;s.v=v;
        place({...q,y:st.hallHeight});
        signal(hub,s.level);return;
      }
      if((st.island?u<=st.hallLeft&&du<0:u>=start&&du>0) && Math.abs(Math.abs(v)-(st.island?0:stairV))<=lane){
        s.dir=Math.sign(v)||1;s.mode='stairs';
      }
    }else if(s.mode==='stairs'){
      v=st.island?clamp(v,-lane,lane):s.dir*clamp(v*s.dir,stairV-lane,stairV+lane);
      if(st.island?u>=st.hallLeft:u<=start)s.mode='hall';
      else if(st.island?u<=-end:u>=end)s.mode='platform';
    }else if(s.mode==='platform'&&st.island){
      u=clamp(u,-platformEnd,platformEnd);
      if(Math.abs(v)>.05)s.dir=Math.sign(v);
      if(Math.abs(v)>3.37 && time>(s.grace||0) && Math.abs(u-nearestGate(u))<.68){
        const info=arrival(st,s.dir);
        if(info.open&&info.remaining>1.1){crossDoor(s,info.train,u,6.32-Math.abs(v));return;}
      }
      if(Math.abs(v)>3.37&&dv*s.dir>0){
        const line=lineOf(st),offset=s.dir*3.81;
        const h=BAYTRACK.footing(offset,BAYTRACK.spread(line,st.s+u)),q=pos(st,u,offset,h);
        if(!BAYTRACK.trainAt(q.x,q.z,q.y,HERO3.active.body.waist,true)){
          rat.jumpY+=platformY-h;
          s.mode='track';s.track=s.line=line;s.mileage=st.s+u;s.u=u;s.offset=s.v=offset;
          place(q);return;
        }
      }
      if(s.u<=-end&&u>-end&&Math.abs(v)<=lane)s.mode='stairs';
      else{
        const q=st.platformSpace.clip(u,clamp(v,-3.37,3.37),rat.ang-Math.atan2(p.dz,p.dx));
        u=q.x;v=q.z;
      }
    }else if(s.mode==='platform'){
      u=clamp(u,-platformEnd,platformEnd);
      const w=v*s.dir;
      if(BAYTRACK.serviceU(u)!=null && w<3.87){
        s.u=u;s.mode='trackSteps';place(BAYTRACK.stair(s,0,dv));return;
      }
      if(w<platformEdge && time>(s.grace||0) && Math.abs(u-nearestGate(u))<.68){
        const info=arrival(st,s.dir);
        if(info.open && info.remaining>1.10){
          crossDoor(s,info.train,u,w);return;
        }
      }
      if(w<platformEdge && dv*s.dir<0 && rat.jumpY>.02){
        const q=pos(st,u,s.dir*trackEdge,BAYTRACK.footing(trackEdge));
        if(!BAYTRACK.trainAt(q.x,q.z,q.y,HERO3.active.body.waist,true)){
          rat.jumpY+=platformY-BAYTRACK.footing(trackEdge);
          s.mode='track';s.track=s.line=lineOf(st);s.mileage=st.s+u;s.u=u;
          s.offset=s.v=s.dir*trackEdge;
          place(q);return;
        }
      }
      const link=s.dir>0 && st.terminalLink;
      const {apron,clear}=TIDE_STATION_LINK;
      const atThreshold=link && w>apron &&
        (Math.abs(u)<=clear || s.v>apron && Math.abs(s.u)<=clear+.001);
      if(atThreshold)u=clamp(u,-clear,clear);
      const outer=atThreshold?link.end-(terminalOpen(link.centre+u)?0:.39):apron;
      v=s.dir*clamp(w,platformEdge,outer);
      // 只从梯脚迎面跨过第一级才上楼。站台层的净空由踏板、斜梁和立柱决定。
      if(s.u>=end && u<end && Math.abs(w-stairV)<=lane){
        s.mode='stairs';
      }else{
        const angle=Math.hypot(rat.vx,rat.vy)>18?Math.atan2(dv,du):rat.ang-Math.atan2(p.dz,p.dx);
        const q=st.platformSpace.clip(u,v,angle);
        u=q.x;v=q.z;
        if(atThreshold){
          u=clamp(u,-clear,clear);v=Math.min(v,outer);
          if(v>=link.end-.001 && dv>0){
            if(toTerminal(s,u))return;
            v=link.end-.21;
          }
        }
      }
    }
    s.u=u;s.v=v;
    let q=pos(st,u,v,platformY);
    if(s.mode==='hall')q.y=st.hallHeight;
    else if(s.mode==='stairs')q=stairPoint(st,u,v);
    place(q);
  }
  const onSteps=mode=>mode==='flight' || mode==='stairs' || mode==='trackSteps';
  function move(r,dt){
    if(!active&&G.inBuilding?.id==='xinwancheng'&&[0,6].includes(G.inBuilding.level)){
      if(!enterBayPassage(r,dt))return false;
    }
    if(!active){
      if(TideSewer.active())return false;
      if(reentry>time || r.bayTunnel || G.inBuilding&&!bayLobby() || G.floor!==0 || r.deck || !hubs.size)return false;
      for(const st of hubs.values()){
        if(Math.abs(r.x/TILE-st.shaft.x)<6 && Math.abs(r.y/TILE-st.shaft.z)<6 && stepInside(st,r))break;
      }
      if(!active)return false;
    }
    if(active.bench){
      if(Math.hypot(r.vx,r.vy)<1&&!r.jumpY&&!(r.jumpVy>0))return true;
      leaveSeat(active);
    }
    if(active.mode==='lift' || active.mode==='choose'){stopMoving();return true;}
    const stride=Math.min(.078,CONTACT3.mouse.snout*.87);
    const scale=onSteps(active.mode) && !r.spray && !r.pushed ? CFG.stairSpeedScale : 1;
    const n=Math.max(1,Math.ceil(Math.max(Math.hypot(r.vx,r.vy)*scale/TILE,4.3)*dt/stride));
    for(let i=0;active && i<n;i++){
      const s=active,step=dt/n*(onSteps(s.mode)?scale:1);
      const dx=r.vx*step/TILE,dz=r.vy*step/TILE;
      if(s.mode==='track'){
        // 海角站南侧直线段沿 +Z，东侧为负横向。只有对准小洞才能越过道床。
        const door=TideSewer.railDoor;
        if(s.track.id===door.line && dx>0 && s.offset-dx<=-door.edge &&
           Math.abs(s.mileage+dz-door.s)<=door.half-.17 && TideSewer.fromTrack()){
          const p=s.track.at(s.mileage+dz,s.offset-dx);
          p.y+=BAYTRACK.footing(s.offset-dx);
          place(p);
          active=null;previousView=null;nearPerson=null;reentry=time+.18;
          return true;
        }
        const tp=BAYTRACK.walk(s,dx,dz,dt/n);
        place(tp);
        if(BAYTRACK.gapAt(s.track,s.mileage)){
          active=null;reentry=time+.35;nearPerson=null;stopMoving();
          if(tp.y>.35&&!G.fall)G.fall={height:tp.y,speed:0};
          return true;
        }
        jumpToPlatform(s,tp,dx,dz);
      }
      else if(s.mode==='train')carMove(s,dx,dz,dt/n);
      else if(s.mode==='lobby' || s.mode==='flight')entryMove(s,dx,dz);
      else stationMove(s,dx,dz);
    }
    return true;
  }
  function animateTrip(dt){
    const s=active;
    if(s.bench){restOnSeat(s,dt);return;}
    if(s.mode==='lift'&&s.bayOrigin){
      // Keep the exact world footprint, heading and camera throughout travel.
      s.y=bayCab.y;
      if(!ready(bayCab,bayCab.goal))return;
      const {st,mode,badge,label}=bayCab.levels[bayCab.level];
      const {a,b}=city.entryLocal(bayCab.hub,rat.x/TILE,rat.y/TILE);
      Object.assign(s,{st,mode,level:hubFloor(hubOf(st),st.id),line:lineOf(st),preferred:st.lineId,
        u:st.bayU-(st.underground?b:a),v:st.underground?a:-b,dir:1});
      delete s.bayOrigin;nearPerson=null;sfx.click();
      UI3.toast(badge+' '+label+' · 已到达');return;
    }
    if(s.mode==='lift'){
      const hub=hubOf(s.st),cab=cabins.get(hub.id);
      // 保留轿厢内的落脚位置，只有真实的轿底标高在变化。
      place({...city.entryPoint(hub,s.a,s.b),y:cab.y});
      if(ready(cab,cab.goal))reachLevel(s,cab.level);
    }else if(s.mode==='track'&&BAYTRACK.gapAt(s.track,s.mileage)){
      const tp=s.track.at(s.mileage,s.offset);
      const h=tp.y+BAYTRACK.footing(s.offset);
      rat.x=tp.x*TILE;rat.y=tp.z*TILE;
      active=null;reentry=time+.35;nearPerson=null;stopMoving();
      if(h>.35&&!G.fall)G.fall={height:h,speed:0};
    }else if(s.mode==='train'){
      if(s.train.disabled){
        // 脱轨车辆已交由事故模拟接管，不能让角色继续绑定随后会被回收的车厢。
        leaveOnTrack(s);
        if(active?.mode==='track'&&BAYTRACK.gapAt(active.track,active.mileage)){
          const tp=active.track.at(active.mileage,active.offset);
          const h=tp.y+BAYTRACK.footing(active.offset);
          active=null;reentry=time+.35;nearPerson=null;stopMoving();
          if(h>.35&&!G.fall)G.fall={height:h,speed:0};
        }
        if(G.pursuit && rat.inv<=0)ratDies('train');
      }else placeInCar(s);
    }
  }

  // 在同一个第三人称镜头里进站、上下楼和乘车。只改变镜头臂长和俯角，
  // 不换观察层，不跳去驾驶室。轿厢与车厢的位移原样传给相机。
  function contactFrame(root){
    const s=active;
    if(!s)return null;
    if(inConcourse(s))return {space:marina.space,u:root?.x??rat.x/TILE,v:root?.z??rat.y/TILE,c:1,s:0,y:s.y,lift:0};
    const train=s.mode==='train';
    const space=train?cabin:s.mode==='hall'?s.st.hallSpace:s.mode==='platform'?s.st.platformSpace:null;
    if(!space)return null;
    const a=train?null:lineOf(s.st).at(s.st.s+s.u);
    const c=train?Math.cos(s.tangent):a.dx,si=train?Math.sin(s.tangent):a.dz;
    const dx=root?root.x-rat.x/TILE:0,dz=root?root.z-rat.y/TILE:0;
    const u0=train?(s.priority?nearestGate(s.along)+s.priority.x:s.along):s.u;
    const v0=train?(s.priority?s.priority.z:s.cross):s.v;
    return {space,u:u0+dx*c+dz*si,v:v0+dz*c-dx*si,c,s:si,y:s.y,lift:train&&s.priority?.504:s.bench?.lift||0};
  }
  function camera(cam,dt){
    if(!cam)return;
    const s=active,now=cam.position;
    if(!s){
      if(previousView){
        const out=previousView;
        out.time+=dt;
        const t=clamp(out.time/.23,0,1);
        now.lerp(out.pos,(1-t)**2);
        cam.quaternion.slerp(out.q,(1-t)**2);
        if(t>=1)previousView=null;
      }
      return;
    }
    const fx=Math.sin(C3.yaw),fz=Math.cos(C3.yaw);
    const x=rat.x/TILE,z=rat.y/TILE,hub=hubOf(s.st);
    const flight=s.mode==='flight',stair=flight||s.mode==='stairs';
    const concourse=inConcourse(s);
    const landing=flight || s.mode==='lobby' && (!concourse || Math.abs(s.a)<2 && s.b> -1.75 && s.b<8.4);
    let rise=0,range=stair?clamp(C3.dist*.53,1.25,2.05):2.51;
    const pitch=stair?clamp(C3.pitch+.17,.55,1.05):clamp(C3.pitch,.22,.87);
    const near=(a,v,low,high)=>{
      if(v>1e-4)range=Math.min(range,(high-a)/v);
      if(v<-1e-4)range=Math.min(range,(low-a)/v);
    };
    if(s.mode==='train'&&s.scenic){
      const t=s.train;
      if(!elevatedTrain(t)){
        s.scenic=null;
        if(typeof UI3!=='undefined'&&UI3.toast)UI3.toast('列车驶入地下隧道，已返回车厢视角','info',3);
      }else{
        const front=t.dir||1,midCar=t.cars[1],leadCar=t.cars[front>0?0:2]||midCar;
        const focusX=midCar.position.x*.62+leadCar.position.x*.38;
        const focusY=midCar.position.y*.62+leadCar.position.y*.38+1.65;
        const focusZ=midCar.position.z*.62+leadCar.position.z*.38;
        const dist=clamp(9.5+(C3.dist||3.2)*2.8,11.5,28);
        const spitch=clamp(C3.pitch??.26,-.08,.92);
        const horiz=dist*Math.cos(spitch),vert=dist*Math.sin(spitch)+1.5;
        const tx=focusX+fx*horiz,ty=focusY+vert,tz=focusZ+fz*horiz;
        if(!previousView){
          previousView={pos:now.clone(),q:cam.quaternion.clone(),range:dist,height:vert,time:0};
        }
        const view=previousView;
        s.scenic.blend=dt>0?Math.min(1,(s.scenic.blend||0)+dt*3.2):1;
        const b=s.scenic.blend,smooth=b*b*(3-2*b);
        if(smooth<1){
          const startX=x+fx*1.2,startY=s.y+.95,startZ=z+fz*1.2;
          now.set(startX+(tx-startX)*smooth,startY+(ty-startY)*smooth,startZ+(tz-startZ)*smooth);
        }else{
          now.set(tx,ty,tz);
        }
        cam.lookAt(focusX,focusY,focusZ);
        view.scenic=true;
        view.pos.copy(now);view.q.copy(cam.quaternion);view.time=0;
        return;
      }
    }
    if(previousView)previousView.scenic=false;
    if(s.mode==='train'){
      const c=Math.cos(s.tangent),d=Math.sin(s.tangent),t=s.train;
      const n=fz*c-fx*d;
      const along=s.priority?nearestGate(s.along)+s.priority.x:s.along;
      const cross=s.priority?s.priority.z:s.cross;
      range=1.65;
      near(along,fx*c+fz*d,-10.38,10.38);
      const intoDoor=!s.priority && t.open && n*sideOf(t)>0 && Math.abs(along-nearestGate(along))<.54;
      if(!intoDoor)near(cross,n,-.896,.896);
    }else if(s.mode==='track'||s.mode==='trackSteps'){
      const onSteps=s.mode==='trackSteps';
      const p=onSteps?pos(s.st,s.u,s.v,0):s.track.at(s.mileage);
      const dv=fz*p.dx-fx*p.dz;
      const v=onSteps?s.v:s.offset;
      const clear=(p.y<0?3.32:5.26)+(onSteps?0:BAYTRACK.spread(s.track,s.mileage));
      if(onSteps)near(v,dv,-7.46,7.46);
      else near(v,dv,-clear,clear);
    }else if(s.bayOrigin){
      const {a,b}=city.entryLocal(bayCab.hub,x,z);
      near(a,-fx,-1.13,1.13);near(b,-fz,-1.12,1.12);
    }else if(s.mode==='lift'||s.mode==='choose'||s.mode==='lobby'||s.mode==='flight'){
      const f=hub.facing,da=f.x*fx+f.z*fz,db=(f.x*fz-f.z*fx)*hub.stairSide;
      if(s.mode==='lift'||s.mode==='choose'){
        near(s.a,da,-1.13,1.13);near(s.b,db,-1.12,1.12);
      }else{
        // 平层和楼梯口共用视线。第一阶两侧可以看进梯段，不能隔着扶手或轿厢拍摄。
        const {bottom,turn,outer}=BAYENTRY;
        for(let t=.055;t<=range;t+=.055){
          const a=s.a+da*t,b=s.b+db*t;
          // 帆影汇北翼允许从梯井背面绕行，也可隔着敞开的边界望进商场。
          if(concourse && z+fz*t>=marina.z && Math.abs(x+fx*t-marina.x)<marina.clear && marina.open())continue;
          if(b>=bottom-.065 && Math.abs(a)<1.46 && (!concourse||b<=outer+.18)){
            const to=s.level+Math.sign(a);
            if(b>outer-.18 || b<turn+.13 && Math.abs(a)<.145 || !flight && !hub.accessLevels[to]){
              range=t-.043;break;
            }
            if(!flight && b>bottom){
              const grade=.5*(hub.accessLevels[to].y-hub.accessLevels[s.level].y)/(turn-bottom);
              rise=Math.max(rise,grade*(b-bottom));
            }
          }else if(flight?Math.abs(a)>1.39 || b<1.60:!inVestibule(s,a,b)){
            range=t-.043;break;
          }
        }
        if(flight){
          near(s.a,da,-1.39,1.39);
          near(s.b,db,1.60,outer-.18);
          const span=clamp(s.b+db*range,bottom,turn)-clamp(s.b,bottom,turn);
          rise=Math.max(0,span*s.grade);
        }
      }
    }else{
      const aim=lineOf(s.st).at(s.st.s+s.u);
      const du=fx*aim.dx+fz*aim.dz,dv=fz*aim.dx-fx*aim.dz;
      if(s.mode==='hall'){
        const aisle=s.st.id==='central-b'&&s.u>13&&Math.abs(rat.x/TILE-newBayMarketSteps.x)<1.65;
        const door=s.st.id==='central'&&Math.abs(rat.x/TILE-newBayTree.x)<1.8;
        near(s.u,du,s.st.hallLeft+.18,aisle?s.st.hallRight+9:s.st.hallRight+.31);
        near(s.v,dv,aisle?s.st.x-newBayMarketSteps.x-1.42:-7.55,aisle?s.st.x-newBayMarketSteps.x+1.42:door?10:7.55);
      }else if(s.mode==='platform'){
        const link=s.dir>0 && s.st.terminalLink;
        const splay=link && (s.v>7.54 || dv>.01 && Math.abs(s.u+du*(7.54-s.v)/dv)<1.44);
        if(s.st.island)near(s.v,dv,-3.52,3.52);
        else near(s.dir*s.v,s.dir*dv,2.54,splay?link.end-.07:7.54);
      }else{
        if(s.st.island)near(s.v,dv,-1.2,1.2);
        else near(s.v*s.dir,dv*s.dir,4.9,7.38);
      }
    }
    const arm=clamp(range,landing?.055:.18,2.56);
    const hero=HERO3.active,origin=hero.body.height*.79;
    const frame=contactFrame();
    const seatLift=frame?.lift||0;
    let desired=stair?clamp(.39+arm*Math.tan(pitch),1.34,1.85):
      .39+clamp(Math.max(.65,arm)*Math.tan(pitch),landing?.69:.38,1.49);
    if(s.mode==='train')desired=Math.min(desired,1.92-seatLift);
    // 先按未平滑的理想臂长求确定性碰撞目标，再做阻尼，避免角落/座椅上射线斜率随收近回弹抽搐。
    let targetRange=arm,targetHeight=desired,targetAim=hero.eye+.145;
    let frameDu=0,frameDv=0,framePad=.061;
    if(frame){
      const {c,s:sn,u,v,space}=frame;
      frameDu=fx*c+fz*sn;frameDv=fz*c-fx*sn;
      // 在长椅或低踏板下收低视点。镜头起点的余量不能超过头顶的净空。
      if(!seatLift && space.blocked(u,v,hero.body.waist,Math.max(.49,targetAim))){
        targetHeight=hero.body.height+.032;targetAim=hero.body.height*.56;
      }
      framePad=s.mode==='platform'?Math.min(.061,hero.body.height*.19):.061;
      const originS=origin+seatLift,dx=frameDu*targetRange,dz=frameDv*targetRange;
      let f=space.limit(u,v,dx,dz,targetHeight+seatLift,originS,framePad);
      // 楼梯底部优先降低镜头再缩短跟随距离，避免钻进梯下或转身时镜头贴到后脑。
      if(s.mode==='platform' && f<1){
        const reach=space.limit(u,v,dx,dz,originS,originS,framePad);
        if(reach>f+.025){
          let low=origin,high=targetHeight;
          for(let i=0;i<6;i++){
            const mid=(low+high)/2;
            if(space.limit(u,v,dx*reach,dz*reach,mid+seatLift,originS,framePad)<.999)high=mid;
            else low=mid;
          }
          f=reach;targetHeight=low;
        }else targetHeight=origin+(targetHeight-origin)*f;
        targetAim=Math.min(targetAim,targetHeight*.85);
      }else if(f<1)targetHeight=origin+(targetHeight-origin)*f;
      targetRange=Math.max(.055,Math.min(arm,targetRange*f));
    }
    if(landing){
      // 回望上坡时给最近的踏步前缘留净空。贴墙、折返时让角色留在取景中心。
      targetHeight=Math.max(targetHeight,.76+rise,1.04);
      targetAim=hero.body.height*.72;
    }
    if(!previousView){
      previousView={pos:now.clone(),q:cam.quaternion.clone(),range:clamp(Math.hypot(now.x-x,now.z-z),.2,3),
        height:clamp(now.y-s.y,.42,2.16),aim:targetAim,time:0};
    }
    const view=previousView;
    const kIn=1-Math.exp(-28*dt),kOut=1-Math.exp(-14*dt);
    view.range=clamp(view.range+(targetRange-view.range)*(targetRange<view.range?kIn:kOut),.055,stair||landing?arm:arm+.22);
    view.height+=(targetHeight-view.height)*(targetHeight<view.height?kIn:kOut);
    const curAim=view.aim??targetAim;
    view.aim=curAim+(targetAim-curAim)*(targetAim<curAim?kIn:kOut);
    let renderRange=Math.min(arm,view.range),elevation=view.height,aim=view.aim;
    // 末帧只保护渲染位姿不穿墙，不回写 view.range，避免形成反馈震荡。
    if(frame){
      const {u,v,space}=frame;
      const originS=origin+seatLift;
      const safe=space.limit(u,v,frameDu*renderRange,frameDv*renderRange,elevation+seatLift,originS,framePad);
      if(safe<1){
        renderRange=Math.max(.055,renderRange*safe);
        elevation=origin+(elevation-origin)*safe;
      }
    }
    const base=flight?s.plane:s.y;
    if(landing){
      elevation=Math.max(elevation,.76+rise,1.04);
      aim=hero.body.height*.72;
    }
    now.set(x+fx*renderRange,base+elevation,z+fz*renderRange);
    const ahead=landing?Math.min(.29,renderRange*.17):stair?Math.min(.34,.09+renderRange*.18):.48;
    cam.lookAt(x-fx*ahead,base+aim,z-fz*ahead);
    view.pos.copy(now);view.q.copy(cam.quaternion);view.time=0;
  }

  // 多目的地电梯只在玩家操作时显示选层菜单。
  Object.assign(Tide,{selectRail:choose,railState:()=>active});
  function renderHUD(){
    if(!hud)return;
    const s=active;
    if(s?.mode!=='choose' || G.over || G3.paused || CITYUI.isOpen()){
      hud.hidden=true;lastHud='';return;
    }
    const key=s.st.id+':'+s.level+':'+s.index;
    if(lastHud===key)return;
    lastHud=key;
    hud.innerHTML='<div class="crl-title"><strong>'+s.st.name+'</strong><span>电梯选层</span></div>'+
      s.options.map((v,i)=>'<button class="crl-eta'+(i===s.index?' crl-on':'')+'" data-key="'+v.key+
        '" style="--rail:'+(v.line?.color||amber)+'"><b>'+(v.to?.marina?'3F':v.line?.code||v.badge||'出')+'</b><span>'+v.label+
        '</span><strong>'+(i===s.index?'E 确认':'')+'</strong></button>').join('')+
      '<div class="crl-hint">W / S 选择　·　Esc 返回</div>';
    hud.hidden=false;
  }
  function reset(newRun){
    if(typeof METRO_CATS!=='undefined')METRO_CATS.clear();
    previewMarina(false);
    active=null;reentry=0;previousView=null;
    if(newRun){
      for(let i=stationRestores.length-1;i>=0;i--)stationRestores[i]();
      stationRestores.length=0;
      for(const st of stops){st._ruined=false;st._brokenBearings?.clear();}
      for(const hub of hubs.values()){hub._entryRuined=false;hub._entryBrokenBearings?.clear();}
      announcement=0;
      supplies.clear();time=0;lastBoard=-1;
      transit.foods.length=transit.poops.length=0;
      commuters?.reset();
      BAYTRACK.reset();
      bayCab?.reset();
      for(const cab of cabins.values())cab.reset();
      for(const t of trains){t.clock=0;t.disabled=false;t.slide=null;t.justReset=true;}
    }
    farPeople.length=transit.people.length=0;nearPerson=null;if(commuters)commuters.group.visible=false;
    if(hud)hud.hidden=true;
    lastHud='';
  }
  function build(env){
    ({root,cube,body,luminous,pt,box,segment,post,panel,solid,color,railContact,captureStation}=env);
    city=env.city;
    cabinBody=env.carFinish;
    BAYTRACK.build(env);
    initStops(city);
    marina=typeof TIDE_MARINA_STATION!=='undefined'?TIDE_MARINA_STATION.build(env,hubs.get('marina')):null;
    for(const hub of hubs.values())cabins.set(hub.id,BAYENTRY.build(hub,env));
    buildBayCab(env);
    makeTrains();
    stops.forEach(station);
    hud=document.createElement('section');hud.id='bayrail-hud';hud.hidden=true;
    hud.className='crl-choose';hud.setAttribute('aria-label','电梯选层');
    hud.addEventListener('pointerdown',e=>e.stopPropagation());
    hud.addEventListener('click',e=>{
      const button=e.target.closest('button');
      if(button){e.stopPropagation();choose(+button.dataset.key);}
    });
    document.body.appendChild(hud);
    update(0,{player:{x:0,z:0},paused:true});
  }
  function update(dt,state){
    const elapsed=state.paused || (typeof G3!=='undefined' && G3.paused) || !G.running || G.over ? 0 : clamp(dt||0,0,.15);
    time+=elapsed;
    if(!root)return;
    if(bayCab){
      const {x,z}=bayCab.hub.shaft;
      bayCab.tick(elapsed,!!active?.bayOrigin||Math.hypot(state.player.x-x,state.player.z-z)<80);
    }
    for(const cab of cabins.values()){
      const near=Math.hypot(state.player.x-cab.hub.shaft.x,state.player.z-cab.hub.shaft.z)<68;
      cab.tick(elapsed,near);
      if(!near && cab.level!==cab.ground)cab.go(cab.ground);
    }
    for(const t of trains){
      if(t.disabled)continue;
      t.prevS=t.leg && !t.justReset?t.s:NaN;
      t.justReset=false;
      const run=BAYTRACK.runningTime(t,elapsed);
      t.clock+=run;
      advance(t,state.player);
      if(elapsed)t.speed*=run/elapsed;
    }
    BAYTRACK.update(time,active,trains,elapsed);
    if(active && elapsed)animateTrip(elapsed);
    // 奇遇逻辑先于列车运行，镜头投影前用本帧车厢姿态重新定位推车和交互点。
    if(active?.mode==='train' && typeof DistrictPlay!=='undefined')DistrictPlay.syncMetroCar();
    const camPos=typeof R3!=='undefined'&&R3.camera?R3.camera.position:state.player;
    const under=(active?.y??1)<1;
    for(const st of stops){
      const dp=(state.player.x-st.x)**2+(state.player.z-st.z)**2;
      const dc=(camPos.x-st.x)**2+(camPos.z-st.z)**2;
      const inStationView=dp<58*58 || (typeof CL3!=='undefined' && CL3.inView(st.x,st.z,38,st.hallHeight||8));
      const isActiveSt=!!(active && (active.st===st || active.st?.hubId===st.hubId));
      st._near=!!(isActiveSt ||
        (inStationView && (dp<135*135 || dc<155*155) && (!st.underground || under)));
      st._farVis=st._near && !isActiveSt && dp>45*45 && dc>45*45;
      const shellVis=!!(state.wave || dp<225*225 || dc<225*225);
      if(st.terminalLink?.group)st.terminalLink.group.visible=shellVis;
      if(st.marinaInterior)st.marinaInterior.visible=shellVis;
    }
    updateCrowd(elapsed);
    if(elapsed && G.pursuit && !G.over){
      const struck=(active?.mode==='track' || active?.mode==='trackSteps') && (rat.inv<=0 || G3.catchState()) &&
        BAYTRACK.trainAt(rat.x/TILE,rat.y/TILE,active.y,HERO3.active.body.waist);
      METRO_CATS.retreat(elapsed,catLiftExit);
      TRANSIT_CATS.hitTrain();
      if(struck)ratDies('train');
    }
    TIDE_STATION_LINK.sync();
    const northHall=!!active && inConcourse(active);
    const marinaNear=!!(!marina || state.wave ||
      (state.player.x-marina.x)**2+(state.player.z-marina.z)**2<228*228 ||
      (camPos.x-marina.x)**2+(camPos.z-marina.z)**2<228*228);
    marina?.sync(northHall,marinaNear);
    previewMarina(northHall && marinaBridgeOpen());
    updateBoards();renderHUD();
  }
  function state(){
    const s=active;
    const r={time,mode:s?s.mode:'street',headway,dwell,people:farPeople.length+transit.people.length,near:nearPerson?.name||null};
    if(s){
      Object.assign(r,{station:s.st.name,id:s.st.id,hub:s.st.hubId,line:s.train?.line.id||(s.mode==='platform' && service(s.st,s.dir)?.line.id)||s.line?.id||s.st.lineId,
        u:s.u,v:s.v,y:s.y,dir:s.dir,a:s.a,b:s.b,level:s.level,along:s.along,cross:s.cross});
      if(s.bayOrigin||s.st.island&&['hall','platform'].includes(s.mode)){
        r.transfer={level:bayCab.level,goal:bayCab.goal,phase:bayCab.phase,open:bayCab.open,inside:bayInside(s),y:bayCab.y};
        if(s.bayOrigin)r.lift=r.transfer;
      }else if(['lobby','flight','lift','choose'].includes(s.mode)){
        const c=cabins.get(s.st.hubId);
        r.lift={level:c.level,phase:c.phase,open:c.open,inside:interior(s)};
      }
      if(s.mode==='choose'){r.options=s.options.map(o=>o.key);r.selected=s.options[s.index].key;}
      if(s.mode==='train')Object.assign(r,{stop:s.train.stop?.name||null,open:s.train.open,remaining:s.train.left,next:s.train.next.name,eta:s.train.eta,priority:!!s.priority,scenic:!!s.scenic});
      if(s.mode==='track'){
        const a=BAYTRACK.status(s);
        Object.assign(r,{mileage:s.mileage,offset:s.offset,piles:a.piles,chance:a.chance,slipping:a.slipping,halted:a.halted,line:a.line.id});
      }
      if(s.mode==='platform'){
        const a=arrival(s.st,s.dir);
        Object.assign(r,{open:a.open,halted:!!a.blocked,eta:a.eta,atDoor:atDoor(s),remaining:a.remaining});
      }
    }
    return r;
  }
  function nearLights(add){
    const s=active;
    if(!s)return;
    if(s.mode==='train')return; // Ceiling lights travel with each carriage.
    if(!s.st||s.st._ruined)return;
    const st=s.st;
    if(s.bayOrigin||bayInside(s)){
      add('central-transfer',bayCab.hub.shaft.x,bayCab.y+2.19,bayCab.hub.shaft.z,0xffecd3,1.1,3.6);
      return;
    }
    if(s.mode==='flight'||s.mode==='lobby'){
      const hub=hubOf(st),cab=cabins.get(hub.id);
      if(!cab||hub._entryRuined)return;
      for(const b of [0,BAYENTRY.bottom,BAYENTRY.turn]){
        const p=city.entryPoint(hub,0,b);
        const y=s.mode==='flight'&&b===BAYENTRY.turn?
          (cab.levels[s.level].y+cab.levels[s.other].y)/2:cab.levels[s.level].y;
        lamp(0,b,{x:p.x,y,z:p.z});
      }
      return;
    }
    if(!['platform','stairs','hall'].includes(s.mode))return;
    const side=s.v<0?-1:1;
    function lamp(u,v,p){
      add(st.id+':'+s.mode+':'+u+':'+v,p.x,p.y+2.18,p.z,0xe4f4ff,.92,7.8);
    }
    if(s.mode==='stairs'){
      const a=st.island?st.hallLeft:start,b=st.island?-end:end,d=st.island?0:side*stairV;
      for(const u of [a,(a+b)/2,b])lamp(u,d,stairPoint(st,u,d));
    }
  }

  // Outside surfaces (including the street deck) cannot be seen through
  // closed car doors. Keep the moving car in world space during that pass.
  function rideFrame(){
    return active?.bayOrigin&&active.mode==='lift'&&bayCab.phase==='travel'?bayCab.frame:null;
  }
  return {rideFrame,resting:()=>active?.bench?.t===1,newBayTimes,carFloorPoint,nearLights,build,update,reset,nearby,enter,move,interact,keydown,camera,state,departure,catZone,contactFrame,cabinHit,active:()=>!!active,
    registerStationPier,onStationBearingBroken,onEntryBearingBroken,collapseStation,collapseHubEntry,
    stationStatus:id=>{
      const st=stops.find(s=>s.id===id)||levels.get(id),hub=hubs.get(id)||st&&hubOf(st);
      return {ruined:!!st?._ruined,entryRuined:!!hub?._entryRuined,
        bearings:st?._bearings?.length||0,brokenBearings:st?._brokenBearings?.size||0,
        entryBearings:hub?._entryBearings?.length||0,entryBroken:hub?._entryBrokenBearings?.size||0};
    },
    fromDrain,nearDrain,fromTerminal,terminalOpen,marinaBridge,marinaBridgeOpen,
    renderCrowd,actors:()=>transit,target,dropFood,sameSpace,witness,
    stationSpot:(u,v)=>{
      const s=active;
      if(!s||!s.st)return null;
      const l=lineOf(s.st);
      if(!l)return null;
      const p=l.at(s.st.s+u,v);
      return {x:p.x,z:p.z,y:p.y+(s.mode==='platform'?platformY:s.st.hallHeight),dx:p.dx,dz:p.dz};
    },
    passengers:()=>commuters?.people.map(p=>({id:p.id,stage:p.stage,car:p.car?.name||null,
      x:p.x,y:p.y,z:p.z,yaw:p.yaw,sit:p.sit,visible:p.visible,detail:p.detail,state:p.actor.state,routine:p.actor.routine?.id,activity:p.actor.activity,name:p.actor.name,carry:p.actor.carries}))||[],
    onTrack:()=>active?.mode==='track',
    canDrop:()=>!!active,drop,
    height:()=>active?active.y:null,trains:()=>trains.filter(t=>!t.disabled).map(t=>({line:t.line.id,s:t.s,dir:t.dir,side:t.leg.side,
      stop:t.stop?.id||null,next:t.next.id,open:t.open,eta:t.eta,halted:BAYTRACK.hold(t.line),
      slipping:!!t.slide,speed:t.speed}))};
})();
