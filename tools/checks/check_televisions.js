// node tools/checks/verify_wildlife.cjs tools/checks/check_televisions.js
(()=>{
  'use strict';
  tideBoot();
  tideTick(.016,JSON.stringify([['start','home']]));
  const remotes=()=>G.items.filter(it=>it.id==='remote');
  const receiver=Televisions.receiver;
  function display(tv,on){
    assert.equal(Televisions.on(tv),on);
    const panels=tv.fragments.filter(f=>f.geometry===TvDisplay.geometry);
    assert.equal(panels.length,2,'电视有独立的画面和电源灯');
    for(const f of panels)assert.equal(placedBuffer(f).some(Boolean),on,'显示状态应与本机电源一致');
  }
  function paired(){
    const sets=MAP[G.floor].objs.filter(o=>o.kind==='tv'&&!o.bayKey&&!o.broken);
    const list=remotes();
    assert.equal(list.length,sets.length);
    for(const tv of sets)assert.equal(list.filter(it=>receiver(it)===tv).length,1);
    return list;
  }
  function press(it){
    const hit=Interactions.scan();
    assert.ok(hit?.reach&&hit.t.ref===it,'应能选中柜上的遥控器，实际为 '+hit?.t.label);
    Tide.command(['key','KeyE',true]);
    Tide.command(['key','KeyE',false]);
    assert.ok(I3.state()?.target.ref===it);
    for(let i=0;i<5;i++)I3.update(.05);
    assert.ok(ItemStore.usable(it),'按完即可再次操作');
  }
  const old=paired(),home=old.find(it=>it.tx===HX(19)&&it.ty===HY(9));
  assert.ok(home&&old.length>1);
  const tv=receiver(home);
  const other=receiver(old.find(it=>it!==home));
  rat.x=home.x;rat.y=home.y+TILE;C3.snap();
  tideTick(.016,'[]');
  assert.ok(Math.abs(ActorModels.yOf(home)-.407)<.01,'出生点遥控器位于电视柜上');
  G.t=1.5;
  G.weather.indoor=true;DAY3.view.indoor=1;
  function checkHome(on){
    display(tv,on);
    display(other,true);
    SceneLights.update(0,OldFixtures.emitter(tv));
    assert.equal(R3.scene.children.some(l=>l.userData.emitter===tv&&l.intensity>0),on);
    TideSpeech.tickTv(true);
    assert.equal(TideSpeech.tv.gain>0,on);
    assert.equal(!!TideSpeech.tv.text,on,'关机静音，快速重开能播报当前新闻');
    assert.ok(home.verb.includes(on?'关电视':'开电视'));
  }
  const hasCaption=()=>G.texts.some(t=>t.life>0&&t.txt.startsWith('📺'));
  rat.y=home.y+3*TILE;
  checkHome(true);
  assert.ok(hasCaption(),'远处能看到新闻字幕');
  rat.y=home.y+TILE;
  const story=TideChannel.now();
  press(home);
  checkHome(false);
  assert.ok(TideSpeech.tv.off);
  assert.ok(!hasCaption(),'关机清除上一条新闻字幕');
  assert.deepEqual(TideChannel.now(),story,'关机不影响公共频道');
  press(home);
  checkHome(true);
  assert.ok(!hasCaption(),'柜前重开不叠字');
  press(home);
  ItemStore.tickItems(16);
  display(tv,false);

  function meetingRoom(){
    assert.ok(CITYGAME.enterBuilding('marina-tod',4));
    const list=paired();
    assert.equal(list.length,2);
    return [list.find(it=>receiver(it).flip),list.find(it=>!receiver(it).flip)];
  }
  const [a,b]=meetingRoom();
  const first=receiver(a);
  assert.ok(Math.abs(ActorModels.yOf(a)-CITYGAME.floorBaseY()-.407)<.001);
  useItem(a);
  display(first,false);
  display(receiver(b),true);
  assert.ok(CITYGAME.leaveBuilding());
  display(tv,false);
  CityRooms.clear();
  const [again,second]=meetingRoom();
  assert.ok(again===a&&receiver(again)!==first,'重建楼层后用原遥控器控制新模型');
  display(receiver(again),false);
  useItem(again);
  display(receiver(again),true);
  useItem(second);
  display(receiver(second),false);
  display(receiver(again),true);
  assert.ok(CITYDAMAGE.damage(receiver(second),99,true,true));
  assert.ok(!ItemStore.usable(second)&&!interactables().some(t=>t.ref===second));
  useItem(second);
  display(receiver(again),true);
  CITYGAME.leaveBuilding();
  reset();
  for(const it of paired())display(receiver(it),true);
})();
