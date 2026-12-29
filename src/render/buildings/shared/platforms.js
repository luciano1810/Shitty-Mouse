// 只装配实体站台。共轨的第二个停靠点复用同一套构件和碰撞空间。
function buildStationPlatforms(env,serviceInfo){
  const {city,root,pt,box,segment,post,panel,railContact,captureStation}=env;
  const {marina,bayCab,board,pendingPiers,onStationBearingBroken,stationFault,stairPoint,
    pos,ink,service,ready,number,routeTitle,lineNames,stationCode}=serviceInfo;
  const {parts,buildTerminalLink,localSpace}=serviceInfo;
  const {stops,lines,hubOf,lineOf,levelFor}=city.stationIndex;
  const {islandSeats,platformY,start,end,stairV,stringer,beamWidth}=RailSection.station;
  const {spacing}=RailSection.profile;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const steel='#9e9c92',mint='#9bdfbb',amber='#f4c776';
  // The station gate owns a single instance. Local X follows the lane.
  // Keep the contact box and the emitted reader strip separate from the
  // three projected meshes so a damaged reader vanishes as one unit.
  function gateModel(){
    const mat=SURFACE3.apply(new THREE.MeshStandardMaterial({vertexColors:true}),'mixedProp',true);
    const lods=[135,37,0].map((pixels,i)=>{
      const list=[];
      function part(g,c,x,y,z,kind='metal',rz=0){
        RIG.addPart(list,g,c,x,y,z,0,0,rz);
        list.at(-1).finish=SURFACE3.codes[kind];
      }
      function plate(c,x,y,z,w,h,d,kind,rz){
        part(new THREE.BoxGeometry(w,h,d),c,x,y,z,kind,rz);
      }
      const frame=0x344650,body=0xbfc5c1,top=0x36484e,bronze=0xa57647;
      if(i===2){
        plate(body,0,.49,0,1.34,.98,.307);
        plate(frame,0,1.016,0,1.37,.104,.31);
      }else{
        const sides=i?8:16;
        part(FORM3.loft('y',[[.043,.622,.123],[.097,.659,.142],[.878,.679,.152],
          [.986,.689,.157],[1.012,.661,.146]],sides,.26),body,0,0,0);
        part(FORM3.loft('y',[[.965,.691,.159],[1.032,.69,.159],[1.068,.647,.143]],sides,.24),
          top,0,0,0,'rubber');
        plate(frame,0,.045,0,1.265,.09,.268);
        for(const s of [-1,1]){
          plate(frame,s*.654,.536,0,.064,.743,.183);
          plate(0x18323e,s*.486,1.071,0,.226,.024,.204,'glass');
          plate(0x165450,0,.657,s*.15,.394,.488,.012,'metal');
          if(i)continue;
          // Recessed optical sensors and the lock on the lower service hatch.
          plate(0x18252d,s*.681,.688,0,.019,.123,.133,'glass');
          plate(0x478883,s*.692,.704,0,.007,.047,.087,'glass');
          plate(bronze,s*.674,.127,0,.017,.045,.097);
          for(const a of [-1,1]){
            plate(0x273035,a*.343,.73,s*.148,.113,.087,.012,'glass');
            plate(0x5c696d,a*.251,.521,s*.151,.013,.781,.008);
            plate(0x7cabb1,a*.343,.734,s*.155,.049,.027,.008,'glass');
          }
          for(let j=0;j<4;j++)plate(0x535e57,0,.191+j*.035,s*.147,.266,.013,.011);
          for(const j of [-1,1])plate(0xbadeba,j*.053,.643+j*.065,s*.158,
            .135,.033,.008,'metal',.72);
        }
        if(!i){
          plate(0xd2ad68,0,1.071,0,.658,.013,.017);
          plate(0x131f26,.47,1.085,0,.126,.008,.132,'glass');
          for(let j=0;j<3;j++)plate(0x79bfc1,.434+j*.041,1.091,0,.013,.004,.093,'glass');
        }
      }
      const geometry=RIG.bake(list);
      geometry.translate(0,-.545,0);geometry.scale(1/1.4,1/1.09,1/.32);geometry.computeBoundingSphere();
      return {pixels,geometry};
    });
    const geometry=lods[0].geometry;geometry.lods=lods;
    return {name:'turnstile',geometry,material:mat,padding:.016};
  }
  // 售货机只烘焙一次。实体、玻璃和灯带共用柜体坐标，按站厅原有接触盒缩放。
  function vendingModel(){
    const solid=[],glass=[],glow=[];
    const kit=RetailModels.kit((mat,geo,c,x,y,z,w,h,d,rx,ry,rz)=>{
      const list=mat==='glass'?glass:mat==='glow'?glow:solid;
      RIG.addPart(list,geo,c,x,y,z,rx,ry,rz,w,h,d);
      if(list===solid){
        const finish=mat==='metal'?'metal':geo.type==='PlaneGeometry'?'matte':'gloss';
        list.at(-1).finish=SURFACE3.codes[finish];
      }
    });
    RetailModels.vending(kit,0x18518d,'station');
    const body=RIG.bake(solid);
    body.computeBoundingBox();
    const center=body.boundingBox.getCenter(new THREE.Vector3());
    const size=body.boundingBox.getSize(new THREE.Vector3());
    const templates=[
      {name:'vending',geometry:body,material:SURFACE3.apply(
        new THREE.MeshStandardMaterial({vertexColors:true,roughness:.56,metalness:.14}),'mixedProp',true)},
      {name:'vendingGlass',geometry:RIG.bake(glass),material:SURFACE3.apply(
        new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.42,
          depthWrite:false,roughness:.17,metalness:.12,side:THREE.DoubleSide}),'glass',true)},
      {name:'vendingLights',geometry:RIG.bake(glow),lamp:true,
        material:new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false})}
    ];
    for(const {geometry} of templates){
      geometry.translate(-center.x,-center.y,-center.z);
      geometry.scale(1/size.x,1/size.y,1/size.z);
    }
    ProfileLevels.attach(body,solid,'fixture');
    return templates;
  }
  const reader=gateModel(),vendor=vendingModel();
  function station(st){
    const v=(u,d,h)=>pos(st,u,d,h);
    const rail=lineOf(st),hub=hubOf(st),p0=rail.at(st.s);
    const decor=StationInterior.theme(hub);
    const {wall:ivory,ink:dark,base:teal}=decor;
    const lamp=env.stationLights(root,st);
    const H=st.hallHeight;
    const {half,lip,wall,wallWidth}=city.railSection;
    const level=(u,d,h)=>{const p=v(u,d,0);p.y=H+h;return p;};
    // 机场站 1 站台与 T1 共墙。只收进靠航站楼的一边，反侧站厅入口和楼梯位置不变。
    const attached=st.id===TIDE_SITE.terminal.station;
    const collapsible=!st.underground && hub!==marina?.hub && !attached;
    st._shellItems=[];st._parts=[];st._bearings=[];st._brokenBearings=new Set();st._ruined=false;
    const shellPanels=parts.asset('stationShell','station');shellPanels.noIndex=true;
    st._shellPanels=shellPanels;
    if(collapsible){
      for(const rec of pendingPiers.get(st.id)||[]){
        st._bearings.push(rec.o);
        st._parts.push(rec.o);
      }
    }
    const design=collapsible&&StationExterior.enabled(city,hub);
    const windows=new Map(),rims=[];
    const useHallBearings=collapsible && (st.atGrade || st._bearings.length<2);
    // 靠墙导向只朝通道一面，避免反读背面的出站箭头。
    const stPanel=(...args)=>{
      if(collapsible && !parts.current())parts.frame(shellPanels,()=>panel(...args));
      else panel(...args);
    };
    // 可修件标注实际检修面。u、v 是设备位置，du、dv 指向同层的站人位置。
    const stPart=(type,fn,equipment=null)=>{
      const o=parts.group(type,fn,'station',equipment?'metro':'street');
      o.stationId=st.id;
      if(equipment)o.stationEquipment=equipment;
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
      return segment(level(u,l,mid),level(u,Math.min(r,hallEdge),mid),t,top-bottom,c,emit);
    };
    const span=(a,b,o,h,w,t,c,emit=false)=>segment(v(a,o,h),v(b,o,h),w,t,c,emit);
    const hallSpan=(a,b,o,h,w,t,c,emit=false)=>{
      const top=overhead(h+t/2),bottom=overhead(h-t/2),mid=(top+bottom)/2;
      return segment(level(a,o,mid),level(b,o,mid),w,top-bottom,c,emit);
    };
    // 站厅从两侧站台上方跨线，楼面下方留出接触网和车顶净空。
    const link=StationEntry.layout(city,st);
    // 骑楼站等偏置入口的折角跨过了原来的站厅端墙。端墙连同柱基一起
    // 退到通道外，楼板随之延伸，保持外侧的连续围护。
    const left=Math.min(-6,link.lo-.88);
    // At the crossing the stairs descend toward decreasing mileage. The
    // opposite end of the hall extends over the platform to the lift.
    const right=st.island?14:start;
    st.hallRight=right;
    // 西关的北翼接绿线端墙，南翼接绿线西沿和红线北沿。栏杆与交接使用同一块楼板的边界。
    const {greenNorth,greenWest,redNorth}=StationEntry.wanxinli;
    const north=st.id==='west-g',red=st.id==='west';
    const exits=st.branches&&StationEntry.jinghu;
    const rear=exits?[[-7.77,exits.stadium.lo],[exits.stadium.hi,7.77]]:
      north?[[-7.77,st.x-greenNorth.x1],[st.x-greenNorth.x0,7.77]]:[[-7.77,7.77]];
    const arcade=north?[greenWest.z0-st.z,greenWest.z1-st.z]:red?[redNorth.x0-st.x,link.hi]:null;
    const approach=(u,side,pad)=>side===st.side && link.cut(u-pad,u+pad);
    st.hallLeft=left;
    const sideEnd=red?Math.min(link.hi,226.74-st.x):north?Math.max(link.hi,arcade[1]):link.hi;
    st.gates=RailSection.fareGates(st,sideEnd);
    // 各层独立的局部接触面，纵向是沿轨道里程，横向是站台偏移。
    const hall=st.hallSpace=localSpace();
    const platform=st.platformSpace=localSpace();
    if(attached)st.terminalLink=buildTerminalLink(root,platform,p0,p0.y+platformY);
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
      for(const [a,b] of rear)hall.box(left,(a+b-floorCut)*.5,.12,b-a-floorCut,0,1.16);
      hall.box(start,0,.14,9.36,0,1.12);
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
        else if(hub!==marina?.hub)hallSpan(i-.03,j+.03,-capCut*.5,4.2,(design?15.5:16.65)-capCut,.25,ivory);
        for(const side of [-1,1]){
          hallSpan(i-.015,j+.015,Math.min(side*7.8,hallEdge-.18),4.06,.22,.35,teal);
          hallSpan(i-.02,j+.02,Math.min(side*7.94,hallEdge-.04),4.13,.055,.066,mint,true);
          lamp(hallSpan(i,j,side*3,4.02,.25,.06,'#ffecc8',true),H,market?.91:1.17,'hall'+side);
        }
      };
      if(collapsible)stPart('stationCanopy',drawHallRoof);
      else drawHallRoof();
      for(const side of [-1,1]){
        // 玻璃内表面在 7.592 m，护墙板和饰带朝站厅收进窗框内侧。
        const parapet=Math.min(side*(design?7.621:7.69),hallEdge-.13);
        // 只在实际开口处断开矮墙、压顶和齐鼠身高的线路色带，不能按格子中心整段推断。
        const rim=(a,b)=>{
          if(b-a<.002)return;
          const drawRim=()=>{
            if(st.island){
              hallSpan(a,b,parapet,2.09,.18,4.18,ivory);
              hallSpan(a,b,parapet-side*.106,.6,.05,1.2,teal);
              hallSpan(a,b,parapet-side*.12,1.23,.06,.05,decor.trim);
              hallSpan(a,b,parapet-side*.14,3.76,.12,.07,'#ffefcd',true);
              return;
            }
            hallSpan(a,b,parapet,.53,.11,1.05,teal);
            hallSpan(a,b,parapet-side*.066,.954,.032,.055,decor.trim);
            hallSpan(a,b,parapet,1.11,.14,.09,ivory);
            hallSpan(a,b,parapet-side*.08,.29,.078,.12,rail.color,true);
          };
          if(design)rims.push({a,b,side,o:stPart('stationWall',drawRim)});
          else if(collapsible)stPart('stationWall',drawRim);
          else drawRim();
        };
        if(exits&&side===-1&&i<exits.music.hi&&j>exits.music.lo){
          rim(i,Math.min(j,exits.music.lo));rim(Math.max(i,exits.music.hi),j);
        }else if(office!==null&&side===1&&i<office+1.8&&j>office-1.8){
          rim(i,office-1.8);rim(office+1.8,j);
        }else if(arcade&&side===st.side&&i<arcade[1]&&j>arcade[0]){
          rim(i,Math.min(j,arcade[0]));rim(Math.max(i,arcade[1]),j);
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
      for(const [a,b] of rear)cross(left,a,b,.58,.12,1.15,teal);
      cross(right,-4.68,4.68,.56,.14,1.12,teal);
      cross(right,-4.68,4.68,1.068,.153,.054,decor.trim);
    }
    // 分格铺装和导盲带从电梯延续到两侧下行楼梯，顶灯沿通道布置。
    for(let u=Math.ceil(left);u<right;u+=1.5){
      cross(u,-7.69,7.69,.003,.016,.006,'#948d83');
    }
    for(let d=-7.5;d<=Math.min(7.5,hallEdge);d+=1.5)hallSpan(left,right,d,.003,.018,.006,'#948d83');
    for(const sg of [-1,1]){
      lamp(hallSpan(left,right,sg*6.02,3.96,.21,.08,'#ffeccf',true),H,market?.67:.84);
      for(const u of [left+.45,right-.5]){
        if(approach(u,sg,.22))continue;
        const d=Math.min(sg*7.47,hallEdge-.17),p=level(u,d,0);
        post(p,H,H+overhead(3.92),.31,ivory);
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
            if(design)return;
            span(seg,segEnd,sg*7.79,2.43,.12,1.18,'#645c55');
            span(seg,segEnd,sg*7.83,3.14,.25,.11,rail.color,true);
            for(let j=seg;j<=segEnd;j+=2)span(j-.045,j+.045,sg*7.8,2.24,.17,3.48,ivory);
          });
        }
        if(!design)stPart('stationSign',()=>{
          panel(st.name,stationCode(st),level(0,sg*7.93,2.07),p0.dz,-p0.dx,5,1.54,teal);
        });
      }
    }
    // 大堂入口、通行闸机和两块方向屏。
    const exitU=clamp(st.exitOffset||0,left+1.3,5.1);
    st.exitU=exitU;
    const {center,edge,half:bridgeSide}=StationEntry.passage;
    const rim=st.exitDistance-center;
    // 桥面与转角平台搭接，桥侧栏杆只做到平台的外沿。与站厅贴合的短廊不设横杆。
    if(rim>7.66)cross(exitU,st.side*7.6,st.side*rim,-.141,2.63,.28,'#c9c1b3');
    const guideU=market?exitU+2.29:exitU;
    const bypass=RailSection.gateBypass(st,guideU);
    const guideV=bypass?Math.abs(bypass.v):5.53;
    if(rim>guideV)cross(guideU,st.side*guideV,st.side*rim,.026,.16,.034,'#dbac50',true);
    if(bypass){
      hallSpan(bypass.turn,guideU,bypass.v,.026,.16,.034,'#dbac50',true);
      cross(bypass.turn,bypass.v,bypass.entry,.026,.16,.034,'#dbac50',true);
    }
    if(!link.connected)for(const i of [-1,1]){
      if(red&&i<0)continue;
      const u=exitU+i*bridgeSide,endV=st.side*(st.exitDistance-edge);
      cross(u,st.side*7.67,endV,.52,.12,1.03,steel);
      cross(u,st.side*7.67,endV,1.05,.13,.06,ivory);
      if(H<0){
        // Solid retaining walls above the rail, only below street level.
        cross(u,st.side*7.63,endV,2.087,.112,2.07,ivory);
        cross(u,st.side*7.64,endV,1.54,.125,.16,rail.color);
      }
    }
    if(H<0&&rim>7.65){
      cross(exitU,st.side*7.64,st.side*(rim+.04),2.981,2.683,.188,ivory);
      if(rim>7.71)lamp(cross(exitU,st.side*7.71,st.side*rim,2.878,.22,.035,'#e7ffe4',true),H,.83);
    }
    const transfers=hub.lines.filter(id=>levelFor(hub,id)!==st);
    const liftLabel=transfers.length?'换乘 '+transfers.map(id=>{
      const line=lines.get(id),dest=levelFor(hub,id);
      return line.code+(dest.hallHeight>st.hallHeight?' ↑':' ↓');
    }).join(' / '):'出站  '+(H>0?'↓':'↑');
    const transferNote=hub.id==='marina'?'3F 餐饮  ↓   1F 商场 · 轮渡  ↓':
      transfers.length===1?lines.get(transfers[0]).name+' · 楼梯 / 直梯':
      transfers.length?'楼梯 · 直梯 · 街面出口':'楼梯 · 直梯';
    // 偏置连廊的净开口并不以电梯轴为中心。门牌跟随实际开口，方向屏留在闸机上方。
    const portalU=link.connected&&!market?(link.lo+link.hi)/2:guideU;
    const portal=level(portalU,st.side*7.453,2.492);
    const portalWidth=market?1.94:Math.min(2.43,link.hi-link.lo-.1);
    stPanel(exits?'南口 · 南湾大道':liftLabel,transferNote,portal,st.side*portal.dz,-st.side*portal.dx,
      portalWidth,Math.min(.695,portalWidth*.303),dark,ivory,null,true);
    if(exits){
      hallSpan(left,-.6,-5,.034,.18,.027,exits.stadium.color,true);
      cross(-.6,exits.music.at,-5,.035,.18,.027,exits.music.color,true);
      stPanel('体育场口  ↑','东厅 · 观众环廊',level(left+.09,-5,2.52),p0.dx,p0.dz,3.51,.71,'#8a401e',ivory,null,true);
      stPanel('音乐厅口  ↑','北岸 · 音乐厅西门',level(-.6,-7.63,2.52),-p0.dz,p0.dx,3.18,.71,'#115950',ivory,null,true);
    }
    // 站名位于后墙上沿，中央通道留空，避免在两块方向屏之间再吊一块换乘牌。
    if(!st.island){
      const y=north?3.26:2.738;
      cross(left+.148,-1.952,1.952,y,.087,.947,teal);
      const name=level(left+.17,0,y);
      stPanel(st.name,stationCode(st),name,name.dx,name.dz,3.829,.867,dark,ivory,null,true);
    }
    // 靠站厅后墙设置小卖机。机器前不占导盲带，旁边的通道可通往对侧站台。
    // 开放的北翼留出整条通道，机器背面离接缝至少 1.5 米。
    const vend=st.vendU=left+(north?2.02:.48);
    st.vending=stPart('vending',()=>{
      const u=vend+.027,d=3.77,width=1.5,depth=.966,height=2.26;
      hall.box(u,d,depth,width,0,height);
      // segment 的局部 +Z 是柜门。沿 -v 排列宽边，让柜门朝向 +u 的取货点。
      const a=level(u,d+width/2,height/2),b=level(u,d-width/2,height/2);
      for(const model of vendor)
        segment(a,b,depth,height,model.lamp?rail.color:'#ffffff',!!model.lamp,false,model);
    },{u:vend,v:3.77,du:1.04,dv:0,hall:true});
    // 闸机纵轴平行于行走方向。端栏接回梯口的实体栏板，不封站外换乘、商业通道。
    st.seats=new Map();
    for(const {u,side,posts,width,entry,aisle} of st.gates){
      const dir=st.island?-1:1,back=u+dir*.7;
      const border=(a,v,b,w)=>{
        if(a===b&&v===w)return;
        hall.box((a+b)/2,(v+w)/2,Math.abs(b-a)||.08,Math.abs(w-v)||.08,0,1.04);
        for(const h of [.17,.96])segment(level(a,v,h),level(b,w,h),.08,.08,steel);
        segment(level(a,v,.565),level(b,w,.565),.041,.68,'#577580');
        segment(level(a,v,.78),level(b,w,.78),.05,.05,ivory);
      };
      border(back,posts[0],st.island?left:start,posts[0]);
      const outer=posts.at(-1);
      if(st.island)border(back,outer,left,outer);
      else{
        // 偏侧连桥从闸机外侧绕入公共厅，转角设在楼梯前，给登顶的人留出整段平台。
        const end=aisle?link.stairEnd:back;
        border(back,outer,end,outer);
        border(end,outer,end,side*Math.min(7.69,hallEdge));
      }
      for(const d of posts)stPart('turnstile',()=>{
        hall.box(u,d,1.4,width,0,1.09);
        segment(level(back,d,.545),level(u-dir*.7,d,.545),width,1.09,'#ffffff',false,false,reader);
        for(const s of [-1,1]){
          hallSpan(u-s*.58,u-s*.38,d,1.094,.137,.012,s===dir?mint:amber,true);
          hallSpan(u-s*.506,u-s*.483,d,1.103,.088,.006,ivory,true);
        }
      },{u,v:d,du:-dir*1.18,dv:0,hall:true});
      // 进出方向由闸机灯带和地面箭头指示，留出上方站台导向牌的视线。
      for(let i=1;i<posts.length;i++){
        const d=(posts[i]+posts[i-1])/2,inbound=d===entry;
        const direction=inbound?dir:-dir,tint=inbound?mint:amber;
        const arrow=u-dir*1.26;
        for(const k of [-1,1])segment(level(arrow-direction*.17,d+k*.19,.044),
          level(arrow+direction*.17,d,.044),.069,.02,tint,true);
      }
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
          lamp(span(i,i+1,sign*2.46,4.04,.14,.08,'#ffedc9',true),
            v(i+.5,sign*2.46,platformY).y,1.12,'island'+sign);
          span(i,i+1,sign*7.56,2.2,.22,4.8,ivory);
          span(i,i+1,sign*7.42,1.06,.08,1.93,teal);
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
        for(const u of [-10,12.7]){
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
        },{u,v:0,du:0,dv:.93});
        st.seats.set(u,seat);
      }
      buildBayLanding(st,hall,platform,stPanel);
      // 商场在南侧。牌面只朝来人方向，5F 共用门楣，地下两面分别挂在梯脚和梯顶。
      const passageBoard=(p,w,h,mall,route,stops,color)=>{
        box(p.x,p.y,p.z,w+.04,h+.03,.054,dark);
        if(mall)stPanel('新湾城  ↑',mall,p,0,-1,w,h,jade,ivory,null,true);
        if(route)stPanel(route,stops,p,0,1,w,h,color,ivory,null,true);
      };
      if(market){
        passageBoard(level(right-.16,aisle,2.64),2.92,.6,'B2   海风超市');
        passageBoard({x:newBayMarketSteps.x,y:-4.78,z:newBayMarketSteps.top},2.94,.64,null,
          'B   中央线  ↓','B3  站厅     /     B4  站台','#133b55');
        hallSpan(right-4,right,aisle,.014,.14,.022,brass);
      }else{
        passageBoard({x:newBayTree.x,y:H+2.49,z:224.24},3.4,.62,'5F   运行中心',
          'R   海湾线  ↑','5F  站厅     /     4F  站台','#143f47');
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
      const band=(i,o,y,w,t,c,emit=false)=>span(i-lip,i+1+lip,o*side,y,w,t,c,emit);
      // Beneath the concourse the platform has a slab instead of a canopy.
      // The marina's separate acoustic ceiling already carries its own rows.
      if(hub!==marina?.hub){
        const soffit=hallSpan(left+.08,start-.08,side*4.26,-.47,.22,.08,'#ffefc8',true);
        lamp(soffit,v((left+start)/2,side*4.26,platformY).y,1.26);
      }
      // 两侧站台与轨道同步取样。支撑横梁落在轨道梁上；外侧雨棚与侧墙按 4m 分段可独立爆破。
      for(let chunk=-half;chunk<half;chunk+=4){
        const chunkEnd=Math.min(half,chunk+4);
        const drawOuter=()=>{
          for(let i=chunk;i<chunkEnd;i++){
            if(!sharedWall){
              band(i,7.69,1.18,.17,1.11,teal);
              band(i,7.71,1.78,.15,.09,ivory);
              band(i,7.73,.24,.17,.49,teal);
            }
          }
          if(!sharedWall)span(chunk,chunkEnd,side*7.58,1.658,.044,.039,decor.trim);
        };
        const drawCanopy=()=>{
          for(let i=chunk;i<chunkEnd;i++){
            if(hub!==marina?.hub && (i<left || i>=16)){
              const edge=sharedWall?hallEdge:side===st.side?Math.min(8.105,link.edge(i-lip,i+1+lip)):8.105;
              band(i,(edge+2.295)*.5,4.03,edge-2.295,.24,dark);
              band(i,edge-.095,3.95,.17,.31,teal);
              band(i,edge-.015,3.87,.065,.09,ac,true);
              lamp(band(i,4.26,3.85,.22,.08,'#ffefc8',true),
                v(i+.5,side*4.26,platformY).y,1.08,'canopy'+side);
              if(i%5===-3 || i===17){
                const p=v(i,side*6.88,0);
                post(p,p.y+.59,p.y+4.01,.22,ivory);
                platform.box(i,side*6.88,.22,.22,0,3.35);
                segment(v(i,side*6.88,3.09),v(i,side*2.65,3.91),.14,.17,ivory);
              }
            }else if(hub!==marina?.hub && i>=6){
              band(i,3.65,4.08,2.36,.18,dark);
              lamp(band(i,3.28,3.94,.12,.09,ivory,true),
                v(i+.5,side*3.28,platformY).y,1.03,'aisle'+side);
            }
          }
        };
        if(collapsible){
          if(!sharedWall){
            const o=stPart('stationWall',drawOuter);
            if(design)windows.set(side+','+(chunk+half)/4,o);
          }
          stPart('stationCanopy',drawCanopy);
        }else{
          drawOuter();drawCanopy();
        }
        for(let i=chunk;i<chunkEnd;i++){
          const recess=RailSection.serviceU(i+.5)!=null;
          // 街面的边缘碰撞直接读取站台板，不能把两端外侧的空地圈起来。
          const slab=recess?band(i,(recessEdge+3.83)/2,.255,recessEdge-3.83,.80,'#cdc8bb'):
            band(i,5.18,.255,5.19,.80,'#cdc8bb');
          if(st.atGrade)railContact(slab);
          if(recess){
            band(i,3.92,.683,.12,.047,'#ffba42',true);
          }else{
            band(i,2.78,.68,.24,.038,'#ffc255',true);
            band(i,3.10,.674,.073,.029,'#dfddd0');
          }
          // T1 东墙本身是站台背墙，沿墙只保留踢脚和扶手。门洞处两者同时断开。
          if(sharedWall){
            const cut=TerminalLink.half,back=terminalEdge-.172;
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
      const stairs=RailSection.serviceSteps,halfWidth=stairs.half-.001;
      for(const u of RailSection.recesses){
        for(let j=0;j<RailSection.profile.steps;j++){
          const w=stairs.toe+(j+.5)*(stairs.end-stairs.toe)/RailSection.profile.steps,h=RailSection.stepTop(j+1);
          span(u-halfWidth,u+halfWidth,w*side,h-.083,.278,.166,j%2?'#969283':'#afa99d');
          span(u-halfWidth,u+halfWidth,(w-.115)*side,h+.008,.047,.015,'#fed17b',true);
        }
        for(const k of [-1,1]){
          for(let j=0;j<4;j++)span(u+k*.81-.085,u+k*.81+.085,side*(4.03+j*.11),.681,.113,.043,j%2?dark:amber);
          segment(v(u+k*.32,side*4.38,.68),v(u,side*4.08,.68),.079,.022,amber,true);
        }
        // 黄黑踏鼻和两支地面箭头已标出检修梯，不再在站名牌前方悬挂额外的牌子。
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
          },{u,v:side*(a+b)/2,du:-Math.sign(u)*1.15,dv:0});
        }
      }
      stPart('platformNameSign',()=>{
        const face=rail.at(st.s-12);
        for(const u of [-14.25,-9.75]){
          const p=v(u,side*7.21,0);
          post(p,p.y+platformY,p.y+3.42,.125,steel);
          platform.box(u,side*7.21,.125,.125,0,3.42-platformY);
        }
        const at=v(-12,side*7.128,2.754);
        const tip=t=>pt(at.x+t*at.dx,at.y,at.z+t*at.dz);
        segment(tip(-2.36),tip(2.36),.078,1.079,dark);
        panel(st.name,lineNames(st)+'   ·   '+stationCode(st),v(-12,side*7.105,2.754),
          side*face.dz,-side*face.dx,4.601,.984,dark,ivory,null,true);
      },{u:-14.25,v:side*7.21,du:0,dv:-side*.85});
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
        },{u,v:side*6.03,du:0,dv:-side*.91});
        st.seats.set(u*side,seat);
      }
      // 立式显示屏的支座、横梁与动态屏幕同步损毁。站厅仍可查看停运信息。
      const sign=stPart('platformSign',()=>{
        const p=v(-5.25,side*7.12,0);
        post(p,p.y+platformY,p.y+3.62,.19,steel);
        platform.box(-5.25,side*7.12,.19,.19,0,3.62-platformY);
        segment(v(-5.25,side*7.12,3.58),v(-5.25,side*2.65,3.58),.13,.143,teal);
        segment(v(-5.25,side*7.05,3.07),v(-5.25,side*2.65,3.07),.086,.925,dark);
      },{u:-5.25,v:side*7.12,du:0,dv:-side*.85});
      const face=rail.at(st.s-5.25);
      board(st,dir,v(-5.25,side*4.85,3.07),face.dx,face.dz,4.34,sign);
      // 同一站场的每条实际运营线路有一台独立控制柜。望潮街两线各管一侧。
      if(svc && (side>0 || service(st,1)?.line!==svc.line)){
        const u=3.34,d=side*7.21;
        stPart('platformKiosk',o=>{
          const p=rail.at(st.s+u);
          span(u-.49,u+.49,d,platformY+.737,.594,1.474,'#788c91');
          platform.box(u,d,.98,.594,0,1.474);
          span(u-.404,u+.404,d-side*.30,platformY+.729,.034,1.295,'#344a56');
          span(u-.312,u+.312,d-side*.32,platformY+1.079,.028,.14,ac,true);
          for(let j=0;j<5;j++)span(u-.30,u+.30,d-side*.32,platformY+.24+j*.061,.036,.027,steel);
          panel(svc.line.code+'  站台控制','',v(u,d-side*.321,platformY+.79),side*p.dz,-side*p.dx,.756,.239,dark,ivory,null,true);
          o.beforeBreak=()=>stationFault(svc.line,svc.st);
        },{u,v:d,du:0,dv:-side*.88});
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
        stPanel('换乘直梯',st.underground?'海湾线   4F / 5F':'中央线   B3 / B4',
          level(5.2,0,2.82),p0.dx,p0.dz,3.18,.86,dark);
        for(const d of [-1,1]){
          const rod=level(5.2,d,3.24);
          post(rod,rod.y,H+4.09,.048,steel);
        }
        cross(mid,-1.35,1.35,1.35,.21,2.95,'#dfd8c8');
        for(const k of [-1,1]){
          lamp(hallSpan(-16,left,k*1.27,3.87,.1,.08,'#ffedcb',true),H,market?.68:.86);
          hallSpan(-16,left,k*1.318,.55,.042,.86,'#537274');
        }
        for(const d of [1,-1])stPanel(number(d)+'  '+towards(d),'',
          level(mid+.14,0,1.54+d*.29),p0.dx,p0.dz,2.52,.57,'#153939');
      }else{
        // 站厅每侧只留一块面向闸机的方向屏，线路、站台、去向和倒计时共用同一安装面。
        const gate=st.gates.find(g=>g.side===side),{entry}=gate;
        const {u,d,y,width,height}=StationInterior.display(gate);
        const screen=level(u,d,y);
        const bracket=stPart('stationSign',()=>{
          cross(u,d-width/2-.035,d+width/2+.035,y,.08,height+.069,dark);
          for(const t of [-1,1])post(level(u,d+t*width*.37,0),H+y+height*.5,H+4.06,.043,steel);
          if(!svc)panel('请到 '+number(-dir)+' 站台乘车','',level(u-.026,d,y),-screen.dx,-screen.dz,width,height,dark,ivory,null,true);
        });
        if(svc)board(st,dir,screen,screen.dx,screen.dz,width,bracket,true);
        hallSpan(left+.6,start-1,entry,.014,.18,.026,ac,true);
        segment(level(start-1,entry,.014),level(start-.1,sz,.014),.18,.026,ac,true);
        cross(1.22,side*.36,entry,.013,.19,.026,ac,true);
        cross(12.7,sz-1.83,sz+1.83,1.35,.21,2.95,ivory);
        cross(12.56,sz-1.82,sz+1.82,2.54,.10,.067,ac,true);
        if(st.terminalLink&&side>0)
          stPanel('T1 出发厅','经 1 站台',level(12.52,sz,1.45),-p0.dx,-p0.dz,2.77,.847,dark,ivory,null,true);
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
          beam(1.02,.105,.101,decor.trim);
          // Small recessed optics under the handrail illuminate the treads.
          // No floating overhead lamp when the player changes travel mode.
          if(j%4===2&&railSide===(j%8===2?1:-1)){
            const lens=segment(pt(A.x,A.y+.947,A.z),pt(B.x,B.y+.947,B.z),.081,.021,'#fff4d7',true);
            lamp(lens,Math.min(A.y,B.y),.56);
          }
          if(j%4===0){
            post(A,A.y-.2,A.y+1.04,.075,dark);
            platform.box(a,off,.075,.075,A.y-.2-floorA,A.y+1.04-floorA);
          }
        }
      }
      stPanel('↑ 站厅',hub.id==='marina'?'换乘  /  1F 商场 · 轮渡':hub.lines.length>1?'换乘  ·  出口':'出口',
        v(foot,sz,3.01),Math.sign(foot)*p0.dx,Math.sign(foot)*p0.dz,2.438,.767,dark,ivory,null,true);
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
    if(design)StationExterior.platform(env,hub,st,stPart,pendingPiers.get(st.id)||[],windows,rims);
    // 先装配动态屏和控制柜各自的拆装回调，再绑定同一张维修工单。
    for(const o of st._parts)if(o.stationEquipment){
      const before=o.beforeBreak;
      o.beforeBreak=()=>{
        const restore=before?.();
        const cancel=!st._ruined&&serviceInfo.queueRepair?.(o,st);
        return ()=>{if(cancel)cancel();restore?.();};
      };
    }
    if(hub===marina?.hub)st.marinaInterior=serviceInfo.stationInterior(root,st,rail);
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
      const local=(a,b,w,d,owner,low=0,high=3)=>{
        if(st.underground)space.box(st.bayU-b,a,d,w,low,high,false,owner);
        else space.box(st.bayU-a,-b,w,d,low,high,false,owner);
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
      // 外井壁比轿厢宽。站台与站厅的角色和镜头都先碰到真实的内壁、门框和顶板。
      for(const {a,b,w,d,low,high} of bayCab.walls)local(a,b,w,d,null,low,high);
      local(-1.256,0,.083,2.048);
      // The same gate blocks feet and camera until the car is level and open.
      local(1.34,0,.25,2.12,{get broken(){return ready(bayCab,index);}});
    });
  }
  stops.forEach(station);
}
