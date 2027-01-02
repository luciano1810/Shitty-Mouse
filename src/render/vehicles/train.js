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
      if(b.slot?.startsWith('seat:')&&b.l>.6&&b.h>.07&&['#386573','#51888c','#ca4767','#e15a77'].includes(b.c))g=FORM3.cushion(b.l,b.h,b.w);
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
        // 车端只留固定压边。跨接相邻车厢的折棚在摆正两车姿态后再铺设。
        if(!(s>0?head:tail)){
          part(paint,RIG.boxG(.041,2.01,.399),'#30393d',s*3.405,1.586,m*.78);
          part(paint,RIG.boxG(.041,.038,.578),'#30393d',s*3.405,2.503,m*.29);
        }
        for(const x0 of [1.104,2.102,2.158,3.19]){
          part(paint,RIG.boxG(.029,.814,.112),'#283337',s*x0,1.799,m*1.01);
        }
        // 接线盒与车轴的端盖同轴，二系悬挂落在轴间的构架上。
        const bx=RailSection.profile.bogie*s,bz=m*.777;
        // 侧裙下的空气弹簧与制动拉杆，保持在轮缘和站台限界内。
        part(paint,RIG.cylG(.1,.112,.09,10),tire,bx,.346,bz);
        part(paint,RIG.cylG(.121,.121,.018,10),chrome,bx,.373,bz);
        part(paint,RIG.boxG(.662,.034,.031),chrome,bx,.248,bz+m*.057);
        part(paint,RIG.boxG(.819,.108,.054),tire,s*.686,.367,m*.826);
        for(let j=-2;j<=2;j++)part(paint,RIG.boxG(.053,.079,.012),chrome,s*.686+j*.134,.373,m*.857);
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
          part(paint,FORM3.bevel(.118,.245,.505,.051),band,s*3.494,y,z);
          part(emit,RIG.boxG(.018,.019,.325),s>0?'#d2efff':'#ff4635',s*3.582,1.223,z,0,k*.09);
          part(paint,RIG.boxG(.032,.063,.143),frame,s*3.552,.821,k*.548);
          part(emit,RIG.boxG(.024,.026,.108),s>0?'#fff1cb':'#fe443a',s*3.588,.821,k*.548);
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
      if(['#386573','#51888c','#ca4767','#e15a77'].includes(p.c))p.finish=finish.cloth;
      else if(p.c==='#30393d'||p.c==='#283337'||p.c==='#3c4448'||p.c==='#a3a6a1'||p.c==='#526975'||p.c===tire)p.finish=finish.rubber;
      else if(p.c==='#445059'||p.c==='#e8be70')p.finish=finish.plastic;
      else if(p.c===chrome||p.c==='#a4aeb0'||p.slot?.startsWith('pole:')||p.g.type==='CylinderGeometry')p.finish=finish.metal;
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
    // Contrasting anti-slip inlay and brass threshold edging. The aisle and
    // door openings still use the original single contact plane.
    piece(0,carFloor+.001,0,6.849,.002,.889,'#526975');
    for(const s of [-1,1]){
      piece(0,carFloor+.002,s*.442,6.849,.003,.021,'#d6b56a');
      piece(0,carFloor+.002,s*.397,6.849,.003,.009,'#aec0bc');
      for(const x of [-2.281,-1.144,1.144,2.281])
        piece(x,carFloor+.002,s*.211,.011,.002,.422,'#344d59');
    }
    piece(0,roof-.09,0,length+.02,.18,width,enamel);
    piece(-.22,2.85,0,2.28,.15,1.34,chrome);
    for(const side of [-1,1]){
      piece(0,2.60,side*.61,6.74,.047,.149,'#fff5dc',true);
      LIGHT3.bar(group,0,2.54,side*.61,6.74,0,.62,null,null,2.94);
      piece(0,2.43,side*.95,6.81,.34,.127,enamel);
      piece(0,2.43,side*.88,6.81,.065,.035,band);
      // Enamel route ribbons follow the line colour above both seat banks.
      for(const sign of [-1,1]){
        const u=sign*2.128;
        piece(u,2.427,side*.849,2.16,.201,.028,trim);
        piece(u,2.427,side*.831,2.108,.165,.014,'#e6dfc9');
        piece(u,2.425,side*.82,1.896,.029,.012,band);
        for(let j=-4;j<=4;j++){
          piece(u+j*.234,2.425,side*.812,.047,.053,.01,j===0?'#c94730':trim);
          piece(u+j*.234,2.425+(j%2?.058:-.058),side*.818,.104,.015,.013,trim);
        }
      }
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
        // A folded pan ties the three cushions to the pedestal, inside the seat collision envelope.
        piece(x,.944,side*.696,2.132,.076,.188,trim);
        piece(x,.986,side*.751,2.127,.022,.377,chrome);
        piece(x,.971,side*.569,2.127,.037,.024,trim);
        for(const end of [-1,1]){
          piece(x+end*1.052,1.232,side*.928,.029,.312,.081,trim);
          piece(x+end*1.052,1.385,side*.928,.03,.022,.082,chrome);
        }
        for(let j=0;j<7;j++)piece(x+(j-3)*.286,.764,side*.694,.213,.041,.021,'#586069');
        for(let j=-1;j<=1;j++){
          const priority=side===k&&j===k,center=x+.708*j;
          piece(center,1.04,side*seatV,.702,.094,.393,priority?'#ca4767':'#386573');
          piece(center,1.244,side*.916,.702,.336,.072,priority?'#e15a77':'#51888c');
          piece(center,1.404,side*.935,.683,.024,.044,trim);
          piece(center,1.037,side*.558,.617,.007,.008,priority?'#e15a77':'#51888c');
          for(const s of [-1,1])piece(center+s*.274,1.246,side*.879,.014,.268,.005,
            priority?'#ca4767':'#386573');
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
        for(const k of [-1,1])piece(side*3.401,1.59,.77*k,.106,2.01,.37,rubber);
        piece(side*3.401,.51,0,.099,.15,1.947,rubber);
        piece(side*3.401,2.57,0,.099,.16,1.947,rubber);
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
    group.userData.windows=panes;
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
  const models=new WeakMap(),gangways=new WeakMap();
  let sleeves,shards;
  const folds=10;
  // 按内外两圈的实际纵剖面缝合。外圈波峰伸缩，内圈保持贯通道净宽和地板高度。
  const loop=[[-.974,.465],[.974,.465],[.974,2.628],[-.974,2.628],
    [-.586,.588],[.586,.588],[.586,2.488],[-.586,2.488]];
  function flexible(){
    const g=new THREE.BufferGeometry(),ix=[],rgb=[];
    const a=new THREE.BufferAttribute(new Float32Array((folds+1)*24),3);
    a.setUsage(THREE.DynamicDrawUsage);
    for(let i=0;i<=folds;i++){
      for(let j=0;j<8;j++){
        const k=j>=4&&j<6?.29:(i%2?.111:.034);
        rgb.push(k*.84,k*.922,k);
        if(!i)continue;
        const m=i*8+j,n=i*8+(j-j%4)+(j+1)%4;
        ix.push(m-8,m,n,n,n-8,m-8);
      }
    }
    g.setAttribute('position',a);
    g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));g.setIndex(ix);
    if(!sleeves){
      sleeves=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.91,metalness:.05,side:THREE.DoubleSide});
      SURFACE3.apply(sleeves,'rubber',true);
    }
    const mesh=new THREE.Mesh(g,sleeves);
    mesh.frustumCulled=false;mesh.name='rail:bellows';
    return mesh;
  }
  const localPoint={};
  function join(a,b){
    const rear=models.get(b);
    if(!b.visible)return;
    let m=gangways.get(b);
    if(!m){
      m=flexible();
      rear.add(m);gangways.set(b,m);
    }
    const dx=a.position.x-b.position.x,dz=a.position.z-b.position.z;
    const yaw=b.rotation.y,s=Math.sin(yaw),c=Math.cos(yaw);
    const q=m.userData;
    const side=dx*s+dz*c,along=dx*c-dz*s,dy=a.position.y-b.position.y;
    const bend=a.rotation.y-yaw,grade=a.rotation.z-b.rotation.z;
    m.visible=!a.derailed&&!b.derailed;
    if(!m.visible||q.ready&&Math.abs(side-q.side)+Math.abs(along-q.along)+Math.abs(dy-q.dy)+
      Math.abs(bend-q.bend)+Math.abs(grade-q.grade)+Math.abs(b.rotation.z-q.pitch)<.0004)return;
    Object.assign(q,{ready:true,side,along,dy,bend,grade,pitch:b.rotation.z});
    const pos=m.geometry.attributes.position;
    for(let j=0;j<8;j++){
      const [z,y]=loop[j],pt=RailTrain.world(a,-3.413,y,z);
      const end=RailTrain.local(b,pt.x,pt.y,pt.z,localPoint);
      for(let i=0;i<=folds;i++){
        const u=i/folds,k=i%2&&j<4?.047:0;
        pos.setXYZ(i*8+j,3.413+(end.x-3.413)*u,y+(end.y-y)*u+(y>1?k:-k),z+(end.z-z)*u+Math.sign(z)*k);
      }
    }
    pos.needsUpdate=true;
    m.geometry.computeVertexNormals();
  }
  function shattered(side,k){
    const vertices=[],idx=[],rgb=[];
    const point=(x,y,d)=>{
      const tone=.71+Math.cos(x*12+y*19)*.18;
      vertices.push(k*2.142+x,y,side*(1.005+d));
      rgb.push(.42*tone,.839*tone,.89*tone);
    };
    for(let j=0;j<13;j++){
      const a=-1.144+2.288*j/13,b=a+2.288/13;
      for(const t of [-1,1]){
        const n=vertices.length/3,y=1.785+t*.409;
        const l=.025+.181*(.5+.5*Math.sin(k*1.11+j*7.89+t*2.204));
        point(a,y,0);point(b,y,0);point(a+.053+.04*t,y-t*l,.034*Math.sin(j*7.66));
        idx.push(n,n+1,n+2);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    g.setIndex(idx);g.computeVertexNormals();
    if(!shards){
      shards=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.22,metalness:.16});
      SURFACE3.apply(shards,'glass',true);
    }
    const m=new THREE.Mesh(g,shards);m.name='rail:shards';
    return m;
  }
  function impact(car,opening){
    const model=models.get(car),data=model.userData;
    data.open(opening);
    if(data.shards)return;
    const side=opening<0?-1:1,k=car.name.endsWith(':1')?-1:1;
    // 门玻璃、另一侧及未受损车厢沿用原有共享几何。只卸下冲击侧的一块侧窗。
    const window=(side<0?0:2+Number(car.name.endsWith(':2')))+Number(k>0);
    const panes=data.windows,base=new THREE.Matrix4();
    panes.getMatrixAt(window,base);
    const splinters=shattered(side,k);
    model.add(splinters);
    panes.setMatrixAt(window,new THREE.Matrix4().makeScale(0,0,0));
    panes.instanceMatrix.needsUpdate=true;
    data.shards=()=>{
      splinters.removeFromParent();splinters.geometry.dispose();
      panes.setMatrixAt(window,base);panes.instanceMatrix.needsUpdate=true;
      data.shards=null;
    };
  }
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
    const link=gangways.get(car);
    if(link)link.visible=false;
    model.userData.open(0);
    model._lastDoor=0;
    undo.push(()=>{
      model.userData.shards?.();
      car.derailed=model.userData.derailed=false;
      car.door=0;car.visible=false;
      model.userData.open(0);model._lastDoor=0;
      draw(car);
    });
    return model;
  }
  return {bind,doors,draw,join,leaveTrack,impact};
})();
