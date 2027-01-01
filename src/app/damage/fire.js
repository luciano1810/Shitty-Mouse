// 传播预算、火面和油迹归模拟。街面遮蔽、桥面高度、受损对象与表现由当前世界提供。
const TideFire=(()=>{
  const fire=fireField({
    layer:WorldManager.layer,
    level:WorldManager.playerBase,
    isSea:CITY3D.isSea,deckBelow:CITYDECK.below,wetAt:surfaceWetness,exposed:streetExposed,
    causes:Evidence,damage:CITYDAMAGE,noise:addNoise,
    impact:{
      extinguished(f){FX3.extinguished(f);},
      steam(x,base,z,scope){
        AU.emit('steam',{x:x*TILE,y:z*TILE});
        WRECK3.plume({x,y:base+.18,z,base,scope},'dust',1.25,1.3);
      },
      burn(p){WRECK3.scatter(p,'fire',10,1.25);}
    }
  });
  function nearby(){
    const scope=WorldManager.layer(),x=rat.x/TILE,z=rat.y/TILE;
    const near=[];
    const street=G.inBuilding&&WorldManager.streetVisible()?WorldManager.streetActors().fires:null;
    for(const f of street?.length?G.fires.concat(street):G.fires){
      if(f.scope!==scope&&!(street&&f.scope==='street'))continue;
      const d=(x-f.x/TILE)**2+(z-f.y/TILE)**2;
      if(d>34*34)continue;
      const gain=clamp(Math.min((G.t-f.born)*4+.22,f.life*.65),.06,1);
      const extent=WRECK3.flameExtent(f.x/TILE,f.y/TILE,f.base,f.scope,clamp(f.r/19,.6,2.4));
      near.push({d,row:[f.id,f.x/TILE,f.base,f.y/TILE,extent,gain]});
    }
    return near.sort((a,b)=>a.d-b.d).slice(0,24).map(a=>a.row);
  }
  return {...fire,nearby};
})();

function addFire(x,y,floor,size=20,fromRat=false){
  const scope=WorldManager.layer();
  if(floor!==G.floor)return null;
  const base=WorldManager.groundAt(x,y,floor);
  return TideFire.light({x:x/TILE,z:y/TILE,base,scope},size,fromRat);
}
