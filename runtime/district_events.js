// 区域随机奇遇导演 + 分区常驻幽默玩法（一期：老城区 / 骑楼街市 / 西关里）
// 纯模拟+表现层：复用 RIG / R3 / Comedy / Satire / Casebook / Burrow，绝不破坏原有建筑碰撞。
const DistrictPlay=(()=>{
  'use strict';
  const P=Math.PI, TAU2=Math.PI*2, T=TILE;
  const px=(x,z)=>({x:x*T,y:z*T});
  const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const now=()=>G.t||0;
  const tell=(o,s,c='#ffe192',sz=15)=>typeof addText==='function'&&addText(o.x,o.y-34,s,c,sz);
  const sound=(o,id='click')=>typeof AU!=='undefined'&&AU.playEvent&&AU.playEvent(id,{x:o.x,y:o.y,gain:.58});
  const emitNews=(topic,at)=>Comedy.emit(topic,{at});
  const emitQuote=key=>Comedy.emit('quote',{key});
  function districtImpact(ref,wx,wy,opts={}){
    const r=opts.r??2.0,amount=opts.amount??10,blast=!!opts.blast;
    const baseY=groundAt(wx,wy);
    const scope=G.inBuilding?WRECK3.layer():'street';
    const at={x:wx/T,y:baseY+.52,z:wy/T,base:baseY,scope};
    sound({x:wx,y:wy},opts.sfx||(blast?'boom':'crash'));
    if(typeof ring==='function')ring(wx,wy,opts.col||'#ff884d',14,Math.round(r*80),.42);
    if(opts.shake&&typeof G!=='undefined'){G.shake=Math.max(G.shake||0,opts.shake);G.shakeT=Math.max(G.shakeT||0,.24);}
    if(typeof WRECK3!=='undefined'){
      if(WRECK3.scatter){
        WRECK3.scatter(at,opts.scatter||(blast?'fire':'stone'),blast?10:6,blast?1.05:.85);
        if(opts.glass)WRECK3.scatter(at,'glass',5,.75);
      }
      if(WRECK3.plume)WRECK3.plume(at,'dust',blast?.9:.6,blast?1.3:.9);
    }
    const cause=typeof Evidence!=='undefined'&&Evidence.begin
      ?Evidence.begin('impact',opts.label||'区域机关撞击',ref,{scope,x:at.x,z:at.z}):null;
    const apply=()=>{
      if(opts.crashCars&&scope==='street'&&typeof CL3!=='undefined'&&CL3.impactCars&&typeof CITYPLAY!=='undefined'&&CITYPLAY.crashTraffic){
        CL3.impactCars(at.x,baseY,at.z,r,(car,mesh)=>{
          if(car&&car.active&&!car.effect?.crashed){try{CITYPLAY.crashTraffic(car,mesh,true,'impact');}catch(_){}}
        });
      }
      if(typeof CITYDAMAGE!=='undefined'&&CITYDAMAGE.area){
        try{CITYDAMAGE.area(at,r,true,{amount,cars:false,blast});}catch(_){}
      }
    };
    if(cause&&typeof Evidence!=='undefined'&&Evidence.within)Evidence.within(cause,apply);
    else apply();
  }
  const local=o=>o&&o.floor===G.floor&&!o.rail&&o.deckY==null&&!o.dead&&!o.launched;
  const allowed=()=>G.running&&G3.started&&!G.over&&!G3.paused&&!G.inPipe&&!G.inHole&&!G.fall&&
    !G.inBuilding?.riding&&!rat.stairway&&!rat.deck&&!BAYRAIL.active()&&!G3.catchState();
  const groundAt=(x,y)=>{
    if(G.inBuilding)return CITYGAME.floorBaseY();
    if(G.floor)return FLOOR1_Y;
    return typeof CITYGAME!=='undefined'&&CITYGAME.groundYAt?CITYGAME.groundYAt(x,y)||0:0;
  };
  const openSpot=(x,y,r=10)=>{
    if(typeof CONTACT3!=='undefined'&&CONTACT3.ready)return !CONTACT3.blocked(x,y,r,G.floor,.55);
    return typeof isBlockedAt==='function'?!isBlockedAt(x,y,r):true;
  };
  // 厂区只单选设施事件，地面追击与白帆北共用。
  const eventAreaAt=(tx,tz)=>{
    if(TIDE_SITE.plantZone(tx,tz))return 'sail-energy';
    return typeof CITY3D!=='undefined'&&CITY3D.districtAt?CITY3D.districtAt(tx,tz)?.id||null:null;
  };
  const isRoad=(tx,tz)=>typeof isRoadCell==='function'?isRoadCell(Math.floor(tx),Math.floor(tz)):false;

  let run=null, root=null, metroRoot=null, activeEvt=null, nextEvtT=0, lastDistrict=null;
  let metroEvt=null, nextMetroT=0, metroModeKey='', ebikes=[], strayTempNpcs=[], nextEbikeT=0, nextOrganicCrashT=0, ebikeSeq=0;
  let props=[], fxList=[], sewerHoles=[], builtKey='', recentEvts=[], cinemaSpot=null;
  let commercialChain=new WeakSet(), commercialChainCount=0;
  const cache=new Map();

  // ---- 轻量 3D 烘焙工具（与 Pranks 同构） ----
  function makeModel(key,build){
    if(!cache.has(key)){
      const parts=[];
      const box=(c,x,y,z,w,h,d,ry=0,rz=0,rx=0)=>RIG.addPart(parts,RIG.boxG(w,h,d),c,x,y,z,rx,ry,rz);
      const cyl=(c,x,y,z,r,h,ry=0,rz=0,rx=0)=>RIG.addPart(parts,RIG.cylG(r,r,h,12),c,x,y,z,rx,ry,rz);
      const sph=(c,x,y,z,rx,ry,rz)=>RIG.addPart(parts,RIG.sphG(1,9,6),c,x,y,z,0,0,0,rx,ry,rz);
      build(box,cyl,sph);
      cache.set(key,new THREE.Mesh(RIG.bake(parts),new THREE.MeshLambertMaterial({vertexColors:true})));
    }
    const m=cache.get(key).clone();
    m.name='区域奇遇 · '+key;
    return m;
  }
  function attachRoot(){
    if(!root){
      root=new THREE.Group();
      root.name='潮湾区域奇遇';
      if(R3.scene)R3.scene.add(root);
    }
    if(!metroRoot){
      metroRoot=new THREE.Group();
      metroRoot.name='潮湾地铁奇遇';
      metroRoot.visible=false;
      if(R3.scene)R3.scene.add(metroRoot);
    }
  }
  function streetNpcList(){
    return (typeof CITYPLAY!=='undefined'&&CITYPLAY.streetActors)?CITYPLAY.streetActors().npcs:G.npcs;
  }
  function detachStreetNpc(n){
    if(!n)return;
    for(const list of [G.npcs,streetNpcList()]){
      if(!Array.isArray(list))continue;
      const idx=list.indexOf(n);
      if(idx>=0)list.splice(idx,1);
    }
  }
  function clearRoot(){
    if(typeof EventNPCs!=='undefined'){
      if(activeEvt){activeEvt._removed=true;EventNPCs.clear(activeEvt);}
      if(metroEvt){metroEvt._removed=true;EventNPCs.clear(metroEvt);}
      for(const p of props){p._removed=true;EventNPCs.clear(p);}
    }
    for(const eb of ebikes){
      if(eb.rider)detachStreetNpc(eb.rider);
      if(eb.cleaner)detachStreetNpc(eb.cleaner);
    }
    for(const n of strayTempNpcs)detachStreetNpc(n);
    strayTempNpcs=[];
    if(root){
      while(root.children.length)root.remove(root.children[0]);
      if(R3.scene)R3.scene.remove(root);
      root=null;
    }
    if(metroRoot){
      while(metroRoot.children.length)metroRoot.remove(metroRoot.children[0]);
      if(R3.scene)R3.scene.remove(metroRoot);
      metroRoot=null;
    }
    activeEvt=null;metroEvt=null;metroModeKey='';ebikes=[];
    props=[];fxList=[];cinemaSpot=null;builtKey='';
  }
  function addFX(mesh,life,tick){
    if(!root||!mesh)return;
    if(fxList.length>=96){const old=fxList.shift();root.remove(old.m);}
    root.add(mesh);
    fxList.push({m:mesh,start:now(),life,tick});
  }
  function updateFX(){
    const t=now();
    for(let i=fxList.length-1;i>=0;i--){
      const f=fxList[i],u=(t-f.start)/f.life;
      if(u>=1){if(root)root.remove(f.m);fxList.splice(i,1);}
      else if(f.tick)f.tick(f.m,u);
    }
  }
  function dropFood(x,y,kind){
    if(!Array.isArray(G.foods)||G.foods.length>=90)return null;
    const f={x,y,type:kind,floor:G.floor,fresh:1,t:0,vx:(Math.random()-.5)*70,vy:(Math.random()-.5)*70};
    G.foods.push(f);
    return f;
  }
  function nearbyPeople(x,y,r){
    const out=[];
    for(const list of [G.npcs,G.owners]){
      if(!Array.isArray(list))continue;
      for(const n of list)if(local(n)&&gap(n,{x,y})<=r)out.push(n);
    }
    return out;
  }
  function nearbyCats(x,y,r){
    const out=[];
    if(Array.isArray(G.cats))for(const c of G.cats)if(local(c)&&gap(c,{x,y})<=r)out.push(c);
    return out;
  }
  function nearbyPursuers(x,y,r){
    const out=[];
    const units=G.pursuit?.units;
    if(Array.isArray(units))for(const u of units)if(local(u)&&gap(u,{x,y})<=r)out.push(u);
    return out;
  }
  function registerCommercialHit(actors){
    if(!actors||!actors.length)return;
    for(const a of actors){
      if(!a||commercialChain.has(a))continue;
      commercialChain.add(a);
      commercialChainCount++;
    }
    if(commercialChainCount>=3)Casebook.event('commercialChain',commercialChainCount);
  }
  function knockPerson(n,src,msg,dur=2.4){
    if(!n||n.dead)return;
    const a=Math.atan2(n.y-src.y,n.x-src.x);
    if(n.state!==undefined){n.state='slip';n.slipT=Math.max(n.slipT||0,dur);}
    if(Number.isFinite(n.slipVx))n.slipVx=Math.cos(a)*155;
    if(Number.isFinite(n.slipVy))n.slipVy=Math.sin(a)*155;
    if(typeof npcPanic==='function'&&!n.role)try{npcPanic(n,1,false);}catch(_){}
    if(msg)tell(n,msg,'#ffd582',14);
  }
  function stunCat(c,dur=3.2,msg){
    if(!c||c.dead)return;
    c.stun=Math.max(c.stun||0,dur);
    c.state='patrol';c.hunt=false;
    if(typeof Antics!=='undefined'&&Antics.hit)try{Antics.hit(c,false);}catch(_){}
    if(msg)tell(c,msg,'#a9e8ff',14);
  }
  function slowPursuer(u,dur=3.2,msg){
    if(!u||u.dead)return;
    u.slipT=Math.max(u.slipT||0,dur);
    u.cooldown=Math.max(u.cooldown||0,dur+1);
    if(msg)tell(u,msg,'#ffb699',14);
  }
  function findAnchor(distId,preferredKinds,fits){
    const rx=rat.x/T,rz=rat.y/T;
    const cands=[];
    if(typeof CITY3D!=='undefined'&&Array.isArray(CITY3D.fillers)&&preferredKinds?.length){
      for(const f of CITY3D.fillers){
        if(!preferredKinds.includes(f.kind))continue;
        const cx=f.x0+(f.w||4)*.5,cz=f.y0+(f.h||4)*.5;
        const d=Math.hypot(cx-rx,cz-rz);
        if(d<10||d>38||eventAreaAt(cx,cz)!==distId||!fits(cx*T,cz*T))continue;
        cands.push({x:cx*T,y:cz*T,d});
      }
    }
    if(cands.length){
      cands.sort((a,b)=>a.d-b.d);
      const pickIdx=Math.floor(Math.random()*Math.min(3,cands.length));
      return {x:cands[pickIdx].x,y:cands[pickIdx].y};
    }
    for(let k=0;k<64;k++){
      const ang=rat.ang+(Math.random()-.5)*2.4;
      const d=13+Math.random()*16;
      const tx=rx+Math.cos(ang)*d,tz=rz+Math.sin(ang)*d;
      if(eventAreaAt(tx,tz)!==distId)continue;
      const pt=px(tx,tz);
      if(fits(pt.x,pt.y))return pt;
    }
    return null;
  }

  // ---- 西关里(3) + 白帆北(2) 下水道鼠洞 ----
  function initSewerHoles(){
    sewerHoles=[];
    if(typeof CITY3D==='undefined')return;
    const desired=[
      {name:'西关下水道口 · 菜园巷',district:'residential-west',x:176,z:236},
      {name:'西关下水道口 · 遛狗径',district:'residential-west',x:114,z:168},
      {name:'西关下水道口 · 榕荫南',district:'residential-west',x:196,z:356},
      {name:'白帆北下水道口 · 风帆湾',district:'sail-north',x:1284,z:150},
      {name:'白帆北下水道口 · 风铃巷',district:'sail-north',x:1360,z:130}
    ];
    for(const d of desired){
      let best=null;
      for(let r=0;r<=12&&!best;r+=2){
        for(let a=0;a<8&&!best;a++){
          const tx=d.x+Math.cos(a*P/4)*r,tz=d.z+Math.sin(a*P/4)*r;
          if(eventAreaAt(tx,tz)!==d.district||isRoad(tx,tz))continue;
          const pt=px(tx,tz);
          if(openSpot(pt.x,pt.y,12))best={x:tx,y:tz,px:pt.x,py:pt.y,name:d.name};
        }
      }
      if(!best)best={x:d.x,y:d.z,px:d.x*T,py:d.z*T,name:d.name};
      sewerHoles.push({
        kind:'hole',
        district:d.district,
        label:'下水道鼠洞',
        name:best.name,
        floor:0,
        doorFocus:true,
        x:best.px,
        y:best.py,
        r:T*.98,
        ref:{x:best.x,y:best.y,kind:'hole',broken:false,district:d.district,sewer:true}
      });
    }
  }

  // ---- 构建永久常驻幽默机关 ----
  function addProp(def){
    props.push(def);
    if(root&&def.mesh){
      const y=groundAt(def.x,def.y);
      def.baseY=y;
      def.mesh.position.set(def.x/T,y,def.y/T);
      if(def.ang)def.mesh.rotation.y=-def.ang;
      root.add(def.mesh);
      if(def.kind==='newsVan'&&def.mesh.vanBody&&typeof CITYPARTS!=='undefined'&&CITYPARTS.registerGroup){
        def.mesh.updateMatrixWorld?.(true);
        CITYPARTS.registerGroup(def.mesh.vanBody,{type:'kiosk',scope:'street'});
      }
    }
    if(typeof EventNPCs!=='undefined'&&!G.inBuilding&&G.floor===0){
      const ca=Math.cos(def.ang||0),sa=Math.sin(def.ang||0);
      const put=(dx,dz)=>({x:def.x+(ca*dx-sa*dz)*T,y:def.y+(sa*dx+ca*dz)*T});
      if(def.kind==='newsVan'){
        const pt=put(1.2,1.25);
        def.npcs=EventNPCs.spawnGroup(def,[{
          name:'潮湾一线直播记者',look:'reporter',ai:'photographer',
          x:pt.x,y:pt.y,ang:(def.ang||0)+P/2,indoor:false,
          idleLines:['各位观众，这里是潮湾一线现场！','导播准备切主镜头！'],
          disruptLines:['导播快切画面！！快切！！']
        }]);
      }else if(def.kind==='anglerBucket'){
        const pt=put(0,0);
        def.npcs=EventNPCs.spawnGroup(def,[{
          name:'空军六小时钓鱼佬',look:'angler',ai:'seated_victim',seated:true,
          x:pt.x,y:pt.y,ang:(def.ang||0)+P/2,indoor:false,
          idleLines:['坐了六小时终于钓上这一条…','千万别惊动水面！'],
          disruptLines:['我坐了六个小时就钓这一条啊！！']
        }]);
      }
    }
    return def;
  }

  // ---- 精细可动鸟类骨架（白鹭 / 鸽子 / 海鸥，含独立振翅与步态/啄食动作） ----
  function makeArticulatedBird(style='egret'){
    const g=new THREE.Group();
    if(style==='egret'){
      g.name='精细白鹭';
      // 优雅流线型白羽躯干 + 分层尾羽
      const body=makeModel('白鹭躯干',(box,cyl,sph)=>{
        sph(0xfafaf6,0,.64,0,.15,.14,.28);
        sph(0xf1f3f5,0,.60,-.18,.12,.10,.18);
        box(0xe8edf2,0,.58,-.35,.16,.04,.22,0,0,-.18); // 优雅尾羽
      });
      // 细长 S 形脖颈 + 头 + 冠羽 + 橙黄长喙 + 黑眼珠
      const neck=new THREE.Group();
      neck.position.set(0,.70,.20);
      const neckMesh=makeModel('白鹭长颈',(box,cyl,sph)=>{
        cyl(0xfafaf6,0,.18,.04,.045,.36,0,0,-.22);
        cyl(0xfafaf6,0,.44,.01,.038,.26,0,0,.15);
        sph(0xfefefe,0,.60,.06,.078,.068,.105);
        box(0xf5f8fc,0,.64,-.08,.04,.025,.18,0,0,.25); // 飘逸白冠羽
        cyl(0xf29f24,0,.59,.22,.022,.26,0,0,P/2+.05); // 橙黄尖长喙
        sph(0x16191f,-.058,.62,.10,.018,.018,.018);
        sph(0x16191f,.058,.62,.10,.018,.018,.018);
      });
      neck.add(neckMesh);
      // 独立左/右展开羽翼（带翼尖飞羽层次）
      const wingL=new THREE.Group();wingL.position.set(-.13,.68,.02);
      wingL.add(makeModel('白鹭左翼',(box)=>{
        box(0xf6f8fa,-.24,0,0,.48,.038,.24);
        box(0xe6ecf2,-.52,-.01,-.03,.32,.028,.19,0,-.1);
        box(0xdbe3ec,-.68,-.02,-.06,.16,.02,.13,0,-.18);
      }));
      const wingR=new THREE.Group();wingR.position.set(.13,.68,.02);
      wingR.add(makeModel('白鹭右翼',(box)=>{
        box(0xf6f8fa,.24,0,0,.48,.038,.24);
        box(0xe6ecf2,.52,-.01,-.03,.32,.028,.19,0,.1);
        box(0xdbe3ec,.68,-.02,-.06,.16,.02,.13,0,.18);
      }));
      // 独立纤细黑灰长腿 + 橙黄脚爪
      const legL=new THREE.Group();legL.position.set(-.07,.54,-.02);
      legL.add(makeModel('白鹭左腿',(box,cyl)=>{
        cyl(0x2c333b,0,-.26,0,.018,.52);
        box(0xe89b2d,0,-.52,.05,.09,.02,.14);
      }));
      const legR=new THREE.Group();legR.position.set(.07,.54,-.02);
      legR.add(makeModel('白鹭右腿',(box,cyl)=>{
        cyl(0x2c333b,0,-.26,0,.018,.52);
        box(0xe89b2d,0,-.52,.05,.09,.02,.14);
      }));
      g.neck=neck;g.wingL=wingL;g.wingR=wingR;g.legL=legL;g.legR=legR;g.body=body;
      g.add(body,neck,wingL,wingR,legL,legR);
      return g;
    }
    const isGull=style==='gull';
    g.name=isGull?'精细海鸥':'精细广场鸽';
    const bodyCol=isGull?0xfafafa:0xdbe2ea,headCol=isGull?0xffffff:0x7c8e9e,wingCol=isGull?0xdce6f0:0x6b7c8d;
    const body=makeModel(style+'_躯干',(box,cyl,sph)=>{
      sph(bodyCol,0,.14,0,.10,.085,.16);
      box(wingCol,0,.13,-.18,.12,.025,.12,0,0,-.15);
    });
    const neck=new THREE.Group();neck.position.set(0,.19,.11);
    neck.add(makeModel(style+'_头',(box,cyl,sph)=>{
      sph(headCol,0,.04,.02,.062,.058,.068);
      box(isGull?0xff9b24:0xe29b38,0,.03,.10,.032,.026,.08);
      sph(0x16191f,-.048,.05,.05,.014,.014,.014);
      sph(0x16191f,.048,.05,.05,.014,.014,.014);
    }));
    const wingL=new THREE.Group();wingL.position.set(-.09,.17,0);
    wingL.add(makeModel(style+'_左翼',(box)=>{
      box(wingCol,-.14,0,0,.28,.025,.14);
      if(isGull)box(0x222831,-.30,0,-.02,.10,.02,.10);
    }));
    const wingR=new THREE.Group();wingR.position.set(.09,.17,0);
    wingR.add(makeModel(style+'_右翼',(box)=>{
      box(wingCol,.14,0,0,.28,.025,.14);
      if(isGull)box(0x222831,.30,0,-.02,.10,.02,.10);
    }));
    g.neck=neck;g.wingL=wingL;g.wingR=wingR;g.body=body;
    g.add(body,neck,wingL,wingR);
    return g;
  }

  function animateBird(bird,t,phase,flying,wading=false){
    if(!bird)return;
    if(flying){
      const flap=Math.sin(t*13.5+phase)*.78;
      if(bird.wingL)bird.wingL.rotation.z=flap+.12;
      if(bird.wingR)bird.wingR.rotation.z=-flap-.12;
      if(bird.neck){bird.neck.rotation.x=.55;bird.neck.rotation.y=0;}
      if(bird.legL)bird.legL.rotation.x=-1.15;
      if(bird.legR)bird.legR.rotation.x=-1.15;
    }else{
      // 地面合拢双翼、自然低头啄食/转头张望/交替迈步
      const rustle=Math.max(0,Math.sin(t*2.1+phase*1.7)-.72)*.8;
      if(bird.wingL)bird.wingL.rotation.z=-1.18+rustle;
      if(bird.wingR)bird.wingR.rotation.z=1.18-rustle;
      const peck=Math.max(0,Math.sin(t*1.6+phase*2.3)-.55)*1.8;
      if(bird.neck){
        bird.neck.rotation.x=peck;
        bird.neck.rotation.y=Math.sin(t*1.9+phase)*.48;
      }
      if(bird.legL&&bird.legR){
        const stride=wading?Math.sin(t*3.8+phase)*.38:0;
        bird.legL.rotation.x=stride;
        bird.legR.rotation.x=-stride;
      }
    }
  }

  function makePigeonFlockMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 广场鸽群';
    g.birds=[];
    for(let i=0;i<7;i++){
      const p=makeArticulatedBird('pigeon');
      const a=i/7*TAU2,rad=.45+(i%3)*.32;
      p.position.set(Math.cos(a)*rad,0,Math.sin(a)*rad);
      p.rotation.y=P/2-a;
      g.birds.push(p);
      g.add(p);
    }
    g.drop=makeModel('鸽群空投',(box,cyl,sph)=>{
      sph(0xf6f6f0,0,0,0,.23,.32,.23);
      sph(0x77664e,0,-.14,0,.26,.2,.26);
    });
    g.drop.visible=false;
    g.add(g.drop);
    return g;
  }

  function makeTeapotMesh(){
    return makeModel('功夫茶壶',(box,cyl,sph)=>{
      box(0x6f4326,0,.38,0,.78,.06,.56);
      box(0x52311b,-.32,.19,0,.07,.38,.48);
      box(0x52311b,.32,.19,0,.07,.38,.48);
      sph(0xa8472a,0,.53,0,.16,.13,.16);
      cyl(0xc85c39,0,.64,0,.07,.05);
      box(0xa8472a,.18,.55,0,.12,.05,.05,0,-.35);
      cyl(0xfff1d3,-.22,.46,.1,.055,.07);
      cyl(0xfff1d3,-.22,.46,-.12,.055,.07);
    });
  }

  function makePollenPotMesh(){
    return makeModel('花粉花架',(box,cyl,sph)=>{
      box(0x8c5a34,0,.22,0,.95,.44,.48);
      cyl(0xb95335,-.28,.54,0,.16,.24);
      cyl(0xb95335,.28,.54,0,.16,.24);
      sph(0xf6c92d,-.28,.76,0,.22,.2,.22);
      sph(0xffdf4f,.28,.78,0,.24,.22,.24);
      sph(0x6aa34e,0,.68,0,.25,.12,.22);
    });
  }

  function makeProjectorMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 放映机';
    g._noDynamicSolid=true; // 严禁在放映机与银幕的光束空隙之间生成整块空气墙！
    const body=makeModel('放映机台',(box,cyl)=>{
      box(0x28323e,0,.55,0,.55,1.1,.55);
      box(0x404f60,0,1.22,0,.46,.34,.62);
      cyl(0xffe178,0,1.24,.36,.13,.14,0,0,P/2);
      cyl(0x1b212a,-.26,1.42,-.06,.19,.06,0,0,P/2);
      cyl(0x1b212a,-.26,1.42,.18,.16,.06,0,0,P/2);
    });
    g.add(body);
    // 透光放映光锥 + 巨幕皮影画框
    const beam=new THREE.Mesh(
      new THREE.ConeGeometry(1.75,5.6,12,1,true),
      new THREE.MeshBasicMaterial({color:0xfff0b2,transparent:true,opacity:.18,side:THREE.DoubleSide,depthWrite:false})
    );
    beam.position.set(0,1.65,3.1);
    beam.rotation.x=-P/2+.12;
    g.add(beam);
    const screen=makeModel('银幕背板',(box)=>{
      box(0x1b2029,0,2.2,5.8,4.6,2.8,.18);
      box(0xf8f3e3,0,2.2,5.68,4.25,2.45,.05);
    });
    g.add(screen);
    // 巨型皮影鼠剪影（触发时亮出）
    const shadow=makeModel('巨幕皮影鼠',(box,cyl,sph)=>{
      sph(0x181c24,0,1.75,5.61,.95,.72,.08);
      sph(0x181c24,.88,2.25,5.61,.45,.42,.08);
      sph(0x181c24,.72,2.72,5.61,.25,.28,.08);
      sph(0x181c24,1.15,2.68,5.61,.22,.26,.08);
      box(0x181c24,-1.25,1.55,5.61,.95,.14,.06,0,.35);
      sph(0x6d391e,-.85,1.15,5.61,.32,.24,.08);
    });
    shadow.visible=false;
    g.shadowRat=shadow;
    g.beam=beam;
    g.add(shadow);
    return g;
  }

  function makeShutterMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 骑楼卷帘门';
    const frame=makeModel('卷帘门框',(box)=>{
      box(0x3b4856,-1.15,1.45,0,.16,2.9,.24);
      box(0x3b4856,1.15,1.45,0,.16,2.9,.24);
      box(0xc95a3d,0,2.85,0,2.52,.32,.34);
      box(0xe8d95a,1.28,1.05,.12,.14,.26,.12);
    });
    const blade=makeModel('卷帘门叶',(box)=>{
      box(0x8899a8,0,0,0,2.14,2.45,.08);
      for(let y=-1.0;y<=1.0;y+=.35)box(0x5d6e7d,0,y,.05,2.14,.04,.02);
    });
    blade.position.set(0,2.35,0);
    blade.scale.y=.25;
    g.blade=blade;
    g.add(frame);g.add(blade);
    return g;
  }

  function makeDurianRackMesh(){
    return makeModel('榴莲果架',(box,cyl,sph)=>{
      box(0x8f5b2d,0,.42,0,1.25,.84,.68);
      box(0xd9483b,0,.92,-.26,1.25,.26,.06);
      for(let i=-1;i<=1;i++){
        sph(0x9ab82e,i*.34,.96,.04,.18,.2,.18);
        sph(0xb4cb38,i*.24,.96,.22,.16,.18,.16);
      }
    });
  }

  function makeSprinklerMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 菜园洒水器';
    const base=makeModel('洒水底座',(box,cyl,sph)=>{
      cyl(0x3c8a47,0,.04,0,.42,.08);
      cyl(0xd99b2e,0,.28,0,.07,.48);
      box(0xc93b3b,.16,.24,0,.2,.08,.08);
      // 旁边大胡萝卜
      cyl(0xe86e22,.65,.18,.35,.13,.38,0,.25);
      sph(0x3ca347,.65,.42,.35,.18,.12,.18);
    });
    const arm=makeModel('洒水喷臂',(box)=>{
      box(0xe2b24c,0,.55,0,.62,.06,.06);
      box(0x87e4ff,-.42,.58,0,.28,.05,.05);
      box(0x87e4ff,.42,.58,0,.28,.05,.05);
    });
    g.arm=arm;
    g.add(base);g.add(arm);
    return g;
  }

  function makeSeesawMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 翘翘板';
    const stand=makeModel('翘翘板支座',(box,cyl)=>{
      cyl(0x3a6e9c,0,.35,0,.16,.7);
      box(0x284e70,0,.06,0,.7,.12,.5);
    });
    const plank=makeModel('翘翘板梁',(box)=>{
      box(0xff9c3b,0,0,0,2.8,.12,.42);
      box(0xe84d4d,-1.18,.16,0,.34,.22,.34);
      box(0x47b59e,1.18,.16,0,.34,.22,.34);
    });
    plank.position.set(0,.72,0);
    plank.rotation.z=.22;
    g.plank=plank;
    g.add(stand);g.add(plank);
    return g;
  }

  function makeTrashStationMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 四色垃圾分类亭';
    const colors=[0x2c74c9,0x3fa35b,0xd44545,0x646c75];
    g.bins=[];
    for(let i=0;i<4;i++){
      const bin=makeModel('分类桶_'+i,(box)=>{
        box(colors[i],0,.42,0,.44,.84,.44);
        box(0x222a33,0,.86,0,.48,.08,.48);
      });
      bin.position.set((i-1.5)*.56,0,0);
      g.bins.push(bin);
      g.add(bin);
    }
    const sign=makeModel('分类牌',(box)=>{
      box(0x2e4b3f,0,1.45,-.36,2.2,.44,.08);
      box(0x4f5a66,-.95,.7,-.36,.08,1.4,.08);
      box(0x4f5a66,.95,.7,-.36,.08,1.4,.08);
    });
    g.add(sign);
    return g;
  }

  function makeSewerGrateMesh(){
    return makeModel('下水道鼠洞',(box,cyl)=>{
      box(0x4a525c,0,.04,0,.92,.08,.74);
      box(0x13161b,0,.09,0,.64,.06,.44);
      for(let i=-2;i<=2;i++)box(0x7c8691,i*.13,.11,0,.04,.04,.46);
      cyl(0x2a313a,0,.18,-.36,.32,.28,0,0,P/2);
      cyl(0x0b0e12,0,.16,-.32,.23,.24,0,0,P/2);
    });
  }

  function makeNewsVanMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 潮湾直播车';
    g._noDynamicSolid=true; // 仅对车身 van 注册实心碰撞，避免车与摄像机三脚架间产生空气墙，同时杜绝穿车模！
    const van=new THREE.Group();
    van.name='潮湾直播车车身';
    const base=A3.vehicleMesh('van','#f2f6fa',{len:4.05,wid:1.72});
    base.position.z=-.72;
    van.add(base);
    const rig=[],glow=[];
    for(const s of [-1,1])RIG.addPart(rig,RIG.boxG(.03,.24,3.4),'#d93838',s*.86,.86,-.72);
    // 车顶转播设备架 + 抛物面卫星锅 + 馈源高频头 + 红闪直播灯
    RIG.addPart(rig,FORM3.bevel(1.22,.06,2.3,.015),'#353d47',0,1.82,-.92);
    RIG.addPart(rig,RIG.cylG(.06,.08,.48,10),'#4b5563',0,2.06,-1.15);
    RIG.addPart(rig,RIG.sphCapG(.52,18,8,1.05),'#d4dde6',0,2.45,-1.15,-2.35,0,0);
    RIG.addPart(rig,RIG.cylG(.04,.04,.24,8),'#28303a',0,2.38,-1.02,.7,0,0);
    RIG.addPart(glow,RIG.cylG(.05,.05,.09,8),'#ff3428',0,2.44,-.92);
    van.add(new THREE.Mesh(A3.bakeTrim(rig),A3.vehicleFinish()),new THREE.Mesh(RIG.bake(glow),RIG.matGlow()));
    const cam=makeModel('直播摄像机',(box,cyl)=>{
      cyl(0x232830,0,.58,0,.04,1.15);
      box(0x252d38,0,1.24,0,.28,.24,.48);
      cyl(0x11151b,0,1.24,.32,.1,.14,0,0,P/2);
      box(0xff2b2b,0,1.4,.12,.09,.07,.07); // 红灯
    });
    cam.position.set(-.45,0,2.05);
    cam.rotation.y=-.5;
    g.cam=cam;
    g.vanBody=van;
    g.add(van,cam);
    return g;
  }

  function makeArtPedestalMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 抽象雕塑台';
    const base=makeModel('美术馆底座',(box)=>{
      box(0xf4f1ea,0,.38,0,1.55,.76,1.55);
      box(0x2b323b,0,.38,.79,.46,.2,.04);
    });
    const art=makeModel('抽象金属雕塑',(box,cyl,sph)=>{
      cyl(0xd8b150,0,1.42,0,.14,1.35,.2,.35);
      sph(0x49c9d8,.24,1.72,.12,.34,.22,.28);
      box(0xe85a4f,-.22,1.26,-.12,.52,.16,.52,.4,.5,.3);
    });
    g.art=art;g.add(base,art);
    return g;
  }

  function makeInsSignMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 保险霓虹牌';
    const frame=makeModel('霓虹牌架',(box)=>{
      box(0x232c38,-1.2,1.1,0,.12,2.2,.16);
      box(0x232c38,1.2,1.1,0,.12,2.2,.16);
      box(0x1d2633,0,1.72,0,2.6,.95,.18);
    });
    const good=makeModel('零拒赔灯面',(box)=>{
      box(0x36c78c,0,1.72,.11,2.38,.72,.04);
      box(0xfff1a8,0,1.72,.14,1.8,.22,.02);
    });
    const bad=makeModel('绝不赔付灯面',(box)=>{
      box(0xd92929,0,1.72,.11,2.38,.72,.04);
      box(0xffe159,-.55,1.72,.14,.32,.42,.02);
      box(0xffe159,.55,1.72,.14,.32,.42,.02);
    });
    bad.visible=false;
    g.good=good;g.bad=bad;
    g.add(frame,good,bad);
    return g;
  }

  function makeBasketballMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 街头篮球';
    const ball=makeModel('橙色篮球',(box,cyl,sph)=>{
      sph(0xe86f24,0,.22,0,.22,.22,.22);
      box(0x222222,0,.22,0,.45,.03,.03);
      box(0x222222,0,.22,0,.03,.45,.03);
    });
    g.ball=ball;g.add(ball);
    return g;
  }

  function makeFlourSackMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 面粉袋堆';
    const sacks=makeModel('鼓囊面粉袋',(box,cyl,sph)=>{
      box(0x8c5b32,0,.08,0,1.25,.16,.85);
      sph(0xf5f0e1,-.26,.42,0,.32,.34,.28);
      sph(0xede6d3,.28,.42,.05,.32,.34,.28);
      sph(0xfaf6eb,0,.78,-.04,.3,.28,.26);
      box(0xc93b3b,-.26,.46,.28,.24,.12,.02);
    });
    g.sacks=sacks;g.add(sacks);
    return g;
  }

  function makeMazeDecoyMesh(){
    return makeModel('迷宫大奶酪',(box,cyl,sph)=>{
      box(0x7c5838,0,.22,0,.74,.44,.74);
      cyl(0xffd24c,0,.58,0,.34,.28);
      sph(0xe3a825,.14,.62,.16,.08,.08,.08);
      sph(0xe3a825,-.15,.56,-.12,.07,.07,.07);
    });
  }

  // ---- ⑥ 镜湖公园常驻模型 ----
  function makeDinoFossilMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 化石展台';
    const ped=makeModel('博物馆展台',(box)=>{
      box(0xf0ece1,0,.4,0,2.2,.8,1.3);
      box(0x2e4b3f,0,.42,.68,.88,.24,.04);
    });
    const bones=makeModel('恐龙骨架',(box,cyl,sph)=>{
      box(0xeae2cc,0,1.25,0,1.4,.18,.22);
      sph(0xeae2cc,.85,1.52,0,.26,.2,.22);
      box(0xeae2cc,-.95,1.18,0,.65,.1,.1,0,0,-.3);
      for(let i=-2;i<=2;i++)cyl(0xe3dac2,i*.22,1.02,0,.04,.46);
    });
    const monument=makeModel('白垩纪鼠标牌',(box,cyl,sph)=>{
      cyl(0xffd24c,0,1.72,0,.28,.06);
      sph(0x6d391e,0,1.08,.36,.24,.18,.24);
      box(0xff3b3b,0,1.98,0,1.1,.3,.06);
    });
    monument.visible=false;
    g.monument=monument;g.add(ped,bones,monument);
    return g;
  }

  function makeHospitalBedMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 医院推床';
    const bed=makeModel('急诊推床',(box,cyl)=>{
      box(0xdbe8f0,0,.65,0,1.95,.18,.88);
      box(0xffffff,-.68,.8,0,.42,.12,.72);
      box(0x8899a8,0,.52,0,1.88,.08,.8);
      box(0x9aaab8,-.96,.9,0,.06,.55,.82);
      cyl(0x28323e,-.78,.2,.34,.14,.08,0,0,P/2);
      cyl(0x28323e,.78,.2,.34,.14,.08,0,0,P/2);
      cyl(0x28323e,-.78,.2,-.34,.14,.08,0,0,P/2);
      cyl(0x28323e,.78,.2,-.34,.14,.08,0,0,P/2);
    });
    g.bed=bed;g.add(bed);
    return g;
  }

  function makeFountainValveMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 音乐喷泉阀';
    const valve=makeModel('喷泉控制阀',(box,cyl)=>{
      cyl(0x688091,0,.18,0,.55,.36);
      cyl(0xd93838,0,.52,0,.3,.07);
      box(0xffe159,0,.55,0,.54,.05,.05);
    });
    const jets=new THREE.Group();
    for(let i=0;i<5;i++){
      const a=i/5*TAU2;
      const jet=makeModel('彩虹水柱_'+i,(box,cyl)=>{cyl(i%2?0x6be0ff:0xb4f3ff,0,2.2,0,.16,4.4);});
      jet.position.set(Math.cos(a)*.8,0,Math.sin(a)*.8);
      jets.add(jet);
    }
    jets.visible=false;
    g.jets=jets;g.add(valve,jets);
    return g;
  }

  function makeQuietBoardMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 图书馆分贝屏';
    const post=makeModel('分贝监测柱',(box)=>{
      box(0x3a4856,0,.85,0,.18,1.7,.18);
      box(0x1b232d,0,1.78,0,1.3,.78,.2);
    });
    const calm=makeModel('绿灯安静',(box)=>{box(0x3cd48c,0,1.78,.11,1.1,.56,.04);});
    const loud=makeModel('红灯999dB',(box)=>{box(0xff2b2b,0,1.78,.11,1.1,.56,.04);box(0xffe159,0,1.78,.14,.8,.2,.02);});
    loud.visible=false;
    g.calm=calm;g.loud=loud;g.add(post,calm,loud);
    return g;
  }

  // ---- ⑦ 南港工业区 & 工地常驻模型 ----
  function makeConveyorMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 物流传送带';
    const frame=makeModel('滚筒传送带',(box,cyl)=>{
      box(0x3b4856,0,.45,0,3.6,.22,1.1);
      box(0xf5ae29,-1.7,.85,0,.22,.9,1.16);
      box(0x28323e,1.5,.95,0,.7,1.1,1.25); // 打包贴标口
      for(let i=-4;i<=4;i++)cyl(0x8899a8,i*.35,.58,0,.07,1.02,0,0,P/2);
    });
    g.frame=frame;g.add(frame);
    return g;
  }

  function makeMagnetCraneMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 电磁吸盘';
    const sw=makeModel('通电脚踏',(box,cyl)=>{
      box(0x2e3947,0,.12,0,.72,.24,.72);
      cyl(0xe83b3b,0,.28,0,.24,.12);
    });
    const disc=makeModel('工业电磁铁',(box,cyl)=>{
      cyl(0xf5ae29,0,0,0,.95,.32);
      cyl(0x28323e,0,-.18,0,.84,.08);
      cyl(0x6e7b87,0,1.2,0,.08,2.2);
    });
    disc.position.set(0,3.4,0);
    g.disc=disc;g.add(sw,disc);
    return g;
  }

  function makeCryoValveMesh(){
    return makeModel('冷库液氮阀',(box,cyl)=>{
      cyl(0xb8d4e8,0,.75,0,.38,1.5);
      cyl(0x52c8ff,0,1.58,0,.24,.18);
      cyl(0xe84d4d,0,.95,.42,.22,.08,0,0,P/2);
    });
  }

  function makeWetConcreteMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 湿水泥坪';
    const slab=makeModel('湿水泥地',(box)=>{
      box(0xa7adb3,0,.03,0,3.6,.06,2.8);
      box(0xf5ae29,-1.85,.35,-1.45,.12,.7,.12);
      box(0xf5ae29,1.85,.35,-1.45,.12,.7,.12);
      box(0xf5ae29,-1.85,.35,1.45,.12,.7,.12);
      box(0xf5ae29,1.85,.35,1.45,.12,.7,.12);
    });
    const statue=makeModel('永久鼠雕塑',(box,cyl,sph)=>{
      sph(0x888f96,0,.22,0,.32,.24,.32);
      sph(0x7c838a,.28,.36,0,.16,.15,.16);
      box(0x6f757c,-.38,.12,.35,.2,.05,.2);
      box(0x6f757c,.35,.12,-.35,.2,.05,.2);
    });
    statue.visible=false;
    g.statue=statue;g.add(slab,statue);
    return g;
  }

  function makePortaPottyMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 移动厕所';
    const cabin=makeModel('蓝棚移动厕所',(box)=>{
      box(0x2574b8,0,1.15,0,1.18,2.3,1.18);
      box(0xf4f4f0,0,2.34,0,1.24,.12,1.24);
      box(0x1b568a,0,1.08,.61,.88,1.95,.05);
      box(0xe84d4d,.32,1.12,.65,.12,.14,.04); // 有人红锁
    });
    g.cabin=cabin;g.add(cabin);
    return g;
  }

  function makeCraneCtrlMesh(){
    return makeModel('塔吊操控箱',(box,cyl)=>{
      box(0xf5ae29,0,.62,0,.78,1.24,.56);
      box(0x28323e,0,.98,.3,.58,.32,.05);
      cyl(0xe83b3b,-.14,1.28,0,.06,.34,0,.25);
      cyl(0x3cd48c,.14,1.28,0,.06,.34,0,-.25);
    });
  }

  function makeSiteMegaphoneMesh(){
    return makeModel('工地大喇叭',(box,cyl)=>{
      cyl(0x4f5a66,0,1.0,0,.07,2.0);
      cyl(0xf5ae29,.22,1.95,0,.26,.44,0,0,P/2);
      box(0xd93838,0,.85,.12,.26,.34,.14);
    });
  }

  // ---- ⑧ 东埠港常驻模型 ----
  function makeFishTankMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 发光活鱼缸';
    const stand=makeModel('鱼缸底座',(box)=>{
      box(0x283847,0,.38,0,1.9,.76,.95);
      box(0x3bc8ff,0,1.18,0,1.78,.88,.84);
      box(0xd93838,.96,.52,0,.12,.14,.14); // 排水红塞
    });
    g.fish=[];
    for(let i=0;i<5;i++){
      const f=makeModel('缸内活鱼_'+i,(box,cyl,sph)=>{sph(i%2?0xff944d:0xe8f4ff,0,0,0,.18,.09,.07);});
      f.position.set((i-2)*.3,1.15+(i%2)*.18,(i%3-.5)*.22);
      g.fish.push(f);g.add(f);
    }
    g.stand=stand;g.add(stand);
    return g;
  }

  function makeChampagnePierMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 香槟塔与救生圈';
    const tower=makeModel('香槟塔',(box,cyl)=>{
      box(0xf4f0e6,0,.45,0,1.15,.9,.85);
      cyl(0xffe178,0,1.08,0,.32,.26);
      cyl(0xffefaa,0,1.32,0,.22,.22);
      cyl(0x2d6e47,.38,1.12,.15,.08,.36); // 香槟瓶
      cyl(0xff6b2b,-.72,.68,0,.34,.12,0,0,P/2); // 橙色救生圈
    });
    g.tower=tower;g.add(tower);
    return g;
  }

  function makeFoghornMesh(){
    return makeModel('远洋黄铜雾笛',(box,cyl)=>{
      box(0x3a4856,0,.45,0,.78,.9,.72);
      cyl(0xd9a73b,0,1.25,0,.14,.75);
      cyl(0xe8bd4c,.32,1.58,0,.32,.65,0,0,P/2);
      box(0xd93838,-.38,.88,0,.1,.42,.1,0,.35); // 拉杆
    });
  }

  // ---- ⑨ 鹭湾渔村常驻模型 ----
  function makeOperaGongMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 戏台大铜锣';
    const stand=makeModel('戏台锣架',(box)=>{
      box(0xb52b2b,-1.0,1.0,0,.14,2.0,.14);
      box(0xb52b2b,1.0,1.0,0,.14,2.0,.14);
      box(0xd93838,0,1.98,0,2.3,.18,.18);
    });
    const gong=makeModel('大铜锣',(box,cyl)=>{
      cyl(0xf0bd3b,0,1.15,0,.64,.1,0,0,P/2);
      cyl(0xffe178,0,1.15,.05,.24,.06,0,0,P/2);
    });
    g.gong=gong;g.add(stand,gong);
    return g;
  }

  function makeSaltPileMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 晒盐盐山';
    const pile=makeModel('巨型白盐山',(box,cyl,sph)=>{
      cyl(0xf6f7fa,0,.45,0,1.25,.9);
      sph(0xffffff,0,.95,0,.95,.65,.95);
      box(0x8c5b32,.95,.45,.4,.14,1.1,.14,0,.4); // 盐铲
    });
    g.pile=pile;g.add(pile);
    return g;
  }

  function makeFishNetTrapMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 弹力大渔网';
    const net=makeModel('地面渔网',(box,cyl)=>{
      cyl(0xc8a46e,0,.04,0,1.65,.05);
      for(let i=-2;i<=2;i++){
        box(0x8c6d42,i*.45,.07,0,.04,.02,2.6);
        box(0x8c6d42,0,.07,i*.45,2.6,.02,.04);
      }
      box(0xd93838,1.55,.28,0,.22,.56,.22); // 拉绳桩
    });
    const bag=makeModel('吊起渔网兜',(box,cyl,sph)=>{
      sph(0xc8a46e,0,1.45,0,.85,.95,.85);
      cyl(0x8c6d42,0,2.6,0,.05,1.2);
    });
    bag.visible=false;
    g.net=net;g.bag=bag;g.add(net,bag);
    return g;
  }

  // ---- ⑩ 清岬湿地常驻模型（含精细可动白鹭群） ----
  function makeBirdStationMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 观鸟站保护动物木桩';
    const deck=makeModel('湿地观鸟台',(box,cyl)=>{
      cyl(0x7c5838,0,.38,0,.46,.76); // 伪装木桩
      cyl(0x3a4856,-1.6,.56,.2,.06,1.12);
      cyl(0x222c36,-1.6,1.16,.2,.14,.52,0,0,P/2); // 双筒观鸟镜
      box(0x2d6e47,1.4,.95,-.5,1.2,.58,.08);
      box(0x555c66,1.4,.42,-.5,.08,.85,.08);
    });
    const badge=makeModel('一级保护水鼠标牌',(box)=>{
      box(0xffd24c,0,1.55,0,1.45,.42,.08);
      box(0xd93838,0,1.55,.05,1.1,.18,.02);
    });
    badge.visible=false;
    g.birds=[];
    for(let i=0;i<3;i++){
      const egret=makeArticulatedBird('egret');
      const a=i/3*TAU2;
      egret.position.set(Math.cos(a)*1.9,0,Math.sin(a)*1.9);
      egret.rotation.y=a+1.1;
      g.birds.push(egret);g.add(egret);
    }
    g.badge=badge;g.add(deck,badge);
    return g;
  }

  function makeWaveTankMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 海洋造浪实验池';
    const tank=makeModel('透明造浪池',(box,cyl)=>{
      box(0x2b3e52,0,.35,0,2.8,.7,1.3);
      box(0x42c2ff,0,.88,0,2.62,.52,1.14);
      box(0xd93838,1.52,.65,0,.22,.42,.22); // 台风旋钮箱
    });
    const wave=makeModel('十级巨浪',(box,cyl,sph)=>{
      sph(0x63d8ff,0,1.35,0,1.35,.75,.85);
      sph(0xe8f9ff,0,1.88,.2,1.1,.3,.45);
    });
    wave.visible=false;
    g.wave=wave;g.add(tank,wave);
    return g;
  }

  function makeReedBounceMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 弹簧芦苇荡';
    const reeds=makeModel('弹性芦苇丛',(box,cyl,sph)=>{
      cyl(0x5b8a47,0,.08,0,1.15,.16);
      for(let i=0;i<9;i++){
        const a=i/9*TAU2,r=.35+(i%3)*.28;
        cyl(0x6da34e,Math.cos(a)*r,.68,Math.sin(a)*r,.04,1.25);
        sph(0xe8d9b5,Math.cos(a)*r,1.32,Math.sin(a)*r,.09,.2,.09); // 芦苇穗
      }
    });
    g.reeds=reeds;g.add(reeds);
    return g;
  }

  // ---- ⑪ 望潮街常驻模型 ----
  function makeMorseKeyMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 灯塔摩斯发报机';
    const boxM=makeModel('黄铜电报箱',(box,cyl)=>{
      box(0x283545,0,.45,0,.85,.9,.65);
      box(0xd9a73b,0,.95,0,.62,.1,.42);
      cyl(0xe83b3b,.18,1.06,0,.11,.12); // 发报按键
      cyl(0xffe178,-.2,1.15,0,.12,.25); // 信号指示灯
    });
    const beam=new THREE.Mesh(
      new THREE.ConeGeometry(3.2,14,12,1,true),
      new THREE.MeshBasicMaterial({color:0xffe985,transparent:true,opacity:.24,side:THREE.DoubleSide,depthWrite:false})
    );
    beam.position.set(0,8.5,0);
    beam.rotation.z=P/2;
    beam.visible=false;
    g.beam=beam;g.add(boxM,beam);
    return g;
  }

  function makeVinylDeckMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 3米黑胶唱盘';
    const plinth=makeModel('唱机底座',(box,cyl)=>{
      box(0x5c3c24,0,.2,0,3.4,.4,3.4);
      box(0xd9a73b,1.45,.48,1.25,.35,.18,.65); // 调速开关
      cyl(0xc8d2dc,1.35,.6,-1.1,.14,.42); // 唱臂轴
      box(0xdbe3ec,.75,.72,-.55,1.45,.07,.07,0,.55); // 唱臂
    });
    const disc=makeModel('巨型黑胶唱片',(box,cyl)=>{
      cyl(0x181b20,0,.45,0,1.48,.08);
      cyl(0x262b33,0,.495,0,1.18,.02);
      cyl(0xe84830,0,.505,0,.46,.03);
      cyl(0xffd24c,0,.52,0,.12,.03);
      box(0xfff1d3,.78,.51,0,.48,.02,.08); // 旋转高光标
    });
    g.disc=disc;g.add(plinth,disc);
    return g;
  }

  function makeSailWindmillMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 海风大风车';
    const post=makeModel('风车木塔',(box,cyl)=>{
      cyl(0x7c5838,0,1.65,0,.22,3.3);
      box(0xd93838,0,.62,.28,.24,.3,.18); // 系帆缆绳桩
    });
    const rotor=new THREE.Group();
    rotor.position.set(0,3.05,.25);
    for(let i=0;i<4;i++){
      const blade=makeModel('帆布叶片_'+i,(box)=>{
        box(0x5c3c24,0,.85,0,.07,1.7,.07);
        box([0xff6b6b,0x52c8ff,0xffd24c,0x6bd46b][i],.28,1.05,0,.52,1.25,.04);
      });
      blade.rotation.z=i*P/2;
      rotor.add(blade);
    }
    g.rotor=rotor;g.add(post,rotor);
    return g;
  }

  // ---- ⑫ 白帆北常驻模型 ----
  function makeLifeboatSledMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 教学救生艇';
    const ramp=makeModel('救生艇斜架',(box)=>{
      box(0x5c6875,0,.25,0,1.5,.16,2.8,0,0,.18);
      box(0xd93838,0,.55,-1.2,.24,.32,.24);
    });
    const boat=makeModel('橙色充气救生艇',(box,cyl,sph)=>{
      sph(0xff6b2b,0,.62,0,.78,.32,1.35);
      box(0x283545,0,.68,0,.95,.14,1.65);
    });
    g.boat=boat;g.add(ramp,boat);
    return g;
  }

  function makeWeatherBalloonMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 气象探空气球';
    const anchor=makeModel('气球锚桩',(box,cyl)=>{
      cyl(0x3a4856,0,.35,0,.24,.7);
      box(0xd93838,0,.65,.22,.22,.22,.12);
    });
    const sphere=new THREE.Group();
    sphere.add(makeModel('白色探空气球',(box,cyl,sph)=>{
      sph(0xfafafa,0,3.2,0,.95,.95,.95);
      cyl(0xd8d8d8,0,1.5,0,.025,2.2);
      box(0xffdf4f,0,1.8,0,1.35,.48,.05); // 鼠鼠涂鸦横幅
    }));
    g.sphere=sphere;g.add(anchor,sphere);
    return g;
  }

  function makeAnglerBucketMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 钓鱼佬鱼桶';
    const stool=makeModel('钓鱼马扎与鱼竿架',(box,cyl)=>{
      box(0x4f7858,0,.3,0,.44,.08,.44);
      cyl(0x525c66,-.16,.15,0,.03,.3);
      cyl(0x525c66,.16,.15,0,.03,.3);
      box(0x8c5b32,.24,.88,.95,.05,.05,2.1,0,0,-.3); // 钓竿
    });
    const bucket=makeModel('唯一小鱼桶',(box,cyl,sph)=>{
      cyl(0x3a82c9,.85,.28,.35,.26,.52);
      sph(0x9fd4ff,.85,.56,.35,.14,.08,.06);
    });
    g.bucket=bucket;g.add(stool,bucket);
    return g;
  }

  // ---- ⑬ 白帆中心常驻模型 ----
  function makeWindTunnelMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 12级测风鼓风机';
    const housing=makeModel('测风涡轮机壳',(box,cyl)=>{
      box(0x2d3b4d,0,.32,0,1.4,.64,1.3);
      cyl(0x52a8d8,0,1.25,0,.85,1.15,0,0,P/2);
      box(0xd93838,.85,.62,.4,.22,.34,.18); // 12级档位开关
    });
    const blades=new THREE.Group();
    blades.position.set(0,1.25,.58);
    for(let i=0;i<4;i++){
      const bl=makeModel('涡轮桨叶_'+i,(box)=>{box(0xffd24c,0,.36,0,.16,.72,.05);});
      bl.rotation.z=i*P/2;
      blades.add(bl);
    }
    g.blades=blades;g.add(housing,blades);
    return g;
  }

  function makeConductorMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 智能交响指挥台';
    const stand=makeModel('交响指挥台',(box,cyl)=>{
      box(0x5c3624,0,.14,0,1.5,.28,1.2);
      cyl(0x28323e,0,.68,.35,.06,.88);
      box(0x1f252e,0,1.16,.38,.78,.46,.08,0,0,-.3);
      box(0xfffef8,0,1.2,.42,.62,.36,.03,0,0,-.3); // 乐谱
    });
    const baton=makeModel('金指挥棒',(box)=>{box(0xffe159,0,.22,0,.04,.55,.04);});
    baton.position.set(0,1.35,.2);
    g.baton=baton;g.add(stand,baton);
    return g;
  }

  function makeCuckooClockMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 3米布谷鸟花钟';
    const house=makeModel('复古花钟塔',(box,cyl)=>{
      box(0x7c4829,0,1.35,0,1.35,2.7,1.05);
      box(0xc93b3b,0,2.85,0,1.65,.42,1.25);
      cyl(0xfff5d7,0,1.25,.55,.46,.08,0,0,P/2);
      box(0x1f252e,0,1.4,.6,.05,.32,.02);
      box(0x1f252e,.14,1.25,.6,.28,.05,.02);
    });
    const bird=makeArticulatedBird('pigeon');
    bird.scale.setScalar(1.9);
    bird.position.set(0,2.05,.25);
    bird.visible=false;
    g.cuckoo=bird;g.add(house,bird);
    return g;
  }

  // ---- ⑭ 白帆核电站非致命常驻模型 ----
  function makeHazmatRackMesh(){
    const g=new THREE.Group();
    g.name='区域奇遇 · 防化服充气架';
    const rack=makeModel('防化服更衣架',(box,cyl)=>{
      box(0x3a4856,0,1.45,0,1.6,.08,.08);
      cyl(0x3a4856,-.75,.72,0,.04,1.45);
      cyl(0x3a4856,.75,.72,0,.04,1.45);
      cyl(0xd93838,.95,.65,0,.18,.65); // 高压充气罐
    });
    const suit=makeModel('明黄防化服',(box,cyl,sph)=>{
      sph(0xffdf3b,-.32,.78,0,.26,.52,.22);
      sph(0xffdf3b,.32,.78,0,.26,.52,.22);
      sph(0x283545,-.32,1.22,.08,.14,.14,.12);
      sph(0x283545,.32,1.22,.08,.14,.14,.12);
    });
    g.suit=suit;g.add(rack,suit);
    return g;
  }

  function makeGlowMicrowaveMesh(){
    return makeModel('核能荧光微波炉',(box,cyl,sph)=>{
      box(0x5a6875,0,.42,0,1.0,.84,.72);
      box(0xdfe6ee,0,1.08,0,.86,.48,.58);
      box(0x3cff6b,-.08,1.08,.3,.48,.32,.04); // 幽幽绿光窗
      sph(0x6bff4d,-.08,1.04,.16,.14,.12,.14); // 荧光奶酪
      box(0x28323e,.28,1.08,.3,.14,.32,.04);
    });
  }

  function buildPermanentProps(){
    if(typeof EventNPCs!=='undefined'){
      for(const p of props){p._removed=true;EventNPCs.clear(p);}
    }
    props=[];
    cinemaSpot=null;
    const key=G.inBuilding?(G.inBuilding.id+'/'+(G.inBuilding.level||0)):('street/'+(G.floor||0));
    builtKey=key;
    if(!root)attachRoot();
    // 室内：星光影城仅在真实放映厅楼层（F2/F3）且未被第 2 章主线影厅接管时才放彩蛋放映机，绝不在 1F 大堂凭空悬空摆银幕！
    if(G.inBuilding){
      const b=G.inBuilding.building,p=CITYGAME.current()?.plan;
      const lv=G.inBuilding.level||0;
      const ch2Owns=typeof Chapter2Arcade!=='undefined';
      if(b&&(b.name==='星光影城'||b.use==='cinema')&&p&&lv>=1&&!ch2Owns){
        const cx=(p.x0+p.w*.5)*T,cy=(p.y0+p.h*.42)*T;
        cinemaSpot=addProp({
          kind:'cinema',district:b.district||'commercial',x:cx,y:cy,ang:0,
          label:'钻进放映光束',cool:0,activeUntil:0,mesh:makeProjectorMesh()
        });
      }
      return;
    }
    if(G.floor!==0)return;

    // ---- ① 老城区常驻机关 ----
    // 1. 钟楼前地 + 老城广场鸽群
    // 老城喷泉北侧。接缝广场的中心是车道，向两侧寻找能容下整群的空地。
    const plazas=[{x0:41,x1:56,y0:59,y1:72,cx:49.5,cz:62.5},
      ...CITY3D.seamPlazas.filter(s=>s.id==='seam-plaza-east'||s.id==='seam-plaza-south')];
    for(const plaza of plazas){
      const cx=plaza.cx??(plaza.x0+plaza.x1)/2,cz=plaza.cz??(plaza.y0+plaza.y1)/2;
      let pt=null,best=Infinity;
      for(let x=plaza.x0+1.5;x<plaza.x1;x++)for(let z=plaza.y0+1.5;z<plaza.y1;z++){
        const d=(x-cx)**2+(z-cz)**2;
        if(d>=best||isRoad(x,z)||!openSpot(x*T,z*T,1.4*T))continue;
        pt=px(x,z);best=d;
      }
      if(!pt)continue;
      addProp({kind:'pigeons',district:'oldtown',x:pt.x,y:pt.y,label:'惊飞广场鸽群',cool:0,flyUntil:0,mesh:makePigeonFlockMesh()});
    }
    // 2. 西北海角里：海风茶楼功夫茶壶 & 小满花铺花粉花架
    if(typeof CITY3D!=='undefined'&&Array.isArray(CITY3D.allBuildings)){
      const tea=CITY3D.allBuildings.find(b=>b.id==='arcade-115'||b.name==='海风茶楼');
      if(tea?.entrance){
        const pt=px(tea.entrance.x+1.4,tea.entrance.y+1.8);
        addProp({kind:'teapot',district:'oldtown',x:pt.x,y:pt.y,label:'踢翻功夫茶壶',cool:0,mesh:makeTeapotMesh()});
      }
      const flower=CITY3D.allBuildings.find(b=>b.id==='arcade-114'||b.name==='小满花铺');
      if(flower?.entrance){
        const pt=px(flower.entrance.x-1.2,flower.entrance.y-1.6);
        addProp({kind:'pollen',district:'oldtown',x:pt.x,y:pt.y,label:'撞翻花粉花架',cool:0,mesh:makePollenPotMesh()});
      }
    }

    // ---- ② 骑楼街市常驻机关 ----
    if(typeof CITY3D!=='undefined'){
      // 3. 露天影院巨幕皮影鼠
      const cinemas=(CITY3D.fillers||[]).filter(f=>f.district==='commercial'&&f.kind==='opencinema').slice(0,4);
      for(const f of cinemas){
        const pt=px(f.x0+(f.w||8)*.5,f.y0+(f.h||8)*.35);
        addProp({kind:'cinema',district:'commercial',x:pt.x,y:pt.y,ang:0,label:'钻进露天放映光束',cool:0,activeUntil:0,mesh:makeProjectorMesh()});
      }
      // 4. 骑楼卷帘门关门打猫（沿骑楼商铺挑 6 处）
      const arcades=(CITY3D.allBuildings||[]).filter(b=>b.district==='commercial'&&b.id.startsWith('arcade-')&&b.entrance);
      for(let i=0;i<Math.min(6,arcades.length);i++){
        const b=arcades[Math.floor(i*arcades.length/6)];
        const d=b.entrance.dir||'S';
        const ox=d==='E'?1.4:d==='W'?-1.4:0,oz=d==='S'?1.4:d==='N'?-1.4:0;
        const pt=px(b.entrance.x+ox,b.entrance.y+oz);
        const ang=d==='E'||d==='W'?P/2:0;
        addProp({kind:'shutter',district:'commercial',x:pt.x,y:pt.y,ang,label:'拉下卷帘门',cool:0,closedUntil:0,mesh:makeShutterMesh()});
      }
      // 5. 阿梅果栏 & 城市集市榴莲保龄球
      const fruitBlds=(CITY3D.allBuildings||[]).filter(b=>b.district==='commercial'&&(b.id==='arcade-022'||b.name==='阿梅果栏'||b.name==='城市集市')&&b.entrance);
      for(const b of fruitBlds){
        const d=b.entrance.dir||'E';
        const ox=d==='E'?2.1:d==='W'?-2.1:0,oz=d==='S'?2.1:d==='N'?-2.1:0;
        const pt=px(b.entrance.x+ox,b.entrance.y+oz);
        addProp({kind:'durianRack',district:'commercial',x:pt.x,y:pt.y,label:'推翻榴莲果架',cool:0,mesh:makeDurianRackMesh()});
      }
      const mkts=(CITY3D.fillers||[]).filter(f=>f.district==='commercial'&&(f.kind==='nightmarket'||f.kind==='market')).slice(0,3);
      for(const f of mkts){
        const pt=px(f.x0+(f.w||6)*.5,f.y0+(f.h||6)*.5);
        addProp({kind:'durianRack',district:'commercial',x:pt.x,y:pt.y,label:'推翻榴莲果架',cool:0,mesh:makeDurianRackMesh()});
      }

      // ---- ③ 西关里常驻机关 + 下水道鼠洞 ----
      // 6. 社区菜园 360° 暴走洒水器
      const gardens=(CITY3D.fillers||[]).filter(f=>f.district==='residential-west'&&f.kind==='allotment').slice(0,8);
      for(const f of gardens){
        const pt=px(f.x0+(f.w||6)*.5,f.y0+(f.h||6)*.5);
        addProp({kind:'sprinkler',district:'residential-west',x:pt.x,y:pt.y,label:'拧爆菜园洒水阀',cool:0,sprayUntil:0,nextPulse:0,mesh:makeSprinklerMesh()});
      }
      // 7. 儿童游乐场翘翘板弹射
      const plays=(CITY3D.fillers||[]).filter(f=>f.district==='residential-west'&&f.kind==='playground').slice(0,8);
      for(const f of plays){
        const pt=px(f.x0+(f.w||6)*.5,f.y0+(f.h||6)*.5);
        addProp({kind:'seesaw',district:'residential-west',x:pt.x,y:pt.y,label:'猛踩翘翘板',cool:0,kickUntil:0,mesh:makeSeesawMesh()});
      }
      // 8. 四色垃圾分类亭
      const parks=(CITY3D.fillers||[]).filter(f=>f.district==='residential-west'&&(f.kind==='pocketpark'||f.kind==='courtyard')).slice(0,6);
      for(const f of parks){
        const pt=px(f.x0+1.8,f.y0+1.8);
        addProp({kind:'trashStation',district:'residential-west',x:pt.x,y:pt.y,label:'推翻四色垃圾桶',cool:0,tippedUntil:0,mesh:makeTrashStationMesh()});
      }
      // 9. 下水道鼠洞模型（西关里 + 白帆北）
      for(const h of sewerHoles){
        addProp({kind:'sewerVisual',district:h.district||'residential-west',x:h.x,y:h.y,label:null,mesh:makeSewerGrateMesh()});
      }

      // ---- ④ 海湾新城常驻机关 ----
      // 10. 潮湾电视台街头直播抢镜车（放在大屏广场西侧开阔地，彻底错开发布会舞台 621.5,187.8 与剪彩台 621.5,198.5，绝不重叠穿模！）
      const vanPt=px(612.5,191.5);
      addProp({kind:'newsVan',district:'downtown',x:vanPt.x,y:vanPt.y,label:'冲进直播镜头抢镜',cool:0,panicUntil:0,mesh:makeNewsVanMesh()});

      // 11. CBD 抽象雕塑 · 当代行为艺术展台（6 处核心广场）
      const arts=(CITY3D.fillers||[]).filter(f=>f.district==='downtown'&&(f.kind==='art'||f.kind==='plaza')&&(f.w||0)>=5&&(f.h||0)>=5);
      for(let i=0;i<Math.min(6,arts.length);i++){
        const f=arts[Math.floor(i*arts.length/Math.min(6,arts.length))];
        const pt=px(f.x0+(f.w||5)*.5,f.y0+(f.h||5)*.5);
        addProp({kind:'artPedestal',district:'downtown',x:pt.x,y:pt.y,label:'上台摆当代艺术造型',cool:0,praiseUntil:0,mesh:makeArtPedestalMesh()});
      }

      // 12. 金穗/北辰保险大厦翻车霓虹招牌
      const insBlds=(CITY3D.allBuildings||[]).filter(b=>b.district==='downtown'&&(b.name==='金穗保险大厦'||b.name==='北辰保险大楼')&&b.entrance);
      for(const b of insBlds){
        const d=b.entrance.dir||'N';
        const ox=d==='E'?2.4:d==='W'?-2.4:0,oz=d==='S'?2.4:d==='N'?-2.4:0;
        const pt=px(b.entrance.x+ox,b.entrance.y+oz);
        const ang=d==='E'||d==='W'?P/2:0;
        addProp({kind:'insSign',district:'downtown',x:pt.x,y:pt.y,ang,label:'弄短路保险招牌',cool:0,brokenUntil:0,mesh:makeInsSignMesh()});
      }

      // ---- ⑤ 榕荫里常驻机关 ----
      // 13. 球场巷 · 鼠鼠抢断暴扣篮球
      const courts=(CITY3D.fillers||[]).filter(f=>f.district==='residential-mid'&&f.kind==='basketball').slice(0,4);
      for(const f of courts){
        const pt=px(f.x0+(f.w||8)*.5,f.y0+(f.h||8)*.5);
        addProp({kind:'basketball',district:'residential-mid',x:pt.x,y:pt.y,label:'抢断暴扣大篮球',cool:0,mesh:makeBasketballMesh()});
      }

      // 14. 顺安粮油 / 东来饼家 / 榕记面馆 · 面粉袋大爆炸
      const flourBlds=(CITY3D.allBuildings||[]).filter(b=>b.district==='residential-mid'&&(b.name==='顺安粮油'||b.name==='东来饼家'||b.name==='榕记面馆')&&b.entrance);
      for(const b of flourBlds){
        const d=b.entrance.dir||'N';
        const ox=d==='E'?1.8:d==='W'?-1.8:0,oz=d==='S'?1.8:d==='N'?-1.8:0;
        const pt=px(b.entrance.x+ox,b.entrance.y+oz);
        addProp({kind:'flourSack',district:'residential-mid',x:pt.x,y:pt.y,label:'咬破白面粉袋',cool:0,burstUntil:0,mesh:makeFlourSackMesh()});
      }

      // 15. 树篱迷宫 · 假声逗猫躲猫猫
      const mazes=(CITY3D.fillers||[]).filter(f=>f.district==='residential-mid'&&f.kind==='maze'&&(f.w||0)>=6&&(f.h||0)>=6).slice(0,3);
      for(const f of mazes){
        const pt=px(f.x0+(f.w||7)*.5,f.y0+(f.h||7)*.5);
        addProp({kind:'hedgeMaze',district:'residential-mid',x:pt.x,y:pt.y,label:'吹假声口哨骗追兵',cool:0,mesh:makeMazeDecoyMesh()});
      }

      // ---- ⑥ 镜湖公园常驻机关 ----
      // 16. 自然博物馆 · 白垩纪巨鼠化石展台
      const mus=(CITY3D.allBuildings||[]).find(b=>b.district==='civic-park'&&b.name==='自然博物馆'&&b.entrance);
      if(mus){
        const d=mus.entrance.dir||'S',ox=d==='E'?2.8:d==='W'?-2.8:0,oz=d==='S'?2.8:d==='N'?-2.8:0;
        const pt=px(mus.entrance.x+ox,mus.entrance.y+oz);
        addProp({kind:'dinoFossil',district:'civic-park',x:pt.x,y:pt.y,label:'冒充白垩纪珍稀化石',cool:0,activeUntil:0,mesh:makeDinoFossilMesh()});
      }
      // 17. 中央医院 & 市急救中心 · 暴走空推床
      const hosps=(CITY3D.allBuildings||[]).filter(b=>b.district==='civic-park'&&(b.name==='中央医院'||b.name==='市急救中心')&&b.entrance);
      for(const b of hosps){
        const d=b.entrance.dir||'S',ox=d==='E'?2.4:d==='W'?-2.4:0,oz=d==='S'?2.4:d==='N'?-2.4:0;
        const pt=px(b.entrance.x+ox,b.entrance.y+oz);
        addProp({kind:'hospitalBed',district:'civic-park',x:pt.x,y:pt.y,label:'一脚踢飞医院空推床',cool:0,mesh:makeHospitalBedMesh()});
      }
      // 18. 镜湖 6 处音乐喷泉 · MAX 冲天水柱
      const founts=(CITY3D.fillers||[]).filter(f=>f.district==='civic-park'&&f.kind==='fountain');
      for(let i=0;i<Math.min(6,founts.length);i++){
        const f=founts[Math.floor(i*founts.length/Math.min(6,founts.length))];
        const pt=px(f.x0+(f.w||4)*.5,f.y0+(f.h||4)*.5);
        addProp({kind:'lakeFountain',district:'civic-park',x:pt.x,y:pt.y,label:'拧爆音乐喷泉 MAX 水压',cool:0,sprayUntil:0,mesh:makeFountainValveMesh()});
      }
      // 19. 城市图书馆 · 999 dB 请保持安静反向大喇叭
      const lib=(CITY3D.allBuildings||[]).find(b=>b.district==='civic-park'&&b.name==='城市图书馆'&&b.entrance);
      if(lib){
        const d=lib.entrance.dir||'S',ox=d==='E'?2.4:d==='W'?-2.4:0,oz=d==='S'?2.4:d==='N'?-2.4:0;
        const pt=px(lib.entrance.x+ox,lib.entrance.y+oz);
        addProp({kind:'quietBoard',district:'civic-park',x:pt.x,y:pt.y,label:'按爆图书馆 999dB 静音警报',cool:0,alarmUntil:0,mesh:makeQuietBoardMesh()});
      }

      // ---- ⑦ 南港工业区常驻机关 + 南港二期工地 4 项喜剧升级 ----
      // 20. 物流仓 / 电商分拨中心 · 暴走滚筒传送带
      const logis=(CITY3D.allBuildings||[]).filter(b=>b.district==='industrial'&&/分拨|物流|货运|保税/.test(b.name)&&b.entrance).slice(0,4);
      for(const b of logis){
        const d=b.entrance.dir||'N',ox=d==='E'?2.4:d==='W'?-2.4:0,oz=d==='S'?2.4:d==='N'?-2.4:0;
        const pt=px(b.entrance.x+ox,b.entrance.y+oz);
        addProp({kind:'conveyorBelt',district:'industrial',x:pt.x,y:pt.y,label:'切到 MAX 逆向暴走传送带',cool:0,mesh:makeConveyorMesh()});
      }
      // 21. 集装箱/露天堆场 · 工业电磁大吸盘
      const yards=(CITY3D.fillers||[]).filter(f=>f.district==='industrial'&&(f.kind==='containeryard'||f.kind==='openstorage')).slice(0,4);
      for(const f of yards){
        const pt=px(f.x0+(f.w||6)*.5,f.y0+(f.h||6)*.5);
        addProp({kind:'magnetCrane',district:'industrial',x:pt.x,y:pt.y,label:'猛踩工业电磁吸盘开关',cool:0,activeUntil:0,mesh:makeMagnetCraneMesh()});
      }
      // 22. 恒温冷库 / 冷链仓库 · 急冻液氮泄压阀
      const colds=(CITY3D.allBuildings||[]).filter(b=>b.district==='industrial'&&/冷链|恒温|冷库/.test(b.name)&&b.entrance);
      for(const b of colds){
        const d=b.entrance.dir||'N',ox=d==='E'?2.2:d==='W'?-2.2:0,oz=d==='S'?2.2:d==='N'?-2.2:0;
        const pt=px(b.entrance.x+ox,b.entrance.y+oz);
        addProp({kind:'cryoValve',district:'industrial',x:pt.x,y:pt.y,label:'拧爆冷库急冻液氮阀',cool:0,mesh:makeCryoValveMesh()});
      }
      // 23. 南港二期工地 4 项喜剧玩法
      const ws=CITY3D.worksite;
      if(ws){
        const wetPt=px(ws.frame.x1+3.2,ws.frame.z1-2.5);
        addProp({kind:'wetConcrete',district:'industrial',x:wetPt.x,y:wetPt.y,label:'在湿水泥地印永久鼠签名',cool:0,signed:false,mesh:makeWetConcreteMesh()});
        const pottyPt=px(ws.pedestrian.x-4.5,ws.pedestrian.z-1.2);
        addProp({kind:'portaPotty',district:'industrial',x:pottyPt.x,y:pottyPt.y,label:'撞翻工地蓝色移动厕所',cool:0,tippedUntil:0,mesh:makePortaPottyMesh()});
        const cranePt=px(ws.tower.x+2.2,ws.tower.z+2.2);
        addProp({kind:'towerCraneCtrl',district:'industrial',x:cranePt.x,y:cranePt.y,label:'扳动塔吊狂甩水泥吊篮',cool:0,mesh:makeCraneCtrlMesh()});
        const megaPt=px(ws.pedestrian.x-1.8,ws.pedestrian.z+3.2);
        addProp({kind:'siteMegaphone',district:'industrial',x:megaPt.x,y:megaPt.y,label:'拉响「甲方查安全帽」假警报',cool:0,mesh:makeSiteMegaphoneMesh()});
      }

      // ---- ⑧ 东埠港常驻机关 ----
      // 24. 东埠活鱼市 & 东港水产市场 · 发光玻璃活鱼缸大解放
      const fishMkts=(CITY3D.allBuildings||[]).filter(b=>b.district==='waterfront'&&/水产|渔人|港湾集市/.test(b.name)&&b.entrance).slice(0,3);
      for(const b of fishMkts){
        const d=b.entrance.dir||'W',ox=d==='E'?2.4:d==='W'?-2.4:0,oz=d==='S'?2.4:d==='N'?-2.4:0;
        const pt=px(b.entrance.x+ox,b.entrance.y+oz);
        addProp({kind:'fishTank',district:'waterfront',x:pt.x,y:pt.y,label:'拔塞解放发光活鱼缸',cool:0,spillUntil:0,mesh:makeFishTankMesh()});
      }
      const pierFish=(CITY3D.piers||[]).find(x=>x.id==='pier-fish');
      if(pierFish){
        const pt=px(pierFish.x0-1.5,(pierFish.y0+pierFish.y1)*.5);
        addProp({kind:'fishTank',district:'waterfront',x:pt.x,y:pt.y,label:'拔塞解放发光活鱼缸',cool:0,spillUntil:0,mesh:makeFishTankMesh()});
        const hornPt=px((pierFish.x0+pierFish.x1)*.5,(pierFish.y0+pierFish.y1)*.5);
        addProp({kind:'foghorn',district:'waterfront',x:hornPt.x,y:hornPt.y,label:'拉响远洋货轮超低音雾笛',cool:0,mesh:makeFoghornMesh()});
      }
      // 25. 游艇栈桥 & 东港大酒店 · 香槟塔与救生圈套猫
      const pierYacht=(CITY3D.piers||[]).find(x=>x.id==='pier-yacht');
      if(pierYacht){
        const pt=px(pierYacht.x0-1.5,(pierYacht.y0+pierYacht.y1)*.5);
        addProp({kind:'champagnePier',district:'waterfront',x:pt.x,y:pt.y,label:'咬爆香槟塔甩救生圈',cool:0,mesh:makeChampagnePierMesh()});
      }
      const eastHotel=(CITY3D.allBuildings||[]).find(b=>b.district==='waterfront'&&b.name==='东港大酒店'&&b.entrance);
      if(eastHotel){
        const d=eastHotel.entrance.dir||'W',ox=d==='E'?2.4:d==='W'?-2.4:0,oz=d==='S'?2.4:d==='N'?-2.4:0;
        const pt=px(eastHotel.entrance.x+ox,eastHotel.entrance.y+oz);
        addProp({kind:'champagnePier',district:'waterfront',x:pt.x,y:pt.y,label:'咬爆香槟塔甩救生圈',cool:0,mesh:makeChampagnePierMesh()});
      }
      // 26. 货运栈桥 · 远洋货轮超低音雾笛
      const pierCargo=(CITY3D.piers||[]).find(x=>x.id==='pier-cargo');
      if(pierCargo){
        const pt=px((pierCargo.x0+pierCargo.x1)*.5,pierCargo.y0+1.5);
        addProp({kind:'foghorn',district:'waterfront',x:pt.x,y:pt.y,label:'拉响远洋货轮超低音雾笛',cool:0,mesh:makeFoghornMesh()});
      }

      // ---- ⑨ 鹭湾渔村常驻机关 ----
      // 27. 鹭湾戏台 · 鼠大侠敲大锣登台
      const stageBld=(CITY3D.allBuildings||[]).find(b=>b.district==='cape-village'&&b.name==='鹭湾戏台'&&b.entrance);
      if(stageBld){
        const d=stageBld.entrance.dir||'S',ox=d==='E'?2.4:d==='W'?-2.4:0,oz=d==='S'?2.4:d==='N'?-2.4:0;
        const pt=px(stageBld.entrance.x+ox,stageBld.entrance.y+oz);
        addProp({kind:'operaGong',district:'cape-village',x:pt.x,y:pt.y,label:'冲上戏台猛敲大铜锣',cool:0,ringUntil:0,mesh:makeOperaGongMesh()});
      }
      // 28. 海盐工坊 · 巨型盐山雪崩
      const saltBld=(CITY3D.allBuildings||[]).find(b=>b.district==='cape-village'&&b.name==='海盐工坊'&&b.entrance);
      if(saltBld){
        const d=saltBld.entrance.dir||'S',ox=d==='E'?2.4:d==='W'?-2.4:0,oz=d==='S'?2.4:d==='N'?-2.4:0;
        const pt=px(saltBld.entrance.x+ox,saltBld.entrance.y+oz);
        addProp({kind:'saltPile',district:'cape-village',x:pt.x,y:pt.y,label:'刨塌晒盐巨型盐山',cool:0,slideUntil:0,mesh:makeSaltPileMesh()});
      }
      // 29. 晒网场市集 & 鹭湾渔埠 · 弹力大渔网兜猫陷阱
      const netMkt=(CITY3D.allBuildings||[]).find(b=>b.district==='cape-village'&&b.name==='晒网场市集'&&b.entrance);
      if(netMkt){
        const d=netMkt.entrance.dir||'S',ox=d==='E'?2.4:d==='W'?-2.4:0,oz=d==='S'?2.4:d==='N'?-2.4:0;
        const pt=px(netMkt.entrance.x+ox,netMkt.entrance.y+oz);
        addProp({kind:'fishNetTrap',district:'cape-village',x:pt.x,y:pt.y,label:'拉绳用大渔网兜住追兵',cool:0,trapUntil:0,mesh:makeFishNetTrapMesh()});
      }
      const pierHeron=(CITY3D.piers||[]).find(x=>x.id==='pier-heron');
      if(pierHeron){
        const pt=px((pierHeron.x0+pierHeron.x1)*.5,pierHeron.y0-2.5);
        addProp({kind:'fishNetTrap',district:'cape-village',x:pt.x,y:pt.y,label:'拉绳用大渔网兜住追兵',cool:0,trapUntil:0,mesh:makeFishNetTrapMesh()});
      }

      // ---- ⑩ 清岬湿地常驻机关 ----
      // 30. 观鸟站 · 国家一级保护水鼠伪装台 + 可动白鹭群
      const birdBld=(CITY3D.allBuildings||[]).find(b=>b.district==='cape-park'&&(b.name==='观鸟站'||b.name==='湿地教育馆')&&b.entrance);
      if(birdBld){
        const d=birdBld.entrance.dir||'S',ox=d==='E'?2.6:d==='W'?-2.6:0,oz=d==='S'?2.6:d==='N'?-2.6:0;
        const pt=px(birdBld.entrance.x+ox,birdBld.entrance.y+oz);
        addProp({kind:'birdStation',district:'cape-park',x:pt.x,y:pt.y,label:'上木桩伪装一级保护水鼠',cool:0,activeUntil:0,mesh:makeBirdStationMesh()});
      }
      // 31. 海洋研究院 · 十级台风造浪实验池
      const oceanBld=(CITY3D.allBuildings||[]).find(b=>b.district==='cape-park'&&b.name==='海洋研究院'&&b.entrance);
      if(oceanBld){
        const d=oceanBld.entrance.dir||'S',ox=d==='E'?2.6:d==='W'?-2.6:0,oz=d==='S'?2.6:d==='N'?-2.6:0;
        const pt=px(oceanBld.entrance.x+ox,oceanBld.entrance.y+oz);
        addProp({kind:'waveTank',district:'cape-park',x:pt.x,y:pt.y,label:'拧到十级台风造浪实验',cool:0,waveUntil:0,mesh:makeWaveTankMesh()});
      }
      // 32. 芦湾湿地 · 4 处弹簧芦苇荡弹射床
      const capeParks=(CITY3D.fillers||[]).filter(f=>f.district==='cape-park'&&(f.kind==='pocketpark'||f.kind==='plaza'||f.kind==='fountain'));
      for(let i=0;i<Math.min(4,capeParks.length);i++){
        const f=capeParks[Math.floor(i*capeParks.length/Math.min(4,capeParks.length))];
        const pt=px(f.x0+(f.w||5)*.5,f.y0+(f.h||5)*.5);
        addProp({kind:'reedBounce',district:'cape-park',x:pt.x,y:pt.y,label:'踩弹簧芦苇荡飞跃 9 米',cool:0,bounceUntil:0,mesh:makeReedBounceMesh()});
      }

      // ---- ⑪ 望潮街常驻机关 ----
      // 33. 青岬灯塔 · 摩斯电码假 SOS 发报机
      const lh=(CITY3D.beacons||[]).find(x=>x.id==='cape-light')||{x:970,z:915};
      const lhPt=px(lh.x,(lh.z??lh.y)-4.2);
      addProp({kind:'morseKey',district:'cape-strand',x:lhPt.x,y:lhPt.y,label:'乱踩灯塔摩斯发报机发假 SOS',cool:0,flashUntil:0,mesh:makeMorseKeyMesh()});

      // 34. 潮声唱片 · 3 米黑胶唱盘 780 转离心甩猫机
      const recBld=(CITY3D.allBuildings||[]).find(b=>b.district==='cape-strand'&&(b.name==='潮声唱片'||b.name==='望潮剧院')&&b.entrance);
      if(recBld){
        const d=recBld.entrance.dir||'N',ox=d==='E'?2.8:d==='W'?-2.8:0,oz=d==='S'?2.8:d==='N'?-2.8:0;
        const pt=px(recBld.entrance.x+ox,recBld.entrance.y+oz);
        addProp({kind:'vinylDeck',district:'cape-strand',x:pt.x,y:pt.y,label:'拧到 780 转鬼畜搓碟甩飞',cool:0,turboUntil:0,mesh:makeVinylDeckMesh()});
      }

      // 35. 帆布商行 & 海风街市 · 海风大风车兜风滑翔
      const sailBlds=(CITY3D.allBuildings||[]).filter(b=>b.district==='cape-strand'&&(b.name==='帆布商行'||b.name==='海风街市')&&b.entrance);
      for(const b of sailBlds){
        const d=b.entrance.dir||'N',ox=d==='E'?2.4:d==='W'?-2.4:0,oz=d==='S'?2.4:d==='N'?-2.4:0;
        const pt=px(b.entrance.x+ox,b.entrance.y+oz);
        addProp({kind:'sailWindmill',district:'cape-strand',x:pt.x,y:pt.y,label:'咬断帆缆兜风滑翔 12 米',cool:0,spinUntil:0,mesh:makeSailWindmillMesh()});
      }

      // ---- ⑫ 白帆北常驻机关 ----
      // 36. 船长之家 & 航海学堂 · 教学救生艇斜坡雪橇
      const capBlds=(CITY3D.allBuildings||[]).filter(b=>b.district==='sail-north'&&(b.name==='船长之家'||b.name==='航海学堂')&&b.entrance);
      for(const b of capBlds){
        const d=b.entrance.dir||'S',ox=d==='E'?2.4:d==='W'?-2.4:0,oz=d==='S'?2.4:d==='N'?-2.4:0;
        const pt=px(b.entrance.x+ox,b.entrance.y+oz);
        addProp({kind:'lifeboatSled',district:'sail-north',x:pt.x,y:pt.y,label:'咬断卡扣放飞教学救生艇',cool:0,mesh:makeLifeboatSledMesh()});
      }
      // 37. 北角灯塔 · 气象探空气球横幅发射台
      const nlh=(CITY3D.beacons||[]).find(x=>x.id==='sail-light')||{x:1397,z:55};
      const nlhPt=px(nlh.x,(nlh.z??nlh.y)+3.8);
      addProp({kind:'weatherBalloon',district:'sail-north',x:nlhPt.x,y:nlhPt.y,label:'咬断锚绳放飞气象探空气球',cool:0,flyUntil:0,mesh:makeWeatherBalloonMesh()});
      // 38. 风帆湾 · 空军钓鱼佬的唯一小鱼桶
      const fishPt=px(1287,148);
      addProp({kind:'anglerBucket',district:'sail-north',x:fishPt.x,y:fishPt.y,label:'踢翻钓鱼佬坐六小时钓的唯一小鱼',cool:0,tippedUntil:0,mesh:makeAnglerBucketMesh()});

      // ---- ⑬ 白帆中心常驻机关 ----
      // 39. 国际帆船会馆 · 12 级飓风测风鼓风机
      const clubBld=(CITY3D.allBuildings||[]).find(b=>b.district==='sail-city'&&(b.name==='国际帆船会馆'||b.name==='航海中心')&&b.entrance);
      if(clubBld){
        const d=clubBld.entrance.dir||'S',ox=d==='E'?2.8:d==='W'?-2.8:0,oz=d==='S'?2.8:d==='N'?-2.8:0;
        const pt=px(clubBld.entrance.x+ox,clubBld.entrance.y+oz);
        addProp({kind:'windTunnel',district:'sail-city',x:pt.x,y:pt.y,label:'把测风鼓风机推到 12 级飓风档',cool:0,blastUntil:0,mesh:makeWindTunnelMesh()});
      }
      // 40. 水上剧场 & 东岛音乐厅 · 智能交响指挥台
      const musBlds=(CITY3D.allBuildings||[]).filter(b=>b.district==='sail-city'&&(b.name==='水上剧场'||b.name==='东岛音乐厅')&&b.entrance);
      for(const b of musBlds){
        const d=b.entrance.dir||'S',ox=d==='E'?2.6:d==='W'?-2.6:0,oz=d==='S'?2.6:d==='N'?-2.6:0;
        const pt=px(b.entrance.x+ox,b.entrance.y+oz);
        addProp({kind:'conductor',district:'sail-city',x:pt.x,y:pt.y,label:'跳上指挥台乱挥交响指挥棒',cool:0,playUntil:0,mesh:makeConductorMesh()});
      }
      // 41. 观海钟表行 & 双子广场 · 3 米机械布谷鸟花钟
      const clkBlds=(CITY3D.allBuildings||[]).filter(b=>b.district==='sail-city'&&(b.name==='观海钟表行'||b.name==='双子广场')&&b.entrance);
      for(const b of clkBlds){
        const d=b.entrance.dir||'S',ox=d==='E'?2.6:d==='W'?-2.6:0,oz=d==='S'?2.6:d==='N'?-2.6:0;
        const pt=px(b.entrance.x+ox,b.entrance.y+oz);
        addProp({kind:'cuckooClock',district:'sail-city',x:pt.x,y:pt.y,label:'把 3 米布谷鸟花钟拨到整点',cool:0,popUntil:0,mesh:makeCuckooClockMesh()});
      }

      // ---- ⑭ 白帆核电站非致命常驻机关 ----
      // 42. 正压防化服充气架 · 2 米大黄球弹射
      const hazPt=px(1461,134);
      addProp({kind:'hazmatInflate',district:'sail-energy',x:hazPt.x,y:hazPt.y,label:'拧爆正压防化服高压充气阀',cool:0,puffUntil:0,mesh:makeHazmatRackMesh()});
      // 43. 冷却塔核能荧光奶酪茶水微波炉
      const micPt=px(1483,132);
      addProp({kind:'glowMicrowave',district:'sail-energy',x:micPt.x,y:micPt.y,label:'偷吃微波炉核能级荧光奶酪',cool:0,mesh:makeGlowMicrowaveMesh()});
    }
  }

  // ---- 触发永久机关动作 ----
  function triggerProp(p){
    if(!p||p.cool>now())return false;
    const t=now();
    const spot={x:p.x,y:p.y,floor:G.floor};
    switch(p.kind){
      case 'pigeons':{
        p.cool=t+18;p.flyUntil=t+17;p.dropPending=true;
        sound(p,'whoosh');addNoise(22,p.x,p.y);
        tell(p,'鸽群报复性空投！','#ffffff',16);
        emitNews('pigeonStrike',spot);emitQuote('pigeon');
        return true;
      }
      case 'teapot':{
        p.cool=t+14;
        sound(p,'splash');addNoise(18,p.x,p.y);
        tell(p,'滚烫功夫茶滑道！','#ffb85c',16);
        if(typeof ring==='function')ring(p.x,p.y,'#d88c3a',10,128,.45);
        for(const poo of G.poops){
          if(poo.floor===G.floor&&gap(poo,p)<4.2*T){poo.r=Math.min(poo.r*1.45,42);poo.grip=(poo.grip||1)+2;poo.smear=.85;}
        }
        for(const n of nearbyPeople(p.x,p.y,3.8*T))knockPerson(n,p,'茶好滑！',2.4);
        for(const c of nearbyCats(p.x,p.y,3.8*T))stunCat(c,2.6,'烫爪子！');
        emitNews('teaFlood',spot);
        return true;
      }
      case 'pollen':{
        p.cool=t+15;
        sound(p,'poof');addNoise(16,p.x,p.y);
        tell(p,'超级花粉喷嚏云！','#ffe457',16);
        if(typeof burst==='function')burst(p.x,p.y,22,'#ffe457',135);
        if(typeof ring==='function')ring(p.x,p.y,'#ffe457',12,165,.55);
        for(const n of nearbyPeople(p.x,p.y,4.4*T)){
          knockPerson(n,p,'阿嚏！阿嚏！阿嚏！',3.2);
        }
        for(const c of nearbyCats(p.x,p.y,4.4*T))stunCat(c,3.2,'阿嚏！');
        for(const u of nearbyPursuers(p.x,p.y,4.4*T))slowPursuer(u,3.2,'阿嚏！');
        emitNews('pollenCloud',spot);
        return true;
      }
      case 'cinema':{
        p.cool=t+14;p.activeUntil=t+5.5;
        if(p.mesh?.shadowRat)p.mesh.shadowRat.visible=true;
        sound(p,'boom');addNoise(34,p.x,p.y);
        tell(p,'十米巨幕皮影鼠首映！！','#ffe46b',18);
        if(typeof burst==='function')burst(p.x,p.y,26,'#fff1b5',160);
        // 爆米花雪崩
        for(let i=0;i<18;i++){
          const pop=makeModel('爆米花',(box,cyl,sph)=>{sph(0xfff0aa,0,0,0,.09,.08,.09);});
          const a=Math.random()*TAU2,d=.6+Math.random()*4.2;
          addFX(pop,2.8,(m,u)=>{
            m.position.set(p.x/T+Math.cos(a)*d*Math.min(1,u*2.4),(p.baseY||0)+.08+Math.abs(Math.sin(u*9+i))*1.4*(1-u),p.y/T+Math.sin(a)*d*Math.min(1,u*2.4));
          });
        }
        for(let i=0;i<3;i++)dropFood(p.x+(Math.random()-.5)*60,p.y+(Math.random()-.5)*60,i%2?'cheese':'rainbow');
        for(const n of nearbyPeople(p.x,p.y,6.5*T))knockPerson(n,p,'银幕上那是什么东西！！',2.6);
        emitNews('shadowCinema',spot);emitQuote('cinema');
        Casebook.event('commercialCinema');
        if(typeof Chapter2Arcade!=='undefined'&&Chapter2Arcade.onIndoorCinema)Chapter2Arcade.onIndoorCinema();
        return true;
      }
      case 'shutter':{
        p.cool=t+11;p.closedUntil=t+8.5;
        sound(p,'clang');addNoise(32,p.x,p.y);
        tell(p,'卷帘门精准落闸！','#ffd27d',16);
        const cats=nearbyCats(p.x,p.y,3.2*T);
        for(const c of cats){c.glassAt=t;stunCat(c,3.2,'撞成二维扁脸！');}
        for(const u of nearbyPursuers(p.x,p.y,3.2*T))slowPursuer(u,3.0,'门掉下来了！');
        for(let i=0;i<8;i++){
          const f=makeModel('宣传彩页',(box)=>{box(i%2?0xff7b9c:0xffe46b,0,0,0,.18,.01,.24);});
          const ox=(Math.random()-.5)*2.4,oz=(Math.random()-.5)*1.4;
          addFX(f,2.2,(m,u)=>{m.position.set(p.x/T+ox,(p.baseY||0)+2.4*(1-u)+.05,p.y/T+oz);m.rotation.set(u*6,u*4,u*5);});
        }
        emitNews('shutterBonk',spot);
        return true;
      }
      case 'durianRack':{
        p.cool=t+20;
        sound(p,'crash');addNoise(28,p.x,p.y);
        tell(p,'榴莲保龄球全速滚动！','#c5e34b',16);
        const dir=rat.ang;
        const hitList=[];
        for(let i=0;i<5;i++){
          const ang=dir+(i-2)*.18;
          const ball=makeModel('滚街榴莲',(box,cyl,sph)=>{
            sph(0x9ab82e,0,.22,0,.22,.24,.22);
            sph(0xd2e354,0,.22,0,.26,.12,.12);
          });
          const distM=11+i*1.4;
          addFX(ball,2.1,(m,u)=>{
            const bx=p.x/T+Math.cos(ang)*distM*u,bz=p.y/T+Math.sin(ang)*distM*u;
            m.position.set(bx,(p.baseY||0)+Math.abs(Math.sin(u*14+i))*.28,bz);
            m.rotation.set(u*16,ang,0);
          });
          // 沿路径判定命中路人与猫并扩散榴莲臭气
          for(let s=2;s<=12;s+=2.5){
            const hx=p.x+Math.cos(ang)*s*T,hy=p.y+Math.sin(ang)*s*T;
            for(const n of nearbyPeople(hx,hy,1.7*T)){
              knockPerson(n,{x:hx,y:hy},'好臭好痛！',2.4);
              n.stinkUntil=t+5;n.stinkFrom={x:hx,y:hy};
              hitList.push(n);
            }
            for(const c of nearbyCats(hx,hy,1.7*T))stunCat(c,2.6,'被榴莲顶飞了！');
          }
        }
        dropFood(p.x+Math.cos(dir)*70,p.y+Math.sin(dir)*70,'durian');
        dropFood(p.x+Math.cos(dir+.4)*50,p.y+Math.sin(dir+.4)*50,'banana');
        registerCommercialHit(hitList);
        emitNews('durianBowl',spot);
        return true;
      }
      case 'sprinkler':{
        p.cool=t+14;p.sprayUntil=t+10;p.nextPulse=t;
        sound(p,'splash');addNoise(22,p.x,p.y);
        tell(p,'360° 高压洒水启动！顺手拔了大萝卜！','#87e4ff',16);
        rat.gut=Math.min(CFG.gutMax,(rat.gut||0)+42);
        dropFood(p.x+34,p.y+22,'cheese');
        emitNews('sprinklerSoak',spot);
        return true;
      }
      case 'seesaw':{
        p.cool=t+9;p.kickUntil=t+1.4;
        sound(p,'boing');addNoise(20,p.x,p.y);
        tell(p,'翘翘板强力弹射！','#ffae4c',16);
        const cats=nearbyCats(p.x,p.y,3.8*T);
        const pur=nearbyPursuers(p.x,p.y,3.6*T);
        for(const c of cats){
          stunCat(c,3.4,'飞天猫转三圈半！');
          const fly=makeModel('飞天特效',(box,cyl,sph)=>{sph(0xffdf78,0,0,0,.18,.18,.18);});
          addFX(fly,1.2,(m,u)=>{m.position.set(c.x/T,(p.baseY||0)+.4+Math.sin(u*P)*3.6,c.y/T);m.rotation.y=u*18;});
        }
        for(const u of pur)slowPursuer(u,2.8,'被翘翘板弹歪了！');
        if(cats.length||pur.length)emitNews('seesawLaunch',spot);
        return true;
      }
      case 'trashStation':{
        p.cool=t+20;p.tippedUntil=t+14;
        sound(p,'crash');addNoise(26,p.x,p.y);
        tell(p,'督导员：你把厨余和有害混一起了！！','#ff8c7a',17);
        dropFood(p.x-28,p.y+34,'banana');
        dropFood(p.x+32,p.y+28,'durian');
        // 生成真实 EventNPC 垃圾分类督导员冲过来抓狂巡查
        if(typeof EventNPCs!=='undefined'){
          EventNPCs.clear(p);
          p.npcs=EventNPCs.spawnGroup(p,[{
            name:'红袖章分类督导员',look:'cleaner',role:'cleaner',ai:'chaser_guard',
            x:p.x+1.3*T,y:p.y+.6*T,indoor:false,
            disruptLines:['你把厨余和有害混一起了！！','站住！重新分类！']
          }]);
          p.tempNpc=true;
          EventNPCs.disrupt(p,'use');
        }
        for(const n of nearbyPeople(p.x,p.y,4.8*T))knockPerson(n,p,'快逃，督导员发飙了！',1.8);
        emitNews('trashWarden',spot);emitQuote('sorting');
        return true;
      }
      case 'newsVan':{
        p.cool=t+15;p.panicUntil=t+5;
        sound(p,'turn');addNoise(30,p.x,p.y);
        tell(p,'记者：导播快切画面！！快切！！','#ff6e82',18);
        if(typeof EventNPCs!=='undefined')EventNPCs.disrupt(p,'use');
        if(typeof npcMakeCrowd==='function')try{npcMakeCrowd(p.x,p.y,7.5*T,'event',1);}catch(_){}
        for(const u of nearbyPursuers(p.x,p.y,5*T))slowPursuer(u,2.4,'等等我在上电视！');
        emitNews('liveHijack',spot);emitQuote('broadcast');
        Casebook.event('downtownLive');
        return true;
      }
      case 'artPedestal':{
        p.cool=t+15;p.praiseUntil=t+4.5;
        sound(p,'click');addNoise(14,p.x,p.y);
        tell(p,'鉴赏家：太先锋了！这才是当代艺术！','#ffe285',17);
        if(typeof ring==='function')ring(p.x,p.y,'#ffe285',14,190,.55);
        for(const n of nearbyPeople(p.x,p.y,6.5*T))knockPerson(n,p,'大师之作！！',3.6);
        for(const c of nearbyCats(p.x,p.y,6*T))stunCat(c,4.0,'猫也看呆了…');
        for(const u of nearbyPursuers(p.x,p.y,6.5*T))slowPursuer(u,4.0,'这难道是当代艺术？');
        emitNews('modernArt',spot);emitQuote('artValue');
        Casebook.event('downtownArt');
        return true;
      }
      case 'insSign':{
        p.cool=t+14;p.brokenUntil=t+16;
        if(p.mesh?.good)p.mesh.good.visible=false;
        if(p.mesh?.bad)p.mesh.bad.visible=true;
        sound(p,'boom');addNoise(28,p.x,p.y);
        tell(p,'霓虹牌短路闪变：「绝不赔付」！','#ff5757',18);
        if(typeof burst==='function')burst(p.x,p.y,22,'#ffe457',145);
        for(const n of nearbyPeople(p.x,p.y,5.5*T))knockPerson(n,p,'他们居然说真话了！',2.4);
        for(const u of nearbyPursuers(p.x,p.y,5.5*T))slowPursuer(u,3.2,'招牌怎么说漏嘴了！');
        emitNews('insSignFlip',spot);
        return true;
      }
      case 'basketball':{
        p.cool=t+7;
        sound(p,'boing');addNoise(22,p.x,p.y);
        const targetActor=nearbyCats(p.x,p.y,9*T)[0]||nearbyPursuers(p.x,p.y,9*T)[0];
        const tx=targetActor?targetActor.x:p.x+Math.cos(rat.ang)*8*T;
        const ty=targetActor?targetActor.y:p.y+Math.sin(rat.ang)*8*T;
        const shot=makeModel('飞驰篮球',(box,cyl,sph)=>{sph(0xe86f24,0,.22,0,.24,.24,.24);});
        addFX(shot,.75,(m,u)=>{
          const bx=(p.x+(tx-p.x)*u)/T,bz=(p.y+(ty-p.y)*u)/T;
          m.position.set(bx,(p.baseY||0)+.25+Math.sin(u*P)*2.6,bz);
          m.rotation.x=u*18;
        });
        if(targetActor){
          if(G.cats.includes(targetActor))stunCat(targetActor,3.4,'被鼠鼠暴扣砸晕！');
          else slowPursuer(targetActor,3.4,'好球！脸接三分球！');
          tell(p,'好球！！这鼠比我会打！！','#ff9c42',18);
          emitNews('ratDunk',spot);
          Casebook.event('banyanDunk');
        }else{
          tell(p,'空心三分刷网！球友齐声喝彩！','#ff9c42',16);
        }
        return true;
      }
      case 'flourSack':{
        p.cool=t+15;p.burstUntil=t+5;
        sound(p,'poof');addNoise(24,p.x,p.y);
        tell(p,'面粉白雾大爆炸！全员变白面幽灵！','#ffffff',18);
        if(typeof burst==='function')burst(p.x,p.y,30,'#ffffff',165);
        if(typeof ring==='function')ring(p.x,p.y,'#ffffff',16,210,.6);
        dropFood(p.x+28,p.y+28,'rice');
        for(const n of nearbyPeople(p.x,p.y,5.2*T))knockPerson(n,p,'咳咳！看不见路了！',3.6);
        for(const c of nearbyCats(p.x,p.y,5.2*T))stunCat(c,4.0,'变白猫了！咳咳！');
        for(const u of nearbyPursuers(p.x,p.y,5.2*T))slowPursuer(u,4.0,'满脸都是面粉！');
        emitNews('flourBoom',spot);
        Casebook.event('banyanFlour');
        return true;
      }
      case 'hedgeMaze':{
        p.cool=t+12;
        sound(p,'turn');addNoise(26,p.x,p.y);
        tell(p,'假声口哨骗追兵撞树篱！顺手啃大奶酪！','#ffe066',16);
        rat.gut=Math.min(CFG.gutMax,(rat.gut||0)+28);
        for(const c of nearbyCats(p.x,p.y,8*T))stunCat(c,3.5,'迷路撞树篱了！');
        for(const u of nearbyPursuers(p.x,p.y,8*T))slowPursuer(u,3.5,'口哨声从哪来的？');
        emitNews('mazeDecoy',spot);
        return true;
      }
      case 'dinoFossil':{
        p.cool=t+15;p.activeUntil=t+6;
        if(p.mesh?.monument)p.mesh.monument.visible=true;
        sound(p,'click');addNoise(16,p.x,p.y);
        tell(p,'新发现：白垩纪巨鼠化石！！专家掏出放大镜！','#ffe285',18);
        if(typeof ring==='function')ring(p.x,p.y,'#ffe285',14,190,.55);
        for(const n of nearbyPeople(p.x,p.y,6.5*T))knockPerson(n,p,'太珍贵了快拍照！',3.4);
        for(const u of nearbyPursuers(p.x,p.y,6.5*T))slowPursuer(u,3.8,'这是文物不能碰！');
        emitNews('dinoFossil',spot);emitQuote('fossil');
        Casebook.event('mirrorFossil');
        return true;
      }
      case 'hospitalBed':{
        p.cool=t+11;
        sound(p,'whoosh');addNoise(26,p.x,p.y);
        tell(p,'空推床自动接诊！！直达急诊科！','#87e4ff',18);
        const dir=rat.ang;
        let maxD=12,hitWall=false;
        for(let s=1.0;s<=12;s+=.75){
          if(!openSpot(p.x+Math.cos(dir)*s*T,p.y+Math.sin(dir)*s*T,14)){maxD=Math.max(1.2,s-.5);hitWall=true;break;}
        }
        const flying=makeModel('暴走推床',(box,cyl)=>{box(0xdbe8f0,0,.65,0,1.95,.18,.88);box(0xffffff,-.68,.8,0,.42,.12,.72);});
        addFX(flying,1.4,(m,u)=>{m.position.set(p.x/T+Math.cos(dir)*maxD*Math.min(1,u*1.25),p.baseY||0,p.y/T+Math.sin(dir)*maxD*Math.min(1,u*1.25));m.rotation.y=-dir;});
        let hitTarget=false;
        for(let s=1.5;s<=maxD;s+=2.2){
          const hx=p.x+Math.cos(dir)*s*T,hy=p.y+Math.sin(dir)*s*T;
          for(const n of nearbyPeople(hx,hy,2*T))knockPerson(n,{x:hx,y:hy},'我没挂号啊！！',2.8);
          for(const c of nearbyCats(hx,hy,2.2*T)){stunCat(c,3.6,'顺路送去宠物急诊！');hitTarget=true;}
          for(const u of nearbyPursuers(hx,hy,2.2*T)){slowPursuer(u,3.6,'躺平直达急诊科！');hitTarget=true;}
        }
        districtImpact(p,p.x+Math.cos(dir)*maxD*T,p.y+Math.sin(dir)*maxD*T,{r:1.9,amount:8,glass:true,crashCars:true,shake:.32,label:'暴走医院推床撞毁'});
        emitNews('hospitalBed',spot);
        if(hitTarget)Casebook.event('mirrorTrick');
        return true;
      }
      case 'lakeFountain':{
        p.cool=t+14;p.sprayUntil=t+7;
        if(p.mesh?.jets)p.mesh.jets.visible=true;
        sound(p,'splash');addNoise(28,p.x,p.y);
        tell(p,'音乐喷泉水压 MAX！冲天彩虹炮！','#7fe2ff',18);
        if(typeof ring==='function')ring(p.x,p.y,'#7fe2ff',18,220,.65);
        const cats=nearbyCats(p.x,p.y,5.5*T);
        const pur=nearbyPursuers(p.x,p.y,5.5*T);
        for(const c of cats)stunCat(c,3.8,'被喷泉顶上天了！');
        for(const u of pur)slowPursuer(u,4.0,u.role==='dog'?'气味全冲没了！':'全身湿透！');
        for(const n of nearbyPeople(p.x,p.y,5.5*T))knockPerson(n,p,'喷泉暴走啦！',2.6);
        emitNews('lakeFountain',spot);
        if(cats.length||pur.length)Casebook.event('mirrorTrick');
        return true;
      }
      case 'quietBoard':{
        p.cool=t+14;p.alarmUntil=t+5;
        if(p.mesh?.calm)p.mesh.calm.visible=false;
        if(p.mesh?.loud)p.mesh.loud.visible=true;
        sound(p,'boom');addNoise(45,p.x,p.y);
        tell(p,'999 dB 广播：「请——保——持——安——静——！！！」','#ff5757',18);
        if(typeof ring==='function')ring(p.x,p.y,'#ff4d4d',16,240,.6);
        for(const n of nearbyPeople(p.x,p.y,6.5*T))knockPerson(n,p,'耳朵要震聋了！！',3.2);
        for(const c of nearbyCats(p.x,p.y,6.5*T))stunCat(c,3.6,'广播比鼠还吵！');
        for(const u of nearbyPursuers(p.x,p.y,6.5*T))slowPursuer(u,3.6,'别喊保持安静了！');
        emitNews('quietAlarm',spot);
        return true;
      }
      case 'conveyorBelt':{
        p.cool=t+11;
        sound(p,'whoosh');addNoise(24,p.x,p.y);
        tell(p,'传送带 MAX 逆向狂飙！加急发往外海！','#ffb831',18);
        // 顺势给主角一段弹射加速
        rat.vx=Math.cos(rat.ang)*320;rat.vy=Math.sin(rat.ang)*320;
        const cats=nearbyCats(p.x,p.y,4.8*T);
        const pur=nearbyPursuers(p.x,p.y,4.8*T);
        for(const c of cats)stunCat(c,3.8,'贴上加急发往外海标签！');
        for(const u of pur)slowPursuer(u,3.8,'别给我贴快递单！');
        for(const n of nearbyPeople(p.x,p.y,4.5*T))knockPerson(n,p,'货物全倒流了！',2.6);
        emitNews('conveyorRush',spot);
        if(cats.length||pur.length)Casebook.event('indDevice');
        return true;
      }
      case 'magnetCrane':{
        p.cool=t+14;p.activeUntil=t+3.6;
        sound(p,'boom');addNoise(30,p.x,p.y);
        tell(p,'工业电磁大吸盘通电！！金属全起飞！','#ffdf4f',18);
        if(typeof ring==='function')ring(p.x,p.y,'#ffdf4f',18,210,.55);
        const cats=nearbyCats(p.x,p.y,5.2*T);
        const pur=nearbyPursuers(p.x,p.y,5.5*T);
        for(const c of cats)stunCat(c,3.6,'被铁桶砸晕了！');
        for(const u of pur)slowPursuer(u,4.2,'装备被吸上天啦！！');
        for(const n of nearbyPeople(p.x,p.y,5.2*T))knockPerson(n,p,'钥匙手机全飞了！',2.6);
        emitNews('magnetLift',spot);
        if(cats.length||pur.length)Casebook.event('indDevice');
        return true;
      }
      case 'cryoValve':{
        p.cool=t+14;
        sound(p,'splash');addNoise(24,p.x,p.y);
        tell(p,'冷库急冻液氮喷发！！5 米全冻成滑冰场！','#a8ecff',18);
        if(typeof burst==='function')burst(p.x,p.y,28,'#c8f4ff',155);
        if(typeof ring==='function')ring(p.x,p.y,'#9be7ff',14,205,.65);
        dropFood(p.x+28,p.y+22,'ice');dropFood(p.x-28,p.y-22,'ice');
        for(const n of nearbyPeople(p.x,p.y,5.2*T))knockPerson(n,p,'好滑！脚冻住了！',3.4);
        for(const c of nearbyCats(p.x,p.y,5.2*T))stunCat(c,4.0,'冻成滑冰冰雕！');
        for(const u of nearbyPursuers(p.x,p.y,5.2*T))slowPursuer(u,4.0,'鞋底结冰啦！');
        emitNews('cryoFreeze',spot);
        Casebook.event('indCryo');
        return true;
      }
      case 'wetConcrete':{
        p.cool=t+20;p.signed=true;
        if(p.mesh?.statue)p.mesh.statue.visible=true;
        sound(p,'splat');addNoise(20,p.x,p.y);
        tell(p,'工头崩溃：我刚拿抹子抹了两个小时！！','#ffd27d',18);
        for(const n of nearbyPeople(p.x,p.y,6.5*T))knockPerson(n,p,'我的平整水泥面！！',3.0);
        emitNews('wetConcrete',spot);emitQuote('concrete');
        return true;
      }
      case 'portaPotty':{
        p.cool=t+16;p.tippedUntil=t+12;
        sound(p,'crash');addNoise(32,p.x,p.y);
        tell(p,'蓝色移动厕所翻车！工友提着裤子狂奔！','#52b8ff',18);
        if(typeof EventNPCs!=='undefined'){
          EventNPCs.clear(p);
          p.npcs=EventNPCs.spawnGroup(p,[{
            name:'提裤工友',look:'mover',ai:'fleeing_scammer',
            x:p.x+1.0*T,y:p.y+.3*T,indoor:false,
            disruptLines:['里面有人啊！！别拍！！']
          }]);
          p.tempNpc=true;
          EventNPCs.disrupt(p,'use');
        }
        for(const n of nearbyPeople(p.x,p.y,5.5*T))knockPerson(n,p,'里面有人啊！！',2.8);
        for(const c of nearbyCats(p.x,p.y,5.5*T))stunCat(c,3.2,'被厕所门拍飞！');
        emitNews('portaPotty',spot);
        return true;
      }
      case 'towerCraneCtrl':{
        p.cool=t+16;
        addNoise(36,p.x,p.y);
        tell(p,'24 米塔吊 360° 狂甩水泥袋砸毁沿边设施！！','#ffae4c',18);
        if(typeof burst==='function')burst(p.x,p.y,30,'#e8e4d8',175);
        districtImpact(p,p.x,p.y,{r:2.6,amount:14,blast:true,crashCars:true,shake:.55,col:'#e8e4d8',scatter:'stone',label:'塔吊水泥袋坠落砸毁'});
        dropFood(p.x+35,p.y+25,'rice');dropFood(p.x-35,p.y-25,'cheese');
        for(let i=0;i<8;i++){
          const hat=makeModel('飞天安全帽',(box,cyl,sph)=>{sph(0xf5ae29,0,0,0,.2,.14,.2);});
          const a=i/8*TAU2;
          addFX(hat,2.2,(m,u)=>{m.position.set(p.x/T+Math.cos(a)*6.5*u,(p.baseY||0)+Math.max(.12,5.5*(1-u*u)),p.y/T+Math.sin(a)*6.5*u);});
        }
        for(const c of nearbyCats(p.x,p.y,9*T))stunCat(c,3.8,'被安全帽砸晕！');
        for(const u of nearbyPursuers(p.x,p.y,9*T))slowPursuer(u,3.8,'高空坠安全帽！');
        emitNews('craneSwing',spot);
        return true;
      }
      case 'siteMegaphone':{
        p.cool=t+14;
        sound(p,'boom');addNoise(40,p.x,p.y);
        tell(p,'大喇叭：「紧急通知！甲方来查安全帽了！！」','#ffe159',18);
        if(typeof ring==='function')ring(p.x,p.y,'#ffe159',16,240,.6);
        for(const n of nearbyPeople(p.x,p.y,11*T))knockPerson(n,p,'快戴安全帽！甲方来了！',3.4);
        for(const u of nearbyPursuers(p.x,p.y,9*T))slowPursuer(u,3.2,'我也得捂好脑袋！');
        emitNews('siteAlarm',spot);
        return true;
      }
      case 'fishTank':{
        p.cool=t+16;p.spillUntil=t+6;
        sound(p,'splash');addNoise(28,p.x,p.y);
        tell(p,'活鱼缸大解放！海水+活鱼滑道启动！','#52d4ff',18);
        if(typeof ring==='function')ring(p.x,p.y,'#52d4ff',16,225,.65);
        for(let i=0;i<10;i++){
          const f=makeModel('逃跑活鱼',(box,cyl,sph)=>{sph(i%2?0xff944d:0xdcf2ff,0,.12,0,.2,.1,.08);});
          const a=Math.random()*TAU2,d=1+Math.random()*5;
          addFX(f,3.6,(m,u)=>{m.position.set(p.x/T+Math.cos(a)*d*u,(p.baseY||0)+.12+Math.abs(Math.sin(u*18+i))*.42,p.y/T+Math.sin(a)*d*u);m.rotation.y=u*12;});
        }
        dropFood(p.x+30,p.y+24,'fish');dropFood(p.x-28,p.y-24,'fish');
        for(const n of nearbyPeople(p.x,p.y,5.6*T))knockPerson(n,p,'踩鱼比踩屎还滑！！',3.2);
        for(const c of nearbyCats(p.x,p.y,7.5*T))stunCat(c,4.5,'追鱼去啦不管鼠了！');
        for(const u of nearbyPursuers(p.x,p.y,5.6*T))slowPursuer(u,3.4,'满地都是活鱼！');
        emitNews('fishTankBreak',spot);
        Casebook.event('wfTank');
        return true;
      }
      case 'champagnePier':{
        p.cool=t+14;
        sound(p,'poof');addNoise(26,p.x,p.y);
        tell(p,'香槟泡沫喷射 8 米！橙色救生圈精准套猫！','#ffdf78',18);
        if(typeof burst==='function')burst(p.x,p.y,28,'#fff4c2',165);
        const dir=rat.ang;
        const buoy=makeModel('飞天救生圈',(box,cyl)=>{cyl(0xff6b2b,0,.2,0,.42,.14);});
        addFX(buoy,1.4,(m,u)=>{m.position.set(p.x/T+Math.cos(dir)*7*u,(p.baseY||0)+.3+Math.sin(u*P)*2.2,p.y/T+Math.sin(dir)*7*u);m.rotation.x=u*12;});
        const cats=nearbyCats(p.x,p.y,7*T);
        const pur=nearbyPursuers(p.x,p.y,7*T);
        for(const c of cats)stunCat(c,3.8,'脖子被救生圈套住啦！');
        for(const u of pur)slowPursuer(u,3.6,'全身都是香槟泡沫！');
        for(const n of nearbyPeople(p.x,p.y,6.5*T))knockPerson(n,p,'变泡沫雪人了！',2.8);
        emitNews('champagneSpray',spot);
        if(cats.length||pur.length)Casebook.event('wfHorn');
        return true;
      }
      case 'foghorn':{
        p.cool=t+15;
        sound(p,'boom');addNoise(50,p.x,p.y);
        tell(p,'远洋雾笛：「呜————————！！」全港猫炸毛起跳！','#ffcf59',19);
        if(typeof ring==='function')ring(p.x,p.y,'#ffcf59',20,280,.75);
        const cats=nearbyCats(p.x,p.y,10.5*T);
        const pur=nearbyPursuers(p.x,p.y,10*T);
        for(const c of cats)stunCat(c,4.2,'吓得垂直起跳炸毛！');
        for(const u of pur)slowPursuer(u,3.6,'谁拉的远洋货轮雾笛！');
        for(const n of nearbyPeople(p.x,p.y,10*T))knockPerson(n,p,'耳朵嗡嗡响！',2.6);
        emitNews('portFoghorn',spot);
        Casebook.event('wfHorn');
        return true;
      }
      case 'operaGong':{
        p.cool=t+14;p.ringUntil=t+3.5;
        sound(p,'boom');addNoise(44,p.x,p.y);
        tell(p,'哐————！！！台下戏迷全体起立喊好！','#ffd84d',19);
        if(typeof ring==='function')ring(p.x,p.y,'#ffd84d',18,240,.65);
        for(const n of nearbyPeople(p.x,p.y,8*T))knockPerson(n,p,'好一段鼠大侠翻跟头！！',2.8);
        for(const c of nearbyCats(p.x,p.y,8*T))stunCat(c,4.0,'锣声震得猫转圈！');
        for(const u of nearbyPursuers(p.x,p.y,8*T))slowPursuer(u,3.4,'这戏台锣太响了！');
        emitNews('operaGong',spot);
        Casebook.event('villageGong');
        return true;
      }
      case 'saltPile':{
        p.cool=t+15;p.slideUntil=t+5;
        sound(p,'splash');addNoise(26,p.x,p.y);
        tell(p,'雪白盐山雪崩 6 米！腌成咸追兵！','#ffffff',18);
        if(typeof burst==='function')burst(p.x,p.y,28,'#ffffff',165);
        if(typeof ring==='function')ring(p.x,p.y,'#f0f4fa',16,220,.65);
        const cats=nearbyCats(p.x,p.y,6.2*T);
        const pur=nearbyPursuers(p.x,p.y,6.2*T);
        for(const c of cats)stunCat(c,4.0,'猫被埋进盐堆里！');
        for(const u of pur)slowPursuer(u,4.0,'鞋子全灌满海盐了！');
        for(const n of nearbyPeople(p.x,p.y,6.2*T))knockPerson(n,p,'海盐雪崩啦！',2.8);
        emitNews('saltAvalanche',spot);
        if(cats.length||pur.length)Casebook.event('villageTrap');
        return true;
      }
      case 'fishNetTrap':{
        p.cool=t+14;p.trapUntil=t+4.5;
        if(p.mesh?.bag)p.mesh.bag.visible=true;
        sound(p,'whoosh');addNoise(24,p.x,p.y);
        tell(p,'大渔网嗖地收口！打包吊成海鲜网兜！','#e8c27a',18);
        const cats=nearbyCats(p.x,p.y,4.6*T);
        const pur=nearbyPursuers(p.x,p.y,4.6*T);
        for(const c of cats)stunCat(c,4.2,'被打包成海鲜网兜猫！');
        for(const u of pur)slowPursuer(u,4.2,'谁把我兜进渔网了！！');
        for(const n of nearbyPeople(p.x,p.y,4.6*T))knockPerson(n,p,'渔网收口啦！',2.8);
        emitNews('fishNetTrap',spot);
        if(cats.length||pur.length)Casebook.event('villageTrap');
        return true;
      }
      case 'birdStation':{
        p.cool=t+15;p.activeUntil=t+5.5;
        if(p.mesh?.badge)p.mesh.badge.visible=true;
        sound(p,'turn');addNoise(22,p.x,p.y);
        tell(p,'观鸟站广播：「国家一级保护神秘水鼠！禁止抓捕！」','#ffe27a',18);
        if(typeof ring==='function')ring(p.x,p.y,'#ffe27a',16,230,.65);
        for(const n of nearbyPeople(p.x,p.y,7.5*T))knockPerson(n,p,'快给保护动物让路！',3.6);
        for(const c of nearbyCats(p.x,p.y,7.5*T))stunCat(c,4.2,'白鹭起飞看呆了！');
        for(const u of nearbyPursuers(p.x,p.y,8*T))slowPursuer(u,4.5,'敬礼！保护动物不能抓！');
        emitNews('protectedRat',spot);
        Casebook.event('capeBird');
        return true;
      }
      case 'waveTank':{
        p.cool=t+14;p.waveUntil=t+4.5;
        if(p.mesh?.wave)p.mesh.wave.visible=true;
        sound(p,'splash');addNoise(32,p.x,p.y);
        tell(p,'十级台风模拟启动！！滔天巨浪冲出 7 米！','#52d4ff',18);
        if(typeof burst==='function')burst(p.x,p.y,30,'#7fe2ff',175);
        if(typeof ring==='function')ring(p.x,p.y,'#52d4ff',18,255,.7);
        for(const n of nearbyPeople(p.x,p.y,7.2*T))knockPerson(n,p,'科研巨浪把鞋冲走了！',3.2);
        for(const c of nearbyCats(p.x,p.y,7.2*T))stunCat(c,4.0,'台风冲走啦！');
        for(const u of nearbyPursuers(p.x,p.y,7.2*T))slowPursuer(u,4.0,'十级大浪挡不住！');
        emitNews('typhoonWave',spot);
        Casebook.event('capeWave');
        return true;
      }
      case 'reedBounce':{
        p.cool=t+8;p.bounceUntil=t+1.4;
        sound(p,'boing');addNoise(18,p.x,p.y);
        tell(p,'弹簧芦苇荡超级起跳！！飞跃 9 米！','#8ee878',18);
        rat.vx=Math.cos(rat.ang)*340;rat.vy=Math.sin(rat.ang)*340;
        for(const c of nearbyCats(p.x,p.y,4.4*T))stunCat(c,3.4,'被芦苇弹成抛物线！');
        for(const u of nearbyPursuers(p.x,p.y,4.4*T))slowPursuer(u,3.0,'追进芦苇荡弹飞了！');
        emitNews('reedBounce',spot);
        return true;
      }
      case 'morseKey':{
        p.cool=t+15;p.flashUntil=t+5.5;
        if(p.mesh?.beam)p.mesh.beam.visible=true;
        sound(p,'turn');addNoise(36,p.x,p.y);
        tell(p,'灯塔广播：「SOS！本岛被 15cm 生物占领！速送十吨奶酪！」','#ffe46b',18);
        if(typeof ring==='function')ring(p.x,p.y,'#ffe46b',18,260,.7);
        for(const n of nearbyPeople(p.x,p.y,9*T))knockPerson(n,p,'十吨奶酪什么鬼电报？！',3.2);
        for(const c of nearbyCats(p.x,p.y,9*T))stunCat(c,4.0,'被灯塔爆闪晃懵了！');
        for(const u of nearbyPursuers(p.x,p.y,9.5*T))slowPursuer(u,4.0,'总部问灯塔是不是坏了…');
        emitNews('morseSOS',spot);emitQuote('maritime');
        Casebook.event('strandMorse');
        return true;
      }
      case 'vinylDeck':{
        p.cool=t+12;p.turboUntil=t+4.5;
        sound(p,'boing');addNoise(30,p.x,p.y);
        tell(p,'780 转鬼畜搓碟启动！！离心甩飞！','#ff6ec7',18);
        if(typeof ring==='function')ring(p.x,p.y,'#ff6ec7',14,205,.55);
        const cats=nearbyCats(p.x,p.y,4.8*T);
        const pur=nearbyPursuers(p.x,p.y,4.8*T);
        for(const c of cats)stunCat(c,4.2,'被 780 转黑胶甩飞转圈！');
        for(const u of pur)slowPursuer(u,4.0,'DJ 别搓碟啦头好晕！');
        for(const n of nearbyPeople(p.x,p.y,4.8*T))knockPerson(n,p,'这黑胶转速超标了！',2.8);
        emitNews('vinylSpin',spot);
        if(cats.length||pur.length)Casebook.event('strandVinyl');
        return true;
      }
      case 'sailWindmill':{
        p.cool=t+10;p.spinUntil=t+3.5;
        sound(p,'whoosh');addNoise(24,p.x,p.y);
        tell(p,'兜满海风滑翔 12 米！帆杆回弹抽飞追兵！','#6bd4ff',18);
        rat.vx=Math.cos(rat.ang)*380;rat.vy=Math.sin(rat.ang)*380;
        for(const c of nearbyCats(p.x,p.y,4.8*T))stunCat(c,3.6,'被回弹帆杆抽进花坛！');
        for(const u of nearbyPursuers(p.x,p.y,4.8*T))slowPursuer(u,3.6,'帆杆弹回来了！');
        emitNews('sailGlide',spot);
        return true;
      }
      case 'lifeboatSled':{
        p.cool=t+13;
        sound(p,'whoosh');addNoise(28,p.x,p.y);
        tell(p,'教学救生艇顺坡狂滑！一路撞毁沿街护栏把追兵铲进船里！','#ff7a3b',18);
        const dir=rat.ang;
        let maxD=10.5;
        for(let s=1.0;s<=10.5;s+=.75){
          if(!openSpot(p.x+Math.cos(dir)*s*T,p.y+Math.sin(dir)*s*T,16)){maxD=Math.max(1.2,s-.5);break;}
        }
        const sled=makeModel('狂滑救生艇',(box,cyl,sph)=>{sph(0xff6b2b,0,.35,0,.78,.32,1.35);});
        addFX(sled,1.4,(m,u)=>{m.position.set(p.x/T+Math.cos(dir)*maxD*Math.min(1,u*1.25),p.baseY||0,p.y/T+Math.sin(dir)*maxD*Math.min(1,u*1.25));m.rotation.y=-dir;});
        for(let s=1.5;s<=maxD;s+=2.2){
          const hx=p.x+Math.cos(dir)*s*T,hy=p.y+Math.sin(dir)*s*T;
          for(const n of nearbyPeople(hx,hy,2.2*T))knockPerson(n,{x:hx,y:hy},'我怎么上船了？！',2.8);
          for(const c of nearbyCats(hx,hy,2.4*T))stunCat(c,3.8,'被铲进救生艇兜风！');
          for(const u of nearbyPursuers(hx,hy,2.4*T))slowPursuer(u,3.8,'快停船！晕船啦！');
        }
        districtImpact(p,p.x+Math.cos(dir)*maxD*T,p.y+Math.sin(dir)*maxD*T,{r:2.2,amount:11,crashCars:true,shake:.4,label:'失控救生艇撞毁路产'});
        emitNews('lifeboatSled',spot);
        Casebook.event('sailNorthTrick');
        return true;
      }
      case 'weatherBalloon':{
        p.cool=t+16;p.flyUntil=t+6.5;
        sound(p,'whoosh');addNoise(22,p.x,p.y);
        tell(p,'气象探空气球带着鼠鼠横幅升空！全场抬头看天！','#ffffff',18);
        dropFood(p.x+24,p.y+24,'cheese');dropFood(p.x-24,p.y+24,'milk');
        for(const n of nearbyPeople(p.x,p.y,9*T))knockPerson(n,p,'天上那气球画的什么玩意！',3.6);
        for(const c of nearbyCats(p.x,p.y,9*T))stunCat(c,4.5,'猫抬头盯着大气球看呆了！');
        for(const u of nearbyPursuers(p.x,p.y,9*T))slowPursuer(u,4.2,'气象球上怎么有横幅？');
        emitNews('weatherBalloon',spot);
        Casebook.event('sailNorthBalloon');
        return true;
      }
      case 'anglerBucket':{
        p.cool=t+15;p.tippedUntil=t+8;
        sound(p,'splash');addNoise(20,p.x,p.y);
        tell(p,'钓鱼佬崩溃：「我坐了六个小时就钓这一条！！」','#87e4ff',18);
        if(typeof EventNPCs!=='undefined')EventNPCs.disrupt(p,'use');
        dropFood(p.x+28,p.y+22,'fish');
        for(const n of nearbyPeople(p.x,p.y,5.5*T))knockPerson(n,p,'我的唯一小鱼啊！！',3.2);
        for(const c of nearbyCats(p.x,p.y,6.5*T))stunCat(c,3.8,'白嫖一条小鱼！');
        emitNews('anglerCry',spot);emitQuote('angler');
        Casebook.event('sailNorthTrick');
        return true;
      }
      case 'windTunnel':{
        p.cool=t+14;p.blastUntil=t+4.5;
        sound(p,'whoosh');addNoise(36,p.x,p.y);
        tell(p,'12 级飓风测风档启动！！8 米内全员变风筝倒飞！','#7fe2ff',18);
        if(typeof ring==='function')ring(p.x,p.y,'#7fe2ff',18,260,.7);
        for(const n of nearbyPeople(p.x,p.y,8.2*T))knockPerson(n,p,'头发鞋子全吹跑啦！！',3.4);
        for(const c of nearbyCats(p.x,p.y,8.2*T))stunCat(c,4.2,'被 12 级狂风吹成毛绒风筝！');
        for(const u of nearbyPursuers(p.x,p.y,8.5*T))slowPursuer(u,4.2,'风太大站不住脚！');
        emitNews('windTunnelBlast',spot);
        Casebook.event('sailCityWind');
        return true;
      }
      case 'conductor':{
        p.cool=t+13;p.playUntil=t+4.5;
        sound(p,'turn');addNoise(34,p.x,p.y);
        tell(p,'《命运交响曲》混搭鼠叫！全场被迫原地跳机械舞！','#ffe46b',18);
        const cats=nearbyCats(p.x,p.y,7.5*T);
        const pur=nearbyPursuers(p.x,p.y,7.5*T);
        for(const n of nearbyPeople(p.x,p.y,7.5*T))knockPerson(n,p,'身体不受控制跟着打拍子！',3.6);
        for(const c of cats)stunCat(c,4.0,'猫也被交响乐催眠打拍子！');
        for(const u of pur)slowPursuer(u,4.0,'动次打次停不下来！');
        emitNews('conductorMix',spot);
        if(cats.length||pur.length)Casebook.event('sailCityTrick');
        return true;
      }
      case 'cuckooClock':{
        p.cool=t+12;p.popUntil=t+3.2;
        if(p.mesh?.cuckoo)p.mesh.cuckoo.visible=true;
        sound(p,'boing');addNoise(28,p.x,p.y);
        tell(p,'布谷！布谷！巨大机械布谷鸟冲门撞飞！','#ff9c42',18);
        const cats=nearbyCats(p.x,p.y,5*T);
        const pur=nearbyPursuers(p.x,p.y,5*T);
        for(const c of cats)stunCat(c,4.0,'被巨大布谷鸟一头顶飞！');
        for(const u of pur)slowPursuer(u,3.8,'几点了被布谷鸟撞懵！');
        for(const n of nearbyPeople(p.x,p.y,5*T))knockPerson(n,p,'好大一只机械鸟！！',2.8);
        emitNews('cuckooBonk',spot);
        if(cats.length||pur.length)Casebook.event('sailCityTrick');
        return true;
      }
      case 'hazmatInflate':{
        p.cool=t+14;p.puffUntil=t+4.2;
        sound(p,'poof');addNoise(28,p.x,p.y);
        tell(p,'防化服膨胀成两米大黄球！值班员被撞飞滚动！','#ffe13b',18);
        if(typeof ring==='function')ring(p.x,p.y,'#ffe13b',16,225,.6);
        for(const n of nearbyPeople(p.x,p.y,6.5*T))knockPerson(n,p,'防化服成精啦！！',3.8);
        for(const c of nearbyCats(p.x,p.y,6.5*T))stunCat(c,4.0,'被大黄球压扁滚动！');
        for(const u of nearbyPursuers(p.x,p.y,6.5*T))slowPursuer(u,4.0,'滚开这只米其林大黄球！');
        emitNews('hazmatBall',spot);
        return true;
      }
      case 'glowMicrowave':{
        p.cool=t+18;
        sound(p,'click');addNoise(14,p.x,p.y);
        tell(p,'啃下核能级荧光奶酪！肚量 100% + 荧光配方！','#6bff4d',18);
        rat.gut=CFG.gutMax;
        if(typeof mixFood==='function')try{mixFood('glow');}catch(_){}
        dropFood(p.x+24,p.y+22,'glow');
        if(typeof burst==='function')burst(p.x,p.y,20,'#6bff4d',135);
        emitNews('glowCheese',spot);
        return true;
      }
    }
    return false;
  }

  // ---- 区域随机事件建造器（9 个事件：老城 3 / 骑楼 3 / 西关里 3） ----
  function buildEventMesh(id){
    const g=new THREE.Group();
    g.name='随机奇遇 · '+id;
    switch(id){
      case 'hygiene_award':{
        const cart=makeModel('红旗评比车',(box,cyl)=>{
          box(0xf0e9d8,0,.45,0,1.2,.62,.75);
          cyl(0x2a2f36,-.45,.16,.36,.16,.08,0,0,P/2);
          cyl(0x2a2f36,.45,.16,.36,.16,.08,0,0,P/2);
          cyl(0xd8d8d8,0,1.35,0,.04,1.6);
        });
        const redFlag=makeModel('流动红旗',(box)=>{box(0xd92929,.42,1.88,0,.84,.58,.05);box(0xffe159,.42,1.88,.03,.42,.22,.02);});
        const whiteFlag=makeModel('投降白旗',(box)=>{box(0xeeeeee,.42,1.72,0,.84,.58,.05);});
        whiteFlag.visible=false;
        g.cart=cart;g.redFlag=redFlag;g.whiteFlag=whiteFlag;
        g.add(cart,redFlag,whiteFlag);
        return g;
      }
      case 'steamer_stall':{
        const cart=makeModel('早点蒸笼车',(box,cyl)=>{
          box(0xb56f36,0,.48,0,1.35,.82,.82);
          cyl(0xe2c086,-.28,1.08,0,.28,.38);
          cyl(0xe2c086,.28,1.12,0,.28,.44);
          box(0xd9453b,0,1.88,-.34,1.35,.32,.08);
        });
        g.cart=cart;g.add(cart);
        return g;
      }
      case 'quilt_line':{
        const poles=makeModel('晾衣竿架',(box,cyl)=>{
          cyl(0x6d5846,-1.6,1.2,0,.05,2.4);
          cyl(0x6d5846,1.6,1.2,0,.05,2.4);
          box(0x8c7b6b,0,2.28,0,3.2,.04,.04);
        });
        const quilt=makeModel('大花被子',(box)=>{
          box(0xe6496b,0,1.62,0,1.45,1.22,.1);
          box(0xffe066,-.35,1.72,.06,.3,.3,.02);
          box(0x7be088,.32,1.42,.06,.32,.32,.02);
        });
        const fish=makeModel('晾晒咸鱼',(box)=>{box(0x9fb5c7,.95,1.9,0,.16,.48,.06);box(0x8aa2b5,1.22,1.92,0,.16,.44,.06);});
        g.quilt=quilt;g.fish=fish;g.add(poles,quilt,fish);
        return g;
      }
      case 'inflatable_cat':{
        const base=makeModel('鼓风机底座',(box,cyl)=>{box(0x2e3947,0,.26,0,.95,.52,.95);cyl(0xd9483b,0,.54,0,.45,.1);});
        const body=makeModel('充气招财猫',(box,cyl,sph)=>{
          cyl(0xffc93b,0,1.65,0,.72,2.4);
          sph(0xffc93b,0,3.05,0,.74,.68,.72);
          box(0xd93838,0,2.25,.66,.55,.26,.1);
          box(0xffc93b,-.92,2.4,0,.35,.95,.32,0,.25);
          box(0xffc93b,.92,2.65,0,.35,1.05,.32,0,-.3);
          box(0x222222,-.24,3.15,.68,.12,.12,.06);
          box(0x222222,.24,3.15,.68,.12,.12,.06);
        });
        g.body=body;g.add(base,body);
        return g;
      }
      case 'nightmarket_tasting':{
        const stall=makeModel('试吃辣椒摊',(box,cyl)=>{
          box(0xc93b3b,0,.48,0,1.8,.84,.82);
          box(0xffe178,0,.94,0,1.6,.08,.7);
          cyl(0xff4229,-.45,1.08,0,.2,.24);
          cyl(0xff6b29,.1,1.08,0,.2,.24);
          box(0x9e2929,0,2.15,0,2.0,.18,1.2);
        });
        g.add(stall);
        return g;
      }
      case 'street_busker':{
        const boom=makeModel('蓝牙大音箱',(box,cyl)=>{
          box(0x222833,0,.36,0,.85,.62,.42);
          cyl(0x52e0ff,-.22,.36,.22,.18,.04,0,0,P/2);
          cyl(0xff52b7,.22,.36,.22,.18,.04,0,0,P/2);
          cyl(0x3a2a1e,1.1,.08,.4,.26,.14); // 打赏帽
        });
        g.boom=boom;g.add(boom);
        return g;
      }
      case 'square_dance':{
        const trike=makeModel('广场舞音响车',(box,cyl)=>{
          box(0xd93838,0,.44,0,1.2,.62,.78);
          box(0x1f252e,0,.95,0,.78,.58,.52);
          cyl(0xffdf4f,0,.95,.28,.2,.05,0,0,P/2);
        });
        g.trike=trike;g.add(trike);
        return g;
      }
      case 'dog_leash_tangle':{
        const d1=makeModel('宠物狗A',(box,cyl,sph)=>{box(0xd9a159,0,.24,0,.28,.24,.56);sph(0xd9a159,0,.38,.3,.14,.14,.16);});
        const d2=makeModel('宠物狗B',(box,cyl,sph)=>{box(0x8c5d38,0,.24,0,.28,.24,.56);sph(0x8c5d38,0,.38,.3,.14,.14,.16);});
        d1.position.set(-.65,0,.85);d2.position.set(.65,0,-.85);
        const rope=makeModel('牵引绳',(box)=>{box(0xff4242,0,.48,0,2.4,.04,.04);});
        g.dogs=[d1,d2];g.rope=rope;
        g.add(d1,d2,rope);
        return g;
      }
      case 'matchmaking_corner':{
        g.umbrellas=[];
        const cols=[0xe85d75,0x499be6,0xf2a63b];
        for(let i=0;i<3;i++){
          const umb=makeModel('相亲伞_'+i,(box,cyl,sph)=>{
            cyl(0x555c66,0,.78,0,.04,1.56);
            sph(cols[i],0,1.58,0,.95,.32,.95);
            for(let j=-1;j<=1;j++)box(0xfffef8,j*.36,1.18,.48,.24,.32,.03);
          });
          umb.position.set((i-1)*1.7,0,(i%2)*.4);
          g.umbrellas.push(umb);g.add(umb);
        }
        return g;
      }
      case 'ribbon_cut':{
        const carpet=makeModel('剪彩红毯',(box,cyl)=>{
          box(0xc92838,0,.02,0,3.8,.04,1.4);
          cyl(0xffd24c,-1.7,.55,0,.07,1.1);
          cyl(0xffd24c,1.7,.55,0,.07,1.1);
        });
        const ribbon=makeModel('剪彩红绸',(box)=>{box(0xff384d,0,.92,0,3.4,.12,.04);});
        g.ribbon=ribbon;g.add(carpet,ribbon);
        return g;
      }
      case 'coffee_relay':{
        const tray=makeModel('冰美式外带架',(box,cyl)=>{
          box(0x8c5b32,0,.42,0,.92,.08,.56);
          cyl(0x4a5562,0,.21,0,.08,.42);
          for(let i=-1;i<=1;i++)cyl(0x3a2417,i*.26,.6,0,.07,.24);
        });
        g.tray=tray;g.add(tray);
        return g;
      }
      case 'soap_bubble':{
        const buckets=makeModel('擦窗泡泡桶',(box,cyl)=>{
          box(0x4b5968,0,.26,0,1.5,.52,.85);
          cyl(0x52c8ff,-.38,.66,0,.26,.46);
          cyl(0xff78c8,.38,.66,0,.26,.46);
        });
        const drone=makeModel('送餐无人机',(box,cyl)=>{
          box(0x2d3540,0,0,0,.62,.14,.62);
          cyl(0x9ceeff,-.34,.1,.34,.22,.03);
          cyl(0x9ceeff,.34,.1,.34,.22,.03);
          cyl(0x9ceeff,-.34,.1,-.34,.22,.03);
          cyl(0x9ceeff,.34,.1,-.34,.22,.03);
          box(0xffb831,0,-.24,0,.4,.26,.32);
        });
        drone.position.set(0,2.35,0);
        g.drone=drone;g.add(buckets,drone);
        return g;
      }
      case 'chess_disaster':{
        const table=makeModel('象棋石桌',(box,cyl)=>{
          cyl(0x969ba1,0,.38,0,.22,.76);
          box(0xd8d3c5,0,.78,0,1.15,.1,1.15);
          box(0x8c5c32,0,.85,0,.82,.03,.82);
        });
        g.table=table;g.add(table);
        return g;
      }
      case 'school_balloons':{
        const stand=makeModel('氦气瓶架',(box,cyl)=>{cyl(0x4b749f,0,.48,0,.16,.96);});
        const bunch=new THREE.Group();
        const cols=[0xff5964,0xffd24c,0x52c8ff,0x6bd46b,0xd46bff,0xff9642];
        for(let i=0;i<8;i++){
          const b=makeModel('氦气球_'+i,(box,cyl,sph)=>{sph(cols[i%cols.length],0,0,0,.22,.26,.22);});
          const a=i/8*TAU2;
          b.position.set(Math.cos(a)*.42,2.15+(i%3)*.25,Math.sin(a)*.42);
          bunch.add(b);
        }
        g.bunch=bunch;g.add(stand,bunch);
        return g;
      }
      case 'viaduct_top':{
        const top=makeModel('巨型大陀螺',(box,cyl)=>{
          cyl(0xe85a3b,0,.46,0,.44,.52);
          cyl(0xffd24c,0,.12,0,.16,.24);
          cyl(0x47b59e,0,.58,0,.46,.12);
        });
        g.top=top;g.add(top);
        return g;
      }
      case 'taichi_squad':{
        const boom=makeModel('太极收音机',(box,cyl)=>{
          box(0x5c3c24,0,.22,0,.56,.34,.24);
          cyl(0xffe178,-.14,.22,.13,.09,.03,0,0,P/2);
          cyl(0xffe178,.14,.22,.13,.09,.03,0,0,P/2);
        });
        g.boom=boom;g.add(boom);
        return g;
      }
      case 'lake_wedding':{
        const arch=makeModel('湖畔婚纱反光板架',(box,cyl)=>{
          cyl(0x4a5562,.4,.65,1.55,.04,1.3);
          cyl(0xffef9e,.4,1.15,1.55,.48,.05,0,0,P/2);
          box(0xf8f8ff,0,.04,0,1.6,.04,1.4);
        });
        g.arch=arch;g.add(arch);
        return g;
      }
      case 'goose_patrol':{
        g.geese=[];
        for(let i=0;i<4;i++){
          const goose=makeModel('公园大白鹅_'+i,(box,cyl,sph)=>{
            sph(0xfafaf5,0,.3,0,.18,.16,.28);
            cyl(0xfafaf5,0,.54,.2,.055,.32);
            sph(0xfafaf5,0,.72,.22,.08,.08,.09);
            box(0xff8c24,0,.71,.33,.06,.04,.12);
          });
          goose.position.set((i-1.5)*.9,0,(i%2)*.6);
          g.geese.push(goose);g.add(goose);
        }
        return g;
      }
      case 'forklift_drift':{
        const lift=makeModel('工业叉车',(box,cyl)=>{
          box(0xf5ae29,0,.62,0,1.25,.88,1.9);
          box(0x28323e,0,1.35,.2,1.1,.85,.95);
          box(0x555c66,-.34,.22,1.4,.12,.06,1.1);
          box(0x555c66,.34,.22,1.4,.12,.06,1.1);
          box(0xc99c62,0,.66,1.45,.95,.75,.95);
          box(0xb5864c,0,1.35,1.45,.85,.6,.85);
        });
        g.lift=lift;g.add(lift);
        return g;
      }
      case 'paint_spill':{
        const cart=makeModel('荧光油漆车',(box,cyl)=>{
          box(0x5a6570,0,.38,0,1.35,.16,.88);
          cyl(0xff4db8,-.38,.66,0,.22,.42);
          cyl(0x4dff88,0,.66,0,.22,.42);
          cyl(0xffe14d,.38,.66,0,.22,.42);
        });
        const pool=makeModel('荧光油漆池',(box,cyl)=>{
          cyl(0xff4db8,-.4,.02,.2,.85,.03);
          cyl(0x4dff88,.45,.02,-.2,.9,.03);
          cyl(0xffe14d,0,.025,.4,.75,.03);
        });
        pool.visible=false;
        g.cart=cart;g.pool=pool;g.add(cart,pool);
        return g;
      }
      case 'blindbox_qc':{
        const crate=makeModel('易碎盲盒大木箱',(box)=>{
          box(0xc99c62,0,.68,0,1.36,1.36,1.36);
          box(0xd93838,0,.68,.7,.72,.26,.04);
        });
        g.crate=crate;g.add(crate);
        return g;
      }
      case 'fish_escape':{
        const crates=makeModel('海鲜鱼筐堆',(box,cyl)=>{
          box(0x3482b8,-.6,.28,0,.85,.56,.75);
          box(0x3482b8,.6,.28,0,.85,.56,.75);
          box(0xcceeff,0,.58,0,1.7,.1,.62); // 碎冰
        });
        g.crates=crates;g.add(crates);
        return g;
      }
      case 'crab_auction':{
        const stage=makeModel('海鲜拍卖台',(box)=>{
          box(0x6e4427,0,.45,0,1.8,.9,1.1);
          box(0xd93838,0,.94,0,1.6,.08,.9);
        });
        const crab=makeModel('巨型帝王蟹',(box,cyl,sph)=>{
          sph(0xe84830,0,1.15,0,.44,.22,.36);
          box(0xff5a3d,-.58,1.25,.25,.35,.14,.14,0,.4);
          box(0xff5a3d,.58,1.25,.25,.35,.14,.14,0,-.4);
        });
        g.crab=crab;g.add(stage,crab);
        return g;
      }
      case 'seagull_raid':{
        const table=makeModel('海滨小吃桌',(box,cyl)=>{
          cyl(0x7c5a3c,0,.42,0,.14,.84);
          cyl(0xf2ead8,0,.86,0,.68,.08);
          box(0xffd24c,0,.96,0,.38,.12,.26);
        });
        g.gulls=[];
        for(let i=0;i<5;i++){
          const gull=makeArticulatedBird('gull');
          const a=i/5*TAU2;
          gull.position.set(Math.cos(a)*1.8,2.6+(i%2)*.4,Math.sin(a)*1.8);
          g.gulls.push(gull);g.add(gull);
        }
        g.add(table);
        return g;
      }
      case 'dried_fish':{
        const rack=makeModel('晒咸鱼竹架',(box,cyl)=>{
          cyl(0x8c7046,-1.4,1.0,0,.06,2.0);
          cyl(0x8c7046,1.4,1.0,0,.06,2.0);
          box(0x9e8254,0,1.9,0,2.8,.06,.06);
          for(let i=-2;i<=2;i++)box(0x9db8cc,i*.52,1.52,0,.18,.52,.06);
        });
        g.rack=rack;g.add(rack);
        return g;
      }
      case 'sandcastle_contest':{
        const castle=makeModel('冠军大沙堡',(box,cyl)=>{
          box(0xe6cf98,0,.45,0,2.0,.9,1.8);
          cyl(0xdcc286,-.85,.95,-.75,.34,1.4);
          cyl(0xdcc286,.85,.95,-.75,.34,1.4);
          cyl(0xdcc286,-.85,.95,.75,.34,1.4);
          cyl(0xdcc286,.85,.95,.75,.34,1.4);
          cyl(0xf0daaa,0,1.25,0,.46,1.6);
          box(0xd93838,.28,2.15,0,.52,.28,.04); // 冠军小旗
        });
        g.castle=castle;g.add(castle);
        return g;
      }
      case 'shrimp_paste':{
        const jars=makeModel('百年虾酱坛',(box,cyl)=>{
          for(let i=-1;i<=1;i++){
            cyl(0x7c3e26,i*.85,.45,0,.34,.9);
            cyl(0xd9593b,i*.85,.92,0,.28,.08);
          }
        });
        g.jars=jars;g.add(jars);
        return g;
      }
      case 'birdwatching_masters':{
        g.birds=[];
        for(let i=0;i<3;i++){
          const lens=makeModel('长焦大炮三脚架_'+i,(box,cyl)=>{
            cyl(0x1f252e,0,.96,.12,.11,.92,0,0,P/2);
            cyl(0x3a424d,0,.48,0,.04,.95);
          });
          lens.position.set((i-1)*1.15,0,-1.05);
          g.add(lens);
        }
        for(let i=0;i<3;i++){
          const egret=makeArticulatedBird('egret');
          egret.position.set((i-1)*1.15,0,1.65+(i%2)*.55);
          egret.rotation.y=P+(i-1)*.3;
          g.birds.push(egret);g.add(egret);
        }
        return g;
      }
      case 'wetland_sketch':{
        g.easels=[];
        for(let i=0;i<3;i++){
          const e=makeModel('水彩画架_'+i,(box,cyl)=>{
            cyl(0x8c5b32,-.28,.7,0,.04,1.45,0,.12);
            cyl(0x8c5b32,.28,.7,0,.04,1.45,0,-.12);
            box(0xfffef8,0,1.08,.05,.72,.58,.04);
            box([0x4da6ff,0x6bd46b,0xff78a8][i],0,1.08,.08,.52,.36,.02);
          });
          e.position.set((i-1)*1.35,0,0);
          g.easels.push(e);g.add(e);
        }
        return g;
      }
      case 'camping_mattress':{
        const tent=makeModel('亮黄露营帐篷',(box,cyl)=>{
          box(0xf5c83b,0,.62,-.9,2.1,1.24,1.8);
          box(0x283545,0,.48,.02,.9,.85,.04);
        });
        const mat=makeModel('充气大床垫',(box)=>{
          box(0x47b5ff,0,.18,1.15,1.8,.32,1.1);
          box(0xfff5d7,-.68,.38,1.15,.36,.12,.85);
        });
        g.tent=tent;g.mat=mat;g.add(tent,mat);
        return g;
      }
      case 'cliff_meditation':{
        const bowl=makeModel('疗愈铜颂钵',(box,cyl)=>{
          cyl(0xd9a73b,0,.22,0,.36,.24);
          cyl(0x8c5b32,.36,.26,0,.05,.38,0,.5);
        });
        g.add(bowl);
        return g;
      }
      case 'wig_escape':{
        const table=makeModel('海风红酒小桌',(box,cyl)=>{
          cyl(0x5c3c24,0,.42,0,.06,.84);
          cyl(0xf2ead8,0,.86,0,.38,.05);
          cyl(0x8c1d32,0,.98,0,.06,.2);
        });
        const wig=makeModel('金色大波浪假发',(box,cyl,sph)=>{
          sph(0xf5c542,0,0,0,.22,.16,.24);
          sph(0xe8b22e,-.18,-.08,-.04,.1,.14,.14);
          sph(0xe8b22e,.18,-.08,-.04,.1,.14,.14);
        });
        wig.position.set(0,1.26,0);
        g.wig=wig;g.add(table,wig);
        return g;
      }
      case 'tidal_selfie':{
        const sign=makeModel('涨潮警告牌',(box,cyl)=>{
          cyl(0x4a5562,0,.6,0,.05,1.2);
          box(0xffd24c,0,1.25,0,.78,.58,.06);
          box(0xd93838,0,1.25,.04,.38,.32,.02);
        });
        const wave=makeModel('四米望潮大浪',(box,cyl,sph)=>{
          sph(0x4bc2ff,0,1.6,0,2.8,1.8,.85);
          sph(0xeefaff,0,3.2,.3,2.5,.48,.62);
        });
        wave.visible=false;
        g.sign=sign;g.wave=wave;g.add(sign,wave);
        return g;
      }
      case 'rc_regatta':{
        g.boats=[];
        for(let i=0;i<3;i++){
          const boat=makeModel('遥控帆船_'+i,(box,cyl)=>{
            box([0xe84830,0x499be6,0xffd24c][i],0,.12,0,.36,.18,.95);
            cyl(0xffffff,0,.62,0,.025,1.0);
            box(0xfafaf6,0,.65,.12,.04,.75,.52);
          });
          boat.position.set((i-1)*1.1,0,1.25);
          g.boats.push(boat);g.add(boat);
        }
        return g;
      }
      case 'kindergarten_walk':{
        const flag=makeModel('春游引导小黄旗',(box,cyl)=>{
          cyl(0x525c66,-1.2,.85,0,.03,1.7);
          box(0xffe14d,-.9,1.55,0,.58,.36,.04);
        });
        g.flag=flag;g.add(flag);
        return g;
      }
      case 'windchime_alley':{
        const arch=makeModel('百串风铃廊',(box,cyl)=>{
          cyl(0x7c5838,-1.5,1.2,0,.08,2.4);
          cyl(0x7c5838,1.5,1.2,0,.08,2.4);
          box(0x8c6642,0,2.35,0,3.2,.12,.14);
        });
        g.chimes=[];
        for(let i=0;i<7;i++){
          const c=makeModel('玻璃风铃_'+i,(box,cyl)=>{
            cyl([0x6bd4ff,0xff99cc,0xffe46b,0x99f2b8][i%4],0,-.35,0,.11,.24);
            box(0xffffff,0,-.62,0,.08,.24,.02);
          });
          c.position.set((i-3)*.42,2.28,0);
          g.chimes.push(c);g.add(c);
        }
        g.add(arch);
        return g;
      }
      case 'symphony_tuba':{
        const tuba=makeModel('金色大号',(box,cyl)=>{
          cyl(0xf0bd3b,0,.55,0,.22,.7);
          cyl(0xffe178,0,1.25,.18,.52,.45,0,0,.4); // 巨大喇叭口
        });
        g.add(tuba);
        return g;
      }
      case 'robot_launch':{
        const stage=makeModel('科技发布会红毯',(box)=>{box(0x283545,0,.12,0,3.2,.24,2.0);box(0x52c8ff,0,.26,0,2.8,.04,1.6);});
        const bot=makeModel('防摔人形机器人',(box,cyl,sph)=>{
          box(0xeef4fa,0,1.15,0,.52,.72,.32);
          sph(0x283545,0,1.72,0,.22,.2,.22);
          box(0x52e0ff,0,1.72,.2,.32,.08,.04); // 激光雷达眼
          box(0xc8d2dc,-.16,.48,0,.14,.7,.16);
          box(0xc8d2dc,.16,.48,0,.14,.7,.16);
        });
        g.bot=bot;g.add(stage,bot);
        return g;
      }
      case 'art_heist_swap':{
        const frame=makeModel('金框百万名画',(box)=>{
          box(0xd9a73b,0,1.15,0,1.8,1.4,.12);
          box(0x4a7ab5,0,1.15,.07,1.55,1.15,.03);
        });
        const swap=makeModel('鼠屁股后现代画',(box,cyl,sph)=>{
          box(0xfff5d7,0,1.15,.09,1.55,1.15,.02);
          sph(0x8c7b6b,0,1.15,.12,.45,.38,.08);
          sph(0x6d391e,0,.85,.13,.16,.14,.06);
        });
        swap.visible=false;
        g.frame=frame;g.swap=swap;g.add(frame,swap);
        return g;
      }
      case 'zero_days_sign':{
        const board=makeModel('安全生产电子牌',(box)=>{
          box(0x283545,-1.1,1.0,0,.12,2.0,.14);
          box(0x283545,1.1,1.0,0,.12,2.0,.14);
          box(0x1b232d,0,1.65,0,2.5,.95,.18);
        });
        const ok=makeModel('3650天绿屏',(box)=>{box(0x36c78c,0,1.65,.11,2.25,.7,.04);box(0xffdf4f,0,1.65,.14,1.6,.22,.02);});
        const zero=makeModel('0000天红屏',(box)=>{box(0xe83b3b,0,1.65,.11,2.25,.7,.04);box(0xffffff,0,1.65,.14,1.6,.22,.02);});
        zero.visible=false;
        g.ok=ok;g.zero=zero;g.add(board,ok,zero);
        return g;
      }
      case 'geiger_panic':{
        const counter=makeModel('便携盖革计数器箱',(box)=>{
          box(0x283545,0,.35,0,.46,.32,.52);
          box(0xffdf3b,0,.54,0,.28,.08,.36);
        });
        const helmet=makeModel('防化头盔',(box,cyl,sph)=>{sph(0xffdf3b,0,1.22,0,.22,.18,.22);});
        g.helmet=helmet;g.add(counter,helmet);
        return g;
      }
      case 'delay_lunchbox':{
        const cart=makeModel('航空延误盒饭车',(box)=>{
          box(0xc8d2dc,0,.55,0,1.5,.9,.85);
          for(let i=-1;i<=1;i++)box(0xffe178,i*.42,1.12,0,.36,.18,.52);
        });
        g.cart=cart;g.add(cart);
        return g;
      }
      case 'vip_honor_guard':{
        const carpet=makeModel('游轮VIP红毯',(box)=>{box(0xc92838,0,.02,0,1.6,.04,4.2);});
        g.add(carpet);
        return g;
      }
    }
    return g;
  }

  const EVENT_POOL={
    oldtown:[
      {id:'hygiene_award',title:'居委会卫生流动红旗评比',label:'搞砸流动红旗评比',kinds:['plaza','pocketpark','courtyard'],
        spawnToast:'附近街头正在进行「卫生流动红旗评比」！'},
      {id:'steamer_stall',title:'老街早点蒸笼开锅',label:'顶翻早点蒸笼',kinds:['plaza','market','pocketpark'],
        spawnToast:'附近飘来包子香！「早点蒸笼车」开锅了'},
      {id:'quilt_line',title:'大爷晒被子 / 晾衣竿',label:'咬断晾衣竿绳',kinds:['courtyard','setbackgarden','pocketpark'],
        spawnToast:'巷口大爷刚晾出「大花被子与咸鱼」'}
    ],
    commercial:[
      {id:'inflatable_cat',title:'商铺开业充气招财猫',label:'咬破招财猫鼓风机',kinds:['plaza','market','nightmarket'],
        spawnToast:'前边商铺开业摆出「巨型充气招财猫」！'},
      {id:'nightmarket_tasting',title:'夜市免费试吃长龙',label:'掀翻夜市辣椒台',kinds:['nightmarket','market','tempmarket','plaza'],
        spawnToast:'夜市「免费试吃摊」正排着长队！'},
      {id:'street_busker',title:'骑楼霓虹街舞快闪',label:'把音箱切到鼠叫电音',kinds:['plaza','nightmarket','cafe'],
        spawnToast:'骑楼街口正举行「霓虹街舞快闪」围观中！'}
    ],
    'residential-west':[
      {id:'square_dance',title:'广场舞音响车巡演',label:'把音响拧到 2 倍速',kinds:['pocketpark','courtyard','playground'],
        spawnToast:'小区公园响起「广场舞音响车」！'},
      {id:'dog_leash_tangle',title:'遛狗公园牵引绳相逢',label:'从两狗之间穿插绕圈',kinds:['dogpark','pocketpark','courtyard'],
        spawnToast:'前边两位遛狗人正牵着狗狭路相逢！'},
      {id:'matchmaking_corner',title:'小区相亲角简历摊',label:'掀翻相亲角雨伞',kinds:['courtyard','pocketpark','setbackgarden'],
        spawnToast:'小区院里支起了「相亲角简历摊」！'}
    ],
    downtown:[
      {id:'ribbon_cut',title:'大厦盛大剪彩仪式',label:'冲刺咬断剪彩红绸',kinds:['plaza','art','cafe'],
        spawnToast:'前边写字楼门口正在举行「盛大剪彩仪式」！'},
      {id:'coffee_relay',title:'早高峰冰美式竞走团',label:'绊倒冰美式竞走团',kinds:['cafe','plaza','pocketpark'],
        spawnToast:'一队白领端着叠罗汉「冰美式」快步路过！'},
      {id:'soap_bubble',title:'擦窗泡泡桶与送餐无人机',label:'踢翻泡泡桶劫持无人机',kinds:['plaza','art','pocketpark'],
        spawnToast:'广场降下「擦窗泡泡桶」与悬停送餐无人机！'}
    ],
    'residential-mid':[
      {id:'chess_disaster',title:'大榕树下象棋残局',label:'掀翻大爷象棋残局',kinds:['pocketpark','courtyard','setbackgarden'],
        spawnToast:'大榕树下两位大爷正杀到「绝世象棋残局」！'},
      {id:'school_balloons',title:'放学校门口气球小贩',label:'咬断五彩氦气球绳',kinds:['pocketpark','courtyard','playground'],
        spawnToast:'前边街口出现举满「五彩氦气球」的小贩！'},
      {id:'viaduct_top',title:'立交桥下巨型大陀螺',label:'拨歪暴走大陀螺',kinds:['pocketpark','courtyard','basketball'],
        spawnToast:'附近广场大爷正猛抽一只「巨型大陀螺」！'}
    ],
    'civic-park':[
      {id:'taichi_squad',title:'湖畔大爷太极慢动作方阵',label:'冲散太极慢动作方阵',kinds:['plaza','pocketpark','fountain','art'],
        spawnToast:'镜湖步道旁出现「大爷太极慢动作方阵」！'},
      {id:'lake_wedding',title:'镜湖畔露天婚纱摄影组',label:'冲进湖畔婚纱照抢镜',kinds:['fountain','pocketpark','plaza'],
        spawnToast:'镜湖边正在拍「浪漫露天婚纱照」！'},
      {id:'goose_patrol',title:'镜湖霸道大白鹅巡逻队',label:'惹怒大白鹅去拧追兵',kinds:['pocketpark','plaza','fountain'],
        spawnToast:'湖边走来一队脾气暴躁的「大白鹅巡逻队」！'}
    ],
    industrial:[
      {id:'forklift_drift',title:'失控叉车倒车运货',label:'拔掉叉车液压插销',kinds:['loading','containeryard','openstorage','plaza'],
        spawnToast:'货场里一台「叉车」正顶着高叠纸箱倒车！'},
      {id:'paint_spill',title:'荧光油漆桶推车',label:'踢翻荧光彩虹油漆桶',kinds:['openstorage','loading','plaza'],
        spawnToast:'施工队推着一车开盖「荧光油漆桶」路过！'},
      {id:'blindbox_qc',title:'电商巨型盲盒质检开箱',label:'咬断易碎盲盒打包带',kinds:['loading','plaza','containeryard'],
        spawnToast:'仓库外质检员正在开箱「易碎巨型盲盒」！'}
    ],
    waterfront:[
      {id:'fish_escape',title:'东埠鱼市活鱼筐卸货',label:'踢翻活鱼筐放鱼越狱',kinds:['market','plaza','dock','boardwalk','fishmarket'],
        spawnToast:'码头刚卸下三大筐活蹦乱跳的「东埠海鱼」！'},
      {id:'crab_auction',title:'海鲜拍卖会 · 帝王蟹起拍',label:'冲上台抢敲拍卖木槌',kinds:['plaza','market','courtyard','boardwalk'],
        spawnToast:'港湾集市正热闹举行「巨型帝王蟹拍卖会」！'},
      {id:'seagull_raid',title:'海滨贪吃海鸥编队',label:'吹响海鸥抢食总攻哨',kinds:['boardwalk','dock','plaza','pocketpark'],
        spawnToast:'头顶盘旋着一队眼神贼亮的「贪吃海鸥空军」！'}
    ],
    'cape-village':[
      {id:'dried_fish',title:'渔村晒咸鱼大阵',label:'推倒晒咸鱼竹架引猫',kinds:['courtyard','pocketpark','setbackgarden'],
        spawnToast:'巷口刚支起三排香气扑鼻的「晒咸鱼大阵」！'},
      {id:'sandcastle_contest',title:'沙滩冠军沙堡大赛',label:'拆平冠军沙堡或拉屎加冕',kinds:['pocketpark','playground','courtyard'],
        spawnToast:'前边空地正举行「年度冠军沙堡大赛」！'},
      {id:'shrimp_paste',title:'虾酱铺百年老坛开坛',label:'踢翻百年虾酱老坛',kinds:['courtyard','pocketpark','setbackgarden'],
        spawnToast:'渔村巷口刚揭开三口「百年老坛虾酱」！'}
    ],
    'cape-park':[
      {id:'birdwatching_masters',title:'湿地观鸟老法师长枪短炮团',label:'冲进长焦镜头抢白鹭C位',kinds:['pocketpark','plaza','fountain','art'],
        spawnToast:'芦湾湿地边架起一排长焦大炮，正在拍优雅的「白鹭群」！'},
      {id:'wetland_sketch',title:'湿地水彩写生美术班',label:'撞翻水彩画架印鼠掌名画',kinds:['plaza','pocketpark','art'],
        spawnToast:'湿地旁一排画架正举行「水彩风景写生课」！'},
      {id:'camping_mattress',title:'湿地露营帐篷与充气床垫',label:'拔掉充气床垫气阀当火箭',kinds:['pocketpark','playground','plaza'],
        spawnToast:'草坪上支起亮黄色露营帐篷与鼓鼓的「充气大床垫」！'}
    ],
    'cape-strand':[
      {id:'cliff_meditation',title:'悬崖海景“情绪疗愈”冥想班',label:'往颂钵里捣乱破功冥想班',kinds:['plaza','cafe','pocketpark','setbackgarden'],
        spawnToast:'海堤边 5 位白袍度假客正闭眼参加「情绪疗愈冥想班」！'},
      {id:'wig_escape',title:'风车巷妖风 · 优雅绅士护假发',label:'吓跳绅士放飞金色大波浪假发',kinds:['cafe','plaza','market','nightmarket'],
        spawnToast:'海风口一位端红酒的绅士正死命按着头上的「金色大波浪假发」！'},
      {id:'tidal_selfie',title:'礁石观潮 · 作死泰坦尼克打卡团',label:'踢倒警告牌触发 4 米望潮大浪',kinds:['plaza','nightmarket','cafe','pocketpark'],
        spawnToast:'海堤边几个游客正无视警告牌摆「泰坦尼克」等大浪拍照！'}
    ],
    'sail-north':[
      {id:'rc_regatta',title:'风帆湾遥控帆船锦标赛',label:'抢搓遥控器让帆船上岸追人',kinds:['pocketpark','courtyard','setbackgarden'],
        spawnToast:'风帆湾岸边几位戴船长帽的大叔正在激烈比拼「遥控帆船赛」！'},
      {id:'kindergarten_walk',title:'白鹭幼儿园自然观察课',label:'混进萌娃队伍假装惊喜萌宠',kinds:['playground','pocketpark','courtyard'],
        spawnToast:'一群戴小黄帽的「白鹭幼儿园萌娃」推着零食车路过！'},
      {id:'windchime_alley',title:'风铃巷百串风铃打卡廊',label:'猛摇主绳引爆百串风铃魔音',kinds:['courtyard','pocketpark','setbackgarden'],
        spawnToast:'前边巷口挂起了一整排叮当作响的「百串风铃廊」！'}
    ],
    'sail-city':[
      {id:'symphony_tuba',title:'东岛音乐厅户外交响乐团',label:'钻进大号喇叭口制造极低音破音',kinds:['plaza','art','cafe','pocketpark'],
        spawnToast:'广场草坪上燕尾服交响乐团正在优雅演奏！'},
      {id:'robot_launch',title:'“绝不跌倒”防摔机器人发布会',label:'糊住防摔机器人激光雷达',kinds:['plaza','art','market'],
        spawnToast:'前边会展广场正在举办「绝不跌倒机器人发布会」！'},
      {id:'art_heist_swap',title:'海风美术馆百万名画押运',label:'把百万名画调包成鼠屁股真迹',kinds:['art','plaza','cafe'],
        spawnToast:'两名白手套保安正小心抬着一幅「金框百万名画」路过！'}
    ],
    'sail-energy':[
      {id:'zero_days_sign',title:'安全生产 3650 天庆祝横幅',label:'把安全生产 3650 天清零成 0000',kinds:['plaza'],
        spawnToast:'核电站门口正在庆祝「安全生产 3650 天」！'},
      {id:'geiger_panic',title:'核电站辐射巡检盖革计数器',label:'贴近盖革计数器触发绿光爆表',kinds:['plaza'],
        spawnToast:'院内巡检员正举着「盖革计数器」沿墙检测辐射！'}
    ],
    'sail-quay':[
      {id:'delay_lunchbox',title:'航班延误五小时免费盒饭车',label:'撞翻航空免费盒饭车引发哄抢',kinds:['plaza','courtyard','market'],
        spawnToast:'广场排起长队领取「晚点五小时免费航空盒饭」！'},
      {id:'vip_honor_guard',title:'豪华游轮 VIP 红毯仪仗欢送队',label:'走上红毯冒充神秘 VIP 受敬礼',kinds:['plaza','boardwalk','dock','pocketpark'],
        spawnToast:'帆影汇滨海广场列起「豪华游轮 VIP 红毯仪仗队」！'}
    ]
  };

  // ---- 区域随机事件真实 EventNPCs 配置（所有登场人物统一接入 G.npcs + 专属 AI） ----
  const DISTRICT_EVENT_NPCS={
    hygiene_award:[
      {name:'居委卫生干事甲',look:'guard',ai:'boss_lecture',dx:-1.1,dz:.4,idleLines:['流动红旗评比严禁一点污渍！'],disruptLines:['一票否决！！流动红旗变白旗了！']},
      {name:'居委卫生干事乙',look:'worker',ai:'chaser_guard',dx:1.1,dz:-.4,idleLines:['记录评分表，非常整洁…'],disruptLines:['评比全毁了！抓老鼠！']}
    ],
    steamer_stall:[
      {name:'早点摊主',look:'vendor',ai:'pitchman',dx:0,dz:-.9,idleLines:['刚出锅的大肉包！排队别插队！'],disruptLines:['我的蒸笼！热包子滚满街了！']},
      {name:'排队街坊甲',look:'elder',ai:'queue_mob',dx:-1.3,dz:.4,idleLines:['给我来五个大肉包！'],disruptLines:['包子滚地上了快抢！']},
      {name:'排队街坊乙',look:'shopper',ai:'queue_mob',dx:-2.15,dz:.7,idleLines:['排二十分钟了终于开锅…'],disruptLines:['我的大肉包！！']},
      {name:'排队上班族',look:'worker',ai:'queue_mob',dx:-3.0,dz:.4,idleLines:['快点啊要赶地铁！'],disruptLines:['早饭泡汤了！']}
    ],
    quilt_line:[
      {name:'晒被大爷',look:'elder',ai:'elder_echo',dx:-1.8,dz:.6,idleLines:['太阳真好，被子和咸鱼一起晒！'],disruptLines:['谁剪断我晾衣绳？！我的咸鱼！']}
    ],
    nightmarket_tasting:[
      {name:'辣椒试吃摊主',look:'vendor',ai:'pitchman',dx:0,dz:-.9,idleLines:['免费试吃特辣辣椒酱！'],disruptLines:['辣椒面全扬起来了！咳咳！']},
      {name:'夜市试吃客甲',look:'shopper',ai:'queue_mob',dx:-1.2,dz:1.25,idleLines:['免费的先尝两勺！'],disruptLines:['阿嚏！！好辣呛眼睛！']},
      {name:'夜市试吃客乙',look:'influencer',ai:'queue_mob',dx:-.1,dz:1.45,idleLines:['打卡夜市免费试吃！'],disruptLines:['妆全哭花了！！']},
      {name:'夜市试吃客丙',look:'worker',ai:'queue_mob',dx:1.0,dz:1.25,idleLines:['再来一口！'],disruptLines:['救命好辣！']}
    ],
    street_busker:[
      {name:'骑楼街舞艺人',look:'artist',ai:'performer',dx:0,dz:1.0,idleLines:['动次打次！喜欢的朋友点个赞！'],disruptLines:['谁把我音箱切成了鼠叫电音？！']},
      {name:'围观市民甲',look:'influencer',ai:'photographer',dx:1.8,dz:1.5,idleLines:['拍个短视频发朋友圈！'],disruptLines:['这鬼畜电音居然有点上头！']},
      {name:'围观市民乙',look:'shopper',ai:'queue_mob',dx:-1.8,dz:1.5,idleLines:['跳得不错！'],disruptLines:['哈哈哈哈太有才了！']},
      {name:'围观市民丙',look:'worker',ai:'queue_mob',dx:.4,dz:2.4,idleLines:['打赏两块钱！'],disruptLines:['全员鬼畜摇摆停不下来！']}
    ],
    square_dance:[
      {name:'广场舞领舞大妈',look:'shopper',ai:'performer',dx:0,dz:1.65,idleLines:['一二三四！跟上鼓点！'],disruptLines:['音响怎么二倍速了？！转晕啦！']},
      {name:'广场舞大妈甲',look:'elder',ai:'performer',dx:-1.2,dz:2.1,idleLines:['最炫民族风！'],disruptLines:['腿跟不上了啊！！']},
      {name:'广场舞大妈乙',look:'shopper',ai:'performer',dx:1.2,dz:2.1,idleLines:['动作整齐点！'],disruptLines:['全员陀螺模式启动！']},
      {name:'广场舞大妈丙',look:'elder',ai:'performer',dx:2.2,dz:1.7,idleLines:['锻炼身体好！'],disruptLines:['谁把倍速键拧爆了！']}
    ],
    dog_leash_tangle:[
      {name:'遛狗人甲',look:'worker',ai:'protester',dx:-1.4,dz:0,idleLines:['宝贝慢点走，别和那只狗打架！'],disruptLines:['别绕了！牵引绳勒成麻花了！']},
      {name:'遛狗人乙',look:'shopper',ai:'fleeing_scammer',dx:1.4,dz:0,idleLines:['我家狗很乖的不咬人！'],disruptLines:['你的狗把我们全捆一块了！']}
    ],
    matchmaking_corner:[
      {name:'相亲角大妈',look:'elder',ai:'elder_echo',dx:-1.6,dz:1.1,idleLines:['985本科有房无贷，欢迎了解！'],disruptLines:['我的有房无贷简历飞上天啦！']},
      {name:'相亲角大爷',look:'elder',ai:'elder_echo',dx:1.6,dz:1.1,idleLines:['条件必须门当户对！'],disruptLines:['快帮我捡简历！那张带房产证复印件！']}
    ],
    ribbon_cut:[
      {name:'剪彩总裁',look:'boss',ai:'boss_lecture',dx:0,dz:-.75,idleLines:['今天是集团载入史册的盛大剪彩！'],disruptLines:['剪彩红绸被老鼠咬断了？！']},
      {name:'剪彩副总',look:'boss',ai:'boss_lecture',dx:-1.2,dz:-.75,idleLines:['请各位举起金剪刀！'],disruptLines:['别拍了！快把老鼠赶走！']},
      {name:'公关摄影师',look:'reporter',ai:'photographer',dx:1.2,dz:1.3,idleLines:['各位领导看镜头！'],disruptLines:['突发！老鼠抢先完成剪彩！']}
    ],
    coffee_relay:[
      {name:'冰美式白领甲',look:'worker',ai:'queue_mob',dx:-1.4,dz:0,idleLines:['早会还有三分钟，冰美式稳住！'],disruptLines:['我的冰美式全洒白衬衫上了！']},
      {name:'冰美式白领乙',look:'programmer',ai:'queue_mob',dx:0,dz:.35,idleLines:['续命咖啡千万别洒！'],disruptLines:['连环扑街！团灭了！']},
      {name:'冰美式白领丙',look:'worker',ai:'queue_mob',dx:1.4,dz:0,idleLines:['快步竞走冲进电梯！'],disruptLines:['谁在路上绊我！！']}
    ],
    chess_disaster:[
      {name:'象棋红方大爷',look:'elder',ai:'elder_echo',dx:1.15,dz:0,seated:true,idleLines:['将军！你这步无解！'],disruptLines:['我布局半小时的残局被掀翻了！']},
      {name:'象棋黑方大爷',look:'elder',ai:'elder_echo',dx:-1.15,dz:0,seated:true,idleLines:['落子无悔，让我再想想…'],disruptLines:['不算不算！这盘重下！']},
      {name:'支招观棋大爷',look:'elder',ai:'elder_echo',dx:0,dz:1.15,idleLines:['跳马呀！怎么不跳马！'],disruptLines:['好家伙，老鼠替你掀桌了！']}
    ],
    school_balloons:[
      {name:'气球小贩',look:'vendor',ai:'pitchman',dx:-.8,dz:.4,idleLines:['五彩氦气球，二十块一个！'],disruptLines:['我的气球全飞上天了！！血本无归！']}
    ],
    viaduct_top:[
      {name:'抽陀螺大爷',look:'elder',ai:'elder_echo',dx:-1.4,dz:0,idleLines:['啪！啪！看我抽这大陀螺！'],disruptLines:['陀螺脱缰啦！快躲开！！']}
    ],
    taichi_squad:[
      {name:'太极宗师大爷',look:'elder',ai:'performer',tag:'taichi',dx:0,dz:0,shirt:'#f2f0e6',idleLines:['气沉丹田……慢……再慢……'],disruptLines:['哎——哟——慢动作滑倒啦——']},
      {name:'太极方阵大爷甲',look:'elder',ai:'performer',tag:'taichi',dx:-1.2,dz:.4,shirt:'#f2f0e6',idleLines:['以柔克刚……'],disruptLines:['别推我——慢点倒——']},
      {name:'太极方阵大爷乙',look:'elder',ai:'performer',tag:'taichi',dx:1.2,dz:.4,shirt:'#f2f0e6',idleLines:['白鹤亮翅……'],disruptLines:['阵型乱了——']},
      {name:'太极方阵大妈',look:'elder',ai:'performer',tag:'taichi',dx:2.2,dz:0,shirt:'#f2f0e6',idleLines:['云手……'],disruptLines:['这老鼠不讲武德！']}
    ],
    lake_wedding:[
      {name:'湖畔新娘',look:'bride',ai:'queue_mob',dx:-.45,dz:0,idleLines:['老公你看镜湖水光好美！'],disruptLines:['婚纱照里怎么闯进一只老鼠！！']},
      {name:'湖畔新郎',look:'groom',ai:'queue_mob',dx:.55,dz:0,idleLines:['笑得自然一点！'],disruptLines:['别踩白纱！！']},
      {name:'婚纱摄影师',look:'reporter',ai:'photographer',dx:.4,dz:1.9,idleLines:['看镜头！三二一！'],disruptLines:['抓拍到了老鼠腾空 C 位！']}
    ],
    blindbox_qc:[
      {name:'盲盒质检员',look:'worker',ai:'chaser_guard',dx:1.25,dz:.3,idleLines:['易碎隐藏款盲盒，轻拿轻放！'],disruptLines:['打包带被咬断了！满地隐藏款！！']}
    ],
    crab_auction:[
      {name:'海鲜拍卖师',look:'sales',ai:'pitchman',dx:1.3,dz:-.2,idleLines:['顶级帝王蟹起拍价五千！有没有加价？'],disruptLines:['老鼠把木槌敲响了！成交给老鼠？！']},
      {name:'水产竞拍商甲',look:'boss',ai:'queue_mob',dx:-1.1,dz:1.3,idleLines:['六千！我要了！'],disruptLines:['螃蟹跑下台夹人啦！']},
      {name:'水产竞拍商乙',look:'shopper',ai:'queue_mob',dx:1.0,dz:1.3,idleLines:['六千五！'],disruptLines:['帝王蟹越狱了！']}
    ],
    sandcastle_contest:[
      {name:'沙堡大赛评委',look:'boss',ai:'boss_lecture',dx:1.65,dz:.2,idleLines:['这座沙堡结构鬼斧神工，今年冠军稳了！'],disruptLines:['冠军沙堡被夷为平地了！！']}
    ],
    birdwatching_masters:[
      {name:'观鸟老法师甲',look:'angler',ai:'photographer',dx:-1.15,dz:-1.7,idleLines:['嘘！别出声，我在等白鹭展翅！'],disruptLines:['白鹭全飞了！我的十万块长焦镜头！']},
      {name:'观鸟老法师乙',look:'elder',ai:'photographer',dx:0,dz:-1.7,idleLines:['蹲守四个小时了，屏住呼吸！'],disruptLines:['镜头里全是老鼠大特写！！']},
      {name:'观鸟老法师丙',look:'angler',ai:'photographer',dx:1.15,dz:-1.7,idleLines:['快门连拍准备！'],disruptLines:['谁惊飞了白鹭？！']}
    ],
    wetland_sketch:[
      {name:'湿地写生画家甲',look:'artist',ai:'performer',dx:-1.3,dz:-.8,idleLines:['这抹湿地水彩意境太难得了…'],disruptLines:['画架全倒了！颜料糊一脸！']},
      {name:'湿地写生画家乙',look:'artist',ai:'performer',dx:1.3,dz:-.8,idleLines:['留白要克制…'],disruptLines:['等等，老鼠踩出的爪印好像挺有艺术感？']}
    ],
    cliff_meditation:[
      {name:'颂钵疗愈导师',look:'therapist',ai:'seated_victim',dx:0,dz:-1.1,seated:true,idleLines:['吸气……倾听悬崖的空灵频率……'],disruptLines:['心静不了了！快躲老鼠！']},
      {name:'打坐疗愈客甲',look:'influencer',ai:'seated_victim',dx:-1.5,dz:1.2,seated:true,idleLines:['放下执念……'],disruptLines:['啊啊啊破功了！！']},
      {name:'打坐疗愈客乙',look:'shopper',ai:'seated_victim',dx:0,dz:1.5,seated:true,idleLines:['感受宇宙能量……'],disruptLines:['谁在敲颂钵吵死了！']},
      {name:'打坐疗愈客丙',look:'worker',ai:'seated_victim',dx:1.5,dz:1.2,seated:true,idleLines:['三千元一节的冥想课不能睁眼…'],disruptLines:['退钱！！']}
    ],
    wig_escape:[
      {name:'优雅假发绅士',look:'boss',ai:'fleeing_scammer',dx:0,dz:-.8,idleLines:['海风微醺，这顶定制假发稳如泰山。'],disruptLines:['我的金色大波浪假发飞走啦！！别看我头顶！']}
    ],
    tidal_selfie:[
      {name:'观潮网红甲',look:'influencer',ai:'photographer',dx:-1.15,dz:.9,idleLines:['警告牌先不管，先拍泰坦尼克大片！'],disruptLines:['浪打过来了！救命我的手机！']},
      {name:'观潮打卡客乙',look:'shopper',ai:'photographer',dx:0,dz:.9,idleLines:['再靠近海边一点出片！'],disruptLines:['全身湿透了！！']},
      {name:'观潮打卡客丙',look:'worker',ai:'photographer',dx:1.15,dz:.9,idleLines:['帮我拍张背影！'],disruptLines:['四米大浪啊快跑！']}
    ],
    rc_regatta:[
      {name:'遥控船长甲',look:'angler',ai:'queue_mob',dx:-1.2,dz:-1.1,idleLines:['左满舵！准备抢占风口！'],disruptLines:['频道串频了！船怎么自己乱撞！']},
      {name:'遥控船长乙',look:'elder',ai:'queue_mob',dx:0,dz:-1.1,idleLines:['我的旗舰模型造价三千！'],disruptLines:['别撞我帆船！！']},
      {name:'遥控船长丙',look:'worker',ai:'queue_mob',dx:1.2,dz:-1.1,idleLines:['稳住航线！'],disruptLines:['全队触礁啦！']}
    ],
    kindergarten_walk:[
      {name:'白鹭幼儿园老师',look:'nurse',ai:'chaser_guard',dx:-1.6,dz:0,idleLines:['小朋友拉好绳子，排好队看前面！'],disruptLines:['小朋友别去追那只大老鼠！！回来！！']},
      {name:'小黄帽萌娃甲',look:'shopper',ai:'queue_mob',dx:-.5,dz:.3,lookOverrides:{scale:.64,hatKind:'cap',hat:'#ffe14d',shirt:'#52c8ff'},idleLines:['老师看有大仓鼠！'],disruptLines:['大仓鼠别跑！跟我玩！']},
      {name:'小黄帽萌娃乙',look:'shopper',ai:'queue_mob',dx:.4,dz:-.2,lookOverrides:{scale:.64,hatKind:'cap',hat:'#ffe14d',shirt:'#6bd46b'},idleLines:['哇好大一只！'],disruptLines:['抓大仓鼠呀！']},
      {name:'小黄帽萌娃丙',look:'shopper',ai:'queue_mob',dx:1.2,dz:.3,lookOverrides:{scale:.64,hatKind:'cap',hat:'#ffe14d',shirt:'#ff9642'},idleLines:['给它吃零食！'],disruptLines:['哈哈哈冲呀！']}
    ],
    symphony_tuba:[
      {name:'交响乐团大号手',look:'groom',ai:'performer',dx:0,dz:-.85,idleLines:['准备进入庄严的低音华彩乐章…'],disruptLines:['大号喇叭口怎么传出极低音鼠叫？！']},
      {name:'交响乐团小提琴手',look:'groom',ai:'performer',dx:-1.25,dz:-.85,idleLines:['注意指挥节拍…'],disruptLines:['全团破音了！！']},
      {name:'交响乐团圆号手',look:'groom',ai:'performer',dx:1.25,dz:-.85,idleLines:['庄重优雅！'],disruptLines:['这低音震得谱架都倒了！']}
    ],
    robot_launch:[
      {name:'科技发布会总裁',look:'boss',ai:'boss_lecture',dx:-1.4,dz:-.4,idleLines:['绝对不会跌倒的跨时代人形机器人！'],disruptLines:['怎么自己原地劈叉砸舞台了？！快掐直播！']},
      {name:'发布会摄影记者',look:'reporter',ai:'photographer',dx:1.5,dz:1.1,idleLines:['全场聚焦防摔机器人首秀！'],disruptLines:['拍到了！全网热搜预定！']}
    ],
    art_heist_swap:[
      {name:'白手套押运保安甲',look:'guard',ai:'chaser_guard',dx:-1.1,dz:.2,idleLines:['百万名画押运，严禁靠近！'],disruptLines:['画怎么变成鼠屁股真迹了？！']},
      {name:'白手套押运保安乙',look:'guard',ai:'chaser_guard',dx:1.1,dz:.2,idleLines:['小心轻放，价值连城！'],disruptLines:['评论家居然说比原作更有张力？！']}
    ],
    zero_days_sign:[
      {name:'核电站安全主管甲',look:'cleaner',ai:'boss_lecture',dx:-1.4,dz:.45,idleLines:['连续安全生产三千六百五十天，值得骄傲！'],disruptLines:['清零变零零零零天了！！十年白干！']},
      {name:'核电站安全主管乙',look:'cleaner',ai:'chaser_guard',dx:1.4,dz:.45,idleLines:['准备合影留念！'],disruptLines:['谁按了复位键？！抓老鼠！']}
    ],
    geiger_panic:[
      {name:'核电辐射巡检员',look:'cleaner',ai:'fleeing_scammer',dx:.8,dz:.2,idleLines:['数值正常，零点零八微西弗…'],disruptLines:['哔哔哔爆表了！！那坨屎发绿光！快撤！！']}
    ],
    delay_lunchbox:[
      {name:'航空地勤专员',look:'sales',ai:'fleeing_scammer',dx:0,dz:-.85,idleLines:['抱歉航班延误五小时，请有序领取免费盒饭…'],disruptLines:['盒饭车翻了！别找我先撤！']},
      {name:'延误旅客甲',look:'worker',ai:'protester',dx:-1.05,dz:1.15,idleLines:['延误五个小时就给一盒冷饭？！'],disruptLines:['别抢我的牛肉饭！！']},
      {name:'延误旅客乙',look:'shopper',ai:'protester',dx:0,dz:1.25,idleLines:['什么时候能起飞给句准话！'],disruptLines:['先抢两盒垫肚子再说！']},
      {name:'延误旅客丙',look:'boss',ai:'protester',dx:1.05,dz:1.15,idleLines:['我要投诉你们航司！'],disruptLines:['哎呀把地勤追回来！']}
    ],
    vip_honor_guard:[
      {name:'游轮仪仗队长',look:'bride',ai:'performer',dx:-1.2,dz:-.8,shirt:'#f6f8fc',idleLines:['列队立正！迎接游轮神秘 VIP！'],disruptLines:['敬礼！！吹响迎宾曲！！']},
      {name:'游轮仪仗队员甲',look:'bride',ai:'performer',dx:1.2,dz:-.8,shirt:'#f6f8fc',idleLines:['铜号就位！'],disruptLines:['这贵宾个头挺袖珍啊！']},
      {name:'游轮仪仗队员乙',look:'bride',ai:'performer',dx:-1.2,dz:.8,shirt:'#f6f8fc',idleLines:['目视前方！'],disruptLines:['欢迎尊贵 VIP 登船！']},
      {name:'游轮仪仗队员丙',look:'bride',ai:'performer',dx:1.2,dz:.8,shirt:'#f6f8fc',idleLines:['整齐划一！'],disruptLines:['尊贵宾客请走红毯中央！']}
    ]
  };

  function spawnEvent(distId,forcedId=null,forcedPos=null){
    const pool=EVENT_POOL[distId];
    if(!pool||!pool.length)return null;
    let spec=forcedId?pool.find(e=>e.id===forcedId):null;
    if(!spec){
      const fresh=pool.filter(e=>!recentEvts.includes(e.id));
      const list=fresh.length?fresh:pool;
      spec=list[Math.floor(Math.random()*list.length)];
    }
    const mesh=buildEventMesh(spec.id);
    const npcDefs=DISTRICT_EVENT_NPCS[spec.id];
    const pos=forcedPos||findAnchor(distId,spec.kinds,EventNPCs.streetFootprint(mesh,npcDefs));
    if(!pos)return null;
    despawnEvent();
    if(!root)attachRoot();
    const y=groundAt(pos.x,pos.y);
    if(root&&mesh){
      mesh.position.set(pos.x/T,y,pos.y/T);
      root.add(mesh);
    }
    activeEvt={
      id:spec.id,district:distId,title:spec.title,label:spec.label,
      x:pos.x,y:pos.y,baseY:y,mesh,
      born:now(),expire:now()+65,disrupted:false,disruptAt:0,mode:'',npcs:[]
    };
    if(npcDefs&&typeof EventNPCs!=='undefined'){
      activeEvt.npcs=EventNPCs.spawnGroup(activeEvt,npcDefs.map(sp=>({
        ...sp,
        indoor:false,
        x:pos.x+(sp.dx||0)*T,
        y:pos.y+(sp.dz||0)*T,
        ang:sp.ang!=null?sp.ang:Math.atan2(-(sp.dz||0),-(sp.dx||0))
      })));
    }
    recentEvts.push(spec.id);
    if(recentEvts.length>4)recentEvts.shift();
    return activeEvt;
  }

  function despawnEvent(){
    if(activeEvt){
      activeEvt._removed=true;
      if(typeof EventNPCs!=='undefined')EventNPCs.clear(activeEvt);
      if(activeEvt.mesh&&root)root.remove(activeEvt.mesh);
    }
    activeEvt=null;
  }

  function disruptEvent(ev,trigger='use'){
    if(!ev||ev.disrupted)return false;
    ev.disrupted=true;
    ev.disruptAt=now();
    ev.expire=now()+11;
    ev.mode=trigger;
    if(typeof EventNPCs!=='undefined')EventNPCs.disrupt(ev,trigger);
    const spot={x:ev.x,y:ev.y,floor:G.floor};
    const people=nearbyPeople(ev.x,ev.y,5.2*T);
    const cats=nearbyCats(ev.x,ev.y,5.5*T);
    const pur=nearbyPursuers(ev.x,ev.y,5.6*T);
    addNoise(30,ev.x,ev.y);

    switch(ev.id){
      case 'hygiene_award':{
        if(ev.mesh?.redFlag)ev.mesh.redFlag.visible=false;
        if(ev.mesh?.whiteFlag)ev.mesh.whiteFlag.visible=true;
        sound(ev,'crash');
        tell(ev,'评委：一票否决！！红旗变白旗！','#ff9c8a',18);
        for(const n of people)knockPerson(n,ev,'评比全毁了！',2.4);
        emitNews('hygieneAward',spot);emitQuote('honor');
        break;
      }
      case 'steamer_stall':{
        sound(ev,'crash');
        tell(ev,'热包子滚满街！街坊抢疯了！','#ffe08a',17);
        if(typeof burst==='function')burst(ev.x,ev.y,20,'#ffffff',120);
        rat.gut=Math.min(CFG.gutMax,(rat.gut||0)+30);
        for(let i=0;i<6;i++)dropFood(ev.x+(Math.random()-.5)*110,ev.y+(Math.random()-.5)*110,i%2?'rice':'cheese');
        for(const n of people)knockPerson(n,ev,'我的大肉包！',2.4);
        emitNews('steamerStall',spot);
        break;
      }
      case 'quilt_line':{
        sound(ev,'whoosh');
        tell(ev,'大花被子罩头变幽灵！咸鱼归猫了！','#ff85a2',17);
        if(ev.mesh?.fish)ev.mesh.fish.visible=false;
        dropFood(ev.x-24,ev.y+28,'fish');dropFood(ev.x+24,ev.y-24,'fish');
        const victim=cats[0]||people[0]||pur[0];
        if(victim){
          ev.victim=victim;
          if(cats.includes(victim))stunCat(victim,5.0,'谁把灯关了？！');
          else if(pur.includes(victim))slowPursuer(victim,5.0,'被子套头啦！');
          else knockPerson(victim,ev,'谁关灯了？！',4.5);
        }
        emitNews('quiltGhost',spot);
        break;
      }
      case 'inflatable_cat':{
        sound(ev,'boom');
        tell(ev,'充气招财猫泄气狂抽全场！！','#ffd84d',18);
        if(typeof ring==='function')ring(ev.x,ev.y,'#ffd84d',18,210,.55);
        for(const n of people)knockPerson(n,ev,'被招财猫扇飞了！',2.8);
        for(const c of cats)stunCat(c,3.6,'招财猫发疯了！');
        for(const u of pur)slowPursuer(u,3.4,'躲开那只充气猫！');
        registerCommercialHit(people);
        // 即使周围真实路人少，现场观众也会计入连环效果
        if(people.length<3)Casebook.event('commercialChain',3);
        emitNews('inflatableCat',spot);emitQuote('inflatable');
        break;
      }
      case 'nightmarket_tasting':{
        sound(ev,'poof');
        tell(ev,'辣椒烟幕爆棚！试吃长龙多米诺倒地！','#ff6347',18);
        if(typeof burst==='function')burst(ev.x,ev.y,28,'#ff5630',155);
        if(typeof ring==='function')ring(ev.x,ev.y,'#ff5630',14,190,.6);
        const menu=['chili','banana','durian','soda','rainbow'];
        for(let i=0;i<5;i++)dropFood(ev.x+(Math.random()-.5)*120,ev.y+(Math.random()-.5)*120,menu[i]);
        for(const n of people)knockPerson(n,ev,'阿嚏！好辣！',2.8);
        for(const c of cats)stunCat(c,3.0,'辣鼻子！');
        registerCommercialHit(people);
        if(people.length<3)Casebook.event('commercialChain',3);
        emitNews('chiliSmoke',spot);
        break;
      }
      case 'street_busker':{
        sound(ev,'turn');
        if(trigger==='poop'){
          tell(ev,'观众鼓掌：神级喜剧！艺人当场破防！','#ff85d8',18);
          for(let i=0;i<10;i++){
            const coin=makeModel('打赏金币',(box,cyl)=>{cyl(0xffd84d,0,0,0,.09,.03);});
            const a=i/10*TAU2;
            addFX(coin,1.8,(m,u)=>{m.position.set(ev.x/T+Math.cos(a)*2.2*(1-u),(ev.baseY||0)+.2+Math.sin(u*P)*1.5,ev.y/T+Math.sin(a)*2.2*(1-u));});
          }
        }else{
          tell(ev,'切换魔性鼠叫电音！全场鬼畜摇摆！','#52e0ff',18);
          for(const c of cats)stunCat(c,4.0,'不由自主摇起来了！');
          for(const u of pur)slowPursuer(u,3.6,'这节奏停不下来！');
        }
        for(const n of people)knockPerson(n,ev,trigger==='poop'?'太有才了！':'这什么魔性BGM！',2.6);
        registerCommercialHit(people);
        if(people.length<3)Casebook.event('commercialChain',3);
        emitNews('buskerChaos',spot);
        break;
      }
      case 'square_dance':{
        sound(ev,'turn');
        tell(ev,'音响飙上 2 倍速！大妈进入陀螺模式！','#ff7aa2',18);
        for(const n of people)knockPerson(n,ev,'拍子太快转晕啦！',2.6);
        for(const c of cats)stunCat(c,3.4,'被大妈转飞了！');
        for(const u of pur)slowPursuer(u,3.0,'阵型挡路了！');
        Casebook.event('westEvent');
        emitNews('squareDance',spot);
        break;
      }
      case 'dog_leash_tangle':{
        sound(ev,'whoosh');
        tell(ev,'牵引绳打结成麻花！警犬都停下看戏！','#ffd166',18);
        for(const n of people)knockPerson(n,ev,'别绕了勒住啦！',3.0);
        for(const u of pur)slowPursuer(u,u.role==='dog'?3.8:2.5,u.role==='dog'?'警犬看戏中…':'被牵引绳绊倒！');
        Casebook.event('westEvent');
        emitNews('leashMummy',spot);
        break;
      }
      case 'matchmaking_corner':{
        sound(ev,'poof');
        tell(ev,'三十份「有房无贷」简历漫天飞舞！','#ffffff',18);
        for(let i=0;i<28;i++){
          const sheet=makeModel('相亲简历',(box)=>{box(0xfffef5,0,0,0,.22,.01,.3);});
          const a=Math.random()*TAU2,d=1.2+Math.random()*5.2,h=1.2+Math.random()*2.6;
          addFX(sheet,3.4,(m,u)=>{
            m.position.set(ev.x/T+Math.cos(a)*d*u,(pY(ev)+.15)+h*Math.sin(u*P),ev.y/T+Math.sin(a)*d*u);
            m.rotation.set(u*7+i,u*5,u*9);
          });
        }
        for(const n of people)knockPerson(n,ev,'简历糊脸上了！',3.4);
        for(const c of cats)stunCat(c,3.4,'满脸是纸！');
        for(const u of pur)slowPursuer(u,3.8,'谁把简历糊我眼上了！');
        Casebook.event('westEvent');
        emitNews('resumeStorm',spot);emitQuote('resume');
        break;
      }
      case 'ribbon_cut':{
        if(ev.mesh?.ribbon)ev.mesh.ribbon.visible=false;
        sound(ev,'boom');
        tell(ev,'红绸提前崩断！高管鼓掌定格巨鼠大片！','#ff6b81',18);
        if(typeof burst==='function')burst(ev.x,ev.y,26,'#ff384d',150);
        for(const n of people)knockPerson(n,ev,'剪了个寂寞！！',2.6);
        for(const u of pur)slowPursuer(u,2.8,'镜头里全是鼠！');
        Casebook.event('downtownEvent');
        emitNews('ribbonCut',spot);emitQuote('ribbon');
        break;
      }
      case 'coffee_relay':{
        sound(ev,'splash');
        tell(ev,'冰美式芭蕾连环滑！提神咖啡豆管够！','#d9a066',18);
        for(let i=0;i<5;i++)dropFood(ev.x+(Math.random()-.5)*110,ev.y+(Math.random()-.5)*110,'coffee');
        for(const n of people)knockPerson(n,ev,'我的冰美式全浇头上了！',2.8);
        for(const c of cats)stunCat(c,2.8,'被冰美式淋成花猫！');
        Casebook.event('downtownEvent');
        emitNews('coffeeRelay',spot);
        break;
      }
      case 'soap_bubble':{
        sound(ev,'splash');
        tell(ev,'彩虹泡泡溜冰场启动！盒饭从天而降！','#7fe2ff',18);
        if(typeof ring==='function')ring(ev.x,ev.y,'#7fe2ff',18,220,.65);
        for(let i=0;i<14;i++){
          const bub=makeModel('彩虹泡泡',(box,cyl,sph)=>{sph(i%2?0x87e8ff:0xffa3e2,0,0,0,.22,.22,.22);});
          const a=Math.random()*TAU2,d=1+Math.random()*4.8;
          addFX(bub,3.6,(m,u)=>{m.position.set(ev.x/T+Math.cos(a)*d*u,(pY(ev)+.3)+u*3.2,ev.y/T+Math.sin(a)*d*u);});
        }
        const menu=['rice','cheese','soda','ice'];
        for(let i=0;i<4;i++)dropFood(ev.x+(Math.random()-.5)*100,ev.y+(Math.random()-.5)*100,menu[i]);
        for(const n of people)knockPerson(n,ev,'广场变溜冰场了！',3.2);
        for(const c of cats)stunCat(c,3.4,'满地肥皂泡打滑！');
        for(const u of pur)slowPursuer(u,3.4,'脚底全在吐泡泡！');
        Casebook.event('downtownEvent');
        emitNews('soapBubble',spot);
        break;
      }
      case 'chess_disaster':{
        sound(ev,'crash');
        tell(ev,'象棋子变满地绊脚雷！大爷互喊你悔棋！','#ffe08a',18);
        for(let i=0;i<18;i++){
          const piece=makeModel('象棋子',(box,cyl)=>{cyl(i%2?0xe8d0a0:0x4a3423,0,.04,0,.11,.06);});
          const a=Math.random()*TAU2,d=.8+Math.random()*4.5;
          addFX(piece,4.5,(m,u)=>{m.position.set(ev.x/T+Math.cos(a)*d*Math.min(1,u*3),(pY(ev)+.04)+Math.abs(Math.sin(u*16+i))*.4*(1-Math.min(1,u*2)),ev.y/T+Math.sin(a)*d*Math.min(1,u*3));});
        }
        for(const n of people)knockPerson(n,ev,'谁踩了我的老将！',2.8);
        for(const c of cats)stunCat(c,3.2,'踩象棋劈叉了！');
        for(const u of pur)slowPursuer(u,3.0,'满地都是象棋子！');
        Casebook.event('banyanEvent');
        emitNews('chessDisaster',spot);emitQuote('chess');
        break;
      }
      case 'school_balloons':{
        sound(ev,'whoosh');
        tell(ev,'五彩气球齐飞上天！学生：老鼠真吃我作业了！','#ff85c0',18);
        dropFood(ev.x-30,ev.y+25,'rainbow');dropFood(ev.x+30,ev.y-25,'soda');
        for(const n of people)knockPerson(n,ev,'快看天上气球！',3.6);
        for(const c of cats)stunCat(c,3.8,'猫抬头看气球看呆了！');
        for(const u of pur)slowPursuer(u,3.8,'哇好大的气球串…');
        Casebook.event('banyanEvent');
        emitNews('schoolBalloons',spot);
        break;
      }
      case 'viaduct_top':{
        sound(ev,'boing');
        tell(ev,'巨型大陀螺失控暴走！！全场弹飞！','#ff9642',18);
        if(typeof ring==='function')ring(ev.x,ev.y,'#ff9642',15,210,.5);
        for(const n of people)knockPerson(n,ev,'大陀螺冲过来啦！',2.8);
        for(const c of cats)stunCat(c,3.6,'被陀螺抽飞转圈！');
        for(const u of pur)slowPursuer(u,3.4,'这陀螺太危险了！');
        Casebook.event('banyanEvent');
        emitNews('viaductTop',spot);
        break;
      }
      case 'taichi_squad':{
        sound(ev,'whoosh');
        tell(ev,'0.25 倍慢动作太极连环滑倒！以柔克刚！','#f5f2e6',18);
        for(const n of people)knockPerson(n,ev,'以柔克刚……哎哟我腰！',3.6);
        for(const c of cats)stunCat(c,3.0,'也被慢动作带偏了！');
        Casebook.event('mirrorEvent');
        emitNews('taichiSquad',spot);emitQuote('taichi');
        break;
      }
      case 'lake_wedding':{
        sound(ev,'click');
        tell(ev,'湖畔婚纱大片定格：新人与深情拉屎的鼠！','#ffffff',18);
        for(const n of people)knockPerson(n,ev,'反光板扣头上了！',2.8);
        Casebook.event('mirrorEvent');
        emitNews('lakeWedding',spot);emitQuote('lakePhoto');
        break;
      }
      case 'goose_patrol':{
        sound(ev,'turn');
        tell(ev,'嘎嘎嘎！！大白鹅反向暴揍追兵与猫！','#fff2a8',18);
        for(const c of cats)stunCat(c,5.0,'鹅大哥别拧我屁股！！');
        for(const u of pur)slowPursuer(u,5.0,'大白鹅冲过来啦！！');
        for(const n of people)knockPerson(n,ev,'快跑！公园大鹅发威了！',2.6);
        Casebook.event('mirrorEvent');
        emitNews('goosePatrol',spot);
        break;
      }
      case 'forklift_drift':{
        sound(ev,'crash');
        tell(ev,'叉车 360° 急刹甩货！全场喜提快递箱！','#f5ae29',18);
        dropFood(ev.x+35,ev.y+25,'fish');dropFood(ev.x-30,ev.y-25,'ice');
        for(const n of people)knockPerson(n,ev,'谁把我装进纸箱了！',3.2);
        for(const c of cats)stunCat(c,3.6,'纸箱从天而降！');
        for(const u of pur)slowPursuer(u,3.6,'我被打包进快递箱了！');
        Casebook.event('indEvent');
        emitNews('forkliftDrift',spot);emitQuote('repack');
        break;
      }
      case 'paint_spill':{
        if(ev.mesh?.pool)ev.mesh.pool.visible=true;
        sound(ev,'splash');
        tell(ev,'荧光彩虹油漆洒满街！全员赛博花猫！','#ff66cc',18);
        if(typeof ring==='function')ring(ev.x,ev.y,'#ff4db8',16,215,.6);
        for(const n of people)knockPerson(n,ev,'鞋子变荧光粉了！',3.0);
        for(const c of cats)stunCat(c,3.4,'变赛博荧光花猫！');
        for(const u of pur)slowPursuer(u,3.2,'满身都是霓虹漆！');
        Casebook.event('indEvent');
        emitNews('paintSpill',spot);
        break;
      }
      case 'blindbox_qc':{
        sound(ev,'boing');
        tell(ev,'弹簧橡皮鸭炸满街！盖章「鼠鼠质检合格」！','#ffe14d',18);
        for(let i=0;i<14;i++){
          const duck=makeModel('弹跳橡皮鸭',(box,cyl,sph)=>{sph(i%2?0xffe14d:0xff78c8,0,.14,0,.15,.14,.18);});
          const a=Math.random()*TAU2,d=1.2+Math.random()*5.2;
          addFX(duck,3.2,(m,u)=>{m.position.set(ev.x/T+Math.cos(a)*d*u,(pY(ev)+.14)+Math.abs(Math.sin(u*16+i))*1.8*(1-u*.5),ev.y/T+Math.sin(a)*d*u);});
        }
        dropFood(ev.x+22,ev.y+22,'rainbow');
        for(const n of people)knockPerson(n,ev,'被橡皮鸭弹晕了！',2.8);
        for(const c of cats)stunCat(c,3.4,'橡皮鸭弹满脸！');
        for(const u of pur)slowPursuer(u,3.4,'质检合格章盖我脑门了！');
        Casebook.event('indEvent');
        emitNews('blindboxQC',spot);emitQuote('qc');
        break;
      }
      case 'fish_escape':{
        sound(ev,'splash');
        tell(ev,'活鱼越狱满街乱蹦！追击猫全员倒戈追鱼！','#52d4ff',18);
        for(let i=0;i<12;i++){
          const f=makeModel('越狱海鱼',(box,cyl,sph)=>{sph(i%2?0xff8c42:0xd8f0ff,0,.12,0,.22,.1,.08);});
          const a=Math.random()*TAU2,d=1.2+Math.random()*5.4;
          addFX(f,3.8,(m,u)=>{m.position.set(ev.x/T+Math.cos(a)*d*u,(pY(ev)+.12)+Math.abs(Math.sin(u*18+i))*.48,ev.y/T+Math.sin(a)*d*u);});
        }
        dropFood(ev.x+26,ev.y+26,'fish');dropFood(ev.x-26,ev.y-20,'fish');
        for(const n of people)knockPerson(n,ev,'鱼滑脚底了！',3.0);
        for(const c of cats)stunCat(c,4.5,'有鱼吃谁还追老鼠！');
        for(const u of pur)slowPursuer(u,3.4,'满地都是活鱼！');
        Casebook.event('wfEvent');
        emitNews('fishEscape',spot);emitQuote('seafood');
        break;
      }
      case 'crab_auction':{
        sound(ev,'boom');
        tell(ev,'成交 ¥88,888！帝王蟹越狱横着满场夹脚！','#ff5a3d',18);
        for(const n of people)knockPerson(n,ev,'帝王蟹夹我脚脖子啦！',3.2);
        for(const c of cats)stunCat(c,3.6,'被帝王蟹钳住了！');
        for(const u of pur)slowPursuer(u,3.6,'谁放的大螃蟹！');
        Casebook.event('wfEvent');
        emitNews('crabAuction',spot);emitQuote('auction');
        break;
      }
      case 'seagull_raid':{
        sound(ev,'whoosh');
        tell(ev,'海鸥空军总攻俯冲！！啄退全场追兵！','#ffffff',18);
        dropFood(ev.x+24,ev.y+20,'fish');dropFood(ev.x-24,ev.y+18,'cheese');
        for(const c of cats)stunCat(c,4.0,'海鸥啄我头！！');
        for(const u of pur)slowPursuer(u,4.0,'天上全是海鸥！！');
        for(const n of people)knockPerson(n,ev,'我的海鲜卷被叼走了！',2.8);
        Casebook.event('wfEvent');
        emitNews('seagullRaid',spot);
        break;
      }
      case 'dried_fish':{
        sound(ev,'crash');
        tell(ev,'咸鱼哗啦啦落地！全村猫瞬间叛变抢鱼！','#9fd4ff',18);
        rat.gut=Math.min(CFG.gutMax,(rat.gut||0)+35);
        for(let i=0;i<5;i++)dropFood(ev.x+(Math.random()-.5)*110,ev.y+(Math.random()-.5)*110,'fish');
        for(const c of cats)stunCat(c,4.8,'有咸鱼谁还抓耗子！');
        for(const n of people)knockPerson(n,ev,'我的头茬大咸鱼！',2.6);
        Casebook.event('villageEvent');
        emitNews('driedFish',spot);
        break;
      }
      case 'sandcastle_contest':{
        sound(ev,'boom');
        tell(ev,'冠军沙堡加盖违章建筑！评委跪地痛哭！','#f2d68a',18);
        if(typeof burst==='function')burst(ev.x,ev.y,26,'#e8d094',150);
        for(const n of people)knockPerson(n,ev,'我们的冠军沙堡啊！！',3.0);
        Casebook.event('villageEvent');
        emitNews('sandcastleRuined',spot);emitQuote('sandcastle');
        break;
      }
      case 'shrimp_paste':{
        sound(ev,'splash');
        tell(ev,'百年虾酱生化鲜香核爆！警犬鼻子当场过载！','#ff7854',18);
        if(typeof ring==='function')ring(ev.x,ev.y,'#ff7854',18,240,.7);
        for(const n of people){knockPerson(n,ev,'又香又臭受不了啦！！',3.2);n.stinkUntil=now()+6;n.stinkFrom={x:ev.x,y:ev.y};}
        for(const u of pur)slowPursuer(u,u.role==='dog'?5.0:3.4,u.role==='dog'?'嗅觉彻底过载失灵！':'好冲的虾酱味！');
        for(const c of cats)stunCat(c,3.6,'太鲜上头了！');
        Casebook.event('villageEvent');
        emitNews('shrimpBomb',spot);
        break;
      }
      case 'birdwatching_masters':{
        sound(ev,'click');
        tell(ev,'白鹭振翅齐飞！老法师连拍三十张「濒危水鼠」！','#ffffff',18);
        for(const n of people)knockPerson(n,ev,'拍到了！世界罕见大水鼠！',3.2);
        for(const c of cats)stunCat(c,3.6,'抬头追着飞天白鹭看！');
        Casebook.event('capeEvent');
        emitNews('birdMasters',spot);emitQuote('telephoto');
        break;
      }
      case 'wetland_sketch':{
        sound(ev,'splash');
        tell(ev,'水彩泼满地！画布印出完美抽象鼠掌——老师打 100 分！','#ff85c0',18);
        if(typeof burst==='function')burst(ev.x,ev.y,26,'#52c8ff',150);
        for(const n of people)knockPerson(n,ev,'好狂野的笔触！100 分！',2.8);
        for(const c of cats)stunCat(c,3.0,'爪子沾满水彩颜料！');
        Casebook.event('capeEvent');
        emitNews('wetlandArt',spot);
        break;
      }
      case 'camping_mattress':{
        sound(ev,'whoosh');
        tell(ev,'充气床垫噗咻变火箭蹿飞 8 米！野餐篮管够！','#52c8ff',18);
        dropFood(ev.x+28,ev.y+24,'banana');dropFood(ev.x-28,ev.y+22,'rainbow');dropFood(ev.x,ev.y-28,'ice');
        for(const n of people)knockPerson(n,ev,'床垫飞走啦！！',3.0);
        for(const c of cats)stunCat(c,3.4,'被飞天床垫扫进草丛！');
        for(const u of pur)slowPursuer(u,3.4,'天上飞来一张充气床！');
        Casebook.event('capeEvent');
        emitNews('campingRocket',spot);
        break;
      }
      case 'cliff_meditation':{
        sound(ev,'boom');
        tell(ev,'导师：「好浓郁的大地气息…」下一秒五人盘腿蛙跳逃跑！！','#fff1c2',18);
        for(const n of people)knockPerson(n,ev,'我的心灵疗愈破功啦！！',3.2);
        for(const c of cats)stunCat(c,3.2,'人类怎么盘着腿像青蛙一样跳？');
        Casebook.event('strandEvent');
        emitNews('meditationFrog',spot);emitQuote('meditation');
        break;
      }
      case 'wig_escape':{
        sound(ev,'whoosh');
        tell(ev,'金色大波浪假发精准扣在追猫头上！绅士：还我头发！！','#ffd84d',18);
        ev.victim=cats[0]||pur[0]||people[0]||null;
        for(const c of cats)stunCat(c,4.5,'我头上怎么长出人类大波浪了？！');
        for(const u of pur)slowPursuer(u,4.2,'谁的假发扣我眼上了！！');
        for(const n of people)knockPerson(n,ev,'把我的高级假发还给我！！',3.2);
        Casebook.event('strandEvent');
        emitNews('wigCat',spot);emitQuote('wig');
        break;
      }
      case 'tidal_selfie':{
        if(ev.mesh?.wave)ev.mesh.wave.visible=true;
        sound(ev,'splash');
        tell(ev,'4 米望潮大白浪拍脸！顺手甩出活鱼和海星！','#52d4ff',18);
        if(typeof burst==='function')burst(ev.x,ev.y,30,'#8ae8ff',175);
        dropFood(ev.x+24,ev.y+24,'fish');dropFood(ev.x-24,ev.y+18,'fish');
        for(const n of people)knockPerson(n,ev,'海星糊我一脸！！',3.4);
        for(const c of cats)stunCat(c,4.0,'被 4 米大浪拍成湿猫！');
        for(const u of pur)slowPursuer(u,3.8,'大浪来了先撤！');
        Casebook.event('strandEvent');
        emitNews('tidalSlap',spot);
        break;
      }
      case 'rc_regatta':{
        sound(ev,'boing');
        tell(ev,'遥控帆船集体叛变！冲上岸追着人猫脚后跟狂顶！','#52c8ff',18);
        for(const n of people)knockPerson(n,ev,'船怎么开到陆地上来了！！',3.0);
        for(const c of cats)stunCat(c,3.8,'被遥控帆船顶屁股！');
        for(const u of pur)slowPursuer(u,3.6,'谁在遥控这艘小船！');
        Casebook.event('sailNorthEvent');
        emitNews('rcRegatta',spot);emitQuote('rcboat');
        break;
      }
      case 'kindergarten_walk':{
        sound(ev,'click');
        tell(ev,'萌娃欢呼投喂满零食！老师：别摸那是野生大老鼠！！','#ffe14d',18);
        rat.gut=CFG.gutMax;
        dropFood(ev.x+25,ev.y+25,'rainbow');dropFood(ev.x-25,ev.y+25,'milk');dropFood(ev.x,ev.y-25,'cheese');
        for(const n of people)knockPerson(n,ev,'老师救命萌宠跑过来啦！',2.6);
        Casebook.event('sailNorthEvent');
        emitNews('kinderPet',spot);
        break;
      }
      case 'windchime_alley':{
        sound(ev,'boom');
        tell(ev,'百串风铃高频魔音共振！！全场猫捂耳滚地！','#8ae8ff',18);
        if(typeof ring==='function')ring(ev.x,ev.y,'#8ae8ff',16,230,.65);
        for(const c of cats)stunCat(c,4.2,'风铃魔音太上头了！');
        for(const u of pur)slowPursuer(u,3.6,'耳朵震得受不了！');
        for(const n of people)knockPerson(n,ev,'这风铃怎么像防空警报！',2.8);
        Casebook.event('sailNorthEvent');
        emitNews('windchimeBlast',spot);
        break;
      }
      case 'symphony_tuba':{
        sound(ev,'boom');
        tell(ev,'大号爆出震天低音闷屁！指挥家落泪：好浑厚的低音部！','#ffd84d',18);
        for(const n of people)knockPerson(n,ev,'笑得站不稳了！',3.0);
        for(const c of cats)stunCat(c,3.6,'大号震耳欲聋！');
        Casebook.event('sailCityEvent');
        emitNews('symphonyTuba',spot);emitQuote('tuba');
        break;
      }
      case 'robot_launch':{
        sound(ev,'crash');
        tell(ev,'“绝不跌倒”机器人原地劈叉狂跳霹雳舞！老板崩溃！','#52e0ff',18);
        if(typeof ring==='function')ring(ev.x,ev.y,'#52e0ff',16,220,.6);
        for(const n of people)knockPerson(n,ev,'防摔机器人把老板扫飞了！',3.2);
        for(const c of cats)stunCat(c,3.8,'被铁疙瘩霹雳舞扫飞！');
        for(const u of pur)slowPursuer(u,3.8,'这机器人失控了快躲！');
        Casebook.event('sailCityEvent');
        emitNews('robotFlip',spot);emitQuote('robotPR');
        break;
      }
      case 'art_heist_swap':{
        if(ev.mesh?.swap)ev.mesh.swap.visible=true;
        sound(ev,'click');
        tell(ev,'百万名画变成鼠屁股特写！收藏家激动狂出高价！','#ffdf78',18);
        for(const n of people)knockPerson(n,ev,'我出一百万买这幅后现代真迹！',3.2);
        Casebook.event('sailCityEvent');
        emitNews('artSwap',spot);
        break;
      }
      case 'zero_days_sign':{
        if(ev.mesh?.ok)ev.mesh.ok.visible=false;
        if(ev.mesh?.zero)ev.mesh.zero.visible=true;
        sound(ev,'boom');
        tell(ev,'滴——！安全生产天数瞬间清零变 0000 天！主管跪地！','#ff4d4d',18);
        for(const n of people)knockPerson(n,ev,'三千六百五十天白干了！！',3.4);
        emitNews('zeroDaysReset',spot);emitQuote('zeroDays');
        break;
      }
      case 'geiger_panic':{
        sound(ev,'boom');
        tell(ev,'哔哔哔哔！！巡检员：那坨屎在发绿光！！','#6bff4d',18);
        if(typeof burst==='function')burst(ev.x,ev.y,22,'#6bff4d',140);
        for(const n of people)knockPerson(n,ev,'头盔都跑掉了快撤！！',3.4);
        for(const c of cats)stunCat(c,3.4,'被计数器尖叫吓懵！');
        emitNews('geigerPanic',spot);
        break;
      }
      case 'delay_lunchbox':{
        sound(ev,'crash');
        tell(ev,'航空锡纸盒饭洒满广场！延误旅客瞬间忘怒哄抢！','#ffe178',18);
        rat.gut=CFG.gutMax;
        for(let i=0;i<5;i++)dropFood(ev.x+(Math.random()-.5)*110,ev.y+(Math.random()-.5)*110,i%2?'rice':'cheese');
        for(const n of people)knockPerson(n,ev,'别抢我的牛肉饭！！',2.8);
        for(const u of pur)slowPursuer(u,3.4,'被哄抢盒饭的旅客绊倒！');
        emitNews('delayLunch',spot);
        break;
      }
      case 'vip_honor_guard':{
        sound(ev,'turn');
        tell(ev,'仪仗队全体立正敬礼吹响《迎宾曲》！追猫当场看傻！','#ffd84d',18);
        for(const c of cats)stunCat(c,4.2,'这老鼠居然是游轮 VIP？！');
        for(const u of pur)slowPursuer(u,3.8,'等等…难道真是贵宾？');
        emitNews('vipHonor',spot);emitQuote('honorGuard');
        break;
      }
    }
    return true;
  }
  const pY=ev=>ev.baseY||0;

  // ---- 每帧动画与状态更新 ----
  function landPigeonDrop(p){
    p.dropPending=false;
    Stains.add({x:p.x,y:p.y,floor:0,type:'normal',pigeon:true,giant:true,r:64,
      life:0,seed:now(),slipLife:18,grip:5,runny:.32,smear:0,fresh:1,washed:0,hot:1});
    sound(p,'splash');
    ring(p.x,p.y,'#fff9e1',12,64,.32);
    const people=nearbyPeople(p.x,p.y,5.6*T);
    const cats=nearbyCats(p.x,p.y,5.6*T);
    const pur=nearbyPursuers(p.x,p.y,6.2*T);
    for(const n of people)knockPerson(n,p,'天降正义！！',2.1);
    for(const c of cats)stunCat(c,2.8,'满头鸽屎！');
    for(const u of pur)slowPursuer(u,3.2,'视线被糊住了！');
  }

  function tickPigeons(p,t){
    const elapsed=t-(p.flyUntil-17);
    p.mesh.birds.forEach((bird,i)=>{
      const age=elapsed-i*.055,left=p.flyUntil-t-i*.055;
      const a=i/7*TAU2,rad=.45+(i%3)*.32;
      const flight=Math.max(0,Math.min(age,left,3));
      const flying=flight>0;
      bird.visible=flight<3;
      if(!bird.visible)return;
      animateBird(bird,t,i*.9,flying);
      const r=rad+flight*(2.8+i*.16);
      const rise=flight*(2.35+i*.14)+Math.sin(flight*7+i)*Math.min(.1,flight*.35);
      bird.position.set(Math.cos(a)*r,rise+Math.max(0,Math.sin(t*6+i*1.7))*.04,Math.sin(a)*r);
      bird.rotation.y=P/2-a+(left<age?P*Math.min(1,flight*2):0)+Math.sin(t*2+i)*.35*Math.max(0,1-flight*4);
      bird.rotation.x=(left<age?1:-1)*Math.min(.48,flight*2);
      bird.scale.setScalar(Math.min(1,(3-flight)*2));
    });
    const drop=p.mesh.drop;
    drop.visible=p.dropPending&&elapsed>=.46&&elapsed<1.05;
    if(drop.visible){
      const u=(elapsed-.46)/.59;
      drop.position.set(1.74*(1-u),.2+1.04*(1-u*u),0);
      drop.scale.setScalar(.35+u*1.25);
    }
    if(p.dropPending&&elapsed>=1.05)landPigeonDrop(p);
  }

  function tickProps(dt){
    const t=now();
    for(const p of props){
      if(!p.mesh)continue;
      if(p.kind==='pigeons'){
        tickPigeons(p,t);
      }else if(p.kind==='cinema'){
        const active=t<p.activeUntil;
        if(p.mesh.shadowRat){
          p.mesh.shadowRat.visible=active;
          if(active){
            const s=1+Math.sin(t*14)*.08;
            p.mesh.shadowRat.scale.set(s,s,1);
          }
        }
        // 走进光束自动投出巨幕皮影鼠
        if(!active&&p.cool<=t&&allowed()&&gap(rat,p)<1.55*T){
          triggerProp(p);
        }
      }else if(p.kind==='shutter'&&p.mesh.blade){
        const closed=t<p.closedUntil;
        const targetS=closed?1:.25,targetY=closed?1.25:2.35;
        p.mesh.blade.scale.y+=(targetS-p.mesh.blade.scale.y)*Math.min(1,dt*14);
        p.mesh.blade.position.y+=(targetY-p.mesh.blade.position.y)*Math.min(1,dt*14);
      }else if(p.kind==='sprinkler'){
        if(t<p.sprayUntil){
          if(p.mesh.arm)p.mesh.arm.rotation.y+=dt*14;
          if(t>=p.nextPulse){
            p.nextPulse=t+.35;
            if(typeof ring==='function')ring(p.x,p.y,'#7fe2ff',14,175,.38);
            for(const poo of G.poops){
              if(poo.floor===G.floor&&gap(poo,p)<4.5*T){poo.r=Math.min(poo.r*1.12,42);poo.smear=.8;}
            }
            const cats=nearbyCats(p.x,p.y,4.6*T);
            const pur=nearbyPursuers(p.x,p.y,4.6*T);
            for(const c of cats){stunCat(c,3.8,'落汤鸡罢工！');Casebook.event('westSoak');}
            for(const u of pur){slowPursuer(u,3.8,'全身湿透了！');Casebook.event('westSoak');}
          }
        }
      }else if(p.kind==='seesaw'&&p.mesh.plank){
        const targetZ=t<p.kickUntil?-.38:.22;
        p.mesh.plank.rotation.z+=(targetZ-p.mesh.plank.rotation.z)*Math.min(1,dt*12);
      }else if(p.kind==='trashStation'&&p.mesh.bins){
        const tipped=t<p.tippedUntil;
        p.mesh.bins.forEach((b,i)=>{
          const target=tipped?(i%2?1.42:-1.42):0;
          b.rotation.x+=(target-b.rotation.x)*Math.min(1,dt*10);
          b.position.y=tipped?.22:0;
        });
        if(!tipped&&p.tempNpc&&typeof EventNPCs!=='undefined'){EventNPCs.clear(p);p.tempNpc=false;}
      }else if(p.kind==='portaPotty'&&p.tempNpc&&t>=p.tippedUntil){
        if(typeof EventNPCs!=='undefined'){EventNPCs.clear(p);p.tempNpc=false;}
      }else if(p.kind==='artPedestal'&&p.mesh.art){
        p.mesh.art.rotation.y+=dt*(t<p.praiseUntil?3.5:.6);
      }else if(p.kind==='insSign'&&p.mesh.good&&p.mesh.bad){
        const broken=t<p.brokenUntil;
        p.mesh.good.visible=!broken;
        p.mesh.bad.visible=broken&&(Math.floor(t*8)%2===0);
      }else if(p.kind==='basketball'&&p.mesh.ball){
        p.mesh.ball.position.y=Math.abs(Math.sin(t*4.5))*.38;
      }else if(p.kind==='flourSack'&&p.mesh.sacks){
        p.mesh.sacks.scale.y=t<p.burstUntil?.35:1;
      }else if(p.kind==='dinoFossil'&&p.mesh.monument){
        p.mesh.monument.visible=t<p.activeUntil;
      }else if(p.kind==='lakeFountain'&&p.mesh.jets){
        const on=t<p.sprayUntil;
        p.mesh.jets.visible=on;
        if(on){p.mesh.jets.rotation.y+=dt*4;p.mesh.jets.scale.y=1+Math.sin(t*16)*.18;}
      }else if(p.kind==='quietBoard'&&p.mesh.calm&&p.mesh.loud){
        const on=t<p.alarmUntil;
        p.mesh.calm.visible=!on;p.mesh.loud.visible=on&&(Math.floor(t*10)%2===0);
      }else if(p.kind==='magnetCrane'&&p.mesh.disc){
        p.mesh.disc.position.y=t<p.activeUntil?(1.8+Math.sin(t*14)*.25):3.4;
      }else if(p.kind==='portaPotty'&&p.mesh.cabin){
        const tipped=t<p.tippedUntil;
        p.mesh.cabin.rotation.z+=((tipped?1.45:0)-p.mesh.cabin.rotation.z)*Math.min(1,dt*10);
      }else if(p.kind==='wetConcrete'&&!p.signed&&allowed()&&gap(rat,p)<1.4*T){
        triggerProp(p);
      }else if(p.kind==='fishTank'&&p.mesh.fish){
        p.mesh.fish.forEach((f,i)=>{
          if(t<p.spillUntil){f.position.y=.12+Math.abs(Math.sin(t*16+i))*.28;f.position.x=Math.sin(t*5+i)*1.4;}
          else f.position.x=(i-2)*.3+Math.sin(t*3+i)*.12;
        });
      }else if(p.kind==='operaGong'&&p.mesh.gong){
        p.mesh.gong.rotation.x=t<p.ringUntil?Math.sin(t*28)*.28:0;
      }else if(p.kind==='saltPile'&&p.mesh.pile){
        p.mesh.pile.scale.y=t<p.slideUntil?.32:1;
      }else if(p.kind==='fishNetTrap'&&p.mesh.bag){
        const on=t<p.trapUntil;
        p.mesh.bag.visible=on;
        if(on)p.mesh.bag.rotation.z=Math.sin(t*12)*.22;
      }else if(p.kind==='birdStation'&&p.mesh.birds){
        const flying=t<p.activeUntil;
        if(p.mesh.badge)p.mesh.badge.visible=flying;
        p.mesh.birds.forEach((egret,i)=>{
          animateBird(egret,t,i*2.1,flying,!flying);
          const age=t-(p.activeUntil-5.5);
          const lift=Math.max(0,Math.min(1,age/.32,(p.activeUntil-t)/.65));
          const a=t*.35+i*2.1+Math.max(0,Math.min(1,age/5.5))*TAU2*2;
          const r=1.9+Math.sin(t*.8+i)*.25+lift*.9;
          egret.position.set(Math.cos(a)*r,lift*(2.7+Math.sin(t*4+i)*.45),Math.sin(a)*r);
          egret.rotation.y=-a+P/2;
        });
      }else if(p.kind==='waveTank'&&p.mesh.wave){
        const on=t<p.waveUntil;
        p.mesh.wave.visible=on;
        if(on){p.mesh.wave.position.z=Math.sin(t*10)*1.2;p.mesh.wave.scale.y=1+Math.sin(t*14)*.25;}
      }else if(p.kind==='reedBounce'&&p.mesh.reeds){
        p.mesh.reeds.scale.y=t<p.bounceUntil?(1+Math.sin(t*24)*.38):1;
      }else if(p.kind==='morseKey'&&p.mesh.beam){
        const on=t<p.flashUntil;
        p.mesh.beam.visible=on&&(Math.floor(t*12)%2===0);
        if(on)p.mesh.beam.rotation.y+=dt*5;
      }else if(p.kind==='vinylDeck'&&p.mesh.disc){
        p.mesh.disc.rotation.y+=dt*(t<p.turboUntil?32:2.2);
      }else if(p.kind==='sailWindmill'&&p.mesh.rotor){
        p.mesh.rotor.rotation.z-=dt*(t<p.spinUntil?18:2.8);
      }else if(p.kind==='weatherBalloon'&&p.mesh.sphere){
        const age=t-(p.flyUntil-6.5);
        const lift=Math.max(0,Math.min(age,p.flyUntil-t));
        p.mesh.sphere.position.y=Math.sin(t*2.4)*.22+lift*2.4;
        if(lift>0)p.mesh.sphere.rotation.y+=dt*1.5;
      }else if(p.kind==='anglerBucket'&&p.mesh.bucket){
        const tipped=t<p.tippedUntil;
        p.mesh.bucket.rotation.z+=((tipped?1.45:0)-p.mesh.bucket.rotation.z)*Math.min(1,dt*10);
      }else if(p.kind==='windTunnel'&&p.mesh.blades){
        p.mesh.blades.rotation.z+=dt*(t<p.blastUntil?34:3.5);
      }else if(p.kind==='conductor'&&p.mesh.baton){
        p.mesh.baton.rotation.z=Math.sin(t*(t<p.playUntil?18:2.5))*(t<p.playUntil?.95:.2);
      }else if(p.kind==='cuckooClock'&&p.mesh.cuckoo){
        const out=t<p.popUntil;
        p.mesh.cuckoo.visible=out;
        if(out){
          animateBird(p.mesh.cuckoo,t,0,true,false);
          p.mesh.cuckoo.position.z=.25+Math.sin(t*14)*.55+.75;
        }
      }else if(p.kind==='hazmatInflate'&&p.mesh.suit){
        const puff=t<p.puffUntil;
        const sc=puff?(2.1+Math.sin(t*12)*.25):1;
        p.mesh.suit.scale.set(sc,puff?1.35:1,sc);
        if(puff)p.mesh.suit.rotation.y+=dt*8;
      }
      // 冲刺撞击也能直接触发大部分机关
      if(rat.dashT>0&&p.label&&p.cool<=t&&allowed()&&gap(rat,p)<1.35*T&&p.kind!=='shutter'){
        triggerProp(p);
      }
    }
  }

  function tickEvent(dt){
    const t=now();
    if(!G.inBuilding&&!G.floor&&!rat.deck&&!BAYRAIL.active()&&allowed()){
      const distId=eventAreaAt(rat.x/T,rat.y/T);
      if(distId!==lastDistrict){
        lastDistrict=distId;
        if(!activeEvt&&EVENT_POOL[distId]&&nextEvtT>t+18)nextEvtT=t+12+Math.random()*8;
      }
      if(!activeEvt&&t>=nextEvtT&&EVENT_POOL[distId]){
        if(spawnEvent(distId))nextEvtT=t+44+Math.random()*24;
        else nextEvtT=t+14;
      }
    }
    if(!activeEvt)return;
    const ev=activeEvt;
    if(t>=ev.expire||gap(ev,rat)>68*T){
      despawnEvent();
      nextEvtT=Math.max(nextEvtT,t+34+Math.random()*16);
      return;
    }
    const m=ev.mesh;
    if(!m)return;
    // 动态演出
    if(ev.id==='hygiene_award'){
      if(!ev.disrupted){
        ev.x+=Math.cos(t*.55)*dt*28;
        m.position.x=ev.x/T;
        if(nearbyCats(ev.x,ev.y,1.9*T).some(c=>c.hunt||c.slideT>0))disruptEvent(ev,'cat');
      }else if(m.cart){
        m.cart.rotation.z+=((.45)-m.cart.rotation.z)*Math.min(1,dt*8);
      }
    }else if(ev.id==='inflatable_cat'&&m.body){
      if(!ev.disrupted){
        m.body.rotation.z=Math.sin(t*4.2)*.18;
        m.body.scale.y=1+Math.sin(t*6)*.05;
      }else{
        const u=Math.min(1,(t-ev.disruptAt)/4.5);
        m.body.rotation.z=Math.sin(t*22)*(1.1-u*.7);
        m.body.rotation.y+=dt*(12*(1-u));
        m.body.scale.y=Math.max(.18,1-u*.82);
      }
    }else if(ev.id==='quilt_line'&&ev.disrupted&&m.quilt){
      if(ev.victim&&!ev.victim.dead&&t-ev.disruptAt<5){
        m.quilt.position.set((ev.victim.x-ev.x)/T,.85,(ev.victim.y-ev.y)/T);
        m.quilt.rotation.y+=dt*4;
      }else{
        m.quilt.position.y=Math.max(.12,m.quilt.position.y-dt*3);
        m.quilt.rotation.x=Math.min(P/2,m.quilt.rotation.x+dt*4);
      }
    }else if(ev.id==='square_dance'&&m.actors){
      const sp=ev.disrupted?18:4.2;
      m.actors.forEach((a,i)=>{
        a.rotation.y=ev.disrupted?(t*14+i):(Math.sin(t*sp+i)*.6);
        a.position.y=Math.abs(Math.sin(t*sp+i))*(ev.disrupted?.34:.12);
      });
    }else if(ev.id==='dog_leash_tangle'&&m.dogs){
      const sp=ev.disrupted?9.5:2.2;
      m.dogs.forEach((d,i)=>{
        const a=t*sp+i*P;
        const r=ev.disrupted?(.65+Math.sin(t*8)*.25):1.35;
        d.position.set(Math.cos(a)*r,0,Math.sin(a)*r);
        d.rotation.y=-a;
      });
      if(ev.disrupted&&m.actors){
        m.actors.forEach((w,i)=>{
          w.position.x*=Math.max(.35,1-dt*2);
          w.rotation.y+=dt*8*(i?1:-1);
        });
      }
      // 跑穿过两狗之间直接触发麻花打结
      if(!ev.disrupted&&allowed()&&gap(rat,ev)<1.55*T&&(rat.sprinting||rat.dashT>0)){
        disruptEvent(ev,'weave');
      }
    }else if(ev.id==='street_busker'&&m.busker){
      m.busker.rotation.y+=dt*(ev.disrupted?13:3.5);
      if(ev.disrupted&&m.actors)m.actors.forEach((a,i)=>{a.position.y=Math.abs(Math.sin(t*14+i))*.28;});
    }else if(ev.id==='matchmaking_corner'&&ev.disrupted&&m.umbrellas){
      m.umbrellas.forEach((u,i)=>{u.rotation.z+=(1.3*(i-1||1)-u.rotation.z)*Math.min(1,dt*8);});
    }else if(ev.id==='soap_bubble'&&m.drone){
      if(!ev.disrupted){
        m.drone.position.y=2.35+Math.sin(t*4)*.22;
        m.drone.rotation.y+=dt*2;
      }else if(!ev.droneCrashed){
        m.drone.position.y=Math.max(.26,m.drone.position.y-dt*4.5);
        m.drone.rotation.z+=dt*9;
        if(m.drone.position.y<=.28){
          ev.droneCrashed=true;
          districtImpact(ev,ev.x,ev.y,{r:1.7,amount:8,blast:true,glass:true,shake:.3,label:'送餐无人机坠毁'});
        }
      }
    }else if(ev.id==='school_balloons'&&ev.disrupted&&m.bunch){
      m.bunch.position.y=Math.min(18,m.bunch.position.y+dt*4.5);
      m.bunch.position.x+=Math.sin(t*4)*dt*1.2;
    }else if(ev.id==='viaduct_top'&&m.top){
      if(!ev.disrupted){
        m.top.rotation.y+=dt*12;
      }else if(!ev.topStopped){
        m.top.rotation.y+=dt*26;
        if(ev.topVx==null){const a=rat.ang||0;ev.topVx=Math.cos(a)*7.5;ev.topVy=Math.sin(a)*7.5;ev.topLife=0;}
        ev.topLife+=dt;
        const nx=ev.x+ev.topVx*dt*T,ny=ev.y+ev.topVy*dt*T;
        if(!openSpot(nx,ny,14)||ev.topLife>=2.4){
          ev.topStopped=true;
          m.top.rotation.z=.72;
          districtImpact(ev,nx,ny,{r:2.0,amount:10,crashCars:true,shake:.4,scatter:'stone',label:'巨型失控陀螺撞毁设施'});
        }else{
          ev.x=nx;ev.y=ny;m.position.set(ev.x/T,groundAt(ev.x,ev.y),ev.y/T);
        }
      }
    }else if(ev.id==='coffee_relay'&&m.actors){
      m.actors.forEach((a,i)=>{
        if(!ev.disrupted)a.position.y=Math.abs(Math.sin(t*8+i))*.09;
        else a.rotation.x+=(1.3-a.rotation.x)*Math.min(1,dt*9);
      });
    }else if(ev.id==='taichi_squad'&&m.actors){
      m.actors.forEach((a,i)=>{
        if(!ev.disrupted)a.rotation.y=Math.sin(t*1.1+i*.2)*.45;
        else a.rotation.x+=(1.25-a.rotation.x)*Math.min(1,dt*1.8); // 慢动作滑倒
      });
    }else if(ev.id==='goose_patrol'&&m.geese){
      m.geese.forEach((g,i)=>{
        const sp=ev.disrupted?9:2.2;
        const a=t*sp+i*1.4;
        g.position.set(Math.cos(a)*(ev.disrupted?2.6:1.1),Math.abs(Math.sin(t*12+i))*.12,Math.sin(a)*(ev.disrupted?2.6:1.1));
        g.rotation.y=-a;
      });
    }else if(ev.id==='forklift_drift'&&m.lift&&ev.disrupted){
      if(!ev.forkCrashed){
        if(ev.forkYaw==null){ev.forkYaw=m.rotation.y||0;ev.forkLife=0;}
        ev.forkLife+=dt;
        ev.forkYaw+=dt*.55;
        const nx=ev.x+Math.sin(ev.forkYaw)*8.2*dt*T,ny=ev.y+Math.cos(ev.forkYaw)*8.2*dt*T;
        let hitCar=false;
        if(typeof CL3!=='undefined'&&CL3.impactCars){
          CL3.impactCars(nx/T,groundAt(nx,ny),ny/T,1.6,(c)=>{if(c?.active)hitCar=true;});
        }
        if(!openSpot(nx,ny,18)||hitCar||ev.forkLife>=2.0){
          ev.forkCrashed=true;
          m.lift.rotation.set(-.18,0,.38);
          districtImpact(ev,nx,ny,{r:2.6,amount:14,blast:true,glass:true,crashCars:true,shake:.55,label:'货场失控叉车撞毁'});
        }else{
          ev.x=nx;ev.y=ny;m.position.set(ev.x/T,groundAt(ev.x,ev.y),ev.y/T);
          m.rotation.y=ev.forkYaw;
        }
      }
    }else if(ev.id==='crab_auction'&&m.crab&&ev.disrupted){
      m.crab.position.x=Math.sin(t*10)*2.4;
      m.crab.position.y=.22;
    }else if(ev.id==='seagull_raid'&&m.gulls){
      m.gulls.forEach((g,i)=>{
        animateBird(g,t,i*1.3,true,false);
        const a=t*(ev.disrupted?7:2.4)+i*1.25;
        const r=ev.disrupted?2.4:1.8;
        const h=ev.disrupted?(.85+Math.abs(Math.sin(t*8+i))*1.4):(2.6+(i%2)*.4);
        g.position.set(Math.cos(a)*r,h,Math.sin(a)*r);
        g.rotation.y=-a;
      });
    }else if(ev.id==='dried_fish'&&m.rack&&ev.disrupted){
      m.rack.rotation.x+=(1.42-m.rack.rotation.x)*Math.min(1,dt*10);
    }else if(ev.id==='sandcastle_contest'&&m.castle&&ev.disrupted){
      m.castle.scale.y=Math.max(.18,m.castle.scale.y-dt*2.4);
    }else if(ev.id==='shrimp_paste'&&m.jars&&ev.disrupted){
      m.jars.rotation.z+=(1.35-m.jars.rotation.z)*Math.min(1,dt*10);
    }else if(ev.id==='birdwatching_masters'&&m.birds){
      m.birds.forEach((egret,i)=>{
        animateBird(egret,t,i*1.9,ev.disrupted,!ev.disrupted);
        if(ev.disrupted){
          const a=(t-ev.disruptAt)*2.9+i*2.1,r=3.2;
          egret.position.set(Math.cos(a)*r,2.4+Math.min(2.2,(t-ev.disruptAt)*1.8)+Math.sin(t*5+i)*.35,Math.sin(a)*r);
          egret.rotation.y=-a+P/2;
        }else{
          const a=t*.42+i*2.1;
          egret.position.set((i-1)*1.15+Math.sin(a)*.45,0,1.65+Math.cos(a)*.35);
          egret.rotation.y=Math.cos(a)*.6+P;
        }
      });
    }else if(ev.id==='wetland_sketch'&&m.easels&&ev.disrupted){
      m.easels.forEach((e,i)=>{e.rotation.x+=(1.35-e.rotation.x)*Math.min(1,dt*9);});
    }else if(ev.id==='camping_mattress'&&m.mat&&ev.disrupted){
      if(!ev.matStopped){
        const nz=m.mat.position.z+dt*5.8;
        const wx=ev.x+Math.sin(m.rotation.y||0)*nz*T,wy=ev.y+Math.cos(m.rotation.y||0)*nz*T;
        if(nz>=4.8||!openSpot(wx,wy,14)){
          ev.matStopped=true;
          districtImpact(ev,wx,wy,{r:1.7,amount:7,shake:.28,label:'充气床垫弹射撞毁'});
        }else{
          m.mat.position.z=nz;
          m.mat.position.y=.4+Math.abs(Math.sin(t*14))*.45;
          m.mat.rotation.y+=dt*7;
        }
      }
    }else if(ev.id==='cliff_meditation'&&m.actors&&ev.disrupted){
      m.actors.forEach((a,i)=>{
        const dir=(i-2)*.45;
        a.position.x+=Math.sin(dir)*dt*3.2;
        a.position.z+=Math.cos(dir)*dt*3.2;
        a.position.y=Math.abs(Math.sin(t*11+i))*.65; // 保持盘腿像青蛙一样蹦着逃跑
      });
    }else if(ev.id==='wig_escape'&&m.wig&&ev.disrupted){
      if(ev.victim&&!ev.victim.dead){
        m.wig.position.set((ev.victim.x-ev.x)/T,.58,(ev.victim.y-ev.y)/T);
      }else{
        m.wig.position.x+=dt*3.5;
        m.wig.position.y=1.2+Math.sin(t*9)*.35;
      }
      m.wig.rotation.y+=dt*6;
    }else if(ev.id==='tidal_selfie'&&m.wave&&ev.disrupted){
      m.wave.visible=true;
      m.wave.position.z=-2+Math.min(4.2,(t-ev.disruptAt)*4.5);
    }else if(ev.id==='rc_regatta'&&m.boats){
      m.boats.forEach((b,i)=>{
        const sp=ev.disrupted?7.5:1.8,a=t*sp+i*2.1,r=ev.disrupted?2.6:1.2;
        b.position.set(Math.cos(a)*r,0,Math.sin(a)*r+.8);
        b.rotation.y=-a;
      });
    }else if(ev.id==='windchime_alley'&&m.chimes){
      const amp=ev.disrupted?1.1:.16,sp=ev.disrupted?26:4;
      m.chimes.forEach((c,i)=>{c.rotation.z=Math.sin(t*sp+i)*amp;});
    }else if(ev.id==='robot_launch'&&m.bot&&ev.disrupted){
      if(!ev.botDown){
        if(t-ev.disruptAt>=1.8){
          ev.botDown=true;
          m.bot.rotation.set(1.38,0,.45);
          m.bot.position.y=.22;
          districtImpact(ev,ev.x,ev.y,{r:1.9,amount:9,blast:true,glass:true,shake:.35,label:'发布会防摔机器人失控砸毁舞台'});
        }else{
          m.bot.rotation.z=Math.sin(t*14)*1.15;
          m.bot.rotation.y+=dt*12;
          m.bot.position.y=.25+Math.abs(Math.sin(t*10))*.35;
        }
      }
    }else if(ev.id==='geiger_panic'&&m.helmet&&ev.disrupted){
      m.helmet.position.y+=dt*3.2;
      m.helmet.rotation.z+=dt*10;
    }else if(ev.id==='zero_days_sign'&&m.zero&&ev.disrupted){
      m.zero.visible=Math.floor(t*10)%2===0;
    }
    // 冲刺撞击直接搅乱随机事件
    if(!ev.disrupted&&rat.dashT>0&&allowed()&&gap(rat,ev)<1.9*T){
      disruptEvent(ev,'dash');
    }
  }

  // ---- 地铁站台 / 车厢随机奇遇（站台吉他卖艺 / 早高峰挤门 / 车厢急刹大摆锤，人物全部接入真实 EventNPCs） ----
  const _metroV=new THREE.Vector3();
  const METRO_EVENTS={
    metro_busker:{
      id:'metro_busker',modes:['platform','hall'],name:'站台吉他卖艺',
      label:'往琴盒里投一坨重磅打赏',
      announce:'地铁站台响起忧郁吉他声，天鹅绒琴盒敞开等你打赏！',
      npcs:[
        {name:'站台吉他卖艺青年',look:'artist',ai:'performer',dx:0,dz:0,idleLines:['这首民谣献给早高峰的打工人…'],disruptLines:['弦都吓断了！谁往我琴盒里投的重磅打赏？！']},
        {name:'鼓掌乘客甲',look:'worker',ai:'rider_passenger',dx:-1.05,dz:1.65,idleLines:['弹得真走心！'],disruptLines:['太先锋的行为艺术了！收下硬币！']},
        {name:'鼓掌乘客乙',look:'shopper',ai:'rider_passenger',dx:0,dz:1.95,idleLines:['站台还有免费演出听！'],disruptLines:['大师！请收下我的打赏！！']},
        {name:'鼓掌乘客丙',look:'influencer',ai:'rider_passenger',dx:1.05,dz:1.65,idleLines:['发个短视频点赞！'],disruptLines:['今天刷到最炸裂的地铁现场！']}
      ],
      build:()=>{
        const g=new THREE.Group();
        g.name='地铁奇遇 · 站台吉他卖艺';
        const stand=makeModel('吉他立架与音箱',(box,cyl)=>{
          box(0x28323e,-.55,.22,0,.38,.42,.28);
          cyl(0x525c66,.55,.55,0,.03,1.1);
          box(0xd9943b,.55,.68,.06,.34,.46,.1); // 靠架木吉他
        });
        const gcase=makeModel('敞开天鹅绒琴盒',(box,cyl)=>{
          box(0x22272e,0,.08,.95,.92,.14,.46);
          box(0x9b1f2e,0,.16,.95,.82,.04,.38); // 红丝绒内衬
          box(0x22272e,0,.32,.71,.92,.44,.06,0,0,-.22); // 掀开盒盖
          cyl(0xffd24c,-.18,.19,.95,.05,.02);
          cyl(0xffe985,.12,.19,.99,.05,.02);
          cyl(0xffd24c,.26,.19,.91,.05,.02);
        });
        const poopInCase=makeModel('琴盒重磅打赏',(box,cyl,sph)=>{
          sph(0x6b3a1c,0,.24,.95,.16,.11,.16);
          sph(0x7c4623,0,.32,.95,.11,.09,.11);
          sph(0x8a512a,0,.39,.95,.06,.06,.06);
        });
        poopInCase.visible=false;
        g.gcase=gcase;g.poopInCase=poopInCase;
        g.add(stand,gcase,poopInCase);
        return g;
      }
    },
    metro_rush_door:{
      id:'metro_rush_door',modes:['platform'],name:'早高峰挤门拉锯战',
      label:'在挤门阵脚下搅局',
      announce:'早高峰车门拉锯战爆发！四名背包通勤族正拼死挤门！',
      npcs:[
        {name:'挤门通勤族甲',look:'worker',ai:'rider_passenger',dx:-.75,dz:-.25,idleLines:['往里再挤挤！还能上！'],disruptLines:['别挤了！我的公文包被门夹成风扇了！']},
        {name:'挤门通勤族乙',look:'programmer',ai:'rider_passenger',dx:-.25,dz:.28,idleLines:['打卡还有五分钟！'],disruptLines:['谁踩我脚了？！']},
        {name:'挤门通勤族丙',look:'worker',ai:'rider_passenger',dx:.25,dz:-.25,idleLines:['先下后上啊大哥！'],disruptLines:['我的衬衫和早饭全完了！']},
        {name:'挤门通勤族丁',look:'shopper',ai:'rider_passenger',dx:.75,dz:.28,idleLines:['让一让让我挤进去！'],disruptLines:['全员散架啦！！']}
      ],
      build:()=>{
        const g=new THREE.Group();
        g.name='地铁奇遇 · 早高峰挤门拉锯战';
        const briefcase=makeModel('被夹公文包',(box)=>{
          box(0x6b3f21,0,.78,-.56,.46,.34,.12);
          box(0xd9a73b,0,.98,-.56,.16,.06,.05);
        });
        g.briefcase=briefcase;
        g.add(briefcase);
        return g;
      }
    },
    metro_cabin_swing:{
      id:'metro_cabin_swing',modes:['train'],name:'车厢急刹大摆锤',
      label:'绊倒买菜大妈推车',
      announce:'车厢过道惊现满载香蕉买菜推车与摇晃吊环通勤族！',
      npcs:[
        {name:'吊环通勤族甲',look:'worker',ai:'rider_passenger',dx:-.85,dz:0,carOffset:{dx:-.85,dz:0},idleLines:['抓紧吊环，这趟车刹车特猛…'],disruptLines:['急刹！！变大摆锤啦！！']},
        {name:'吊环通勤族乙',look:'programmer',ai:'rider_passenger',dx:.85,dz:0,carOffset:{dx:.85,dz:0},idleLines:['早高峰站着也能睡…'],disruptLines:['抓稳吊环别踩香蕉皮！！']},
        {name:'买菜抢座大妈',look:'elder',ai:'rider_passenger',dx:0,dz:.55,carOffset:{dx:0,dz:.55},idleLines:['刚抢的特价香蕉，这车怎么晃来晃去！'],disruptLines:['我的特价香蕉滚满过道啦！！']}
      ],
      build:()=>{
        const g=new THREE.Group();
        g.name='地铁奇遇 · 车厢急刹大摆锤';
        const trolley=makeModel('买菜格子推车',(box,cyl)=>{
          box(0xd94848,0,.48,0,.44,.58,.36);
          box(0xffdf4f,0,.82,0,.36,.16,.28); // 满车特价香蕉
          cyl(0x4f5a66,0,.72,-.22,.03,.9); // 拉杆
          cyl(0x22272e,-.2,.12,0,.11,.06,0,0,P/2);
          cyl(0x22272e,.2,.12,0,.11,.06,0,0,P/2);
        });
        g.trolley=trolley;
        g.add(trolley);
        return g;
      }
    }
  };
  function dropRailFood(ev,kind){
    const ox=(Math.random()-.5)*60,oy=(Math.random()-.5)*60;
    if(typeof BAYRAIL!=='undefined'&&BAYRAIL.dropFood&&ev.railRef){
      const food={type:kind,floor:0,fresh:1,t:0,vx:0,vy:0};
      BAYRAIL.dropFood({x:ev.x+ox,y:ev.y+oy,railCar:ev.car||null,railStation:ev.st||null,deckY:ev.baseY||0},food);
      return food;
    }
    return dropFood(ev.x+ox,ev.y+oy,kind);
  }
  function despawnMetroEvent(){
    if(!metroEvt)return;
    metroEvt._removed=true;
    if(typeof EventNPCs!=='undefined')EventNPCs.clear(metroEvt);
    if(metroRoot&&metroEvt.mesh)metroRoot.remove(metroEvt.mesh);
    metroEvt=null;
  }
  function metroCurrentCar(s){
    const cars=s?.train?.cars;
    if(!Array.isArray(cars)||!cars.length)return null;
    let best=cars[0],bestD=Infinity;
    const rx=rat.x/T,rz=rat.y/T;
    for(const c of cars){
      if(!c?.position)continue;
      const d=Math.hypot(c.position.x-rx,c.position.z-rz);
      if(d<bestD){bestD=d;best=c;}
    }
    return best;
  }
  function spawnMetroEvent(evId,overridePos){
    const s=typeof Tide!=='undefined'&&Tide.railState?Tide.railState():null;
    const mode=s?.mode||'platform';
    let spec=evId?METRO_EVENTS[evId]:null;
    if(!spec){
      const list=Object.values(METRO_EVENTS).filter(e=>e.modes.includes(mode));
      if(!list.length)return null;
      spec=list[Math.floor(Math.random()*list.length)];
    }
    despawnMetroEvent();
    attachRoot();
    const mesh=spec.build();
    let wx=rat.x,wy=rat.y,baseY=s?.y||0,car=null,localX=0,localZ=0;
    if(overridePos){
      wx=overridePos.x;wy=overridePos.y;baseY=overridePos.baseY??baseY;
    }else if(spec.id==='metro_cabin_swing'&&(car=metroCurrentCar(s))){
      localX=Math.max(-2.1,Math.min(2.1,(Math.random()-.5)*2.4));
      localZ=0;
      BAYRAIL.carFloorPoint(car,localX,localZ,_metroV);
      wx=_metroV.x*T;wy=_metroV.z*T;baseY=_metroV.y;
      mesh.position.copy(_metroV);
      mesh.quaternion.copy(car.quaternion);
    }else if(s?.mode==='platform'||s?.mode==='hall'){
      const dir=s.dir||1;
      let u=Number.isFinite(s.u)?s.u:0;
      let v=s.mode==='platform'?(dir*(spec.id==='metro_rush_door'?3.18:4.55)):Math.max(-4.2,Math.min(4.2,Number.isFinite(s.v)?s.v:0));
      if(s.mode==='platform'){
        if(spec.id==='metro_rush_door'){
          const gates=[-10.5,-3.5,3.5,10.5];
          u=gates.reduce((a,b)=>Math.abs(b-u)<Math.abs(a-u)?b:a,gates[0]);
        }else{
          u=Math.max(-13.5,Math.min(13.5,u+(u>8?-3.4:3.4)));
        }
      }else{
        u=Math.max((s.st?.hallLeft||-6)+1.8,Math.min(-1.6,u));
      }
      const sp=typeof BAYRAIL!=='undefined'&&BAYRAIL.stationSpot?BAYRAIL.stationSpot(u,v):null;
      if(sp&&Number.isFinite(sp.x+sp.z+sp.y)){
        wx=sp.x*T;wy=sp.z*T;baseY=sp.y;
        mesh.position.set(sp.x,sp.y,sp.z);
        const trackYaw=Math.atan2(sp.dx||1,sp.dz||0);
        mesh.rotation.y=trackYaw+(spec.id==='metro_rush_door'?(dir>0?-P/2:P/2):(dir>0?P/2:-P/2));
      }else{
        const ang=Number.isFinite(rat.ang)?rat.ang:0;
        wx=rat.x+Math.cos(ang)*2.35*T;
        wy=rat.y+Math.sin(ang)*2.35*T;
        mesh.position.set(wx/T,baseY,wy/T);
        mesh.rotation.y=Math.PI/2-ang+P;
      }
    }else{
      const ang=Number.isFinite(rat.ang)?rat.ang:0;
      wx=rat.x+Math.cos(ang)*2.35*T;
      wy=rat.y+Math.sin(ang)*2.35*T;
      mesh.position.set(wx/T,baseY,wy/T);
      mesh.rotation.y=Math.PI/2-ang+P;
    }
    if(!car)mesh.position.set(wx/T,baseY,wy/T);
    metroRoot.add(mesh);
    metroEvt={
      id:spec.id,name:spec.name,label:spec.label,mode:spec.modes[0],
      x:wx,y:wy,baseY,car,st:s?.st||null,railRef:s||null,localX,localZ,
      mesh,born:now(),expire:now()+55,disrupted:false,disruptAt:0,npcs:[]
    };
    if(spec.npcs&&typeof EventNPCs!=='undefined'){
      const yaw=mesh.rotation.y||0,sy=Math.sin(yaw),cy=Math.cos(yaw);
      metroEvt.npcs=EventNPCs.spawnGroup(metroEvt,spec.npcs.map(sp=>{
        let nx=wx+(cy*(sp.dx||0)+sy*(sp.dz||0))*T;
        let ny=wy+(-sy*(sp.dx||0)+cy*(sp.dz||0))*T;
        let deckY=baseY;
        let followOffset=null;
        if(car&&sp.carOffset){
          const cx=localX+sp.carOffset.dx,cz=localZ+sp.carOffset.dz;
          followOffset={dx:cx,dz:cz};
          if(car.position&&car.quaternion){
            BAYRAIL.carFloorPoint(car,cx,cz,_metroV);
            nx=_metroV.x*T;ny=_metroV.z*T;deckY=_metroV.y;
          }
        }
        return {
          ...sp,rail:true,indoor:false,
          x:nx,y:ny,deckY,railStation:s?.st||null,railCar:car||null,
          followOffset,
          ang:Math.atan2(wy-ny,wx-nx)
        };
      }));
    }
    return metroEvt;
  }
  function disruptMetroEvent(ev,via='use'){
    if(!ev||ev.disrupted)return false;
    ev.disrupted=true;ev.disruptAt=now();ev.expire=Math.min(ev.expire,now()+16);
    if(typeof EventNPCs!=='undefined')EventNPCs.disrupt(ev,via);
    const t=now(),spot={x:ev.x,y:ev.y,floor:0};
    const railPeople=(typeof BAYRAIL!=='undefined'&&BAYRAIL.actors?.()?.people)||[];
    const nearRail=railPeople.filter(n=>n&&!n.dead&&Math.hypot(n.x-ev.x,n.y-ev.y)<5.5*T);
    if(ev.id==='metro_busker'){
      if(ev.mesh?.poopInCase)ev.mesh.poopInCase.visible=true;
      sound(ev,'click');
      tell(ev,'观众鼓掌狂扔硬币：太先锋的行为艺术！！吉他手弦都吓断了！','#ffd84d',18);
      for(const n of nearRail)knockPerson(n,ev,'大师！请收下我的硬币！！',2.4);
      dropRailFood(ev,'coffee');dropRailFood(ev,'cheese');
      emitNews('metroBusker',spot);emitQuote('buskerCase');
    }else if(ev.id==='metro_rush_door'){
      sound(ev,'crash');
      tell(ev,'早高峰挤门拉锯战彻底崩盘！公文包被门夹成电风扇！！','#ff9c5a',18);
      for(const n of nearRail)knockPerson(n,ev,'别挤了！我的衬衫和早饭！！',2.8);
      dropRailFood(ev,'cheese');dropRailFood(ev,'coffee');
      emitNews('metroRushDoor',spot);emitQuote('briefcase');
    }else if(ev.id==='metro_cabin_swing'){
      sound(ev,'crash');
      tell(ev,'车厢急刹！买菜推车翻倒香蕉滚满过道，吊环乘客变大摆锤！！','#ffe159',18);
      for(const n of nearRail)knockPerson(n,ev,'抓稳吊环！我的特价香蕉！！',2.8);
      dropRailFood(ev,'banana');dropRailFood(ev,'rice');
      emitNews('metroCabinSwing',spot);
    }
    return true;
  }
  function syncMetroCar(){
    const ev=metroEvt;
    if(!ev?.car)return;
    const pos=BAYRAIL.carFloorPoint(ev.car,ev.localX,ev.localZ,ev.mesh.position);
    ev.mesh.quaternion.copy(ev.car.quaternion);
    ev.x=pos.x*T;ev.y=pos.z*T;ev.baseY=pos.y;
  }
  function tickMetro(dt){
    const railOn=typeof BAYRAIL!=='undefined'&&BAYRAIL.active&&BAYRAIL.active();
    if(metroRoot)metroRoot.visible=!!railOn;
    if(!railOn){
      if(metroEvt)despawnMetroEvent();
      metroModeKey='';
      return;
    }
    const s=typeof Tide!=='undefined'&&Tide.railState?Tide.railState():null;
    const mode=s?.mode||'';
    const key=mode+':'+(s?.st?.id||s?.train?.line?.id||'');
    const t=now();
    if(key!==metroModeKey){
      metroModeKey=key;
      if(metroEvt&&!METRO_EVENTS[metroEvt.id].modes.includes(mode))despawnMetroEvent();
      if(['platform','hall','train'].includes(mode)){
        nextMetroT=Math.min(nextMetroT||t+8,t+7+Math.random()*5);
      }
    }
    if(!metroEvt&&['platform','hall','train'].includes(mode)&&t>=nextMetroT){
      spawnMetroEvent();
      nextMetroT=t+38+Math.random()*18;
    }
    if(!metroEvt)return;
    const ev=metroEvt,m=ev.mesh;
    if(t>=ev.expire){despawnMetroEvent();nextMetroT=t+28;return;}
    if(!m)return;
    if(ev.id==='metro_busker'){
      if(m.busker)m.busker.rotation.z=ev.disrupted?Math.sin(t*18)*.25:Math.sin(t*3.2)*.07;
      if(m.actors)m.actors.forEach((a,i)=>{a.position.y=Math.abs(Math.sin(t*(ev.disrupted?15:4)+i))*(ev.disrupted?.34:.08);});
    }else if(ev.id==='metro_rush_door'){
      if(m.briefcase)m.briefcase.rotation.z=Math.sin(t*(ev.disrupted?28:12))*(ev.disrupted?1.15:.28);
      if(m.actors)m.actors.forEach((a,i)=>{
        if(!ev.disrupted)a.position.z=(i%2?-.28:.28)+Math.sin(t*7+i)*.14;
        else{
          const dir=i<2?-1:1;
          a.position.x+=dir*dt*1.9;
          a.rotation.z+=(dir*1.35-a.rotation.z)*Math.min(1,dt*8);
        }
      });
    }else if(ev.id==='metro_cabin_swing'){
      const amp=ev.disrupted?.78:.18,sp=ev.disrupted?11:2.6;
      if(m.riders)m.riders.forEach((r,i)=>{r.rotation.z=Math.sin(t*sp+i*.8)*amp;});
      if(m.trolley&&ev.disrupted)m.trolley.rotation.z+=(1.42-m.trolley.rotation.z)*Math.min(1,dt*10);
      if(m.granny)m.granny.position.y=ev.disrupted?Math.abs(Math.sin(t*14))*.25:0;
    }
    if(!ev.disrupted&&rat.dashT>0&&gap(rat,ev)<2.1*T){
      disruptMetroEvent(ev,'dash');
    }
  }
  function metroOffer(){
    if(!G3.started||G.over||!G.running||!metroEvt||metroEvt.disrupted)return null;
    const dist=gap(rat,metroEvt);
    if(dist>2.45*T)return null;
    return {
      kind:'railAction',ref:metroEvt,isMetroEvent:true,
      x:metroEvt.x,y:metroEvt.y,label:metroEvt.label,
      anchor:{x:metroEvt.x/T,z:metroEvt.y/T,base:metroEvt.baseY||0,r:.7,h:1.3}
    };
  }
  function metroUse(){
    if(!metroEvt||metroEvt.disrupted||gap(rat,metroEvt)>2.45*T)return false;
    return disruptMetroEvent(metroEvt,'use');
  }

  // ---- 骑电动车送外卖的 NPC（完全接入统一 G.npcs 渲染/状态机/滑倒/气泡逻辑 + 摔车后环卫清场） ----
  const EBIKE_LINES=['我的好评率！！','还有两分钟超时！！','这单白跑了啊！！','顾客千万别给差评！！','我汤洒了啊啊啊！！'];
  const DRIVER_LINES=['外卖小哥看路啊！！','别抢道啊老兄！！','我刚洗的车！！','差一点就刹住了！！'];
  const CLEANER_LINES=['天天赶单翻车，又得我来扫盒饭…','快把车扶起来，别堵车道了！','这满地汤水滑得很，让一让！'];
  function npcSpeak(n,txt,dur=2.8){
    if(!n||!txt)return;
    n.bubble={txt,life:dur,max:dur};
    if(typeof TideSpeech!=='undefined'&&TideSpeech.npc)try{TideSpeech.npc(n,txt,'chat');}catch(_){}
  }
  function spawnDeliveryNpc(role,brand,wx,wy,seed){
    if(typeof spawnNPC!=='function')return null;
    const isY=brand==='yellow';
    const shirtHex=role==='cleaner'?'#f07822':(isY?'#f6be1a':'#1e92f4');
    const hatKind=role==='cleaner'?'cap':'helmet';
    const n=spawnNPC(role==='cleaner'?'cleaner':'commuter',Math.floor(wx/T),Math.floor(wy/T),{seed});
    n.x=wx;n.y=wy;n.floor=0;n.ebikeTemp=true;
    n.kindName=role==='cleaner'?'环卫清场员':(isY?'黄牌外卖骑手':'蓝牌外卖骑手');
    n.carries=role==='rider';
    Object.assign(n.look,{
      top:role==='cleaner'?'reflective':'jacket',
      shirt:shirtHex,pants:'#252d38',
      hatKind,hat:shirtHex,hatColor:shirtHex,
      hasUmb:false,prop:'none',bag:false,phone:role==='rider',
      apron:false,scale:role==='cleaner'?1.0:.98,girth:1.0
    });
    if(typeof npcLookKey==='function')n.look.sig=npcLookKey(n.look);
    const list=streetNpcList();
    if(Array.isArray(list))list.push(n);
    return n;
  }
  function makeEbikeMesh(brand='yellow'){
    const g=new THREE.Group();
    const isY=brand==='yellow';
    const mainCol=isY?0xffc61a:0x1e96ff;
    const accentCol=isY?0x22272e:0xffffff;
    g.name='外卖电动车 · '+(isY?'黄牌车':'蓝牌车');
    const body=makeModel('外卖电驴车身_'+brand,(box,cyl,sph)=>{
      box(mainCol,0,.44,.15,.44,.22,1.22); // 脚踏与底盘
      box(mainCol,0,.78,.68,.46,.58,.24,0,0,-.18); // 前护板
      box(0x28323e,0,.64,-.12,.38,.16,.58); // 坐垫
      box(0x1f252c,0,1.06,.56,.78,.06,.06); // 车把
      box(accentCol,-.32,1.16,.56,.12,.09,.04); // 左后视镜
      box(accentCol,.32,1.16,.56,.12,.09,.04); // 右后视镜
      sph(0xfff4b8,0,.86,.82,.1,.1,.08); // 前大灯
      box(0xe83b3b,0,.58,-.56,.24,.09,.06); // 尾灯
    });
    // 轮轴沿 X 方向（rz = P/2），车轮直立并沿 +Z 正常滚动
    const frontWheel=makeModel('电驴车轮_v2',(box,cyl)=>{
      cyl(0x1b2026,0,0,0,.24,.12,0,P/2,0);
      cyl(0x8899a8,0,0,0,.11,.13,0,P/2,0);
    });
    frontWheel.position.set(0,.24,.64);
    const rearWheel=frontWheel.clone();
    rearWheel.position.set(0,.24,-.52);
    const boxGroup=new THREE.Group();
    boxGroup.position.set(0,.72,-.54);
    const cargo=makeModel('外卖保温箱_'+brand,(box)=>{
      box(mainCol,0,.26,0,.5,.48,.48);
      box(accentCol,0,.26,-.25,.38,.12,.03);
    });
    const lid=makeModel('外卖箱盖_'+brand,(box)=>{
      box(mainCol,0,.04,.24,.52,.08,.5);
    });
    lid.position.set(0,.5,-.24);
    boxGroup.add(cargo,lid);
    const frame=new THREE.Group();
    frame.add(body,frontWheel,rearWheel,boxGroup);
    g.frame=frame;g.frontWheel=frontWheel;g.rearWheel=rearWheel;g.lid=lid;
    g.add(frame);
    return g;
  }
  function pickEbikeSpawn(){
    const rx=rat.x/T,rz=rat.y/T,ry=groundAt(rat.x,rat.y);
    // 同向顺行生成在右侧非机动道旁，不再迎头刷在汽车车头上
    const candidates=[];
    if(typeof CL3!=='undefined'&&CL3.impactCars){
      CL3.impactCars(rx,ry,rz,48,(car)=>{
        if(!car||!car.active||car.highway||Math.abs(car.y-ry)>1.25)return;
        const d=Math.hypot(car.x-rx,car.z-rz);
        if(d>=16&&d<=44)candidates.push(car);
      });
    }
    if(candidates.length){
      const c=candidates[Math.floor(Math.random()*candidates.length)];
      const recklessRate=typeof WorldEncounters!=='undefined'&&WorldEncounters.theme?Math.min(.65,WorldEncounters.theme().ebikeReckless*.6):.22;
      const reckless=Math.random()<recklessRate;
      const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw);
      const sx=-fz,sz=fx; // 与城市车道 offsetLine 的右侧法向一致
      const behind=-(10+Math.random()*10);
      for(const lateral of [1.65,.85,.35]){
        const tx=c.x+fx*behind+sx*lateral,tz=c.z+fz*behind+sz*lateral;
        if(isRoad(tx,tz)&&isRoad(tx+fx*3,tz+fz*3)&&openSpot(tx*T,tz*T,11)){
          return {x:tx*T,y:tz*T,yaw:c.yaw,reckless};
        }
      }
    }
    for(let tries=0;tries<28;tries++){
      const a=Math.random()*TAU2,dist=15+Math.random()*22;
      const tx=rx+Math.cos(a)*dist,tz=rz+Math.sin(a)*dist;
      if(!isRoad(tx,tz))continue;
      if(!openSpot(tx*T,tz*T,11))continue;
      let bestYaw=null,bestScore=-1;
      for(const yaw of [0,P/2,P,-P/2]){
        const fx=Math.sin(yaw),fz=Math.cos(yaw);
        if(!isRoad(tx+fx*5,tz+fz*5)||!isRoad(tx+fx*2,tz+fz*2))continue;
        // 优先让近侧路沿位于骑手右手边，十字路口随机打破平局。
        const score=Math.random()+Number(!isRoad(tx-fz*1.5,tz+fx*1.5));
        if(score>bestScore){bestScore=score;bestYaw=yaw;}
      }
      if(bestYaw===null)continue;
      return {x:tx*T,y:tz*T,yaw:bestYaw,reckless:Math.random()<.22};
    }
    return null;
  }
  function syncRiderOnBike(eb){
    const r=eb.rider;
    if(!r||!r.ebikeRiding)return;
    const yaw=eb.mesh.rotation.y;
    const fx=Math.sin(yaw),fz=Math.cos(yaw);
    r.x=eb.x-fx*.12*T;
    r.y=eb.y-fz*.12*T;
    r.ang=P/2-yaw;
    r.vx=0;r.vy=0;r.walkSpeed=0;
    r.seatMix=1;
    r.prankLift=.24;
    r.state='walk';
    r.activity=null;
  }
  function spawnEbike(opts){
    attachRoot();
    if(!root)return null;
    const spot=opts&&Number.isFinite(opts.x)?opts:pickEbikeSpawn();
    if(!spot)return null;
    const brand=opts?.brand||(Math.random()<.5?'yellow':'blue');
    const id=++ebikeSeq;
    const mesh=makeEbikeMesh(brand);
    const baseY=groundAt(spot.x,spot.y);
    mesh.position.set(spot.x/T,baseY,spot.y/T);
    mesh.rotation.y=spot.yaw||0;
    root.add(mesh);
    // 正常刷出的外卖骑手一律遵守礼让，绝不无故自撞汽车；仅玩家干预或调试测试显式指定 reckless 时允许冲撞
    const reckless=opts?.reckless===true;
    const baseSpeed=opts?.speed||(reckless?(7.8+Math.random()*1.6):(5.8+Math.random()*1.4));
    const rider=spawnDeliveryNpc('rider',brand,spot.x,spot.y,88000+id*97);
    const eb={
      id,brand,reckless,
      x:spot.x,y:spot.y,baseY,
      yaw:spot.yaw||0,
      speed:baseSpeed,curSpeed:baseSpeed,turnYaw:null,retryAt:0,pass:null,blockedTime:0,
      route:null,nextRoute:now()+.35,junction:false,mergeAt:0,
      mesh,rider,cleaner:null,
      born:now(),expire:now()+75,
      crashed:false,crashAt:0,skidT:0,skidDir:1,fromRat:false,
      slideVx:0,slideVy:0,shoutCd:now()+4+Math.random()*5,
      phase:Math.random()*TAU2,
      riderUpsetSpoke:false,
      cleanerPhase:null,cleanerStartX:0,cleanerStartY:0,cleanerArriveAt:0,
      cleanedFood:false,righted:false,rightedAt:0,resumed:false
    };
    if(rider){
      rider.ebike=eb;
      rider.ebikeRiding=true;
      syncRiderOnBike(eb);
    }
    ebikes.push(eb);
    return eb;
  }
  function spawnCleanerFor(eb){
    if(!eb||eb.cleaner)return null;
    let sx=eb.x+Math.cos(eb.yaw+P/2)*8*T, sy=eb.y+Math.sin(eb.yaw+P/2)*8*T;
    for(let i=0;i<16;i++){
      const a=eb.yaw+P/2+i*(TAU2/16), d=(7.2+(i%3)*1.2)*T;
      const cx=eb.x+Math.cos(a)*d, cy=eb.y+Math.sin(a)*d;
      if(openSpot(cx,cy,10)){sx=cx;sy=cy;break;}
    }
    const cl=spawnDeliveryNpc('cleaner',eb.brand,sx,sy,99000+eb.id*131);
    if(!cl)return null;
    cl.ebikeCleaner=eb;
    cl.ang=Math.atan2(eb.y-sy,eb.x-sx);
    eb.cleaner=cl;
    eb.cleanerPhase='approach';
    eb.cleanerStartX=sx;
    eb.cleanerStartY=sy;
    if(gap(eb,rat)<40*T)npcSpeak(cl,'让一让！环卫来清理翻车现场！',2.6);
    return cl;
  }
  function isVisibleToPlayer(o){
    if(!o||!Number.isFinite(o.x)||!Number.isFinite(o.y))return false;
    const d=gap(o,rat);
    if(d<22*T)return true;
    if(d<58*T&&typeof CL3!=='undefined'&&CL3.inView){
      return !!CL3.inView(o.x/T,o.y/T,(o.baseY||0)+1);
    }
    return false;
  }
  function isRiderBusy(n){
    if(!n)return false;
    return !!(n.dead||n.burning||n.onFire||n.launched||
      n.state==='slip'||n.state==='downed'||n.state==='poopBuried'||
      n.state==='poopFaint'||n.state==='burn'||n.state==='flee'||n.state==='rage');
  }
  function releaseTempNpc(n,force=false){
    if(!n)return;
    n.ebike=null;n.ebikeRiding=false;n.ebikePostCrash=null;n.ebikeCleaner=null;
    n.seatMix=0;n.prankLift=0;
    if(force||(!isVisibleToPlayer(n)&&!isRiderBusy(n))){
      detachStreetNpc(n);
    }else if(!strayTempNpcs.includes(n)){
      strayTempNpcs.push(n);
    }
  }
  function removeEbike(eb,force=false){
    if(!eb)return;
    if(root&&eb.mesh)root.remove(eb.mesh);
    if(eb.rider){
      releaseTempNpc(eb.rider,force);
      eb.rider=null;
    }
    if(eb.cleaner){
      releaseTempNpc(eb.cleaner,force);
      eb.cleaner=null;
    }
  }
  function onRiderDisturbed(n){
    if(!n||!n.ebikeRiding)return;
    n.ebikeRiding=false;n.seatMix=0;n.prankLift=0;
    const eb=n.ebike;
    if(eb&&!eb.crashed)crashEbike(eb,'disturb',null,null,true);
  }
  function crashEbike(eb,cause='car',hitCar=null,hitMesh=null,fromRat=false){
    if(!eb||eb.crashed)return false;
    if(eb.resumed){
      eb.righted=false;eb.rightedAt=0;eb.cleanedFood=false;eb.riderUpsetSpoke=false;
      eb.cleanerPhase=null;eb.resumed=false;
      if(eb.cleaner){releaseTempNpc(eb.cleaner,false);eb.cleaner=null;}
    }
    eb.crashed=true;
    eb.turnYaw=null;eb.retryAt=0;eb.pass=null;eb.blockedTime=0;eb.route=null;eb.mergeAt=0;eb.skidT=0;
    eb.crashAt=now();
    eb.expire=now()+24;
    eb.fromRat=!!(fromRat||eb.fromRat);
    if(!eb.fromRat)nextOrganicCrashT=Math.max(nextOrganicCrashT,now()+45+Math.random()*30);
    const fx=Math.sin(eb.yaw),fz=Math.cos(eb.yaw);
    eb.slideVx=fx*eb.curSpeed*T*.35;
    eb.slideVy=fz*eb.curSpeed*T*.35;
    if(eb.mesh?.lid)eb.mesh.lid.rotation.x=-1.65;
    const line=EBIKE_LINES[eb.id%EBIKE_LINES.length];
    // 骑手立即释放进统一 G.npcs 摔倒/滑行物理（由 game/npc.js 接管滑倒、爬起、受惊、气泡）
    const r=eb.rider;
    if(r){
      const prevX=Number.isFinite(r.x)?r.x:eb.x, prevY=Number.isFinite(r.y)?r.y:eb.y;
      r.ebikeRiding=false;
      r.ebikePostCrash=eb;
      r.seatMix=0;
      r.prankLift=0;
      // 安全落点：避免翻车时把骑手直接塞进墙体/建筑内部
      const candidates=[
        [eb.x+fx*.55*T,eb.y+fz*.55*T],
        [eb.x+fz*.5*T,eb.y-fx*.5*T],
        [eb.x-fz*.5*T,eb.y+fx*.5*T],
        [eb.x,eb.y]
      ];
      let placed=false;
      for(const [cx,cy] of candidates){
        if(openSpot(cx,cy,11)){r.x=cx;r.y=cy;placed=true;break;}
      }
      if(!placed){r.x=prevX;r.y=prevY;}
      if(typeof resolveTile==='function')resolveTile(r,11,prevX,prevY);
      r.ang=P/2-eb.mesh.rotation.y;
      r.vx=0;r.vy=0;
      if(!r.dead&&!r.launched){
        r.state='slip';
        r.slipT=Math.max(r.slipT||0,1.9);
        r.slipVx=fx*145;
        r.slipVy=fz*145;
        r.t=0;
      }
      npcSpeak(r,line,3.2);
    }
    const nearPlayer=gap(eb,rat)<40*T;
    if(nearPlayer){
      sound(eb,'crash');
      if(typeof ring==='function')ring(eb.x,eb.y,'#ffb84d',12,135,.4);
      tell(eb,'外卖小哥翻车：'+line,'#ffd24c',17);
    }
    // 飞出 3 个外卖餐盒特效 + 掉落可吃食物
    const foods=['rice','cheese','coffee','banana','chili'];
    for(let i=0;i<3;i++){
      dropFood(eb.x+(Math.random()-.5)*110,eb.y+(Math.random()-.5)*110,foods[(eb.id+i)%foods.length]);
      const boxFx=makeModel('飞出外卖盒',(box)=>{
        box(0xf4f4f0,0,0,0,.28,.16,.22);
        box(eb.brand==='yellow'?0xffc61a:0x1e96ff,0,.09,0,.3,.04,.24);
      });
      const ang=eb.yaw+(i-1)*.75,sp=2.8+Math.random()*1.6;
      const sx=eb.x/T,sy=eb.baseY+.85,sz=eb.y/T;
      addFX(boxFx,1.1,(m,u)=>{
        m.position.set(sx+Math.sin(ang)*sp*u,Math.max(eb.baseY+.1,sy+Math.sin(u*P)*1.6-u*.75),sz+Math.cos(ang)*sp*u);
        m.rotation.set(u*7,u*5,u*6);
      });
    }
    // 派出真实 G.npcs 环卫保洁员赶来清理现场
    spawnCleanerFor(eb);
    // 处理被撞汽车
    if(hitCar){
      if(nearPlayer){
        sound(eb,'horn');
        const cx=(hitCar.x>1200||hitCar.x<-200)?hitCar.x:(hitCar.x*T);
        const cy=(hitCar.z!=null)?(hitCar.z*T):hitCar.y;
        if(Number.isFinite(cx)&&Number.isFinite(cy)){
          tell({x:cx,y:cy},DRIVER_LINES[eb.id%DRIVER_LINES.length],'#ff9c5a',15);
        }
      }
      if(hitCar.speed!=null)hitCar.speed=0;
      if('wait' in hitCar)hitCar.wait=Math.max(hitCar.wait||0,2.8);
      if(eb.fromRat&&hitMesh&&typeof CITYPLAY!=='undefined'&&CITYPLAY.crashTraffic){
        try{CITYPLAY.crashTraffic(hitCar,hitMesh,true,'impact');}catch(_){}
      }
    }
    const spot={x:eb.x,y:eb.y,floor:0};
    if(eb.fromRat||nearPlayer){
      emitNews('ebikeCrash',spot);
      if(eb.fromRat)emitQuote('ebike');
    }
    return true;
  }
  // 由 game/npc.js updateNPCs 统一驱动：翻车后骑手待命/扶车 + 环卫保洁员走来清扫/离开
  function moveEbikeNpc(n,dt,background){
    const t=now();
    if(n.bubble){n.bubble.life-=dt;if(n.bubble.life<=0)n.bubble=null;}
    if(n.ebikeCleaner){
      const eb=n.ebikeCleaner;
      if(!eb||!ebikes.includes(eb)){n.ebikeCleaner=null;return false;}
      const aimX=eb.x+Math.cos(eb.yaw)*1.35*T, aimY=eb.y-Math.sin(eb.yaw)*1.35*T;
      if(eb.cleanerPhase==='approach'){
        const dx=aimX-n.x,dy=aimY-n.y,d=Math.hypot(dx,dy);
        if(d>18){
          const sp=2.8*T;
          n.vx=dx/d*sp;n.vy=dy/d*sp;n.walkSpeed=sp;
          n.x+=n.vx*dt;n.y+=n.vy*dt;
          n.ang=Math.atan2(dy,dx);
          n.stepPhase=(n.stepPhase||0)+dt*7.5;
          n.state='walk';n.activity=null;
        }else{
          eb.cleanerPhase='sweep';eb.cleanerArriveAt=t;
          n.state='mop';n.vx=0;n.vy=0;n.walkSpeed=0;
          n.ang=Math.atan2(eb.y-n.y,eb.x-n.x);
          if(!background&&gap(eb,rat)<36*T)npcSpeak(n,CLEANER_LINES[eb.id%CLEANER_LINES.length],3.0);
        }
      }else if(eb.cleanerPhase==='sweep'){
        n.state='mop';n.vx=0;n.vy=0;n.walkSpeed=0;
        n.ang=Math.atan2(eb.y-n.y,eb.x-n.x)+Math.sin(t*3)*.3;
        if(!eb.cleanedFood&&t-eb.cleanerArriveAt>2.6){
          eb.cleanedFood=true;
          if(Array.isArray(G.foods)){
            for(let fi=G.foods.length-1;fi>=0;fi--){
              const fd=G.foods[fi];
              if(fd&&fd.floor===0&&gap(fd,eb)<3.8*T)G.foods.splice(fi,1);
            }
          }
        }
        if(t-eb.cleanerArriveAt>4.8){
          eb.cleanerPhase='leave';
          eb.righted=true;
          eb.rightedAt=t;
          n.state='walk';
          if(!background&&gap(eb,rat)<36*T)npcSpeak(n,'清理完毕，骑慢点啊小伙子！',2.6);
          eb.expire=Math.max(eb.expire,t+12);
        }
      }else if(eb.cleanerPhase==='leave'){
        const dx=eb.cleanerStartX-n.x,dy=eb.cleanerStartY-n.y,d=Math.hypot(dx,dy)||1;
        const sp=2.4*T;
        const px0=n.x,py0=n.y;
        n.vx=dx/d*sp;n.vy=dy/d*sp;n.walkSpeed=sp;
        n.x+=n.vx*dt;n.y+=n.vy*dt;
        if(typeof resolveTile==='function')resolveTile(n,11,px0,py0);
        n.ang=Math.atan2(dy,dx);
        n.stepPhase=(n.stepPhase||0)+dt*6.5;
        n.state='walk';n.activity=null;
        if(gap(n,eb)>10*T&&!isVisibleToPlayer(n)){
          eb.cleaner=null;
          releaseTempNpc(n,true);
        }
      }
      return true;
    }
    if(n.ebikePostCrash){
      const eb=n.ebikePostCrash;
      if(!eb||!ebikes.includes(eb)){n.ebikePostCrash=null;return false;}
      if(!eb.righted){
        if(!eb.riderUpsetSpoke){
          eb.riderUpsetSpoke=true;
          if(!background&&gap(eb,rat)<36*T)npcSpeak(n,'完了完了！保洁师傅帮我搭把手啊！！',2.8);
        }
        n.vx=0;n.vy=0;n.walkSpeed=0;n.seatMix=0;
        n.ang=Math.atan2(eb.y-n.y,eb.x-n.x);
        n.activity='phoneCheck';n.activityPhase=((t-eb.crashAt)*.35)%1;
      }else{
        const tx=eb.x-Math.cos(eb.yaw)*1.1*T,ty=eb.y+Math.sin(eb.yaw)*1.1*T;
        const dx=tx-n.x,dy=ty-n.y,d=Math.hypot(dx,dy);
        if(d>14){
          const sp=2.2*T;
          const px0=n.x,py0=n.y;
          n.vx=dx/d*sp;n.vy=dy/d*sp;n.walkSpeed=sp;
          n.x+=n.vx*dt;n.y+=n.vy*dt;
          if(typeof resolveTile==='function')resolveTile(n,11,px0,py0);
          n.ang=Math.atan2(dy,dx);
          n.stepPhase=(n.stepPhase||0)+dt*6;
          n.activity=null;
        }else if(t-(eb.rightedAt||eb.crashAt)>=2.2&&!n.dead&&!n.burning&&!n.onFire&&!n.launched){
          // 车扶正且骑手缓过来后重新跨上电驴骑走，而不是站在原地突然消失
          eb.crashed=false;
          eb.resumed=true;
          eb.curSpeed=Math.min(eb.speed,5.5);
          eb.expire=Math.max(eb.expire,t+30);
          n.ebikeRiding=true;
          n.ebikePostCrash=null;
          n.ebike=eb;
          n.activity=null;
          syncRiderOnBike(eb);
          if(!background&&gap(eb,rat)<36*T)npcSpeak(n,'还好车没坏，赶紧送下一单！',2.4);
        }else{
          n.vx=0;n.vy=0;n.walkSpeed=0;
          n.ang=Math.atan2(eb.y-n.y,eb.x-n.x);
          n.activity='shrug';n.activityPhase=((t-eb.crashAt)*.4)%1;
        }
      }
      return true;
    }
    return false;
  }
  function pickEbikeTurn(eb,step){
    // 近处和沿途都要能通过，避免隔着路障选中另一侧的空地。
    const near=Math.min(step/T,.2);
    for(const off of [.45,-.45,P/2,-P/2,P]){
      const yaw=eb.yaw+off,dx=Math.sin(yaw)*T,dy=Math.cos(yaw)*T;
      if(off!==P&&!isRoad((eb.x+dx*2.4)/T,(eb.y+dy*2.4)/T))continue;
      if(!openSpot(eb.x+near*dx,eb.y+near*dy,12))continue;
      let clear=true;
      for(let i=1;i<=8;i++){
        if(!openSpot(eb.x+dx*i*.3,eb.y+dy*i*.3,12)){clear=false;break;}
      }
      if(clear)return yaw;
    }
    return null;
  }
  // 以原行驶方向为基准检查侧移和回正后的路段。贴住车头时允许向外脱离。
  function ebikePathClear(eb,cars,side,forward,road,startSide=0){
    const fx=Math.sin(eb.yaw),fz=Math.cos(eb.yaw);
    const count=Math.ceil(Math.hypot(side,forward)/.25);
    for(let i=1;i<=count;i++){
      const x=startSide+side*i/count,z=forward*i/count;
      const tx=eb.x/T+x*fz+z*fx,tz=eb.y/T-x*fx+z*fz;
      if((road&&!isRoad(tx,tz))||!openSpot(tx*T,tz*T,12))return false;
      for(const c of cars){
        if(Math.abs(c.side-x)>=c.width||Math.abs(c.front-z)>=c.length)continue;
        if((c.side-startSide)*side+c.front*forward>1e-6)return false;
      }
    }
    return true;
  }
  function yieldEbike(eb,cars,blocker,t){
    eb.mergeAt=0;eb.nextRoute=t+1.8;
    const away=blocker.side>.01?-1:1;
    // 1. 优先在路面绕行避让
    for(const sign of [away,-away]){
      const side=blocker.side+sign*(blocker.width+.35);
      if(!ebikePathClear(eb,cars,side,0,true)||!ebikePathClear(eb,cars,0,2,true,side))continue;
      eb.pass={yaw:eb.yaw,left:Math.abs(side),road:true};
      eb.turnYaw=eb.yaw+sign*P/2;
      return;
    }
    // 2. 窄路两侧无路面余量时，借路肩/人行道侧让，避免被前后汽车夹在路中央僵死
    for(const sign of [away,-away]){
      const side=blocker.side+sign*(blocker.width+.35);
      if(!ebikePathClear(eb,cars,side,0,false)||!ebikePathClear(eb,cars,0,2,false,side))continue;
      eb.pass={yaw:eb.yaw,left:Math.abs(side),road:false};
      eb.turnYaw=eb.yaw+sign*P/2;
      return;
    }
    if(ebikePathClear(eb,cars,0,-2.4,false))eb.turnYaw=eb.yaw+P;
    else{
      // 3. 后方也被跟车堵住无法掉头时，直接找侧向可通行空位退出车道
      for(const sign of [away,-away]){
        if(ebikePathClear(eb,cars,sign*2.0,0,false)){
          eb.pass={yaw:eb.yaw,left:2.0,road:false};
          eb.turnYaw=eb.yaw+sign*P/2;
          return;
        }
      }
      eb.retryAt=t+.35;
    }
  }
  // 局部坐标中正侧向为左。沿平滑曲线换道，车头在两端与道路平行。
  function laneOffset(side,u){return side*u*u*(3-2*u);}
  function rideClear(eb,cars,side,front,seconds,shoulder){
    const fx=Math.sin(eb.yaw),fz=Math.cos(eb.yaw);
    const x=eb.x/T+side*fz+front*fx,z=eb.y/T-side*fx+front*fz;
    if(!isRoad(x,z)){
      if(!shoulder||(!isRoad(x+fz,z-fx)&&!isRoad(x-fz,z+fx))||!npcPassable(x*T,z*T,12))return false;
    }else if(!openSpot(x*T,z*T,12))return false;
    for(const c of cars){
      if(Math.abs(c.side+c.vSide*seconds-side)<c.width&&
         Math.abs(c.front+c.vFront*seconds-front)<c.length)return false;
    }
    return true;
  }
  function chooseRide(eb,cars,blocker,t){
    const fx=Math.sin(eb.yaw),fz=Math.cos(eb.yaw);
    const road=(side,front)=>isRoad(eb.x/T+side*fz+front*fx,eb.y/T-side*fx+front*fz);
    const offRoad=!road(0,0);
    if(offRoad&&!eb.mergeAt){eb.nextRoute=t+.25;return;}
    const left=road(4,0)&&road(2,0)&&!road(4,-4);
    const right=road(-4,0)&&road(-2,0)&&!road(-4,-4);
    const junction=!offRoad&&(left||right),entering=junction&&!eb.junction;
    eb.junction=junction;
    eb.nextRoute=t+.12;
    const end=!road(0,2);
    if(junction&&(end||entering&&Math.random()<(eb.reckless?.68:.42))){
      const first=Math.random()<.5?1:-1;
      for(const sign of [first,-first]){
        if(!(sign>0?left:right)||!ebikePathClear(eb,cars,sign*4,0,true))continue;
        eb.turnYaw=eb.yaw+sign*P/2;
        eb.mergeAt=0;eb.nextRoute=t+1.15;
        return;
      }
    }
    if(junction||end&&!offRoad)return;
    const merge=offRoad||eb.mergeAt>0;
    if(merge&&t<eb.mergeAt)return;
    const overtake=blocker&&blocker.along>.7&&blocker.vFront>.4&&blocker.vFront<eb.speed*.85;
    if(!merge&&!overtake&&Math.random()>(eb.reckless?.14:.055))return;
    const first=merge?(offRoad&&road(1,0)?1:-1):overtake?(blocker.side>0?-1:1):Math.random()<.5?1:-1;
    const shoulder=offRoad||!merge&&eb.reckless&&Math.random()<.35;
    const length=eb.reckless?3:4;
    for(const sign of merge?[first]:[first,-first]){
      for(const width of [2.4,1.8,1.2,.75]){
        const side=sign*width;
        if(merge&&!road(side,length))continue;
        if(overtake&&Math.abs(side-blocker.side)<blocker.width)continue;
        let clear=true;
        for(let i=1;i<=20;i++){
          const front=length*i/16,offset=laneOffset(side,Math.min(1,i/16));
          if(!rideClear(eb,cars,offset,front,front/eb.speed,shoulder)){clear=false;break;}
        }
        if(!clear)continue;
        eb.route={side,length,progress:0,shoulder};
        const needsMerge=(!merge&&sign>0)||!road(side,length);
        eb.mergeAt=needsMerge?t+length/eb.speed+.65:0;
        return;
      }
    }
    if(merge&&road(0,0)&&!road(-.75,0))eb.mergeAt=0;
  }
  function tickEbikes(dt){
    if(G.inBuilding||G.floor||rat.deck||BAYRAIL.active())return;
    const t=now();
    for(let si=strayTempNpcs.length-1;si>=0;si--){
      const sn=strayTempNpcs[si];
      const list=streetNpcList();
      if(!sn||(Array.isArray(list)&&!list.includes(sn)&&(!Array.isArray(G.npcs)||!G.npcs.includes(sn)))){
        strayTempNpcs.splice(si,1);
        continue;
      }
      if(!isVisibleToPlayer(sn)&&!isRiderBusy(sn)){
        detachStreetNpc(sn);
        strayTempNpcs.splice(si,1);
      }
    }
    const cap=typeof WorldEncounters!=='undefined'&&WorldEncounters.theme?Math.max(2,Math.min(4,WorldEncounters.theme().ebikeCap-3)):2;
    if(ebikes.length<cap&&t>=nextEbikeT){
      spawnEbike();
      nextEbikeT=t+(cap>2?7:11)+Math.random()*6;
    }
    for(let i=ebikes.length-1;i>=0;i--){
      const eb=ebikes[i];
      if(!eb.mesh){
        removeEbike(eb,false);
        ebikes.splice(i,1);
        continue;
      }
      if(eb.crashed&&eb.rider&&isRiderBusy(eb.rider)){
        eb.expire=Math.max(eb.expire,t+8);
      }
      const farAway=gap(eb,rat)>68*T;
      if(farAway||(t>=eb.expire&&!isVisibleToPlayer(eb)&&(!eb.rider||!isVisibleToPlayer(eb.rider)))){
        removeEbike(eb,false);
        ebikes.splice(i,1);
        continue;
      }
      if(t>=eb.expire)eb.expire=t+4;
      if(eb.crashed){
        const elapsed=t-eb.crashAt;
        const u=Math.min(1,elapsed/1.05);
        const nx=eb.x+eb.slideVx*dt*(1-u),ny=eb.y+eb.slideVy*dt*(1-u);
        if(openSpot(nx,ny,12)){eb.x=nx;eb.y=ny;}
        else{eb.slideVx=0;eb.slideVy=0;}
        eb.baseY=groundAt(eb.x,eb.y);
        eb.mesh.position.set(eb.x/T,eb.baseY,eb.y/T);
        const targetRoll=eb.righted?0:1.42;
        const targetLift=eb.righted?0:.18;
        eb.mesh.frame.rotation.z+=(targetRoll-eb.mesh.frame.rotation.z)*Math.min(1,dt*8);
        eb.mesh.frame.position.y+=(targetLift-eb.mesh.frame.position.y)*Math.min(1,dt*8);
        if(eb.righted&&eb.mesh.lid)eb.mesh.lid.rotation.x+=(0-eb.mesh.lid.rotation.x)*Math.min(1,dt*8);
        continue;
      }

      // 正常/赶单巡航或踩屎打滑（含扶正重新骑行后车身与箱盖平滑归位）
      if(eb.mesh.frame.position.y)eb.mesh.frame.position.y+=(0-eb.mesh.frame.position.y)*Math.min(1,dt*8);
      if(eb.mesh.lid&&eb.mesh.lid.rotation.x)eb.mesh.lid.rotation.x+=(0-eb.mesh.lid.rotation.x)*Math.min(1,dt*8);
      if(eb.skidT>0){
        eb.turnYaw=null;eb.retryAt=0;eb.pass=null;eb.blockedTime=0;eb.route=null;eb.mergeAt=0;
        eb.skidT-=dt;
        eb.yaw+=eb.skidDir*dt*4.8;
        eb.mesh.frame.rotation.z=Math.sin(t*24)*.42;
        if(eb.skidT<=0){crashEbike(eb,'poop',null,null,true);continue;}
      }else{
        eb.mesh.frame.rotation.z=Math.sin(t*2.2+eb.phase)*.05*Math.min(1,eb.curSpeed/3);
      }

      // 主动检测前方车辆：正常骑手会刹车避让，只有极少赶单失误（且满足冷却）才会撞车
      let hitCar=null,hitMesh=null,blocker=null,aheadSpd=eb.speed;
      const fx=Math.sin(eb.yaw),fz=Math.cos(eb.yaw),cars=[];
      const organicAllowed=eb.reckless&&t>=nextOrganicCrashT;
      function inspect(car,mesh,dx,dz,ux,uz,speed,length,width,hitRadius){
        const front=dx*fx+dz*fz,side=dx*fz-dz*fx;
        const along=ux*fx+uz*fz,cross=Math.abs(ux*fz-uz*fx);
        const c={front,side,along,vFront:speed*along,vSide:speed*(ux*fz-uz*fx),
          width:Math.max(1.65,(width*Math.abs(along)+length*cross)/2+.5),
          length:(length*Math.abs(along)+width*cross)/2+.65};
        cars.push(c);
        if(front>0&&front<5.2&&Math.abs(side)<c.width){
          if(!blocker||front<blocker.front)blocker=c;
          aheadSpd=Math.min(aheadSpd,Math.max(0,speed*along*.85));
        }
        const carDist=Math.hypot(dx,dz);
        if(!hitCar&&carDist<hitRadius){
          if(organicAllowed||eb.fromRat||eb.skidT>0){
            hitCar=car;hitMesh=mesh;
          }else if(front>-0.35&&!eb.pass&&!eb.route&&eb.turnYaw===null){
            // 仅对前方/侧前方逼近的汽车刹停（绝不因后方跟车停死）；仅在真正侵入车身内部时才侧向推出
            aheadSpd=0;
            if(carDist<1.25){
              eb.curSpeed=0;
              const pushSide=side>=0?-1:1;
              const px=eb.x+fz*pushSide*12, py=eb.y-fx*pushSide*12;
              if(typeof isBlockedAt!=='function'||!isBlockedAt(px,py,12)){eb.x=px;eb.y=py;}
            }
          }
        }
      }
      if(typeof CL3!=='undefined'&&CL3.impactCars){
        CL3.impactCars(eb.x/T,eb.baseY,eb.y/T,7,(car,mesh)=>{
          if(!car?.active||car.effect?.exploded)return;
          inspect(car,mesh,car.x-eb.x/T,car.z-eb.y/T,Math.sin(car.yaw),Math.cos(car.yaw),
            car.speed||0,car.length3||3.8,car.width3||1.8,1.65);
        });
      }
      if(!hitCar&&Array.isArray(G.cars)){
        for(const c of G.cars){
          if(!c||c.crashed||c.floor||Math.abs((c.deckY||0)-eb.baseY)>1.12)continue;
          const dx=(c.x-eb.x)/T,dz=(c.y-eb.y)/T;
          if(dx*dx+dz*dz>49)continue;
          const dir=carFwd(c);
          inspect(c,null,dx,dz,dir?.[0]??fx,dir?.[1]??fz,dir?(c.speed||0)/T:0,
            c.w/T||3.8,c.h/T||1.8,2);
        }
      }
      if(hitCar){
        crashEbike(eb,'car',hitCar,hitMesh,eb.fromRat);
        continue;
      }
      const yielding=blocker&&!organicAllowed&&!eb.skidT;
      if(!eb.skidT&&!eb.pass&&!eb.route&&eb.turnYaw===null&&t>=eb.retryAt&&t>=eb.nextRoute&&
         (!blocker||aheadSpd>=.4))chooseRide(eb,cars,blocker,t);
      const stopped=yielding&&!eb.route&&aheadSpd<.4&&!eb.pass&&eb.turnYaw===null;
      eb.blockedTime=stopped?eb.blockedTime+dt:0;
      if(stopped&&t>=eb.retryAt&&(blocker.along<-.5||eb.blockedTime>=1.2)){
        yieldEbike(eb,cars,blocker,t);
        eb.curSpeed=0;
      }
      const targetSpd=eb.route?eb.speed:eb.pass?Math.min(4,eb.speed):yielding?aheadSpd:eb.speed;
      eb.curSpeed+=(targetSpd-eb.curSpeed)*Math.min(1,dt*6);

      const step=Math.min(eb.curSpeed*dt,eb.pass?.left??Infinity)*T;
      let steer=0;
      if(eb.turnYaw!==null){
        // 一次只执行一个转向，车身和骑手共用同一朝向。
        const delta=eb.turnYaw-eb.yaw,limit=4.2*dt;
        if(Math.abs(delta)<=limit){eb.yaw=eb.turnYaw;eb.turnYaw=null;}
        else eb.yaw+=Math.sign(delta)*limit;
        eb.curSpeed=0;
      }else if(t<eb.retryAt){
        eb.curSpeed=0;
      }else if(eb.pass){
        // 侧移期间仍检查新驶入的车辆，不能沿用转向前的空隙。
        if(ebikePathClear(eb,cars,0,step/T,eb.pass.road!==false)){
          eb.x+=fx*step;eb.y+=fz*step;
          eb.pass.left-=step/T;
        }else eb.pass.left=0;
        if(eb.pass.left<1e-6){
          if(eb.yaw>eb.pass.yaw)eb.mergeAt=t+1.6;
          eb.turnYaw=eb.pass.yaw;eb.pass=null;eb.curSpeed=0;
        }
      }else if(eb.route){
        const r=eb.route,next=Math.min(r.length,r.progress+step/T),u=next/r.length;
        const side=laneOffset(r.side,u)-laneOffset(r.side,r.progress/r.length);
        const front=next-r.progress;
        if(rideClear(eb,cars,side,front,dt,r.shoulder)){
          eb.x+=(fx*front+fz*side)*T;eb.y+=(fz*front-fx*side)*T;
          r.progress=next;
          steer=Math.atan(6*r.side*u*(1-u)/r.length);
        }else{
          eb.curSpeed=0;eb.route=null;eb.mergeAt=t+.4;
        }
        if(!eb.route||u>=1){
          eb.route=null;eb.nextRoute=t+(eb.mergeAt?.15:eb.reckless?.55:1.2);
        }
      }else if(step>0){
        const nx=eb.x+fx*step,ny=eb.y+fz*step;
        if(openSpot(nx,ny,12)){
          eb.x=nx;eb.y=ny;
        }else{
          if(eb.skidT>0){crashEbike(eb,'wall',null,null,eb.fromRat);continue;}
          eb.mergeAt=0;eb.junction=false;
          eb.turnYaw=pickEbikeTurn(eb,step);
          if(eb.turnYaw===null)eb.retryAt=t+.35;
          eb.curSpeed=0;
        }
      }
      eb.baseY=groundAt(eb.x,eb.y);
      eb.mesh.position.set(eb.x/T,eb.baseY,eb.y/T);
      eb.mesh.rotation.y=eb.yaw+steer;
      eb.mesh.frontWheel.rotation.x+=dt*eb.curSpeed*4.2;
      eb.mesh.rearWheel.rotation.x+=dt*eb.curSpeed*4.2;
      syncRiderOnBike(eb);
      if(eb.reckless&&t>=eb.shoutCd&&gap(eb,rat)<18*T){
        eb.shoutCd=t+11;
        if(eb.rider)npcSpeak(eb.rider,'借过借过！还有两分钟超时！',2.2);
      }
      // 玩家踩屎打滑或冲刺撞翻（始终即时响应）
      if(allowed()){
        if(rat.dashT>0&&gap(rat,eb)<1.85*T){
          crashEbike(eb,'dash',null,null,true);continue;
        }
        if(eb.skidT>0)continue;
        for(const poo of G.poops){
          if(poo&&poo.floor===0&&!poo.trail&&gap(poo,eb)<1.25*T){
            eb.skidT=.55;eb.skidDir=Math.random()<.5?1:-1;eb.fromRat=!!poo.fromRat;
            if(eb.rider)npcSpeak(eb.rider,'卧槽车轮打滑了！！',2.2);
            sound(eb,'slip');
            break;
          }
        }
      }
    }
  }

  // ---- 交互与事件监听接口 ----
  function sync(){
    if(run===G.pursuit&&root)return;
    reset();
  }
  function reset(){
    clearRoot();
    run=G.pursuit;
    lastDistrict=null;
    nextEvtT=now()+16+Math.random()*10;
    nextMetroT=now()+8;
    nextEbikeT=now()+6;
    nextOrganicCrashT=now()+28+Math.random()*18;
    recentEvts=[];
    commercialChain=new WeakSet();
    commercialChainCount=0;
    initSewerHoles();
    attachRoot();
    buildPermanentProps();
  }
  function emit(kind,data={}){
    if(kind==='reset'){reset();return;}
    if(!G.pursuit||!G3.started||G.over||!G.running)return;
    sync();
    if(kind==='drop'&&data.p&&data.p.fromRat&&!data.p.trail){
      const p=data.p;
      if(metroEvt&&!metroEvt.disrupted&&gap(p,metroEvt)<3.2*T){
        disruptMetroEvent(metroEvt,'poop');
      }
      if(activeEvt&&!activeEvt.disrupted&&gap(p,activeEvt)<3.2*T){
        disruptEvent(activeEvt,'poop');
      }
      for(const eb of ebikes){
        if(!eb.crashed&&!eb.skidT&&gap(p,eb)<2.4*T){
          eb.skidT=.5;eb.skidDir=Math.random()<.5?1:-1;eb.fromRat=true;
          tell(eb,'谁在路中间拉屎啊刹不住了！！','#ff9c5a',16);
        }
      }
      if(cinemaSpot&&cinemaSpot.cool<=now()&&gap(p,cinemaSpot)<2.4*T){
        triggerProp(cinemaSpot);
      }
      for(const pr of props){
        if(pr.kind==='pigeons'&&pr.cool<=now()&&p.runny>=.85&&gap(p,pr)<3.2*T)triggerProp(pr);
        if((pr.kind==='newsVan'||pr.kind==='artPedestal'||pr.kind==='dinoFossil'||pr.kind==='wetConcrete'||pr.kind==='birdStation')&&pr.cool<=now()&&gap(p,pr)<2.4*T)triggerProp(pr);
        if((pr.kind==='insSign'||pr.kind==='quietBoard')&&pr.cool<=now()&&p.runny>=.85&&gap(p,pr)<3.2*T)triggerProp(pr);
      }
    }
    if(kind==='hole'&&sewerHoles.some(h=>gap(rat,h)<2.2*T)){
      Casebook.event('westHole');
    }
  }
  function offer(){
    if(!G3.started||G.over||!G.running||!allowed())return null;
    sync();
    let best=null,d=1.85*T;
    if(activeEvt&&!activeEvt.disrupted&&activeEvt.label){
      const dist=gap(rat,activeEvt);
      if(dist<=2.1*T){
        best={kind:'district',ref:activeEvt,isEvent:true,x:activeEvt.x,y:activeEvt.y,label:activeEvt.label,r:2.1*T,
          anchor:{x:activeEvt.x/T,z:activeEvt.y/T,h:1.4,height:1.15,r:.65,base:activeEvt.baseY||0}};
        d=dist;
      }
    }
    for(const eb of ebikes){
      if(eb.crashed)continue;
      const dist=gap(rat,eb);
      if(dist<=2.1*T&&dist<d){
        best={kind:'district',ref:eb,isEbike:true,x:eb.x,y:eb.y,label:'吓翻外卖电动车',r:2.1*T,
          anchor:{x:eb.x/T,z:eb.y/T,h:1.3,height:1.1,r:.6,base:eb.baseY||0}};
        d=dist;
      }
    }
    for(const p of props){
      if(!p.label||p.cool>now())continue;
      const dist=gap(rat,p);
      if(dist<=d){
        best={kind:'district',ref:p,isEvent:false,x:p.x,y:p.y,label:p.label,r:1.85*T,
          anchor:{x:p.x/T,z:p.y/T,h:1.3,height:1.05,r:.6,base:p.baseY||0}};
        d=dist;
      }
    }
    return best;
  }
  function use(t){
    if(!t?.ref||!allowed())return false;
    sync();
    if(t.isEbike)return crashEbike(t.ref,'use',null,null,true);
    if(t.isEvent)return disruptEvent(t.ref,'use');
    return triggerProp(t.ref);
  }
  function update(dt){
    if(!G3.started||G.over||!G.running){
      if(root)root.visible=false;
      if(metroRoot)metroRoot.visible=false;
      return;
    }
    if(run!==G.pursuit)reset();
    if(!G3.paused&&dt>0)tickMetro(dt);
    const key=G.inBuilding?(G.inBuilding.id+'/'+(G.inBuilding.level||0)):('street/'+(G.floor||0));
    if(key!==builtKey){
      if(root){
        for(const p of props)if(p.mesh)root.remove(p.mesh);
      }
      buildPermanentProps();
    }
    if(root)root.visible=!G.inBuilding?.riding&&!rat.stairway&&!rat.deck&&!BAYRAIL.active();
    if(G3.paused||!(dt>0)||(root&&!root.visible))return;
    tickProps(dt);
    tickEvent(dt);
    tickEbikes(dt);
    updateFX();
  }
  function target(id){
    if(id==='commercial'){
      const cin=CITY3D.allBuildings.find(b=>b.district==='commercial'&&(b.name==='星光影城'||b.use==='cinema'));
      if(cin?.entrance)return [cin.entrance.x+.5,cin.entrance.y+.5,cin.name];
      const f=CITY3D.fillers.find(x=>x.district==='commercial'&&x.kind==='opencinema');
      if(f)return [f.x0+(f.w||6)*.5,f.y0+(f.h||6)*.5,'骑楼露天影院'];
    }
    if(id==='west'){
      const f=CITY3D.fillers.find(x=>x.district==='residential-west'&&x.kind==='allotment');
      if(f)return [f.x0+(f.w||6)*.5,f.y0+(f.h||6)*.5,'西关里菜园洒水器'];
      if(sewerHoles[0])return [sewerHoles[0].x/T,sewerHoles[0].y/T,sewerHoles[0].name];
    }
    if(id==='downtown'){
      const van=props.find(p=>p.kind==='newsVan');
      if(van)return [van.x/T,van.y/T,'潮湾电视台直播车'];
      return [622,188,'环球金融大厦直播车'];
    }
    if(id==='banyan'){
      const c=CITY3D.fillers.find(x=>x.district==='residential-mid'&&x.kind==='basketball');
      if(c)return [c.x0+(c.w||8)*.5,c.y0+(c.h||8)*.5,'榕荫里街头篮球场'];
      return [449,380,'榕荫里街头篮球场'];
    }
    if(id==='mirror'){
      const mus=CITY3D.allBuildings.find(b=>b.district==='civic-park'&&b.name==='自然博物馆'&&b.entrance);
      if(mus)return [mus.entrance.x+.5,mus.entrance.y+.5,'自然博物馆化石展台'];
      return [732,495,'镜湖公园'];
    }
    if(id==='industrial'){
      const c=CITY3D.allBuildings.find(b=>b.district==='industrial'&&/冷链|恒温|冷库|分拨|物流/.test(b.name)&&b.entrance);
      if(c)return [c.entrance.x+.5,c.entrance.y+.5,c.name];
      return [115,572,'南港工业区'];
    }
    if(id==='waterfront'){
      const pf=(CITY3D.piers||[]).find(x=>x.id==='pier-fish');
      if(pf)return [pf.x0,(pf.y0+pf.y1)*.5,'东埠鱼市活鱼缸'];
      return [934,353,'东埠港'];
    }
    if(id==='village'){
      const st=CITY3D.allBuildings.find(b=>b.district==='cape-village'&&b.name==='鹭湾戏台'&&b.entrance);
      if(st)return [st.entrance.x+.5,st.entrance.y+.5,'鹭湾戏台'];
      return [341,834,'鹭湾渔村'];
    }
    if(id==='cape'){
      const b=CITY3D.allBuildings.find(x=>x.district==='cape-park'&&x.name==='观鸟站'&&x.entrance);
      if(b)return [b.entrance.x+.5,b.entrance.y+.5,'清岬观鸟站'];
      return [755,828,'清岬湿地'];
    }
    if(id==='strand'){
      const lh=(CITY3D.beacons||[]).find(x=>x.id==='cape-light')||{x:970,z:915};
      return [lh.x,(lh.z??lh.y)-4,'青岬灯塔摩斯发报机'];
    }
    if(id==='sailNorth'){
      const nlh=(CITY3D.beacons||[]).find(x=>x.id==='sail-light')||{x:1397,z:55};
      return [nlh.x,(nlh.z??nlh.y)+4,'北角灯塔气象探空气球'];
    }
    if(id==='sailCity'){
      const c=CITY3D.allBuildings.find(b=>b.district==='sail-city'&&b.name==='国际帆船会馆'&&b.entrance);
      if(c)return [c.entrance.x+.5,c.entrance.y+.5,'国际帆船会馆测风风机'];
      const zone=CITY3D.districts.find(d=>d.id==='sail-city');
      return [zone.labelX,zone.labelY,zone.name];
    }
    return null;
  }
  function blocks(users){
    if(G.inBuilding||G.floor)return;
    for(const eb of ebikes){
      if(!eb||eb.crashed)continue;
      // 仅仍在车行道内且未长时间卡死的外卖车需要后车礼让；已靠边/上人行道或卡住超 2.5s 的不堵死整条车道
      if(!isRoad(eb.x/T,eb.y/T)||(eb.blockedTime||0)>=2.5)continue;
      const fx=Math.sin(eb.yaw||0),fz=Math.cos(eb.yaw||0);
      const v=(eb.curSpeed||0)*T;
      users.push({x:eb.x,y:eb.y,vx:fx*v,vy:fz*v,radius:0.45*T,height:eb.baseY||0});
    }
  }
  return {
    update,emit,offer,use,reset,target,blocks,
    metroOffer,metroUse,syncMetroCar,
    holes:()=>{if(!sewerHoles.length)initSewerHoles();return sewerHoles;},
    props:()=>props,
    activeEvent:()=>activeEvt,
    metroEvent:()=>metroEvt,
    ebikes:()=>ebikes,
    crashEbike,
    moveEbikeNpc,
    onRiderDisturbed,
    debugSpawn:(distId,evId,pos)=>{if(run!==G.pursuit)reset();return spawnEvent(distId,evId,pos);},
    debugMetro:(evId,pos)=>{if(run!==G.pursuit)reset();return spawnMetroEvent(evId,pos);},
    debugEbike:(opts)=>{if(run!==G.pursuit)reset();return spawnEbike(opts);}
  };
})();
