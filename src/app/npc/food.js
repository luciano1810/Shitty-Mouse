// 掉落食物找回：不胆小、附近没屎没火时回头捡起刚掉的食物；若刚被玩家偷吃则记仇发火。
function npcRecoverFood(n,dt){
  const f=n.droppedFood;
  if(!f)return false;
  if(n.rail || n.burning || n.dead || n.seatMix>0 || n.carries || n.fear>=.55 ||
     n.persona?.oblivious || (n.persona?.flee||0)>=1.1 || f.floor!==n.floor ||
     G.t-(f.droppedAt||0)>9){
    if(G.t-(f.droppedAt||0)>9 || n.carries || f.floor!==n.floor){
      n.droppedFood=null;n.recoveringFood=false;
    }
    return false;
  }
  const idx=G.foods.indexOf(f);
  if(idx<0){
    const noticed=n.recoveringFood || (dist(n.x,n.y,f.x,f.y)<160 && lineOfSight(n.x,n.y,f.x,f.y));
    n.droppedFood=null;n.recoveringFood=false;
    if(noticed){
      const txt=pick(['喂！那是我的吃的！','刚掉地上就被偷吃了！','你居然敢吃我的！']);
      n.bubble={txt,life:2.2,max:2.2};
      TideSpeech.npc(n,txt,'rage');
      n.grudge=Math.min(3,(n.grudge||0)+1);
      n.culpritT=Math.max(n.culpritT||0,8);
      if(n.persona?.chase && dist(n.x,n.y,rat.x,rat.y)<150){
        n.state='rage';n.t=0;n.path=[];
        npcRemember(n,rat.x,rat.y);
        return true;
      }
    }
    return false;
  }
  const d=dist(n.x,n.y,f.x,f.y);
  if(d>160 || npcPoopAt(n,f.x,f.y,76) || NpcSafety.unsafeGoal(n,f.x,f.y,0)){
    n.droppedFood=null;n.recoveringFood=false;
    return false;
  }
  if(G.t-(f.droppedAt||0)<.35)return false;
  if(!n.recoveringFood){
    n.recoveringFood=true;
    if(!n.bubble || n.bubble.life<=.3){
      n.bubble={txt:pick(['哎呀，掉地上了','还好没脏，捡起来']),life:1.6,max:1.6};
    }
  }
  npcLook(n,f.x,f.y,.45,.3);
  if(d<=22&&canPickUpFood(n,f)){
    ItemStore.take(f,G.foods,idx);
    n.carries=true;n.dropped=false;n.carry=f.type;
    n.droppedFood=null;n.recoveringFood=false;
    n.bubble={txt:pick(['吹吹还能吃','捡回来了！','还好没被叼走']),life:1.7,max:1.7};
    n.vx*=Math.exp(-12*dt);n.vy*=Math.exp(-12*dt);
    return true;
  }
  let gx=f.x,gy=f.y;
  if(!npcClearPath(n,{x:gx,y:gy})){
    n.pathT-=dt;
    if(n.pathT<=0){n.path=npcFindPath(n,gx,gy,n.floor,.6);}
    while(n.path.length && dist(n.x,n.y,n.path[0].x,n.path[0].y)<14)n.path.shift();
    if(!n.path.length){n.droppedFood=null;n.recoveringFood=false;return false;}
    gx=n.path[0].x;gy=n.path[0].y;
  }else n.path=[];
  const ux=gx-n.x,uy=gy-n.y,l=Math.hypot(ux,uy)||1;
  const speed=clamp(n.def.speed*(n.persona.speedK||1)*.95,62,110);
  const u=npcMakeRoom(n,ux/l,uy/l,speed);
  const k=1-Math.exp(-9*dt);
  n.vx+=(u.x*speed-n.vx)*k;n.vy+=(u.y*speed-n.vy)*k;
  return true;
}
