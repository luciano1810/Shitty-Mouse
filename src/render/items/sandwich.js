function sandwichModel(f){
  const {addPart,boxG,meshOf,matBody,makeModel}=RIG,parts=[];
  for(const [h,w,color] of [[-.036,.18,'#b67532'],[-.01,.194,'#6fac49'],[.008,.176,'#ffd771'],[.037,.18,'#f1ae5e']])
    addPart(parts,boxG(w,Math.abs(h)>.03?.045:.022,.15),color,0,h,0);
  const root=new THREE.Group(),loaf=meshOf(parts,matBody());root.add(loaf);
  return makeModel(root,()=>{
    const t=clamp((G.t-f.since)/.48,0,1);
    loaf.position.y=.08+.95*(1-t*t)+.034*Math.sin(G.t*3);
    loaf.rotation.set((1-t)*3.5,G.t*.72,0);
  });
}
