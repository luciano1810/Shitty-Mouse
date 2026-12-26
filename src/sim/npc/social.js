function pedestrianSocial(query){
  function npcPartner(n){
    if(n.rail)return query.people().find(o=>o.seed===n.meeting.partner);
    return npcBySeed.get(n.meeting.partner);
  }
  function npcEndMeeting(n,people){
    const m=n.meeting;
    if(!m)return;
    const other=people?people.find(o=>o.seed===m.partner):npcPartner(n);
    n.meeting=null;n.activity=null;n.attention=0;
    if(other?.meeting?.partner===n.seed){
      other.meeting=null;other.activity=null;other.attention=0;
    }
  }
  const NPC_TALK_PAIRS={
    normal:[
      ['听说这条街最近老鼠挺多。','真的假的？我可得看紧袋子。'],
      ['今天忙坏了吧？','可不是，刚喘口气。'],
      ['前面那家店的东西还行。','改天我也去逛逛。'],
      ['这阵子路上车开得真快。','过马路可得多看两眼。'],
      ['中午打算吃点啥？','还没想好，随便垫一口吧。'],
      ['刚看见个圆滚滚的身影跑过去。','哈哈，我也好像瞥见了。']
    ],
    rain:[
      ['这雨下得没完没了。','是啊，鞋都快湿透了。'],
      ['带伞了没？','带了，风太大差点吹翻。']
    ],
    night:[
      ['这么晚才下班啊？','嗯，加班加到现在。'],
      ['晚上街上凉快多了。','就是灯暗的地方得小心脚下。']
    ]
  };
  function npcPickTalkPair(n){
    const wx=n.wxType;
    const hour=query.hour(),isNight=hour<6||hour>19;
    const pool=(wx==='rain'||wx==='storm')?NPC_TALK_PAIRS.rain:isNight?NPC_TALK_PAIRS.night:NPC_TALK_PAIRS.normal;
    return pool[(n.seed + Math.floor((G.t||0)*0.1)) % pool.length];
  }
  function npcBeginMeeting(n,o,dur){
    const pair=npcPickTalkPair(n);
    n.meeting={partner:o.seed,t:0,dur,first:true,pair,spoke:false,allowReply:false};
    o.meeting={partner:n.seed,t:0,dur,first:false,pair,spoke:false,allowReply:false};
    n.socialCd=o.socialCd=dur+12+(n.seed%9);
  }
  function npcTryMeeting(n){
    if(!npcAvailable(n))return;
    const cell=Math.floor(n.x/80)+Math.floor(n.y/80)*4096;
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const near=npcNeighbours.get(cell+i+j*4096);
      if(!near)continue;
      for(const o of near){
        if(o===n || !sameWalkLayer(n,o) || !npcAvailable(o))continue;
        const dx=o.x-n.x,dy=o.y-n.y,d=Math.hypot(dx,dy);
        if(d<48 || d>78 || dx*Math.cos(n.ang)+dy*Math.sin(n.ang)<d*.27)continue;
        const familiar=n.kind===o.kind || n.persona.watch || o.persona.watch ||
          n.kind==='staff' || o.kind==='staff' || n.persona.key==='gossip' || o.persona.key==='gossip';
        if(!familiar && ((n.seed^o.seed)&3))continue;
        if(!query.clearPath(n,o) || !lineOfSight(n.x,n.y,o.x,o.y))continue;
        const dur=familiar?3.55+((n.seed+o.seed)%13)*.12:1.75;
        npcBeginMeeting(n,o,dur);
        return;
      }
    }
  }
  function npcTalk(n,dt){
    const m=n.meeting,o=npcPartner(n);
    if(!o || o.meeting?.partner!==n.seed || o.state!=='walk' || o.dead || o.launched ||
        n.seesRat || o.seesRat || n.fear || o.fear || n.wxType==='storm' || m.t>=m.dur ||
        Math.hypot(o.x-n.x,o.y-n.y)>92 ||
        (n.rail?!n.canChat || !o.canChat || !query.sameSpace(n,o):!sameWalkLayer(n,o)||!lineOfSight(n.x,n.y,o.x,o.y))){
      npcEndMeeting(n);return false;
    }
    m.t+=dt;
    n.vx*=Math.exp(-12*dt);n.vy*=Math.exp(-12*dt);
    npcLook(n,o.x,o.y,clamp((n.look.scale-o.look.scale)*.94,-.32,.38),.35);
    const turn=m.t/m.dur;
    const speaker=turn<.52?m.first:!m.first;
    n.activity=speaker?(m.first?'greet':'explain'):'listen';
    n.activityPhase=turn<.52?turn/.52:(turn-.52)/.48;
    // 玩家附近时偶尔冒出简短的一问一答对话气泡（全局 9 秒冷却防刷屏）
    if(m.pair && !m.spoke && n.floor===G.floor && dist(n.x,n.y,rat.x,rat.y)<340){
      if(m.first && turn>.08 && (G._npcTalkBubbleAt||0)<=G.t){
        m.spoke=true;
        G._npcTalkBubbleAt=G.t+9;
        m.allowReply=true;
        if(o.meeting)o.meeting.allowReply=true;
        n.bubble={txt:m.pair[0],life:2.2,max:2.2};
        query.speak(n,m.pair[0],'chat');
      }else if(!m.first && m.allowReply && turn>.55){
        m.spoke=true;
        n.bubble={txt:m.pair[1],life:2.2,max:2.2};
        query.speak(n,m.pair[1],'chat');
      }
    }
    return true;
  }

  // 选一段能跑通的退路，避开墙角、明火和车道。视线丢失以后沿已经选定的方向撤离。
  return {npcEndMeeting,npcBeginMeeting,npcTryMeeting,npcTalk};
}
