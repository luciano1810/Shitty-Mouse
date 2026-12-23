// 帆影码头站。a 从公用梯井朝机场快线，b 顺着楼梯朝码头，单位为米。
// 帆影汇北翼的 3F 站厅与商场同一标高，二者直接共用敞开的地面。
const TIDE_MARINA_STATION=(()=>{
  'use strict';
  const ivory='#ede9da',pale='#d1d8d4',navy='#14394a',steel='#66818a',
    bronze='#b98650',amber='#ffc875',glass='#81c0cf',aqua='#82dece',warm='#fff2cf';
  const form=TIDE_MARINA_FORM,doorway=form.gates.find(g=>g.role==='bridge');
  const x=form.x0+doorway.x,z=form.y0+doorway.z,clear=doorway.width/2-.24,deck=form.storey*doorway.level;
  const fixtures=[];
  const xyz=p=>[p.x,p.y,p.z];
  const up=(p,h)=>({x:p.x,y:p.y+h,z:p.z});
  const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t});
  const mid=(a,b)=>lerp(a,b,.5);

  function build(env,hub){
    if(!hub || hub.stairSide!==1 || !hub.lines.includes('airport'))return null;
    const {city,root}=env;
    const level=hub.accessLevels.findIndex(l=>(!l.id||l.marina)&&Math.abs(l.y-deck)<.01);
    if(level<0)return null;
    const floor=hub.accessLevels[level];
    floor.id=form.id;floor.marina=true;
    const at=(a,b,y=deck)=>({...city.entryPoint(hub,a,b),y});
    const roofGroup=TIDE_KIT.branch(root,'帆影码头站 · 双翼采光顶');
    const roof=new TIDE_KIT.Kit(roofGroup,0);
    canopy(env,hub,at,roof);
    roof.finish();
    const group=TIDE_KIT.branch(root,'帆影汇 · 3F 北翼换乘大厅');
    const k=new TIDE_KIT.Kit(group,0),space=CONTACT3.localSpace();
    const open=()=>typeof TIDE_MARINA!=='undefined'&&TIDE_MARINA.open();
    function inside(a,b){
      // 轿厢、楼梯平台和二者的门洞由 BAYRAIL 按梯门开合另行判定。
      if(!group.visible || Math.abs(a)<1.83&&b> -1.68&&b<8.54)return false;
      const p=at(a,b);
      return form.inWing(p.x,p.z,.27) ||
        (p.z>=z-1&&p.z<=z+.14&&Math.abs(p.x-x)<=clear&&open());
    }
    // 外墙与梯井并不平行。按梯井的四条边依次切去外侧凸片，余下的
    // 矩形即开口。每块石板的上表面都与商场、梯厅和轿厢齐平。
    let polygon=form.wing.map(([X,Z])=>city.entryLocal(hub,X,Z));
    for(const distance of [p=>p.a-1.56,p=>-1.56-p.a,p=>p.b-8.22,p=>-1.4-p.b]){
      const slab=[],rest=[];
      let a=polygon.at(-1),d=distance(a);
      for(const b of polygon){
        const e=distance(b);
        if((e>0)!==(d>0)){
          const w=d/(d-e),p={a:a.a+(b.a-a.a)*w,b:a.b+(b.b-a.b)*w};
          slab.push(p);rest.push(p);
        }
        (e>0?slab:rest).push(b);a=b;d=e;
      }
      polygon=rest;
      if(slab.length<3)continue;
      const points=slab.reverse().map(p=>xyz(at(p.a,p.b,deck-.15)));
      k.panel(points,[0,1,0],.30,'#dfdaca','stone');
      joints(k,points);
    }
    // 轿厢与井壁之间的金属门槛嵌入板边，不能留出能看见 1F 的裂缝。
    for(const [a,b] of [[1.27,1.58],[-1.58,-1.39]]){
      k.panel([[a,-1.39],[a,1.36],[b,1.36],[b,-1.39]].map(
        ([u,v])=>xyz(at(u,v,deck-.052))),[0,1,0],.102,steel,'metal');
    }
    // 仅将墙边加入镜头和身体碰撞，南墙的商场开口从地面至吊顶全部敞开。
    const wall=(a,b)=>{
      const dx=b[0]-a[0],dz=b[1]-a[1];
      const n=dx&&dz?Math.ceil(Math.hypot(dx,dz)/.25):1;
      for(let i=0;i<n;i++)space.box(a[0]+dx*(i+.5)/n,a[1]+dz*(i+.5)/n,
        Math.abs(dx)/n+.08,Math.abs(dz)/n+.08,0,2.59);
    };
    let prev=form.wing.at(-1);
    for(const p of form.wing){
      if(p[1]===z&&prev[1]===z){
        wall(prev,[x+doorway.width/2,z]);wall([x-doorway.width/2,z],p);
      }else wall(prev,p);
      prev=p;
    }
    const parts=[],facility=interior(k,space,at,parts);
    k.finish();
    // 若楼体在玩家停留时倒塌，仍保留通往梯井的撤离路线。离开后
    // 只剩贯通 R、A 与街面的核心筒，不再从梯段重新加载这层商场。
    let previous=false;
    function sync(occupied,inRange=true){
      roofGroup.visible=inRange;
      const visible=inRange&&(open()||occupied&&previous&&group.visible);
      previous=occupied;
      facility.update(visible,occupied);
      if(group.visible===visible)return;
      group.visible=visible;
      for(const part of parts)part._hidden=!visible;
    }
    return {hub,level,x,z,clear,inside,height:()=>deck,space,open,facility,sync};
  }

  // 按每片板的边界截取铺装分缝。在斜向梯井和圆角外墙处自然截断，
  // 不增设碰撞体。以商场主轴为中心，同一网格穿过各片楼板。
  function joints(k,points){
    for(const axis of [0,2]){
      const other=2-axis,step=1.5,origin=axis===0?x:z;
      const coords=points.map(p=>p[axis]),min=Math.min(...coords),max=Math.max(...coords);
      for(let cut=origin+Math.ceil((min-origin)/step)*step;cut<max;cut+=step){
        let prev=points.at(-1);
        const hits=[];
        for(const p of points){
          if((prev[axis]<cut)!==(p[axis]<cut)){
            const t=(cut-prev[axis])/(p[axis]-prev[axis]);
            hits.push(prev[other]+t*(p[other]-prev[other]));
          }
          prev=p;
        }
        if(hits.length!==2)continue;
        const center=(hits[0]+hits[1])/2,length=Math.abs(hits[0]-hits[1]);
        k.box(axis?center:cut,deck+.0008,axis?cut:center,
          axis?length:.012,.001,axis?.012:length,'#bdbbad','stone');
      }
    }
  }

  function interior(k,space,at,parts){
    const services=[],visitors=[];
    const pi=Math.PI,oak='#a66a42',umber='#57392c',tea='#24685d',clay='#a45336';
    const covers=[clay,navy,'#d8b065','#748b80',ivory,'#495e79',tea];
    // 两侧导向线与南厅的铺装在同一条接缝收口。
    // 方向嵌条是毫米级铺装。与物件的实体碰撞分开，低机位不会越过凸边。
    const stripe=(a,b,c,d,w,col,h=.003)=>{
      const dx=c-a,dz=d-b;
      k.box((a+c)/2,deck+h,(b+d)/2,w,.003,Math.hypot(dx,dz),col,'metal',Math.atan2(dx,dz));
    };
    const turn=at(4,2.23);
    for(const [a,b,c,d] of [[1.38,0,4,0],[.76,2.23,4,2.23],[4,0,4,2.23]]){
      const p=at(a,b),q=at(c,d);stripe(p.x,p.z,q.x,q.z,.118,bronze);
    }
    stripe(turn.x,turn.z,x,turn.z+.91,.118,bronze);
    stripe(x,turn.z+.91,x,z,.118,bronze);
    for(const [offset,col] of [[-.32,'#a24039'],[-.19,'#7056a6'],[.22,'#208472']]){
      stripe(x+offset,619,x+offset,z,.048,col);
    }
    for(const Z of [619.8,625.8,631.8,634.5])for(const d of [-1,1]){
      stripe(x+.76+d*.22,Z-.23,x+.76,Z,.074,navy);
      stripe(x-.84+d*.22,Z+.23,x-.84,Z,.074,navy);
    }
    // 每件家具都有独立的渲染片段、受损范围和接触面，损毁后可穿行。
    const prop=(type,X,Z,w,h,d,draw,low=0)=>CITYPARTS.group(type,o=>{
      parts.push(o);CITYPARTS.bounds(o,X,deck+low,Z,w,h,d);
      fixtures.push({x:X,z:Z,w,d,tag:type,owner:o});
      k.object(o,()=>k.at(X,deck,Z,0,()=>draw(o)));
    },'station','metro');
    // 与商场和车厢采用同一套人形骨架。排队、翻看橱窗和就餐的人停留在
    // 各自铺位内，不计入街上或列车内的乘客。被坐过的椅子损坏后顾客起身。
    function visitor(X,Z,yaw,kind,accessory='none',seat=null){
      const phase=visitors.length*2.397;
      visitors.push({X,Z,yaw,kind,accessory,seat,phase});
      space.box(X,Z,.34,.34,0,1.58,true,null);
    }
    let hadVisitors=false;
    function update(visible,occupied){
      if(!visible||typeof rat==='undefined'||!rat)return;
      const tile=CITY3D.TILE||40,X=rat.x/tile,Z=rat.y/tile;
      const close=occupied||G.inBuilding?.id===form.id&&G.inBuilding.level===doorway.level;
      const near=close||Math.hypot(X-1296,Z-623)<48;
      if(!near&&!hadVisitors)return;
      hadVisitors=near;
      // 航站楼和主城看不见站厅内的人。接近枢纽时分帧加载角色骨架，
      // 玩家从商场或电梯直接抵达时仍要看到完整的人群。
      let budget=close?((typeof Tide!=='undefined'&&Tide.strictVerify)?visitors.length:2):1;
      const now=G.t||0;
      for(const p of visitors){
        if(!near){if(p.node)p.node.visible=false;continue;}
        if(!p.node&&budget--<=0)continue;
        if(!p.node){
          const actor=p.actor=spawnNPC(p.kind,0,0,{seed:npcHash32('marina/3F/'+p.phase)});
          Object.assign(actor.look,{hasUmb:false,prop:p.accessory,bag:false,
            phone:p.accessory==='none'&&p.kind!=='chef',scale:Math.min(1.045,actor.look.scale)});
          if(p.kind==='chef')Object.assign(actor.look,{shirt:ivory,pants:navy,hatKind:'cap',hatColor:tea});
          actor.look.sig=npcLookKey(actor.look);
          actor.state='idle';actor.ang=pi/2-p.yaw;actor.vx=actor.vy=0;
          const model=p.model=RIGHUMAN.createHuman(actor.look);
          p.node=TIDE_KIT.branch(k.root,'帆影汇 · '+actor.name,p.X,deck,p.Z,p.yaw);
          p.node.add(model.group);
          const shade=new TIDE_KIT.Kit(p.node,0);
          shade.ellipse(0,.006,0,.575,.008,.42,0x243638,'shadow');shade.finish();
          actor.seatMix=p.seat&&!p.seat.broken&&!p.seat._hidden&&!p.seat.destroyed?1:0;
          model.update(actor,.016);
          p.last=now;
        }
        p.node.visible=true;
        const actor=p.actor,dx=X-p.X,dz=Z-p.Z,d2=dx*dx+dz*dz;
        if(p.last>now)p.last=now;
        const dt=Math.min(.06,now-p.last);
        if(dt<=0||dt<(close&&d2<132?0:.05))continue;
        p.last=now;
        const watches=occupied&&d2<5.4&&dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw)>0;
        actor.state=watches?'curious':'idle';
        actor.lookDown=watches?.72:.102+.077*Math.sin(now*.76+p.phase);
        actor.lookAngle=watches?Math.atan2(dz,dx):actor.ang+.26*Math.sin(now*.7+p.phase);
        actor.attention=watches?.23:0;
        const seatOk=p.seat&&!p.seat.broken&&!p.seat._hidden&&!p.seat.destroyed;
        actor.seatMix=Math.max(0,Math.min(1,actor.seatMix+(seatOk?1:-1)*dt*2.2));
        p.model.update(actor,dt);
      }
    }
    function bench(X,Z,side){
      prop('bench',X,Z,.66,.91,2.46,o=>{
        services.push({owner:o,x:X-side*.22,z:Z,y:deck,half:1.08});
        o.feet=[];
        for(const d of [-.92,.92]){
          k.box(0,.2,d,.47,.4,.084,steel,'metal');
          space.box(X,Z+d,.47,.084,0,.4);
          o.feet.push({x:X,z:Z+d,r:.22});
        }
        for(let i=-2;i<=2;i++)k.box(i*.112,.45,0,.099,.086,2.45,'#b77e51','wood');
        for(let i=0;i<3;i++)k.box(side*.276,.581+.111*i,0,.079,.093,2.45,navy,'metal');
        for(const d of [-1.19,0,1.19])k.box(0,.59,d,.54,.055,.046,bronze,'metal');
        space.box(X,Z,.56,2.45,.407,.493);
        space.box(X+side*.276,Z,.079,2.45,.53,.86);
      });
    }
    function planter(X,Z){
      prop('planter',X,Z,1.02,1.37,1.02,o=>{
        o.feet=[{x:X,z:Z,r:.45}];
        space.box(X,Z,.98,.98,0,.55,true);
        k.cyl(0,.26,0,.4,.52,ivory,'stone',0,0,1.2);
        k.cyl(0,.525,0,.49,.066,bronze,'metal');
        k.cyl(0,.558,0,.448,.028,'#41372d','stone');
        for(let i=0;i<9;i++){
          const t=i*2.4,r=.17+i%3*.057;
          k.ellipse(r*Math.cos(t),.86+i%3*.048,r*Math.sin(t),.28,.91-i%3*.093,.169,
            ['#316457','#518364','#829c61'][i%3],'stone',-t,0,-.46);
        }
      });
    }
    for(const Z of [622.9,629.4,633.1])bench(1277.48,Z,-1);
    for(const Z of [620.53,626.16,632.15]){
      for(const side of [-1,1])bench(1301.4+side*.385,Z,-side);
    }
    for(const pos of [[1277.47,626.1],[1301.4,623.4],[1301.4,629.18],[1292.5,611.19],[1313.55,618.88],
        [1285.29,619.62],[1285.43,633.19],[1293.43,628.31],[1307.69,619.36]])planter(...pos);
    // 光带压在橱窗上沿，入口两侧和转角陈列玻璃都能独立打碎。
    function windowPane(X,Z,w,d,h=2.04){
      const cross=w>d;
      prop('glass',X,Z,w,h,d,o=>{
        const n=Math.ceil(Math.max(w,d)/.21);
        o.feet=Array.from({length:n},(_,i)=>({x:X+w*((i+.5)/n-.5),z:Z+d*((i+.5)/n-.5),r:.081}));
        space.box(X,Z,w,d,0,h);
        k.box(0,h/2,0,w,h,d,glass,'glass');
        for(const y of [.07,h-.04])k.box(0,y,0,w+.034,.074,d+.034,bronze,'metal');
        for(const side of [-1,1])k.box(cross?w*.5*side:0,h*.5,cross?0:d*.5*side,
          .043,h,.043,umber,'metal');
        k.box(0,1.24,0,w+.007,.034,d+.007,ivory,'matte');
      });
    }
    function caseBag(X,Y,Z,tone){
      k.box(X,Y+.268,Z,.348,.482,.226,tone,'matte');
      for(let j=-2;j<=2;j++)k.box(X+j*.058,Y+.27,Z+.116,.017,.391,.011,bronze,'metal');
      for(const d of [-1,1]){
        k.cyl(X+.126*d,Y+.028,Z,.027,.132,navy,'rubber',pi/2);
        k.cyl(X+.063*d,Y+.55,Z,.009,.096,steel,'metal');
      }
      k.box(X,Y+.6,Z,.164,.027,.047,navy,'rubber');
    }
    function storefront(X,Z,books){
      const color=books?'#71412f':'#155557',title=books?'潮 汐 书 店':'白 帆 旅 行',
        sub=books?'TIDE   BOOKS    /    03':'SAIL   TRAVEL   GOODS';
      // 宽 5.9m 的开敞小店，中间保留 2.65m 进深和双向进出的净宽。
      k.box(X,deck+2.469,Z,5.98,.202,3.07,oak,'wood');
      k.box(X,deck+2.215,Z+1.47,5.98,.425,.164,color,'metal');
      k.sign(X,deck+2.219,Z+1.557,3.11,.382,title,sub,0,color,ivory,amber);
      k.box(X,deck+1.998,Z+1.483,5.97,.023,.148,warm,'emit');
      for(const d of [-1,1]){
        k.box(X+2.91*d,deck+2.216,Z,.135,.423,2.91,color,'metal');
        k.sign(X+2.982*d,deck+2.22,Z,2.45,.346,title,sub,d*pi/2,color,ivory,amber);
        for(let i=0;i<6;i++)k.box(X+d*(1.98+i*.155),deck+2.213,Z+1.564,.049,.342,.034,bronze,'metal');
        windowPane(X+2.15*d,Z+1.446,1.55,.032);
        windowPane(X+2.92*d,Z,.032,2.86);
        k.box(X+d*1.51,deck+2.352,Z,2.47,.046,.134,warm,'emit');
        prop('displayCase',X+d*2.13,Z+.86,1.36,1.34,.94,o=>{
          o.feet=[{x:X+d*2.13,z:Z+.86,r:.54}];
          space.box(X+d*2.13,Z+.86,1.36,.94,0,.72);
          k.box(0,.361,0,1.33,.72,.911,books?oak:ivory,'wood');
          k.box(0,.704,0,1.36,.045,.94,bronze,'metal');
          for(let i=-1;i<=1;i++){
            if(!books)caseBag(i*.422,.726,0,covers[(i+4+d)%7]);
            else{
              for(let j=0;j<4;j++)k.box(i*.404,.748+j*.048,.191,.275,.046,.214,
                covers[(i+j+1)%7],'matte',.08*(j-i));
              k.box(i*.404,.928,-.159,.278,.391,.063,covers[(i+4+d)%7],'matte',0,-.18);
              k.box(i*.404,1.003,-.103,.157,.024,.01,ivory,'matte',0,-.18);
            }
          }
        });
      }
      prop('shelf',X,Z-1.165,5.79,2.35,.61,o=>{
        o.feet=[-2.23,0,2.23].map(dx=>({x:X+dx,z:Z-1.165,r:.39}));
        space.box(X,Z-1.165,5.79,.61,0,2.35);
        k.box(0,1.175,-.262,5.78,2.35,.09,color,'wood');
        k.box(0,.17,0,5.74,.34,.587,oak,'wood');
        for(let i=-2;i<=2;i++)k.box(i*1.427,1.344,0,.047,2,.6,bronze,'metal');
        const rows=books?4:3;
        for(let j=0;j<rows;j++){
          const y=.36+j*(books?.461:.662);
          k.box(0,y,0,5.78,.042,.601,oak,'wood');
          k.box(0,y-.021,.285,5.74,.015,.036,warm,'emit');
          for(let bay=0;bay<4;bay++)for(let i=0;i<(books?11:3);i++){
            const b=(bay-1.5)*1.427,tone=covers[(bay+j*2+i)%7];
            if(books){
              const h=.275+.094*(1+Math.sin(i*3.76+bay*2+j))*.5;
              k.box(b+(i-5)*.119,y+.023+h*.5,.114,.107,h,.269,tone,'matte');
            }else caseBag(b+(i-1)*.43,y+.021,.058,tone);
          }
        }
      });
    }
    storefront(1282.64,622.02,true);
    storefront(1297.68,612.07,false);
    visitor(1283.36,622.09,pi,'shopper','bag');
    visitor(1284.61,624.02,pi+.12,'commuter','briefcase');
    visitor(1297.27,612.49,pi-.31,'tourist','camera');
    visitor(1299.16,614.16,pi+.05,'shopper','shopping');

    // 两个沿窗经营的小铺。背柜和陈列台分别可破坏，留有真实的柜内工作区。
    function shop(Z,title,sub,color,flavour,food){
      for(const front of [false,true]){
        const X=front?1311.13:1314.07,w=front?.85:.91,h=front?1.31:2.28,d=front?4.14:5.23;
        prop(front?'cafeKiosk':'shelf',X,Z,w,h,d,o=>{
          o.feet=[-1.8,0,1.8].map(n=>({x:X,z:Z+n,r:.42}));
          space.box(X,Z,w,d,0,front?1.02:2.28);
          if(front){
            services.push({owner:o,x:X-.42,z:Z,y:deck,half:1.86,food,key:'marina-'+food});
            k.box(0,.48,0,.78,.96,d,color,'metal');
            k.box(0,.98,0,w,.074,d,ivory,'stone');
            k.box(-.394,.18,0,.013,.034,d,amber,'emit');
            for(let j=0;j<4;j++)k.box(-.397,.626,j-1.5,.025,.63,.023,bronze,'metal');
            k.box(-.065,1.141,1.46,.135,.234,.349,navy,'metal');
            k.box(-.136,1.156,1.46,.01,.163,.292,aqua,'emit');
            k.box(-.204,1.19,-.64,.025,.333,2.16,glass,'glass');
            k.box(.053,1.36,-.64,.539,.021,2.16,glass,'glass');
            k.box(.053,1.345,-.64,.052,.023,2.16,warm,'emit');
            for(let j=0;j<8;j++){
              const t=-1.53+j*.249;
              if(food==='milk'){
                k.cyl(.015,1.098,t,.061,.161,j%2?flavour:ivory,'matte',0,0,1.18);
                k.cyl(.015,1.189,t,.076,.024,navy,'matte');
                k.cyl(.012,1.242,t,.006,.092,ivory,'matte',.12);
              }else{
                k.ellipse(.016,1.079,t,.302,.122,.183,j%2?'#be7334':'#e2a955','matte');
                for(const dx of [-.067,0,.067])k.box(dx,1.131,t,.014,.011,.09,'#f5c98e','matte',-.4);
              }
            }
          }else{
            k.box(.314,h/2,0,.22,h,d,color,'metal');
            k.box(0,.352,0,w,.704,d,'#9f724e','wood');
            for(const y of [.73,1.22,1.69]){
              k.box(0,y,0,w,.048,d,pale,'metal');
              k.box(-.42,y-.034,0,.041,.015,d,warm,'emit');
              for(let j=0;j<13;j++)k.box(-.125,y+.16,-2.2+j*.364,.31,.266,.21,
                j%3===0?flavour:j%3===1?ivory:bronze,'stone');
            }
          }
        });
      }
      k.box(1312.39,deck+2.46,Z,4.64,.192,5.89,'#9c704a','wood');
      for(let i=0;i<8;i++)k.box(1310.46+i*.576,deck+2.33,Z,.062,.087,5.69,bronze,'metal');
      k.box(1310.12,deck+2.095,Z,.078,.55,5.77,color,'metal');
      k.sign(1310.075,deck+2.095,Z,4.21,.51,title,sub,-pi/2,color,ivory,amber);
      for(const d of [-1,1])windowPane(1312.14,Z+2.776*d,3.12,.029,2.326);
      const bakery=food==='cheese',q=Z+(bakery?-1.27:1.22);
      visitor(1312.1,q,-pi/2,'chef');
      visitor(1308.94,q,pi/2,'commuter','briefcase');
      visitor(1308.05,q+.066,pi/2+.045,'shopper','shopping');
      if(!bakery)visitor(1307.18,q-.084,pi/2-.08,'tourist','bag');
      for(let j=0;j<4;j++){
        const X=1306.14+j*.92;
        stripe(X,q-.37,X,q+.37,.037,bronze);
      }
    }
    shop(623,'海风茶室','HARBOUR  TEA',navy,'#5eaba3','milk');
    shop(631.42,'南湾烘焙','SOUTH  BAY  BAKERY','#733b2b','#cf9553','cheese');
    // 小岛柜台保留四面视线。玻璃罩里是帆影航线客轮的微缩模型。
    const giftsX=1283.47,giftsZ=627.56;
    prop('displayCase',giftsX,giftsZ,4.21,1.49,1.26,o=>{
      space.box(giftsX,giftsZ,4.21,1.26,0,1.46);
      o.feet=[-1.68,0,1.68].map(dx=>({x:giftsX+dx,z:giftsZ,r:.52}));
      k.box(0,.424,0,4.2,.822,1.23,tea,'metal');
      for(const d of [-1,1]){
        k.sign(0,.471,d*.622,2.058,.411,'帆 影 好 礼','FERRY   SOUVENIRS',d>0?0:pi,tea,ivory,amber);
        k.box(0,.144,d*.621,4.16,.026,.023,amber,'emit');
        for(let j=0;j<7;j++)k.box(d*(1.195+j*.143),.427,0,.034,.72,1.25,bronze,'metal');
      }
      k.box(0,.868,0,4.21,.08,1.26,oak,'wood');
      k.box(0,.922,0,3.98,.031,1.124,'#589ca3','gloss');
      k.box(0,1.026,0,1.78,.172,.454,ivory,'metal');
      k.box(0,1.136,0,1.47,.125,.382,navy,'metal');
      k.box(.06,1.214,0,1.75,.045,.478,ivory,'metal');
      k.box(.412,1.278,0,.52,.113,.36,navy,'metal');
      k.box(.412,1.351,0,.67,.038,.409,'#d58d45','metal');
      for(let i=-5;i<=5;i++)k.box(i*.12,1.137,0,.013,.128,.39,ivory,'metal');
      for(const d of [-1,1]){
        k.box(0,1.199,d*.559,4.024,.535,.02,glass,'glass');
        k.box(d*2,1.199,0,.026,.535,1.15,glass,'glass');
        for(let j=0;j<5;j++){
          const X=d*(1.19+j*.164);
          k.box(X,1.044,-.189,.144,.21,.231,covers[j],'matte');
          k.box(X,.997,.223,.144,.119,.308,ivory,'matte');
          k.box(X,1.061,.223,.097,.015,.243,covers[j+2],'matte');
        }
      }
      k.box(0,1.477,0,4.05,.026,1.141,glass,'glass');
    });
    visitor(1284.85,626.41,-.18,'tourist','camera');
    // 餐桌和椅子独立着地。托盘、杯碟与桌面一并受损，桌下给小鼠留空。
    function table(X,Z,chairColor,diner=false){
      prop('cafeTable',X,Z,1.03,1.01,1.03,o=>{
        o.feet=[{x:X,z:Z,r:.238}];
        space.box(X,Z,.158,.158,0,.69,true);
        space.box(X,Z,1.03,1.03,.693,.77,true);
        k.cyl(0,.041,0,.278,.082,navy,'metal');
        k.cyl(0,.37,0,.071,.646,bronze,'metal');
        k.cyl(0,.714,0,.515,.061,oak,'wood');
        k.cyl(0,.756,0,.506,.024,ivory,'stone');
        for(const d of [-1,1]){
          k.cyl(0,.781,.235*d,.138,.024,pale,'gloss');
          k.ellipse(0,.832,.236*d,.197,.095,.129,'#ce8748','matte');
          k.cyl(.237*d,.838,.13*d,.058,.138,chairColor,'gloss',0,0,1.18);
          k.cyl(.237*d,.908,.13*d,.054,.006,umber,'matte');
        }
        k.cyl(0,.864,0,.059,.19,tea,'gloss',0,0,.57);
        k.ellipse(0,.984,0,.104,.091,.102,amber,'matte');
      });
      for(const d of [-1,1]){
        const back=Z+d*.821,seated=diner&&d===-1;
        const chair=prop('chair',X,back,.524,.887,.588,o=>{
          o.feet=[];
          for(const a of [-1,1])for(const b of [-1,1]){
            k.box(.191*a,.21,.164*b,.041,.42,.041,oak,'wood');
            space.box(X+.191*a,back+.164*b,.041,.041,0,.421);
            o.feet.push({x:X+.191*a,z:back+.164*b,r:.047});
          }
          k.box(0,.449,0,.509,.079,.486,chairColor,'matte');
          k.box(0,.68,.232*d,.508,.418,.077,chairColor,'matte',0,.11*d);
          k.box(0,.873,.257*d,.527,.044,.081,oak,'wood');
          space.box(X,back,.511,.485,.401,.49);
          space.box(X,back+.239*d,.515,.097,.48,.889);
          if(!seated)services.push({owner:o,x:X,z:back,y:deck,half:.214});
        });
        if(seated)visitor(X,back,0,'walker','none',chair);
      }
    }
    table(1281.27,632.33,tea,true);
    table(1295.48,627.55,clay,true);
    table(1297.35,630.79,tea);
    table(1305.01,621.16,tea);
    table(1305.01,627.07,clay,true);
    table(1305.01,632.15,tea);
    table(1304.11,613.63,clay);
    // 以两簇绿岛收起通往商场的餐饮区，树冠低于弧形吸音吊顶。
    function grove(X,Z){
      prop('planter',X,Z,2.32,2.17,2.32,o=>{
        o.feet=[{x:X,z:Z,r:1.03}];
        space.box(X,Z,2.24,2.24,0,.443,true);
        space.box(X,Z,1.42,1.42,.437,.715,true);
        k.cyl(0,.198,0,1.041,.397,pale,'stone');
        k.cyl(0,.379,0,1.071,.026,warm,'emit');
        k.cyl(0,.436,0,1.123,.079,oak,'wood');
        k.cyl(0,.556,0,.73,.184,bronze,'metal');
        k.cyl(0,.648,0,.692,.056,umber,'matte');
        k.cyl(0,1.146,0,.091,1.022,oak,'wood',0,0,.58);
        for(let i=0;i<9;i++){
          const a=i*2.4,u=Math.cos(a),v=Math.sin(a),h=1.459+(i%3)*.201;
          k.beam([0,1.01,0],[.65*u,h,.65*v],.029,oak,'wood');
          k.ellipse(.618*u,h,.618*v,.885,.492,.721,
            ['#205949','#47744c','#86a35b'][i%3],'matte',-a,0,-.2);
          k.ellipse(.395*u,.766,.395*v,.437,.283,.427,tea,'matte');
        }
        for(const d of [-1,1])services.push({owner:o,x:X+1.002*d,z:Z,y:deck,half:.31});
      });
    }
    grove(1294.71,621.93);
    grove(1294.79,632.07);
    grove(1308.16,614.04);

    // 圆角海湾形灯带与顶部吸音板。最低处仍留 2.2m 净空。
    const ellipse=(cx,cz,rx,rz,n,i)=>[cx+rx*Math.cos(i*2*Math.PI/n),cz+rz*Math.sin(i*2*Math.PI/n)];
    for(const r of [1,.88]){
      for(let j=0;j<40;j++){
        const a=ellipse(1298.25,625.54,r*8.73,r*7.35,40,j),b=ellipse(1298.25,625.54,r*8.73,r*7.35,40,j+1);
        const beam=(h,w,c,kind)=>k.beam([a[0],deck+h,a[1]],[b[0],deck+h,b[1]],w,c,kind,true);
        beam(2.414,.091,r===1?bronze:navy,'metal');beam(2.312,.026,warm,'emit');
      }
    }
    for(let j=-12;j<=12;j++){
      const X=1298.25+j*.58,L=11.95*Math.sqrt(1-(j/13)**2);
      k.box(X,deck+2.5,625.54,.081,.165,L,j%2?ivory:'#bf9261','wood');
    }
    for(const Z of [619.78,633.65]){
      prop('sign',x,Z,4.63,.575,.108,()=>{
        k.box(0,2.245,0,4.63,.485,.108,navy,'metal');
        for(const n of [-1.79,1.79])k.cyl(n,2.533,0,.017,.126,steel,'metal');
        k.sign(0,2.245,-.058,4.5,.466,'帆影汇  ↑   1F 商场 · 轮渡','3F  SHOPPING    /    1F  FERRIES',Math.PI,navy,ivory,aqua);
        k.sign(0,2.245,.058,4.5,.466,'R  海湾线    ↑    A  机场快线','TRAINS    /    LIFT  &  STAIRS',0,navy,ivory,amber);
        space.box(x,Z,4.63,.108,2.002,2.49);
      },2);
    }
    for(const [X,Z,title,sub,col] of [[1295.9,619,'3F  站厅','帆影码头站  /  R  A',navy],
        [1284.73,630.53,'轮渡码头','乘直梯下至 1F','#17655f']]){
      prop('sign',X,Z,1.48,1.89,.29,o=>{
        o.feet=[{x:X,z:Z,r:.34}];space.box(X,Z,1.48,.29,0,1.89);
        k.box(0,.945,0,1.48,1.89,.26,col,'metal');
        k.box(0,.1,0,1.49,.096,.3,bronze,'metal');
        for(const d of [-1,1]){
          k.sign(0,1.453,d*.136,1.4,.57,title,sub,d<0?Math.PI:0,col,ivory,amber);
          for(const i of [-1,0,1]){
            k.box(0,.881+i*.186,d*.135,1.11,.087,.01,['#9b84d9',aqua,'#fa8269'][i+1],'emit');
          }
        }
      });
    }
    // 从实际可用的座面或柜台取最近点。物件破坏后，交互和碰撞一起失效。
    const facility=(X,Z)=>{
      let best=null,range=.85;
      for(const s of services){
        if(s.owner.broken || s.owner._hidden || s.food && X>s.x+.05)continue;
        const nearest=Math.max(s.z-s.half,Math.min(s.z+s.half,Z));
        const d=Math.hypot(s.x-X,nearest-Z);
        if(d<range){range=d;best={...s,z:nearest};}
      }
      return best;
    };
    facility.update=update;
    return facility;
  }

  function glazing(k,a,b,lo,hi,breakable=false){
    const dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz);
    const draw=()=>k.panel([up(a,lo),up(b,lo),up(b,hi),up(a,hi)].map(xyz),[-dz/L,0,dx/L],.022,glass,'glass');
    if(!breakable){draw();return;}
    CITYPARTS.group('glass',o=>{
      const p=mid(a,b);
      CITYPARTS.bounds(o,p.x,Math.min(a.y,b.y)+lo,p.z,Math.abs(dx)+.043,
        hi-lo+Math.abs(a.y-b.y),Math.abs(dz)+.043);
      const n=Math.ceil(L/.19);
      o.feet=Array.from({length:n+1},(_,i)=>({...lerp(a,b,i/n),r:.087}));
      k.object(o,draw);
    },'station','metro');
  }

  // 两侧站厅相差 3.8m。共用屋盖从海湾线一翼抬升，跨过中央梯塔，
  // 再沿机场快线外檐挑出。横梁沿两座站厅各自的实际里程落柱。
  function canopy(env,hub,at,k){
    const {city,segment,post,panel}=env;
    const profile=form.roofLine;
    const pitch=a=>{
      for(let i=1;i<profile.length;i++){
        const [c,v]=profile[i],[b,u]=profile[i-1];
        if(a<=c)return u+(v-u)*(a-b)/(c-b);
      }
      return profile.at(-1)[1];
    };
    // Both tracks enter through one continuous, gently curved gable.
    const edge=form.eave;
    const point=(a,b,h=0)=>at(a,b,pitch(a)+h);
    const bands=[-1,-.80,-.63,-.39,-.27,.27,.39,.63,.80,1];
    for(let i=1;i<profile.length;i++){
      const a=profile[i-1][0],b=profile[i][0];
      const row=(c,s)=>point(c,edge(c)*s);
      for(let n=1;n<bands.length;n++){
        const lo=bands[n-1],hi=bands[n],lit=n%2===0;
        k.panel([row(a,lo),row(a,hi),row(b,hi),row(b,lo)].map(xyz),[0,1,0],lit?.038:.132,
          lit?glass:ivory,lit?'glass':'metal');
      }
      for(const side of [-1,1]){
        const p=row(a,side),q=row(b,side);
        segment(up(p,-.093),up(q,-.093),.21,.318,navy);
        segment(up(p,-.134),up(q,-.134),.223,.045,amber,true);
        segment(up(p,.064),up(q,.064),.258,.098,ivory);
        for(const j of [2.41,5.86,9.42,13.25]){
          if(j+.24>Math.min(edge(a),edge(b)))continue;
          segment(point(a,side*j,-.126),point(b,side*j,-.126),.178,.195,ivory);
          if(j===5.86||j===13.25)segment(point(a,side*j,-.232),point(b,side*j,-.232),.057,.028,warm,true);
        }
      }
    }
    for(const [a] of profile){
      segment(point(a,-edge(a),-.04),point(a,edge(a),-.04),.128,.202,ivory);
    }
    for(const st of city.railStops){
      if(st.hubId!==hub.id)continue;
      const rail=city.railways.find(r=>r.id===st.lineId),H=st.hallHeight,ac=rail.color;
      const pos=(u,d,h)=>{const p=rail.at(st.s+u,d);p.y=H+h;return p;};
      const local=p=>city.entryLocal(hub,p.x,p.z);
      const roof=p=>pitch(local(p).a)-.16;
      const end=rail.at(st.s),out=-st.side;
      // 挑檐落在站台外缘实墙上。斜撑只在轨顶净空之外展开，站台上
      // 不再叠一层通用雨棚，站在任一侧都能望见整片采光顶。
      for(const side of [-1,1]){
        const v=side*7.69;
        for(const u of [-14.18,-9.46,9.46,14.18]){
          const foot=pos(u,v,-3.81),cap=roof(foot);
          post(foot,foot.y,cap,.174,ivory);
          post(foot,H-3.47,H-3.26,.186,bronze);
          const p=pos(u,side*5.28,0);
          p.y=roof(p);
          segment({...foot,y:cap-1.61},p,.133,.168,steel);
          for(const d of [-1,1]){
            const t=pos(u+d*1.32,v,0);
            t.y=roof(t);
            segment({...foot,y:cap-1.03},t,.095,.108,bronze);
          }
        }
        for(const s of [-1,1]){
          const p=pos(5.87*s,v,0),q=pos(14.18*s,v,0),a=roof(p),b=roof(q);
          segment({...p,y:a},{...q,y:b},.239,.24,ivory);
          segment({...p,y:a-.126},{...q,y:b-.126},.087,.061,warm,true);
          for(let i=0;i<4;i++){
            const l=lerp(p,q,i/4),r=lerp(p,q,(i+1)/4);
            glazing(k,l,r,-3.77,-1.38);
            segment(up(l,-1.37),up(r,-1.37),.136,.109,navy);
            segment(up(l,-1.464),up(r,-1.464),.097,.051,ac,true);
            if(i)post(l,H-3.77,H-1.37,.071,steel);
          }
        }
      }
      for(const u of [-5.87,5.87]){
        for(const side of [-1,1]){
          const foot=pos(u,side*7.54,4.05);
          post(foot,foot.y,roof(foot),.214,ivory);
          const q=pos(u,side*5.68,0);q.y=roof(q);
          segment(foot,q,.129,.147,steel);
        }
        // 以站厅的原有两道边梁为下框。仅封闭其上方天窗，不延伸到楼梯口。
        for(let j=0;j<6;j++){
          const p=pos(u,-7.54+j*15.08/6,4.07),q=pos(u,-7.54+(j+1)*15.08/6,4.07);
          const A={...p,y:roof(p)},B={...q,y:roof(q)};
          k.panel([p,q,B,A].map(xyz),[end.dx,0,end.dz],.032,glass,'glass');
          if(j)post(p,p.y,A.y,.084,pale);
        }
      }
      for(let j=0;j<6;j++){
        const a=pos(-5.87+j*11.74/6,7.69*out,0),b=pos(-5.87+(j+1)*11.74/6,7.69*out,0);
        glazing(k,a,b,1.145,3.93,true);
        if(j)post(a,H+1.11,H+4,.094,ivory);
        segment(up(a,.32),up(b,.32),.27,.74,navy);
        segment(up(a,.711),up(b,.711),.293,.058,ac,true);
      }
      const face=(l,o,r,h,t,w,col,lit=false)=>segment(pos(l,o*out,h),pos(r,o*out,h),w,t,col,lit);
      face(-6,7.95,6,3.97,.34,.278,navy);
      face(-6,8.09,6,3.91,.056,.072,bronze);
      face(-4.6,7.829,4.6,2.475,1.58,.106,navy);
      face(-4.6,7.889,4.6,1.676,.092,.091,ac,true);
      panel('帆影码头站',st.code+'    '+rail.name+'     /     帆影汇   ·   轮渡码头',
        pos(0,7.956*out,2.48),-end.dz*out,end.dx*out,9.07,1.48,navy);
      for(const side of [-1,1]){
        for(let i=0;i<4;i++){
          const u=(4.79+.268*i)*side;
          face(u-.046,7.85,u+.046,2.483,2.83,.21,bronze);
        }
      }
    }
    // 楼梯间原有的实墙、立柱和栏板保留，只在栏板上方补透光幕墙。
    for(const side of [-1,1]){
      const levels=hub.accessLevels;
      for(let i=0;i<levels.length;i++){
        const y=levels[i].y,h=(levels[i+1]?.y??levels.at(-1).y+3.08)-y;
        glazing(k,at(1.609*side,3.08,y),at(1.609*side,8.14,y),1.01,h-.596);
      }
    }
  }
  // 正 u 为里程增加方向，v 是横向偏距，标高取轨道结构基准。
  // R、A 里程相反。所有内装都沿各自线路旋转，站台和站厅自然落在各自楼层。
  function stationInterior(root,st,rail){
    const p=rail.at(st.s),H=st.hallHeight-p.y,P=RailSection.profile.platform;
    const express=st.id==='marina-a',accent=express?'#8d72c7':'#bf533a';
    const cedar='#ae794e',cream='#eee6d4',slate='#224653',dark='#122e3a';
    const branch=TIDE_KIT.branch(root,'帆影汇 · '+rail.name+'候车厅');
    const k=new TIDE_KIT.Kit(branch,0);
    // 与商场一致的波浪金属嵌线。只使用实体分格和灯带，不盖住动态列车屏。
    function tide(a,b,y,v,depth,peak,tint){
      const n=20;
      for(let i=0;i<n;i++){
        const h=t=>y+peak*(.53*Math.sin(t*6.28)+.27*Math.sin(t*12.56+.37)+.24*Math.cos(t*3.14));
        const at=j=>[a+(b-a)*j/n,h(j/n),v];
        k.beam(at(i),at(i+1),depth,tint,'metal',true);
      }
    }
    function strip(u,y,z,length,power){
      const m=k.matrix.elements;
      LIGHT3.bar(branch,m[12]+u*m[0]+z*m[8],m[13]+y-.1,m[14]+u*m[2]+z*m[10],
        length*m[0],length*m[2],power,st);
    }
    function platform(side){
      const v=side*7.69;
      // 候车端整片吸音吊顶在站台地板以上 3.4m。楼梯侧只悬挑至内侧梯梁前。
      for(const [a,b,l,r] of [[-18.96,5.82,2.64,7.84],[5.82,18.96,2.64,4.56]]){
        const u=(a+b)/2,w=b-a,d=r-l;
        k.box(u,4.162,side*(l+r)/2,w,.198,d,cream,'metal');
        for(const z of [l+.105,r-.118]){
          k.box(u,4.085,z*side,w,.279,.205,slate,'metal');
          k.box(u,3.938,z*side,w,.021,.153,warm,'emit');
          strip(u,3.938,z*side,w,.85);
        }
        const bays=Math.ceil(w/2.31);
        for(let i=0;i<bays;i++){
          const t=a+(i+.5)*w/bays;
          k.box(t,4.01,side*(l+r)/2,.094,.1,d-.5,cedar,'wood');
          if(i%2===0)k.box(t+.103,4.036,side*(l+r)/2,.051,.052,d-.65,warm,'emit');
        }
        if(r>7){
          k.box(u,4.02,5.49*side,w,.14,1.18,slate,'metal');
          strip(u,3.92,5.49*side,w,1.14);
          for(let j=-2;j<=2;j++)k.box(u,3.92,(5.49+j*.22)*side,w,.127,.112,
            Math.abs(j)===1?warm:cedar,Math.abs(j)===1?'emit':'wood');
        }
      }
      // 跨线站厅的下缘落在站台吊顶内，侧面用窄铝板封口。
      k.box(0,4.683,side*2.724,11.674,.929,.122,slate,'metal');
      k.box(0,4.481,side*2.654,11.658,.038,.044,bronze,'metal');
      // 端墙与玻璃幕墙之间留伸缩缝。内衬退到 19m 防坠栏外，检修梯口完全敞开。
      for(const d of [-1,1]){
        const u=d*19.213;
        k.box(u,2.36,side*5.82,.092,3.39,4.02,slate,'metal');
        for(const y of [1.12,3.82])k.box(u-d*.061,y,side*5.82,.035,.058,4,bronze,'metal');
        for(let j=0;j<13;j++){
          const z=(4.01+j*.295)*side,h=.78+.641*(1+Math.sin(j*.466+.51*d));
          k.box(u-d*.071,1.147+h/2,z,.043,h,.173,j%3?cedar:cream,'wood');
        }
        k.box(u-d*.065,3.728,side*5.82,.019,.042,3.86,warm,'emit');
      }
      // 后衬在既有不锈钢扶手、站名牌和可破坏候车椅之外。两段窗带打开上部视线。
      for(const [a,b] of [[-19.04,-14.22],[-14.13,-9.53],[-9.39,-5.97],[-5.79,5.79],[5.97,14.12],[14.23,19.04]]){
        const u=(a+b)/2,w=b-a;
        k.box(u,1.317,side*7.833,w,1.326,.107,dark,'metal');
        k.box(u,1.929,side*7.757,w,.068,.083,bronze,'metal');
        k.box(u,3.859,side*7.842,w,.21,.137,cedar,'wood');
        k.box(u,3.732,side*7.802,w,.038,.077,warm,'emit');
        if(a> -6&&b<6){
          k.box(u,2.925,side*7.895,w,2.34,.087,slate,'metal');
          for(let j=0;j<3;j++)tide(a+.14,b-.14,2.36+.338*j,side*7.802,
            .043,.5,[aqua,bronze,cream][j]);
        }else if(a< -14||b>14){
          for(let i=0;i<12;i++)k.box(a+(i+.5)*w/12,2.846,side*7.882,.14,1.736,.075,
            i%4===1?bronze:cedar,'wood');
        }
      }
      // 从车门下车时先看到购物袋、客轮和指向步梯的箭头，主站牌只管标站名。
      const emblem=rail.at(st.s,v);
      CITYPARTS.group('sign',o=>{
        CITYPARTS.bounds(o,emblem.x,p.y+2.291,emblem.z,
          Math.abs(p.dx)*3.145+.144,.879,Math.abs(p.dz)*3.145+.144);
        k.object(o,()=>{
          k.box(0,2.728,side*7.701,3.15,.873,.067,dark,'metal');
          const stroke=(a,b,c,d,r=.021)=>k.beam([a,b,side*7.648],[c,d,side*7.648],r,warm,'emit',true);
          for(const s of [-1,1]){
            stroke(-1.045+s*.214,2.527,-1.045+s*.187,2.826);
            stroke(-1.045+s*.099,2.79,-1.045+s*.079,2.955);
          }
          stroke(-1.259,2.527,-.831,2.527);stroke(-1.232,2.826,-.858,2.826);
          stroke(-1.124,2.955,-.966,2.955);
          stroke(-.532,2.697,.211,2.697);stroke(-.523,2.694,-.411,2.554);
          stroke(-.414,2.554,.072,2.554);stroke(.072,2.554,.207,2.69);
          stroke(-.35,2.726,-.35,2.85);stroke(-.35,2.85,.017,2.85);stroke(.017,2.85,.017,2.727);
          stroke(.585,2.724,1.31,2.724,.034);
          for(const s of [-1,1])stroke(1.09,2.724+s*.187,1.31,2.724,.034);
        });
      },'station','metro');
      // 将金属包脚和弧托收在原柱外廓内。所有灯带都在墙侧或头顶，不占候车通道。
      for(const u of [-18.77,-14.18,-9.46,-5.87,5.87,9.46,14.18,18.77]){
        k.box(u,2.974,v,.244,2.415,.22,cream,'metal');
        k.box(u,1.894,v,.247,.162,.226,accent,'metal');
        k.beam([u,3.45,v],[u,3.996,side*7.052],.058,bronze,'metal',true);
      }
      // 在原有候车椅上加软垫、扶手与金属边，随原座椅一起破坏和修复。
      for(const u of [-16,-9]){
        const seat=st.seats.get(u*side);
        if(!seat)continue;
        st.platformSpace.box(u,side*6.003,1.906,.384,.469,.526,false,seat);
        st.platformSpace.box(u,side*6.18,1.91,.06,.562,.936,false,seat);
        k.object(seat,()=>{
          for(const n of [-1,0,1]){
            const c=u+n*.647;
            k.box(c,P+.497,side*6.003,.611,.057,.384,slate,'matte');
            k.box(c,P+.736,side*6.18,.615,.348,.051,n?slate:accent,'matte');
            k.box(c,P+.921,side*6.185,.606,.03,.06,bronze,'metal');
          }
          for(const sign of [-1,1]){
            const c=u+sign*.956;
            st.platformSpace.box(c,side*6.024,.055,.342,.712,.769,false,seat);
            k.box(c,P+.624,side*6.139,.041,.253,.058,bronze,'metal');
            k.box(c,P+.744,side*6.024,.055,.049,.342,cedar,'wood');
          }
        });
      }
      // 安装灯箱背后的轨道金属压边，顺着原有防护带引导到站厅楼梯。
      k.box(10.936,3.961,side*2.662,12.92,.093,.086,accent,'metal');
      for(const u of [8.11,10.63,13.15])for(const d of [-1,1])
        k.beam([u-.229,3.909,side*3.564+d*.18],[u+.17,3.909,side*3.564],.033,amber,'emit',true);
    }
    function hall(){
      const y=H+3.782;
      // 端景墙落在跨线厅西端实梁上，衔接原站名牌，留下楼梯与换乘通道的净空。
      const left=st.hallLeft;
      k.box(left-.093,H+2.163,0,.171,3.658,15.368,slate,'metal');
      for(let i=-18;i<=18;i++){
        const z=i*.411;
        if(Math.abs(z)<2.87)continue;
        k.box(left+.035,H+2.453,z,.091,2.561,.176,i%4?cedar:bronze,'wood');
      }
      k.box(left+.055,H+2.187,0,.109,1.733,5.453,cream,'metal');
      k.box(left+.115,H+1.279,0,.046,.061,5.471,accent,'emit');
      k.box(left+.062,H+3.859,0,.106,.077,15.41,warm,'emit');
      for(const sign of [-1,1]){
        // 与原换乘口灯牌、候车倒计时牌共用吊点。
        k.box(3.72*sign,H+2.32,-7.762,.146,3.38,.128,bronze,'metal');
        k.box(3.72*sign,H+2.94,-7.68,.084,1.794,.046,warm,'emit');
        k.cyl(1.223*sign,H+3.406,-7.35,.017,.866,steel,'metal');
        for(const z of [2.323,6.417])k.cyl(4.95,H+3.652,sign*z,.024,.447,bronze,'metal');
        k.box(0,H+3.786,sign*5.64,11.67,.137,2.55,slate,'metal');
        for(let n=-3;n<=3;n++){
          const lit=Math.abs(n)===2;
          if(lit)strip(0,H+3.682,sign*(5.64+n*.335),11.64,.72);
          k.box(0,H+3.682,sign*(5.64+n*.335),11.64,.091,lit?.085:.159,lit?warm:cedar,lit?'emit':'wood');
        }
      }
      k.box(0,H+3.36,-7.765,7.53,.181,.172,slate,'metal');
      k.box(0,H+3.257,-7.698,7.38,.033,.079,amber,'emit');
      // 吊顶下两圈椭圆发光槽与下层共享大厅呼应。留出中央天窗透光。
      const n=42;
      for(let j=0;j<n;j++){
        for(const s of [1,.929]){
          const point=(i,h)=>[-.21+4.89*s*Math.cos(i*2*Math.PI/n),h,.22+3.461*s*Math.sin(i*2*Math.PI/n)];
          k.beam(point(j,y),point(j+1,y),.081,s===1?cedar:slate,'metal',true);
          k.beam(point(j,y-.099),point(j+1,y-.099),.027,warm,'emit',true);
        }
      }
      // 背光的起伏轮廓延续到玻璃下槛，越过闸机也能跟着色带往商场方向走。
      k.box(0,H+.59,7.59,11.31,.864,.067,slate,'metal');
      tide(-5.58,5.58,H+.62,7.546,.036,.362,bronze);
      for(const v of [-1.87,.16,2.3]){
        for(const side of [-1,1])k.box(.188*side,H+.008,v+.0975,.052,.003,
          Math.hypot(.376,.385),bronze,'metal',side*Math.atan2(.376,.385));
      }
    }
    k.at(p.x,p.y,p.z,-Math.atan2(p.dz,p.dx),()=>{
      for(const side of [-1,1])platform(side);
      hall();
    });
    k.finish();
    return branch;
  }
  return {build,stationInterior,fixtures:()=>fixtures};
})();
