// 行驶、停放、载运和救援共用车体、轮组、灯具。局部 +Z 指向车头。
const RoadModels = (() => {
  'use strict';
  const {M4, TAU3, V3, addPart, addSeg, bake, boxG, cachedGeo, cylG, matGloss, matGlow, meshOf,
    torusG}=RIG;
  const {fleet,carHeight}=RoadFleet;
  // 车流与停车场按同样的屏幕尺寸切换整车、外饰和远处轮廓。
  const detailPixels=[104,40,0];
  // 车轮、饰条与车窗沿用原来的合批。未贴图的模型把表面种类写进 UV，
  // 同一块玻璃或轮圈的所有顶点都写相同的值，边界不会插值到其他材质。
  let mixedFinish;
  function vehicleFinish(){
    if(!mixedFinish){
      mixedFinish=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.39,metalness:.08});
      mixedFinish.__keep=true;
      SURFACE3.apply(mixedFinish,'mixedProp',true);
      mixedFinish.tideSurface.vehicle=true;
    }
    return mixedFinish;
  }
  function bakeTrim(parts,panes=[]){
    for(const part of parts)part.finish??=SURFACE3.codes.metal;
    for(const part of panes)part.finish=SURFACE3.codes.glass;
    return bake(parts.concat(panes));
  }
  // 静止车辆将简化车轮和车窗一起烘焙，保留原来的 UV 表面编号。
  function parkedWheel(){
    return cachedGeo('rim:parked',()=>{
      const parts=[];
      const rows=[[-.50,.84],[-.40,1],[.40,1],[.50,.84]];
      addPart(parts,FORM3.loft('x',rows.map(([x,r])=>[x,r,r]),12),'#20242a');
      parts[0].finish=SURFACE3.codes.rubber;
      const hub=(r,width,tint,n)=>addPart(parts,new THREE.CylinderGeometry(r,r,width,n),tint,0,0,0,0,0,Math.PI/2);
      hub(.662,1.018,'#b5bcc1',12);
      hub(.565,1.034,'#363b41',10);
      const spokeGeo=new THREE.BoxGeometry(1.073,.456,.114);
      for(let j=0;j<5;j++){
        const a=j*TAU3/5;
        addPart(parts,spokeGeo,'#a3acb2',0,.355*Math.cos(a),.355*Math.sin(a),a+.12);
      }
      hub(.216,1.092,'#858e98',8);
      return bakeTrim(parts);
    });
  }
  // 近处按车系区分钢圈、白边轮胎和双辐合金轮。沿 X 轴对称，左右轮共享转动网格。
  function rimGeometry(style,level){
    return cachedGeo('rim:'+style+':'+level,()=>{
      const rubber='#1c2026',alloy='#c0c7cb',shadow='#303741',parts=[];
      const vintage=style==='vintage',sport=style==='sport',full=level===0;
      const sides=full?40:14,r=sport?.714:vintage?.621:.594;
      const tire=full?[[-.492,.844],[-.449,.946],[-.335,1],[-.171,1],[-.149,.975],[-.127,1],[.127,1],[.149,.975],[.171,1],[.335,1],[.449,.946],[.492,.844]]:
        [[-.49,.86],[-.379,1],[.379,1],[.49,.86]];
      addPart(parts,FORM3.loft('x',tire.map(([x,r])=>[x,r,r]),sides),rubber);
      parts[0].finish=SURFACE3.codes.rubber;
      const disk=(radius,depth,color,y=0,z=0,n=sides)=>
        addPart(parts,new THREE.CylinderGeometry(radius,radius,depth,n),color,0,y,z,0,0,Math.PI/2);
      if(vintage)disk(.837,.993,'#edebde');
      if(sport&&full){
        // 轮胎向内折到轮辋背后，避免实心侧盖挡住制动盘。两侧轮辐连接轮毂和轮缘。
        const fold=[[-.329,.646],[-.462,.694],[-.498,.738],...tire,[.498,.738],[.462,.694],[.329,.646]];
        parts[0].g=FORM3.loft('x',fold.map(([x,r])=>[x,r,r]),sides);
        disk(.633,.707,'#171d25');
        disk(.519,.762,'#727b84');
        disk(.453,.766,'#545e68');
        disk(.279,.779,'#242a32');
        for(let i=0;i<15;i++){
          const a=TAU3*i/15;
          disk(.023,.784,'#232e3b',.48*Math.cos(a),.48*Math.sin(a),6);
        }
        for(const side of [-1,1]){
          const ring=(radius,cx,t,color)=>addPart(parts,torusG(radius,t,6,36),color,side*cx,0,0,0,Math.PI/2);
          ring(.694,.486,.034,shadow);ring(.683,.508,.016,alloy);
          for(let i=0;i<5;i++){
            const a=TAU3*i/5;
            for(const branch of [-1,1]){
              const rows=[[.143,.051,.036,0],[.302,.037,.028,.021],[.518,.034,.027,.085],[.686,.049,.024,.124]];
              const blade=FORM3.loft('y',rows.map(([y,w,h,t])=>[y,h,w,side*(.447+.068*y),branch*t+.089*y]),8,.39);
              addPart(parts,blade,'#aab7c0',0,0,0,a);
            }
            addPart(parts,cylG(.022,.022,.051,6),shadow,side*.526,.125*Math.cos(a),.125*Math.sin(a),0,0,Math.PI/2);
          }
        }
        disk(.179,1.027,alloy,0,0,20);disk(.092,1.054,shadow,0,0,16);
      }else if(sport){
        disk(r,1.012,alloy);disk(r-.065,1.033,shadow);
        for(let i=0;i<5;i++){
          const a=i*TAU3/5;
          addPart(parts,boxG(1.068,.578,.112),alloy,0,.388*Math.cos(a),.388*Math.sin(a),a+.16);
        }
        disk(.183,1.08,alloy,0,0,12);
      }else{
        disk(r,1.012,alloy);disk(r-.065,1.033,shadow);
        disk(r-.106,1.053,vintage?'#92979a':'#858e96');
        for(let i=0;i<8;i++){
          const a=i*TAU3/8;
          disk(.069,1.068,rubber,.392*Math.cos(a),.392*Math.sin(a),6);
          if(full&&!vintage)disk(.034,1.104,alloy,.222*Math.cos(a),.222*Math.sin(a),6);
        }
        const cap=vintage?.292:.162;
        disk(cap,1.092,vintage?alloy:shadow,0,0,12);
        disk(cap*.678,1.119,vintage?'#e8e6d8':alloy,0,0,10);
      }
      if(full)for(const s of [-1,1]){
        addPart(parts,torusG(.894,.012,4,28),'#393d41',s*.478,0,0,0,Math.PI/2);
        parts.at(-1).finish=SURFACE3.codes.rubber;
      }
      return bakeTrim(parts);
    });
  }
  function wheelBatch(count,style){
    const tyre=MobilityModels.model('roadTyre');
    const mesh=style?new THREE.InstancedMesh(rimGeometry(style,0),vehicleFinish(),count):
      new THREE.InstancedMesh(tyre.geometry,tyre.material,count);
    mesh.frustumCulled=false;
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return mesh;
  }
  const rimMatrix=new M4(),rimSteer=new M4(),rimScale=new V3();
  function placeWheel(mesh,i,x,y,z,radius,tire,roll,steer=0){
    rimMatrix.makeRotationX(roll).scale(rimScale.set(tire,radius,radius));
    if(steer)rimMatrix.premultiply(rimSteer.makeRotationY(steer));
    mesh.setMatrixAt(i,rimMatrix.setPosition(x,y,z));
  }
  function writeWheels(mesh,wheel,roll,steer=0){
    const {axles,R,tire,track}=wheel;
    for(let i=0;i<axles.length;i++){
      const turn=i===axles.length-1?steer:0;
      placeWheel(mesh,i*2,-track,R,axles[i],R,tire,roll,turn);
      placeWheel(mesh,i*2+1,track,R,axles[i],R,tire,roll,turn);
    }
    mesh.instanceMatrix.needsUpdate=true;
  }
  function runningGear(spec,roll=0){
    const wheels=wheelBatch(spec.axles.length*2,spec.rim);
    writeWheels(wheels,spec,roll);
    return wheels;
  }
  // 2012 款宝马 Z4 (E89 sDrive35is) 实模解码器（原模作者：MindFluX Studios）
  let z4UnitGeos=null;
  function decodeZ4Bucket(b64){
    const bytes=decodeBase64(b64);
    const dv=new DataView(bytes.buffer);
    let o=0;
    const vc=dv.getUint32(o,true);o+=4;
    const ic=dv.getUint32(o,true);o+=4;
    const pos=new Float32Array(vc*3),nor=new Float32Array(vc*3),col=new Float32Array(vc*3);
    for(let i=0;i<vc*3;i++){pos[i]=dv.getInt16(o,true)/16384;o+=2;}
    for(let i=0;i<vc*3;i++){nor[i]=dv.getInt8(o)/127;o+=1;}
    const toLin=v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);
    for(let i=0;i<vc*3;i++){col[i]=toLin(bytes[o++]/255);}
    const idx=new Uint16Array(ic);
    for(let i=0;i<ic;i++){idx[i]=dv.getUint16(o,true);o+=2;}
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(pos,3));
    g.setAttribute('normal',new THREE.BufferAttribute(nor,3));
    g.setAttribute('color',new THREE.BufferAttribute(col,3));
    g.setIndex(new THREE.BufferAttribute(idx,1));
    g.computeBoundingSphere();
    return g;
  }
  // 原有跑车资源包含完整内饰。按两侧主窗的连通分量降窗，保留三角窗与前后风挡。
  function lowerWindow(g,side){
    const pos=g.attributes.position,idx=g.index.array;
    let seed=0;
    for(let i=1;i<pos.count;i++)if(side*pos.getX(i)>side*pos.getX(seed))seed=i;
    if(side*pos.getX(seed)<.36)return;
    const targets=new Set([seed]);
    let size;
    do{
      size=targets.size;
      for(let i=0;i<idx.length;i+=3){
        const a=idx[i],b=idx[i+1],c=idx[i+2];
        if(targets.has(a)||targets.has(b)||targets.has(c))targets.add(a).add(b).add(c);
      }
    }while(targets.size!==size);
    for(const i of targets){
      const dy=Math.max(0,pos.getY(i)-.482)*.827;
      pos.setXYZ(i,pos.getX(i)+side*dy*.419,pos.getY(i)-dy,pos.getZ(i));
    }
    g.computeBoundingSphere();
  }
  // E89 橡胶组内原装雨刮的三角形区间（左右胶条、摇臂、支座）。保留原资产，
  // 行驶版单独提交停放姿态，扫动时只替换这 328 个面，车窗密封条原位保留。
  function splitZ4Wipers(unit){
    const g=unit.rubber;
    const ranges=[[1070,1082],[1174,1198],[3709,3715],[3747,3819],[3821,3825],
      [3827,3829],[3833,3853],[3900,3916],[3924,3956],[3960,3996],[4108,4132],
      [4161,4169],[4177,4185],[4193,4201],[4281,4297],[4307,4327],[4337,4357]];
    const keep=[],rest=[],indices=g.index.array;
    for(let i=0;i<indices.length;i+=3){
      const target=ranges.some(([a,b])=>i>=a*3&&i<b*3)?rest:keep;
      target.push(indices[i],indices[i+1],indices[i+2]);
    }
    unit.fixed=g.clone().setIndex(keep);
    unit.rest=g.clone().setIndex(rest).toNonIndexed();
  }
  function buildZ4(L,W,paint,rolling){
    if(!z4UnitGeos){
      z4UnitGeos={};
      for(const k of ['body','metal','glass','rubber','lights','tail']){
        if(Z4_MESH_DATA[k])z4UnitGeos[k]=decodeZ4Bucket(Z4_MESH_DATA[k]);
      }
      splitZ4Wipers(z4UnitGeos);
      for(const side of [-1,1])lowerWindow(z4UnitGeos.glass,side);
    }
    const body=[],glass=[],trim=[],lights=[],tail=[];
    const R=W*.1711,tire=W*.1245,track=W*.394;
    const axles=[-L*.2904,L*.2980];
    if(z4UnitGeos){
      addPart(body,z4UnitGeos.body,paint,0,0,0,0,0,0,W,W,L);
      addPart(trim,z4UnitGeos.metal,'#ffffff',0,0,0,0,0,0,W,W,L);
      trim[trim.length-1].finish=SURFACE3.codes.metal;
      addPart(trim,rolling?z4UnitGeos.fixed:z4UnitGeos.rubber,'#ffffff',0,0,0,0,0,0,W,W,L);
      trim[trim.length-1].finish=SURFACE3.codes.rubber;
      addPart(glass,z4UnitGeos.glass,'#ffffff',0,0,0,0,0,0,W,W,L);
      addPart(lights,z4UnitGeos.lights,'#ffffff',0,0,0,0,0,0,W,W,L);
      addPart(tail,z4UnitGeos.tail,'#ffffff',0,0,0,0,0,0,W,W,L);
    }
    return {body,trim,glass,lights,tail,wheel:{axles,R,tire,track},roof:W*.701,lightY:W*.34,glassZ:-L*.05};
  }

  // A lowered side window exposes these parts. All fit inside the existing
  // belt and roof rings and share the trim batch, including the steering rim.
  function cockpit(parts,w,low,high,back,front,kind,detail=true){
    const h=high-low,d=front-back;
    const point=(x,y,z)=>new V3(x*w,low+h*y,back+d*z);
    const fit=(g,c,x,y,z,finish,rx=0)=>{
      addPart(parts,g,c,x*w,low+h*y,back+d*z,rx);
      parts.at(-1).finish=SURFACE3.codes[finish];
    };
    const med=kind==='ambulance',cab=kind==='taxi',coach=kind==='van';
    const textile=med?'#357878':cab?'#6d5652':coach?'#585d67':'#594f48';
    // 中档仍开着同一扇侧窗，只保留从街上能看见的靠背、头枕和仪表台轮廓。
    if(!detail){
      for(const x of [-.2,.2]){
        fit(boxG(.239*w,.445*h,.073*w),textile,x,.221,.28,'cloth',-.13);
        fit(boxG(.153*w,.182*h,.065*w),'#343841',x,.521,.26,'cloth',-.1);
      }
      fit(boxG(.79*w,.052*w,.988*d),'#242a30',0,-.026*w/h,.502,'rubber');
      fit(boxG(.777*w,.21*h,.195*d),'#414853',0,.106,.905,'plastic');
      return;
    }
    const seam=med?'#cbdfd4':cab?'#d9874f':'#a29581';
    const cushion=FORM3.loft('y',[[0,.133*w,.044*w],[.251*h,.129*w,.04*w],
      [.409*h,.106*w,.032*w],[.445*h,.094*w,.028*w]],12,.58);
    for(const s of [-1,1]){
      const x=s*.2;
      fit(cushion,textile,x,.004,.29,'cloth',-.13);
      fit(boxG(.236*w,.044*w,d*.098),textile,x,-.011*w/h,.316,'cloth');
      fit(FORM3.bevel(.253*w,.084*w,d*.326,.026*w),textile,x,-.055*w/h,.443,'cloth');
      fit(boxG(.167*w,.014*w,d*.298),seam,x,-.013*w/h,.452,'cloth');
      fit(boxG(.202*w,.066*w,d*.21),'#2e3842',x,-.112*w/h,.411,'plastic');
      fit(FORM3.cushion(.153*w,.182*h,.065*w),'#343841',x,.521,.26,'cloth',-.1);
      // Raised lateral bolsters follow the recline. Keep the head-rest guides clear.
      for(const side of [-1,1]){
        fit(FORM3.cushion(.038*w,.36*h,.061*w),textile,x+side*.102,.194,.295+.031*w/d,'cloth',-.13);
      }
      fit(FORM3.bevel(.039*w,.052*w,.558*d,.008*w),'#2e3842',s*.369,-.013,.537,'plastic');
      fit(FORM3.bevel(.147*w,.319*h,.019*w,.009),seam,x,.23,.29+.036*w/d,'cloth',-.13);
      for(const j of [-1,1])fit(cylG(.005*w,.005*w,.059*h,6),'#7c888d',x+j*.043,.443,.26,'metal');
      fit(boxG(.042*w,.038*h,.155*d),'#283038',s*.374,.167,.508,'rubber');
      fit(boxG(.026*w,.023*h,.071*d),'#adb4b1',s*.376,.21,.57,'metal');
      fit(boxG(.075*w,.094*h,.143*d),'#fff1d5',s*.26,.939,.591,'plastic',-.07);
    }
    fit(boxG(.79*w,.023*w,.988*d),'#242a30',0,-.133*w/h,.502,'rubber');
    for(const s of [-1,1]){
      fit(boxG(.041*w,.133*w,.962*d),'#2e3541',s*.378,-.088*w/h,.5,'plastic');
      fit(boxG(.763*w,.148*w,.056*d),'#404c57',0,-.064*w/h,s>0?.972:.041,'plastic');
    }
    fit(FORM3.bevel(.129*w,.148*w,d*.588,.022*w),'#404850',0,-.055*w/h,.49,'plastic');
    fit(FORM3.bevel(.098*w,.029*w,d*.274,.011*w),textile,0,.041,.392,'cloth');
    fit(FORM3.bevel(.777*w,.149*h,.195*d,.021*w),'#414853',0,.106,.905,'plastic');
    fit(boxG(.73*w,.023*h,.021*d),'#8f9599',0,.094,.804,'metal');
    fit(boxG(.731*w,.071*h,.126*d),'#26323e',0,.192,.935,'plastic');
    for(const sx of [-.315,.201,.31]){
      fit(boxG(.069*w,.071*h,.009*w),'#151d29',sx,.119,.794,'rubber');
      fit(boxG(.061*w,.013*h,.012*w),'#939791',sx,.122,.794,'metal');
    }
    const dark='#202937';
    fit(FORM3.bevel(.218*w,.119*h,.116*d,.014),dark,-.203,.232,.887,'plastic');
    for(const j of [-1,1]){
      fit(cylG(.031*w,.031*w,.012*w,10),'#8bada9',-.204+j*.047,.26,.823,'plastic',Math.PI/2);
      fit(cylG(.024*w,.024*w,.014*w,10),'#263541',-.204+j*.047,.26,.823,'plastic',Math.PI/2);
      addSeg(parts,point(-.204+j*.047,.26,.823-.01*w/d),point(-.204+j*.058,.26+.015*w/h,.823-.01*w/d),
        .003*w,.002*w,'#ffa969',5);
      fit(boxG(.043*w,.028*h,.022*w),'#c0cac3',j*.082,.247,.829,'metal');
    }
    fit(FORM3.bevel(.139*w,.228*h,.03*w,.012),dark,0,.231,.832,'plastic',.083);
    fit(boxG(.115*w,.151*h,.005*w),cab?'#fb9c4d':'#4d8586',0,.253,.831-.017*w/d,'glass',.083);
    for(let i=0;i<3;i++)fit(boxG(.061*w,.015*h,.004*w),'#d9dfc5',0,.275-i*.033,.831-.022*w/d,'plastic');
    const wheel=RoadFleet.steering(w,h,back,front,kind);
    const cx=wheel.x/w,cy=wheel.y/h,cz=(wheel.z-back)/d,r=wheel.radius;
    addSeg(parts,point(cx,cy,cz),point(cx,.062,.879),.023*w,.032*w,'#212a34',7);
    addSeg(parts,point(cx,cy-.023,cz),point(cx,cy-r*Math.cos(wheel.tilt)/h,cz-r*Math.sin(wheel.tilt)/d),.016*w,.009*w,'#929da1',6);
    fit(torusG(r,.132*r,5,16),'#1d2124',cx,cy,cz,'rubber',wheel.tilt);
    fit(boxG(1.78*r,.054*h,.022*w),'#90969a',cx,cy,cz,'metal');
    fit(cylG(.49*r,.49*r,.028*w,10),dark,cx,cy,cz-.007,'rubber',Math.PI/2+wheel.tilt);
    fit(cylG(.013*w,.015*w,.177*h,7),'#6b7276',0,.118,.584,'metal',-.14);
    fit(FORM3.bevel(.044*w,.044*w,.059*w,.015),dark,0,.214,.582,'rubber');
  }
  // 橙白螺旋直接在滚筒截面上着色，三档共用轴线、锥度和承托位置。
  function mixerDrum(trim,L,W,level){
    const n=[48,20,8][level],rows=[];
    const profile=[[-.29,.19],[-.22,.312],[-.096,.421],[-.062,.436],[.028,.436],[.066,.43],[.139,.385],[.17,.355],[.26,.21]];
    for(let i=0;i<profile.length;i++){
      const [z,r]=profile[i];
      if(i){
        const [pz,pr]=profile[i-1];
        const count=level===2?1:Math.ceil((z-pz)*(level?12:24));
        for(let j=1;j<count;j++){
          const radius=(pr+(r-pr)*j/count)*W;
          rows.push([(pz+(z-pz)*j/count)*L,radius,radius]);
        }
      }
      rows.push([z*L,r*W,r*W]);
    }
    const drum=FORM3.loft('z',rows,n,1,(i,x,y,j)=>{
      if(!i||i===rows.length-1)return [.048,.18,.4];
      return j%(n/2)<n*.167?[.94,.234,.024]:[.827,.845,.791];
    });
    const pos=drum.attributes.position;
    for(let i=0;i<pos.count;i++){
      const a=pos.getZ(i)/L*5.7,x=pos.getX(i),y=pos.getY(i);
      pos.setXY(i,x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a));
    }
    drum.computeVertexNormals();
    addPart(trim,drum,'#ffffff',0,1.028*W,-.17*L,.15);
    trim.at(-1).finish=SURFACE3.codes.gloss;
    if(!level){
      for(const [t,r,c] of [[-.286,.205,'#435366'],[-.202,.334,'#536475'],[-.19,.345,'#aab4bd'],
        [.087,.425,'#b6bfcc'],[.102,.415,'#536475'],[.243,.245,'#435366']]){
        const z=t*L;
        addPart(trim,torusG(r*W,.012*W,7,n),c,0,1.028*W-z*Math.sin(.15),
          -.17*L+z*Math.cos(.15),.15);
      }
    }
  }

  function vehicle(kind,L,W,paint,level=0,rolling=false){
    if(kind==='z4')return buildZ4(L,W,paint,rolling);
    const detail=level===0,distant=level===2;
    const specialTank=kind==='fuelTruck'||kind==='concreteMixer'||kind==='waterTruck'||kind==='fireTruck';
    const patrol=kind==='patrol',spec=patrol?RoadFleet.patrol:fleet[kind],container=kind==='container',truck=kind==='truck'||container||specialTank||!!spec?.cargo;
    const van=kind==='van'||kind==='ambulance'||kind==='camper',pickup=kind==='pickup',taxi=kind==='taxi';
    const body=[],glass=[],trim=[],lights=[],tail=[],axles=[],windshield=[];
    const steel='#a4a9ae',black='#242934';
    const R=spec?.wheel?.R??W*(spec?.radius??(truck?.192:van||pickup?.182:.171)),tire=spec?.wheel?.tire??W*.119;
    const {belt,roof,paneBack,paneFront,topBack,topFront,glassZ,cabBack}=RoadFleet.cabin(kind,L,W);
    const lightY=belt*(truck?.688:kind==='fastback'?.71:kind==='classic'||kind==='compact'?.694:.733);
    const halfW=W*(spec?.half??(truck?.409:van?.397:pickup?.381:.361));
    const box=(set,w,h,d,c,x,y,z)=>addPart(set,boxG(w,h,d),c,x,y,z);
    if(spec?.wheel)axles.push(...spec.wheel.axles);
    else{
      axles.push(-L*(container?.357:truck?.31:.307));
      if(truck)axles.push(-L*(container?.226:.133));
      axles.push(L*(truck?.338:.309));
    }
    const shoulder=coachwork({kind,body,trim,lights,tail,paint,black,steel,L,W,R,axles,belt,lightY,
      cabBack,topFront,paneFront,truck,van,pickup,taxi,detail,distant});
    // 每个高度都按同一截面铺窗和立柱。玻璃有横向拱度，车顶在前后肩线之间连续收坡。
    const utility=truck||van||kind==='offroad',coupe=kind==='fastback',classic=kind==='classic';
    const arc=distant?1:detail?6:3,span=distant?1:detail?12:4,step=arc+span,corners=step*4;
    const B=patrol?-.069*L:coupe?-.017*L:kind==='camper'?cabBack-.007*L:spec?.belt?Math.max(topBack+.102*W,cabBack+(topFront-cabBack)*.26):
      glassZ+L*(truck?-.037:van?.072:pickup?-.061:-.075);
    const lift=utility?.009:coupe?.026:.023;
    const curve=utility?.019:classic?.032:coupe?.056:.047;
    const roofColor=coupe?'#192937':classic||kind==='camper'?'#fff2ce':kind==='compact'||kind==='offroad'?black:null;
    // 侧玻璃从窗台到顶边单调内收。纵向弧度受前后柱实际退距限制，防止顶角反向外翻。
    const sill=utility?.448:coupe?.422:.421;
    const frontBow=Math.min((paneFront-topFront)*.19,(utility?.008:coupe?.041:.03)*W);
    const backBow=Math.min((topBack-paneBack)*.17,(utility?.008:coupe?.045:.028)*W);
    function ring(t,cap=0){
      const arch=4*t*(1-t);
      const rise=(roof-belt-.054*W)*t;
      const taper=t*(.86+.14*t);
      const w=(sill*W+(halfW-sill*W)*taper)*(1-cap);
      const inset=cap*W*(utility?.118:.215);
      const z0=paneBack+(topBack-paneBack)*t-backBow*arch+inset;
      const z1=paneFront+(topFront-paneFront)*t+frontBow*arch-inset;
      const fr=(utility?.076:coupe?.036:.048)*W*(1-cap);
      const br=(utility?.093:coupe?.13:.096)*W*(1-cap);
      const y=belt+(utility?.006:coupe?-.013:-.006)*W+rise+cap*.048*W;
      const waist=z=>utility?0:W*(1-t)*(coupe?.043:.022)*Math.max(0,(paneFront-z)/(paneFront-paneBack))**2;
      const loop=[];
      for(let k=0;k<4;k++){
        const front=k===0||k===3,r=front?fr:br;
        for(let j=0;j<=arc;j++){
          const a=Math.PI/2*(1-k-j/arc);
          const x=(k<2?1:-1)*(w-r)+Math.cos(a)*r;
          const z=(front?z1-r:z0+r)+Math.sin(a)*r;
          loop.push(new V3(x,y+waist(z),z));
        }
        const q=loop.at(-1);
        for(let j=1;j<span;j++){
          const f=j/span,bow=4*f*(1-f);
          if(k%2){
            const x=q.x*(1-2*f),dir=k===1?-1:1;
            const z=q.z+dir*W*curve*bow*(1-cap);
            loop.push(new V3(x,y+waist(z)+W*(lift*t+(utility?0:.021)*(1-t))*bow*(1-cap),z));
          }else{
            const z=k===0?z1-fr-(z1-fr-z0-br)*f:z0+br+(z1-fr-z0-br)*f;
            const slope=(utility?.005:coupe?.032:.023)*W*t*(1-cap);
            loop.push(new V3(q.x,y+waist(z)+bow*slope,z));
          }
        }
      }
      return loop;
    }
    const cache=new Map();
    function section(t){
      if(!cache.has(t))cache.set(t,ring(t));
      return cache.get(t);
    }
    function band(set,color,rings,first=0,total=corners,shade=null,closed=false){
      const xyz=[],ix=[],col=[],n=total===corners?total:total+1;
      for(let i=0;i<rings.length;i++)for(let j=0;j<n;j++){
        const p=rings[i][(j+first)%corners];
        xyz.push(p.x,p.y,p.z);
        if(shade)col.push(shade[i],shade[i],shade[i]);
        if(i&&j<total){
          const a=(i-1)*n+j,b=(i-1)*n+(j+1)%n;
          ix.push(a,b,b+n,a,b+n,a+n);
        }
      }
      if(closed){
        const start=(rings.length-1)*n,center=xyz.length/3;
        xyz.push(0,roof,(topBack+topFront)*.5);
        for(let j=0;j<n;j++)ix.push(start+j,start+(j+1)%n,center);
      }
      const g=MeshKit.geometry({position:xyz,index:ix,color:shade?col:null});
      g.computeVertexNormals();
      addPart(set,g,color);
    }
    const levels=detail?[.044,.18,.38,.59,.77,.885,.959]:[.044,.38,.77,.959];
    const skirt=section(0).map(p=>new V3(p.x*(utility?1.017:1.033),belt-.093*W,p.z));
    band(body,paint,[skirt,section(0)]);
    band(trim,'#222c36',[section(0),section(.044)]);
    band(trim,'#17212a',[section(.959),section(1)]);
    // 顶面同心收口，避免平板车顶和四周一圈突起的帽檐。
    const cap=[section(1)];
    for(const u of detail?[.022,.061,.122,.226,.397,.578,.753]:[.078,.31,.67]){
      const loop=ring(1,u);
      for(const v of loop)v.y=roof-(roof-v.y)*(1-u)**2.8;
      cap.push(loop);
    }
    band(roofColor?trim:body,roofColor||paint,cap,0,corners,null,true);
    const glassTint=utility?'#304b57':coupe?'#192d3f':'#273d4c';
    for(let k=0;k<4;k++){
      const edge=k*step+arc;
      band(body,paint,levels.map(section),k*step,arc);
      if(k%2){
        const clear=rolling&&!distant&&k===3;
        band(clear?windshield:glass,clear?(utility?'#658597':'#446080'):glassTint,levels.map(section),edge,span,
          levels.map(t=>.56+.88*t));
        if(!distant)for(const j of [0,span]){
          const path=levels.map(t=>section(t)[(edge+j)%corners]);
          addPart(trim,FORM3.tube(path,.006*W,6),black);
        }
        continue;
      }
      // 在车门分界处切开窗带，不在侧窗中间悬一根柱子。
      const right=k===0;
      const pane=(t,a,b)=>{
        const row=section(t),p=row[edge],q=row[edge+span];
        const zMin=Math.min(p.z,q.z),zMax=Math.max(p.z,q.z);
        const lo=Math.max(zMin,Math.min(zMax,a)),hi=Math.max(lo,Math.min(zMax,b));
        const sample=[];
        for(let j=0;j<=span;j++){
          const z=right?hi-(hi-lo)*j/span:lo+(hi-lo)*j/span;
          const u=Math.min(span,Math.max(0,(z-p.z)/(q.z-p.z)*span)),i=Math.min(span-1,Math.floor(u));
          sample.push(row[edge+i].clone().lerp(row[edge+i+1],u-i));
        }
        return sample;
      };
      const side=(set,c,ts,from,to)=>band(set,c,ts.map(t=>pane(t,from(t),to(t))),0,span,
        set===glass?ts.map(t=>.56+.94*t):null);
      const low=()=>-L,high=()=>L,split=()=>B+.019*W;
      if(!truck){
        side(kind==='ambulance'?body:glass,kind==='ambulance'?paint:glassTint,levels,low,()=>B-.019*W);
        side(trim,black,levels,()=>B-.019*W,split);
      }
      const lowered=!distant&&!right&&!patrol;
      const clearSide=rolling&&(right||patrol)&&!distant;
      side(clearSide?windshield:glass,clearSide?'#3c586d':glassTint,lowered?[.044,.18,.228]:levels,truck?low:split,high);
      if(lowered)side(trim,'#91a9b7',[.228,.245],truck?low:split,high);
      if(!right&&!distant){
        // 仪表台向前延伸至风挡根部，封住座舱与发动机盖之间的缝。
        const lip=section(.044).slice(3*step+arc).concat(section(.044)[0]);
        const cowl=lip.map(v=>new V3(v.x*.995,v.y-.002*W,v.z-.003*W));
        const inner=cowl.map(v=>new V3(v.x*.936,belt+.013*W,topFront-.022*W));
        band(trim,'#242e38',[cowl,inner],0,span);

        if(van)box(trim,W*.775,roof-belt-.081*W,.041*L,'#333f4b',0,(belt+roof-.039*W)/2,cabBack-.034*L);
        cockpit(trim,W,belt,roof-.06*W,cabBack,topFront,kind,detail);
      }
      if(!distant&&(van||kind==='wagon'||kind==='offroad')){
        const path=levels.map(t=>pane(t,-.234*L,-.234*L)[0]);
        addPart(trim,FORM3.tube(path,.012*W,6),black);
      }
    }
    function finish(){
      for(const part of trim)if(part.c===black)part.finish=SURFACE3.codes.rubber;
      const rim=truck||kind==='offroad'||pickup?'steel':kind==='classic'||kind==='camper'?'vintage':
        kind==='fastback'||kind==='wagon'?'sport':null;
      return {body,trim,glass,windshield,lights,tail,wheel:{axles,R,tire,rim,track:spec?.wheel?.track??W*.5-tire*.552},roof,lightY,glassZ};
    }
    fleetFittings({kind,L,W,belt,roof,topBack,topFront,paint,black,steel,body,trim,glass,lights,tail,detail,distant,truck});
    if(distant)return finish();
    for(const s of [-1,1]){
      const A=(x,y,z)=>new V3(x*s,y,z);
      const sillLine=section(0).slice((s===1?0:2*step)+arc,(s===1?0:2*step)+arc+span+1);
      addPart(trim,FORM3.tube(sillLine,.005*W,5),classic||taxi?steel:black);
      if(truck){
        // 踏步错层，踏面和侧壁分别受光。上门槛按前轮行程收口。
        for(const [h,x] of [[.13,.482],[.194,.46]]){
          addPart(trim,FORM3.bevel(.104*W,.034*W,.112*L,.009*W),black,s*W*x,W*h,L*.207);
          addPart(trim,FORM3.bevel(.088*W,.008*W,.1*L,.002*W),steel,s*W*(x+.006),W*(h+.018),L*.207);
        }
        if(detail){
          const path=[[.165,.271],[.165,.532],[.175,.552],[.24,.552],[.35,.552],[.432,.552]]
            .map(([t,y])=>A(shoulder(t*L,y*W)+.002*W,y*W,t*L));
          addPart(trim,FORM3.tube(path,.003*W,6),black);
          addPart(trim,FORM3.bevel(.041*W,.279*W,.024*L,.011*W),black,s*.429*W,.811*W,.177*L);
          for(const y of [.715,.916])addSeg(trim,A(.429*W,y*W,.171*L),A(.466*W,y*W,.171*L),.007*W,.007*W,steel,6);
          addSeg(trim,A(.466*W,.715*W,.171*L),A(.466*W,.916*W,.171*L),.008*W,.008*W,steel,8);
        }
      }
      const doorFront=truck?.412*L:Math.min(paneFront-.044*L,.204*L);
      const two=pickup||kind==='compact'||classic||truck;
      const rear=truck?.165*L:Math.max(B,-.189*L);
      const handleZ=truck?.207*L:rear+.044*L;
      if(detail&&!truck){
        const paths=[rear,doorFront];
        if(!two&&!van&&B>-.18*L)paths.push(-.238*L);
        for(const z of paths){
          const pts=[];
          for(let j=0;j<=22;j++){
            const y=belt-.027*W-(belt-.179*W)*j/22;
            const face=shoulder(z,y);
            if(!face)break;
            pts.push(A(face+.00045*W,y,z));
          }
          if(pts.length>1)addPart(trim,FORM3.tube(pts,.00132*W,5),'#363f4a');
        }
      }
      for(const z of (van||two?[handleZ]:[handleZ,-.19*L])){
        const y=belt-(coupe?.074:.089)*W,x=shoulder(z,y);
        if(!x)continue;
        addPart(trim,FORM3.bevel(.008*W,.024*W,.093*W,.004*W),black,s*x,y,z);
        addPart(classic||utility?trim:body,FORM3.bevel(.013*W,.015*W,.086*W,.005*W),
          classic||utility?steel:paint,s*(x+.007*W),y+.004*W,z);
      }
      {
        const z=paneFront-L*(coupe?.062:.05);
        if(truck){
          // 商用车的双臂长镜，镜脚与窗柱接合。
          for(const h of [.081,.281])addSeg(trim,A(W*.426,belt+h*W,z+.029*L),A(W*.511,belt+h*W,z),.009*W,.009*W,black,6);
          addPart(trim,FORM3.bevel(.069*W,.234*W,.064*W,.016*W),black,s*W*.511,belt+.181*W,z);
          box(glass,W*.053,W*.172,.006,steel,s*W*.511,belt+.194*W,z-.033*W);
          box(glass,W*.053,W*.031,.006,steel,s*W*.511,belt+.087*W,z-.033*W);
        }else{
          addSeg(trim,A(W*(utility?.427:.397),belt-.011*W,z),A(W*.487,belt+.056*W,z),.012*W,.014*W,black,8);
          addPart(coupe?trim:body,FORM3.loft('z',[[-.039*W,.042*W,.022*W],[-.021*W,.048*W,.025*W],
            [.019*W,.039*W,.019*W],[.038*W,.021*W,.009*W]],18,.72),coupe?black:paint,s*W*.493,belt+.064*W,z);
          addPart(glass,FORM3.bevel(.075*W,.036*W,.007*W,.003*W),steel,s*W*.493,belt+.064*W,z-.039*W);
        }
        if(detail&&(!rolling||patrol)){
          const pane=(u,t)=>{
            const row=section(t),i=3*step+arc;
            const v=span*(.5+.5*s*u),j=Math.floor(v);
            const pt=row[i+j].clone().lerp(row[(i+j+1)%corners],v-j);
            pt.z+=.008*W;
            return pt;
          };
          addSeg(trim,pane(.66,.044),pane(.31,.18),.005*W,.004*W,black,6);
          addPart(trim,FORM3.tube([.075,.24,.43,.63,.85].map(u=>pane(u,.138+.062*u)),.004*W,5),black);
        }
      }
      if(truck){
        box(lights,W*.068,W*.024,.018*L,'#ffb743',s*.322*W,roof-.034*W,topFront);
        if(detail){
          // 进风百叶与驾驶室分缝错开，把手下方保留检修盖。
          addPart(trim,FORM3.bevel(.017*W,.123*W,.062*L,.008*W),black,s*.484*W,.341*W,.202*L);
          for(let i=0;i<4;i++)box(trim,W*.012,W*.008,L*.051,steel,s*W*.493,W*(.304+i*.025),L*.202);
          for(const z of [-.421,-.246,-.073,.086])
            box(lights,W*.021,W*.025,L*.03,'#ffad42',s*W*.421,W*.469,z*L);
        }
      }
      if(detail&&kind==='truck'){
        for(let k=0;k<6;k++)box(trim,.015,W*.814,L*.012,'#8a9499',s*.486*W,.967*W,L*(-.43+.097*k));
        box(trim,.026,W*.782,.034,'#a8a59d',s*.235*W,.98*W,-L*.482);
        // 侧防卷入防护栏 + 挡泥板
        for(let bar=0;bar<2;bar++)box(trim,.024,W*.045,L*.36,steel,s*W*.455,W*(.22+bar*.08),-L*.04);
        box(trim,W*.20,W*.19,.018,black,s*W*.37,W*.16,-L*.435);
      }
      if(!truck&&!coupe){
        // 后轮后挡泥板 + 排气管尾喉（右侧）
        box(trim,W*.15,W*.13,.014,black,s*W*.39,W*.14,-L*.425);
        if(s===1&&!coupe&&kind!=='compact'&&!van){
          addPart(trim,cylG(W*.029,W*.029,L*.024,12),steel,s*W*.28,W*.139,-L*.483,Math.PI/2);
          addPart(trim,cylG(W*.022,W*.022,L*.003,12),black,s*W*.28,W*.139,-L*.495,Math.PI/2);
        }
      }
    }
    // 后保险杠下扩散唇 + 高位刹车灯
    if(!truck&&!coupe){
      addPart(tail,FORM3.bevel(W*.18,W*.018,.01*L,W*.005),'#ff3228',0,roof-.035*W,topBack-.008*L);
    }
    if(kind==='sedan'){
      // 轿车车顶鲨鱼鳍天线
      addPart(body,FORM3.bevel(W*.028,W*.042,L*.044,W*.009),paint,0,roof+.016*W,topBack+.06*L,-.24,0,0);
    }
    if(van){
      // 双开尾门的中缝跨过后窗，锁扣落在下半扇门上。
      addPart(trim,boxG(.023*W,roof-belt-.047*W,.018*W),black,0,(belt+roof-.036*W)/2,
        (paneBack+topBack)/2,Math.atan2(topBack-paneBack,roof-belt-.06*W));
      if(detail){
        box(trim,.008*W,.207*W,.008*L,black,0,.349*W,-.495*L);
        box(trim,.102*W,.026*W,.012*L,black,.081*W,.384*W,-.498*L);
        for(const s of [-1,1]){
          box(trim,.018*W,.019*W,.363*L,steel,s*.49*W,.477*W,-.167*L);
          box(trim,.026*W,.108*W,.019*L,black,s*.49*W,.413*W,-.046*L);
        }
      }
    }
    if(kind==='van'){
      // 面包车车顶双纵向行李架导轨与加强筋
      for(const s of [-1,1])addPart(trim,FORM3.bevel(W*.032,W*.028,L*.54,W*.008),black,s*halfW*.78,roof+.014*W,(topBack+topFront)*.5);
    }
    // 中档保留轮拱、窗柱、后视镜、格栅和原灯组。专用上装由 profile 低面数组装。
    if(!detail)return finish();
    if(container){
      // 侧壁压筋、四角角件及对开门锁杆。箱顶、车轮和车道沿用原有净高与包络。
      const front=.117*L,rear=-.473*L,center=(front+rear)/2;
      box(body,W*.94,1.013,front-rear,paint,0,1.023,center);
      for(const s of [-1,1]){
        for(let k=0;k<13;k++){
          box(body,.029,.938,.088,'#c2c7c6',s*W*.474,1.022,rear+(k+.5)*(front-rear)/13);
        }
        for(const y of [.529,1.527]){
          box(body,.046,.066,front-rear,paint,s*W*.467,y,center);
          for(const z of [front,rear])box(trim,.071,.074,.077,steel,s*W*.454,y,z);
        }
        box(trim,.075,.147,.79,steel,s*.399,.273,.021);
        box(trim,W*.45,.924,.024,'#737875',s*W*.232,1.023,rear-.014);
        for(const dx of [.103,.373]){
          box(trim,.023,.878,.024,steel,s*dx,1.019,rear-.033);
          box(trim,.116,.021,.024,black,s*(dx-.046),.787,rear-.052);
        }
      }
    }else if(kind==='fuelTruck'){
      // 油罐车：椭圆形封头储油罐 + 鞍座支架 + 顶部走道护栏 + 人孔盖 + 侧输油管 + 危险品标牌 + 后阀箱
      const z0=-L*.45,z1=L*.11,zc=(z0+z1)*.5,tl=z1-z0;
      const tankRows=[
        [z0-.035*L,W*.14,W*.11,0,W*.98],
        [z0-.012*L,W*.34,W*.27,0,W*.98],
        [z0+.025*L,W*.44,W*.35,0,W*.98],
        [z1-.025*L,W*.44,W*.35,0,W*.98],
        [z1+.012*L,W*.34,W*.27,0,W*.98],
        [z1+.035*L,W*.14,W*.11,0,W*.98]
      ];
      addPart(trim,FORM3.loft('z',tankRows,20,.92),'#cdd5da');
      // 罐体醒目红白防爆涂装带与紧固钢带
      addPart(trim,FORM3.loft('z',[
        [zc-.10*L,W*.448,W*.356,0,W*.98],[zc+.10*L,W*.448,W*.356,0,W*.98]
      ],20,.92),'#d83226');
      for(const rz of [-.34,-.18,-.02]){
        addPart(trim,FORM3.loft('z',[
          [L*rz-.016,W*.452,W*.36,0,W*.98],[L*rz+.016,W*.452,W*.36,0,W*.98]
        ],20,.92),'#59626b');
        // 顶部人孔盖 + 呼吸阀
        addPart(trim,cylG(W*.11,W*.12,W*.08,12),'#5a636c',0,W*1.35,L*rz);
        addPart(trim,cylG(W*.07,W*.07,W*.05,10),steel,0,W*1.40,L*rz);
      }
      // 顶部防滑检修走道与两侧折叠护栏
      box(trim,W*.34,W*.025,tl*.88,'#4b535c',0,W*1.34,zc);
      for(const s of [-1,1]){
        addSeg(trim,new V3(s*W*.24,W*1.45,z0+.04*L),new V3(s*W*.24,W*1.45,z1-.04*L),.014*W,.014*W,steel,6);
        for(const pz of [z0+.06*L,zc,z1-.06*L])addSeg(trim,new V3(s*W*.24,W*1.32,pz),new V3(s*W*.24,W*1.45,pz),.012*W,.012*W,steel,6);
        // 侧输油软管筒 + 防卷入侧杠 + 挡泥板
        addPart(trim,cylG(W*.055,W*.055,tl*.84,10),'#6f7a85',s*W*.44,W*.62,zc,Math.PI/2,0,0);
        box(trim,W*.03,W*.05,L*.34,steel,s*W*.44,W*.34,-L*.03);
        box(trim,W*.18,W*.22,.02,black,s*W*.36,W*.20,-L*.44);
      }
      // 副车架鞍座 + 尾部阀门箱 + 登罐爬梯 + 危险品菱形标牌 + 尾部警示灯
      box(trim,W*.76,W*.14,tl+.04,'#384048',0,W*.56,zc);
      addPart(trim,FORM3.bevel(W*.52,W*.26,W*.12,W*.02),'#4d5660',0,W*.56,z0-.03);
      // 标牌固定在封头外端，避免埋进弧面。
      for(const [d,c,offset] of [[.208,'#372f2d',.037],[.175,'#f98a24',.04]])
        addPart(trim,boxG(W*d,W*d,.008),c,0,W*.98,z0-L*offset,0,0,Math.PI/4);
      box(trim,W*.17,W*.012,.007,black,0,W*.98,z0-L*.042);
      for(const lx of [.24,.36])addSeg(trim,new V3(W*lx,W*.50,z0-.04),new V3(W*lx,W*1.36,z0-.02),.013*W,.013*W,steel,6);
      for(let r=0;r<5;r++)addSeg(trim,new V3(W*.24,W*(.62+r*.15),z0-.035),new V3(W*.36,W*(.62+r*.15),z0-.035),.01*W,.01*W,steel,5);
      addPart(trim,cylG(W*.035,W*.035,W*.78,8),steel,-W*.43,W*.92,L*.13); // 驾驶室后排气管
      for(const s of [-1,1])
        box(lights,W*.071,W*.031,.019,'#ffaa2c',s*.184*W,W*1.312,z0+.018*L);
      for(const s of [-1,1])box(tail,W*.14,W*.06,.02,'#ff3428',s*W*.34,W*.42,-L*.485);
    }else if(kind==='concreteMixer'){
      // 水泥搅拌车：梨形双锥放样滚筒 + 螺旋橙白条纹 + 前后 A 字支架 + 高位水箱 + 进料斗 + 卸料溜槽 + 爬梯
      mixerDrum(trim,L,W,0);
      // 副车架纵梁 + 前减速机座 + 后龙门托架 + 高位清洗水箱
      box(trim,W*.82,W*.13,L*.60,'#3b424a',0,W*.53,-L*.175);
      addPart(trim,FORM3.bevel(W*.44,W*.44,W*.16,W*.03),'#2d5d8c',0,W*.76,L*.07);
      addPart(trim,FORM3.loft('x',[[-.32,.063],[-.305,.112],[-.26,.149],[.26,.149],[.305,.112],[.32,.063]]
        .map(([x,r])=>[x*W,r*W,r*W]),32),'#c7d0d6',0,W*1.12,L*.07);
      addPart(trim,FORM3.tube([[.32,1.12,.07],[.377,1.09,.071],[.406,.964,.07],[.405,.722,.062],
        [.421,.636,.025],[.429,.632,-.157],[.409,.66,-.36]].map(([x,y,z])=>new V3(x*W,y*W,z*L)),.013*W,7),black);
      for(const s of [-1,1]){
        addPart(trim,torusG(.15*W,.01*W,6,24),black,s*.205*W,W*1.12,L*.07,0,Math.PI/2);
        addSeg(trim,new V3(s*.36*W,W*.57,L*.107),new V3(s*.194*W,W*1.107,L*.07),.035*W,.029*W,'#3f5361',10);
      }
      for(const s of [-1,1]){
        addSeg(trim,new V3(s*W*.38,W*.56,-L*.41),new V3(s*W*.26,W*.96,-L*.39),.035*W,.035*W,'#2d5d8c',8);
        box(trim,W*.03,W*.05,L*.34,steel,s*W*.44,W*.34,-L*.03);
        box(trim,W*.18,W*.22,.02,black,s*W*.36,W*.20,-L*.44);
      }
      // 滚筒两圈钢带下方各有一对承重托轮，支承座落在副车架上。
      for(const t of [-.195,.093])for(const s of [-1,1]){
        const z=L*(t-.17),y=W*(t<0?.768:.67);
        addPart(trim,FORM3.bevel(.112*W,y-.561*W,.055*L,.011*W),'#344350',s*.264*W,(y+.561*W)*.5,z);
        addPart(trim,cylG(.07*W,.07*W,.052*L,18),'#859296',s*.264*W,y,z,Math.PI/2);
        addPart(trim,cylG(.027*W,.027*W,.058*L,10),black,s*.264*W,y,z,Math.PI/2);
      }
      // 尾部加料漏斗 + 倾斜卸料溜槽 + 尾部爬梯
      addPart(trim,new THREE.CylinderGeometry(.191*W,.082*W,.232*W,24,1,true),'#647583',0,W*1.28,-L*.43);
      addPart(trim,torusG(.19*W,.013*W,6,28),steel,0,W*1.396,-L*.43,Math.PI/2);
      addPart(trim,cylG(.158*W,.085*W,.162*W,24),'#29333b',0,W*1.247,-L*.43);
      const channel=new THREE.CylinderGeometry(.135*W,.102*W,.195*L,18,1,true,Math.PI/2,Math.PI);
      addPart(trim,channel,steel,0,W*.753,-L*.477,Math.PI/2-.48);
      const inside=channel.clone();
      inside.setIndex(Array.from(inside.index.array).reverse());inside.computeVertexNormals();
      addPart(trim,inside,'#576371',0,W*.753,-L*.477,Math.PI/2-.48);
      for(const lx of [.22,.34])addSeg(trim,new V3(W*lx,W*.48,-L*.455),new V3(W*lx,W*1.32,-L*.455),.013*W,.013*W,steel,6);
      for(let r=0;r<5;r++)addSeg(trim,new V3(W*.22,W*(.60+r*.15),-L*.455),new V3(W*.34,W*(.60+r*.15),-L*.455),.01*W,.01*W,steel,5);
      for(const s of [-1,1])box(tail,W*.14,W*.06,.02,'#ff3428',s*W*.34,W*.42,-L*.485);
    }else if(kind==='waterTruck'){
      // 洒水车：圆封头椭圆水罐 + 蓝白市政条纹 + 尾部作业平台与护栏 + 高射水炮 + 喷淋横杆 + 车顶警示灯
      const z0=-L*.38,z1=L*.11,zc=(z0+z1)*.5,tl=z1-z0;
      const wRows=[
        [z0-.03*L,W*.15,W*.12,0,W*.95],[z0-.01*L,W*.33,W*.26,0,W*.95],
        [z0+.025*L,W*.43,W*.34,0,W*.95],[z1-.025*L,W*.43,W*.34,0,W*.95],
        [z1+.01*L,W*.33,W*.26,0,W*.95],[z1+.03*L,W*.15,W*.12,0,W*.95]
      ];
      addPart(trim,FORM3.loft('z',wRows,20,.92),'#edf4f8');
      addPart(trim,FORM3.loft('z',[
        [zc-.10*L,W*.438,W*.348,0,W*.95],[zc+.10*L,W*.438,W*.348,0,W*.95]
      ],20,.92),'#2a8ed1');
      addPart(trim,cylG(W*.11,W*.11,W*.08,12),'#2a8ed1',0,W*1.31,zc);
      box(trim,W*.80,W*.12,tl+.06,'#3c454e',0,W*.54,zc);
      // 尾部作业平台 + U 型护栏 + 后置洒水高炮
      box(trim,W*.88,W*.07,L*.11,'#535d68',0,W*.58,-L*.435);
      for(const s of [-1,1]){
        addSeg(trim,new V3(s*W*.42,W*.60,-L*.48),new V3(s*W*.42,W*1.04,-L*.48),.014*W,.014*W,steel,6);
        addSeg(trim,new V3(s*W*.42,W*1.04,-L*.48),new V3(s*W*.42,W*1.04,-L*.39),.014*W,.014*W,steel,6);
        addPart(trim,cylG(W*.048,W*.048,tl*.82,8),'#2e84be',s*W*.42,W*.62,zc,Math.PI/2,0,0);
        box(trim,W*.18,W*.20,.02,black,s*W*.36,W*.20,-L*.44);
      }
      addSeg(trim,new V3(-W*.42,W*1.04,-L*.48),new V3(W*.42,W*1.04,-L*.48),.014*W,.014*W,steel,6);
      addPart(trim,cylG(W*.04,W*.05,W*.34,10),steel,0,W*.76,-L*.44);
      addPart(trim,cylG(W*.035,W*.045,W*.28,10),'#d4a238',0,W*.96,-L*.47,-Math.PI/2-.32,0,0);
      // 尾部低位喷淋横杆 + 左右鸭嘴喷头 + 车顶工程警示灯
      box(trim,W*.96,W*.06,W*.06,'#5c6873',0,W*.38,-L*.49);
      for(const s of [-1,1]){
        addPart(trim,cylG(W*.045,W*.025,W*.09,8),steel,s*W*.44,W*.38,-L*.50,Math.PI/2,0,s*.4);
        box(tail,W*.14,W*.06,.02,'#ff3428',s*W*.34,W*.45,-L*.485);
      }
      addPart(trim,FORM3.bevel(W*.34,W*.04,W*.18,W*.01),black,0,roof+.02*W,glassZ);
      addPart(lights,FORM3.bevel(W*.26,W*.09,W*.13,W*.02),'#ffbe38',0,roof+.07*W,glassZ);
    }else if(kind==='fireTruck'){
      // 消防车（重型主战水罐车）：红白反光涂装 + 中置泵房控制板 + 卷帘器材厢 + 车顶云梯 + 高射水炮 + 红白蓝爆闪警灯
      const white='#f4f1e6',chrome='#c5cdd2',brass='#d8a846',dark='#262c34';
      const boxZ0=-L*.47,boxZ1=L*.065,boxLen=boxZ1-boxZ0,boxZc=(boxZ0+boxZ1)*.5;
      // 中置泵房控制区（驾驶室与器材厢之间）
      addPart(trim,FORM3.bevel(W*.93,W*.82,L*.082,W*.02),steel,0,W*.92,L*.11);
      for(const s of [-1,1]){
        box(trim,W*.03,W*.56,L*.07,dark,s*W*.462,W*.90,L*.11);
        for(let g=0;g<3;g++){
          addPart(trim,cylG(W*.028,W*.028,W*.018,8),white,s*W*.478,W*1.06,L*(.088+g*.022),0,0,Math.PI/2);
          addPart(trim,cylG(W*.036,W*.036,W*.05,10),brass,s*W*.478,W*.76,L*(.088+g*.022),0,0,Math.PI/2);
        }
        // 驾驶室侧白/黄反光条与车顶镀铬气喇叭
        box(trim,W*.018,W*.065,L*.32,white,s*W*.488,belt*.88,L*.31);
        box(trim,W*.020,W*.022,L*.32,'#e8dc42',s*W*.490,belt*.81,L*.31);
        addPart(trim,cylG(W*.026,W*.012,L*.075,8),chrome,s*W*.26,roof+.04*W,glassZ+.02*L,Math.PI/2,0,0);
        // 车头中网红蓝频闪灯
        box(lights,W*.09,W*.042,.02,s<0?'#ff2d22':'#288eff',s*W*.15,lightY+.04*W,L*.502);
      }
      // 前镀铬重型保险杠与白顶盖
      addPart(trim,FORM3.bevel(W*.98,W*.13,L*.045,W*.02),chrome,0,W*.26,L*.498);
      addPart(trim,FORM3.bevel(W*.82,W*.055,L*.24,W*.02),white,0,roof+.008*W,glassZ);
      // 驾驶室顶部红白蓝多腔应急长排警灯条
      addPart(trim,FORM3.bevel(W*.76,W*.042,W*.16,W*.012),dark,0,roof+.035*W,glassZ+.055*L);
      addPart(lights,FORM3.bevel(W*.25,W*.085,W*.13,W*.018),'#ff2820',-W*.23,roof+.088*W,glassZ+.055*L);
      addPart(lights,FORM3.bevel(W*.18,W*.080,W*.12,W*.016),'#ffffff',0,roof+.086*W,glassZ+.055*L);
      addPart(lights,FORM3.bevel(W*.25,W*.085,W*.13,W*.018),'#2688ff',W*.23,roof+.088*W,glassZ+.055*L);
      // 后部主消防器材厢（红漆主体 + 白色顶帽 + 两侧铝合金卷帘门 + 顶部护栏）
      addPart(body,FORM3.bevel(W*.96,W*.88,boxLen,W*.03),paint,0,W*.97,boxZc);
      addPart(trim,FORM3.bevel(W*.92,W*.08,boxLen-.02,W*.02),white,0,W*1.41,boxZc);
      const bays=[
        {z:boxZ1-boxLen*.18,len:boxLen*.25,y0:W*.50,y1:W*1.26},
        {z:boxZc-.04*L,len:boxLen*.36,y0:W*.78,y1:W*1.26},
        {z:boxZ0+boxLen*.13,len:boxLen*.18,y0:W*.50,y1:W*1.26}
      ];
      for(const s of [-1,1]){
        // 顶部两侧水带槽护栏与白黄反光警示边线
        addSeg(trim,new V3(s*W*.44,W*1.48,boxZ0+.03*L),new V3(s*W*.44,W*1.48,boxZ1-.02*L),W*.012,W*.012,chrome,6);
        box(trim,W*.018,W*.065,boxLen-.03,white,s*W*.484,W*1.32,boxZc);
        box(trim,W*.020,W*.024,boxLen-.03,'#e8dc42',s*W*.486,W*1.26,boxZc);
        for(const b of bays){
          const bh=b.y1-b.y0,by=(b.y0+b.y1)*.5;
          box(trim,W*.024,bh+W*.03,b.len+W*.03,dark,s*W*.476,by,b.z);
          const slats=Math.max(4,Math.round(bh/(W*.075)));
          for(let k=0;k<slats;k++){
            const sy=b.y0+(k+.5)*bh/slats;
            box(trim,W*.020,bh/slats-W*.01,b.len,k%2?'#cfd6da':'#b8c1c6',s*W*.484,sy,b.z);
          }
          box(trim,W*.028,W*.02,b.len*.72,chrome,s*W*.490,b.y0+W*.035,b.z);
        }
        // 后轮后挡泥板 + 尾灯组 + 顶部后爆闪警灯
        box(trim,W*.22,W*.22,.02,black,s*W*.38,W*.19,-L*.43);
        box(trim,W*.09,W*.24,.03,dark,s*W*.42,W*.76,boxZ0-.01);
        box(tail,W*.06,W*.08,.025,'#ff2c24',s*W*.42,W*.83,boxZ0-.02);
        box(lights,W*.06,W*.06,.025,'#ff9f24',s*W*.42,W*.75,boxZ0-.02);
        addPart(lights,FORM3.bevel(W*.13,W*.055,W*.045,W*.01),s<0?'#ff2d22':'#ffae1f',s*W*.36,W*1.41,boxZ0-.015);
      }
      // 尾部防滑踏板 + 红黄斜纹警示块 + 后卷帘门 + 登顶爬梯
      addPart(trim,FORM3.bevel(W*.98,W*.075,L*.06,W*.015),steel,0,W*.36,boxZ0-.028);
      for(let i=-3;i<=3;i++)box(trim,W*.11,W*.18,.02,i%2?'#e8dc42':'#c8241d',i*W*.12,W*.54,boxZ0-.01);
      box(trim,W*.48,W*.58,.025,dark,0,W*.96,boxZ0-.008);
      for(let k=0;k<6;k++)box(trim,W*.44,W*.072,.022,k%2?'#cfd6da':'#b8c1c6',0,W*(.71+k*.088),boxZ0-.014);
      for(const lx of [.25,.35])addSeg(trim,new V3(W*lx,W*.42,boxZ0-.035),new V3(W*lx,W*1.40,boxZ0-.035),W*.011,W*.011,chrome,6);
      for(let r=0;r<5;r++)addSeg(trim,new V3(W*.25,W*(.54+r*.18),boxZ0-.035),new V3(W*.35,W*(.54+r*.18),boxZ0-.035),W*.009,W*.009,chrome,5);
      // 车顶铝合金伸缩云梯 + 右侧吸水管
      for(const lx of [-.27,-.07])addPart(trim,FORM3.bevel(W*.032,W*.065,boxLen*.96,W*.008),'#dce2e6',W*lx,W*1.47,boxZc);
      for(let k=0;k<9;k++)addPart(trim,cylG(W*.011,W*.011,W*.21,6),chrome,-W*.17,W*1.47,boxZ0+boxLen*(.08+k*.105),0,0,Math.PI/2);
      addPart(trim,cylG(W*.045,W*.045,boxLen*.90,10),dark,W*.29,W*1.46,boxZc,Math.PI/2,0,0);
      for(const cz of [boxZ0+boxLen*.06,boxZ1-boxLen*.06])addPart(trim,cylG(W*.054,W*.054,W*.06,10),brass,W*.29,W*1.46,cz,Math.PI/2,0,0);
      // 车载高射水炮（喷口位于 (0, W*1.56, L*0.24)）
      addPart(trim,cylG(W*.11,W*.13,W*.07,10),steel,0,W*1.43,L*.09);
      addPart(body,cylG(W*.055,W*.062,W*.18,10),paint,0,W*1.51,L*.09);
      addPart(trim,FORM3.bevel(W*.13,W*.09,W*.12,W*.02),dark,0,W*1.58,L*.09);
      addPart(body,cylG(W*.046,W*.055,L*.15,10),paint,0,W*1.59,L*.165,Math.PI/2,0,0);
      addPart(trim,cylG(W*.036,W*.046,L*.04,10),brass,0,W*1.59,L*.25,Math.PI/2,0,0);
    }else if(kind==='truck'){
      // 厢式货车：驾驶室顶导流罩 + 倒角铝材货厢 + 四角护边 + 对开尾门锁杆 + 顶部示廓灯
      addPart(body,FORM3.loft('z',[[.145*L,.433*W,.141*W,0,1.269*W],
        [.189*L,.428*W,.139*W,0,1.266*W],[.252*L,.402*W,.111*W,0,1.237*W],
        [.339*L,.36*W,.039*W,0,1.162*W],[.368*L,.324*W,.012*W,0,1.141*W]],12,.35),paint);
      addPart(trim,FORM3.bevel(W*.965,W*.91,L*.60,W*.03),'#c2c4be',0,W*.993,-L*.176);
      box(trim,W*.978,W*.08,L*.585,'#57747c',0,.94*W,-.176*L);
      box(trim,W*.955,W*.88,.018,'#adb0ac',0,.99*W,-L*.478);
      for(const s of [-1,1]){
        // 货厢上下铝合金包边与尾部对开门锁杆
        box(trim,W*.04,W*.05,L*.60,steel,s*W*.478,W*1.43,-L*.176);
        box(trim,W*.04,W*.05,L*.60,steel,s*W*.478,W*.55,-L*.176);
        addPart(trim,cylG(W*.014,W*.014,W*.78,6),steel,s*W*.18,W*.99,-L*.488);
        box(lights,W*.07,W*.04,.02,'#ffaa2c',s*W*.43,W*1.42,L*.126);
        box(tail,W*.08,W*.04,.02,'#ff3428',s*W*.43,W*1.42,-L*.482);
        // 底盘油箱/工具箱
        addPart(trim,FORM3.bevel(W*.18,W*.16,L*.16,W*.02),s<0?steel:black,s*W*.36,W*.34,L*.04);
      }
      box(trim,W*.92,W*.08,W*.08,steel,0,W*.36,-L*.485);
    }else if(pickup){
      box(trim,W*.81,W*.046,L*.352,black,0,belt,-L*.282);
      for(const s of [-1,1]){
        box(body,.068*W,.12*W,.377*L,paint,s*W*.43,belt,-L*.274);
        // 货斗顶防刮护边 + 龙门防滚架立柱
        box(trim,.05*W,.024*W,.37*L,black,s*W*.435,belt+.065*W,-L*.274);
        addSeg(trim,new V3(s*W*.41,belt+.06*W,-L*.11),new V3(s*W*.36,roof-.02*W,-L*.11),.024*W,.024*W,black,8);
        addSeg(trim,new V3(s*W*.36,roof-.02*W,-L*.11),new V3(s*W*.41,belt+.06*W,-L*.25),.02*W,.02*W,black,8);
      }
      addSeg(trim,new V3(-W*.36,roof-.02*W,-L*.11),new V3(W*.36,roof-.02*W,-L*.11),.024*W,.024*W,black,8);
      box(body,.885*W,.112*W,.021*L,paint,0,belt,-.464*L);
      addPart(trim,FORM3.bevel(W*.14,W*.026,.02,W*.006),black,0,belt+.02*W,-.476*L); // 尾门拉手
      for(let i=-3;i<=3;i++)box(trim,.027*W,.011*W,.334*L,'#42464a',i*.103*W,belt+.026*W,-.28*L);
    }else if(kind==='ambulance'){
      // 救护车：红白双层急救腰线 + 两侧/车顶白底红十字 + 车顶空调 + 多腔红白蓝警灯条 + 中网与车尾爆闪灯
      for(const s of [-1,1]){
        box(trim,.032,W*.10,L*.86,'#d82822',s*W*.488,belt*.84,-L*.03);
        box(trim,.034,W*.028,L*.86,'#ffca28',s*W*.486,belt*.73,-L*.03);
        box(trim,.032,W*.31,W*.31,'#f6f7f8',s*W*.450,belt*1.26,-L*.14);
        box(trim,.038,W*.25,W*.072,'#d82822',s*W*.454,belt*1.26,-L*.14);
        box(trim,.038,W*.072,W*.25,'#d82822',s*W*.454,belt*1.26,-L*.14);
        // 车头中网爆闪与尾部高位警灯
        box(lights,W*.08,W*.045,.02,s<0?'#ff2e24':'#288eff',s*W*.12,lightY,L*.502);
        box(lights,W*.12,W*.055,.02,s<0?'#ff2e24':'#ffae24',s*W*.32,roof-.03*W,topBack-.015*L);
      }
      box(trim,W*.28,.025,W*.08,'#d82822',0,roof+.015,-L*.14);
      box(trim,W*.08,.025,W*.28,'#d82822',0,roof+.015,-L*.14);
      addPart(trim,FORM3.bevel(W*.46,W*.09,L*.16,W*.02),'#e5eaee',0,roof+.045*W,-L*.27); // 医疗舱车顶空调
      addPart(trim,FORM3.bevel(W*.70,W*.045,W*.18,W*.012),black,0,roof+.022*W,glassZ+.10*L);
      addPart(lights,FORM3.bevel(W*.24,W*.095,W*.14,W*.02),'#ff2d24',-W*.21,roof+.078*W,glassZ+.10*L);
      addPart(lights,FORM3.bevel(W*.16,W*.09,W*.13,W*.02),'#ffffff',0,roof+.076*W,glassZ+.10*L);
      addPart(lights,FORM3.bevel(W*.24,W*.095,W*.14,W*.02),'#268cff',W*.21,roof+.078*W,glassZ+.10*L);
      addPart(trim,FORM3.bevel(W*.78,W*.055,L*.04,W*.012),steel,0,W*.17,-L*.498); // 后踏板保险杠
    }else if(patrol){
      // 蓝带和细反光条逐段采样侧板，前后端止于轮罩内缘。留出中缝，避免涂装盖住车门。
      for(const s of [-1,1]){
        for(const [a,b] of [[-.211*L,B-.004],[B+.004,.204*L]]){
          for(const [lo,hi,c] of [[.176,.29,'#074882'],[.29,.308,'#167eca'],[.315,.324,'#e6b25b']]){
            const position=[],index=[];
            for(let i=0;i<=16;i++){
              const z=a+(b-a)*i/16,j=i*2;
              for(const y of [lo*W,hi*W])position.push(s*(shoulder(z,y)+.0018),y,z);
              if(i){
                const q=[j-2,j-1,j,j,j-1,j+1];
                index.push(...(s>0?q:q.reverse()));
              }
            }
            const g=MeshKit.geometry({position,index});
            g.computeVertexNormals();
            addPart(body,g,c);
          }
        }
      }
    }else if(taxi){
      addPart(trim,FORM3.bevel(W*.34,W*.028,.082*L,W*.01),black,0,roof+.01*W,glassZ);
      addPart(lights,FORM3.bevel(W*.30,.084*W,.068*L,W*.02),'#ffe4a0',0,roof+.054*W,glassZ);
      // 棋盘格按侧板截面铺单面四边形，不给每一格生成厚度和背面。
      const cells=[],indices=[],colors=[];
      const cream=new THREE.Color('#fff0cb').convertSRGBToLinear(),dark=new THREE.Color(black).convertSRGBToLinear();
      for(const side of [-1,1])for(let i=-10;i<10;i++)for(let row=0;row<2;row++){
        const n=cells.length/3;
        for(const [a,b] of [[0,0],[0,1],[1,1],[1,0]]){
          const z=side*(i+a)*.031*W;
          cells.push(side*(shoulder(z)+.006*W),belt*.82+(row+b-1)*.028*W,z);
          const c=(i+row)%2?cream:dark;
          colors.push(c.r,c.g,c.b);
        }
        indices.push(n,n+1,n+2,n,n+2,n+3);
      }
      const checks=new THREE.BufferGeometry();
      checks.setAttribute('position',new THREE.Float32BufferAttribute(cells,3));
      checks.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
      checks.setIndex(indices);checks.computeVertexNormals();
      addPart(trim,checks,'#ffffff');
      trim.at(-1).finish=SURFACE3.codes.gloss;
    }
    return finish();
  }

  // 车流的中远档保留各车型的轮距、窗带、货箱、罐体和应急标识。
  // 远距离不生成座舱和传动细件，灯光索引与车身一起切换。
  function profile(kind,L,W,far){
    const coupe=kind==='z4',bus=kind==='bus',paint='#ffffff',steel='#bec4c5',rubber='#27313c';
    const v=coupe||bus?{body:[],glass:[],trim:[]}:vehicle(kind,L,W,paint,far?2:1,true);
    const {body,glass,trim}=v,lights=v.lights?v.lights.concat(v.tail):[];
    const box=(parts,c,x,y,z,w,h,d)=>addPart(parts,boxG(w,h,d),c,x,y,z);
    const side=(set,c,x,y,z,w,h,d)=>{
      for(const s of [-1,1])box(set,c,x*s,y,z,w,h,d);
    };
    if(bus){
      addPart(body,FORM3.loft('z',[[-2.511,.449,.604,0,1.07],[-2.394,.533,.64,0,1.074],
        [2.396,.533,.64,0,1.074],[2.517,.452,.579,0,1.075]],far?8:12,.246),paint);
      box(trim,steel,0,1.798,-.61,.793,.185,1.43);
      box(trim,rubber,0,.314,0,.867,.125,4.963);
      if(!far){
        for(const z of [-.94,-.368])addPart(trim,cylG(.238,.238,.018,10),rubber,0,1.89,z);
        side(trim,rubber,.339,.577,2.516,.245,.144,.053);
        side(trim,rubber,.394,.592,-2.515,.117,.318,.047);
        side(trim,rubber,.553,1.411,2.403,.047,.279,.091);
      }
      side(body,paint,.479,.361,-.19,.096,.24,2.573);
      side(glass,'#2b4454',.534,1.232,0,.026,.745,4.753);
      side(trim,'#dad7c9',.528,.71,0,.028,.114,4.813);
      box(glass,'#335466',0,1.228,2.523,.91,.826,.035);
      box(glass,'#335466',0,1.269,-2.525,.829,.544,.03);
      box(lights,'#f4bf67',0,1.527,2.547,.623,.065,.02);
      for(let j=0;j<7;j++)if(!far||j%2===0)side(trim,rubber,.548,1.23,-1.81+.595*j,.015,.777,.038);
      for(const z of [BusCabin.rear,BusCabin.front])box(trim,rubber,-.539,.92,z,.039,1.31,.541);
    }else if(coupe){
      const section=(parts,c,points,n,power)=>addPart(parts,FORM3.loft('z',
        points.map(([z,x,y,b])=>[z*L,x*W,(y-b)*W*.5,0,(y+b)*W*.5]),n,power),c);
      section(body,paint,[[-.495,.324,.47,.164],[-.435,.428,.517,.119],[-.37,.46,.511,.216],
        [-.298,.466,.507,.355],[-.224,.456,.502,.207],[-.205,.453,.498,.109],
        [.194,.453,.466,.11],[.222,.455,.476,.225],[.299,.455,.459,.355],[.373,.445,.445,.219],
        [.435,.404,.417,.118],[.497,.288,.376,.15]],far?8:12,.412);
      section(glass,'#304c60',[[-.33,.315,.538,.49],[-.221,.357,.64,.484],
        [-.17,.363,.658,.477],[-.019,.346,.662,.468],[.132,.353,.499,.441]],8,.27);
      section(body,paint,[[-.268,.29,.641,.612],[-.189,.314,.685,.641],[-.072,.312,.689,.651],
        [-.022,.287,.667,.649]],8,.41);
      box(trim,rubber,0,.214*W,.488*L,W*.454,W*.065,L*.029);
      side(trim,rubber,.086*W,.311*W,.496*L,.144*W,.084*W,.014*L);
      if(!far)for(const s of [-1,1]){
        addPart(trim,boxG(.035*W,.042*W,.325*L),rubber,s*.446*W,.13*W,0);
        addPart(body,boxG(.041*W,.04*W,.172*L),paint,s*.323*W,.574*W,.054*L,.48);
        addPart(trim,boxG(.17*W,.038*W,.02*L),rubber,s*.255*W,.176*W,.472*L,0,s*.3);
        addPart(trim,boxG(.152*W,.048*W,.02*L),rubber,s*.275*W,.353*W,.478*L,0,s*.35);
        addPart(lights,boxG(.142*W,.034*W,.022*L),'#fff2da',s*.276*W,.351*W,.484*L,0,s*.35);
      }
      if(!far){
        side(trim,steel,.302*W,.145*W,-.499*L,.137*W,.046*W,.018*L);
        side(body,paint,.446*W,.511*W,-.019*L,.098*W,.045*W,.046*L);
        side(trim,rubber,.35*W,.553*W,-.213*L,.044*W,.145*W,.011*L);
      }
    }else if(kind==='container'||kind==='truck'){
      const container=kind==='container',h=container?1.015:W*.91,y=container?1.023:W*.993;
      box(container?body:trim,container?paint:steel,0,y,-.176*L,.953*W,h,.597*L);
      if(!container)addPart(body,boxG(.793*W,.205*W,.183*L),paint,0,1.229*W,.234*L,.36);
      if(!container)side(trim,'#58747c',W*.482,y-.046*W,-.176*L,.021*W,W*.085,L*.59);
      if(!far){
        for(let i=0;i<(container?7:4);i++)side(trim,container?'#a3adb0':'#969ea2',W*.477,y,
          L*(-.436+i*(container?.085:.16)),.021*W,h*.91,.013*L);
        side(trim,'#7b8589',.273*W,y,-.486*L,.021*W,h*.917,.013*L);
      }
    }else if(kind==='fuelTruck'||kind==='waterTruck'){
      const fuel=kind==='fuelTruck',z0=L*(fuel?-.45:-.38),z1=L*.11,m=(z0+z1)/2;
      const h=W*(fuel?.98:.95),x=W*(fuel?.44:.43),y=W*(fuel?.35:.34);
      addPart(trim,FORM3.loft('z',[[z0-.028*L,x*.42,y*.42],[z0+.015*L,x,y],
        [z1-.015*L,x,y],[z1+.028*L,x*.42,y*.42]],far?8:12,.92),fuel?'#cdd5da':'#edf4f8',0,h,0);
      addPart(trim,FORM3.loft('z',[[m-.1*L,x+.009,y+.008],[m+.1*L,x+.009,y+.008]],far?8:12,.92),
        fuel?'#d83226':'#2a8ed1',0,h,0);
      box(trim,'#3c454e',0,.55*W,m,.79*W,.15*W,z1-z0);
      if(fuel)side(trim,steel,.229*W,W*1.41,m,.028*W,.05*W,L*.47);
      else box(trim,'#465660',0,.58*W,-.435*L,.893*W,.073*W,.11*L);
      if(!far){
        if(fuel){
          box(trim,steel,0,h+y+.029,m,.31*W,.065*W,z1-z0);
          for(let j=-1;j<=1;j++)box(trim,rubber,0,h+y+.071,m+j*.149*L,.205*W,.06*W,.071*L);
        }else{
          box(trim,'#2a8ed1',0,1.318*W,m,.211*W,.078*W,.072*L);
          side(trim,steel,.42*W,.811*W,-.48*L,.033*W,.45*W,.012*L);
          box(trim,steel,0,1.04*W,-.48*L,.86*W,.032*W,.012*L);
          box(lights,'#ffbe38',0,1.207*W,.293*L,.26*W,.089*W,.043*L);
        }
      }
    }else if(kind==='concreteMixer'){
      mixerDrum(trim,L,W,far?2:1);
      addPart(trim,boxG(.235*W,.09*W,.17*L),steel,0,W*.764,-.478*L,.48);
      box(trim,steel,0,W*1.28,-.43*L,.32*W,.23*W,.081*L);
      if(!far)box(trim,'#2d5d8c',0,W*.77,L*.074,W*.447,W*.43,L*.13);
    }else if(kind==='fireTruck'){
      box(body,paint,0,.97*W,-.203*L,.955*W,.88*W,.535*L);
      box(trim,'#f4f1e6',0,1.416*W,-.203*L,.91*W,.09*W,.527*L);
      side(trim,steel,.48*W,.95*W,-.203*L,.02*W,.535*W,.468*L);
      box(trim,steel,0,.92*W,.11*L,.93*W,.82*W,.082*L);
      box(body,paint,0,1.578*W,.164*L,.099*W,.102*W,.182*L);
      box(trim,rubber,0,1.477*W,.09*L,.13*W,.22*W,.05*L);
      if(!far)for(const x of [-.27,-.07])box(trim,steel,x*W,1.47*W,-.203*L,.032*W,.065*W,.51*L);
      side(trim,'#f5d44b',.488*W,1.265*W,-.203*L,.021*W,.039*W,.516*L);
      if(!far){
        for(const z of [-.35,-.07])side(body,paint,.482*W,W*.97,L*z,.044*W,.536*W,.023*L);
        box(trim,steel,0,.955*W,-.474*L,.641*W,.543*W,.019*L);
      }
    }else if(kind==='ambulance'){
      side(trim,'#ebeee8',W*.448,W*.747,-L*.14,.041,W*.323,W*.329);
      side(trim,'#d82822',W*.47,W*.747,-L*.14,.03,W*.253,W*.069);
      side(trim,'#d82822',W*.47,W*.747,-L*.14,.029,W*.069,W*.253);
      side(trim,'#d82822',W*.489,W*.444,-L*.03,.02,W*.065,L*.867);
      box(trim,steel,0,W*1.086,-L*.27,W*.456,W*.087,L*.148);
    }else if(kind==='taxi'){
      box(trim,rubber,0,W*.825,-.017*L,.34*W,.036*W,.081*L);
      box(lights,'#ffe4a0',0,W*.867,-.017*L,.308*W,.083*W,.068*L);
      side(trim,rubber,W*.479,W*.408,-.02*L,.024*W,.048*W,.642*L);
    }else if(kind==='pickup'){
      box(trim,rubber,0,W*.564,-L*.282,W*.807,W*.048,L*.349);
      side(body,paint,W*.428,W*.57,-L*.274,.067*W,.133*W,L*.375);
      box(body,paint,0,W*.564,-.464*L,.885*W,.112*W,.021*L);
      if(!far){
        side(trim,rubber,.381*W,.763*W,-.11*L,.041*W,.31*W,.015*L);
        box(trim,rubber,0,.91*W,-.11*L,.79*W,.048*W,.017*L);
      }
    }
    if(far||bus||coupe){
      const h=bus?.577:coupe?.347*W:v.lightY;
      if(!coupe||far)side(lights,'#ffe5bd',.311*W,h,.498*L,.161*W,.059*W,.018*L);
      if(bus)side(lights,'#f34234',.394,.594,-2.536,.083,.267,.024);
      else side(lights,'#f34234',.321*W,h,-.493*L,.153*W,.067*W,.022*L);
    }
    if(kind==='ambulance'||kind==='fireTruck'){
      const red=kind==='fireTruck',y=(red?1.218:1.119)*W,z=(red?.342:.085)*L;
      for(const s of [-1,1])box(lights,s<0?'#ff2f24':'#338dff',s*.198*W,y,z,.298*W,.095*W,.052*L);
    }
    for(const t of trim)if(t.c===rubber)t.finish=SURFACE3.codes.rubber;
    return {paint:bake(body),trim:bakeTrim(trim,glass),lights:bake(lights),
      windshield:v.windshield?.length?bake(v.windshield):null};
  }

  // 车位复用量产轿车的车身截面、侧窗和轴距，轮胎直接烘焙进各档饰件。
  function lotSedan(){
    const paint=[],trim=[];
    for(const [level,pixels] of detailPixels.entries()){
      const full=level===0,far=level===2;
      const v=vehicle('sedan',2.4,1,'#ffffff',level);
      const {axles,track,tire,R}=v.wheel;
      const fittings=v.trim;
      if(far){
        for(const s of [-1,1])for(const end of [-1,1])
          addPart(fittings,boxG(.23,.064,.034),end>0?'#ffeccb':'#c42d27',s*.305,.387,end*1.189);
      }else fittings.push(...v.lights,...v.tail);
      for(const z of axles)for(const s of [-1,1]){
        if(full)addPart(fittings,parkedWheel(),'#ffffff',s*track,R,z,0,0,0,tire,R,R);
        else{
          addPart(fittings,cylG(R,R,tire,far?6:10),'#21232b',s*track,R,z,0,0,Math.PI/2);
          fittings.at(-1).finish=SURFACE3.codes.rubber;
          if(!far)addPart(fittings,cylG(R*.64,R*.64,tire*1.06,8),'#9fa7ac',s*track,R,z,0,0,Math.PI/2);
        }
      }
      paint.push({pixels,geometry:bake(v.body)});
      trim.push({pixels,geometry:bakeTrim(fittings,v.glass)});
    }
    const shell=paint[0].geometry,band=trim[0].geometry;
    shell.computeBoundingSphere();band.computeBoundingSphere();
    // 漆面和玻璃必须同时切档，避免精简的窗柱穿过精细玻璃。
    const sphere=shell.boundingSphere;
    sphere.radius=Math.max(sphere.radius,sphere.center.distanceTo(band.boundingSphere.center)+band.boundingSphere.radius);
    band.boundingSphere.copy(shell.boundingSphere);
    shell.lods=paint;band.lods=trim;
    return {paint:shell,trim:band,roof:carHeight('sedan',1)};
  }

  // 停车场、街景车流共用同一份车身模板；颜色在实例或合批时写入。
  function carGeometry(kind,L=fleet[kind].len,W=fleet[kind].wid,rolling=false){
    const v=vehicle(kind,L,W,kind==='patrol'?RoadFleet.patrol.color:'#ffffff',0,rolling);
    const {axles,track,tire,R}=v.wheel;
    if(!rolling)for(const z of axles)for(const s of [-1,1])
      addPart(v.trim,v.wheel.rim?rimGeometry(v.wheel.rim,0):parkedWheel(),'#ffffff',s*track,R,z,0,0,0,tire,R,R);
    const rest=[];
    if(kind==='z4'&&rolling){
      addPart(rest,z4UnitGeos.rest,'#ffffff',0,0,0,0,0,0,W,W,L);
      rest[0].finish=SURFACE3.codes.rubber;
    }
    // 行驶中的跑车也要透过风挡看见前排。原车窗仍用作雨刮的贴合面。
    const openCab=kind==='z4'&&rolling;
    return {paint:bake(v.body),trim:bakeTrim(v.trim,openCab?[]:v.glass),lights:bake(v.lights.concat(v.tail)),
      rest:rest.length?bake(rest):null,
      windshield:openCab?bake(v.glass):v.windshield?.length?bake(v.windshield):null,
      mount:headMount(L,W,v.lightY),len:L,wid:W,roof:kind==='container'?1.56:carHeight(kind,W),wheel:v.wheel};
  }

  // 奇遇/事件专用精细整车组装器：复用车漆光泽、金属玻璃混编材质、自发光灯具与可滚动轮胎
  function vehicleMesh(kind,paint='#ffffff',opts={}){
    const spec=fleet[kind]||fleet.sedan;
    const L=opts.len||spec.len,W=opts.wid||spec.wid;
    const g=new THREE.Group();
    const v=vehicle(kind,L,W,paint);
    const bodyMesh=meshOf(v.body,matGloss());
    const trimMesh=new THREE.Mesh(bakeTrim(v.trim,v.glass),vehicleFinish());
    trimMesh.castShadow=trimMesh.receiveShadow=true;
    const lightMesh=meshOf(v.lights.concat(v.tail),matGlow());
    lightMesh.castShadow=false;
    const wheelMesh=runningGear(v.wheel);
    g.add(bodyMesh,trimMesh,lightMesh,wheelMesh);
    g.userData.mount=headMount(L,W,v.lightY);
    g.userData.wheel=v.wheel;
    g.userData.wheelMesh=wheelMesh;
    g.userData.roof=v.roof;
    g.userData.len=L;
    g.userData.wid=W;
    return g;
  }

  // 住宅与街头单车用同一副车架。局部 +Z 为车头，轮轴沿 X。
  function bicycle(color,record,owner,x,z,yaw=0){
    const rim=0x959da2,tire=0x292c31,iron=0x42484b,wheel=.322,axle=.506;
    const co=Math.cos(yaw),si=Math.sin(yaw);
    function part(t,d,w,l,low,high){
      record(owner,x+co*t+si*d,z-si*t+co*d,w,l,low,high,yaw);
    }
    if(owner){
      for(const sign of [-1,1]){
        part(0,sign*axle,.052,.514,.008,.151);
        part(0,sign*axle,.064,.644,.151,.541);
        part(0,sign*axle,.045,.42,.541,.641);
        part(sign*.107,sign*.07-.056,.125,.08,.221+sign*.113,.328+sign*.113);
      }
      part(0,-.09,.136,.31,.183,.37);
      part(0,.336,.59,.12,.91,1.045);
      part(0,-.257,.176,.27,.774,.891);
    }
    return cachedGeo('bike-'+color,()=>{
      const p=[],V=(...a)=>new V3(...a),rod=(a,b,r,c=color)=>addSeg(p,V(...a),V(...b),r,r,c,7);
      const torus=(r,g,c,x,y,z,n)=>addPart(p,torusG(r,g,6,n),c,x,y,z,0,Math.PI/2);
      const hub=[0,.277,-.061],top=[0,.724,-.207],head=[0,.766,.339];
      for(const sign of [-1,1]){
        const a=sign*axle;
        torus(wheel-.022,.022,tire,0,wheel,a,32);
        torus(wheel-.047,.011,rim,0,wheel,a,28);
        rod([-.061,wheel,a],[.061,wheel,a],.025,iron);
        for(let j=0;j<12;j++){
          const q=j*Math.PI/6;
          rod([j%2?.021:-.021,wheel,a],[0,wheel+.273*Math.cos(q),a+.273*Math.sin(q)],.003,rim);
        }
        const end=[sign*.046,wheel,-axle];
        rod(top,end,.013);rod(end,hub,.013);
        rod([sign*.046,wheel,axle],[sign*.034,.548,.42],.015);
        rod([sign*.034,.548,.42],head,.016);
        const leg=[sign*.083,.277+sign*.116,-.061+sign*.069];
        rod([sign*.079,.277,-.061],leg,.011,rim);
        addPart(p,boxG(.096,.026,.065),tire,sign*.124,leg[1],leg[2]);
        rod([sign*.164,.97,.338],[sign*.28,.97,.338],.021,tire);
        rod([sign*.156,.97,.344],[sign*.242,.946,.399],.008,iron);
        addPart(p,boxG(.064,.014,.009),0xffb439,sign*.124,leg[1],leg[2]+sign*.033);
        // 沿轮胎留出间隙的挡泥瓦和反光片。
        const path=[];
        for(let j=0;j<=10;j++){
          const a=-.61+j*.172;
          path.push(V(0,wheel+.356*Math.cos(a),sign*(axle+.356*Math.sin(a))));
        }
        addPart(p,FORM3.tube(path,.015,6),iron,0,0,0,0,0,0,2.4,1,1);
        addPart(p,boxG(.057,.044,.022),sign>0?0xf8efc9:0xe34b38,0,.843,sign>0?.343:-.376);
      }
      rod(hub,top,.022);rod(top,head,.019);rod(hub,[0,.636,.384],.024);
      rod([0,.581,.403],[0,.815,.32],.021);
      rod([0,.792,.325],[0,.963,.289],.015,rim);rod([0,.963,.289],[0,.97,.338],.012,rim);
      rod([-.226,.97,.338],[.226,.97,.338],.014,rim);
      rod(top,[0,.847,-.244],.016,rim);
      rod([-.089,.277,-.061],[.089,.277,-.061],.023,iron);
      torus(.086,.01,iron,.066,.277,-.061,18);
      for(const s of [-1,1])rod([.059,.322+s*.02,-axle],[.066,.277+s*.092,-.061],.005,iron);
      addPart(p,FORM3.loft('z',[[-.12,.038,.014],[-.09,.082,.036],[0,.074,.033],
        [.085,.027,.023],[.129,.022,.012]],10,.73),tire,0,.852,-.245);
      rod([0,.26,-.162],[-.16,.012,-.259],.011,iron);
      return bake(p);
    });
  }
  function headMount(L,W,y){
    return {side:W*.305,y:y+.006*W,nose:L*.505};
  }

  return {detailPixels, cockpit, lotSedan, carGeometry, profile, vehicleMesh, runningGear, rimGeometry, wheelBatch, placeWheel, writeWheels, bicycle, vehicleFinish, bakeTrim};
})();
