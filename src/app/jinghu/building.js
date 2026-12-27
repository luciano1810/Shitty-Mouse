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
  function music(scene,city){
    const root=MusicHall.build(scene,city,CONTACT3,shell(concert));
    models.set(concert,{root});return root;
  }
  function garage(scene,city){
    const m=jinghuComplex(city,true,CONTACT3,shell(parking));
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
  function update(dt,eye){
    const here=G.inBuilding,inside=here?.id===field||here?.id===parking;
    const plan=CITYGAME.current()?.plan;
    jinghuAudience.update(plan);
    const scene=models.get(field);
    if(!scene)return;
    const near=(x,z)=>eye.y>14||Math.abs(eye.x-x)<360&&Math.abs(eye.z-z)<360;
    const district=!here||here.building.jinghu;
    root(concert).visible=district&&near(773,402)&&!CITYBREACH.ruined(concert);
    root(parking).visible=district&&near(649,465)&&!CITYBREACH.ruined(parking);
    scene.root.visible=district&&near(613,442)&&!CITYBREACH.ruined(field);
    const {parts}=scene;
    for(const [id,key] of scene.devices)parts[id].visible=!AssetDamage.destroyed(key);
    parts.control.visible=parts.score.visible;
    JinghuMatch.update(dt,parts,scene.root.visible&&(!inside||plan?.program==='pitch'||CITYGAME.stairPlan()?.program==='pitch'));
  }
  return {root,music,garage,stadium,step,update,nearby,use,broken};
})();
