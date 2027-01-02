function commuteModels(group){
  const {addPart,meshOf,boxG,torusG,matBody}=RIG;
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
  // 雨刮的固定端、连杆和胶条都从该车前窗三角面取样。不同车长、坡度和侧倾由整车变换处理。
  const wipes=new WeakMap();
  function fit(model,kind){
    const {wid:W,len:L,screen}=model;
    const v=new THREE.Vector3(),ray=new THREE.Ray(new THREE.Vector3(),new THREE.Vector3(0,0,-1));
    function triangles(g,accept){
      const out=[],p=g.attributes.position,idx=g.index?.array;
      for(let i=0;i<(idx?.length??p.count);i+=3){
        const point=j=>new THREE.Vector3().fromBufferAttribute(p,idx?idx[j]:j);
        const a=point(i),b=point(i+1),c=point(i+2);
        if(accept(a,b,c))out.push([a,b,c]);
      }
      return out;
    }
    const front=triangles(screen,(a,b,c)=>Math.max(a.z,b.z,c.z)>0);
    const bus=kind==='bus',z4=kind==='z4';
    const cabin=RoadFleet.cabin(kind,L,W);
    const bottom=bus?.869:z4?.493*W:cabin.belt+.019*W+(cabin.roof-cabin.belt)*.066;
    const rise=bus?.381:z4?.096*W:Math.min(.257*W,(cabin.roof-cabin.belt-.054*W)*.666);
    // 沿用车灯本身的发光面，避免打滑提示在车头外另悬两个色块。
    const pts=[];
    for(const tri of triangles(model.lightMesh.geometry,a=>Math.abs(a.x)>.218*W&&a.y<.647*W&&a.z>.35*L)){
      for(const p of tri)pts.push(p.x,p.y,p.z+.0015*W);
    }
    const flash=new THREE.BufferGeometry();
    flash.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
    flash.computeVertexNormals();
    const sweep=[];
    function blades(frame){
      if(sweep[frame])return sweep[frame];
      const parts=[],angle=.106+frame/20*1.35;
      for(const pivot of [-.26,.048]){
        const path=[];
        for(let i=0;i<=10;i++){
          const t=i/10,x=(z4?-1:1)*(pivot+.246*t*Math.cos(angle))*W,y=bottom+rise*t*Math.sin(angle);
          ray.origin.set(x,y,L);
          let z=-Infinity;
          for(const [a,b,c] of front)if(ray.intersectTriangle(a,b,c,false,v))z=Math.max(z,v.z);
          if(!Number.isFinite(z))break;
          path.push(new THREE.Vector3(x,y,z+.004*W));
        }
        if(path.length!==11)continue;
        addPart(parts,FORM3.tube(path.slice(0,7),.004*W,6),'#222b34');
        addPart(parts,FORM3.tube(path.slice(3),.006*W,6),'#121a20');
      }
      return sweep[frame]=parts.length?RIG.bake(parts):null;
    }
    return {flash,blades};
  }
  function wiper(index,pose,L,W,kind,model){
    if(index>=6||!model?.screen)return;
    let kit=wipes.get(model);
    if(!kit){kit=fit(model,kind);wipes.set(model,kit);}
    const blades=kit.blades(Math.round((1+Math.sin(G.t*17))*10));
    if(!blades)return;
    let rig=glass[index];
    if(!rig){
      const root=new THREE.Group(),arm=new THREE.Mesh(blades,matBody());
      const flash=new THREE.Mesh(kit.flash,new THREE.MeshBasicMaterial({color:0xffa62b}));
      root.name='vehicle-wipers';root.add(arm,flash);group.add(root);
      glass[index]=rig={root,arm,flash};
    }
    rig.arm.geometry=blades;
    rig.flash.geometry=kit.flash;
    rig.flash.visible=Math.sin(G.t*21)>0&&kit.flash.attributes.position.count>0;
    rig.root.visible=true;
    rig.root.position.copy(pose);
    rig.root.rotation.set(-pose.slope,pose.yaw,pose.roll,'YXZ');
    rig.root.scale.set(W/model.wid,W/model.wid,L/model.len);
    return true;
  }
  function finish(count){
    for(const [c,lines] of slots)if(!c.park){
      slots.delete(c);RIG.disposeModel(lines);
    }
    for(let i=count;i<glass.length;i++)if(glass[i])glass[i].root.visible=false;
  }
  return {stripe,parcel,rack,wiper,finish};
}
