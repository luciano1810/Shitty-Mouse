// 每列车各自保留门扇和损坏槽。未破坏的车体、照明和玻璃按车型与涂装共用。
function trainCarModel({cube,luminous,color,carFinish}){
  const cabinBody=carFinish;
  const {length,width,belly,roof,wheelRadius,axleY,carFloor,seatU,seatV,poleU,poleV}=RailSection.carriage;
  // 各线路的头、中、尾车厢各烘焙一次。门沿车外轨道滑动，窗和贯通道留出开口。
  const rollingStock=new Map();
  let cabinLight,cabinGlass,doorBox;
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
        const x=RailSection.profile.bogie*s+m*RailSection.profile.axle;
        part(paint,RIG.cylG(.052,.052,1.41,10),tire,x,axleY,0,Math.PI/2);
        for(const d of [-1,1]){
          const z=d*RailSection.profile.halfGauge;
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
        const bx=RailSection.profile.bogie*s,bz=m*.777;
        part(paint,FORM3.bevel(1.24,.105,.101,.024),'#303d45',bx,.307,bz);
        for(const d of [-1,1]){
          const ax=bx+d*RailSection.profile.axle;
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
  function carriage(head,tail,band){
    const group=new THREE.Group(),boxes=[],lights=[],doors=[];
    const piece=(x,y,z,l,h,w,c,light=false)=>(light?lights:boxes).push({x,y,z,l,h,w,c});
    const enamel='#e6e9e5',chrome='#a4aeb0',trim='#445059',rubber='#3c4448';
    piece(0,belly+.13,0,length,.26,width,'#3d484f');
    piece(0,carFloor-.024,0,6.86,.048,2.04,'#a3a6a1');
    piece(0,roof-.09,0,length+.02,.18,width,enamel);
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
  return carriage;
}

// 运营和乘客引用数值车厢。车门、材质与三维模型只由此处同步。
const TrainModels=(()=>{
  const models=new WeakMap();
  function bind(model,name){
    model.name=name;
    const car=RailTrain.car(name,model.fittings);
    models.set(car,model);
    return car;
  }
  function doors(car){
    const model=models.get(car);
    if(model._lastDoor===car.door)return;
    model.userData.open(car.door);
    model._lastDoor=car.door;
  }
  function draw(car){
    const model=models.get(car),{x,y,z}=car.rotation;
    model.position.copy(car.position);
    model.rotation.set(x,y,z,'YXZ');
    model.visible=car.visible;
    if(car.visible)doors(car);
    return model;
  }
  function leaveTrack(car,undo){
    const model=draw(car);
    car.derailed=model.userData.derailed=true;
    model.userData.open(0);
    model._lastDoor=0;
    undo.push(()=>{
      car.derailed=model.userData.derailed=false;
      car.door=0;car.visible=false;
      model.userData.open(0);model._lastDoor=0;
      draw(car);
    });
    return model;
  }
  return {bind,doors,draw,leaveTrack};
})();
