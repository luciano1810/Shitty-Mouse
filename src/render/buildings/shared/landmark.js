// 站城建筑共用同一套分层、局部枢轴和合批材质。闭合的建筑壳由楼层系统负责剖切。
function landmarkKit(label,section,p,cityPart){
  const T=THREE,{Kit,branch,frame}=TIDE_KIT;
  const root=new T.Group(),parts=Object.create(null);
  root.name=label;
  const scene=branch(root,section);
  let k=new Kit(scene,26,true),name='';
  const color=c=>typeof c==='string'?parseInt(c.replace(/^#/,''),16):c;
  const surface=c=>c===p.glass?'glass':c===p.light?'emit':c===p.wood?'wood':
    c===p.brass||c===p.gold?'metal':c==='86a297'||c==='95aaa0'?'tint':'stone';
  function layer(id){
    k.finish();
    name=id;
    const group=parts[id]=branch(scene,label+' / '+id);
    k=new Kit(group,24,true);
  }
  function part(id,pivot,fn){
    const parent=k,base=pivot||[0,0,0];
    const group=parts[id]=branch(k.root,label+' / '+id,...base);
    k=new Kit(group,0,!pivot);
    k.at(-base[0],-base[1],-base[2],0,fn);
    k.finish();
    k=parent;
  }
  const mesh=(g,c,x,y,z,yaw=0,roll=0,pitch=0)=>k.piece(g,frame(x,y,z,yaw,pitch,roll),color(c),surface(c));
  function box(c,x,y,z,w,h,d,yaw=0,roll=0,pitch=0){
    k.box(x,y,z,w,h,d,color(c),surface(c),yaw,pitch,roll);
    // Only street-level piers and shop shells belong to the exterior contact grid.
    if(cityPart&&(name==='base'||name==='facade')&&y-h*.5<1.98&&h>.3&&(!roll&&!pitch))
      cityPart(x,z,w,d,y-h*.5,h,yaw,false);
  }
  const cyl=(c,x,y,z,r,h,t=r,n=16)=>mesh(new T.CylinderGeometry(t,r,h,n),c,x,y,z);
  const beam=(c,a,b,w)=>k.beam(a,b,w/2,color(c),surface(c),true);
  const sign=(s,x,y,z,w,h,yaw=0,bg=p.ink,fg=p.porcelain)=>k.sign(x,y,z,w,h,s,'',yaw,'#'+bg,'#'+fg,null);
  const rod=(c,a,b,r)=>k.beam(a,b,r,color(c),surface(c));
  function finish(){
    k.finish();
    scene.traverse(o=>{
      if(!o.isMesh||!o._kitBaked)return;
      o.userData.buildingShell=true;
      if(o.material.tideSurface?.kind==='glass')o._facadePane=true;
    });
    return root;
  }
  function store(){k.finish();k=new Kit(scene,0,true);name='store';}
  return {T,root,scene,parts,part,layer,finish,store,box,mesh,beam,cyl,sign,rod,get batch(){return k;}};
}
