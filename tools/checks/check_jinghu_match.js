// 真实开局、房间名单与场外预览。连续推进比赛和市民，不逐帧重画全城。
(()=>{
  'use strict';
  tideBoot();
  const {stadium}=JinghuSite,F=JinghuForm,dt=.05;
  function play(cycle){
    if(G3.started)gameOver('cat');
    tideTick(.016,JSON.stringify([['visual','cycle',cycle],G.over?['again',false]:['start','home']]));
    assert.equal(CityTime.settings.cycle,cycle);
    assert.equal(CityTime.days,0);
    const kickoff=(14.5-CityTime.settings.start)*60*cycle/24;
    const root=JINGHU.root(stadium),part=id=>root.getObjectByName(root.name+' / '+id);
    const board=part('score'),readout=part('scoreReadout'),ball=part('matchBall');
    const leds=Array.from({length:28},(_,i)=>part('led'+i));
    // 从实际数码管反读四位比分，避免计分状态正确而场内展示未更新。
    function score(){
      let value=0;
      for(let i=0;i<4;i++){
        let mask=0;
        for(let j=0;j<7;j++)if(leds[i*7+j].visible)mask|=1<<j;
        const digit=[63,6,91,79,102,109,125,7,127,111].indexOf(mask);
        assert.ok(digit>=0,'记分牌缺笔');
        value=value*10+digit;
      }
      return value;
    }
    function enter(){
      assert.ok(CITYGAME.enterBuilding(stadium,JinghuMatch.pitchLevel));
      const [x,z]=F.world(0,-18.2);
      rat.x=x*TILE;rat.y=z*TILE;
    }
    const camera=new THREE.PerspectiveCamera(67,1.6,.05,200);
    camera.position.set(610,57,451);
    camera.lookAt(new THREE.Vector3(609.5,11,442.5));
    Tide.inspectionCamera=camera;Tide.editorPreview=true;
    CITYGAME.goto(606,471);
    CITYGAME.updateTraffic(.016);
    enter();
    const people=G.npcs;
    const first={touches:0,distance:0,defending:false},second={...first};
    const phases=[],fans=new Set(),leaving=new Set(),exits=new Set();
    const alongRow=new Set(),departures=new Map();
    let prev=JinghuMatch.stats(),lastBall=null,squad,absent,revisited=false,peak=0,final;
    assert.equal(prev.phase,'empty');
    while(CityTime.elapsed<kickoff+203){
      CityTime.advance(dt);G.t+=dt;
      const t=CityTime.elapsed-kickoff;
      const phase=JinghuMatch.schedule().phase;
      const tag=cycle+' 分钟/天，开球后 '+t.toFixed(2)+' 秒，'+phase;
      if(phase!==prev.phase)phases.push([phase,t]);
      // 远景沿用球场真实名单和场上球，避开回放宿主没有接入的近身 Jolt 刚体。
      if(phase==='first'&&prev.phase==='warmup')CITYGAME.goto(606,471);
      if(phase==='depart'&&prev.phase==='second')enter();
      const away=t>=31&&t<34;
      camera.position.y=away?2:57;
      WorldManager.refreshConcourse();
      if(G.inBuilding)updateNPCs(dt,true);
      JINGHU.update(dt,camera.position);
      const s=JinghuMatch.stats(),live=phase==='first'||phase==='second';
      assert.equal(s.playing,live,tag);
      assert.equal(s.ball,live,tag);
      assert.equal(board.userData.phase,phase,tag);
      assert.equal(readout.visible,live||phase==='half'||phase==='depart',tag);
      if(readout.visible)assert.equal(score(),s.home*100+s.away,tag+' 记分牌不同步');
      if(phase!=='empty'){
        assert.equal(s.day,0,tag+' 跨午夜换场');
        assert.ok(s.minute>=prev.minute&&s.minute<=prev.minute+1,tag+' 排班游标跳跃');
        assert.ok(s.home>=prev.home&&s.away>=prev.away&&s.touches>=prev.touches,tag+' 比分或回合重置');
      }
      const team=people.filter(n=>n.matchTeam!=null);
      if(live||phase==='half'){
        if(!squad)squad=team;
        assert.ok(team.length===10&&squad.every(n=>team.includes(n)&&!n.shiftExit),tag+' 队员提前退场或被替换');
        assert.equal(team.filter(n=>n.matchTeam===0).length,5,tag);
      }
      if(away){
        absent??=prev;
        assert.ok(!WorldManager.concourse()&&!ball.visible,tag+' 未卸下场外预览');
      }else{
        assert.ok((G.inBuilding?G.npcs:WorldManager.concourse()?.state.npcs)===people,tag+' 进出场馆换了名单');
        if(absent&&!revisited){
          assert.ok(s.minute>absent.minute&&s.touches>=absent.touches&&s.phase===absent.phase,tag+' 回访丢失进度');
          revisited=true;
        }
      }
      if(live&&!away){
        assert.ok(ball.visible&&!s.physical,tag+' 场上球不可见');
        const half=phase==='first'?first:second;
        const [u,v]=F.local(ball.position.x,ball.position.z);
        if(lastBall)half.distance+=Math.hypot(u-lastBall[0],v-lastBall[1]);
        lastBall=[u,v];
        half.touches+=s.touches-prev.touches;
        // 双方门将应在各自球门附近形成防线，下半场交换方向。
        if(!half.defending)half.defending=[0,1].every(side=>{
          const n=team.find(n=>n.matchTeam===side&&n.matchRole===0);
          const sign=(side===0)===(phase==='first')?-1:1;
          return n&&F.local(n.x/TILE,n.y/TILE)[0]*sign>15;
        });
        if(s.home!==prev.home||s.away!==prev.away){
          const homeGoal=(u>0)===(phase==='first');
          assert.ok(Math.abs(u)>22&&Math.abs(v)<1.55&&s.home-prev.home===+homeGoal&&s.away-prev.away===+!homeGoal,
            tag+' 进球方向与计分不符');
        }
      }else{
        lastBall=null;
        if(phase!=='empty')assert.equal(s.home+s.away,prev.home+prev.away,tag+' 停球时计分');
      }
      const crowd=people.filter(n=>n.kindName==='看台球迷');
      for(const n of crowd){
        if(n.eventNpc?.seated)fans.add(n);
        if(n.eventNpc?.rowWalk&&!n.shiftExit)alongRow.add(n);
        if(n.shiftExit?.points?.length){
          if(phase==='depart')leaving.add(n);
          departures.set(n,n.shiftExit.points.at(-1));
        }
        assert.ok(!JinghuSite.contains(F.field,...F.local(n.x/TILE,n.y/TILE)),tag+' 观众进入比赛场地');
      }
      const seated=crowd.filter(n=>n.eventNpc?.seated).length;
      peak=Math.max(peak,seated);
      if(phase==='half')assert.ok(seated>=20,tag+' 中场观众散失 '+seated);
      if(phase==='depart'){
        final=[s.home,s.away];
        for(const n of team)if(n.shiftExit?.points?.length)exits.add(n.matchTeam);
      }
      prev=s;
    }
    Tide.inspectionCamera=null;Tide.editorPreview=false;
    const remaining=people.filter(n=>n.matchTeam!=null||n.kindName==='看台球迷').map(n=>({
      at:F.local(n.x/TILE,n.y/TILE),title:n.kindName,step:n.shiftExit?.index,path:n.path.length
    }));
    const missed=[...departures].filter(([n,q])=>Math.hypot(n.x-q.x,n.y-q.y)>q.passRadius+.01*TILE)
      .map(([n])=>F.local(n.x/TILE,n.y/TILE));
    const summary={cycle,phases,first,second,final,peak,seated:fans.size,rows:alongRow.size,leaving:leaving.size,
      exits:exits.size,remaining,missed};
    const detail=JSON.stringify(summary);
    const expected=[['warmup',-30],['first',0],['half',70],['second',84],['depart',154],['empty',179]];
    assert.ok(phases.length===expected.length&&expected.every(([name,t],i)=>
      phases[i][0]===name&&Math.abs(phases[i][1]-t)<dt+.001),'场次时长异常 '+detail);
    assert.ok(revisited&&[first,second].every(h=>h.touches>=4&&h.distance>20&&h.defending),'攻防回合不足 '+detail);
    assert.ok(peak>=30&&leaving.size>=20&&exits.size===2,'进场或离场路线异常 '+detail);
    assert.ok(alongRow.size>=30&&!missed.length,'球迷未按排就座或未到达梯口 '+detail);
    assert.ok(!remaining.length,'赛后仍滞留 '+detail);
    return summary;
  }
  return [play(12),play(3)];
})();
