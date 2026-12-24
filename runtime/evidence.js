// One loss can have only one origin. Neither proximity nor the news feed counts as evidence.
// Physical carriers keep a weak link across frames. Only leading cases stay on file.
const Evidence=(()=>{
  const names={
    aircraft:'客机',ferry:'客轮',vending:'售货机',vendingMachine:'售货机',trafficlight:'红绿灯',glass:'玻璃',table:'桌子',
    fridge:'冰箱',tv:'电视',sofa:'沙发',lamp:'路灯',tree:'树木',hydrant:'消防栓',chair:'椅子',
    parkedcar:'停放车辆',parkedcar2:'停放车辆',bin:'垃圾桶',box:'纸箱',boxes:'纸箱',bench:'长椅',
    cabinet:'橱柜',building:'整栋建筑',barrier:'围栏',cone:'路锥',desk:'书桌',wall:'墙体',
    trafficCone:'路锥',counter:'柜台',shelf:'货架',freezer:'冰柜',glasswall:'玻璃墙',kiosk:'自助机',
    shopping:'购物车',cart:'行李车',concretePost:'承重柱',terminal:'航站设施',truck:'货车',transformer:'变压器',trolley:'手推车',
    viaductPier:'高架桥墩',viaductSpan:'高架箱梁',railParapet:'高架挡墙',catenary:'接触网'
  };
  let links,serial,active,bestDrop,fatal,leaders,last,accounted;
  function reset(){
    links=new WeakMap();serial=accounted=0;active=bestDrop=fatal=last=null;leaders=[];
  }
  function place(at){
    if(typeof TIDE_FERRY!=='undefined'&&TIDE_FERRY.riding())return '帆影航线 · 潮声号';
    const rail=Tide.railState();
    if(G.inBuilding)return G.inBuilding.building.name+' '+(G.inBuilding.level+1)+'F';
    if(rail)return rail.st?.name||rail.train?.line?.name||'轨道交通';
    if(G.floor)return '老城阁楼';
    const x=at?.x??rat.x/TILE,z=at?.z??rat.y/TILE;
    return TIDE_SITE.airportZone(x,z)||CITY3D.districtAt(x,z)?.name||'潮湾市';
  }
  function begin(kind,title,carrier,at){
    const root={id:++serial,kind,title,where:place(at),scope:WorldManager.layer(),time:Math.floor(G.livedTime),
      total:0,count:0,hops:0,steps:[],born:G.t,
      x:at?.x??(kind==='drop'&&carrier?carrier.x:rat.x)/TILE,
      z:at?.z??(kind==='drop'&&carrier?carrier.y:rat.y)/TILE};
    links.set(root,root);
    if(carrier)links.set(carrier,root);
    return root;
  }
  function of(source){return links.get(source)||null;}
  function attach(target,source=active){
    const root=of(source);
    if(target){if(root)links.set(target,root);else links.delete(target);}
    return root;
  }
  function within(source,fn,...args){
    const prev=active;
    active=of(source);
    try{return fn(...args);}finally{active=prev;}
  }
  function hop(source,what){
    const root=of(source);
    if(!root)return;
    root.hops++;
    root.steps.push({label:what,amount:0,n:1,time:Math.floor(G.livedTime)});
  }
  function record(key,kind,amount,source,at,indirect,asset){
    const baseLabel = key==='satire'
      ? (asset?.quote?.[1] || (typeof Satire!=='undefined' && Satire.priceOf?.(kind)?.[1]) || '特色附加理赔')
      : (key==='broken'&&names[kind]?names[kind]+'损坏':(VALUATION3.rates[key]?.[1]||'专项理赔'));
    const label=(indirect?'连带':'')+baseLabel;
    const root=of(source)||active||begin('single',label,null,at);
    root.total+=amount;root.count++;accounted+=amount;
    const steps=root.steps;
    const tail=steps.at(-1);
    const time=Math.floor(G.livedTime);
    if(tail?.label===label&&tail.time===time){tail.amount+=amount;tail.n++;}
    else steps.push({label,amount,n:1,time});
    // No history of carried meshes, full actor objects or stale level references.
    if(root.kind==='runaway'||root.kind==='shipwreck'||root.kind==='cityWave')fatal=root;
    if(root.kind==='drop'&&(!bestDrop||bestDrop.total<root.total))bestDrop=root;
    if(root.count>1||root.hops){
      if(!leaders.includes(root))leaders.push(root);
      leaders.sort((a,b)=>b.total-a.total||b.count-a.count||a.id-b.id);
      if(leaders.length>5)leaders.pop();
      last={root,until:G.t+4};
    }
    Casebook.bill(root,key,kind,at);
    Comedy.emit('bill',{root,key,kind,amount,source,at,indirect,asset});
  }
  function actorHit(actor,car){
    const root=playerSkid(car)?of(car):actor?.ratIncidentUntil>G.t&&(!actor.slipClaimUntil||actor.slipClaimUntil>=G.t)?of(actor):null;
    if(root&&car&&car.ratCrash)attach(car,root);
    return root;
  }
  function report(){
    const chains=leaders.slice();
    if(bestDrop&&!chains.includes(bestDrop))chains.push(bestDrop);
    if(fatal&&!chains.includes(fatal))chains.push(fatal);
    return {chains,bestDrop,best:leaders[0]||null,accounted};
  }
  function live(){
    if(!last||last.until<G.t)return null;
    const a=last.root;
    return [a.title,a.count,a.total];
  }
  reset();
  return {reset,begin,of,within,attach,record,actorHit,hop,report,live,get active(){return active;}};
})();
