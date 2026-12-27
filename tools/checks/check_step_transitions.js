// node tools/checks/verify_wildlife.cjs tools/checks/check_step_transitions.js
(()=>{
  'use strict';
  tideBoot();
  tideTick(1/60,JSON.stringify([['start','home']]));
  const {levels,lineOf}=CITY3D.stationIndex;
  const st=levels.get('market'),line=lineOf(st),entry=CITY3D.entryPoint(st,2,0);
  const {platformY,end,stairV}=RailSection.station;
  rat.x=entry.x*TILE;rat.y=entry.z*TILE;
  assert.ok(BAYRAIL.enter(st));
  const s=Tide.railState();
  const feet=()=>playerGround()+rat.jumpY;
  const close=(a,b,msg)=>assert.ok(Math.abs(a-b)<1e-5,msg+' '+a+' / '+b);
  function start(mode,u,v){
    PlayInput.clear();C3.yaw=0;playerSupport();
    const p=line.at(st.s+u,v);
    Object.assign(s,{st,line,mode,u,v,dir:Math.sign(v),y:p.y+(mode==='platform'?platformY:RailSection.stairY(Math.abs(v)))});
    Object.assign(rat,{x:p.x*TILE,y:p.z*TILE,vx:0,vy:0,jumpY:0,jumpVy:0,jumpBuf:0,stamina:100});
  }
  // 真实方向键和空格起跳。两处检修梯、两股道和梯口两侧都要能跳出并站稳。
  for(const hero of HERO3.roster)for(const g of RailSection.recesses)for(const side of [-1,1])for(const dir of [-1,1]){
    rat.hero=hero.id;
    start('trackSteps',g,side*(g<0?2.65:3.08));
    const key=dir>0?'KeyS':'KeyW';
    PlayInput.key(key,true);
    PlayInput.key('Space',true);PlayInput.key('Space',false);
    let crossed=false;
    for(let i=0;i<55;i++){
      const before=feet();
      moveRat(1/60);
      assert.ok(Math.abs(feet()-before)<.12,'跨梯口时脚底高度跳变');
      if(!crossed&&s.mode==='platform'){
        assert.ok((s.u-g)*dir>=1 && rat.jumpY>0,'脚底越过实墙才交接到站台');
        crossed=true;
        PlayInput.key(key,false);
      }
    }
    assert.ok(crossed && s.mode==='platform' && !rat.jumpY && !rat.jumpVy,
      hero.id+' 未落稳 '+[g,side,dir,s.mode,s.u,s.v]);
  }
  rat.hero='rat';
  const g=RailSection.recesses[0];
  for(const h of [0,.08]){
    start('trackSteps',g,2.9);
    rat.jumpY=h;rat.vy=5*TILE;
    BAYRAIL.move(rat,.35);
    assert.ok(s.mode==='trackSteps' && s.u<g+1,'平走和低跳都不能穿侧壁');
    close(rat.jumpY,h,'撞墙不能获得高度');
  }
  // 下落和腾空横跨都以原站台为基准，不能被吸到低处或多加一次台阶高度。
  for(const h of [0,.42]){
    start('platform',g-1.05,-2.92);
    rat.jumpY=h;rat.vy=4*TILE;
    const y=feet();
    BAYRAIL.move(rat,.2);
    assert.equal(s.mode,'trackSteps');
    close(feet(),y,'从侧沿离开站台');
    if(!h){
      for(let i=0;i<36;i++)updateJump(1/60);
      assert.equal(rat.jumpY,0);
      assert.ok(feet()<y-.25,'应在低处的踏步上落地');
    }else{
      BAYRAIL.move(rat,.4);
      assert.equal(s.mode,'platform');
      close(feet(),y,'跳过整个检修梯口');
    }
  }
  start('trackSteps',g,2.9);
  rat.vx=-4*TILE;
  BAYRAIL.move(rat,.32);
  assert.equal(s.mode,'platform','正面沿梯上行');
  assert.equal(rat.jumpY,0);
  start('platform',end+.1,stairV);
  rat.jumpY=.8;rat.vy=-3*TILE;
  const above=feet();
  BAYRAIL.move(rat,.3);
  assert.equal(s.mode,'stairs');
  close(feet(),above,'跳入站厅主楼梯不能叠加坡高');

  BAYRAIL.reset();playerSupport();CONTACT3.facing(null);
  // 滑板场的分段坡面从 u=1 开始，外侧是垂直断面。
  const point=(f,u,v)=>f.h>f.w?[f.x0+v,f.y0+u]:[f.x0+u,f.y0+v];
  let lot=CITY3D.fillers.find(f=>f.kind==='skate'&&Math.min(f.w,f.h)>=5&&
    CG3.surfaceYAt(...point(f,3,1.5))>1.5);
  assert.ok(lot,'滑板场实景坡道');
  function put(u,v,h=0){
    const [x,z]=point(lot,u,v);
    Object.assign(rat,{x:x*TILE,y:z*TILE,vx:0,vy:0,jumpY:h,jumpVy:0});
  }
  function move(du,dv){
    const [x,z]=lot.h>lot.w?[dv,du]:[du,dv];
    rat.vx=x*TILE;rat.vy=z*TILE;rat.ang=Math.atan2(z,x);
    CONTACT3.move(rat,x*TILE,z*TILE,11);
  }
  put(3,.22);move(0,.82);
  assert.ok(feet()<.1,'从高坡侧面不能瞬移到坡顶');
  put(.92,1.5);
  for(let i=0;i<26;i++){
    const y=feet();
    move(.08,0);
    assert.ok(feet()>=y-.001 && feet()-y<.09,'由坡脚连续上坡');
  }
  assert.ok(feet()>1.5 && !rat.jumpY,'应沿斜坡走到高处');
  const crest=feet();
  move(0,-1.25);
  assert.ok(rat.jumpY>1.4,'从坡边走出开始下落');
  close(feet(),crest,'离开坡边时不向下瞬移');
  put(1.8,.22,.85);
  const jump=feet();
  move(0,.82);
  assert.ok(playerGround()>.5 && rat.jumpY>0,'跳高足够时可以从侧面上坡');
  close(feet(),jump,'跳到斜面不额外增高');

  // 桥下场地使用另一套地面生成器，坡道沿短轴抬升。
  lot=CITY3D.fillers.find(f=>f.kind==='underskate'&&CW3.surfaceYAt(...point(f,1.15,1.27))>.45);
  assert.ok(lot,'桥下滑板场实景坡道');
  put(2.22,1.27);move(-.85,0);
  assert.ok(feet()<.1,'不能从侧面登上桥下斜坡');
  put(1.15,.35);move(0,.92);
  assert.ok(feet()>.45 && !rat.jumpY,'应能从桥下坡脚走上去');
})();
