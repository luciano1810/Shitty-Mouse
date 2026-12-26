// 烧毁时与木框一同散落的面料或器皿。
function fixtureBurnFinish(kind){
  if(kind==='sofa'||kind==='armchair')return 'cloth';
  return kind==='coffee'?'ceramic':null;
}
// 飞散颗粒与落地小片共用陈设材质。地毯、书纸也会被座椅旁的火点同时波及。
function fixtureChipStyle(kind){
  if(kind==='sofa'||kind==='armchair'||kind==='bed'||kind==='bunk'||kind==='cradle')return 'upholstery';
  if(kind==='coffee')return 'coffee';
  if(/^(rug|carpet|bathmat|mat|laundrybasket|curtain)$/.test(kind))return 'cloth';
  if(/^(books|papers|boxes|carton)$/.test(kind))return 'paper';
  if(/^(basin|dish|toilet|jar|sink|tub|plantlittle|plantbig)$/.test(kind))return 'ceramic';
  if(/^(tv|washer|fridge|freezer|stove|rail|hood|lampitem|bike|mirror|casterChair)$/.test(kind))return 'metal';
  if(/^(sideboard|trunk|counter|island|nightstand|beam|clock|frame|easel|coatrack|toybox|atticChest|whiteboard)$/.test(kind))return 'wood';
  const surface=DamageMaterial.material(kind);
  return surface==='wood'||surface==='green'?'wood':surface==='metal'?'metal':'stone';
}
// 同一个爆点只处理一次。进入独立建筑时 MAP[0] 属于该建筑，旧城不读取它。
function oldFixtureDamage(view,fire){
  const {FURN,hide,loose,fx,trees,lamps,signs}=view;
  const {emitBits,emitGlass,emitSplash}=fx;
  const {spawn}=loose;
  let handled,marks,objectsAt,fireAt;
  function reset(){
    handled=new WeakMap();
    marks=new WeakMap();
    objectsAt=fireAt=0;
  }
  const baseYOf=floor=>floor?FLOOR1_Y:0;
  const TIPPY = new Set([
    'table', 'chair', 'stool', 'sofa', 'armchair', 'coffee', 'diningtable',
    'desk', 'deskL', 'tv', 'shelf', 'bookshelf', 'sideboard', 'plantbig',
    'plantlittle', 'lampitem', 'trunk', 'bin', 'boxes', 'toybox'
  ]);
  const CASES = new Set(['fridge', 'wardrobe', 'cabinet', 'freezer']);
  const GLASSY = new Set(['tv', 'mirror', 'frame', 'dish', 'lampitem']);

  const piecesOnly=new Set(['crate','box','junk','fence']);
  const tumble=new Set(['bench','trash','barrel','sign','traffic','planter','hydrant','cone','cart']);

  function burn(o,floor,amount){
    const old=marks.get(o)||0;
    if(old>=1)return;
    const next=Math.min(1,old+amount);
    marks.set(o,next);
    view.tint(o,floor,Math.pow(.62,next-old),next);
    if(!FURN[o.kind])return;
    o.charred=next;
    if(next===1&&!handled.has(o)){
      handled.set(o,'collapsed');
      hide(o,floor);
      spawnFurn(o,floor,{sy:.32,spin:.3,cat:'generic'});
      furnBits(o,floor,8,1.4);
    }
  }
  function spawnFurn(o,floor,opts){
    const c=fixtureCenter(o);
    spawn(o,{baseY:baseYOf(floor),bx:c.x,bz:c.z,...opts});
  }
  function furnBits(o, floor, n, power){
    const c = fixtureCenter(o);
    const pal = o.kind === 'sofa' || o.kind === 'armchair'
      ? [0x6a5a62, 0x4a3f48, 0x80453e, 0x8a7a68]
      : (o.kind === 'fridge' ? [0xd8d6cc, 0x8a8a90, 0x3a3d44] : [0x7a5836, 0x9c7a4e, 0x4a3520, 0x8a6a44]);
    const remnant=o.charred>=1?fixtureBurnFinish(o.kind):null;
    emitBits(c.x, baseYOf(floor) + 0.6, c.z, n, {
      remnant,deck:baseYOf(floor),chips:fixtureChipStyle(o.kind),
      colors: pal, speed: 1.8 + (power || 1) * 0.8, up: 1.8 + (power || 1) * 0.9, size: 0.07
    });
    if (GLASSY.has(o.kind)){
      emitGlass(c.x, baseYOf(floor) + 0.9, c.z, 0, 1, 6, power || 1);
    }
  }

  function breakFurniture(o,floor,thrown,vy){
    if(!thrown&&CASES.has(o.kind)){
      view.keepShell(o);
      view.open(o);
      burn(o,floor,.35);
      furnBits(o,floor,5,1.2);
      return;
    }
    hide(o,floor);
    spawnFurn(o,floor,{vy});
    furnBits(o,floor,thrown?5:7,thrown?1.2:1.3);
  }
  function tipFurn(o,floor,x,z,power){
    handled.set(o,'tipped');
    hide(o,floor);
    const c=fixtureCenter(o),dx=c.x-x,dz=c.z-z;
    const p=Math.min(2.2,power*.9),speed=(2.2+p)/(Math.hypot(dx,dz)||1);
    spawnFurn(o,floor,{vx:dx*speed,vz:dz*speed,vy:1.5+p,spin:(hash((o.x|0)+3,(o.y|0)+7)-.5)*7});
    furnBits(o,floor,5,p);
  }
  function blastFurniture(floor,x,z,R,power){
    let n=0;
    for(const o of MAP[floor].objs){
      if(!FURN[o.kind]||handled.has(o))continue;
      const c=fixtureCenter(o),d=Math.hypot(c.x-x,c.z-z);
      if(d>R+.7)continue;
      if(CASES.has(o.kind)){
        view.open(o);
        burn(o,floor,.1);
        if(d<R*.30&&power>2&&!handled.has(o))tipFurn(o,floor,x,z,power);
      }else if(TIPPY.has(o.kind))tipFurn(o,floor,x,z,power);
      else if(GLASSY.has(o.kind)){
        furnBits(o,floor,6,power);
        burn(o,floor,.12);
      }
      if(++n===9)break;
    }
  }

  function debrisPalette(kind){
    if (kind === 'sign' || kind === 'traffic') return [0xff5f7a, 0x59e0c0, 0xffc07a, 0x6a6a72];
    if (kind === 'crate' || kind === 'box' || kind === 'junk' || kind === 'fence' || kind === 'bench' || kind === 'table' || kind === 'chair' || kind === 'stool')
      return [0x7a5836, 0x9c7a4e, 0x4a3520, 0x8a6a44];
    if (kind === 'trash' || kind === 'bin' || kind === 'barrel' || kind === 'hydrant' || kind === 'cart')
      return [0x7a7e86, 0x3a3d44, 0x8a4f34, 0x9a342e];
    return [0x8a8880, 0x5e5c56, 0xaaa69a, 0x6a3f32];
  }
  function breakStreet(o,floor,thrown){
    hide(o,floor);
    const c=fixtureCenter(o);
    if(thrown?!piecesOnly.has(o.kind):tumble.has(o.kind)){
      const motion=thrown?{vx:1,vz:1,vy:2.6,spin:3}:{
        vx: (hash((o.x | 0) + 1, (o.y | 0) + 7) - 0.5) * 1.8,
        vz: (hash((o.x | 0) + 5, (o.y | 0) + 3) - 0.5) * 1.8,
        vy: 0.8 + hash(o.x | 0, o.y | 0) * 1.6,
        spin: (hash(o.x | 0, o.y | 0) - 0.5) * 7,
      };
      spawn(o,{x:c.x,z:c.z,baseY:baseYOf(floor),bx:c.x,bz:c.z,...motion});
    }
    const pal=debrisPalette(o.kind);
    emitBits(c.x,baseYOf(floor)+.20,c.z,thrown?7:5,{colors:pal,speed:2.6,up:2.2,size:.075});
    if(o.kind==='sign'||o.kind==='traffic')
      emitBits(c.x,baseYOf(floor)+1.2,c.z,8,{colors:pal,speed:3,up:2.8,size:.06});
  }

  function blastStreet(x,z,R,power){
    lamps.damageNear(x,z,R,power);
    trees.shakeNear(x,z,R,power);
    signs.shakeNear(x,z,R,power);
    for(const o of MAP[0].objs){
      if((o.kind!=='sign'&&o.kind!=='traffic')||handled.has(o))continue;
      const c=fixtureCenter(o);
      if(Math.hypot(c.x-x,c.z-z)>R*.95+.6)continue;
      handled.set(o,'sway');
      hide(o,0);
      spawn(o,{x:c.x,z:c.z,baseY:0,mode:'sway',swayAmp:.12+Math.min(.22,power*.08),bx:x,bz:z});
    }
    fx.groundDecal(x,z,Math.max(.8,R),0xffffff);
    if(G.weather.wetness>.10)emitSplash(x,z,Math.max(.8,R*.7),power);
    emitBits(x, 0.18, z, 4 + Math.round(Math.min(6, R * 1.3)), {
      colors: [0x8a8880, 0x5e5c56, 0x2a2724, 0x9a8a76],
      speed: 2.0 + power * 0.8, up: 2.4 + power * 0.8, size: 0.07
    });
  }

  function blast({x,z,floor,R,power,t}){
    if(x-R>legacyEdge.w||z-R>legacyEdge.h||x+R<0||z+R<0)return;
    if(!floor){
      view.walls(x,z,R,power,t);
      blastStreet(x,z,R,power);
    }
    blastFurniture(floor,x,z,R,power);
  }
  function damaged(o,floor,collapse=false,vy=0){
    if(o.kind==='tree'){
      if(o.hitFlash>0){
        o.hitFlash=0;
        if(!o.broken)trees.shakeNear(o.x+.5,o.y+.5,.7,.63);
      }
      return;
    }
    if(!o.thrown&&!o.broken)return;
    const status=o.thrown?'thrown':'broken';
    if(o.support||collapse&&handled.has(o)){
      // 楼板撤掉后连柜壳一起撤，已抛出的物件只移动原件。
      if(handled.get(o)!=='collapsed'){
        hide(o,floor);
        handled.set(o,'collapsed');
      }
      return;
    }
    if(handled.get(o)===status||handled.get(o)==='thrown'||handled.get(o)==='collapsed')return;
    handled.set(o,status);
    if(o.kind==='lamp')return;
    if(FURN[o.kind])breakFurniture(o,floor,collapse||!!o.thrown,vy);
    else breakStreet(o,floor,!!o.thrown);
  }

  function update(dt,near){
    const w=G.weather;
    objectsAt+=dt;fireAt+=dt;
    const objects=near&&objectsAt>=.12;
    const heat=fireAt>=.30&&G.fires.length&&w.wetness<=.55&&(w.snowCover??w.snow)<=.25;
    if(objects)objectsAt=0;
    if(fireAt>=.30)fireAt=0;
    if(!objects&&!heat)return;
    for(let floor=0;floor<2;floor++){
      for(const o of MAP[floor].objs){
        if(objects)damaged(o,floor);
        if(!heat||handled.has(o)||o.charred===1||o.kind==='lamp'||o.kind==='tree')continue;
        const c=fixtureCenter(o);
        if(FURN[o.kind]){
          if(fire.near(c.x*TILE,c.z*TILE,baseYOf(floor),floor?'attic':'street',48))
            burn(o,floor,(o.kind==='sofa'||o.kind==='armchair') ? .14 : .10);
        }else if(!floor&&G.fires.some(f=>fire.danger(f,'street',0)&&
          Math.hypot(f.x/TILE-c.x,f.y/TILE-c.z)<1.9))burn(o,0,.075);
      }
    }
  }
  return {blast,update,reset,collapse:(o,floor,vy)=>damaged(o,floor,true,vy)};
}
