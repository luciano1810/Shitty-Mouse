function furnitureModels(kit,CONTACT3){
  const {PI} = kit;
  const {C, dim} = kit;
  const FURN={};
  // 靠墙的电器、柜体和铰链必须使用完全相同的外宽、进深与背墙偏移。
  function fridgeSize(w,h){return {w:Math.min(.925,w-.135),d:Math.min(.746,h-.192),H:1.88};}
  function cabinetWidth(l,kind){return Math.min(l-.14,kind==='wardrobe'?1.85:1.56);}
  function setBack(kind,h,w){
    if (w<h && kind!=='fridge')return 0;
    const d=kind==='fridge'?fridgeSize(1,h).d:kind==='wardrobe' ? .62 : kind==='cabinet' ? .52 : null;
    return d==null?0:Math.min(0,(d-h)*.5+.07);
  }
  function shadowAlong(K,w,d,t=0,z=0){
    if(K.alongX)K.shadow(w,d,t,z);else K.shadow(d,w,z,t);
  }
  // Store the luminous part in the same coordinate frame as the baked vertices.
  const emitters=new WeakMap();
  function emitter(K,x,y,z,col,power,reach,beam=0){
    emitters.set(K.o,{x:K.b.ox+x,y:K.b.oy+y,z:K.b.oz+z,col,power,reach,beam});
  }
  const placeEmitter=(o,template,x,z)=>{
    const a=emitters.get(template),sign=o.flip?-1:1;
    if(a)emitters.set(o,{...a,x:x+sign*a.x,z:z+sign*a.z});
    else emitters.delete(o);
  };
  function lampShade(K,x,y,z){
    emitter(K,x,y+.227,z,0xffbf77,.73,3.8,1.38);
    K.cyl(.096,.017,C.metalD,x,y+.009,z,{fin:'metal'});
    K.cyl(.01,.284,C.metalL,x,y+.157,z,{fin:'metal'});
    K.cyl(.024,.055,C.metalD,x,y+.284,z,{fin:'metal'});
    K.form(FORM3.loft('y',[[.237,.135,.135],[.245,.137,.137],[.392,.081,.081],[.399,.08,.08]],
      18),0xd4af7e,x,y,z,'cloth');
    K.cyl(.127,.005,0xffdba4,x,y+.235,z,{fin:'emit'});
    K.cyl(.079,.006,0xb68246,x,y+.401,z,{fin:'metal'});
  }
  function book(K,t,z,y,w,d,h,color,angle){
    for(const s of [-1,1])K.lbox(w,d,.005,color,t,z,y+(s<0?.0025:h-.0025),{ry:angle,fin:'cloth'});
    K.lbox(w-.006,d-.007,h-.009,0xe3d2b3,t,z,y+h*.5,{ry:angle,fin:'matte'});
  }
  function chair(K,t,off,side){
    K.lmodel(LivingModels.model('ashChair'),t,0,off,1,1,1,side>0?PI:0);
    shadowAlong(K,.64,.56,t,off);
  }
  function mug(K,t,z,h){
    K.lmodel(LivingModels.model('porcelainCup'),t,h,z);
  }
  function roundProfile(K,rows,color,finish='rough',sides=16){
    const b=K.b;
    K.form(FORM3.loft('y',rows.map(([y,r])=>[y,r,r]),sides),color,0,0,0,finish);
    for(let i=1;i<rows.length;i++){
      const lo=rows[i-1],hi=rows[i];
      if(hi[0]<=lo[0])continue;
      CONTACT3.record(b._cur||b.collider,b.ox,b.oz,2*Math.max(lo[1],hi[1]),0,
        lo[0]+b.oy,hi[0]+b.oy,0,true);
    }
  }
  // 木材色差只烘入顶点，楼梯和楼板仍共用原来的木纹批次。
  const stairWood={fin:'wood'},stairMetal={fin:'metal'};
  function stairTimber(K,base,i){
    return dim(base,.95+.017*((K.seed+i*3)%7));
  }

  restModels({C, FURN, PI, cabinetWidth, dim, shadowAlong});
  seatingModels({C, FURN, PI, book, chair, lampShade, mug, shadowAlong});
  decorModels({C, FURN, PI, lampShade, roundProfile});
  kitchenModels({C, FURN, PI, cabinetWidth, emitter, fridgeSize, shadowAlong});
  shopModels({C, FURN, dim});
  bathModels({C, CONTACT3, FURN, PI});
  storageModels({C, FURN, PI, emitter, roundProfile, shadowAlong});
  passagesModels({C, FURN, PI, dim, emitter, stairMetal, stairTimber, stairWood});
  householdModels({C, CONTACT3, FURN, PI, shadowAlong});
  return {FURN,fridgeSize,cabinetWidth,setBack,emitters,placeEmitter};
}
