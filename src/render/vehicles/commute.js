function commuteModels(group){
  const {addPart,meshOf,boxG,torusG,matBody,matGlow}=RIG;
  const T=TILE;
  const slots=new Map(),glass=[];
  function stripe(c){
    if(slots.has(c))return;
    const q=c.park,bits=[],w=c.h/T+.33,l=c.w/T+.52;
    for(const sign of [-1,1]){
      addPart(bits,boxG(.057,.008,l),'#f9e59c',sign*w/2,0,0);
      addPart(bits,boxG(w,.008,.061),'#f9e59c',0,0,sign*l/2);
    }
    const lines=meshOf(bits,matBody());
    lines.position.set((q.x+q.dx)/T,.026,(q.y+q.dy)/T);
    lines.rotation.y=Math.atan2(q.ux,q.uy);lines.castShadow=false;
    group.add(lines);slots.set(c,lines);
  }
  function parcel(){
    const bits=[];
    addPart(bits,boxG(.31,.33,.18),'#eba54f',0,.17,0);
    for(const side of [-1,1]){
      addPart(bits,torusG(.074,.012,5,12),'#9e4c27',0,.337,side*.066);
      addPart(bits,boxG(.13,.122,.006),'#fff0c9',0,.18,side*.091);
      addPart(bits,boxG(.095,.022,.007),'#aa3933',0,.18,side*.095);
    }
    const bag=meshOf(bits,matBody());group.add(bag);
    return bag;
  }
  function rack(){
    const bikes=new THREE.Group();group.add(bikes);
    for(let i=0;i<5;i++){
      const mesh=new THREE.Mesh(RoadModels.bicycle(i%2?'#19ada8':'#ffc233'),RIG.matMetal());
      // 两侧握把宽于车位，错开前轮而不挤进后侧的常驻单车。
      mesh.position.set((i-2)*.39,0,i%2?.122:0);
      mesh.castShadow=mesh.receiveShadow=true;bikes.add(mesh);
    }
    // 共用同一套车身尺寸，预采样倾倒时轮胎、踏板和握把构成的最低轮廓。
    const pos=bikes.children[0].geometry.attributes.position;
    const support=new Float32Array(49);
    for(let j=0;j<support.length;j++){
      const a=j*Math.PI/96,sa=Math.sin(a),ca=Math.cos(a);
      let low=Infinity;
      for(let k=0;k<pos.count;k++)low=Math.min(low,ca*pos.getY(k)-sa*pos.getX(k));
      support[j]=-low;
    }
    bikes.userData.support=support;
    return bikes;
  }
  function wiper(index,x,y,z,yaw,L,W,kind){
    if(index>=6)return;
    let rig=glass[index];
    if(!rig){
      const mount=new THREE.Group(),arms=[];
      for(const sign of [-1,1]){
        const arm=new THREE.Group(),bits=[];
        addPart(bits,boxG(.017,.21,.023),'#151e29',0,.106,0);
        addPart(bits,boxG(.024,.215,.021),'#31373b',0,.205,0);
        arm.add(meshOf(bits,matBody()));arm.position.x=sign*.185;
        mount.add(arm);arms.push(arm);
      }
      const lights=[];
      for(const sign of [-1,1])addPart(lights,boxG(.115,.063,.04),'#ffb638',sign*.375,.34,.499);
      const flash=meshOf(lights,matGlow());flash.castShadow=false;
      const root=new THREE.Group();group.add(root);root.add(mount,flash);
      rig={root,mount,arms,flash};glass.push(rig);
    }
    const truck=kind==='truck'||kind==='container',van=kind==='van',pickup=kind==='pickup';
    const bottom=truck?.62:van?.57:pickup?.564:.518;
    const dy=truck?.46:van?.41:pickup?.31:.238;
    const dz=(truck?.037:van?.089:.128)*L;
    rig.root.visible=true;rig.root.position.set(x,y,z);rig.root.rotation.y=yaw;
    rig.mount.position.set(0,(bottom+.027)*W,L*(truck?.458:van?.355:pickup?.312:.273)+.018);
    rig.mount.rotation.x=-Math.atan2(dz,dy*W);
    rig.mount.scale.setScalar(Math.min(W,Math.hypot(dz,dy*W)*2.8));
    for(const arm of rig.arms)arm.rotation.z=Math.sin(G.t*17)*.89;
    rig.flash.scale.set(W,W,L);rig.flash.visible=Math.sin(G.t*21)>0;
  }
  function finish(count){
    for(const [c,lines] of slots)if(!c.park){
      slots.delete(c);RIG.disposeModel(lines);
    }
    for(let i=count;i<glass.length;i++)glass[i].root.visible=false;
  }
  return {stripe,parcel,rack,wiper,finish};
}
