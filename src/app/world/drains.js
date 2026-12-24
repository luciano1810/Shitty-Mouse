// 地面出口持有城区和地契，地下里程与换乘口不随楼房破坏而改写。
function sewerAccess(){
  const T=TILE;
  const {railDoor,nodes,links,HOME_MANHOLE,plantExit,exitZoneAt}=SewerLayout;
  const surfaceCovers=[];
  function streetNear(x,z,limit,tiles,radius,step=1,district=null){
    for(let r=0;r<=limit;r+=step){
      for(let i=-r;i<=r;i+=step)for(const [dx,dz] of [[i,-r],[i,r],[-r,i],[r,i]]){
        const tx=x+dx,tz=z+dz;
        if(!tiles.includes(MAP[0].grid[tz]?.[tx]))continue;
        if(district&&exitZoneAt(tx,tz)?.id!==district.id)continue;
        const wx=tx+.5,wz=tz+.5;
        if(!isBlockedAt(wx*T,wz*T,radius))return {wx,wz};
      }
    }
    return null;
  }
  function districtStreet(d){
    const z=d.id==='cat-island'?TIDE_SITE.offshore.arrival:d.labelY;
    return streetNear(Math.floor(d.labelX),Math.floor(z),72,'yczga.',16,1,d);
  }
  function covers(){
    if(!surfaceCovers.length){
      const {tx,tz}=HOME_MANHOLE;
      const home=streetNear(tx,tz,6,'yca.',14)||{wx:tx+.5,wz:tz+.5};
      surfaceCovers.push({...home,id:'oldtown',label:'老城'});
      for(const d of [CITY3D.districts.find(q=>q.id==='cat-island'),plantExit]){
        const point=districtStreet(d);
        if(point)surfaceCovers.push({...point,id:d.id,label:d.name});
      }
      for(const p of surfaceCovers)p.base=streetGround(p.wx*T,p.wz*T);
    }
    return surfaceCovers;
  }

  function resolveExits(entryX, entryZ) {
    const district=exitZoneAt(entryX,entryZ);
    const entryNode=nodes.find(n=>n.id===district?.id)||nodes[0];
    const sites=new Map(covers().map(p=>[p.id,p]));
    let neighbor=null, nearestHole=Infinity;
    for (const r of CITYACT.outdoorRecs()) {
      if (r.type!=='manhole'||r.broken) continue;
      const wx=r.px/T, wz=r.py/T, d=exitZoneAt(wx,wz);
      if (!d) continue;
      const range=Math.hypot(wx-d.labelX,wz-d.labelY);
      if (range<(sites.get(d.id)?.range??Infinity) && d.id!=='oldtown') sites.set(d.id,{wx,wz,range});
      const delta=Math.hypot(wx-HOME_MANHOLE.tx,wz-HOME_MANHOLE.tz);
      if (delta>14 && delta<nearestHole && Math.hypot(wx-entryX,wz-entryZ)>2) {
        neighbor={wx,wz}; nearestHole=delta;
      }
    }
    const out=[];
    for (const n of nodes) {
      if (n.id==='building') continue;
      const d=n.id===plantExit.id?plantExit:CITY3D.districts.find(item=>item.id===n.id);
      const back=n===entryNode;
      const p=back ? {wx:entryX,wz:entryZ} : n.id==='neighbor' ? neighbor : sites.get(n.id) || (d && districtStreet(d));
      if (!p) continue;
      const sign=d?.name||'老城北街';
      out.push({
        id:back?'back':n.id==='commercial'?'trunk':n.id, node:n.index,
        kind:'street',tx:p.wx,tz:p.wz,sign,
        label:(back?'原路爬回 · ':'爬出井盖 · ')+sign,
        color:back?0xffdf71:parseInt(d?.color.slice(1)||'7df0c4',16)
      });
    }
    // 西支道：附近可进入的建筑地漏，无可用建筑时通向街面。
    let building=null,nearest=Infinity;
    for(const b of CITY3D.allBuildings){
      if(!b.entrance||b.enterable===false||!b.floors.length||CITYBREACH.ruined(b.id))continue;
      const dist = Math.hypot(b.entrance.x - entryX, b.entrance.y - entryZ);
      if (dist < nearest) { building = b; nearest = dist; }
    }
    if (building) {
      out.push({
        id: 'building', node:3, kind: 'building', buildingId: building.id,
        tx: building.entrance.x + 0.5, tz: building.entrance.y + 0.5,
        label: '沿地漏潜入 · ' + building.name, sign: building.name, color: 0xffba82
      });
    } else {
      const street=streetNear(Math.round(entryX-20),Math.round(entryZ),14,'yczga',14,2)
        || {wx:entryX,wz:entryZ};
      out.push({
        id: 'building', node:3, kind: 'street', tx: street.wx, tz: street.wz,
        label: '从西侧地漏钻出', sign: '街面地漏', color: 0xffba82
      });
    }
    for (const ex of out) {
      const n=nodes[ex.node];
      ex.lx=n.index ? n.x+6.35*Math.sin(n.ladder) : 3.15;
      ex.lz=n.index ? n.z+6.35*Math.cos(n.ladder) : -3.15;
    }
    const chart={
      nodes:nodes.map(n=>[n.x,n.z,n.id==='building'?'街屋地漏':out.find(ex=>ex.node===n.index)?.sign||'检修厅']),
      links,metro:[railDoor.x,0],entry:entryNode.index,marks:out.map(ex=>[ex.lx,ex.lz]),player:[0,0]
    };
    return {exits:out,entryNode,chart};
  }
  return {covers,resolveExits,reset(){surfaceCovers.length=0;}};
}
