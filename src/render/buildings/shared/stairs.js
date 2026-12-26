function interiorStairs({Batch,finishBatch}){
  // 预览挂在梯段下。下行梯段已整体下移一层，围墙使用梯段本地坐标。
  // 踏入楼梯后，CITYGAME 用完整楼层接替这段围护，再从原路退回时复原。
  function landingPreview(s,owned,up){
    const batch=new Batch(),h=s.rise,y=up?h*1.5:h/2;
    const z=(s.front+s.back)/2,d=s.front-s.back,w=s.half*2;
    for(const side of [-1,1]){
      batch.box(0xb4a699,s.side,h,d,s.x+side*(s.half-s.side/2),y,z);
      batch.box(0xb4a699,s.lane*2,h,s.side,s.x,y,z+side*(d-s.side)/2);
    }
    batch.box(0xddd6c9,w,.09,d,s.x,up?2*h-.045:-.045,z);
    if(up)batch.box(0xffe4b8,w*.55,.03,.21,s.x,2*h-.101,z,'emit');
    return finishBatch(batch,up?'ci3:landing-preview':'ci3:lower-preview',owned);
  }
  // 从街面看进大堂，或从另一层的楼梯向下看时，井道仍有一副关闭的厅门。
  function buildLanding(g,batch){
    batch.box(0x364044,g.half*2,2.45,g.deep*2,g.x,1.225,g.z,'metal');
    for(const sign of [-1,1]){
      batch.box(0x858d8c,g.gap-.006,2.24,.038,g.x+sign*g.gap/2,1.13,g.front+.016,'metal');
      batch.box(0xb19a71,.022,2.27,.025,g.x+sign*g.gap,1.14,g.front+.035,'metal');
    }
    batch.box(0x2e4545,g.gap*1.8,.19,.06,g.x,2.346,g.front+.038,'metal');
    batch.box(0xffd180,.17,.023,.065,g.x,2.346,g.front+.045,'emit');
  }

  function buildStairs(plan,group,batch,owned,s=plan.flight){
    const stone=plan.atrium?0xb39879:0x928e83,steel=0x474e4f,trim=0xc7a86b;
    const low=LANDING3.segment(plan,s,-1),high=LANDING3.segment(plan,s,1);
    const cap=s===plan.flight?plan.stairs?.headroom:null;
    const wallHeight=high?s.rise:cap??Math.max(s.rise,plan.ceilY-plan.floorY);
    const {front,back,turn,run,width,lane,mid,side,half}=s;
    // 导视独立于商铺牌，按两侧实际连通的楼层标示去向。窄楼里也能读到层号。
    const canvas=inkCanvas(512,108),ink=canvas.getContext('2d');
    ink.fillStyle='#1c3033';ink.fillRect(0,0,512,108);
    ink.strokeStyle='#86775f';ink.lineWidth=3;ink.strokeRect(3,3,506,102);
    ink.fillStyle='#64736b';ink.fillRect(255,17,2,74);
    ink.font='600 44px "PingFang SC","Microsoft YaHei",sans-serif';
    ink.textAlign='center';ink.textBaseline='middle';
    ink.fillStyle=high?'#94e6ce':'#a1a7a1';
    const top=plan.level===plan.storeys-1?'顶层':'本梯终点';
    const bottom=plan.level?'本梯起点':plan.newBay?'底层':'首层';
    ink.fillText(s.arrivals?(high?'只出':'到达'):high?'↑  '+(plan.directoryLabels?.[plan.level+1]||((plan.level+2)+'F')):top,128,57);
    ink.fillStyle=low?'#ffda8f':'#a1a7a1';
    ink.fillText(low?'↓  '+(plan.directoryLabels?.[plan.level-1]||(plan.level+'F')):s.arrivals?'出口':bottom,384,57);
    const map=new THREE.CanvasTexture(canvas);map.encoding=THREE.sRGBEncoding;map.anisotropy=4;
    const material=new THREE.MeshBasicMaterial({map,toneMapped:false});
    const geometry=new THREE.PlaneGeometry(half*2,half*.422);
    const placard=new THREE.Mesh(geometry,material);
    placard.name='ci3:stair-directory';placard.position.set(s.x,2.66,front+.022);
    group.add(placard);group.userData.stairLabel=placard;
    owned.texs.push(map);owned.geos.push(geometry);owned.mats.push(material);
    // 侧板和后壁围住井道，面前两道入口与中间平台保持敞开。
    const depth=front-back;
    for(const sign of [-1,1]){
      const x=s.x+sign*(half-side/2);
      batch.box(0x807e72,side,wallHeight,depth,x,wallHeight*.5,front-depth/2,'rough');
      batch.box(trim,side+.005,wallHeight,.027,x,wallHeight*.5,front,'metal');
      const cx=s.x+sign*mid,open=sign<0?high:low;
      if(!open){
        batch.box(steel,width,.83,.066,cx,.425,front-.035,'metal');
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
    batch.box(0x827b70,2*lane,wallHeight,side,s.x,wallHeight/2,back+side/2,'rough');
    // 地板按整格挖洞，井壁向内缩进了少量距离。补齐条止于围板中线，避免内壁共面闪烁。
    if(plan.level && !plan.airport){
      const edge=plan.stairs.w/2,d=plan.stairs.h,wallMid=half-side*.5,rear=back+side*.5-(front-d);
      for(const sign of [-1,1])batch.box(stone,edge-wallMid,.04,d,
        s.x+sign*(edge+wallMid)/2,plan.surfaceY-.02,front-d/2,'rough');
      batch.box(stone,2*wallMid,.04,rear,s.x,plan.surfaceY-.02,front-d+rear/2,'rough');
    }
    if(!low || !high)batch.box(steel,2*s.center,.89,.066,s.x,.445,front-.035,'metal');
    if(!low)batch.box(stone,2*lane,.08,depth,s.x,-.029,(front+back)*.5,'rough');
    // 每段只画一次。上层俯视能看见下行踏步，楼顶不会多出一跑通往空中。
    function between(up){
      const {rise:pitch,count}=up?high:low;
      const flight=new Batch(),rise=pitch*.5,dh=rise/count,dz=run/count;
      const angle=Math.atan2(rise,run),length=Math.hypot(rise,run);
      for(const sign of [-1,1]){
        const x=s.x+sign*mid;
        const start=sign<0?0:rise;
        flight.box(stone,width-.018,.123,length,x,start+rise*.5-dh*.48-.037,
          (turn+front)*.5,'rough',0,-sign*angle);
        for(let i=0;i<count;i++){
          const y=start+(i+1)*dh,z=(sign<0?front:turn)+sign*(i+.5)*dz;
          flight.box(stone,width,dh+.013,dz+.003,x,y-dh*.5,z,'rough');
          flight.box(0xdec385,width,.014,Math.min(.032,dz*.3),x,y+.006,z-sign*dz*.36,'metal');
        }
        // 两侧封边、扶手和扶手柱都沿踏步的实际斜度摆放，扶手止于转角前。
        for(const k of [-1,1]){
          const a=x+k*width*.5,center=(turn+front)*.5;
          flight.box(steel,.027,.118,length,a,start+rise*.5-.046,center,'metal',0,-sign*angle);
          flight.box(steel,.019,.031,length*.95,a,start+rise*.5+.394,center,'metal',0,-sign*angle);
          flight.add(FORM3.loft('z',[[-length/2,.013,.016],[-length/2+.026,.0165,.0195],
            [length/2-.026,.0165,.0195],[length/2,.013,.016]],8,.79),trim,'metal',
            a,start+rise*.5+.72,center,-sign*angle,0,0);
          for(const f of [.025,.5,.975]){
            flight.box(steel,.027,.73,.029,a,start+f*rise+.35,
              (sign<0?front:turn)+sign*run*f,'metal');
          }
        }
      }
      flight.box(stone,lane*2,.112,turn-back,s.x,rise-.056,(turn+back)/2,'rough');
      flight.box(trim,lane*2,.033,.023,s.x,rise-.023,turn+.004,'metal');
      flight.box(steel,lane*1.61,.101,.024,s.x,rise+.25,back+side+.006,'metal');
      flight.box(0xffefd3,lane*1.57,.059,.026,s.x,rise+.25,back+side+.012,'emit');
      const mesh=finishBatch(flight,up?'ci3:stairs-up':'ci3:stairs-down',owned);
      if(s.arrivals)mesh.name+=':arrivals';
      if(!plan.airport&&!plan.newBay)mesh.add(landingPreview({...s,rise:pitch},owned,up));
      mesh.position.y=up?0:-pitch;
      group.add(mesh);
    }
    if(high)between(true);
    if(low)between(false);
  }
  return {buildLanding,buildStairs};
}
