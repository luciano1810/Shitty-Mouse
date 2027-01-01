function interiorStairs({Batch,finishBatch}){
  function towerLintel(batch,s,base,height){
    const bottom=2.99,top=height-.15;
    batch.box(0x254855,2*s.lane,top-bottom,.095,s.x,base+(top+bottom)/2,s.front-.055,'metal');
  }
  // 本层和相邻层沿同一条井壁接缝拼接。侧向梯厅在前端，不能用整面墙封住。
  function wellWalls(batch,s,base,h,lining,rear=lining){
    const y=base+h/2;
    for(const sign of [-1,1])batch.box(lining,s.side,h,s.front-s.back,
      s.x+sign*(s.half-s.side/2),y,(s.front+s.back)/2,'rough');
    batch.box(rear,2*s.lane,h,s.side,s.x,y,s.back+s.side/2,'rough');
  }
  function landingReturn(batch,s,base,h,lining,trim){
    const stop=s.front+s.landing;
    batch.box(lining,s.side,h,s.landing,s.x+s.half-s.side/2,base+h/2,(s.front+stop)/2,'rough');
    batch.box(lining,2*s.half,1.07,s.side,s.x,base+.535,stop-s.side/2,'rough');
    batch.box(trim,2*s.half,.045,s.side+.035,s.x,base+1.07,stop-s.side/2,'metal');
  }
  // 预览挂在梯段下。下行梯段已整体下移一层，围墙使用梯段本地坐标。
  // 踏入楼梯后，CITYGAME 用完整楼层接替这段围护，再从原路退回时复原。
  function landingPreview(s,owned,up,plan){
    const batch=new Batch();
    const h=(plan.stadium||plan.skyline)&&up?CITY3D.getBuilding(plan.buildingId).floors[plan.level+1].height:s.rise;
    const y=(up?s.rise:0)+h/2;
    const z=(s.front+s.back)/2,d=s.front-s.back,w=s.half*2;
    if(plan.skyline){
      // 下行梯段已带有下层的实际层高。上行则从本段终点继续到相邻层板底。
      const base=up?s.rise:0,lining=0x63808a;
      batch.preview=true;
      wellWalls(batch,s,base,h,lining);
      landingReturn(batch,s,base,h,lining,plan.design.theme[1]);
      batch.box(0xbfb7a6,w,.16,d+s.landing,s.x,up?base+h-.08:-.08,z+s.landing/2,'rough');
      return finishBatch(batch,up?'ci3:landing-preview':'ci3:lower-preview',owned);
    }
    if(plan.tvTower){
      // 从梯段望向相邻厅时，楼板和厅内本就可见，不能拿封死入口的整面墙代替。
      // 上行预览取到达层自己的高度，尤其 5F 上方是矮于标准层的露台梯屋。
      const level=plan.level+(up?1:-1),base=up?h:0;
      const floors=CITY3D.getBuilding(plan.buildingId).floors;
      const current=floors[level],next=floors[level+1];
      const height=next?(next.y-current.y)/(level===2?TVTowerPlan.flights:1):current.height-.055;
      batch.preview=true;
      wellWalls(batch,s,base,height,0x63808a);
      towerLintel(batch,s,base,height);
      if(up&&next)batch.box(0xbfb7a6,s.lane*2,.175,d,s.x,base+height-.0875,z);
      if(!up&&level)batch.box(0xbfb7a6,s.lane*2,.175,d,s.x,-.0875,z);
      return finishBatch(batch,up?'ci3:landing-preview':'ci3:lower-preview',owned);
    }
    for(const side of [-1,1]){
      batch.box(0xb4a699,s.side,h,d,s.x+side*(s.half-s.side/2),y,z);
      batch.box(0xb4a699,s.lane*2,h,s.side,s.x,y,z+side*(d-s.side)/2);
    }
    batch.box(0xddd6c9,w,.09,d,s.x,up?s.rise+h-.045:-.045,z);
    if(up)batch.box(0xffe4b8,w*.55,.03,.21,s.x,s.rise+h-.101,z,'emit');
    return finishBatch(batch,up?'ci3:landing-preview':'ci3:lower-preview',owned);
  }
  // 从街面看进大堂，或从另一层的楼梯向下看时，井道仍有一副关闭的厅门。
  function buildLanding(g,batch){
    batch.preview=true;
    if(g.hospital){
      batch.box(0x183b45,g.gap*2+.01,2.27,.032,g.x,1.135,g.door+.043,'gallery');
      for(const sign of [-1,1])batch.box(0xdbebe9,g.gap-.01,2.24,.044,
        g.x+sign*g.gap/2,1.143,g.door,'gallery');
      return;
    }
    if(g.planningHall){
      for(const sign of [-1,1])batch.box(0x779297,.715,2.34,.04,g.x+sign*.365,1.255,g.z+1.015,'metal');
      return;
    }
    batch.box(0x24323a,g.gap*2+.018,2.27,.032,g.x,1.135,g.door-g.face*.043,'metal');
    for(const sign of [-1,1]){
      batch.box(0x959d9e,g.gap,2.24,.044,g.x+sign*g.gap/2,1.143,g.door,'metal');
      batch.box(0x4b4841,.008,2.24,.047,g.x+sign*.005,1.143,g.door,'metal');
    }
  }

  function buildStairs(plan,group,batch,owned,s=plan.flight){
    const tower=plan.skyline||plan.hospital||plan.tvTower,stone=tower?0xbfb7a6:plan.atrium?0xb39879:0x928e83;
    const steel=plan.skyline?plan.design.theme[0]:tower?0x254855:0x474e4f;
    const trim=plan.skyline?plan.design.theme[1]:tower?0xc78e57:0xc7a86b;
    const low=LANDING3.segment(plan,s,-1),high=LANDING3.segment(plan,s,1);
    const spec=s.arrivals?plan.arrivalStairs:plan.stairs;
    const cap=spec?.headroom;
    const wallHeight=plan.hospital&&!high&&s.mirror?1.16:high?s.rise:tower?cap-.055:cap??Math.max(s.rise,plan.ceilY-plan.floorY);
    const {front,back,turn,width,lane,mid,side,half}=s;
    const {slabs,floorY}=plan;
    // 开敞展厅直接露出踏步和两根黑色扶手。板洞、楼层交接和镜头接触面与公共梯段共用。
    if(plan.planningHall){
      if(high)between(true);
      if(low)between(false);
      return;
    }
    // 导视独立于商铺牌，按两侧实际连通的楼层标示去向。窄楼里也能读到层号。
    const canvas=inkCanvas(512,108),ink=canvas.getContext('2d');
    ink.fillStyle='#1c3033';ink.fillRect(0,0,512,108);
    ink.strokeStyle='#86775f';ink.lineWidth=3;ink.strokeRect(3,3,506,102);
    ink.fillStyle='#64736b';ink.fillRect(255,17,2,74);
    ink.font='600 44px "PingFang SC","Microsoft YaHei",sans-serif';
    ink.textAlign='center';ink.textBaseline='middle';
    ink.fillStyle=high?'#94e6ce':'#a1a7a1';
    const top=plan.level===plan.storeys-1?'顶层':'本梯终点';
    const bottom=plan.level?'本梯起点':plan.streetLevel?plan.directoryLabels[0]:plan.newBay?'底层':'首层';
    ink.fillText(s.arrivals&&!plan.hospital&&!plan.skyline?(high?'只出':'到达'):high?'↑  '+(plan.directoryLabels?.[plan.level+1]||((plan.level+2)+'F')):top,128,57);
    ink.fillStyle=low?'#ffda8f':'#a1a7a1';
    ink.fillText(low?'↓  '+(plan.directoryLabels?.[plan.level-1]||(plan.level+'F')):s.arrivals&&!plan.hospital&&!plan.skyline?'出口':bottom,384,57);
    const map=new THREE.CanvasTexture(canvas);map.encoding=THREE.sRGBEncoding;map.anisotropy=4;
    const material=new THREE.MeshBasicMaterial({map,toneMapped:false});
    const geometry=new THREE.PlaneGeometry(half*2,half*.422);
    const placard=new THREE.Mesh(geometry,material);
    // 电视塔的导视挂到 2.51 米净空以上，留出跟拍镜头从门下进出的空间。
    // 球场跨路层下方的板厚大于普通楼层，牌面上沿不能没入板底。
    const labelY=plan.stadium||plan.jinghuParking?Math.min(2.66,plan.ceilY-plan.floorY-half*.211-.02):2.66;
    placard.name='ci3:stair-directory';placard.position.set(s.x,tower?2.825:labelY,front+.022);
    if(plan.skyline)placard.position.y=Math.min(2.61,wallHeight-.33);
    if(plan.hospital){
      if(s.mirror)placard.scale.x=-1;
      placard.position.y=Math.min(wallHeight-.31,2.825);
      if(plan.level===9||!high&&s.mirror)placard.visible=false;
    }
    group.add(placard);group.userData.stairLabel=placard;
    owned.texs.push(map);owned.geos.push(geometry);owned.mats.push(material);
    // 侧板和后壁围住井道，面前两道入口与中间平台保持敞开。
    const depth=front-back,lining=plan.hospital?0xf6f6ee:tower?0x63808a:0x807e72;
    // 跨层可见的结构和楼板一起登记为世界坐标，使用同一组尺寸做相机避障。
    function panel(l,t,r,b,lo,hi){
      slabs.push(slabBox3(l,t,r,b,floorY+lo,floorY+hi));
    }
    wellWalls(batch,s,0,wallHeight,lining,tower?lining:0x827b70);
    panel(s.x-lane,back,s.x+lane,back+side,0,wallHeight);
    for(const sign of [-1,1]){
      const x=s.x+sign*(half-side/2);
      panel(x-side/2,back,x+side/2,front,0,wallHeight);
      batch.box(trim,side+.005,wallHeight,.027,x,wallHeight*.5,front,'metal');
      const cx=s.x+sign*mid,open=sign<0?high:low;
      if(!open){
        batch.box(steel,width,tower?.875:.83,.066,cx,tower?.41:.425,front-.035,'metal');
        batch.box(trim,width,.046,.076,cx,.864,front-.035,'metal');
        batch.box(0xd4ceba,width*.55,.026,.015,cx,.51,front+.003,'rough');
      }else{
        const light=sign<0?0x78dac6:0xffc971;
        batch.box(light,width-.03,.012,.027,cx,.022,front+.022,'emit');
        for(const k of [-1,1]){
          batch.box(light,.021,.007,.143,cx+k*.042,.019,front+.157,'emit',k*.69);
        }
      }
    }
    if(s.frame){
      const stop=front+s.landing;
      // 低矮端墙与反侧围板沿图纸回折，在梯厅一侧留出横向入口。
      const edge=s.x+half-side/2;
      landingReturn(batch,s,0,wallHeight,lining,trim);
      panel(edge-side/2,front,edge+side/2,stop,0,wallHeight);
      panel(s.x-half,stop-side,s.x+half,stop,0,1.07);
      const sign=placard.clone();
      sign.scale.set(.36,.36,1);
      sign.position.set(s.x-half-.016,2.17,(front+stop)/2);
      sign.rotation.y=-Math.PI/2;
      group.add(sign);
      batch.box(steel,.047,.192,s.landing,s.x-half+.01,2.17,(front+stop)/2,'metal');
    }
    if(tower){
      // 楼板实际开洞到 3×6 米整边。两端的梁封住门楣和上一层板底之间的窄缝。
      if(wallHeight>3.14)towerLintel(batch,s,0,wallHeight);
      batch.box(steel,2*lane,.155,.085,s.x,-.09,front-.045,'metal');
      // 露台已有圆形实顶，井壁收进顶盖内部，避免同高绘制第二块顶板。
      if(!high)batch.box(stone,lane+s.center,.175,.24,s.x-width/2,-.0875,front-.12,'rough');
      // 3F 首段等候平台旁是普通下行梯。中间的挡板从厅口接到长梯起点。
      if(high?.landings)batch.box(steel,2*s.center,.89,front-high.toe,s.x,.445,(front+high.toe)/2,'metal');
    }
    // 地板按整格挖洞，井壁向内缩进了少量距离。补齐条止于围板中线，避免内壁共面闪烁。
    if(plan.level && !plan.airport){
      const edge=(spec.shaftWidth??spec.w)/2,d=spec.shaftDepth??spec.h,wallMid=half-side*.5,rear=back+side*.5-(front-d);
      for(const sign of [-1,1])batch.box(stone,edge-wallMid,.04,d,
        s.x+sign*(edge+wallMid)/2,plan.surfaceY-.02,front-d/2,'rough');
      batch.box(stone,2*wallMid,.04,rear,s.x,plan.surfaceY-.02,front-d+rear/2,'rough');
    }
    if(!high||(!low&&!tower))batch.box(steel,2*s.center,.89,.066,s.x,.445,front-.035,'metal');
    if(!low&&!tower)batch.box(stone,2*lane,.08,depth,s.x,-.029,(front+back)*.5,'rough');
    // 每段只画一次。上层俯视能看见下行踏步，楼顶不会多出一跑通往空中。
    function between(up){
      const {rise:pitch,count,landings,run,toe=front}=up?high:low;
      const flight=new Batch(),rise=pitch*.5,dh=rise/count,dz=run/count;
      const angle=Math.atan2(rise,run),length=Math.hypot(rise,run);
      if(plan.planningHall)PlanningFit.stairFlight(flight,spec);
      if(tower){
        // 由侧剖面整块挤出踏步、踢面和斜底，避免相邻倒角盒之间露出天空。
        flight.preview=true;
        flight.box(steel,2*s.center,pitch,run,s.x,pitch*.5-.175,(turn+toe)*.5,'metal');
      }
      if(!plan.planningHall)for(const sign of [-1,1]){
        const x=s.x+sign*mid;
        const start=sign<0?0:rise;
        if(tower){
          const profile=new THREE.Shape();
          profile.moveTo(0,-.175);
          for(let i=0;i<count;i++){
            profile.lineTo(i*dz,(i+1)*dh);
            profile.lineTo((i+1)*dz,(i+1)*dh);
          }
          profile.lineTo(run,rise-.175);
          profile.closePath();
          const solid=new THREE.ExtrudeGeometry(profile,{depth:width,bevelEnabled:false});
          flight.add(solid,stone,'rough',x+sign*width*.5,start,sign<0?toe:turn,0,-sign*Math.PI/2,0);
          solid.dispose();
        }else flight.box(stone,width-.018,.123,length,x,start+rise*.5-dh*.48-.037,
            (turn+toe)*.5,'rough',0,-sign*angle);
        for(let i=0;i<count;i++){
          const y=start+(i+1)*dh,z=(sign<0?toe:turn)+sign*(i+.5)*dz;
          if(!tower)flight.box(stone,width,dh+.013,dz+.003,x,y-dh*.5,z,'rough');
          flight.box(0xdec385,width,.014,Math.min(.032,dz*.3),x,y+.006,z-sign*dz*.36,'metal');
        }
        // 两侧封边、扶手和扶手柱都沿踏步的实际斜度摆放，扶手止于转角前。
        for(const k of [-1,1]){
          const a=x+k*width*.5,center=(turn+toe)*.5;
          flight.box(steel,.027,.118,length,a,start+rise*.5-.046,center,'metal',0,-sign*angle);
          flight.box(steel,.019,.031,length*.95,a,start+rise*.5+.394,center,'metal',0,-sign*angle);
          flight.add(FORM3.loft('z',[[-length/2,.013,.016],[-length/2+.026,.0165,.0195],
            [length/2-.026,.0165,.0195],[length/2,.013,.016]],8,.79),trim,'metal',
            a,start+rise*.5+.72,center,-sign*angle,0,0);
          for(const f of [.025,.5,.975]){
            flight.box(steel,.027,.73,.029,a,start+f*rise+.35,
              (sign<0?toe:turn)+sign*run*f,'metal');
          }
        }
      }
      const thickness=tower?.175:.112;
      const pairs=landings||1,base=up?0:-pairs*pitch;
      for(let i=0;i<pairs;i++){
        const y=base+i*pitch;
        panel(s.x-lane,back,s.x+lane,turn,y+rise-thickness,y+rise);
        if(tower)panel(s.x-s.center,turn,s.x+s.center,toe,y-thickness,y+pitch-thickness);
        for(const sign of [-1,1]){
          const midY=floorY+y+(sign<0?.5:1.5)*rise;
          ContactMath.inclinedBox(slabs,slabs.length,
            {x:s.x+sign*mid,y:midY-thickness/2,z:(turn+toe)/2},width,thickness,length,0,sign*angle,0);
          if(!tower)ContactMath.inclinedBox(slabs,slabs.length,
            {x:s.x+sign*s.center,y:midY+.36,z:(turn+toe)/2},.027,.72*Math.cos(angle),length,0,sign*angle,0);
        }
      }
      if(plan.planningHall){
        const mesh=finishBatch(flight,up?'ci3:stairs-up':'ci3:stairs-down',owned);
        mesh.position.y=up?0:-pitch;
        group.add(mesh);
        return;
      }
      flight.box(stone,lane*2,thickness,turn-back,s.x,rise-thickness/2,(turn+back)/2,'rough');
      flight.box(trim,lane*2,.033,.023,s.x,rise-.023,turn+.004,'metal');
      flight.box(steel,lane*1.61,.101,.024,s.x,rise+.25,back+side+.006,'metal');
      flight.box(0xffefd3,lane*1.57,.059,.026,s.x,rise+.25,back+side+.012,'emit');
      // 医院的上下层常驻，同一跑踏步由下层提交一次，上层只留镜头接触面。
      if(plan.hospital&&!up)return;
      const flightName=up?'ci3:stairs-up':'ci3:stairs-down';
      if(landings){
        // 设备井内没有电梯停靠层。每两跑回到前端的共用平台，再接下一段。
        const shaft=new THREE.Group(),shell=new Batch();
        shaft.name=flightName;
        shaft.position.y=up?0:-pitch*landings;
        shell.preview=true;
        const pair=finishBatch(flight,'ci3:stairs-pair',owned);
        for(let i=0;i<landings;i++){
          const piece=i?pair.clone():pair;
          piece.position.y=i*pitch;
          shaft.add(piece);
        }
        const cap=pitch*landings,span=cap-pitch,y=pitch+span*.5;
        // 两个公共楼面的另一跑仍在爬升；只有中途折返平台才横跨全井。
        for(let i=0;i<=landings;i++){
          const end=i===0?-1:i===landings?1:0;
          const w=end?lane+s.center:2*lane,x=s.x+end*(lane-s.center)*.5;
          panel(x-w/2,toe,x+w/2,front,base+pitch*i-.175,base+pitch*i);
          shell.box(stone,w,.175,front-toe,x,pitch*i-.0875,(front+toe)*.5,'rough');
          shell.box(trim,w,.034,.022,x,pitch*i-.021,toe,'metal');
        }
        for(const sign of [-1,1]){
          shell.box(lining,side,span,depth,s.x+sign*(half-side*.5),y,front-depth/2,'rough');
          const trimTop=sign>0?.15:0;
          const x=s.x+sign*(half-side*.5),z=sign>0?front-side:back;
          panel(x-side/2,back,x+side/2,front,base+pitch,base+cap);
          panel(s.x-lane,z,s.x+lane,z+side,base+pitch,base+cap-trimTop);
          shell.box(lining,2*lane,span-trimTop,side,s.x,y-trimTop/2,(front+back+sign*(depth-side))*.5,'rough');
        }
        shaft.add(finishBatch(shell,'ci3:stairs-well',owned));
        group.add(shaft);
        return;
      }
      const mesh=finishBatch(flight,flightName,owned);
      if(s.arrivals)mesh.name+=':arrivals';
      if(!plan.hospital&&!plan.airport&&!plan.newBay)mesh.add(landingPreview({...s,rise:pitch},owned,up,plan));
      mesh.position.y=up?0:-pitch;
      group.add(mesh);
    }
    if(high)between(true);
    if(low)between(false);
  }
  // 从街面只看得到本层的井壁和梯段。沿用实梯尺寸，省去跨层预览、文字贴图和碰撞。
  function streetStairs(plan,batch,s){
    if(s.mirror){
      const target=batch;
      batch={box:(c,w,h,d,x,y,z,k)=>target.box(c,w,h,d,x,y,s.mirror-z,k)};
    }
    wellWalls(batch,s,0,s.rise,0x807e72,0x827b70);
    const high=LANDING3.segment(plan,s,1);
    if(!high)return;
    const {rise,run,mid,front,turn,width,count}=high;
    const dh=rise/(2*count),dz=run/count;
    for(const sign of [-1,1]){
      const start=sign<0?0:rise/2;
      for(let i=0;i<count;i++)batch.box(0x928e83,width,dh+.013,dz+.003,
        s.x+sign*mid,start+(i+.5)*dh,(sign<0?front:turn)+sign*(i+.5)*dz,'rough');
    }
    batch.box(0x928e83,2*s.lane,.13,turn-s.back,s.x,rise/2-.065,(turn+s.back)/2,'rough');
  }
  return {buildLanding,buildStairs,streetStairs};
}

// 透视图中的交通核剖掉了上半部。实景沿用同一井心与朝向，接上真实的上下两跑和活动轿厢。
function skylineCoreView(group,plan,owned,kit){
  const {Batch,finishBatch}=kit;
  const {buildLanding,buildStairs}=interiorStairs(kit);
  const {buildLiftShaft}=interiorElevator(kit);
  function mount(f){
    const pivot=new THREE.Group(),content=new THREE.Group();
    pivot.position.set(f.frame.x,0,f.frame.z);
    pivot.rotation.y=LANDING3.worldYaw(f,0);
    content.position.set(-f.frame.x,0,-f.frame.z);
    pivot.add(content);group.add(pivot);
    return content;
  }
  for(const g of plan.skyLifts){
    const lift=mount(g),shaft=new Batch(),doors=new Batch();
    shaft.preview=true;
    buildLiftShaft({...plan,lift:g},shaft);
    buildLanding(g,doors);
    const [steel,trim]=plan.design.theme;
    const x=g.x+1.52,z=g.z+1.641;
    const floor=plan.surfaceY;
    shaft.box(0xadbbb6,4.934,.008,1.136,x,floor+.007,z,'rough');
    for(const side of [-1,1]){
      shaft.box(trim,4.827,.005,.029,x,floor+.0135,z-.005+side*.478,'metal');
      shaft.box(steel,.04,2.46,.04,g.x+side*.94,1.23,g.z+1.105,'metal');
    }
    for(let i=-2;i<=2;i++)shaft.box(0xdedacc,.018,.003,.942,x+i*.964,floor+.0125,z-.001,'rough');
    shaft.box(0xb28c63,1.57,.018,.31,g.x+.01,floor+.022,g.z+1.21,'wood');
    shaft.box(steel,1.92,.25,.036,g.x,2.353,g.z+1.082,'metal');
    lift.add(finishBatch(shaft,'ci3:skyline-shaft',owned),finishBatch(doors,g.shell,owned));

    const s=g.wing?plan.arrivalFlight:plan.flight;
    const stair=mount(s),start=plan.slabs.length,batch=new Batch();
    batch.preview=true;
    buildStairs(plan,stair,batch,owned,s);
    stair.add(finishBatch(batch,'ci3:skyline-stairs',owned));
    // 镜头约束与楼梯模型同绕井心旋转，斜踏面的局部坡度保持不变。
    for(let i=start;i<plan.slabs.length;i++){
      const slab=plan.slabs[i];
      Object.assign(slab,LANDING3.world(s,slab.x,slab.z),{c:s.frame.c,s:-s.frame.s});
    }
  }
}
