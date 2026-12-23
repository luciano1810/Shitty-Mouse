// 玩具、响铃和设备是玩家主动操作，可以引猫过街，仍需沿实际可走的路前进。
function lureCat(c,x,y,duration){
  const path=G.pursuit ? findPath(c.x,c.y,x,y,c.floor,false,CITYCATS.forbidden) :
    findPath(c.x,c.y,x,y,c.floor,true);
  if(!path?.length)return false;
  Senses.decoy(c);c.state='lured';c.laser=false;c.lureT=duration;c.path=path;
  if(G.pursuit)c.ratIncidentUntil=G.t+duration;
  return true;
}

function useItem(it){
  if(!ItemStore.usable(it))return;
  it.flash = 1;
  const here = it.floor === G.floor;
  const affect = fn => {
    for(const c of G.cats){
      if(c.floor!==it.floor || c.dead) continue;
      if((it.city || c.cityHome) && dist(it.x,it.y,c.x,c.y)>540)continue;
      fn(c);
    }
  };

  switch (it.id){
    /* ---- 把猫推开 ---- */
    case 'fan': case 'fan2':
      it.cd = 7;
      Pranks.emit('fan',{it});
      let nFan = 0;
      affect(c => {
        if (dist(c.x,c.y,it.x,it.y) < 340){
          nFan++;
          c.stun = Math.max(c.stun, 1.0);
          const a = Math.atan2(c.y-it.y, c.x-it.x) || rnd(0,TAU);
          if(CONTACT3.ready)CONTACT3.move(c,Math.cos(a)*80,Math.sin(a)*80,13);
          else { c.x += Math.cos(a)*80; c.y += Math.sin(a)*80; }
          c.path = [];
          if(!G.pursuit)unstick(c, 13);
        }
      });
      addText(it.x, it.y-30, nFan ? '呼——吹开了' : '呼——附近没猫', '#a8c8d8', 13);
      ring(it.x, it.y, '#a8c8d8', 10, 160, 0.7);
      break;

    /* ---- 引开 ---- */
    case 'toy': case 'clock': case 'bell':
      it.cd = 8;
      let nLure = 0;
      affect(c => {
        if (c.floor === it.floor && dist(c.x,c.y,it.x,it.y) < 460){
          if(lureCat(c,it.x,it.y,3.6))nLure++;
        }
      });
      addNoise(it.id === 'bell' ? 18 : 8, it.x, it.y);
      addText(it.x, it.y-30, (it.id === 'toy' ? '吱——' : (it.id === 'clock' ? '当——' : '叮铃')) + (nLure?'':' 太远了'), '#e8cf9a', 13);
      break;

    /* ---- 让猫发呆 ---- */
    case 'yarn':
      it.cd = 9;
      let nYarn = 0;
      affect(c => {
        if (dist(c.x,c.y,it.x,it.y) < 300){
          nYarn++;
          c.stun = Math.max(c.stun, 1.8);
          c.ang = Math.atan2(it.y-c.y, it.x-c.x);
          c.path = [];
        }
      });
      addText(it.x, it.y-30, nYarn ? '猫盯住了' : '滚了两下，没人理', '#c8b0d0', 13);
      break;

    /* ---- 罐头：限次，开一次少一罐 ---- */
    case 'can': case 'can2':
      if (it.left === undefined) it.left = 3;
      if (it.left <= 0){ note('空罐头'); it.cd = 3; break; }
      it.left--;
      it.cd = 14;
      {
        const type = it.id==='can'?pick(['fish','cheese','milk']):pick(['rice','cheese','milk']);
        const fx=it.x+rnd(-18,18),fy=it.y+26;
        const blocked=it.city && isBlockedAt(fx,fy,10);
        ItemStore.dropFood({ x:blocked?it.x:fx, y:blocked?it.y:fy, type, floor:it.floor,
                       seed:Math.random()*TAU });
        addText(it.x, it.y-30, '开了 · 还剩'+it.left, '#e8c153', 12);
        ring(it.x, it.y, '#e8c153', 4, 26, 0.35);
        addNoise(6, it.x, it.y);
      }
      break;

    /* ---- 躲起来 ---- */
    case 'box': case 'box2':
      if(here&&Burrow.box(it)){
        it.cd=16;
        addText(it.x,it.y-30,'钻进去了','#c9bda6',13);
      }
      break;

    /* ---- 制造噪音，但把猫引向远处 ---- */
    case 'slipper':
      it.cd = 9;
      affect(c => {
        const a = rnd(0, TAU);
        lureCat(c,it.x+Math.cos(a)*110,it.y+Math.sin(a)*110,3);
      });
      addNoise(20, it.x, it.y);
      addText(it.x, it.y-30, '啪嗒——', '#e0b090', 13);
      break;

    /* ---- 变亮：猫看得更远，但你也更容易被看见（双刃） ---- */
    case 'remote':
      it.cd = 14;
      it.state = 1;
      G.tvT = 8;
      addText(it.x, it.y-30, '电视亮了', '#9fd0e8', 13);
      ring(it.x, it.y, '#9fd0e8', 10, 200, 0.8);
      addNoise(4, it.x, it.y);
      break;

    /* ---- 冲掉气味 ---- */
    case 'bucket':
      it.cd = 14;
      G.washT = 6;
      for (const p of G.poops){
        if (p.floor === it.floor && dist(p.x,p.y,it.x,it.y) < 190){
          p.washed = 1;          // 冲淡：滑度下降，但屎还在
          p.smear = Math.max(p.smear, 0.7);
        }
      }
      addText(it.x, it.y-30, '哗——', '#9fd4e8', 13);
      ring(it.x, it.y, '#9fd4e8', 12, 190, 0.8);
      break;

    /* ---- 一声响，猫定住 ---- */
    case 'pot':
      it.cd = 11;
      let nPot = 0;
      affect(c => {
        if (dist(c.x,c.y,it.x,it.y) < 340){ nPot++; c.stun = Math.max(c.stun, 0.8); }
      });
      addNoise(26, it.x, it.y);
      G.shake = 0.9; G.shakeT = 0.12;
      addText(it.x, it.y-30, nPot ? '咣当！猫一哆嗦' : '咣当', '#e8b070', 15);
      break;

    /* ---- 走路更轻 ---- */
    case 'boots':
      it.cd = 15;
      G.quietT = 9;
      addText(it.x, it.y-30, '脚步变轻了', '#a8c8a0', 13);
      break;

    /* ---- 照亮，猫躲 ---- */
    case 'lamp2':
      it.cd = 15;
      G.lampBoost = 7;
      affect(c => {
        if (dist(c.x,c.y,it.x,it.y) < 320){ c.stun = Math.max(c.stun, 1.0); c.path = []; }
      });
      addText(it.x, it.y-30, '灯芯亮了', '#f0d08a', 13);
      ring(it.x, it.y, '#f0d08a', 10, 220, 0.8);
      break;
  }
  hud();
}
