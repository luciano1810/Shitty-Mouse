// 菜单曲和三条变奏由 Godot 共用播放时钟。这里决定配器和短句，不重启或变速。
const musicBank=(()=>{
  const BEAT=.6, BAR=4*BEAT;
  let running=false, chaseUntil=0, accentUntil=0, caughtUntil=0;
  let lastCombo=-Infinity, combo=0;

  function start(){
    if(running)return;
    running=true;
    chaseUntil=accentUntil=caughtUntil=combo=0;
    lastCombo=-Infinity;
    AU.clearDucks();
  }
  function stop(){
    running=false;
    AU.clearDucks();
  }

  function nearby(a){
    if(a.dead||a.stun>0||a.slideT>0||a.slipT>0||a.launched)return false;
    if(a.floor!=null&&a.floor!==G.floor)return false;
    if(a.state!=='chase'&&a.attack?.phase!=='windup')return false;
    return Math.hypot(a.x-rat.x,a.y-rat.y)<TILE*(a.role==='tank'?24:14);
  }

  function mix(duck){
    const p=G.pursuit;
    const hiding=G.inHole||rat.hidden>0||AU.scene.sewer();
    const caught=G.t<caughtUntil;
    // 短暂丢失视野时保持两拍，再由播放器收尾。进洞立即开始收尾。
    if(hiding)chaseUntil=0;
    else if(caught||p?.units.some(nearby)||G.cats.some(nearby)||G.owners.some(nearby)||
            (G.inBuilding?.building?.airport&&G.npcs.some(nearby))){
      chaseUntil=G.t+2*BEAT;
    }
    const chase=G.t<chaseUntil;
    const accent=G.t<accentUntil||G.combo>=3||G.chain>=3;
    const soft=AU.isIndoor() ? .58 : AU.scene.night() ? .45 : 0;
    const alert=clamp(((p?.level||1)-1)*.1,0,.5);
    const sneak=hiding ? 1 : chase ? 0 : accent ? .25*soft : soft;
    const drums=hiding ? 0 : chase ? 1 : accent ? .68 : alert;
    return {sneak,drums,chase:chase?1:0,duck:caught?Math.min(duck,.63):duck};
  }

  // 与 tools/assets/music.py 的 AABA 低音对应，短句用邻近转位，跨小节时跟随新和弦。
  const f=[65,69,72], d7=[62,66,69], gm=[62,67,70], c7=[64,67,72];
  const am=[64,69,72], bb=[62,65,70], bbm=[61,65,70];
  const a=[f,d7,gm,c7,am,d7,gm,c7], b=[bb,bbm,am,d7,gm,am,bb,c7];
  const chords=[...a,...a,...b,...a];
  function phrase(seq,spacing,dur,gain,o){
    if(!running&&!o)return;
    const after=o?.t??AU.now()+.006, out=o?.out||AU.bus('music');
    for(let i=0;i<seq.length;i++){
      const t=AU.quant(i*spacing,after);
      const bar=Math.floor((t-AU.grid.origin+.00001)/BAR)%chords.length;
      const degree=seq[i], chord=chords[bar];
      const note=chord[(degree%3+3)%3]+12*Math.floor(degree/3);
      const hz=440*Math.pow(2,(note-69)/12);
      const level=gain*Math.pow(.85,i);
      AU.tone(t,hz,hz,dur,'triangle',level,out);
      AU.tone(t,2*hz,2*hz,dur*.4,'sine',level*.19,out);
    }
  }
  function comboSting(n,o){
    if(!o&&AU.now()-lastCombo<.24)return;
    lastCombo=AU.now();
    const i=clamp(Math.floor((n-1)/2),0,4);
    phrase(n>=3?[i,i+1]:[i],1,.16,.032,o);
  }
  function caughtSting(o){phrase([2,1,0,-2],2,.27,.036,o);}
  function questSting(o){phrase([0,1,2,3],1,.21,.034,o);}
  function accent(seconds){
    if(running)accentUntil=Math.max(accentUntil,G.t+seconds);
  }
  AU.on('combo',d=>{
    if(!running)return;
    combo=d.n|0;
    if(combo>=3)accent(BAR);
    comboSting(combo);
  });
  AU.on('caught',()=>{
    if(!running)return;
    if(G.t>=caughtUntil)caughtSting();
    caughtUntil=G.t+2;
  });
  AU.on('quest',d=>{if(d.done!==false)questSting();});
  AU.on('blast',d=>{if(AU.spatial(d.x,d.y).gain>.12)accent(3*BEAT);});
  AU.on('siren',()=>accent(2*BAR));
  AU.bank({
    id:'music',
    oneshots:{
      m_sting_combo:o=>comboSting(G.combo||combo||1,o),
      m_sting_rank:o=>comboSting(10,o),
      m_sting_caught:caughtSting,
      m_sting_quest:questSting
    }
  });
  return {start,stop,mix,debug:()=>running?{running,...Tide.music}:{running}};
})();
