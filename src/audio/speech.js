// 路人卡通乱语语音（3D 空间实时按距离淡出）+ 室内电视真实 3D 淡入淡出新闻播报。
const TideSpeech=(()=>{
  let tvState=null;
  let lastNpcAt=-10, lastUrgentAt=-10, lastTvCheck=-10, lastTvSeen=-20, lastTvKey='', lastChimeKey='', lastChimeAt=-20;
  let tvHumActive=false;
  const urgentKeys=new Set(['panic','slip','burn','rage','again','flee','gross','caught']);
  const babbleQueue=[];
  function cleanText(s){
    return String(s||'').replace(/[（(][^）)]*[）)]/g,'').replace(/\n+/g,'，').replace(/[…]+/g,'，').trim();
  }
  // 路人语音：不用中文朗读，改用富有喜感的卡通音节乱语（随玩家离开路人实时按 3D 距离淡出）。
  function npc(n,rawText,key='chat'){
    if(!n||!rat||!Tide.playing||G.over||G.paused||AU.muted||Tide.quiet)return false;
    const text=cleanText(rawText);
    if(!text||text.length<1)return false;
    if(!G.inBuilding && (n.floor||0)!==G.floor)return false;
    const isTalk=key==='talk';
    const urgent=urgentKeys.has(key);
    const maxDistPx=(isTalk?9.5:urgent?13:9)*TILE;
    const d=Math.hypot(n.x-rat.x,n.y-rat.y);
    if(d>maxDistPx)return false;
    const now=G.t||0;
    if(!isTalk && n._spokeAt!=null && now-n._spokeAt<3.8)return false;
    if(isTalk){
      if(now-lastUrgentAt<0.22)return false;
    }else if(urgent){
      if(now-lastUrgentAt<1.1)return false;
    }else{
      if(now-lastNpcAt<2.8 || now-lastUrgentAt<1.6)return false;
    }
    n._spokeAt=now;
    if(urgent||isTalk)lastUrgentAt=now;
    lastNpcAt=now;

    const seed=(n.seed||Math.floor(n.x+n.y*7))>>>0;
    let baseF=175+(seed%6)*34; // 175..345Hz 覆盖男低/中/女高音色
    let step=0.078, wave='triangle';
    if(n.kind==='kid'){baseF=395+(seed%4)*28;step=0.060;}
    else if(n.kind==='elder'){baseF=138+(seed%4)*16;step=0.095;}
    else if(n.kind==='drunk'){baseF=152+(seed%4)*18;step=0.105;}
    else if(n.kind==='courier'||n.kind==='jogger'){step=0.066;}
    if(urgent){baseF*=1.22;step*=0.82;}
    const ask=/[?？]/.test(text), exclaim=/[!！]/.test(text);
    const count=clamp(Math.round(text.length/2.3),2,urgent?4:5);
    let h=seed^text.length*2654435761;
    for(let i=0;i<count;i++){
      h=(Math.imul(h^i,1664525)+1013904223)>>>0;
      const r1=(h&255)/255, r2=((h>>8)&255)/255;
      const last=i===count-1;
      let f0=baseF*(0.84+r1*0.36);
      let f1=f0*(0.88+r2*0.26);
      if(n.kind==='drunk')f1=f0*(0.72+r2*0.18);
      if(last&&ask){f1=f0*1.32;}
      else if(last&&exclaim){f0*=1.16;f1=f0*0.82;}
      else if(last){f1=f0*0.80;}
      babbleQueue.push({
        n,floor:n.floor||0,inBuilding:!!G.inBuilding,
        at:Tide.time+i*(step*(0.88+r2*0.26)),
        f0,f1,dur:step*(0.76+r1*0.24),
        wave,maxDistPx,urgent,
        formant:850+r2*1450
      });
    }
    if(babbleQueue.length>40)babbleQueue.splice(0,babbleQueue.length-40);
    return true;
  }
  function tickBabble(){
    if(!babbleQueue.length)return;
    const now=Tide.time;
    for(let i=babbleQueue.length-1;i>=0;i--){
      const b=babbleQueue[i];
      if(now<b.at)continue;
      babbleQueue.splice(i,1);
      if(!b.n||b.n.dead||b.inBuilding!==!!G.inBuilding||(!G.inBuilding&&(b.n.floor||0)!==G.floor))continue;
      const sp=AU.spatial(b.n.x,b.n.y,b.maxDistPx);
      if(sp.gain<=0.02)continue;
      const out=AU.ctx.createGain();
      out.gain.value=sp.gain*(b.urgent?0.95:0.74);
      const pan=AU.panner(sp.pan);
      out.connect(pan).connect(AU.bus('sfx'));
      const t=now+0.004;
      AU.tone(t,b.f0,b.f1,b.dur,b.wave,0.062,out);
      AU.tone(t,b.f0*1.98,b.f1*1.98,b.dur*0.72,'sine',0.022,out);
      AU.noise(t,b.dur*0.36,b.formant,0.018,'bandpass',out);
      setTimeout(()=>{try{out.disconnect();pan.disconnect();}catch(e){}},Math.round((b.dur+0.25)*1000));
    }
  }
  function tvChime(breaking,px,py,maxDistPx){
    const sp=AU.spatial(px,py,maxDistPx);
    if(sp.gain<=0.03)return;
    const out=AU.ctx.createGain();
    out.gain.value=clamp(sp.gain*(breaking?0.72:0.38),0.04,0.78);
    const pan=AU.panner(sp.pan);
    out.connect(pan).connect(AU.bus('sfx'));
    const t=AU.now()+0.01;
    const notes=breaking?[659.25,830.61,987.77]:[523.25,783.99];
    for(let i=0;i<notes.length;i++){
      AU.tone(t+i*0.095,notes[i],notes[i],0.15,'triangle',0.038,out);
      AU.tone(t+i*0.095,notes[i]*2,notes[i]*2,0.09,'sine',0.012,out);
    }
    setTimeout(()=>{try{out.disconnect();pan.disconnect();}catch(e){}},900);
  }
  // 只检索当前所在室内的实体电视机（平时走在大街上绝不触发电视播报！）
  function nearestTv(){
    if(!rat||!AU.isIndoor())return null;
    const rx=rat.x/TILE, rz=rat.y/TILE;
    const objs=AU.scene.fittings()||MAP[G.floor]?.objs||[];
    let best=null, bestD=9.5;
    for(const o of objs){
      if(!o||o.kind!=='tv'||o.broken||o.thrown)continue;
      const tx=o.x+(o.w||1)*0.5, tz=o.y+(o.h||1)*0.5;
      const d=Math.hypot(tx-rx,tz-rz);
      if(d<bestD){bestD=d;best={d,maxD:9.5,x:tx*TILE,y:tz*TILE};}
    }
    return best;
  }
  function tickTv(live){
    const tv=live?nearestTv():null;
    const now=G.t||0;
    if(!tv){
      if(tvHumActive){__bridge(6,-303,-1);tvHumActive=false;}
      // 离开客厅/电视一段时间后再走回来时，清掉旧键以便立刻无缝续播
      if(now-lastTvSeen>1.0){lastTvKey='';}
      tvState={gain:0,pan:0};
      return;
    }
    lastTvSeen=now;
    const sp=AU.spatial(tv.x,tv.y,tv.maxD*TILE);
    const busVol=AU.muted||Tide.quiet?0:AU.vol('master')*AU.vol('sfx');
    const gain=clamp(sp.gain*busVol*0.92,0,0.92);
    const hum=gain*0.015;
    if(hum>0.0005){
      __bridge(6,-303,5,3,0,0,520,520,hum,sp.pan,0,0,1500,260);
      tvHumActive=true;
    }else if(tvHumActive){
      __bridge(6,-303,-1);tvHumActive=false;
    }
    const frame={gain,pan:sp.pan};
    if(now>=1.0 && gain>0.025 && now-lastTvCheck>=0.30){
      lastTvCheck=now;
      const story=AU.scene.news();
      if(story && story.headline){
        const key=(story.tag||'')+'|'+story.headline;
        // 每次切到新条目、突发快讯、或刚走回电视旁都把文本交给 tv_player 排队；同一条在屏期间不重复播报
        const due = key!==lastTvKey;
        if(due){
          const head=cleanText(story.headline);
          const detail=cleanText(story.detail);
          if(head){
            const line=story.breaking
              ? '潮湾突发快讯：'+head+(detail&&detail!=='潮湾新闻台持续追踪现场进展'?'。'+detail:'')
              : (story.tag?story.tag+'：':'')+head+(detail?'。'+detail:'');
            frame.text=line;
            frame.breaking=!!story.breaking;
            if((story.breaking || key!==lastChimeKey) && now-lastChimeAt>=5.5){
              tvChime(!!story.breaking,tv.x,tv.y,tv.maxD*TILE);
              lastChimeKey=key;
              lastChimeAt=now;
            }
            lastTvKey=key;
            if(gain>0.12){
              addText(tv.x,tv.y-20,'📺 '+head,'#9fe6ff',12);
            }
          }
        }
      }
    }
    tvState=frame;
  }
  function reset(){
    tvState={gain:0,pan:0};
    babbleQueue.length=0;
    if(tvHumActive){__bridge(6,-303,-1);tvHumActive=false;}
    lastNpcAt=-10;lastUrgentAt=-10;lastTvCheck=-10;lastTvSeen=-20;lastTvKey='';lastChimeKey='';lastChimeAt=-20;
  }
  return {
    get tv(){return tvState;},
    npc,tickTv,tickBabble,reset
  };
})();
