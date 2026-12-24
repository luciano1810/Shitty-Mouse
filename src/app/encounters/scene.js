// 场景装配只接收已通过选址的整组模型。人物和道具共用同一原点、朝向及车厢姿态。
const EncounterScene=(()=>{
  function group(name,visible=true){
    const g=new THREE.Group();
    g.name=name;
    g.visible=visible;
    // 未初始化渲染器的模拟检查同样持有完整的现场和角色。
    R3.scene?.add(g);
    return g;
  }
  function mount(root,spec,{spot,mesh},duration,fields){
    const {x,y,car,yaw=0}=spot;
    const baseY=spot.baseY??StreetScene.groundAt(x,y);
    mesh.position.set(x/TILE,baseY,y/TILE);
    if(car)mesh.quaternion.copy(VehicleFrame.orientation(car));
    else mesh.rotation.y=yaw;
    root.add(mesh);
    const born=G.t;
    return {id:spec.id,name:spec.name,label:spec.label,x,y,baseY,yaw,mesh,born,expire:born+duration,
      disrupted:false,disruptAt:0,...fields};
  }
  function cast(ev,roles=[],indoor=false){
    const {x,y,car,yaw}=ev,c=Math.cos(yaw),s=Math.sin(yaw);
    const specs=roles.map(person=>{
      const {dx=0,dz=0}=person;
      let nx=x+(c*dx+s*dz)*TILE,ny=y+(c*dz-s*dx)*TILE;
      if(ev.railRef){
        let deckY=ev.baseY;
        if(car){
          const p=RailTrain.world(car,dx,RailSection.carriage.carFloor,dz);
          nx=p.x*TILE;ny=p.z*TILE;deckY=p.y;
        }
        return {...person,rail:true,indoor:false,x:nx,y:ny,deckY,
          followOffset:car?{dx,dz}:null,ang:Math.atan2(y-ny,x-nx)};
      }
      return {...person,indoor,x:nx,y:ny,ang:person.ang??(Math.atan2(-dz,-dx)-yaw)};
    });
    ev.npcs=EventNPCs.spawnGroup(ev,specs);
  }
  function offer(kind,list,range,radius,best=null,fixture=false){
    const r=range*TILE;
    let limit=best?Math.min(r,StreetScene.gap(rat,best.ref)):r;
    for(const o of list){
      if(!o||o.part?.broken||!o.label||(fixture?o.cool>G.t:o.disrupted))continue;
      const dist=StreetScene.gap(rat,o);
      if(dist>limit)continue;
      limit=dist;
      best={kind,ref:o,x:o.x,y:o.y,label:o.label,r,isEvent:!fixture,
        anchor:{x:o.x/TILE,z:o.y/TILE,h:fixture?1.3:1.4,height:fixture?1.05:1.15,r:radius,base:o.baseY}};
    }
    return best;
  }
  function visible(root,dt,enabled=true){
    root.visible=enabled&&StreetScene.visible();
    return root.visible&&!G3.paused&&dt>0;
  }
  function close(root){
    if(!root)return;
    root.clear();
    root.removeFromParent();
  }
  return {group,mount,cast,offer,visible,close};
})();
