const Evidence=incidentLog({
  layer:WorldManager.layer,
  priceOf:kind=>Satire.priceOf(kind),
  place(at){
    if(TIDE_FERRY.riding())return '帆影航线 · 潮声号';
    const rail=Tide.railState();
    if(G.inBuilding)return G.inBuilding.building.name+' '+(G.inBuilding.level+1)+'F';
    if(rail)return rail.st?.name||rail.train?.line?.name||'轨道交通';
    if(G.floor)return '老城阁楼';
    const x=at?.x??rat.x/TILE,z=at?.z??rat.y/TILE;
    return TIDE_SITE.airportZone(x,z)||CITY3D.districtAt(x,z)?.name||'潮湾市';
  },
  billed(event){
    const {root,key,kind,at}=event;
    Casebook.bill(root,key,kind,at);
    Comedy.emit('bill',event);
  }
});
