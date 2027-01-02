// 两馆沿用城市房间的库存、损毁、时钟和垂直交通。东厅及球场停车楼仅在同层门线上交接。
const JINGHU=(()=>{
  const models=new Map();
  const {music:concert,stadium:field,garage:parking}=JinghuSite;
  const root=id=>models.get(id)?.root;
  const shell=id=>({get broken(){return CITYBREACH.ruined(id);}});
  const actions={
    goalE:['扯开东侧球网','东门球网散了，比赛暂停。'],
    goalW:['扯开西侧球网','西门球网散了，比赛暂停。'],
    benchE:['掀翻客队替补席','客队水壶滚进了边线。'],
    benchW:['掀翻主队替补席','主队替补席翻了。'],
    score:['咬断计分线','电子记分牌熄了。']
  };
  const {nearby,use}=anchoredFixtureActions('jinghu',actions);
  // Only opaque geometry that is still present in the active shell can
  // hide a street batch. Never bridge a ticket door, a lift or a cutaway.
  function intact(group){
    if(!group)return false;
    for(let p=group;p;p=p.parent)if(!p.visible)return false;
    for(const m of group.children)if(m._kitBaked&&(!m.visible||!m.material.visible||BuildingCuts.pierced(m)))return false;
    return true;
  }
  function prepareCover(eye,view){
    if(!eye?.isPerspectiveCamera||G.inBuilding||eye.position.y>14)return;
    const {x,z}=eye.position;
    if(Math.abs(z-402)<55&&Math.abs(x-773)<60){
      const m=models.get(concert);
      if(m&&intact(m.root))for(const {wall,owner} of m.piers)
        if(!owner.broken&&view.intersectsBox(wall))VISIBILITY3.detailWall(wall);
    }
    if(Math.abs(z-465)<51&&Math.abs(x-649)<49){
      const m=models.get(parking);
      if(m&&intact(m.parts.p0))for(const wall of m.walls)
        if(view.intersectsBox(wall))VISIBILITY3.detailWall(wall);
      if(m&&intact(m.parts.p1))for(const deck of m.decks)VISIBILITY3.blockSlab(deck,view);
    }
  }
  function music(scene,city){
    const piers=[];
    const root=MusicHall.build(scene,city,CONTACT3,shell(concert),(owner,x,z,w,d)=>{
      const a=w*.5-.007,b=d*.5-.007;
      piers.push({owner,wall:new THREE.Box3(new THREE.Vector3(x-a,.018,z-b),new THREE.Vector3(x+a,2.961,z+b))});
    });
    const {base,parts}=musicHallDefinition.terrace;
    const owner=shell(concert);
    for(const {x,z,w,d,y,bench} of parts){
      const top=y-(bench?.07:.001);
      piers.push({owner,wall:new THREE.Box3(new THREE.Vector3(x-w/2+.002,base+.001,z-d/2+.002),
        new THREE.Vector3(x+w/2-.002,top,z+d/2-.002))});
    }
    models.set(concert,{root,piers});return root;
  }
  function garage(scene,city){
    const m=jinghuComplex(city,true,CONTACT3,shell(parking));
    const b=city.getBuilding(parking);
    const L=b.x0+.03,R=b.x1+.97,N=b.y0+.03,S=b.y1+.97;
    const wells=[b.core.stairs,b.core.elevator].map(({x,y,w,h})=>[x-w/2,y-h/2,x+w/2,y+h/2]);
    m.walls=[];m.decks=[];
    for(const [x,z,u,v] of wells){
      for(const a of [x-.018,u+.018])m.walls.push(new THREE.Box3(
        new THREE.Vector3(a-.012,.018,z+.014),new THREE.Vector3(a+.012,3.18,v-.014)));
      m.walls.push(new THREE.Box3(new THREE.Vector3(x+.014,.018,z-.03),new THREE.Vector3(u-.014,3.18,z-.006)));
    }
    // Use only the four rectangles outside the combined stair/lift bounds.
    const x0=Math.min(...wells.map(a=>a[0]))-.03,z0=Math.min(...wells.map(a=>a[1]))-.03;
    const x1=Math.max(...wells.map(a=>a[2]))+.03,z1=Math.max(...wells.map(a=>a[3]))+.03;
    for(const [a,c,d,e] of [[L,N,x0,S],[x1,N,R,S],[x0,N,x1,z0],[x0,z1,x1,S]]){
      if(d-a<.12||e-c<.12)continue;
      m.decks.push(VISIBILITY3.slab([[a,3.09,c],[d,3.09,c],[d,3.09,e],[a,3.09,e]]));
    }
    models.set(parking,m);return m.root;
  }
  function stadium(scene,city){
    const m=jinghuComplex(city,false,CONTACT3,shell(field));
    const p=FloorPlans.generate(city.getBuilding(field),JinghuMatch.pitchLevel);
    m.devices=[];
    p.objs.forEach((o,i)=>{
      if(o.jinghu)m.devices.push([o.jinghu,AssetDamage.fixtureKey(p,o,i)]);
    });
    models.set(field,m);return m.root;
  }
  function step(){
    const here=G.inBuilding;
    if(!here?.building.jinghu||!CITYGAME.current()?.plan.adjoining||here.riding||CITYGAME.onStairs())return;
    const x=rat.x/TILE,z=rat.y/TILE,v=StationEntry.jinghu.venue;
    if(here.id===field&&x>=v.x&&x<v.x+.66&&z>=v.z0&&z<=v.z1){
      if(BAYRAIL.jinghuOpen(z)&&CITYGAME.leaveBuilding({curb:true})){
        if(BAYRAIL.jinghuBridge(x,z)){WorldManager.refreshConcourse();return;}
        CITYGAME.enterBuilding(field,v.level,{passage:true});
      }
      rat.x=(v.x-.32)*TILE;rat.vx=0;
      return;
    }
    const link=JinghuSite.link,to=CITYGAME.current().plan.adjoining;
    if(!to||x<link.x0||x>=link.x1||Math.abs(z-link.z)>.8||(z>=link.z)!==(to===parking))return;
    const level=to===field?link.stadiumLevel:link.level;
    if(!CITYBREACH.ruined(to)&&!BuildingDamage.floor(to,level)?.gap(x,z)&&CITYGAME.leaveBuilding({curb:true})){
      if(CITYGAME.enterBuilding(to,level,{passage:true}))return;
      CITYGAME.enterBuilding(here.id,here.level,{passage:true});
    }
    rat.y=(link.z+(to===parking?-.32:.32))*TILE;rat.vy=0;
  }
  function broken(o,fromRat){
    if(fromRat)UI3.toast(actions[o.jinghu][1],'info',2.6);
  }
  function update(dt){
    const here=G.inBuilding,inside=here?.id===field||here?.id===parking;
    const plan=CITYGAME.current()?.plan;
    jinghuAudience.update(plan);
    const scene=models.get(field);
    if(!scene)return;
    // 场馆外壳独立于球场内的人群和比赛，最终按各批次的实际包围盒裁剪。
    root(concert).visible=!CITYBREACH.ruined(concert);
    root(parking).visible=!CITYBREACH.ruined(parking);
    scene.root.visible=!CITYBREACH.ruined(field);
    const {parts}=scene;
    for(const [id,key] of scene.devices)parts[id].visible=!AssetDamage.destroyed(key);
    parts.control.visible=parts.score.visible;
    JinghuMatch.update(dt,parts,scene.root.visible&&(!inside||plan?.program==='pitch'||CITYGAME.stairPlan()?.program==='pitch'));
  }
  return {root,music,garage,stadium,prepareCover,step,update,nearby,use,broken};
})();
