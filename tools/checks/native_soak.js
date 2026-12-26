// 仅由本机耐久检查的副本加载。每轮相同的街区、楼层、天气与返回点。
(()=>{
  const areas=[[55,55],[230,150],[610,200],[220,470],[840,560],[1280,170],[1160,640],[62,58]];
  const buildings=['xinwancheng',TIDE_MARINA_FORM.id,TIDE_SITE.terminal.id];
  for(const b of CITY3D.allBuildings){
    if(buildings.length===24)break;
    if(b.floorCount>=2&&!b.legacy&&b.kind!=='landmark'&&!buildings.includes(b.id))buildings.push(b.id);
  }
  let visits=0,fires=0;
  const errors=[];
  Tide.inspect=(op,i)=>{
    if(op==='settle'){gameOver('cat');return;}
    rat.inv=30;
    if(op==='area'){
      CITYGAME.goto(...areas[i]);
      WX.set(['clear','rain','snow','clear'][i%4],{instant:true});
    }else if(op==='fire'){
      if(TideFire.light({x:rat.x/TILE+1.5,z:rat.y/TILE,base:playerGround(),scope:'street'},12,false))fires++;
    }else if(op==='room'){
      const id=buildings[i],b=CITY3D.getBuilding(id);
      const level=id==='xinwancheng'?5:id===TIDE_SITE.terminal.id?1:b.streetLevel||0;
      if(CITYGAME.enterBuilding(id,level))visits++;
      else errors.push('entry '+id);
    }else if(op==='exit'){
      if(!CITYGAME.leaveBuilding())errors.push('exit '+i);
    }else if(op==='home'){
      CITYGAME.goto(55,55);
      WX.set('clear',{instant:true});
    }
  };
  Tide.readback=()=>{
    if(G.running&&(!Number.isFinite(rat.x+rat.y+G.t+G.pursuit.loss)))errors.push('nonfinite state');
    return {visits,fires,errors,seconds:G.t,solids:CITYPARTS.dynamicSolids().length,fireCount:G.fires.length};
  };
})();
