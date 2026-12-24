// 结构失效只决定断跨位置。断口、落水、轨道停运和责任归属随实际破坏传播。
function breakBridgePart(o,fromRat){
  const rec=o.bridgeRec;
  if(rec.collapsed)return;
  const {bridge:b,cables,name}=rec;
  const broken=cables.filter(c=>c.broken).length;
  if(o.type!=='bridgeTower'&&broken<4){
    if(fromRat)CITY_NEWS.breaking(name+'承重拉索断裂（'+broken+' / 4）',
      '跨海大桥悬索结构告警，主跨面临坍塌风险',{topic:'broken',where:name});
    return;
  }
  rec.collapsed=true;
  const center=o.bridgeS;
  for(const c of cables)if(!c.broken&&Math.abs(c.bridgeS-center)<24)CITYPARTS.remove(c);
  // 两块桥板在断点相接，坠落时不留下悬空的中缝。
  for(const offset of [-5,5]){
    const along=CityMath.clamp(center+offset,12,b.length-12);
    const top=RoadCuts.bridgeCut(b,along,true,5.2,fromRat);
    const bottom=RoadCuts.bridgeCut(b,along,false,5.2,fromRat);
    RoadDamage.severDeck(top);
    if(Math.abs(top.y-bottom.y)>1.8)RoadDamage.severDeck(bottom);
    const {x,y,z}=top;
    WRECK3.plume({x,z,base:0,y:.3,scope:'street'},'water',3.4,3.8);
    WRECK3.plume({x,z,base:y,y:y+.5,scope:'street'},'dust',2.8,3.2);
    WRECK3.scatter({x,z,base:y,y:y+.6,scope:'street'},'metal',22,2.2);
  }
  const {x,z}=b.point(center),base=b.roadY(center);
  CITYDAMAGE.record('bridgeCollapse',{x,z,base,y:base+.5,scope:'street'},true,fromRat);
  sfx.carExplode();
  G.shake=Math.max(G.shake,1.55);G.shakeT=.5;
  C3.kick(1.45,.42);
  CITY_NEWS.breaking(name+'断索塌塔，主跨坍塌坠海！',
    '跨海通道全面中断，海面掀起巨浪',{topic:'broken',where:name});
}
