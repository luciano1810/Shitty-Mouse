// 只在主动起跳后允许急坠。一次飞行可连续借力，真正落地或换承载面就结束。
function groundSlam({space,contact,support,impact}){
  function takeoff(){
    const scope=space();
    if(scope!=null)rat.slam={scope,chain:0,diving:false,mark:null};
  }
  function target(){
    let nearest=null,best=Infinity;
    for(const p of G.poops){
      if(!p.fromRat||p.floor!==G.floor||p.deckY!=null||p.rail||p.onSupport||p.onTrack||
        p.debris||p.expired||p.trail||p.drip||p.leak||p.slammed||p.flat||!(p.grip>0))continue;
      const d=(p.x-rat.x)**2+(p.y-rat.y)**2;
      // 留出后胯和半步的余量，原地轻放后立即起跳也能踩中。
      if(d<best&&contact(p,rat,HERO3.active.body.back*TILE+12)){
        best=d;nearest=p;
      }
    }
    return nearest;
  }
  function aim(){
    const s=rat.slam;
    if(!s)return;
    if(s.scope!==space()||!rat.jumpY){rat.slam=null;return;}
    const p=target();
    s.mark=p&&!support()?p:null;
  }
  function dive(){
    const s=rat.slam;
    if(!s||s.scope!==space()||!rat.jumpY)return false;
    if(s.diving)return true;
    const top=support()?.top||0;
    // 即将落地时保留原来的连跳预输入。已有目标时允许压线命中。
    const clearance=rat.jumpY-top;
    const buffer=.14;
    const nearLanding=rat.jumpVy<0&&clearance<buffer*(.5*16.2*buffer-rat.jumpVy);
    if(clearance<=.025||nearLanding&&(top||!target()))return false;
    s.diving=true;
    rat.vx=rat.vy=rat.jumpBuf=rat.dashT=rat.glideT=0;
    rat.jumpVy=Math.min(-9,rat.jumpVy);
    return true;
  }
  function land(s){
    if(!s?.diving||s.scope!==space())return;
    // 落地重新核对。预览期间可能被猫踩光或让保洁清走。
    const p=target();
    if(!p){
      impact(null,0,TILE);
      return;
    }
    const chain=s.chain+1,bonus=Math.min(2,chain-1);
    const radius=TILE*(2.5+.65*bonus+.65*(p.runny||0)+(p.heavy?.4:0));
    p.slammed=p.flat=true;p.grip=p.slipChance=0;p.smear=1;
    rat.slipT=rat.coyoteT=0;
    const fizz=p.type==='soda'&&!p.popped;
    rat.jumpY=.015;rat.jumpVy=fizz?8.6:6.1+.55*bonus;
    rat.slam={scope:s.scope,chain,diving:false,mark:null};
    if(chain===3){
      refill(CFG.staminaMax);
      rat.dashCd=0;
    }
    impact(p,chain,radius);
    if(fizz)p.popped=true;
  }
  return {takeoff,aim,dive,land};
}
