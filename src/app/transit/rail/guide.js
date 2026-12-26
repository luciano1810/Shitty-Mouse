// 地图、车内广播与任务共用实际站名、线路和可用的换乘路径。
const RailGuide=(()=>{
  const {hubs}=CITY3D.stationIndex;
  const islands=islandPassages(CITY3D,TIDE_SITE.ports,BAYTRACK);
  const {route,available,served,hubRuined}=BAYTRACK.directions;
  const title=l=>l.code+' '+l.name;
  function entrance(id,x,z){
    const hub=hubs.get(id);
    let best=hub,distance=Infinity;
    if(hub.branches)for(const entry of [hub,...Object.values(hub.branches)]){
      if(entry._entryRuined)continue;
      const d=Number.isFinite(x+z)?Math.hypot(x-entry.entrance.x-.5,z-entry.entrance.y-.5):0;
      if(d<distance){best=entry;distance=d;}
    }
    const {entrance,name}=best;
    return {x:entrance.x+.5,z:entrance.y+.5,name};
  }
  function board(id,full=false){
    const hub=hubs.get(id);
    if(hubRuined(hub))return '站厅关闭';
    const lines=available(hub);
    return lines.length?lines.map(l=>full?title(l):l.code).join(' / ')+(lines.length>1?' 换乘':''):'暂停运营';
  }
  function describe(legs,brief=false){
    return legs.map(({line,to,stops},i)=>(i?'换乘 ':'乘 ')+title(line)+
      (brief?' → ':legs.length===1?' '+stops+' 站到':'到')+to.name).join('，');
  }
  function overland(start,end,goal){
    const path=islands.path(islands.shore(start),islands.shore(end));
    if(!path)return '通往'+goal+'的跨海通道已断';
    const link=path.find(e=>e.line);
    if(link)return '从'+link.start.name+(BAYTRACK.hold(link.line)?'沿完整轨道步行':'乘'+title(link.line))+
      '到'+link.end.name+'，再前往'+goal;
    if(path.length>1||path.some(e=>e.upper)){
      const via=path.map(e=>e.ferry?'客轮':e.bridge.name+(e.upper?'上层':'')).join('、');
      return '经'+via+'前往'+goal;
    }
    return '沿地面前往'+goal;
  }
  function journey(from,to,goal){
    const start=hubs.get(from),end=hubs.get(to);
    const ground=()=>overland(start,end,goal);
    return {
      get usable(){return !!route(from,to);},
      explain(mark){
        const legs=route(from,to);
        if(legs&&mark)for(const leg of legs)mark.push([leg.line.id,leg.from.id,leg.to.id]);
        return legs?'从'+start.name+describe(legs):ground();
      },
      get text(){return this.explain();},
      get brief(){
        const legs=route(from,to);
        return legs?describe(legs,true):ground();
      },
      get aboard(){
        const {train,st}=Tide.railState();
        if(train&&BAYTRACK.hold(train.line))return '本线停运，请就近出站，'+ground();
        const here=train?.stop||train?.next||st;
        if(here.hubId===to)return end.name+(train&&!train.stop?'下车，出站前往':'出站前往')+goal;
        const legs=route(here.hubId,to,true);
        if(!legs)return '请就近出站，'+ground();
        if(!train)return describe(legs);
        const lead=train.stop?'在':'到';
        if(legs[0].line!==train.line)return lead+here.name+'下车，'+describe(legs);
        const chain=train.line.stations;
        const dir=chain.findIndex(s=>s.hubId===legs[0].to.id)-chain.findIndex(s=>s.hubId===here.hubId);
        if(dir*train.leg.dir<0)return lead+here.name+'下车，换方向'+describe(legs);
        return '到'+legs[0].to.name+'下车'+(legs.length>1?'，再'+describe(legs.slice(1)):'出站');
      }
    };
  }
  function airport(){
    const legs=route('airport','marina');
    if(!legs)return '前往帆影码头的地铁路线中断，请从一楼主出口改走地面。';
    const link=BAYRAIL.terminalOpen(TIDE_SITE.terminal.stationV)?'从二楼出发厅进站':'请从地面进入白帆机场站';
    const onward=route('airport','central');
    return link+'，'+describe(onward||legs)+'。';
  }
  function marina(){
    if(!BAYRAIL.marinaBridgeOpen())return '轨道站厅暂停开放，请留意站内指引。';
    const hub=hubs.get('marina');
    if(hub._entryRuined)return '轨道站厅已关闭，请改走地面。';
    const lines=available(hub);
    if(!lines.length)return '本站地铁停运，请改走地面。';
    return '沿中轴向北进站，可乘 '+lines.map(title).join(' 或 ')+'。';
  }
  function landing(id){
    const line=CITY3D.stationIndex.lines.get(id);
    return BAYTRACK.hold(line)?title(line)+'停运':'换乘 '+title(line);
  }
  function marinaOpen(){
    return BAYRAIL.marinaBridgeOpen()&&served(hubs.get('marina'));
  }
  return {title,entrance,board,journey,islands,airport,marina,marinaOpen,landing};
})();
