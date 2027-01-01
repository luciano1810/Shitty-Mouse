function facadeShadows(state,geometry){
  const {Bucket, capPoly, makeMesh, prism}=geometry;
  const {insetPoly} = FacadeShape;
  // 阴影体略向内收。只在楼栋显隐变化时重排对应区块的索引。
  const casters=[];
  function buildCasters(){
    const m=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false,side:THREE.FrontSide});
    for(const ck of state.chunks.values()){
      const data=new Bucket(),parts=[];
      for(const b of ck.buildings){
        const first=data.idx.length;
        for(const t of b.tiers){
          const shPoly=insetPoly(t.poly,0.035);
          const shY1=Math.max(t.y0+0.18,t.y1-0.025);
          prism(data,shPoly,t.y0,shY1,0xffffff,1,0xffffff,1);
          // 骑楼/退台悬挑底面补封底，避免仰角或低太阳光穿透底面漏光破坏阴影轮廓
          if(t.y0>0.05){
            const bStart=data.idx.length;
            capPoly(data,shPoly,t.y0,0xffffff,1);
            for(let k=bStart;k+2<data.idx.length;k+=3){
              const tmp=data.idx[k+1];data.idx[k+1]=data.idx[k+2];data.idx[k+2]=tmp;
            }
          }
        }
        if(first===data.idx.length)continue;
        parts.push({b,block:MeshKit.indices(data.idx.slice(first),data.n),show:true});
      }
      if(!parts.length)continue;
      const mesh=makeMesh(data,m,'cb3-shadow-hull:'+ck.key,true);
      mesh.matrixAutoUpdate=false;
      mesh.updateMatrix();
      mesh.castShadow=true;
      mesh.frustumCulled=true;
      mesh._shadowOnly=true;
      ck.group.add(mesh);
      casters.push({mesh,parts});
    }
  }
  let revision=-1;
  function prepareShadows(){
    if(!state.shadowDirty&&revision===BuildingCuts.revision)return;
    revision=BuildingCuts.revision;
    state.shadowDirty=false;
    for(const c of casters){
      let change=false;
      for(let j=0;j<c.parts.length;j++){
        const p=c.parts[j],b=p.b;
        const active=!b.ruined&&!b.indoor&&!b.replaced;
        // 有破口或正在倾倒的外墙由当前可见模型投影。原地块的直立阴影同时撤下。
        const cast=active&&b.lod<2&&(b.frameCast||b.collapsing||
          BuildingCuts.pierced(b.lod===0?b.frameWall:b.lod1));
        if(b.frameWall)b.frameWall.castShadow=cast&&b.lod===0;
        if(b.lod1)b.lod1.castShadow=cast&&b.lod===1;
        b.group._cullCast=cast||active&&b.lod===0;
        const show=active&&!cast;
        if(p.show!==show){p.show=show;change=true;}
      }
      if(change){
        const geo=c.mesh.geometry;
        let n=0;
        for(let j=0;j<c.parts.length;j++){
          const p=c.parts[j];
          if(p.show){geo.index.array.set(p.block,n);n+=p.block.length;}
        }
        if(n){
          geo.index.updateRange.offset=0;geo.index.updateRange.count=n;
          geo.index.needsUpdate=true;
        }
        c.mesh.visible=n>0;
        geo.setDrawRange(0,n);
      }
    }
  }
  return {buildCasters, prepareShadows};
}
