// 行驶、停放、载运和救援共用车体、轮组、灯具。局部 +Z 指向车头。
const RoadModels = (() => {
  'use strict';
  const {M4, TAU3, V3, addPart, addSeg, bake, boxG, cachedGeo, cylG, matGloss, matGlow, meshOf,
    torusG}=RIG;
  const {fleet,carHeight}=RoadFleet;
  // 车轮、饰条与车窗沿用原来的合批。未贴图的模型把表面种类写进 UV，
  // 同一块玻璃或轮圈的所有顶点都写相同的值，边界不会插值到其他材质。
  let mixedFinish;
  function vehicleFinish(){
    if(!mixedFinish){
      mixedFinish=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.39,metalness:.08});
      mixedFinish.__keep=true;
      SURFACE3.apply(mixedFinish,'mixedProp',true);
    }
    return mixedFinish;
  }
  function bakeTrim(parts,panes=[]){
    for(const part of parts)part.finish??=SURFACE3.codes.metal;
    for(const part of panes)part.finish=SURFACE3.codes.glass;
    return bake(parts.concat(panes));
  }
  // 轮径与胎宽分开缩放。七种车流车型共用一个轮组批次，停放的车直接烘入静态网格。
  function roadWheel(detail=false){
    return cachedGeo('rim:'+detail,()=>{
      const parts=[],n=detail?24:12;
      const rows=detail
        ?[[-.50,.836],[-.478,.937],[-.367,1],[.367,1],[.478,.937],[.50,.836]]
        :[[-.50,.84],[-.40,1],[.40,1],[.50,.84]];
      if(detail)for(const offset of [.22,0,-.22]){
        rows.splice(3,0,[offset-.033,1],[offset,.968],[offset+.033,1]);
      }
      addPart(parts,FORM3.loft('x',rows.map(([x,r])=>[x,r,r]),n,1,
        i=>rows[i][1]===.968?[.36,.36,.36]:[1,1,1]),'#20242a');
      parts[0].finish=SURFACE3.codes.rubber;
      const hub=(r,width,tint,count=n)=>addPart(parts,new THREE.CylinderGeometry(r,r,width,count),tint,0,0,0,0,0,Math.PI/2);
      hub(.662,1.018,'#b5bcc1',n);
      hub(.565,1.034,'#363b41',detail?n:10);
      const spokeGeo=detail?boxG(1.073,.456,.114):new THREE.BoxGeometry(1.073,.456,.114);
      for(let j=0;j<5;j++){
        const a=j*TAU3/5;
        addPart(parts,spokeGeo,'#a3acb2',0,.355*Math.cos(a),.355*Math.sin(a),a+.12);
        if(detail)addPart(parts,new THREE.CylinderGeometry(.032,.032,1.116,6),'#252a31',0,.151*Math.cos(a),
          .151*Math.sin(a),0,0,Math.PI/2);
      }
      hub(.216,1.092,'#858e98',detail?12:8);
      if(detail)hub(.104,1.115,'#c2c9cb',10);
      return bakeTrim(parts);
    });
  }
  const rimMatrix=new M4(),rimSteer=new M4(),rimScale=new V3();
  function writeWheels(mesh,wheel,offset,roll,parent,steer=0){
    const {axles,R,tire,track}=wheel;
    const front=steer?axles.length-1:-1;
    rimScale.set(tire,R,R);
    if(front>=0)rimSteer.makeRotationY(steer);
    for(let i=0;i<axles.length;i++){
      const z=axles[i];
      for(let s=-1;s<=1;s+=2){
        rimMatrix.makeRotationX(roll).scale(rimScale);
        if(i===front)rimMatrix.premultiply(rimSteer);
        rimMatrix.setPosition(s*track,R,z);
        if(parent)rimMatrix.premultiply(parent);
        mesh.setMatrixAt(offset++,rimMatrix);
      }
    }
    return offset;
  }
  // 2012 款宝马 Z4 (E89 sDrive35is) 实模解码器（原模作者：MindFluX Studios）
  let z4UnitGeos=null;
  function decodeZ4Bucket(b64){
    const alpha='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    let pad=0;
    if(b64.endsWith('=='))pad=2;else if(b64.endsWith('='))pad=1;
    const len=(b64.length*3>>2)-pad;
    const bytes=new Uint8Array(len);
    const lut=new Uint8Array(128);
    for(let i=0;i<64;i++)lut[alpha.charCodeAt(i)]=i;
    for(let i=0,j=0;i<b64.length;i+=4){
      const a=lut[b64.charCodeAt(i)],b=lut[b64.charCodeAt(i+1)];
      const c=lut[b64.charCodeAt(i+2)],d=lut[b64.charCodeAt(i+3)];
      const n=(a<<18)|(b<<12)|(c<<6)|d;
      if(j<len)bytes[j++]=(n>>16)&255;
      if(j<len)bytes[j++]=(n>>8)&255;
      if(j<len)bytes[j++]=n&255;
    }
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
  function buildZ4(L,W,paint){
    if(!z4UnitGeos){
      z4UnitGeos={};
      for(const k of ['body','metal','glass','rubber','lights','tail']){
        if(Z4_MESH_DATA[k])z4UnitGeos[k]=decodeZ4Bucket(Z4_MESH_DATA[k]);
      }
    }
    const body=[],glass=[],trim=[],lights=[],tail=[];
    const R=W*.1711,tire=W*.1245,track=W*.394;
    const axles=[-L*.2904,L*.2980];
    if(z4UnitGeos){
      addPart(body,z4UnitGeos.body,paint,0,0,0,0,0,0,W,W,L);
      addPart(trim,z4UnitGeos.metal,'#ffffff',0,0,0,0,0,0,W,W,L);
      trim[trim.length-1].finish=SURFACE3.codes.metal;
      addPart(trim,z4UnitGeos.rubber,'#ffffff',0,0,0,0,0,0,W,W,L);
      trim[trim.length-1].finish=SURFACE3.codes.rubber;
      addPart(glass,z4UnitGeos.glass,'#ffffff',0,0,0,0,0,0,W,W,L);
      addPart(lights,z4UnitGeos.lights,'#ffffff',0,0,0,0,0,0,W,W,L);
      addPart(tail,z4UnitGeos.tail,'#ffffff',0,0,0,0,0,0,W,W,L);
    }
    return {body,trim,glass,lights,tail,wheel:{axles,R,tire,track},roof:W*.701,lightY:W*.34,glassZ:-L*.05};
  }

  function vehicle(kind,L,W,paint,detail){
    if(kind==='z4')return buildZ4(L,W,paint,detail);
    const specialTank=kind==='fuelTruck'||kind==='concreteMixer'||kind==='waterTruck'||kind==='fireTruck';
    const container=kind==='container',truck=kind==='truck'||container||specialTank;
    const van=kind==='van'||kind==='ambulance',pickup=kind==='pickup',taxi=kind==='taxi';
    const body=[],glass=[],trim=[],lights=[],tail=[],axles=[];
    const steel='#a4a9ae',black='#242934';
    const R=W*(truck?.192:van||pickup?.182:.171), tire=W*.119;
    const belt=W*(truck?.62:van?.57:pickup?.564:.518);
    const roof=W*(truck?1.137:van?1.041:pickup?.93:.812);
    const lightY=belt*.751;
    const paneBack=L*(truck?.157:pickup?-.086:van?-.453:-.34);
    const paneFront=L*(truck?.458:van?.355:pickup?.312:.273);
    const topBack=paneBack+L*(truck?.008:pickup?.027:van?.019:.129);
    const topFront=paneFront-L*(truck?.037:van?.089:.128);
    const glassZ=(topBack+topFront)*.5;
    const halfW=W*(truck?.443:van?.422:.369);
    const box=(set,w,h,d,c,x,y,z)=>addPart(set,boxG(w,h,d),c,x,y,z);
    axles.push(-L*(container?.357:truck?.31:.307));
    if(truck)axles.push(-L*(container?.226:.133));
    axles.push(L*(truck?.338:.309));
    // 车身裙边沿轮胎上方留出圆弧形轮拱，而车底纵梁穿过两轴之间。
    const stations=[-.496*L,-.47*L,-.427*L,0,.425*L,.465*L,.496*L];
    const arch=R*1.076;
    for(const axle of axles){
      for(let j=0;j<=8;j++)stations.push(axle+Math.cos(j*Math.PI/8)*arch);
      stations.push(axle-arch-.011,axle+arch+.011);
    }
    stations.sort((a,b)=>a-b);
    const rows=[];
    for(let j=0;j<stations.length;j++){
      const z=stations[j];
      if(j && z-stations[j-1]<.001)continue;
      const t=z/L,edge=Math.max(0,(Math.abs(t)-.414)/.082);
      let bottom=.112*W+edge*.037*W;
      for(const a of axles){
        const d=Math.abs(z-a);
        if(d<arch+.00001)bottom=Math.max(bottom,R+Math.sqrt(Math.max(0,arch*arch-d*d)));
      }
      const top=belt-W*(edge*edge*.06+Math.max(0,t-.255)*.098);
      const haunch=truck||van?0:.014*Math.cos(t*Math.PI*3.21);
      rows.push([z,W*(.488-.057*edge*edge-haunch),Math.max(.035,(top-bottom)*.5),0,(top+bottom)*.5]);
    }
    addPart(body,FORM3.loft('z',rows,detail?16:12,.326,(i,x,y)=>{
      const low=Math.max(0,-y),k=.976+.081*y-.28*low;
      // 门槛与轮拱偏冷，车肩收一道暖光。实例涂装仍由车流决定。
      return [k*(1-.09*low),k,k*(1+.07*low)];
    }),paint);
    box(trim,W*.732,W*.205,L*.92,black,0,W*.211,0);
    // 玻璃、窗柱、窗框和车顶使用同一组圆角截面，避免柱子伸出车顶或悬在玻璃外。
    const rc=detail?4:2,step=rc+1,corners=4*step;
    function ring(y,w,back,front,r){
      const loop=[];
      for(let k=0;k<4;k++)for(let j=0;j<=rc;j++){
        const a=Math.PI/2*(1-k-j/rc);
        const x=(k<2?1:-1)*(w-r)+Math.cos(a)*r;
        const z=(k===0||k===3?front-r:back+r)+Math.sin(a)*r;
        loop.push(new V3(x,y,z));
      }
      return loop;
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
        const start=(rings.length-1)*n;
        for(let j=2;j<n;j++)ix.push(start,start+j-1,start+j);
      }
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
      if(shade)g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
      g.setIndex(ix);g.computeVertexNormals();
      addPart(set,g,color);
    }
    const sill=ring(belt+.012*W,.45*W,paneBack,paneFront,.079*W);
    const crown=ring(roof-.048*W,halfW,topBack,topFront,.085*W);
    const tween=t=>sill.map((q,i)=>q.clone().lerp(crown[i],t));
    const lower=tween(.052),upper=tween(.949);
    band(body,paint,[ring(belt-.088*W,.448*W,paneBack+.008*L,paneFront-.008*L,.085*W),sill]);
    band(trim,'#39404a',[sill,lower]);
    band(trim,'#1f2931',[upper,crown]);
    const cap=ring(roof-.008*W,halfW*.91,topBack+.024*W,topFront-.024*W,.087*W);
    band(body,paint,[crown,ring(roof-.023*W,halfW*.986,topBack+.008*W,topFront-.008*W,.087*W),
      cap,ring(roof,halfW*.64,topBack+.118*W,topFront-.118*W,.06*W)],0,corners,null,true);
    for(let k=0;k<4;k++){
      band(body,paint,[lower,upper],k*step,rc);
      band(glass,'#34515e',[lower,tween(.65),upper],k*step+rc,1,[.45,1.17,1.59]);
    }
    for(const s of [-1,1]){
      const A=(x,y,z)=>new V3(x*s,y,z);
      const B=glassZ+L*(truck?-.037:van?.072:-.01);
      const length=Math.hypot(W*.45-halfW,roof-belt-W*.06);
      const cant=Math.atan2(W*.45-halfW,roof-belt-W*.06);
      box(trim,W*.012,W*.012,paneFront-paneBack-.159*W,steel,s*W*.451,belt+.011*W,(paneFront+paneBack)/2);
      if(!truck){
        addPart(trim,boxG(.012*W,length,.055*W),black,s*(W*.45+halfW)*.5,
          (belt+roof-.036*W)*.5,B,0,0,s*cant);
        if(van)addPart(trim,boxG(.014*W,length,.043*W),black,s*(W*.45+halfW)*.5,
          (belt+roof-.036*W)*.5,-.234*L,0,0,s*cant);
      }
      // 门槛内折接到弧形车腹，货车避开双后桥。
      const sill=truck ? L*.10:0;
      addPart(trim,FORM3.bevel(W*.116,W*.047,L*(truck?.295:.39),W*.009),black,
        s*W*.431,W*.144,sill);
      // 外板在轮拱处加宽。沿实际车身截面贴合肩线与把手。
      const shoulder=z=>W*(.488-(truck||van?0:.014*Math.cos(z/L*Math.PI*3.21)));
      for(const z of [B,paneFront-.068*L]){
        if(Math.abs(z)>.212*L)continue;
        box(trim,W*.007,belt*.41,W*.004,'#2b2b2b',s*shoulder(z),belt*.617,z);
      }
      for(const z of (van||pickup||truck?[B+.04*L]:[B+.039*L,B-.178*L])){
        addPart(trim,FORM3.bevel(W*.024,W*.019,W*.088,W*.008),steel,s*shoulder(z),belt*.811,z);
      }
      {
        const z=paneFront-L*.052;
        addSeg(trim,A(W*.43,belt,z),A(W*.493,belt+.061*W,z),.009*W,.012*W,black,6);
        addPart(body,FORM3.bevel(.067*W,.049*W,.085*W,.018*W),paint,s*W*.493,belt+.069*W,z);
        box(glass,W*.053,W*.036,.006,steel,s*W*.493,belt+.069*W,z-.043*W);
        if(detail){
          const z0=paneFront-.092*W,z1=topFront-.092*W;
          const windshield=(x,t)=>A(x*W,belt+W*.012+(roof-belt-W*.06)*t,
            z0+(z1-z0)*t+.101*W);
          addSeg(trim,windshield(.257,.073),windshield(.119,.204),.007*W,.005*W,black,5);
          addSeg(trim,windshield(.027,.196),windshield(.35,.213),.004*W,.004*W,black,5);
        }
      }
      if(s>0)for(const sign of [-1,1]){
        box(trim,W*.875,W*.057,.017*L,black,0,W*.202,sign*L*.49);
        box(trim,W*.203,W*.053,.009*L,'#e1e0ce',0,W*.247,sign*L*.495);
      }
      const lampZ=L*.497;
      for(const side of [-1,1]){
        const y=side===1?lightY:lightY-.011*W;
        const angle=s*side*.074;
        addPart(trim,FORM3.bevel(W*.253,W*.082,L*.029,W*.023),black,s*W*.303,y,side*L*.486,0,angle);
        addPart(side===1?lights:tail,FORM3.bevel(W*.222,W*.054,L*.014,W*.014),
          side===1?'#ffeccb':'#c42d27',s*W*.305,y+.006*W,side*lampZ,0,angle);
        if(detail){
          addPart(trim,boxG(W*.198,W*.008,L*.006),steel,s*W*.302,y-.025*W,side*L*.501,0,angle);
          addPart(lights,boxG(W*.026,W*.034,L*.014),'#e89639',s*W*.407,y+.007*W,side*L*.495,0,angle);
        }
      }
      if(truck&&!container&&!specialTank){
        for(let k=0;k<6;k++)box(trim,.015,W*.814,L*.012,'#8a9499',s*.486*W,.967*W,L*(-.43+.097*k));
        box(trim,.026,W*.782,.034,'#a8a59d',s*.235*W,.98*W,-L*.482);
        // 侧防卷入防护栏 + 挡泥板
        for(let bar=0;bar<2;bar++)box(trim,.024,W*.045,L*.36,steel,s*W*.455,W*(.22+bar*.08),-L*.04);
        box(trim,W*.20,W*.19,.018,black,s*W*.37,W*.16,-L*.435);
      }
      if(!truck){
        // 后轮后挡泥板 + 排气管尾喉（右侧）
        box(trim,W*.15,W*.13,.014,black,s*W*.39,W*.14,-L*.425);
        if(s===1)addPart(trim,cylG(W*.026,W*.026,L*.055,10),steel,W*.26,W*.145,-L*.498,Math.PI/2,0,0);
      }
    }
    // 后保险杠下扩散唇 + 高位刹车灯
    if(!truck){
      addPart(trim,FORM3.bevel(W*.72,W*.042,.018*L,W*.012),black,0,W*.145,-L*.493);
      addPart(tail,FORM3.bevel(W*.18,W*.018,.01*L,W*.005),'#ff3228',0,roof-.035*W,topBack-.008*L);
    }
    if(!truck&&!van&&!pickup){
      // 轿车车顶鲨鱼鳍天线
      addPart(body,FORM3.bevel(W*.028,W*.042,L*.044,W*.009),paint,0,roof+.016*W,topBack+.06*L,-.24,0,0);
    }
    if(van&&kind!=='ambulance'){
      // 面包车车顶双纵向行李架导轨与加强筋
      for(const s of [-1,1])addPart(trim,FORM3.bevel(W*.032,W*.028,L*.54,W*.008),black,s*halfW*.78,roof+.014*W,(topBack+topFront)*.5);
    }
    addPart(trim,FORM3.bevel(W*.349,W*.118,.033*L,W*.025),steel,0,lightY,L*.4815);
    addPart(trim,FORM3.bevel(W*.327,W*.101,.028*L,W*.022),black,0,lightY,L*.4853);
    for(let i=-1;i<=1;i++)box(trim,W*.295,W*.006,.004,steel,0,lightY+i*W*.03,L*.4995);
    if(detail){
      addPart(trim,FORM3.bevel(W*.46,W*.043,.016*L,W*.017),black,0,W*.169,L*.494);
      for(const sign of [-1,1])
        addPart(trim,FORM3.bevel(W*.151,W*.028,.013*L,W*.009),steel,sign*W*.317,W*.169,L*.494);
    }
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
      addPart(trim,FORM3.bevel(W*.22,W*.22,.02,W*.01),'#e85a26',0,W*.98,z0-.042,0,0,Math.PI/4);
      for(const lx of [.24,.36])addSeg(trim,new V3(W*lx,W*.50,z0-.04),new V3(W*lx,W*1.36,z0-.02),.013*W,.013*W,steel,6);
      for(let r=0;r<5;r++)addSeg(trim,new V3(W*.24,W*(.62+r*.15),z0-.035),new V3(W*.36,W*(.62+r*.15),z0-.035),.01*W,.01*W,steel,5);
      addPart(trim,cylG(W*.035,W*.035,W*.78,8),steel,-W*.43,W*.92,L*.13); // 驾驶室后排气管
      box(lights,W*.54,W*.065,.02,'#ffaa2c',0,W*1.28,z0-.01);
      for(const s of [-1,1])box(tail,W*.14,W*.06,.02,'#ff3428',s*W*.34,W*.42,-L*.485);
    }else if(kind==='concreteMixer'){
      // 水泥搅拌车：梨形双锥放样滚筒 + 螺旋橙白条纹 + 前后 A 字支架 + 高位水箱 + 进料斗 + 卸料溜槽 + 爬梯
      const drumProfile=[
        [-L*.29,W*.19,W*.19],[-L*.22,W*.31,W*.31],[-L*.07,W*.45,W*.45],
        [.05*L,W*.45,W*.45],[.17*L,W*.36,W*.36],[.26*L,W*.21,W*.21]
      ];
      const tilt=-.21;
      addPart(trim,FORM3.loft('z',drumProfile,20,1),'#e2e4df',0,W*1.04,-L*.17,tilt,0,0);
      addPart(trim,FORM3.loft('z',[
        [-L*.13,W*.415,W*.415],[-L*.05,W*.46,W*.46],[.03*L,W*.46,W*.46],[.09*L,W*.435,W*.435]
      ],20,1),'#e87d1e',0,W*1.04,-L*.17,tilt,0,0);
      addPart(trim,FORM3.loft('z',[
        [-L*.22,W*.318,W*.318],[-L*.18,W*.365,W*.365]
      ],20,1),'#2b78b8',0,W*1.04,-L*.17,tilt,0,0);
      // 滚筒托轮钢环
      addPart(trim,cylG(W*.34,W*.34,W*.05,18),'#4b535c',0,W*.93,-L*.35,Math.PI/2+tilt,0,0);
      // 副车架纵梁 + 前减速机座 + 后龙门托架 + 高位清洗水箱
      box(trim,W*.82,W*.13,L*.60,'#3b424a',0,W*.53,-L*.175);
      addPart(trim,FORM3.bevel(W*.44,W*.44,W*.16,W*.03),'#2d5d8c',0,W*.76,L*.07);
      addPart(trim,cylG(W*.16,W*.16,W*.48,12),'#c7d0d6',0,W*1.12,L*.07,0,0,Math.PI/2);
      for(const s of [-1,1]){
        addSeg(trim,new V3(s*W*.38,W*.56,-L*.41),new V3(s*W*.26,W*.96,-L*.39),.035*W,.035*W,'#2d5d8c',8);
        box(trim,W*.03,W*.05,L*.34,steel,s*W*.44,W*.34,-L*.03);
        box(trim,W*.18,W*.22,.02,black,s*W*.36,W*.20,-L*.44);
      }
      // 尾部加料漏斗 + 倾斜卸料溜槽 + 尾部爬梯
      addPart(trim,cylG(W*.18,W*.09,W*.24,10),'#5a646e',0,W*1.28,-L*.43);
      addPart(trim,FORM3.bevel(W*.26,W*.10,L*.19,W*.02),steel,0,W*.76,-L*.48,.48,0,0);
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
    }else if(truck){
      // 厢式货车：驾驶室顶导流罩 + 倒角铝材货厢 + 四角护边 + 对开尾门锁杆 + 顶部示廓灯
      addPart(body,FORM3.bevel(W*.78,W*.24,L*.16,W*.06),paint,0,roof+.10*W,glassZ-.02*L,-.38,0,0);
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
        box(trim,.032,W*.10,L*.86,'#d82822',s*W*.456,belt*.84,-L*.03);
        box(trim,.034,W*.028,L*.86,'#ffca28',s*W*.458,belt*.75,-L*.03);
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
    }else if(taxi){
      addPart(trim,FORM3.bevel(W*.34,W*.028,.082*L,W*.01),black,0,roof+.01*W,glassZ);
      addPart(lights,FORM3.bevel(W*.30,.084*W,.068*L,W*.02),'#ffe4a0',0,roof+.054*W,glassZ);
      for(const s of [-1,1])box(trim,.018,W*.052,L*.64,'#252a32',s*W*.486,belt*.82,-.02*L);
    }
    for(const part of trim)if(part.c===black)part.finish=SURFACE3.codes.rubber;
    return {body,trim,glass,lights,tail,wheel:{axles,R,tire,track:W*.5-tire*.552},roof,lightY,glassZ};
  }

  // 停车场、街景车流共用同一份车身模板；颜色在实例或合批时写入。
  function carGeometry(kind,L=fleet[kind].len,W=fleet[kind].wid,rolling=false){
    const v=vehicle(kind,L,W,'#ffffff',true);
    const {axles,track,tire,R}=v.wheel;
    if(!rolling)for(const z of axles)for(const s of [-1,1])
      addPart(v.trim,roadWheel(false),'#ffffff',s*track,R,z,0,0,0,tire,R,R);
    return {paint:bake(v.body),trim:bakeTrim(v.trim,v.glass),lights:bake(v.lights.concat(v.tail)),
      mount:headMount(L,W,v.lightY),len:L,wid:W,roof:kind==='container'?1.56:carHeight(kind,W),wheel:v.wheel};
  }

  // 奇遇/事件专用精细整车组装器：复用车漆光泽、金属玻璃混编材质、自发光灯具与可滚动轮胎
  function vehicleMesh(kind,paint='#ffffff',opts={}){
    const spec=fleet[kind]||fleet.sedan;
    const L=opts.len||spec.len,W=opts.wid||spec.wid;
    const g=new THREE.Group();
    const v=vehicle(kind,L,W,paint,true);
    const bodyMesh=meshOf(v.body,matGloss());
    const trimMesh=new THREE.Mesh(bakeTrim(v.trim,v.glass),vehicleFinish());
    trimMesh.castShadow=trimMesh.receiveShadow=true;
    const lightMesh=meshOf(v.lights.concat(v.tail),matGlow());
    lightMesh.castShadow=false;
    const wheelMesh=new THREE.InstancedMesh(roadWheel(true),vehicleFinish(),v.wheel.axles.length*2);
    wheelMesh.frustumCulled=false;wheelMesh.castShadow=wheelMesh.receiveShadow=true;
    wheelMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    writeWheels(wheelMesh,v.wheel,0,0);
    wheelMesh.instanceMatrix.needsUpdate=true;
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

  return {carGeometry, vehicleMesh, roadWheel, writeWheels, bicycle, vehicleFinish, bakeTrim};
})();
