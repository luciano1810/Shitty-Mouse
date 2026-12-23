// Godot 读取消息、操作焦点和脉冲的快照。教学提示每次启动按设备各出现一次。
const UI3=(()=>{
  const taught=new Set();
  let notice=null;
  function toast(message,kind='info',life=2.6){
    if(message)notice={text:String(message),kind,until:Tide.time+life};
  }
  return {
    showStart(){Tide.playing=false;},hideStart(){Tide.playing=true;},
    setPaused(on){G.paused=on;},
    setFocus(info){Tide.focus=info;},setPrompt(text){Tide.prompt=text;},setFps(f){Tide.fps=f;},
    toast,teach(k,text){if(!taught.has(k)){taught.add(k);toast(text,'teach',3.3);}},
    pulse(kind){Tide.pulse={kind,until:Tide.time+.22};},
    note(){
      if(!notice)return null;
      const left=notice.until-Tide.time;
      if(left<=0){notice=null;return null;}
      return [notice.text,notice.kind,left,false];
    },
    follow(){
      const item=G.news.at(-1);
      if(item?.follow&&G.t-item.t<9.5)item.follow(item);
    },
    reset(){notice=null;Tide.focus=null;Tide.prompt='';Tide.pulse=null;}
  };
})();
