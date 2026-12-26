// 线路的停靠点有各自的里程。共轨停靠点可以指向同一座实体站台，多层换乘只共用站房。
function stationSites(catalog,region,lines,hubs,stops){
  const integrated=region?new Map([
    ['west','infill-0638'],['central','xinwancheng'],['marina',region.marina.id],[region.terminal.station,region.terminal.id]
  ]):new Map();
  const levels=new Map(),platforms=new Map(),connections=new Map();
  const hubOf=st=>hubs.get(st.hubId);
  const lineOf=st=>lines.get(st.lineId);
  const physical=st=>st.shared?hubOf(st):st;
  const levelFor=(hub,lineId)=>connections.get(hub.id).get(lineId);
  for(const hub of hubs.values()){
    const id=integrated.get(hub.id);
    if(id){
      const parent=catalog.byId.get(id);
      if(!parent)throw new Error('车站 '+hub.id+' 缺少所属建筑 '+id);
      parent.stationId=hub.id;
      hub.buildingId=parent.id;
    }else{
      const building=catalog.register({id:'station-'+hub.id,name:hub.name,stationId:hub.id,
        kind:'station',entrance:hub.entrance,floors:hub.accessLevels},'standard');
      hub.buildingId=building.id;
    }
    platforms.set(hub.id,[]);
    connections.set(hub.id,new Map());
  }
  for(const stop of stops)platforms.get(stop.hubId).push(stop);
  for(const line of lines.values())for(const st of line.stations){
    st.buildingId=hubOf(st).buildingId;
    st.island=st.hubId==='central';
    st.platformId=physical(st).id;
    levels.set(st.id,st);
    connections.get(st.hubId).set(line.id,physical(st));
  }
  // 街面寻路按门口枚举，列车、运营和换乘仍只索引一座车站。
  const entries=[...hubs.values()].flatMap(h=>h.branches?[h,...Object.values(h.branches)]:[h]);
  return {hubs,entries,lines,stops,levels,hubOf,lineOf,physical,levelFor,platforms:hub=>platforms.get(hub.id)};
}
if(typeof module!=='undefined')module.exports=stationSites;
