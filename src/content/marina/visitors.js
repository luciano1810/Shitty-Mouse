// 帆影汇 · 只在北翼与花园近景出场的旅客。演员使用市民骨架，
// 不加入 G.npcs、交互候选或接触表，售票、导览与同行逻辑仍由原场景负责。
function marinaVisitors({visitors,current,benches,open,railActive}){
  const F=TIDE_MARINA_FORM,PI=Math.PI,east=PI/2,west=-east;
  let hall,garden;
  const cafes=new WeakMap();
  function build(shell){
    hall={group:TIDE_KIT.branch(shell,'1F · 北厅来客',0,.065,0),people:[]};
    garden={group:TIDE_KIT.branch(shell,'4F · 花园来客',0,F.storey*3+.012,0),people:[]};
    hall.group.visible=garden.group.visible=false;
    const fixtures=TIDE_MARINA_HALL.fixtures(),gardenFixtures=benches();
    function add(area,id,x,z,yaw,kind,prop,action,opts={}){
      const seed=npcHash32('marina/visitors/'+id);
      const p={id,x,z,yaw,kind,prop,action,seed,phase:(seed%1979)/100,...opts};
      if(p.tag){
        const list=area===hall?fixtures:gardenFixtures;
        const item=list.find(q=>q.tag===p.tag&&Math.abs(q.x-x)<=q.w/2+.86&&Math.abs(q.z-z)<=q.d/2);
        p.owner=item?.owner;
      }
      area.people.push(p);
    }
    // 客人站在柜台侧边，问询屏、售货机前留出操作位。中间换乘道及北入口保持畅通。
    add(hall,'info',1283.23,624.17,east,'staff','none','explain',
      {tag:'service',wait:[1283,621.34],uniform:true});
    add(hall,'ask',1286.19,625.51,west+.26,'tourist','bag','listen',
      {tag:'service',wait:[1285.6,627.7]});
    add(hall,'baker',1296.43,624.55,west,'chef','none','greet',
      {tag:'cafe',wait:[1297.35,627.83],uniform:true});
    add(hall,'snack',1293.25,623.64,east-.18,'shopper','shopping','browse',
      {tag:'cafe',wait:[1293.21,627.88]});
    add(hall,'rest',1284.974,631.673,east,'walker','none','phoneCheck',
      {tag:'bench',seat:.495,wait:[1286.1,632.96]});
    add(hall,'paper',1299.18,614.71,east-.12,'commuter','briefcase','browse',
      {tag:'press',wait:[1298.72,619.56]});
    add(hall,'fares',1293.22,617.2,east-.16,'commuter','none','phoneCheck',
      {tag:'rail',wait:[1293.37,620.74]});
    add(hall,'east',1303.45,619.7,0,'shopper','shopping','survey',{end:631.2,speed:1.14});
    add(hall,'west',1278.2,622.3,0,'tourist','camera','survey',{end:632.5,speed:.96});

    add(garden,'flowers',1302.737,630.207,0,'tourist','none','survey',
      {tag:'bench',seat:.537,wait:[1303.92,631.65]});
    add(garden,'reader',1310.673,630.757,0,'commuter','none','phoneCheck',
      {tag:'bench',seat:.537,wait:[1310.9,632.18]});
    add(garden,'path',1307.85,625.2,0,'walker','bag','survey',{end:630.55,speed:.79});
    add(garden,'order',1319.43,640.9,PI,'shopper','shopping','browse',
      {cafe:'bar',wait:[1315.28,641.14]});
    // 庭院南部第一排东桌。两把椅子与桌组共同旋转，桌组损坏后沿南侧空隙离开。
    for(const s of [-1,1]){
      const angle=s*east-.11;
      add(garden,'tea'+s,1322.5+.982*Math.sin(angle),661.5+.982*Math.cos(angle),angle+PI,
        s>0?'walker':'shopper','none',s>0?'sip':'meal',
        {cafe:'table',seat:.528,wait:[1322.5+s*1.1,663.23]});
    }
  }

  // 庭院随楼层载入，可破坏物的生命周期短于建筑外壳。
  function cafeOwners(){
    const plan=current()?.plan;
    if(!plan||plan.level!==3)return null;
    if(!cafes.has(plan))cafes.set(plan,{
      bar:plan.objs.find(o=>o.gardenRole==='bar'),
      table:plan.objs.find(o=>o.gardenRole==='cafe'&&o.x===F.x0+69&&o.y===F.y0+24)
    });
    return cafes.get(plan);
  }
  function create(area,p){
    const a=visitors.create(p,p.seed,p.prop,p.action==='phoneCheck');
    a.look.takeaway=false;a.look.officeCup=p.action==='sip';
    if(p.seat)a.look.scale=1;
    if(p.uniform)Object.assign(a.look,p.kind==='chef'?
      {shirt:'#ffefd1',pants:'#233746',hatKind:'cap',hatColor:'#19716c',apron:true}:
      {shirt:'#156661',pants:'#233746',hatKind:null,accent:'#ecc27b',pattern:'solid'});
    a.carries=false;
    mountVenueVisitor(p,area.group,p.x-F.x0,0,p.z-F.y0);
  }
  function pose(p,now,dt,owner,first,level){
    visitors.pose(p,now,dt,owner,first,level);
    const a=p.actor;
    p.node.position.set(p.px-F.x0,0,p.pz-F.y0);
    p.model.group.position.y=a.seatMix?p.seat-.495:0;
    p.node.rotation.y=p.angle;
    p.model.update(a,dt);
    p.model._poseVer=(p.model._poseVer||0)+1;
  }
  function show(area,near,x,z,now,level){
    if(!near){area.group.visible=false;return;}
    const arriving=!area.group.visible;
    area.group.visible=true;
    const owners=area===garden?cafeOwners():null;
    const strict=Tide.strictVerify;
    let budget=strict?3:1,createMs=0;
    for(const p of area.people){
      const dz=z-Math.max(p.z,Math.min(p.end||p.z,z)),d2=(p.x-x)**2+dz*dz;
      if(d2>38*38){if(p.node)p.node.visible=false;continue;}
      if(!p.node){
        if(!strict&&(budget<=0||createMs>=2.0))continue;
        if(strict&&budget<=0)continue;
        const t0=strict?0:performance.now();
        create(area,p);
        if(t0)createMs+=performance.now()-t0;
        budget--;
      }
      const first=arriving||!p.node.visible||p.last==null||now<p.last||now-p.last>.35;
      p.node.visible=true;
      const owner=p.cafe?owners?.[p.cafe]:p.owner;
      if(!first&&now-p.last<(d2<121?.014:d2<484?.04:.09)&&
        !(p.wait&&p.depart==null&&(!owner||owner.broken||owner._hidden)))continue;
      pose(p,now,first?.016:Math.max(.001,now-p.last),owner,first,level);
    }
  }
  function update(live,x,z){
    if(!hall)return;
    const room=G.inBuilding,now=G.t||0;
    const available=(!room||room.id===F.id)&&open();
    show(hall,available&&live<=0&&Math.abs(x-1290)<52&&Math.abs(z-624)<50&&!railActive(),x,z,now,0);
    show(garden,available&&live===3&&room?.level===3&&Math.abs(x-1312)<50&&Math.abs(z-644)<58,x,z,now,3);
  }
  function stats(){
    function tally(area){
      const seen=area?.group.visible?area.people.filter(p=>p.node?.visible):[];
      return {total:area?.people.length||0,visible:seen.length,seated:seen.filter(p=>p.actor.seatMix).length,
        walking:seen.filter(p=>p.actor.walkSpeed>4).length,waiting:seen.filter(p=>p.depart!=null).length};
    }
    return {hall:tally(hall),garden:tally(garden)};
  }
  return {build,update,stats};
}
