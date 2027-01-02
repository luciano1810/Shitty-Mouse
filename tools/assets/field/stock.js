// views aisle-basket=10 aisle-freezer=10 aisle-cinema=10
// Real furniture instances. Keep the room mounted until the final return trip.
// views hometravel-bits=75 counterdoor-bits=102 cupboard-bits=90
// views snacks-place snacks-open snacks-taken snacks-hit=8 snacks-bits=94 snacks-back
// views suitcase-place suitcase-open suitcase-taken suitcase-hit=9 suitcase-bits=110 suitcase-back
// views mains-place mains-break=75 mains-aisle
// views careline-place careline-caught=7 careline-drop=14 careline-bits=86 careline-back
// views seats-aisle seats-shoulder seats-side seats-strike=16 seats-loose=108 seats-return
// views seats-front seats-corner seats-top seats-hit=14 seats-bits=93 seats-back
// views stacks-files stacks-locker stacks-splinters=21 stacks-settled=99 stacks-reverse
// views stacks-face stacks-trap stacks-hit=9 stacks-bits=130 stacks-back
// views chiller-place chiller-open chiller-taken chiller-hit=12 chiller-bits=99 chiller-back
// views closet-place closet-open closet-taken closet-hit=14 closet-bits=97 closet-back
// views washer-place washer-hit=11 washer-bits=91 washer-back
// views sink-place sink-hit=13 sink-bits=101 sink-back
// views stove-place stove-hit=11 stove-bits=87 stove-back
// views toilet-place toilet-hit=10 toilet-bits=102 toilet-back
// views padding-place padding-hit=10 padding-bits=92 padding-back
// views screenbox-place screenbox-hit=10 screenbox-bits=87 screenbox-back
// views longrack-place longrack-open longrack-taken longrack-hit=14 longrack-bits=96 longrack-back
// views shopice-place shopice-open shopice-taken shopice-hit=10 shopice-bits=104 shopice-back
{
  const tasks={
    hometravel:['luggage','hotel'],counterdoor:['freezer','retail'],cupboard:['fridge'],
    snacks:['meeting','meeting','office'],suitcase:['luggage','hotel'],
    mains:['pipe','mechanical','industrial'],careline:['ivStand'],seats:['cinemaBank'],
    stacks:['locker'],chiller:['fridge'],closet:['wardrobe'],washer:['washer'],sink:['sink'],
    stove:['stove'],toilet:['toilet'],padding:['sofa'],screenbox:['tv'],
    longrack:['shelf','retail'],shopice:['freezer','retail']
  };
  const lamp=(k,a)=>k==='seats'?.63+a*.12:k==='careline'||k==='closet'||k==='chiller'?1:k==='suitcase'?.5:.65;
  function findFixture(key){
    const [kind,...programs]=tasks[key];
    if(key==='stacks')return {kind,id:TIDE_MARINA_FORM.id,level:0,x:CITY3D.getBuilding(TIDE_MARINA_FORM.id).x0+47,z:CITY3D.getBuilding(TIDE_MARINA_FORM.id).y0+36.5,s:1,d:3.7};
    let best,tries=0;
    function score(b){
      if(key==='seats')return b.use==='cinema'?5:-2;
      if(key==='careline')return ['clinic','hospital','health'].includes(b.use)||b.kind==='hospital'?5:-2;
      if(programs.length)return b.floors.some(f=>programs.includes(f.program))?2:-2;
      return b.id.includes('residential')?2:b.id.includes('hotel')?1:0;
    }
    const blocks=CITY3D.allBuildings.filter(b=>b.floors?.length&&b.enterable!==false&&!b.infill&&!b.newBay&&!b.airport&&!b.marina&&score(b)>=0).sort((a,b)=>score(b)-score(a));
    hunt: for(const b of blocks)for(let level=0;level<Math.min(b.floors.length,8);level++){
      if(programs.length&&!programs.includes(b.floors[level].program))continue;
      if(++tries>90)break hunt;
      const p=FloorPlans.generate(b,level);
      for(const [slot,o] of p.objs.entries()){
        if(o.kind!==kind||o.broken||o.core&&kind!=='pipe')continue;
        const x=o.centerX??o.x+(o.w||1)*.5,z=o.centerZ??o.y+(o.h||1)*.5;
        const s=o.front||(o.flip?-1:1),side=kind==='shelf'&&o.w<o.h;
        let d=0;
        for(let k=1;k<=4;k+=.5){
          if(![0,.45,-.45].every(i=>!/[#VX]/.test(p.grid[Math.floor(z+(side?i:s*k)-p.y0)]?.[Math.floor(x+(side?s*k:i)-p.x0)]??'#')))break;
          d=k;
        }
        const rank=d+Math.min(o.w||1,3)*.1+(level>0?.1:0)-slot*.012-(side?1:0);
        if(!best||rank>best.rank)best={id:b.id,level,slot,x,z,s,side,d:Math.max(1.37,d+.08),kind,rank};
        if(rank>=3.36)break hunt;
      }
    }
    if(!best)throw Error('no specimen '+kind+' in '+tries+' floors');
    return best;
  }
  function session(key){
    const a=findFixture(key),{id,level,x,z,s}=a;
    if(!CITYGAME.enterBuilding(id,level))throw Error('cannot enter '+id);
    const {plan:p,citySources}=CITYGAME.current();
    const objs=key==='stacks'?p.objs.filter(o=>o.ferryLocker):[p.objs[a.slot]];
    const o=objs[0],src=citySources.find(q=>q.obj===o);
    if(!o||key==='stacks'&&objs.length!==4||key!=='stacks'&&o.kind!==a.kind)throw Error('bad fixture '+key);
    note('found',{...a,slots:objs.map(q=>[q.kind,q.x,q.y,q.w,q.h,q.roomSlot,q.fragments?.length]),stock:src?.stock});
    const y=CITYGAME.floorBaseY()+(p.surfaceY||0);
    storage={...a,item:a.kind,kind:key,y,objs,o,src,initial:src?.stock,tier:o.tier||0};
    Object.assign(rat,{x:(x+(a.side?s*1.12:-.48))*TILE,y:(z+(a.side?-.48:s*(o.h*.5+.55)))*TILE,
      ang:a.side?(s>0?Math.PI:0):-s*1.21,inv:120,vx:0,vy:0,jumpY:0});
  }
  const take=({o,src,initial,kind},angle)=>{
    if(!src){check(false,'no inventory source '+o.wreckKey);return;}
    const anim=OldFixtures.anim(o);
    if(angle==='open'){
      const t={kind:'source',ref:src,x:src.x,y:src.y};
      check(I3.play('source',t,()=>searchSource(src)),'no action');
      for(let i=0;i<9;i++)I3.update(1/60);
      note('opening',{state:anim?.state(),stock:src.stock});
      if(['longrack','chiller','closet'].includes(kind))check(anim?.state()>.87,'stationary hinge');
    }else{
      for(let i=0;i<76;i++){I3.update(1/60);updateFoods(1/60);}
      const food=G.foods.find(f=>f.source===src.key);
      check(src.stock===initial-1&&!!food&&(!anim||anim.state()===0),'inventory or closed pose');
      if(food){
        const saved={x:rat.x,y:rat.y};
        Object.assign(rat,{x:food.x,y:food.y});updateFoods(1/60);
        note('take',{type:food.type,source:food.source,left:src.stock,held:!G.foods.includes(food)});
        check(!G.foods.includes(food),'food left behind');
        Object.assign(rat,saved);
        for(let i=0;i<40;i++)I3.update(1/60);
      }
    }
  };
  routes.aisle=angle=>{
    session(({basket:'longrack',freezer:'shopice',cinema:'seats'})[angle]);
    const {x,y,z,s,d,side}=storage;
    const r=Math.min(2.62,d-.08);
    look([x+(side?s*r:.39),y+.64,z+(side?.39:s*r)],[x-(side?0:.45),y+1.07,z-(side?.45:0)],66);
  };
  function trackFixture(angle,key){
    if(storage?.kind!==key||!G.inBuilding)session(key);
    const a=storage,{x,y,z,s,d,side,objs,o,tier,id,level}=a;
    const shot=angle;
    if(key==='seats'){
      if(angle==='return')angle='back';
      if(angle==='strike')angle='hit';
      if(angle==='loose')angle='bits';
      report=()=>{
        const poses=G.npcs.filter(n=>n.eventNpc?.seatAnchor).map(n=>{
          const seat=n.eventNpc.seatAnchor;
          return [seat.row?.roomSlot,seat.row?.broken,+(n.seatMix||0).toFixed(2),n.look.scale,ActorModels.tracked.npcs.get(n)?.group.position.y];
        });
        note('seating',poses);
        check(poses.length&&poses.every(([,broken,mix])=>!broken||!mix),'unsupported spectator');
      };
    }
    if(['hometravel','counterdoor','cupboard'].includes(key)){
      check(CITYDAMAGE.damage(o,1000,false,true),'broken prop');
      Object.assign(rat,{x:(x+.826)*TILE,y:(z+s*1.4)*TILE});
      return look([x+.321,y+.799,z+1.532*s],[x,y+.246,z],73);
    }
    if(angle==='splinters')angle='hit';
    if(angle==='reverse')angle='back';
    if(angle==='open'||angle==='taken')take(a,angle);
    if(angle==='break'){
      const cut=StructuralDamage.addFloorBreach(id,level,x+1.52,z+.2,1.09,false,true);
      note('pipe',{cut:!!cut,removed:BuildingDamage.floor(id,level)?.removed,broken:!!o.broken});
      check(cut&&!o.broken,'pipe support');
    }else if(angle==='hit'||angle==='caught'){
      for(const item of objs){
        const sample=CITYPARTS.extractShards(item,5,null,y);
        const hit=CITYDAMAGE.damage(item,1000,false,true);
        check(hit&&item.broken,'not destroyed '+item.kind);
        note('broken',{id:item.wreckKey,hit,style:sample.map(f=>f.slice(8,10)),key:item.kind});
      }
    }else if(angle==='back'){
      CITYGAME.leaveBuilding();
      if(!CITYGAME.enterBuilding(id,level))throw Error('cannot return '+id);
      const {plan:p,citySources}=CITYGAME.current();
      const rows=objs.map(q=>[q.wreckKey,!!p.slots[q.roomSlot]?.broken,!!p.slots[q.roomSlot]?._hidden,
        citySources.some(src=>src.wreckKey===q.wreckKey)]);
      check(rows.every(([k,b,h,r])=>k&&!r&&(b||h||!p.objs.some(i=>i.wreckKey===k))),'stale slot');
      note('returned',rows);
    }
    const low=['bits','back'].includes(angle),front=key==='stacks',seat=key==='seats';
    if(['files','locker','splinters','settled','reverse'].includes(shot)){
      const left=shot==='files'||shot==='settled',cx=x+(left?-1.86:1.86);
      const target=left?x-1.94:x+1.94;
      return look([cx+.27,y+(low||shot==='settled'?1.87:1.3),z+1.98],
        [target,y+(shot==='settled'||low?.45:1),z],78);
    }
    if(seat){
      const sign=shot==='side'?1:-1,end=shot==='side'||shot==='aisle',rise=y+.1+tier*.12;
      return look([x+sign*(end?1.25:.66),rise+(shot==='shoulder'?.76:low?1.48:1.208),z+(end?.86:1.61)],
        [x,rise+(low?.31:.82),z-.03],shot==='shoulder'?52:72);
    }
    const distance=Math.min(d,front?3.54:seat||key==='snacks'?3.03:key==='careline'||low?2.44:1.97);
    const u=angle==='corner'?-(o.w*.5+.12):angle==='trap'?1.94:angle==='aisle'?-.75:low?.65:front?.27:.44;
    const height=angle==='top'||low||angle==='break'?2.17:key==='snacks'?1.84:key==='suitcase'?1.01:1.17;
    const aim=low?.27:front?.97:lamp(key,tier);
    look([x+(side?s*distance:u),y+height,z+(side?u:s*distance)],[x,y+aim,z],front?77:seat?74:62);
  }
  for(const name in tasks)routes[name]=trackFixture;
}
