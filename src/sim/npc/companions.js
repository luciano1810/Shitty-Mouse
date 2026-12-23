// 牵狗路人：狗靠近屎、街猫或玩家时会兴奋转头吠叫，主人跟着拉绳吐槽。
function npcPetDog(n,playerD,dt){
  if(!n.pet || n.dead || n.rail || n.floor!==0)return;
  if(n.dogReact && n.dogReact.until>G.t)return;
  const poop=npcPoopAt(n,n.x,n.y,125);
  if(poop){
    n.dogReact={x:poop.x,y:poop.y,kind:'poop',until:G.t+2.0};
    npcLook(n,poop.x,poop.y,.45,.9);
    if((n._dogSayCd||0)<G.t){
      n._dogSayCd=G.t+8;
      n.bubble={txt:pick(['别乱闻！脏死了，快走！','喂，不许凑过去闻！']),life:2.1,max:2.1};
    }
    return;
  }
  for(const c of G.cats||[]){
    if(c.dead || c.floor!==0)continue;
    if(dist(n.x,n.y,c.x,c.y)<135){
      n.dogReact={x:c.x,y:c.y,kind:'cat',until:G.t+2.2};
      c.alert=Math.max(c.alert||0,.65);
      npcLook(n,c.x,c.y,.35,1.0);
      if((n._dogSayCd||0)<G.t){
        n._dogSayCd=G.t+9;
        n.bubble={txt:pick(['汪什么汪，别追猫！','拉住拉住，别吓着小猫！']),life:2.1,max:2.1};
      }
      return;
    }
  }
  if(n.seesRat && playerD<145){
    n.dogReact={x:rat.x,y:rat.y,kind:'rat',until:G.t+1.8};
    n.evidence=Math.max(n.evidence||0,.75);
    if((n._dogSayCd||0)<G.t){
      n._dogSayCd=G.t+8;
      n.bubble={txt:pick(['乖，怎么对着那边叫？','旺财，别乱扑！']),life:2.0,max:2.0};
    }
  }
}
// 爱动物的路人路过平静的街猫时，偶尔驻足看一眼并逗两句。
function npcNoticeCat(n){
  if(!G.cats || !G.cats.length || n.fear>.1 || n.meeting || n.rail)return;
  if(n.persona.key==='cold' || n.persona.key==='hothead' || n.persona.oblivious)return;
  if((n._catAdmireCd||0)>G.t)return;
  for(const c of G.cats){
    if(c.dead || c.floor!==n.floor || c.state!=='patrol')continue;
    if(dist(n.x,n.y,c.x,c.y)>115 || !lineOfSight(n.x,n.y,c.x,c.y))continue;
    n._catAdmireCd=G.t+26;
    n.restT=n.restDuration=1.45;
    npcLook(n,c.x,c.y,.45,1.45);
    if((G._catAdmireAt||0)<=G.t && dist(n.x,n.y,rat.x,rat.y)<360){
      G._catAdmireAt=G.t+12;
      n.bubble={txt:pick(['咪咪真可爱～','小猫晒太阳呢','乖猫咪～']),life:2.0,max:2.0};
    }
    return;
  }
}
