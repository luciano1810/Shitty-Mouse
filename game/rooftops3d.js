// 室外屋面。各建筑生成器在绘制时登记同一份高度、设备占地和交互位置。
const ROOFS3=(()=>{
  const small=new WeakMap(),cooldowns=new Map();
  const labels={hatch:'从检修口下楼',fan:'借上升气流起跳',tank:'拧开水阀降温',food:'翻找食物',
    rest:'歇脚恢复体力',solar:'给冲刺装置充能',bell:'敲响风铃',signal:'鸣响停机坪警报'};
  function create(b,base,shape,lip){
    return {b,base,shape,lip,items:[]};
  }
  function item(r,kind,x,z,w,d,top){
    const o={kind,x,z,w,d,top,key:r.b.id+'/'+r.items.length};
    r.items.push(o);
    return o;
  }
  // 房号决定样式和摆放顺序，重建近景或重访房屋时不会换位置。
  function furnish(r,bb,box,types){
    let seed=2166136261;
    for(const c of String(r.b.id))seed=Math.imul(seed^c.charCodeAt(0),16777619);
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    const w=bb.x1-bb.x0,d=bb.z1-bb.z0;
    function place(kind){
      for(let i=0;i<80;i++){
        const x=bb.x0+.57+rand()*(w-1.14),z=bb.z0+.57+rand()*(d-1.14);
        const y=r.shape(x,z);
        if(y==null || r.items.some(o=>Math.abs(o.x-x)<o.w/2+.57 && Math.abs(o.z-z)<o.d/2+.57))continue;
        // 斜面上把底座垫到最高角，避免检修盖一半埋在瓦片里。
        const corners=[r.shape(x-.34,z-.37),r.shape(x-.34,z+.37),r.shape(x+.34,z-.37),r.shape(x+.34,z+.37)];
        if(corners.some(t=>t==null||Math.abs(t-y)>.44))continue;
        const base=Math.max(y,...corners),bottom=Math.min(y,...corners);
        if(base-bottom>.06)box(x,(base+bottom)/2,z,kind==='hatch'?.66:.42,base-bottom,kind==='hatch'?.72:.36,0x525458);
        const draw=(u,v,h,a,b,c,col)=>box(x+u,base+h,z+v,a,b,c,col);
        if(kind==='hatch'){
          draw(0,0,.034,.68,.068,.74,0x26333b);
          draw(0,0,.078,.58,.032,.64,0xb77528);
          for(const k of [-1,1])draw(k*.22,0,.103,.052,.024,.55,0xffdc72);
          draw(0,.16,.128,.21,.065,.044,0x232e35);
          item(r,kind,x,z,.68,.74,base+.11);
        }else if(kind==='food'){
          draw(0,0,.14,.52,.28,.4,0x975832);
          for(const k of [-1,1])draw(0,k*.20,.27,.56,.09,.05,0xe3aa5a);
          for(let j=-1;j<=1;j++)draw(.145*j,0,.32,.115,.13,.14,j?0xe74727:0xf8cf56);
          item(r,kind,x,z,.55,.45,base+.39);
        }else if(kind==='bell'){
          draw(0,0,.07,.32,.14,.32,0x555a62);
          draw(0,0,.55,.045,1,.045,0x70482e);
          draw(0,0,1.04,.46,.045,.055,0xbd7735);
          for(let j=-1;j<=1;j++)draw(.14*j,0,.84,.055,.28+.065*j,.055,0xf4be52);
          draw(.14,0,.53,.09,.24,.02,0xe54b3a);
          item(r,kind,x,z,.27,.27,base+1.06);
        }else{
          draw(0,0,.215,.5,.43,.5,0x536570);
          draw(0,0,.45,.56,.054,.56,0xb3c1be);
          for(let j=-2;j<=2;j++)draw(.10*j,0,.486,.06,.02,.43,0x253942);
          item(r,'fan',x,z,.56,.56,base+.5);
        }
        return;
      }
    }
    if(!r.b.legacy&&!r.items.some(o=>o.kind==='hatch'))place('hatch');
    place(types[Math.floor(rand()*types.length)]);
  }
  function house(b,red,dock,ns,sign,w,d,box){
    const x=(b.x0+b.x1+1)/2,z=(b.y0+b.y1+1)/2;
    const h=b.height+.32;
    const r=create(b,h,(u,v)=>{
      if(u<b.x0 || u>=b.x1+1 || v<b.y0 || v>=b.y1+1)return null;
      if(!red)return h;
      const t=Math.abs(ns?v-z:u-x);
      return t<.125?b.height+1.265:b.height+1.18-.84*t/(d/2+.1);
    },0);
    small.set(b,r);
    if(!red&&!dock){
      const add=(kind,u,v,a,c,top)=>item(r,kind,x+(ns?u:v*sign),z+(ns?v*sign:u),ns?a:c,ns?c:a,b.height+top);
      add('fan',-w*.17,-d*.19,w*.33,d*.26,.895);
      add('tank',w*.24,-d*.21,.63,.8,.72);
    }
    furnish(r,{x0:b.x0,x1:b.x1+1,z0:b.y0,z1:b.y1+1},box,dock?['fan','food']:['bell','food']);
  }
  function available(b){
    if(b?.legacy)return W3.roofAt(b.x0,b.z0)?.b===b;
    if(!b||b.airport||b.marina||b.complex||CITYBREACH.ruined(b.id))return false;
    const m=CB3.buildingAt(b.id);
    return m?!m.replaced&&!m.ruined:small.has(b)&&!CBAY.shellFor(b.id)?.replaced;
  }
  function roof(b){
    if(!available(b))return null;
    if(b.legacy)return W3.roofAt(b.x0,b.z0);
    return small.get(b)||CB3.rooftop(b.id);
  }
  function at(x,z){
    const old=W3.roofAt(x,z);
    if(old)return old;
    const b=CITY3D.buildingAt(x,z);
    return b&&roof(b);
  }
  function lostRoof(b,x,z){
    return !!BuildingDamage.floor(b.id,b.floors?.length-1)?.exposed(x,z);
  }
  function surface(r,x,z,radius=0){
    if(lostRoof(r.b,x,z))return null;
    let y=r.shape(x,z);
    if(y==null)return null;
    for(const o of r.items)if(!o.wall?.dead && Math.abs(x-o.x)<o.w/2+radius && Math.abs(z-o.z)<o.d/2+radius)y=Math.max(y,o.top);
    return y;
  }
  function stand(r,x,z,y){
    rat.deck={roof:r,x,z,y};
    rat.x=x*TILE;rat.y=z*TILE;
    playerSupport();rat.siteY=null;
  }
  function visit(b){
    const r=roof(b);
    if(!r)return false;
    const gate=r.items.find(o=>o.kind==='hatch');
    if(!gate||lostRoof(b,gate.x,gate.z))return false;
    if(G.inBuilding)CITYGAME.leaveBuilding({curb:true});
    stand(r,gate.x,gate.z,surface(r,gate.x,gate.z));
    rat.vx=rat.vy=rat.jumpY=rat.jumpVy=rat.jumpBuf=rat.dashT=rat.glideT=0;
    C3.snap();
    UI3.toast('室外屋顶 · 靠近设备按 E，跳过屋沿可离开');
    return true;
  }
  function land(x,z,before,after){
    const r=at(x,z);
    if(!r)return false;
    const y=surface(r,x,z);
    if(y==null||before<y-.001||after>y)return false;
    stand(r,x,z,y);
    rat.jumpY=rat.jumpVy=rat.glideT=0;rat.landSquash=.55;
    G.fall=null;
    return true;
  }
  // 地面网格把外墙标成整格实体。只有脚底已经越过屋沿才允许从街道或桥面切入。
  function approach(dt){
    if(rat.deck?.roof || !(rat.jumpY>.1) || rat.stairway || rat.siteY!=null || G.fall)return false;
    const x=rat.x/TILE,z=rat.y/TILE,v=Math.hypot(rat.vx,rat.vy);
    if(!v)return false;
    const feet=ratBaseGroundY()+rat.jumpY;
    if(feet<W3.wallHeight)return false;
    const ahead=dt/TILE+(HERO3.active.body.reach+.04)/v;
    const u=x+rat.vx*ahead,w=z+rat.vy*ahead,r=at(u,w);
    if(!r)return false;
    const h=surface(r,u,w);
    if(h==null||feet<Math.max(h,r.shape(u,w)+r.lip))return false;
    stand(r,x,z,0);rat.deck.air=true;rat.jumpY=feet;
    return move(dt);
  }
  function move(dt){
    const p=rat.deck;
    if(!p?.roof)return false;
    if(Math.hypot(rat.x/TILE-p.x,rat.y/TILE-p.z)>.55){rat.deck=null;return false;}
    if(!p.air && (!available(p.roof.b)||lostRoof(p.roof.b,p.x,p.z))){
      G.fall={height:p.y+rat.jumpY,speed:-rat.jumpVy};
      rat.deck=null;rat.jumpY=rat.jumpVy=0;return true;
    }
    const n=Math.max(1,Math.ceil(Math.hypot(rat.vx,rat.vy)*dt/TILE/.065));
    const dx=rat.vx*dt/TILE/n,dz=rat.vy*dt/TILE/n;
    const radius=HERO3.active.body.waist;
    function step(x,z){
      const r=at(x,z),y=r&&surface(r,x,z,radius*.65),feet=p.y+rat.jumpY;
      if(y==null){
        if(!p.air){
          const base=p.roof.shape(p.x,p.z);
          if(p.roof.lip && feet+.09<base+p.roof.lip)return;
          p.air=true;p.y=0;rat.jumpY=feet;
        }
      }else{
        const edge=p.air||p.roof!==r;
        if(!p.air && (edge||p.roof.shape(p.x,p.z)-r.shape(x,z)>2) &&
           feet+.09<p.roof.shape(p.x,p.z)+p.roof.lip)return;
        if(edge && feet+.09<r.shape(x,z)+r.lip)return;
        if(y>feet+.13)return;
        const drop=p.y-y;
        if(rat.jumpY>.01||drop>.14||edge)rat.jumpY=Math.max(0,feet-y);
        p.y=y;p.roof=r;p.air=false;
      }
      p.x=x;p.z=z;
    }
    for(let i=0;i<n;i++){
      if(dx)step(p.x+dx,p.z);
      if(dz)step(p.x,p.z+dz);
    }
    rat.x=p.x*TILE;rat.y=p.z*TILE;
    if(p.air && rat.jumpY<=.01){
      rat.deck=null;
      resolveTile(rat,11,rat.x,rat.y);
    }
    return true;
  }
  function offer(){
    const p=rat.deck;
    if(!p?.roof||p.air||rat.jumpY>.24)return null;
    let near=null,dist=1.06;
    for(const o of p.roof.items){
      if(Math.abs(p.y-p.roof.shape(o.x,o.z))>1.2 && Math.abs(p.y-o.top)>.5)continue;
      if(o.wall?.dead || !labels[o.kind] || (cooldowns.get(o.key)||0)>G.t)continue;
      const d=Math.hypot(Math.max(0,Math.abs(p.x-o.x)-o.w/2),Math.max(0,Math.abs(p.z-o.z)-o.d/2));
      if(d>=dist)continue;
      dist=d;near=o;
    }
    if(!near)return null;
    const {x,z,w,d,kind}=near;
    return {kind:'roofAction',ref:near,x:x*TILE,y:z*TILE,label:p.roof.ladder&&kind==='hatch'?'沿黄色检修梯下楼':labels[kind],
      anchor:{x,z,r:Math.max(w,d)/2,base:p.roof.shape(x,z),h:Math.max(.18,near.top-p.roof.shape(x,z))}};
  }
  function entry(){
    if(!G.inBuilding){
      if(G.floor||G.inPipe||G.inHole||G.fall||rat.deck||rat.stairway||rat.jumpY>.2||
         BAYRAIL.active()||TideSewer.active()||TIDE_FERRY.riding())return null;
      const x=rat.x/TILE,z=rat.y/TILE;
      for(const r of W3.oldRoofs){
        const a=r.ladder;
        if(!a||Math.hypot(x-a.x,z-a.z)>.87)continue;
        return {kind:'roofEntry',ref:r.b,label:'沿黄色检修梯上屋顶',x:a.x*TILE,y:a.z*TILE,
          anchor:{x:a.x,z:a.z,base:0,r:.34,h:1.5}};
      }
      return null;
    }
    const current=CITYGAME.current(),a=current?.plan?.roofAccess;
    if(!a||G.inBuilding?.riding||rat.stairway||CITYGAME.onStairs()||
       Math.hypot(rat.x/TILE-a.x,rat.y/TILE-a.z)>.64)return null;
    return {kind:'roofEntry',ref:current.building,label:'打开屋顶检修口',x:a.x*TILE,y:a.z*TILE,
      anchor:{x:a.x,z:a.z,base:CITYGAME.floorBaseY(),h:.12,r:.3}};
  }
  function use(t){
    const o=t.ref,b=rat.deck.roof.b;
    if(o.kind==='hatch'){
      const prev=rat.deck;rat.deck=null;
      if(prev.roof.ladder){
        const a=prev.roof.ladder;
        rat.x=a.x*TILE;rat.y=a.z*TILE;
        rat.vx=rat.vy=rat.jumpY=rat.jumpVy=rat.jumpBuf=rat.dashT=rat.glideT=0;
        C3.snap();return;
      }
      if(!CITYGAME.enterBuilding(b.id,b.floors.length-1))rat.deck=prev;
      return;
    }
    cooldowns.set(o.key,G.t+(o.kind==='food'?45:6));
    let msg;
    switch(o.kind){
      case 'fan':rat.jumpY=.04;rat.jumpVy=10.8;msg='风机把你吹上了天';break;
      case 'food':rat.gut=Math.min(CFG.gutMax,rat.gut+CFG.eatGain);msg='找到一份屋顶加餐';break;
      case 'bell':case 'signal':addNoise(24,o.x*TILE,o.z*TILE);msg='响声传到了街上';break;
      case 'solar':rat.dashCd=0;rat.stamina=CFG.staminaMax;msg='冲刺已就绪';break;
      default:rat.stamina=CFG.staminaMax;msg='体力已恢复';
    }
    burst(rat.x,rat.y,8,o.kind==='tank'?'#7ddafa':'#ffd979',80);
    UI3.toast(msg);
  }
  return {house,create,item,furnish,available,roof,visit,move,approach,land,offer,entry,use,reset(){cooldowns.clear();}};
})();
