const FlatbedModel = (() => {
  'use strict';
  const {TRUCK_SPEC}=Flatbed;
  const {wheels,bed}=TRUCK_SPEC;
  function buildFlatbed(){
    const paint=[],trim=[],glass=[],lights=[],strobeA=[],strobeB=[];
    const V=THREE.Vector3,PI=Math.PI;
    const bodyCol='#e88e14';
    const bodyDark='#bc6a0d';
    const white='#f4f1e6',chrome='#c5cdd2',steel='#88939c',dark='#262c34',rubber='#1d2128',glassCol='#274252';
    const box=(set,w,h,d,c,x,y,z,rx=0,ry=0,rz=0)=>RIG.addPart(set,RIG.boxG(w,h,d),c,x,y,z,rx,ry,rz);
    const bev=(set,w,h,d,r,c,x,y,z,rx=0,ry=0,rz=0)=>RIG.addPart(set,FORM3.bevel(w,h,d,r),c,x,y,z,rx,ry,rz);
    const cyl=(set,rt,rb,h,seg,c,x,y,z,rx=0,ry=0,rz=0)=>RIG.addPart(set,RIG.cylG(rt,rb,h,seg),c,x,y,z,rx,ry,rz);
    const seg=(set,p0,p1,r0,r1,c,n=8)=>RIG.addSeg(set,new V(...p0),new V(...p1),r0,r1,c,n);

    // 共用精细化商用重卡驾驶室（曲面车头、斜风挡、A/B柱、雨刮、双臂后视镜、镀铬格栅与保险杠）
    function buildCab(zFront,cabLen,wheelZ,wheelR){
      const zBack=zFront-cabLen,zMid=(zFront+zBack)*.5;
      const wCab=1.94,hw=wCab*.5;
      const belt=1.34,roof=2.14;
      // 下车身轮廓放样：前脸微弧、侧腰收肩、预留前轮拱开口
      const arch=wheelR*1.12;
      const zs=[zBack,zBack+.08,wheelZ-arch-.05,wheelZ+arch+.05,zFront-.12,zFront];
      for(let j=0;j<=8;j++)zs.push(wheelZ+Math.cos(j*PI/8)*arch);
      zs.sort((a,b)=>a-b);
      const rows=[];
      for(let i=0;i<zs.length;i++){
        const z=zs[i];
        if(i&&z-zs[i-1]<.004)continue;
        let bot=.42;
        const da=Math.abs(z-wheelZ);
        if(da<arch+.001)bot=Math.max(bot,wheelR+Math.sqrt(Math.max(0,arch*arch-da*da)));
        const nose=Math.max(0,(z-(zFront-.18))/.18);
        const top=belt-.05*nose*nose;
        const rw=hw*(1-.035*nose*nose);
        rows.push([z,rw,Math.max(.05,(top-bot)*.5),0,(top+bot)*.5]);
      }
      RIG.addPart(paint,FORM3.loft('z',rows,16,.24,(i,x,y)=>{
        const low=Math.max(0,-y),k=.98+.07*y-.22*low;
        return [k,k,k];
      }),bodyCol);

      // 上驾驶室（带圆角车顶、倾角前风挡与四柱框架）
      const upBack=zBack+.04,upFront=zFront-.05,topBack=zBack+.08,topFront=zFront-.24;
      bev(paint,wCab*.96,.09,cabLen-.12,.03,bodyCol,0,belt+.02,zMid);
      bev(paint,wCab*.93,.15,topFront-topBack+.14,.05,white,0,roof-.02,(topBack+topFront)*.5);
      bev(paint,wCab*.95,.08,topFront-topBack+.06,.025,bodyCol,0,roof-.09,(topBack+topFront)*.5);
      // 车顶前遮阳板
      bev(paint,wCab*.94,.07,.18,.02,bodyDark,0,roof-.12,topFront+.06,.24,0,0);
      // 驾驶室后围板
      bev(paint,wCab*.94,roof-belt-.06,.1,.02,bodyCol,0,(belt+roof)*.5-.02,upBack+.04);
      // 左右 A 柱、B 柱与后角柱
      const pillarH=roof-belt-.05;
      RoadModels.cockpit(trim,wCab,belt+.066,roof-.14,topBack+.07,topFront);
      const aAngle=Math.atan2(upFront-topFront,pillarH);
      const aLen=Math.hypot(upFront-topFront,pillarH);
      for(const s of [-1,1]){
        bev(paint,.095,aLen,.11,.02,bodyCol,s*(hw-.065),(belt+roof)*.5-.02,(upFront+topFront)*.5,-aAngle,0,0);
        bev(trim,.05,aLen*.92,.04,.01,rubber,s*(hw-.105),(belt+roof)*.5-.02,(upFront+topFront)*.5+.025,-aAngle,0,0);
        bev(paint,.08,pillarH,.14,.02,bodyCol,s*(hw-.055),(belt+roof)*.5-.02,upBack+.08);
        // 车窗玻璃（侧窗 + 门框胶条）
        const winL=upFront-upBack-.24,winZ=(upFront+upBack)*.5-.02;
        const pane=s<0?.27:.84;
        box(glass,.035,pillarH*pane,winL,glassCol,s*(hw-.055),belt+.06+pillarH*pane*.5,winZ);
        box(trim,.045,.04,winL+.04,rubber,s*(hw-.048),belt+.045,winZ);
        box(trim,.045,.04,winL+.04,rubber,s*(hw-.048),roof-.11,winZ);
        // 门缝、门把手与反光腰线
        box(trim,.012,.76,.014,dark,s*(hw+.003),.94,zBack+.2);
        bev(trim,.045,.04,.16,.01,chrome,s*(hw+.012),1.16,zFront-.72);
        // 车身侧反光条
        box(trim,.022,.11,cabLen-.06,'#ffd84d',s*(hw+.006),1.18,zMid);
        // 轮拱圆滑黑色橡胶护眉（弧形连续管材）与上车踏板
        for(let k=0;k<8;k++){
          const a0=k*PI/8,a1=(k+1)*PI/8,ar=arch+.025;
          seg(trim,[s*(hw+.015),wheelR+Math.sin(a0)*ar,wheelZ+Math.cos(a0)*ar],
            [s*(hw+.015),wheelR+Math.sin(a1)*ar,wheelZ+Math.cos(a1)*ar],.038,.038,rubber,6);
        }
        box(trim,.16,.04,.44,steel,s*(hw-.05),.36,wheelZ-.62);
        box(trim,.04,.24,.04,rubber,s*(hw-.02),.46,wheelZ-.44);
        box(trim,.04,.24,.04,rubber,s*(hw-.02),.46,wheelZ-.8);
        // 重卡外摆双臂后视镜（主镜 + 下广角镜）
        const mz=zFront-.28;
        seg(trim,[s*(hw-.02),roof-.18,mz],[s*(hw+.17),roof-.18,mz+.05],.014,.014,dark,6);
        seg(trim,[s*(hw-.02),belt+.06,mz],[s*(hw+.17),belt+.08,mz+.05],.014,.014,dark,6);
        seg(trim,[s*(hw+.17),roof-.18,mz+.05],[s*(hw+.17),belt+.08,mz+.05],.015,.015,dark,6);
        bev(trim,.065,.34,.11,.015,dark,s*(hw+.17),belt+.39,mz+.05);
        box(glass,.012,.3,.085,chrome,s*(hw+.17),belt+.39,mz-.008);
        bev(trim,.06,.11,.095,.015,dark,s*(hw+.17),belt+.15,mz+.05);
        // 前风挡雨刮
        const wx=s*.32;
        seg(trim,[wx-.08,belt+.05,upFront+.015],[wx+.12,belt+.26,upFront-.04],.01,.008,rubber,5);
        seg(trim,[wx-.14,belt+.24,upFront-.038],[wx+.26,belt+.28,upFront-.045],.009,.009,rubber,5);
      }
      // 前风挡玻璃 + 橡胶密封框 + 中立柱
      box(glass,wCab*.84,aLen*.86,.04,glassCol,0,(belt+roof)*.5-.02,(upFront+topFront)*.5+.005,-aAngle,0,0);
      box(trim,.035,aLen*.88,.045,rubber,0,(belt+roof)*.5-.02,(upFront+topFront)*.5+.012,-aAngle,0,0);
      box(trim,wCab*.87,.05,.05,rubber,0,belt+.04,upFront+.01);
      box(trim,wCab*.86,.05,.05,rubber,0,roof-.11,topFront+.02);

      // 前脸格栅（镀铬外框 + 深色散热网 + 5 条水平亮条 + 车标）
      bev(trim,1.22,.46,.08,.025,chrome,0,.98,zFront+.01);
      box(trim,1.12,.38,.06,dark,0,.98,zFront+.03);
      for(let i=-2;i<=2;i++)box(trim,1.08,.028,.028,chrome,0,.98+i*.072,zFront+.055);
      bev(trim,.16,.12,.03,.015,chrome,0,1.04,zFront+.065);

      // 前重型保险杠 + 雾灯 + 拖车钩 + 车牌
      bev(trim,wCab+.08,.24,.18,.035,dark,0,.52,zFront+.08);
      bev(trim,wCab+.02,.08,.05,.015,rubber,0,.43,zFront+.16);
      box(trim,.34,.1,.02,'#f2c94c',0,.53,zFront+.175);
      for(const s of [-1,1]){
        // 前大灯总成（深色灯碗 + 主近光 LED + 外侧琥珀转向灯）
        bev(trim,.36,.2,.08,.02,dark,s*.75,.86,zFront+.01);
        bev(lights,.23,.13,.04,.01,'#fff4d2',s*.71,.86,zFront+.045);
        bev(lights,.09,.13,.04,.01,'#ff9b24',s*.87,.86,zFront+.045);
        // 保险杠雾灯 + 拖车钩环
        bev(lights,.16,.08,.03,.01,'#ffe9b3',s*.72,.53,zFront+.165);
        bev(trim,.07,.07,.09,.015,steel,s*.46,.46,zFront+.15);
        // 板车车顶工作喇叭
        // 前轮后橡胶挡泥板
        box(trim,.32,.36,.03,rubber,s*.86,.26,wheelZ-arch-.02);
      }
      // 车顶示廓灯（5 颗琥珀色示高灯）
      for(let i=-2;i<=2;i++)bev(lights,.075,.04,.05,.01,'#ffad2e',i*.26,roof+.04,topFront+.04);
      // 车头中网红蓝/琥珀频闪预警灯
      for(const s of [-1,1]){
        bev(s<0?strobeA:strobeB,.15,.065,.035,.008,'#ffae1f',s*.34,.96,zFront+.065);
      }
      // 驾驶室后立式镀铬排气管
      cyl(trim,.052,.052,1.52,10,chrome,-.88,1.36,zBack-.08);
      cyl(trim,.078,.078,.78,10,steel,-.88,1.26,zBack-.08);
      cyl(trim,.052,.046,.16,10,chrome,-.88,2.15,zBack-.12,-.42,0,0);
    }

    // =====================================================
    // 道路救援平板拖车（板车：精致商用驾驶室 + 液压清障大梁 + 龙门绞盘 + 防滑低平板 + 尾斜坡）
    // =====================================================
    const front=wheels[0];
    // 纵贯主钢梁底盘 + 横梁 + 液压推杆（举升/滑移机构）
    for(const s of [-1,1]){
      box(trim,.12,.22,6.2,dark,s*.42,.43,-.22);
      // 底盘下可见液压油缸（黑色缸筒 + 亮铬活塞杆）
      seg(trim,[s*.36,.44,-.85],[s*.36,.58,.42],.055,.055,dark,10);
      seg(trim,[s*.36,.52,-.22],[s*.36,.62,.92],.034,.034,chrome,8);
    }
    for(let k=0;k<6;k++)box(trim,.86,.12,.1,steel,0,.43,-2.8+k*.95);
    buildCab(3.04,1.66,front.z,front.radius);

    // 驾驶室与平板之间：底盘侧面工具箱（左）与圆筒柴油箱（右）+ 蓄电池箱
    bev(trim,.36,.42,.92,.025,steel,-.84,.48,.22);
    bev(trim,.03,.08,.18,.008,chrome,-1.03,.54,.22);
    cyl(trim,.19,.19,.86,14,chrome,.84,.45,.22,PI/2,0,0);
    for(const tz of [-.02,.46])cyl(trim,.205,.205,.045,14,dark,.84,.45,tz,PI/2,0,0);
    bev(trim,.32,.28,.48,.02,dark,.84,.44,-.48);

    const center=(bed.front+bed.rear)*.5;
    bev(trim,2*bed.half,.09,bed.front-bed.rear,.02,'#3c434c',0,bed.top-.068,center);
    box(trim,.64,.014,4.36,'#464e58',0,bed.top-.018,center);
    // 两侧车轮防滑冲孔钢板滑道 + 交叉防滑筋条
    for(const s of [-1,1]){
      box(trim,.56,.02,4.46,'#56606b',s*.62,bed.top-.017,center);
      for(let n=0;n<14;n++){
        box(trim,.50,.016,.09,n%2?'#6b7682':'#333a42',s*.62,bed.top-.008,bed.rear+.21+n*.32);
      }
      // 安全橙色平板侧护栏（带倒角、绑带孔与示廓灯）
      bev(paint,.1,.16,4.62,.02,bodyCol,s*1.08,.74,-1.22);
      box(trim,.02,.04,4.52,'#ffd84d',s*1.132,.74,-1.22);
      for(let k=0;k<6;k++){
        const pz=-3.15+k*.78;
        // 护栏外缘的系缆环与定位销，避开斜板的活动范围。
        box(trim,.035,.06,.14,dark,s*1.13,.66,pz);
        for(const dx of [-.058,.058])box(trim,.022,.079,.019,chrome,s*1.142,.643,pz+dx);
        box(trim,.023,.018,.132,steel,s*1.142,.605,pz);
        box(trim,.014,.041,.171,white,s*1.143,.74,pz+.246);
        if(k===0||k===3||k===5)bev(lights,.025,.045,.1,.008,k===0?'#ff3628':'#ffad2e',s*1.135,.74,pz);
      }
      // 双后桥上方低矮防溅裙板 + 橡胶挡泥板
      box(trim,.56,.06,2.12,rubber,s*.82,.60,-1.76);
      box(trim,.54,.30,.03,rubber,s*.82,.22,-2.66);
    }

    // 铰链在 z=0，斜板向车尾展开；局部 y=0 为轮胎实际接触面。
    const rampParts=[];
    const main=1-bed.toe;
    function rampRail(width,depth,x,color,top){
      bev(rampParts,width,depth,main,.012,color,x,top-depth*.5,-main*.5);
      const toe=new THREE.BoxGeometry(width,depth,bed.toe);
      const pos=toe.attributes.position;
      for(let i=0;i<pos.count;i++){
        const y=pos.getZ(i)<0?0:top+pos.getY(i)-depth*.5;
        pos.setY(i,y);
      }
      toe.computeVertexNormals();
      RIG.addPart(rampParts,toe,color,x,0,-main-bed.toe*.5);
    }
    rampRail(2*bed.half-.02,bed.thickness-.016,0,'#4c5560',-.016);
    for(let i=0;i<6;i++)box(rampParts,1.96,.016,.038,'#6a7582',0,-.008,-(i+.5)*main/6);
    for(const side of [-1,1]){
      rampRail(.07,.078,side*(bed.half-.035),bodyCol,0);
      cyl(rampParts,.038,.038,.16,10,steel,side*.74,-.046,-main+.06,0,0,PI/2);
    }
    // 后防撞保险杠 + 嵌入式 LED 尾灯组 + 红白反光警示条 + 车牌
    bev(trim,1.98,.16,.14,.02,dark,0,.40,-3.46);
    for(let i=-3;i<=3;i++)box(trim,.22,.08,.025,i%2?white:'#e53935',i*.26,.40,-3.535);
    box(trim,.32,.1,.02,'#f2c94c',0,.34,-3.54);
    for(const s of [-1,1]){
      cyl(lights,.06,.06,.03,10,'#ff2c24',s*.82,.42,-3.535,PI/2,0,0);
      cyl(lights,.055,.055,.03,10,'#ff9f24',s*.68,.42,-3.535,PI/2,0,0);
      cyl(lights,.045,.045,.03,10,'#f4f7fa',s*.55,.42,-3.535,PI/2,0,0);
    }

    // 驾驶室后重型龙门防撞架（A 字斜撑 + 防护格栅 + 后射工作照明灯 + 顶置工程警灯条）
    bev(paint,1.92,.14,.2,.025,bodyCol,0,2.16,1.18);
    for(const s of [-1,1]){
      bev(paint,.15,1.42,.18,.025,bodyCol,s*.88,1.42,1.18,0,0,s*-.05);
      seg(trim,[s*.88,1.88,1.16],[s*.96,.78,.68],.045,.045,dark,8); // 向前倾力斜撑杆
      // 龙门侧挂链钩架
      for(let c=0;c<2;c++)cyl(trim,.022,.022,.14,8,chrome,s*.96,1.18+c*.2,1.12,PI/2,0,0);
      // 龙门朝后 LED 作业探照灯（照亮装载区）
      bev(trim,.18,.12,.1,.018,dark,s*.58,2.02,1.08);
      bev(lights,.14,.08,.03,.01,'#fff6dc',s*.58,2.02,1.025);
    }
    // 防护横梁与护网竖条
    for(let k=0;k<4;k++)box(trim,1.64,.045,.045,dark,0,1.44+k*.17,1.18);
    for(let i=-3;i<=3;i++)box(trim,.035,.64,.035,dark,i*.22,1.70,1.18);

    // 电动液压牵引绞盘（低矮布置于平板最前端 z = 0.96，不遮挡被拖车头）
    bev(trim,.86,.08,.36,.015,dark,0,.74,.96);
    for(const s of [-1,1])bev(trim,.09,.28,.3,.015,steel,s*.36,.88,.96);
    cyl(trim,.115,.115,.62,14,'#5a6470',0,.89,.96,0,0,PI/2); // 钢丝绳卷筒
    for(let w=0;w<9;w++)cyl(trim,.123,.123,.024,14,chrome,-.24+w*.06,.89,.96,0,0,PI/2);
    cyl(trim,.105,.105,.24,12,dark,.50,.89,.96,0,0,PI/2); // 液压马达
    bev(trim,.32,.08,.08,.015,chrome,0,.80,.78); // 导绳滚轮口
    seg(trim,[0,.80,.76],[0,.74,.32],.014,.014,chrome,6); // 牵引钢缆与红色拖钩
    bev(paint,.09,.06,.16,.015,'#d93829',0,.74,.25);

    // 龙门顶置全宽工程琥珀爆闪警灯条
    bev(trim,1.56,.07,.3,.02,dark,0,2.26,1.18);
    bev(strobeA,.46,.14,.24,.025,'#ffae19',-.48,2.36,1.18);
    bev(strobeB,.46,.14,.24,.025,'#ff8c12',.48,2.36,1.18);
    bev(strobeA,.28,.13,.22,.02,'#ffe480',0,2.36,1.18);
    bev(strobeB,.22,.13,.22,.02,'#ffaa18',-.18,2.36,1.18);
    bev(strobeA,.22,.13,.22,.02,'#ffaa18',.18,2.36,1.18);

    for(const part of trim){
      if(part.c===rubber||part.c===dark)part.finish=SURFACE3.codes.rubber;
    }
    const paintMesh=RIG.meshOf(paint,RIG.matGloss());
    const trimMesh=new THREE.Mesh(RoadModels.bakeTrim(trim,glass),RoadModels.vehicleFinish());
    trimMesh.castShadow=trimMesh.receiveShadow=true;
    const lightMesh=new THREE.Mesh(RIG.bake(lights),RIG.matGlow());
    lightMesh.castShadow=false;
    const beacon=new THREE.Mesh(RIG.bake(strobeA),RIG.matGlow());
    beacon.castShadow=false;
    const beaconB=new THREE.Mesh(RIG.bake(strobeB),RIG.matGlow());
    beaconB.castShadow=false;

    const ramp=RIG.meshOf(rampParts,RIG.matMetal());
    ramp.position.set(0,bed.top,bed.rear);
    return [paintMesh,trimMesh,lightMesh,beacon,beaconB,ramp];
  }
  let template,contacts;
  function footprint(){
    if(!contacts){
      const [paintMesh,trimMesh]=template??=buildFlatbed();
      const {len,wid}=TRUCK_SPEC;
      contacts=vehicleFootprint({paintMesh,trimMesh,len,wid},wheels);
    }
    return contacts;
  }
  function vehicle(){
    const group=new THREE.Group();
    const parts=template??=buildFlatbed();
    const [paintMesh,trimMesh,lightMesh,beacon,beaconB,ramp]=parts.map(m=>m.clone());
    const wheelMesh=RoadModels.wheelBatch(wheels.length);
    group.name='service:flatbed';
    ramp.name='service:ramp';
    wheelMesh.name='service:tires';
    function spinWheels(roll){
      for(let i=0;i<wheels.length;i++){
        const w=wheels[i];
        RoadModels.placeWheel(wheelMesh,i,w.x,w.y,w.z,w.radius,w.tire,roll/w.radius);
      }
      wheelMesh.instanceMatrix.needsUpdate=true;
    }
    spinWheels(0);
    group.add(paintMesh,trimMesh,lightMesh,beacon,beaconB,wheelMesh,ramp);
    return {group,beacon,beaconB,ramp,spinWheels,roll:0,lastZ:null,model:{paintMesh,trimMesh,len:TRUCK_SPEC.len,wid:TRUCK_SPEC.wid}};
  }

  return {vehicle,footprint};
})();
