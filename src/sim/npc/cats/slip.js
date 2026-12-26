function beginCatSlide(c,duration,direction,speed){
  startCatSlide(c,duration,Math.cos(direction)*speed,Math.sin(direction)*speed);
}
function startCatSlide(c,duration,vx,vy){
  c.cabinSlide=null;
  c.slideT=duration;
  c.slideVX=vx;
  c.slideVY=vy;
  c.slideHits=0;
  c.slideGroups=new Set();
}

function tickTransitCat(c,dt){
  c.stun=Math.max(0,c.stun-dt);
  c.slideT=Math.max(0,c.slideT-dt);
}

// 第一次踩中和连滑一起消耗滑度。单次滑行最多再撞四摊，每条喷迹只命中一次。
function catSlides(contact,slipCat){
  function wear(c,p){
    p.grip=Math.max(0,(p.grip??2)-1);
    p.smear=clamp(p.smear+.25,0,1);
    (p.cool??={})[c.idx]=G.t+3.5;
  }
  function begin(c,p,dir){
    wear(c,p);
    const def = POO[p.type];
    const wet = p.washed ? 0.5 : 1;
    // 额外耐踩次数不提高猫滑出去的速度。
    const strength=p.grip-(p.bonusGrip||0);
    const power = strength <= 0 ? 0.35 : (0.55 + strength*0.30);
    const speed = (300 + 240*power) * wet * (def.sticky?.41:1);

    beginCatSlide(c,(.42+power*.30)*(G.evt?.slide||1),dir,speed);
    if(p.fromRat)c.ratIncidentUntil=Math.max(c.ratIncidentUntil||0,G.t+c.slideT);
    G.evt?.onSlip?.(c);
    slipCat(c,p);
    if(p.trailGroup!=null)c.slideGroups.add(p.trailGroup);
    // 滑倒后的缓冲：屋子越脏，猫越"习惯"脚下，越难连续带倒
    c.slipCd = 1.1 + clamp(G.mess/100,0,1)*1.4;
    stunNPC(c,c.slideT*.75+(def.sticky?.88:0));
    c.state = 'patrol'; c.path = []; c.pathT = 0;
    return power;
  }
  function chain(c){
    if(c.slideHits>=4)return null;
    for(const p of G.poops){
      if (!stainOnLayer(c,p) || p.grip<=0) continue;
      if (p.cool && p.cool[c.idx] > G.t) continue;
      if (c.slideGroups?.has(p.trailGroup)||!contact(p,c,9))continue;
      if(p.trailGroup!=null)c.slideGroups?.add(p.trailGroup);
      wear(c,p);
      c.slideHits++;
      c.slideT = Math.max(c.slideT, 0.22);
      if(p.fromRat)c.ratIncidentUntil=Math.max(c.ratIncidentUntil||0,G.t+c.slideT);
      // 每撞一次加速一点，方向略偏
      const sp = Math.hypot(c.slideVX, c.slideVY) * 1.12;
      const a = Math.atan2(c.slideVY, c.slideVX) + rnd(-0.35, 0.35);
      c.slideVX = Math.cos(a)*sp;
      c.slideVY = Math.sin(a)*sp;

      G.chainBonus = (G.chainBonus || 0) + 1;
      if (!G.pursuit) G.slips++;
      return p;
    }
    return null;
  }
  return {begin,chain};
}
