/* =========================================================
   主角种类决定路人的态度
   ---------------------------------------------------------
   花枝鼠：人人嫌，看见了就绕开，贴到脚边会退开，好奇的人也只远远看。
   卡皮巴拉、金丝熊：招人喜欢，部分路人会主动走近、蹲下摸一摸。
   惹过事（记仇、受惊、刚被拉在脚边）之后就不再凑近。
   ========================================================= */

const NPC_HERO_LINES={
  shy:     ['咦——老鼠','离我远点','绕着走绕着走','别过来啊','脏死了'],
  cute:    {capybara:['卡皮巴拉！','好可爱！','情绪好稳定','让我摸一下'],
            hamster: ['小仓鼠！','好圆啊','好可爱！','让我摸一下']},
  pet:     {capybara:['摸摸～','毛硬硬的','好淡定啊','乖乖的'],
            hamster: ['摸摸～','好软','腮帮子鼓鼓的','乖乖的']},
  petBye:  ['拜拜～','下次见','真乖'],
  petGift: ['给你吃～','分你一口'],
  petLeft: ['诶，别走呀','还没摸够呢'],
  betray:  ['我好心摸你！','怎么拉我脚上了！','白疼你了']
};
function npcSayHero(n,key,force){
  if(!force && n.bubble && n.bubble.life>.5)return;
  let pool=NPC_HERO_LINES[key];
  if(pool && !Array.isArray(pool))pool=pool[rat.hero];
  if(pool && pool.length){
    const txt=pick(pool);
    n.bubble={txt,life:2,max:2};
    TideSpeech.npc(n,txt,key==='betray'?'gross':'chat');
  }
}
// 愿意上手的程度：好奇、八卦、遛弯的人最爱摸，洁癖和冷漠的人几乎不碰。
const NPC_PET_WILL={curious:.85,gossip:.6,elder:.62,drunk:.5,athlete:.42,lazy:.36,
  timid:.3,phone:.18,hothead:.14,cold:.08,clean:.03};
const NPC_PET_MAX=2;
function npcCanPet(n){
  return npcAdoresHero() && !n.dead && !n.rail && !(n.seatMix>0) && !n.post?.office && !n.airportStaff &&
    !n.role && !n.burning && !n.onFire && !n.launched && n.deckY==null && !(n.grudge>0) && !(n.culpritT>0) &&
    n.fear<.3 && n.floor===G.floor && rat.hidden<=0 && !G.inPipe && !G.inHole && !rat.deck && !rat.bayTunnel &&
    !(rat.dashT>0) && !rat.charging && !rat.spray && !(Capture.active());
}
function npcStartPet(n){
  if(!npcCanPet(n) || n.petCd>G.t)return false;
  let will=(NPC_PET_WILL[n.persona.key]??.3)+(n.kind==='kid'?.3:n.kind==='tourist'?.15:
    n.kind==='courier'||n.kind==='guard'?-.15:0);
  if(rat.hero==='hamster')will*=1.1;
  const busy=(G.npcs||[]).filter(o=>o.state==='petgo'||o.state==='pet').length;
  if(busy>=NPC_PET_MAX || Math.random()>=will){n.petCd=G.t+18+(n.seed%9);return false;}
  npcEndMeeting(n);
  n.state='petgo';n.t=0;n.path=[];n.pathT=0;n.restT=0;n.activity=null;n.interest=null;
  n.petLow=rat.hero==='hamster'?1:0;
  npcSayHero(n,'cute',true);
  return true;
}
// 按主角朝向取迎面一侧的身体边缘，人停在伸手够得着的地方。
function npcPetReach(n){
  const b=HERO3.active.body,x=n.x-rat.x,y=n.y-rat.y,d=Math.hypot(x,y)||1;
  const k=(Math.cos(rat.ang||0)*x+Math.sin(rat.ang||0)*y)/d;
  const span=Math.max(b.snout+k*b.head,b.shoulder+k*b.neck,b.waist,b.rump-k*b.hip);
  return (clamp(.19*(n.look?.scale||1),.14,.215)+span+.1)*TILE;
}
function npcEndPet(n,why){
  if(n.state==='petgo'||n.state==='pet'){n.state='walk';n.t=0;}
  n.path=[];n.pathT=0;n.familiar=true;n.noticeCd=Math.max(n.noticeCd||0,4);
  n.petCd=G.t+(why==='betray'?120:35+(n.seed%17));
  if(why==='done'){
    G.npcPets=(G.npcPets||0)+1;
    if(n.carries && !n.dropped && Math.random()<.45){npcDropFood(n,8,true);npcSayHero(n,'petGift',true);}
    else npcSayHero(n,'petBye',true);
  }else if(why==='left')npcSayHero(n,'petLeft',true);
  else if(why==='betray'){n.grudge=Math.min(3,n.grudge+1);npcSayHero(n,'betray',true);}
}
function npcPetGo(n,d,dt){
  const fast=Math.hypot(rat.vx,rat.vy)>190 || rat.sprinting;
  if(!npcCanPet(n) || n.t>7 || d>260 || fast){npcEndPet(n,n.t>.5 && (fast||d>120)?'left':null);return;}
  const stop=npcPetReach(n),dx=rat.x-n.x,dy=rat.y-n.y,dd=Math.hypot(dx,dy)||1;
  npcLook(n,rat.x,rat.y,.42,.3);
  if(dd<=stop+2){
    n.state='pet';n.t=0;n.petT=2.6+(n.seed%13)*.12;n.petSaid=false;
    n.vx*=.3;n.vy*=.3;
    return;
  }
  let gx=rat.x,gy=rat.y;
  if(!npcClearPath(n,{x:gx,y:gy})){
    n.pathT-=dt;
    if(n.pathT<=0){n.path=npcFindPath(n,gx,gy,0,.6);}
    while(n.path.length && dist(n.x,n.y,n.path[0].x,n.path[0].y)<14)n.path.shift();
    if(!n.path.length){npcEndPet(n,null);return;}
    gx=n.path[0].x;gy=n.path[0].y;
  }else n.path=[];
  const ux=gx-n.x,uy=gy-n.y,l=Math.hypot(ux,uy)||1;
  const speed=Math.min(n.def.speed*(n.persona.speedK||1)*.85,Math.sqrt(520*Math.max(0,dd-stop)));
  const u=npcMakeRoom(n,ux/l,uy/l,speed);
  const k=1-Math.exp(-8*dt);
  n.vx+=(u.x*speed-n.vx)*k;n.vy+=(u.y*speed-n.vy)*k;
}
function npcPetting(n,d,dt){
  const stop=npcPetReach(n);
  if(!npcCanPet(n) || d>stop+24){npcEndPet(n,'left');return;}
  n.vx*=Math.exp(-14*dt);n.vy*=Math.exp(-14*dt);
  const da=Math.atan2(rat.y-n.y,rat.x-n.x)-n.ang;
  n.ang+=Math.atan2(Math.sin(da),Math.cos(da))*(1-Math.exp(-8*dt));
  npcLook(n,rat.x,rat.y,.6,.3);
  if(!n.petSaid && n.t>.45){n.petSaid=true;npcSayHero(n,'pet',true);}
  rat.pettedAt=G.t;
  rat.stamina=Math.min(CFG.staminaMax,rat.stamina+dt*9);
  if(n.t>n.petT)npcEndPet(n,'done');
}
// 花枝鼠贴到脚边：没被吓到的人先退开半步，再接着走自己的路。
function npcShyOfRat(n,d,dt){
  if(npcAdoresHero() || n.rail || n.seatMix>0 || n.post?.office || n.airportStaff || n.role ||
     n.persona.oblivious || n.floor!==G.floor || rat.hidden>0 || G.inPipe || G.inHole)return false;
  const keep=n.persona.key==='cold'?32:n.persona.key==='hothead'?38:56;
  if(!(n.shyT>0)){
    if(!n.seesRat || d>keep)return false;
    npcEndMeeting(n);
    n.shyT=.55+.25*((n.seed%7)/7);n.restT=0;n.activity=null;
    if(!n.shyCd || n.shyCd<G.t){npcSayHero(n,'shy');n.shyCd=G.t+5;}
  }
  n.shyT-=dt;
  const ax=n.x-rat.x,ay=n.y-rat.y,l=Math.hypot(ax,ay)||1;
  const speed=n.def.speed*(n.persona.speedK||1)*1.3;
  let ux=ax/l,uy=ay/l;
  if(!npcPassable(n.x+ux*20,n.y+uy*20)){
    // 背后是墙就侧身让开。
    const s=n.seed%2?1:-1;
    if(npcPassable(n.x-uy*s*20,n.y+ux*s*20)){const t=ux;ux=-uy*s;uy=t*s;}
    else if(npcPassable(n.x+uy*s*20,n.y-ux*s*20)){const t=ux;ux=uy*s;uy=-t*s;}
    else{n.shyT=0;return false;}
  }
  const u=npcMakeRoom(n,ux,uy,speed);
  const k=1-Math.exp(-10*dt);
  n.vx+=(u.x*speed-n.vx)*k;n.vy+=(u.y*speed-n.vy)*k;
  npcLook(n,rat.x,rat.y,.45,.3);
  return true;
}
