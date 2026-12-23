/* =========================================================
   actors3d —— 载具 / 屎 / 食物 / 道具 + 角色接口汇总
   ---------------------------------------------------------

   角色模型已拆到独立 rig（各自一套骨骼与动作）：
     game/rig-rat.js    RIGRAT   主角动作时序、老鼠
     game/rig-pets.js   RIGPETS  卡皮巴拉、金丝熊
     game/rig-human.js  RIGHUMAN 路人 / 主人
     game/rig-cat.js    RIGCAT   猫
   这里只保留 createX 门面，以及车、屎、食物、道具。
   ========================================================= */

const A3 = (function(){

  const R = RIG;
  const { V3, Q4, M4, TAU3, clamp, num, hexOf, colorOf, cachedGeo,
          boxG, sphG, sphCapG, cylG, coneG, torusG,
          addPart, addSeg, bake, meshOf,
          matBody, matCloth, matMetal, matGloss, matGlow, matSteam,
          disposeModel, makeModel, shadeHex } = R;

  /* ---------------- 角色门面 ---------------- */
  function createRat(){ return RIGRAT.create(); }
  function createPlayer(id){
    const hero=HERO3.get(id)||HERO3.roster[0];
    const model=RIGRAT.create(hero.id);
    model.group.name='player:'+hero.id;
    model.group.userData.hero=hero.id;
    model.group.scale.setScalar(hero.body.scale);
    return model;
  }
  function createHuman(look, opts){ return RIGHUMAN.create(look, opts); }
  function createOwner(o){ return RIGHUMAN.createOwner(o); }
  function createCat(c){ return RIGCAT.create(c); }


  /* =========================================================
     车：长沿 +Z，前灯 + 尾灯 + 轮组 + 车窗（车长、车宽见 fleet）
     ========================================================= */

  const CAR_FALLBACK = {
    sedan: { w: 58, h: 27, colors: ['#b8443a'] },
    taxi:  { w: 60, h: 28, colors: ['#d8a83a'] },
    truck: { w: 92, h: 33, colors: ['#7c7468'] },
    van:   { w: 78, h: 31, colors: ['#c8c2b4'] }
  };

  // 老城每车道 1.5 格，含后视镜留出会车间隙。更宽的市区道路按车道放大。
  const fleet={
    sedan:{len:3.06,wid:1.27},taxi:{len:3.15,wid:1.28},z4:{len:3.16,wid:1.44},
    van:{len:3.54,wid:1.317},ambulance:{len:3.88,wid:1.34},truck:{len:4.13,wid:1.346},pickup:{len:3.82,wid:1.329},
    fuelTruck:{len:4.25,wid:1.36},concreteMixer:{len:4.22,wid:1.36},waterTruck:{len:4.18,wid:1.35},fireTruck:{len:4.42,wid:1.36}
  };
  function carHeight(kind,W){
    return W*({sedan:.812,taxi:.901,z4:.701,van:1.041,ambulance:1.12,truck:1.45,pickup:.93,fuelTruck:1.45,concreteMixer:1.48,waterTruck:1.42,fireTruck:1.48}[kind]||.812);
  }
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
    if(!z4UnitGeos && typeof window!=='undefined' && window.Z4_MESH_DATA){
      z4UnitGeos={};
      for(const k of ['body','metal','glass','rubber','lights','tail']){
        if(window.Z4_MESH_DATA[k])z4UnitGeos[k]=decodeZ4Bucket(window.Z4_MESH_DATA[k]);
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
    g.userData.wheel=v.wheel;
    g.userData.wheelMesh=wheelMesh;
    g.userData.roof=v.roof;
    g.userData.len=L;
    g.userData.wid=W;
    return g;
  }

  // 住宅与街头单车用同一副车架。局部 +Z 为车头，轮轴沿 X。
  function bicycle(color,owner,x,z,yaw=0){
    const rim=0x959da2,tire=0x292c31,iron=0x42484b,wheel=.322,axle=.506;
    const co=Math.cos(yaw),si=Math.sin(yaw);
    function part(t,d,w,l,low,high){
      window.CONTACT3?.record(owner,x+co*t+si*d,z-si*t+co*d,w,l,low,high,yaw);
    }
    for(const sign of [-1,1]){
      part(0,sign*axle,.052,.514,.008,.151);
      part(0,sign*axle,.064,.644,.151,.541);
      part(0,sign*axle,.045,.42,.541,.641);
      part(sign*.107,sign*.07-.056,.125,.08,.221+sign*.113,.328+sign*.113);
    }
    part(0,-.09,.136,.31,.183,.37);
    part(0,.336,.59,.12,.91,1.045);
    part(0,-.257,.176,.27,.774,.891);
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

  const carLamps=new WeakMap();
  function headMount(L,W,y){
    return {side:W*.305,y:y+.006*W,nose:L*.505};
  }
  function createCar(car){
    const c = car || {};
    const def = c.def || (typeof CARS !== 'undefined' && CARS[c.kind]) || CAR_FALLBACK.sedan;
    const kind=c.kind||'sedan',spec=fleet[kind];
    const L=c.w>0?c.w/40:spec?.len||def.w/40;
    const W=c.h>0?c.h/40:spec?.wid||def.h/40;
    const paint = hexOf(c.color, (def.colors && def.colors[0]) || '#8a3a34');
    const isTaxi = kind === 'taxi';

    const root = new THREE.Group();
    const pose = new THREE.Group();
    root.add(pose);

    const carParts=vehicle(kind,L,W,paint,true);
    const {body,glass,trim,wheel,roof,lightY,glassZ,lights,tail}=carParts;
    const bodyMesh=meshOf(body,matGloss());
    const glassMesh=new THREE.Mesh(bakeTrim([],glass),vehicleFinish());
    glassMesh.castShadow=false;glassMesh.receiveShadow=true;
    const trimMesh=new THREE.Mesh(bakeTrim(trim),vehicleFinish());
    trimMesh.castShadow=trimMesh.receiveShadow=true;
    pose.add(bodyMesh,glassMesh,trimMesh);
    const wheelMesh=new THREE.InstancedMesh(roadWheel(true),vehicleFinish(),wheel.axles.length*2);
    wheelMesh.frustumCulled=false;wheelMesh.castShadow=wheelMesh.receiveShadow=true;
    wheelMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    let roll=0;
    function spin(){
      writeWheels(wheelMesh,wheel,0,roll);
      wheelMesh.instanceMatrix.needsUpdate=true;
    }
    spin();pose.add(wheelMesh);

    const lightMesh = meshOf(lights, matGlow());
    lightMesh.castShadow = false;
    const tailMesh = meshOf(tail, matGlow());
    tailMesh.castShadow = false;
    pose.add(lightMesh, tailMesh);

    let signGlow;
    if (isTaxi){
      signGlow = glowSprite(0xffe0a0, 0.34, .34);
      signGlow.position.set(0,roof+.073*W,glassZ);
      pose.add(signGlow);
    }
    const mount=headMount(L,W,lightY);
    const headGlow = new THREE.Group();
    for (const s of [-1, 1]){
      const gl = glowSprite(0xfff0d0, 0.34, .55);
      gl.position.set(s*mount.side,mount.y,mount.nose);
      headGlow.add(gl);
    }
    pose.add(headGlow);
    const tailGlow = new THREE.Group();
    for (const s of [-1, 1]){
      const gl = glowSprite(0xff3a2a, 0.20, .4);
      gl.position.set(s * (W * 0.30), lightY, -L * 0.50);
      tailGlow.add(gl);
    }
    pose.add(tailGlow);

    const blob = shadowBlob(1, .9);
    blob.position.z = 0;
    root.add(blob);

    let t = 0, burned = false;
    let landT = 0, landTiltZ = 0, landTiltX = 0;

    function update(o, dt){
      dt = Math.min(0.06, num(dt, 0.016));
      t += dt;
      o = o || {};
      carLamps.set(o,mount);
      const dir = o.dir === undefined ? 0 : o.dir;
      const v = (typeof DIRV !== 'undefined' && DIRV[dir]) || [0, 1];
      root.rotation.y=window.CONTACT3?.carYaw(o)??o.turnYaw??Math.atan2(v[0],v[1]);
      if(!o.crashed){
        roll=(roll+num(o.speed,0)*dt/(40*wheel.R))%TAU3;
        spin();
      }

      /* 打滑：车身甩、略歪 */
      if (num(o.slipT, 0) > 0){
        pose.rotation.z = Math.sin(t * 7) * 0.05;
      } else {
        pose.rotation.z *= (1 - Math.min(1, dt * 6));
      }

      const crashed = !!o.crashed;
      if(o.exploded && !burned){
        // 每台车独立烘焙的顶点色。不能改共享材质，否则整条街的车都会变黑。
        burned=true;
        for(const mesh of [bodyMesh,glassMesh]){
          const color=mesh.geometry.attributes.color;
          for(let i=0;i<color.count;i++){
            const ash=.024+.065*color.getX(i);
            color.setXYZ(i,ash,ash*.82,ash*.74);
          }
          color.needsUpdate=true;
        }
        wheelMesh.count=Math.max(0,wheelMesh.count-2);
        glassMesh.visible=false;
        bodyMesh.scale.y*=.69;
        bodyMesh.scale.z*=.91;
      }
      const live = !burned && (!crashed || num(o.crashT, 0) < 1.2);
      const lamps=globalThis.DAY3?.view.lamps??1;
      if(signGlow)signGlow.visible=live&&lamps>.02;
      lightMesh.visible = live;
      tailMesh.visible = live;
      headGlow.visible = live && lamps>.02;
      tailGlow.visible = live;
      const hop = crashed ? .12 : (.40 + .10 * Math.sin(t * 3 + L));
      const top = crashed ? .10 : o.brake ? .78 : (.32 + .08 * Math.sin(t * 2.2 + L));
      for (const gl of headGlow.children) gl.material.opacity = hop*lamps;
      for (const gl of tailGlow.children) gl.material.opacity = top*(o.brake?1:.21+.79*lamps);
      if (crashed){
        pose.rotation.z = Math.min(0.21, num(o.crashT, 0) * 0.07);
        pose.position.y = Math.abs(Math.sin(pose.rotation.z)) * W * 0.5;
      }

      /* ---- 抛飞：爆炸把车掀起来，空中翻滚，落地弹一下再侧翻 ----
         car.launched 的初值由 CX.blast / cars.js 写；目前没有别处积分，
         这里做视觉积分（只动 pose / z / rot，不改车的 x/y 行驶逻辑）。
         若以后 cars.js 自己积分，把 car.launched.auto 设成 false 即可。 */
      if (o.launched && o.launched.auto !== false){
        const L = o.launched;
        L.t = num(L.t, 0) + dt;
        L.z = num(L.z, 0) + num(L.vz, 0) * dt;
        L.vz = num(L.vz, 0) - 20 * dt;
        L.rot = num(L.rot, 0) + num(L.spin, 0) * dt;
        if (L.z <= 0){
          const impact = Math.abs(num(L.vz, 0));
          if (impact > 2.2 && num(L.t, 0) < 2.4){
            L.z = 0;
            L.vz = impact * 0.35;
            L.vx *= 0.5; L.vy *= 0.5; L.spin *= 0.5;
          } else {
            L.z = 0;
            landT = 1.1;
            landTiltZ = clamp(num(L.spin, 0) * 0.06, -0.45, 0.45);
            landTiltX = clamp(num(L.rot, 0) % Math.PI * 0.18, -0.18, 0.18);
            o.launched = null;
          }
        }
      }
      const JL = o.launched;
      if (JL){
        const z = Math.max(0, num(JL.z, 0));
        const rot = num(JL.rot, 0);
        pose.position.y = z;
        pose.rotation.x = rot;
        pose.rotation.z = Math.sin(rot * 0.6) * 0.35;
        root.rotation.y += Math.sin(t * 9) * 0.02 * Math.min(1, z);
        tailGlow.visible = false;
        headGlow.visible = live && z < 0.4 && lamps>.02;
        blob.material.opacity = .9 * Math.max(0, 1 - z / 3.2);
        blob.scale.set(1 - Math.min(0.45, z * 0.14), 1, 1 - Math.min(0.45, z * 0.14));
      } else if (landT > 0){
        /* 落地后的残骸：歪倒、弹一下再停稳 */
        landT = Math.max(0, landT - dt);
        const k = 1 - landT / 1.1;
        const settle = Math.sin(Math.min(1, k) * Math.PI * 0.5);
        pose.position.y = Math.abs(Math.sin(k * Math.PI)) * 0.05;
        pose.rotation.x = landTiltX * settle + num(o.landTiltX, 0) * settle;
        pose.rotation.z = landTiltZ * settle + clamp(num(o.landTiltZ, 0), -0.5, 0.5) * settle;
        blob.material.opacity = .85;
      } else {
        const lt = num(o.landedT, 0);
        if (lt > 0){
          const k = Math.min(1, lt * 1.6);
          pose.position.y = Math.abs(Math.sin(k * Math.PI * 0.5)) * 0.06;
          pose.rotation.x = (num(o.landTiltX, 0.10)) * k;
          pose.rotation.z = clamp(num(o.landTiltZ, 0.22), -0.5, 0.5) * k;
          blob.material.opacity = .85;
        } else if (!crashed){
          pose.position.y = 0;
          pose.rotation.x = 0;
        }
      }

      /* 车灯呼吸（下雨路面反光的感觉） */
      // 接地面覆盖整个轴距，碰撞翻滚时保留轮胎与路面的支撑高度。
      if(!JL){
        const low=Math.abs(Math.sin(pose.rotation.x))*L*.35+Math.abs(Math.sin(pose.rotation.z))*W*.45;
        pose.position.y=Math.max(pose.position.y,low);
      }
      blob.scale.set(W*1.55,1,L*1.19);
      blob.material.opacity=(crashed?.7:.83)*Math.max(.12,1-pose.position.y/3);
    }

    return makeModel(root, update);
  }

  /* =========================================================
     屎：按 POO 颜色堆叠；热屎冒蒸汽；荧光屎发光
     ========================================================= */

  const POO_FALLBACK = {
    normal:  { dark: '#3d2a16', light: '#a97c46', glow: 0 },
    chili:   { dark: '#6e2114', light: '#d4603c', glow: 0 },
    milk:    { dark: '#5c4c30', light: '#cbbd92', glow: 0 },
    glow:    { dark: '#2f6a58', light: '#66d3aa', glow: 1 },
    chilmilk:{ dark: '#7e3520', light: '#c15a34', glow: 0 },
    glowmilk:{ dark: '#3a6f5b', light: '#6fc79b', glow: 1 },
    debris:  { dark: '#5a5248', light: '#8a8272', glow: 0 }
  };

  // 湿、半干和干痕共用材质，老化只改缩放和材质引用，不重复造网格。
  const stainFinishes=[];
  function stainFinish(stage){
    if(stainFinishes[stage])return stainFinishes[stage];
    const mat=new THREE.MeshStandardMaterial({vertexColors:true,
      color:[0xffffff,0xd4cec2,0x968e83][stage],roughness:[.44,.77,.98][stage]});
    mat.__keep=true;
    SURFACE3.apply(mat,'matte',true);
    return stainFinishes[stage]=mat;
  }
  function updateStain(mesh,p,R){
    const fresh=clamp(num(p.fresh,1),0,1);
    const dry=p.grip<=0||p.flat||(!fresh&&!p.onTrack);
    const scale=poopRadius3(p)/R;
    const smear=clamp(num(p.smear,0),0,1);
    const height=dry?.13:(.62+.38*fresh)*(1-.47*smear);
    mesh.scale.set(scale,height*scale,scale*(p.trail&&!p.pellet?Stains.trailWidth:1));
    mesh.material=stainFinish(dry?2:fresh<.45?1:0);
    return dry?0:fresh;
  }

  const spectrum=['#ed4877','#ff9741','#ffe84d','#69e777','#45d7ed','#7386ff','#cd68ff'];
  function createPoop(p){
    const poo = p || {};
    const type = poo.type || poo.kind || (poo.debris ? 'debris' : 'normal');
    const def = (typeof POO !== 'undefined' && POO[type]) || POO_FALLBACK[type] || POO_FALLBACK.normal;
    const rainbow=type==='rainbow',band=poo.band||0;
    const darkC = poo.pigeon?'#75644c':rainbow?spectrum[band]:def.dark || '#3d2a16';
    const lightC = poo.pigeon?'#fffbe8':rainbow?spectrum[(band+1)%7]:def.light || '#a97c46';
    const runny = clamp(num(poo.runny, 0), 0, 1);
    const smear = clamp(num(poo.smear, 0), 0, 1);
    const R = poopRadius3(poo);
    const flat = !!poo.flat || smear > .7;
    const debris = !!poo.debris || type === 'debris';

    const root = new THREE.Group();
    const parts = [];

    if (debris){
      addPart(parts, cylG(R * 0.9, R * 0.95, 0.012, 10), '#2a2622', 0, 0.006, 0);
      for (let i = 0; i < 4; i++){
        const a = (poo.seed || 0) + i * 1.7;
        addPart(parts, sphG(1, 5, 4), i % 2 ? '#5c564e' : '#46423c',
          Math.cos(a) * R * 0.55, R * 0.19 + 0.003, Math.sin(a) * R * 0.45,
          0, a, 0, R * 0.30, R * 0.19, R * 0.26);
      }
      const m = meshOf(parts, matBody());
      root.add(m);
      return makeModel(root, function(){});
    }

    // 滴漏：有机不规则的湿润粘稠液滴 + 立体饱满滴丘 + 周围飞溅微滴 + 湿亮高光。
    if(poo.drip){
      const seed=poo.seed||0;
      const move=!!poo.moving;
      const sx=move?1.22:1.06, sz=move?.84:.96;
      const rimC=shadeHex(darkC,.70);
      const midC=shadeHex(darkC,1.16);
      const topC=shadeHex(lightC,.92);
      const sheenC=shadeHex(lightC,1.32);

      // 不规则贴地湿边，避免僵硬圆饼感
      addPart(parts,cylG(R*.82,R*.92,.007,11),rimC,0,.0035,0,0,0,0,sx,1,sz);
      for(let i=0;i<3;i++){
        const a=seed*1.3+i*(TAU3/3)+.4;
        const rad=R*(.44+.12*Math.sin(seed*3+i*2.1));
        const ox=Math.cos(a)*R*.36*sx, oz=Math.sin(a)*R*.32*sz;
        addPart(parts,sphG(1,7,4),shadeHex(darkC,.82),ox,.012,oz,0,a,0,rad*1.08,.010,rad*.80);
      }

      // 饱满粘稠的液滴主体 + 偏心小软尖
      const h1=R*.34, h2=R*.20;
      addPart(parts,sphG(1,10,6),darkC,0,h1*.90+.004,0,0,seed*.5,0,R*.78*sx,h1,R*.72*sz);
      const dx=Math.cos(seed)*R*.10, dz=Math.sin(seed)*R*.08;
      addPart(parts,sphG(1,8,5),midC,dx,h1*1.48+h2*.38,dz,0,seed+1.1,0,R*.46*sx,h2,R*.42*sz);
      addPart(parts,sphG(1,7,4),topC,dx*.5-R*.035,h1*1.72+h2*.88,dz*.5+R*.025,0,seed+2,0,R*.23,R*.115,R*.20);

      // 周围飞溅的 3~4 颗微小液滴（行进时偏向身后拖曳）
      const drops=3+(Math.abs(Math.floor(seed*10))%2);
      const sheenParts=[];
      addPart(sheenParts,sphG(1,7,4),sheenC,dx-R*.16,h1*1.65+h2*.68,dz+R*.12,0,seed*.4,0,R*.22,R*.05,R*.12);
      for(let i=0;i<drops;i++){
        const ang=move
          ? Math.PI+(i-(drops-1)*.5)*.58+Math.sin(seed*4+i*1.9)*.20
          : seed+i*(TAU3/drops)+.6+Math.sin(seed*2+i)*.26;
        const dist=R*(.96+.28*((Math.sin(seed*5+i*2.7)+1)*.5));
        const dr=R*(.15+.11*((Math.cos(seed*3+i*1.7)+1)*.5));
        const dh=dr*(.34+.10*(i%2));
        const px=Math.cos(ang)*dist, pz=Math.sin(ang)*dist;
        const dc=rainbow?spectrum[(band+i+1)%7]:(i%2?midC:darkC);
        addPart(parts,sphG(1,7,4),rimC,px,.006,pz,0,ang,0,dr*1.12,.005,dr*.92);
        addPart(parts,sphG(1,7,4),dc,px,dh*.90+.004,pz,0,ang,0,dr*(move?1.15:1),dh,dr*.92);
        if(i===0){
          addPart(sheenParts,sphG(1,6,3),sheenC,px-dr*.18,dh*1.58+.004,pz+dr*.14,0,ang,0,dr*.34,dh*.22,dr*.20);
        }
      }

      const m=meshOf(parts,stainFinish(0));
      m.castShadow=true;
      m.rotation.y=-(poo.dripAngle??poo.seed??0);
      root.add(m);
      const sheen=meshOf(sheenParts,matGloss());
      sheen.castShadow=false;
      sheen.rotation.y=m.rotation.y;
      root.add(sheen);
      let beacon;
      if(def.glow){
        const beads=[];
        for(const side of [-1,1])
          addPart(beads,sphG(.03,6,4),lightC,0,.034,side*R*.52);
        beacon=meshOf(beads,matGlow());beacon.rotation.y=m.rotation.y;
        beacon.castShadow=false;root.add(beacon);
      }
      return makeModel(root,function(o){
        const cur=o||poo;
        const fresh=updateStain(m,cur,R);
        const life=num(cur.life,1);
        if(life<.20){
          const u=life/.20;
          const plop=Math.cos(u*Math.PI*1.5)*(1-u)*.24;
          m.scale.x*=1+plop;
          m.scale.z*=1+plop;
          m.scale.y*=Math.max(.55,1-plop*1.3);
        }
        sheen.scale.copy(m.scale);
        sheen.visible=fresh>.35;
        if(beacon){
          beacon.scale.setScalar(poopRadius3(cur)/R);
          beacon.visible=fresh>0 && (rainbow || DAY3.view.night>.15);
        }
      });
    }

    // 连喷沿行进方向铺成窄条，金丝熊留下独立小球。每个点只用一个轻量网格。
    if(poo.trail||poo.pellet){
      const pellet=!!poo.pellet;
      const h=R*(pellet?.58:.115);
      addPart(parts,sphG(1,9,5),darkC,0,h+.004,0,0,0,0,R,h,R*(pellet?.88:1));
      addPart(parts,sphG(1,6,4),lightC,-R*.22,h*1.89,R*.16,0,0,0,R*.3,h*.16,R*.15);
      const m=meshOf(parts,stainFinish(0));
      m.castShadow=pellet;
      m.rotation.y=-(poo.trailAngle??poo.seed??0);
      root.add(m);
      let beacon;
      if(def.glow){
        const beads=[];
        for(const side of [-1,1])
          addPart(beads,sphG(.032,6,4),lightC,0,.036,side*R*.54);
        beacon=meshOf(beads,matGlow());beacon.rotation.y=m.rotation.y;
        beacon.castShadow=false;root.add(beacon);
      }
      return makeModel(root,function(o){
        const fresh=updateStain(m,o||poo,R);
        if(beacon)beacon.visible=fresh>0 && (rainbow || DAY3.view.night>.15);
      });
    }

    /* 贴地污渍：不规则的几块扁球，别做成一块圆盘 */
    addPart(parts, cylG(R * 0.82, R * 0.88, 0.008, 12), shadeHex(darkC, 0.60), 0, 0.004, 0);
    const lobes = flat ? 6 : 4;
    for (let i = 0; i < lobes; i++){
      const a = (poo.seed || 0) + i * (TAU3 / lobes) + 0.35;
      const rad = R * (0.72 + 0.18 * Math.sin((poo.seed || 0) * 2 + i * 1.7));
      addPart(parts, sphG(1, 7, 4), shadeHex(darkC, 0.80),
        Math.cos(a) * rad * 0.58, 0.012,
        Math.sin(a) * rad * 0.42,
        0, a, 0,
        rad * 0.62, 0.012, rad * 0.46);
    }

    /* 主体：宽高与体积随力度成正比增长；稀奶类偏摊开，常规与蓄力保留饱满立体堆叠 */
    const liquidType = type === 'milk' || type === 'chilmilk' || type === 'glowmilk' || type === 'latte';
    const hMul = (flat ? 0.34 : 1) * (0.82 + runny * 0.28 - smear * 0.24);
    const wK = 1 + runny * 0.18 + smear * 0.15;
    if (flat || (liquidType && runny > 0.65)){
      /* 踩扁或极稀奶类：宽摊基底 + 中央隆起 */
      const r1 = R * 0.17 * hMul, r2 = R * 0.14 * hMul, r3 = R * 0.10 * hMul;
      addPart(parts, sphG(1, 10, 6), darkC, 0, r1 + 0.004, 0, 0, (poo.seed || 0), 0, R * 0.88, r1, R * 0.72);
      addPart(parts, sphG(1, 9, 6), shadeHex(darkC, 1.14), R * 0.14, r1 * 1.85 + r2 * 0.45, -R * 0.09, 0, (poo.seed || 0) + 1, 0, R * 0.56, r2, R * 0.48);
      addPart(parts, sphG(1, 8, 5), shadeHex(lightC, 0.90), -R * 0.08, r1 * 1.85 + r2 * 1.15 + r3 * 0.4, R * 0.07, 0, (poo.seed || 0) + 2, 0, R * 0.32, r3, R * 0.28);
    } else {
      const tiers = [
        { r: 0.64, sy: 0.50, dx: 0.00, dz: 0.00, c: darkC },
        { r: 0.50, sy: 0.48, dx: 0.12, dz: -0.05, c: shadeHex(darkC, 1.16) },
        { r: 0.36, sy: 0.52, dx: -0.03, dz: 0.08, c: shadeHex(lightC, 0.82) },
        { r: 0.22, sy: 0.58, dx: 0.10, dz: 0.00, c: shadeHex(lightC, 0.94) },
        { r: 0.11, sy: 0.62, dx: -0.02, dz: -0.04, c: lightC }
      ];
      let base = 0.004;
      for (let i = 0; i < tiers.length; i++){
        const tr = tiers[i];
        const ry = R * tr.sy * 0.24 * hMul + 0.0015;
        const cy = base + ry;
        addPart(parts, sphG(1, 10, 6), rainbow?spectrum[i]:tr.c,
          tr.dx * R, cy, (tr.dz + Math.sin((poo.seed || 0) + i) * 0.06) * R,
          0, (poo.seed || 0) * 0.7 + i * 0.8, 0,
          R * tr.r * wK, ry, R * tr.r * 0.84 * wK);
        base = cy + ry * 0.30;
      }
    }
    if (!flat && runny > 0.55){
      const spCount = runny >= 0.9 ? 5 : 3;
      for (let i = 0; i < spCount; i++){
        const a = (poo.seed || 0) * 1.7 + i * (TAU3 / spCount) + 0.25;
        const dist = R * (0.98 + 0.26 * ((Math.sin((poo.seed || 0) * 3 + i * 2.3) + 1) * 0.5));
        const sr = R * (0.10 + 0.06 * runny) * (0.8 + 0.35 * (i % 2));
        const sh = sr * 0.30;
        addPart(parts, sphG(1, 6, 4), i % 2 ? shadeHex(darkC, 1.12) : darkC,
          Math.cos(a) * dist, sh * 0.8 + 0.004, Math.sin(a) * dist,
          0, a, 0, sr * 1.12, sh, sr * 0.9);
      }
    }
    const m = meshOf(parts, stainFinish(0));
    root.add(m);
    const bubbles=[];
    if(type==='soda'||type==='durian'){
      const fizz=type==='soda';
      for(let i=0;i<(fizz?6:3);i++){
        const bits=[];
        if(fizz){
          addPart(bits,sphG(.034,9,6),lightC);
          addPart(bits,sphG(.013,6,4),'#ffffff',.012,.022,.015);
        }else{
          const curl=Array.from({length:11},(_,j)=>new V3(.043*Math.sin(j*.67),j*.024,0));
          addPart(bits,FORM3.tube(curl,.011,5),'#a7c646');
        }
        const bubble=meshOf(bits,matGloss());
        bubble.castShadow=false;root.add(bubble);bubbles.push(bubble);
      }
    }

    /* 荧光 / 热气 */
    const isGlow = !!def.glow || type === 'glow' || type === 'glowmilk';
    let glowSp = null, glowCore = null, hotSp = null;
    if (isGlow){
      glowSp = glowSprite(0x59e0c0, R * 3.2, .30);
      glowSp.position.y = R * 0.28;
      root.add(glowSp);
      glowCore = glowSprite(0x9fffd8, R * 1.0, .60);
      glowCore.position.y = R * 0.42;
      root.add(glowCore);
    }

    const steam = [];
    const steamGroup = new THREE.Group();
    for (let i = 0; i < 5; i++){
      const sp = glowSprite(0xfff2da, 0.16 + R * 0.45, .30);
      sp.material.blending = THREE.AdditiveBlending;
      sp.material.color = new THREE.Color(0xffe2c0);
      sp.position.set((i % 2 ? 1 : -1) * R * 0.30, 0.12, (i % 3 - 1) * R * 0.2);
      steamGroup.add(sp);
      steam.push(sp);
    }
    steamGroup.visible = false;
    steamGroup.renderOrder = 3;
    root.add(steamGroup);

    if (num(poo.fresh, 1) > 0.4){
      hotSp = glowSprite(0xffc886, R * 2.2, .30);
      hotSp.position.y = R * 0.30;
      root.add(hotSp);
    }

    let t = Math.random() * 10;

    function update(o, dt){
      dt = Math.min(0.06, num(dt, 0.016));
      t += dt;
      o = o || {};
      const freshness=updateStain(m,o,R);
      for(let i=0;i<bubbles.length;i++){
        const b=bubbles[i],u=(t*(type==='soda'?1.75:.7)+i*.39)%1;
        b.visible=!!freshness && !o.popped;
        const a=i*2.4,spread=type==='soda'?R*.66:R*(.5+u*2);
        b.position.set(Math.cos(a)*spread,.075+.38*u,Math.sin(a)*spread);
        b.scale.setScalar(Math.sin(Math.PI*u)*(type==='soda'?1.5:1));
        b.rotation.y=t+i;
      }
      const hotK = o.hot && freshness ? clamp(1 - num(o.life, 0) / 2.2, 0, 1) : 0;
      steamGroup.visible = hotK > 0.02;
      if (hotK > 0.02){
        for (let i = 0; i < steam.length; i++){
          const sp = steam[i];
          const ph = (t * 0.36 + i * 0.19) % 1;
          sp.position.y = 0.10 + ph * (0.32 + R * 0.42);
          sp.position.x = (i % 2 ? 1 : -1) * R * (0.12 + ph * 0.28) + Math.sin(t * 1.2 + i) * R * 0.08;
          sp.position.z = ((i % 3) - 1) * R * 0.13 + Math.cos(t * 1.1 + i) * R * 0.08;
          sp.material.opacity = hotK * (1 - ph * 0.45) * .60;
          sp.scale.setScalar(0.16 + R * (0.34 + ph * 0.55));
        }
        if (hotSp) hotSp.material.opacity = hotK * .34;
      }
      if (hotSp) hotSp.visible = hotK > 0.02;
      if (glowSp){
        glowSp.visible=glowCore.visible=freshness>0;
        const g = .28 + Math.sin(t * 2.2 + (o.seed || 0)) * .08;
        glowSp.material.opacity = g*freshness;
        glowSp.scale.setScalar(R * 3.2 + Math.sin(t * 2.2) * R * 0.30);
        if (glowCore){
          glowCore.material.opacity = (.46 + Math.sin(t * 3.1 + (o.seed || 0)) * .12)*freshness;
          glowCore.scale.setScalar(R * (1.0 + Math.sin(t * 3.1) * .10));
        }
      }
    }

    return makeModel(root, update);
  }

  /* =========================================================
     食物：奶酪 / 辣椒 / 过期奶 / 荧光菇 / 咸鱼 / 咖啡豆 / 糯米团
     ========================================================= */

  const FOOD_FALLBACK = {
    cheese: { hex: '#e8c153', dark: '#a9822a' },
    chili:  { hex: '#d0412c', dark: '#8f2a1b' },
    milk:   { hex: '#e6dfcf', dark: '#a89c86' },
    glow:   { hex: '#6fd8ac', dark: '#3a8f72' }
  };

  function createFood(kind){
    const k = kind || 'cheese';
    const def = (typeof FOOD !== 'undefined' && FOOD[k]) || FOOD_FALLBACK[k] || FOOD_FALLBACK.cheese;
    const hex = def.hex || '#e8c153';
    const dark = def.dark || '#a9822a';
    const root = new THREE.Group();
    const parts = [];

    if(k==='banana'){
      const path=Array.from({length:13},(_,i)=>new V3((i-6)*.018,.028+.00165*(i-6)**2,0));
      addPart(parts,FORM3.tube(path,path.map((_,i)=>.028-.00049*(i-6)**2),9),hex);
      addPart(parts,cylG(.006,.012,.039,8),dark,.113,.101,0,0,0,-.4);
      addPart(parts,sphG(.011,8,5),dark,-.109,.088,0);
    }else if(k==='durian'){
      addPart(parts,sphG(.075,14,10),hex,0,.08,0);
      for(let row=-3;row<=3;row++)for(let i=0;i<10;i++){
        const a=i*.6283+row*.32,b=row*.41;
        const point=r=>new V3(r*Math.cos(b)*Math.sin(a),.08+r*Math.sin(b),r*Math.cos(b)*Math.cos(a));
        addSeg(parts,point(.069),point(.096),.017,.001,i%3?dark:hex,5);
      }
      addPart(parts,cylG(.01,.014,.039,8),'#825333',0,.168,0);
    }else if(k==='soda'){
      addPart(parts,cylG(.044,.044,.136,18),hex,0,.07,0);
      for(const h of [.008,.138])addPart(parts,cylG(.046,.046,.009,18),'#e5e1ce',0,h,0);
      for(let j=0;j<6;j++)addPart(parts,sphG(.008,8,5),'#fefced',.044*Math.sin(j),.028+j*.017,.044*Math.cos(j));
      addPart(parts,cylG(.045,.045,.026,18),dark,0,.08,0);
      addPart(parts,R.torusG(.012,.003,6,12),dark,0,.145,0,Math.PI/2);
    }else if(k==='ice'){
      addPart(parts,cylG(.055,.008,.12,12),dark,0,.061,0);
      for(let i=0;i<3;i++)addPart(parts,cylG(.024+i*.014,.023+i*.014,.006,12),'#f7c582',0,.039+i*.034,0);
      addPart(parts,sphG(.06,14,9),hex,0,.148,0);
      addPart(parts,sphG(.021,10,7),'#d62c40',0,.212,0);
    }else if(k==='rainbow'){
      for(let i=0;i<7;i++)
        addPart(parts,sphG(1,12,6),spectrum[i],.006*Math.sin(i*3),.013+i*.023,0,0,0,0,.054,.014,.054);
    }else if(k==='chili'){
      // 果肉由肩部逐渐弯向尖端，萼片与弯柄共用中心。
      addPart(parts,FORM3.loft('z',[
        [-.082,.014,.014,-.012,.036],[-.074,.029,.028,-.012,.035],
        [-.046,.033,.032,-.009,.033],[-.01,.027,.026,-.002,.029],
        [.03,.02,.019,.01,.023],[.064,.012,.012,.024,.021],
        [.085,.006,.006,.04,.027],[.099,.0015,.002,.051,.038]
      ],14,.89),hex);
      addPart(parts,FORM3.tube([new V3(-.012,.036,-.08),new V3(-.012,.04,-.097),
        new V3(-.01,.054,-.112),new V3(0,.058,-.12)],[.009,.006,.005,.004]),'#577435');
      addPart(parts,sphG(1,12,7),'#628637',-.012,.036,-.079,0,0,0,.022,.022,.008);
    }else if(k==='milk'){
      const w=.046;
      addPart(parts,FORM3.loft('y',[[0,.042,.041],[.004,w,.044],[.145,w,.044],
        [.15,.045,.043],[.18,.044,.006],[.186,.044,.002]],12,.16),hex);
      addPart(parts,boxG(.089,.012,.003),'#ded4c0',0,.19,0);
      for(const s of [-1,1]){
        addPart(parts,boxG(.076,.053,.0018),'#4b789a',0,.093,s*.044);
        addPart(parts,boxG(.08,.006,.0018),'#d1b571',0,.057,s*.044);
        addPart(parts,sphG(1,12,7),'#f2efe3',0,.094,s*.046,0,0,0,.012,.017,.0015);
      }
      addPart(parts,cylG(.013,.014,.012,14),'#427997',-.018,.17,.025,.94);
    }else if(k==='glow'){
      addPart(parts,FORM3.loft('y',[[0,.021,.022],[.009,.027,.026],[.037,.019,.017,.005],
        [.079,.014,.015,.009],[.094,.019,.02,.004]],12),'#cfe7d6');
      addPart(parts,FORM3.loft('y',[[.074,.021,.021],[.071,.064,.061],[.076,.075,.072],
        [.09,.065,.064],[.116,.047,.044],[.127,.026,.023],[.13,.006,.006]],20,1,
        i=>i<2?[.56,.71,.56]:[1,1,1]),hex,0,.006,0);
      for(let i=0;i<7;i++){
        const a=i*TAU3/7,r=i%2?.043:.058;
        addPart(parts,sphG(.006,8,5),'#dbf5d9',r*Math.cos(a),i%2?.123:.108,r*Math.sin(a));
      }
    }else if(k==='fish'){
      // 银鳞背、浅色鱼腹和一对分开的尾鳍。
      addPart(parts,FORM3.loft('z',[
        [-.096,.008,.009,0,.032],[-.065,.037,.028,0,.034],[-.024,.044,.037,0,.038],
        [.021,.039,.032,0,.034],[.066,.015,.013,0,.026],[.08,.009,.009,0,.025]
      ],14,1,(i,x,y)=>y<-.16?[1.33,1.25,1.05]:y>.52?[.44,.65,.69]:[1,1,1]),hex);
      for(const s of [-1,1]){
        addPart(parts,sphG(1,11,7),dark,s*.021,.025,.09,0,.54*s,0,.013,.009,.035);
        addPart(parts,sphG(.012,10,7),'#fcf7ce',s*.029,.052,-.065);
        addPart(parts,sphG(.007,8,6),'#182936',s*.032,.059,-.069);
      }
      for(let i=0;i<3;i++)
        addPart(parts,boxG(.036,.004,.006),'#f6ecd3',0,.075-i*.003,i*.025-.031,0,-.38,0);
    }else if(k==='coffee'){
      // 三颗烘焙豆，每颗都有一条弯曲中缝。
      for(const [x,z,a] of [[-.036,-.028,-.4],[.038,-.019,.31],[-.008,.053,1.2]]){
        addPart(parts,sphG(1,14,9),hex,x,.023,z,0,a,0,.032,.023,.047);
        const seam=[];
        for(let i=-3;i<=3;i++){
          const u=.005*Math.sin(i*1.1),v=i*.013;
          seam.push(new V3(x+u*Math.cos(a)+v*Math.sin(a),.046-i*i*.00108,z+v*Math.cos(a)-u*Math.sin(a)));
        }
        addPart(parts,FORM3.tube(seam,.0038,6),dark);
      }
    }else if(k==='rice'){
      // 糯米团下方压平，用叶片包住下半边。
      addPart(parts,FORM3.loft('y',[[.001,.057,.047],[.01,.074,.057],[.053,.082,.064],
        [.092,.064,.049],[.114,.035,.029],[.119,.009,.009]],16,.91),hex);
      for(const side of [-1,1]){
        addPart(parts,boxG(.069,.057,.006),'#315447',0,.033,side*.061,-side*.145);
        addPart(parts,boxG(.065,.006,.008),'#759256',0,.061,side*.065);
      }
      for(let i=0;i<11;i++){
        const a=i*2.4,r=.014+i*.004;
        addPart(parts,sphG(1,7,5),i%4?'#fff8e7':'#d9b781',r*Math.sin(a),.12-6.5*r*r,.8*r*Math.cos(a),0,a,0,.01,.004,.005);
      }
    }else{
      // 弧形硬皮与贯穿气孔。挤出时给切口倒圆，保留孔内的阴影。
      const wedge=cachedGeo('cheese-cut',()=>{
        const contour=new THREE.Shape();
        contour.moveTo(-.083,.054);contour.quadraticCurveTo(0,.109,.083,.054);
        contour.lineTo(.005,-.094);contour.quadraticCurveTo(0,-.1,-.005,-.094);
        contour.closePath();
        for(const [x,y,r] of [[-.036,.039,.012],[.024,.018,.009],[0,-.037,.007],[.006,.058,.005]]){
          const hole=new THREE.Path();hole.absarc(x,y,r,0,TAU3,true);contour.holes.push(hole);
        }
        return new THREE.ExtrudeGeometry(contour,{depth:.068,bevelThickness:.0028,
          bevelSize:.002,bevelSegments:2,curveSegments:6}).rotateX(-Math.PI/2);
      });
      addPart(parts,wedge,hex,0,.003,0);
      const rind=[];
      for(let i=0;i<=12;i++){const t=i/12;rind.push(new V3(-.083+.166*t,.009,-.055-.11*t*(1-t)));}
      addPart(parts,FORM3.tube(rind,.0034,6),dark);
    }
    root.add(meshOf(parts,k==='chili'||k==='glow'?matGloss():matBody()));
    root.add(shadowBlob(k==='milk'?.17:.25,.52));
    if (k === 'glow'){
      const gl = glowSprite(0x6fd8ac, 0.55, .32);
      gl.position.y = 0.10;
      root.add(gl);
    }
    return root;
  }

  /* =========================================================
     道具：17 件容器 / 玩具 / 家电
     ========================================================= */

  function createItem(it){
    const item = it || {};
    const id = item.id || 'box';
    const root = new THREE.Group();
    const parts=[],metal=[],glass=[],soft=[],solids=[];
    let spin=null,pendulum=null,glow=null,shadow=.3;
    const box=(set,c,w,h,d,x,y,z,rx=0,ry=0,rz=0)=>addPart(set,boxG(w,h,d),c,x,y,z,rx,ry,rz);
    const ring=(set,c,r,t,x,y,z,rx=Math.PI/2,ry=0)=>addPart(set,torusG(r,t,6,24),c,x,y,z,rx,ry,0);
    const round=(set,c,rows,n=18,shape=1,x=0,y=0,z=0,ry=0)=>
      addPart(set,FORM3.loft('y',rows,n,shape),c,x,y,z,0,ry);
    const wire=(set,c,path,r)=>addPart(set,FORM3.tube(path.map(p=>new V3(...p)),r,7),c);
    const hull=(w,d,low,high,x=0,z=0,yaw=0,disc=false)=>solids.push({x,z,w,d,low,high,yaw,disc});
    const post=(r,low,high,x=0,z=0)=>hull(2*r,2*r,low,high,x,z,0,true);
    const steel='#a5aeb2',iron='#343840',brass='#bb9052';
    switch (id){
      case 'fan': {
        shadow=.43;
        const h=1.083,r=.223;
        round(parts,'#596773',[[0,.177,.177],[.016,.184,.184],[.032,.16,.16],[.047,.052,.052]],24);
        addPart(metal,cylG(.019,.024,h-.04,12),steel,0,h/2+.02,-.038);
        addPart(parts,cylG(.029,.032,.119,12),iron,0,.678,-.038);
        addPart(parts,cylG(.074,.058,.14,18),'#5d6975',0,h,-.054,Math.PI/2);
        for(const z of [-.022,.052])ring(metal,steel,r,.005,0,h,z,0);
        for(const q of [.073,.121,.17])ring(metal,steel,q,.0019,0,h,.074-.023*q/r,0);
        for(let i=0;i<21;i++){
          const a=i*TAU3/21,x=r*Math.cos(a),y=r*Math.sin(a);
          wire(metal,'#8e9ca2',[[0,h,.077],[x*.64,h+y*.64,.062],[x,h+y,.052],[x,h+y,-.022],[0,h,-.051]],.0019);
        }
        const blades=[];
        for(let i=0;i<4;i++){
          const a=i*Math.PI/2;
          addPart(blades,FORM3.loft('y',[[.022,.022,.009],[.076,.039,.011,.005],
            [.157,.049,.011,.025],[.187,.033,.009,.03],[.196,.016,.006,.027]],12,.71),
            '#aabfc9',0,0,0,0,0,a);
        }
        spin=meshOf(blades,matGloss());spin.position.set(0,h,.019);root.add(spin);
        addPart(parts,cylG(.047,.047,.029,18),iron,0,h,.075,Math.PI/2);
        post(.032,.046,h,0,-.038);
        hull(2*r,.15,h-r,h+r);
        break;
      }
      case 'fan2': {
        // 轴心在天花板下。扇叶水平旋转，下面可通行。
        shadow=0;
        addPart(metal,cylG(.018,.018,.311,12),iron,0,2.287,0);
        addPart(metal,cylG(.08,.056,.055,16),brass,0,2.419,0);
        round(metal,'#736953',[[2.047,.042,.042],[2.071,.113,.113],[2.152,.119,.119],
          [2.177,.077,.077],[2.181,.041,.041]],24);
        const blades=[];
        for(let i=0;i<5;i++)addPart(blades,FORM3.loft('z',[
          [.077,.019,.006],[.14,.038,.007],[.54,.055,.009],[.581,.048,.008],[.599,.026,.007]
        ],10,.425),'#936c43',0,0,0,0,TAU3*i/5,.116);
        spin=meshOf(blades,matBody());spin.position.y=2.095;root.add(spin);
        break;
      }
      case 'toy': {
        addPart(soft,FORM3.loft('z',[[-.073,.016,.016,0,.046],[-.049,.045,.037,0,.041],
          [.009,.049,.041,0,.043],[.055,.034,.03,0,.044],[.091,.008,.011,0,.034]],14),'#948293');
        for(const s of [-1,1]){
          addPart(soft,sphG(1,10,6),'#cb9ea3',s*.027,.072,.039,.16,0,-s*.31,.018,.023,.009);
          addPart(glass,sphG(.006,8,5),'#201b23',s*.022,.054,.066);
        }
        addPart(soft,sphG(.008,9,5),'#c6898d',0,.037,.091);
        wire(soft,'#b9939f',[[0,.042,-.068],[.013,.026,-.102],[.036,.006,-.123],[.046,.005,-.171],[.076,.005,-.196]],[.005,.005,.004,.004,.003]);
        shadow=.218;
        break;
      }
      case 'can':
      case 'can2': {
        const biscuit=id==='can2',r=biscuit?.102:.055,h=biscuit?.079:.067;
        shadow=r*2.9;
        round(metal,steel,[[0,r*.93,r*.93],[.003,r,r],[h-.003,r,r],[h,r*.95,r*.95]],24);
        addPart(parts,cylG(r+.0006,r+.0006,h-.012,24),biscuit?'#435c72':'#b75235',0,h/2,0);
        for(const y of [.003,h-.002])ring(metal,biscuit?brass:'#c6c7c4',r,.0025,0,y,0);
        if(biscuit){
          addPart(metal,cylG(r*1.012,r*1.012,.011,24),'#998358',0,h-.004,0);
          ring(metal,brass,r*.79,.002,0,h+.002,0);
          addPart(parts,cylG(.052,.052,.001,18),'#935b40',0,h+.002,0);
        }else{
          ring(metal,'#64686a',r*.85,.0015,0,h+.0005,0);
          addPart(metal,torusG(.009,.002,6,14),'#dadcde',0,h+.002,.007,Math.PI/2,0,0,.8,1.23,1);
          addPart(parts,sphG(1,12,6),'#f6dfa1',0,h*.5,r+.0002,0,0,0,.019,.01,.002);
          addPart(parts,coneG(.009,.016,3),'#f6dfa1',-.023,h*.5,r-.004,0,0,-Math.PI/2);
        }
        break;
      }
      case 'box': {
        shadow=.7;
        const w=.51,d=.394,h=.302,t=.009;
        box(parts,'#6e5437',w,t,d,0,t*.5,0);
        for(const s of [-1,1]){
          box(parts,'#bb9263',w,h,t,0,h*.5,s*(d-t)*.5);
          box(parts,'#a48157',t,h,d-t*2,s*(w-t)*.5,h*.5,0);
          const a=.76,l=.15;
          box(parts,'#c99b67',l,t,d-.023,s*(w*.5+Math.cos(a)*l*.5),h+Math.sin(a)*l*.5,0,0,0,s*a);
          box(parts,'#b68955',w-.018,t,.141,0,h+.038,s*(d*.5+.059),-s*.57);
          box(parts,'#d2b489',.044,h+.001,t*.47,.031,h*.5,s*(d*.5+.001));
        }
        box(parts,'#dfd2bc',.128,.081,.003,-.12,.168,d*.5+.002);
        for(let i=0;i<15;i++)box(parts,iron,i%3?.002:.004,.039,.002,-.164+i*.006,.162,d*.5+.004);
        hull(w,d,0,h);
        break;
      }
      case 'box2': {
        shadow=.71;
        box(parts,'#6b4a2d',.562,.286,.407,0,.143,0);
        for(let i=0;i<4;i++){
          for(const s of [-1,1])box(parts,i%2?'#8c6541':'#805937',.56,.065,.012,0,.039+i*.07,s*.206);
          box(parts,'#956e49',.571,.04,.1,0,.303,-.155+i*.103);
        }
        for(const s of [-1,1]){
          box(metal,iron,.036,.33,.434,s*.201,.165,0);
          for(const y of [.034,.245,.3])addPart(metal,sphG(.006,8,5),steel,s*.201,y,.218);
        }
        box(metal,brass,.069,.068,.012,0,.259,.218);
        box(metal,iron,.012,.023,.006,0,.253,.226);
        hull(.571,.434,0,.33);
        break;
      }
      case 'yarn': {
        const r=.084;
        addPart(soft,sphG(r,18,12),'#a4607f',0,r,0);
        for(let i=0;i<18;i++){
          const band=(i%6-2.5)*.0095,rot=Math.floor(i/6)*1.08;
          addPart(soft,torusG(Math.sqrt(r*r-band*band),.0038,5,24),
            i%2?'#bb7291':'#cb8aa0',band*Math.sin(rot),r,band*Math.cos(rot),.28,rot,i*.39);
        }
        wire(soft,'#b06a86',[[.07,.042,0],[.1,.008,.009],[.131,.005,.045],
          [.118,.004,.086],[.142,.004,.109],[.199,.004,.092],[.234,.004,.135]],.0037);
        post(.086,0,r*2);
        break;
      }
      case 'slipper':
      case 'boots': {
        const boot=id==='boots',width=boot?.056:.05;
        shadow=.41;
        for(const s of [-1,1]){
          const x=s*.076,yaw=s*.115;
          const geom=FORM3.loft('z',[[-.119,.021,.009,0,.013],[-.105,.038,.013,0,.014],
            [-.048,.043,.012,0,.013],[.022,width*.94,.012,-s*.003,.014],
            [.086,width,.012,-s*.004,.014],[.132,.042,.011,-s*.006,.015],
            [.148,.019,.007,-s*.006,.018]],14,.702);
          addPart(parts,geom,boot?'#1e2921':'#6c5c4d',x,0,0,0,yaw);
          if(boot){
            round(glass,'#30493b',[[.021,.043,.081,0,.029],[.052,.05,.08,0,.032],
              [.094,.047,.067,0,.043],[.143,.044,.057,0,.046],[.227,.052,.066,0,.043],
              [.297,.058,.073,0,.043],[.301,.054,.069,0,.043],[.292,.05,.065,0,.043],
              [.222,.047,.059,0,.044],[.14,.04,.052,0,.045]],16,.83,x,0,0,yaw);
            addPart(glass,FORM3.loft('z',[[-.045,.046,.044,0,.061],[.011,.047,.04,0,.059],
              [.069,.054,.031,0,.051],[.121,.044,.023,0,.046],[.144,.029,.016,0,.038]],12,.78),
              '#354f40',x,0,0,0,yaw);
            round(parts,'#bd9e58',[[.263,.057,.071,0,.043],[.273,.058,.072,0,.043]],16,.83,x,0,0,yaw);
            hull(.111,.143,.02,.3,x-.043*Math.sin(yaw),-.043*Math.cos(yaw),yaw);
          }else{
            addPart(soft,FORM3.loft('z',[[.012,.046,.028,0,.049],[.037,.052,.031,0,.053],
              [.089,.052,.026,0,.048],[.129,.039,.021,0,.041],[.146,.021,.014,0,.034]],16,.83),
              s<0?'#ad8873':'#ae8a73',x,0,0,0,yaw);
            const trim=[];
            for(let i=0;i<=10;i++){
              const a=i*Math.PI/10;
              trim.push(new V3(.047*Math.cos(a),.043+.035*Math.sin(a),.015));
            }
            addPart(soft,FORM3.tube(trim,.004,6),'#ead5b5',x,0,0,0,yaw);
          }
        }
        break;
      }
      case 'remote': {
        shadow=.216;
        round(parts,'#28272d',[[0,.021,.084],[.007,.027,.09],[.018,.026,.088],[.021,.023,.085]],16,.37);
        for(let i=0;i<15;i++){
          addPart(parts,cylG(.005,.0055,.003,9),i===0?'#d75644':i===2?'#579c8f':'#8b8991',
            (i%3-1)*.014,.022,.064-Math.floor(i/3)*.017);
        }
        ring(parts,'#b7b8b4',.012,.0038,0,.022,-.032);
        addPart(parts,cylG(.006,.006,.003,12),'#535862',0,.022,-.032);
        break;
      }
      case 'bucket': {
        shadow=.446;
        round(glass,'#456e81',[[0,.112,.112],[.009,.118,.118],[.251,.149,.149],
          [.267,.152,.152],[.272,.144,.144],[.252,.141,.141],[.014,.108,.108]],26);
        ring(parts,'#6d93a2',.15,.006,0,.263,0);
        addPart(glass,cylG(.136,.136,.004,24),'#46697b',0,.212,0);
        const bail=[];
        for(let i=0;i<=14;i++){
          const a=i*Math.PI/14;
          bail.push([Math.cos(a)*.156,.235+Math.sin(a)*.1,Math.sin(a)*.123]);
        }
        wire(metal,steel,bail,.0033);
        wire(parts,iron,bail.slice(6,9),.008);
        for(const s of [-1,1])addPart(metal,cylG(.012,.012,.021,10),steel,s*.151,.235,0,0,0,Math.PI/2);
        post(.149,0,.272);
        break;
      }
      case 'pot': {
        shadow=.405;
        round(metal,'#8a9096',[[0,.107,.107],[.005,.118,.118],[.016,.125,.125],
          [.132,.132,.132],[.139,.137,.137],[.143,.135,.135]],24);
        ring(metal,steel,.137,.004,0,.141,0);
        round(metal,'#b7b8b3',[[.145,.133,.133],[.16,.104,.104],[.173,.051,.051],[.174,.019,.019]],24);
        round(parts,iron,[[.173,.021,.021],[.184,.016,.016],[.192,.024,.024],[.2,.023,.023]]);
        for(const s of [-1,1]){
          wire(parts,iron,[[s*.124,.11,-.04],[s*.168,.117,-.04],[s*.179,.117,-.03],
            [s*.179,.117,.03],[s*.168,.117,.04],[s*.124,.11,.04]],.009);
        }
        post(.132,0,.167);
        break;
      }
      case 'pfan': {
        shadow=.69;
        round(metal,'#414143',[[0,.26,.26],[.029,.257,.257],[.055,.165,.165],
          [.067,.06,.06],[.157,.028,.028]],22);
        addPart(metal,cylG(.019,.022,2.113,12),'#8b8378',0,1.143,0);
        round(soft,'#ba5448',[[2.167,.034,.034],[2.143,.22,.22],[2.063,.555,.555],[1.874,.929,.929],[1.819,.93,.93],[1.819,.939,.939],[1.89,.94,.94],[2.079,.558,.558],
          [2.16,.22,.22],[2.185,.04,.04]],12,1);
        addPart(metal,sphG(.041,10,6),brass,0,2.187,0);
        for(let i=0;i<12;i++){
          const a=TAU3*i/12,c=Math.cos(a),s=Math.sin(a);
          wire(metal,'#cab998',[[0,1.623,0],[.493*c,1.948,.493*s],[.938*c,1.873,.938*s]],.009);
          wire(soft,'#efd3a2',[[.037*c,2.188,.037*s],[.224*c,2.163,.224*s],
            [.558*c,2.083,.558*s],[.941*c,1.891,.941*s],[.94*c,1.821,.94*s]],.006);
        }
        post(.031,.062,1.96);
        break;
      }
      case 'lamp2': {
        shadow=.247;
        round(metal,'#79644c',[[0,.079,.079],[.017,.077,.077],[.041,.065,.065],
          [.067,.057,.057],[.085,.045,.045]],20);
        round(glass,'#e7bf7b',[[.084,.041,.041],[.102,.054,.054],[.151,.053,.053],
          [.211,.032,.032],[.238,.03,.03]],20);
        round(metal,'#836649',[[.224,.062,.062],[.237,.057,.057],[.255,.032,.032],
          [.284,.03,.03],[.291,.038,.038],[.298,.034,.034]],16);
        for(const s of [-1,1])wire(metal,brass,[[.047*s,.043,0],[.079*s,.095,0],
          [.075*s,.203,0],[.041*s,.244,0]],.006);
        ring(metal,brass,.022,.0028,0,.319,0,0);
        glow=glowSprite(0xffb653,.46,.49);glow.position.y=.155;
        post(.07,0,.296);
        break;
      }
      case 'clock': {
        shadow=.405;
        // 有木座、圆拱表壳及黄铜摆锤的座钟。
        const w=.294,r=.106;
        box(parts,'#61432b',w+.041,.036,.156,0,.018,0);
        box(parts,'#885b36',w,.047,.134,0,.054,0);
        box(parts,'#704a2d',w-.025,.248,.118,0,.196,0);
        addPart(parts,cylG(.134,.134,.118,28),'#744928',0,.319,0,Math.PI/2);
        box(parts,'#241e1b',.123,.143,.009,0,.141,.061);
        const swing=[];
        box(swing,brass,.007,.082,.008,0,-.047,0);
        addPart(swing,cylG(.026,.026,.01,14),brass,0,-.092,0,Math.PI/2);
        pendulum=meshOf(swing,matMetal());pendulum.position.set(0,.207,.072);root.add(pendulum);
        addPart(parts,cylG(r,r,.016,28),'#e2d4b4',0,.319,.067,Math.PI/2);
        ring(metal,brass,r,.008,0,.319,.077,0);
        for(let i=0;i<12;i++){
          const a=i*TAU3/12;
          box(parts,'#332a24',.004,i%3?.01:.016,.003,Math.sin(a)*.09,.319+Math.cos(a)*.09,.076,0,0,-a);
        }
        box(parts,iron,.007,.085,.003,.022,.349,.081,0,0,-.58);
        box(parts,iron,.011,.064,.003,-.023,.327,.082,0,0,1.29);
        hull(w,.14,0,.425);
        break;
      }
      case 'bell': {
        shadow=0;
        const h=2.04,top=item.ceilH?Math.max(2.437,item.ceilH):2.437;
        addPart(parts,cylG(.124,.122,.021,18),'#745335',0,h,0);
        for(let i=0;i<6;i++){
          const a=i*TAU3/6,x=Math.cos(a)*.096,z=Math.sin(a)*.096;
          const len=.146+i*.017;
          if(i%2===0)wire(parts,'#846649',[[x,h,z],[0,2.304,0],[0,top,0]],.0025);
          addPart(parts,cylG(.0018,.0018,.113,6),'#bfa27d',x,h-.056,z);
          round(metal,brass,[[-len,.015,.015],[-len+.008,.011,.011],[0,.011,.011]],12,1,x,h-.109,z);
        }
        addPart(parts,cylG(.003,.003,.45,6),'#765747',0,h-.225,0);
        addPart(parts,cylG(.048,.046,.021,12),'#9a6c46',0,h-.22,0);
        box(soft,'#b94d3a',.06,.13,.005,0,h-.435,0,0,.37);
        break;
      }
      default: {
        box(parts,'#806949',.29,.234,.271,0,.117,0);
        box(parts,'#b69366',.303,.031,.286,0,.242,0);
        hull(.3,.28,0,.257);
      }
    }
    for(const [list,mat] of [[parts,matBody],[metal,matMetal],[soft,matCloth],[glass,matGloss]]){
      if(list.length)root.add(meshOf(list,mat()));
    }
    if(glow)root.add(glow);
    if(shadow)root.add(shadowBlob(shadow,.59));
    let time=0;
    function update(o,dt){
      dt=Math.min(.06,num(dt,.016));time+=dt;
      if(!o)return;
      if(spin){
        const axis=id==='fan2'?'y':'z';
        spin.rotation[axis]+=dt*((o.cd||o.state)?15:1.1);
      }
      if(pendulum)pendulum.rotation.z=.32*Math.sin(time*3.3);
      if(glow)glow.material.opacity=o.flash>0?.91:(o.cd>8?.75:.39)+Math.sin(time*4)*.04;
    }
    return makeModel(root,update,{solids});
  }


  /* =========================================================
     接口
     ========================================================= */
  return {
    createRat,createPlayer,
    createHuman,
    createOwner,
    createCat,
    createCar, carMount:c=>carLamps.get(c), fleet, carHeight, carGeometry, vehicleMesh, roadWheel, writeWheels, bicycle, vehicleFinish, bakeTrim,
    createPoop,
    createFood,
    createItem,
    /* 预览 / 验收用 */
    _internals: {
      bake, addPart, addSeg, matBody, matCloth, matGlow, colorOf, shadeHex,
      ownerLook: RIGHUMAN.ownerLook,
      CAT_FALLBACK: RIGCAT.CAT_FALLBACK,
      POO_FALLBACK, CAR_FALLBACK, FOOD_FALLBACK,
      RIG, RIGRAT, RIGCAT, RIGHUMAN
    }
  };
})();

window.A3 = A3;
