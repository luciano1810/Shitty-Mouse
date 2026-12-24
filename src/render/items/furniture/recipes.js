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
    const h=.45;
    K.lbox(.46,.445,.039,C.wood,t,off,h-.019);
    K.lbox(.432,.402,.041,0x92715b,t,off-.013*side,h+.014,{soft:true});
    for(const s of [-1,1]){
      K.lbox(.039,.039,.425,C.woodD,t+s*.183,off-side*.179,.2125);
      K.lbox(.041,.041,.859,C.woodD,t+s*.183,off+side*.188,.43);
      K.lbox(.029,.374,.061,C.wood,t+s*.182,off,.403);
    }
    for(const u of [-.1,0,.1])K.lbox(.033,.024,.281,C.wood,t+u,off+side*.191,.642);
    K.lbox(.456,.05,.106,C.woodL,t,off+side*.194,.828);
    shadowAlong(K,.64,.56,t,off);
  }
  function mug(K,t,z,h){
    const x=K.alongX?t:z,a=K.alongX?z:t;
    const cup=FORM3.loft('y',[[0,.037,.037],[.009,.046,.046],[.102,.049,.049],
      [.106,.047,.047],[.103,.043,.043],[.011,.042,.042]],16);
    K.form(cup,C.cream,x,h,a,'gloss');
    K.cyl(.043,.003,0x452617,x,h+.088,a,{fin:'gloss'});
    const arc=[new THREE.Vector3(.042,.088,0),new THREE.Vector3(.068,.087,0),
      new THREE.Vector3(.076,.071,0),new THREE.Vector3(.073,.048,0),new THREE.Vector3(.046,.025,0)];
    K.form(FORM3.tube(arc,.007,7),C.cream,x,h,a,'gloss');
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
  function shelfSlots(L){
    const n=Math.max(3,Math.min(18,Math.floor((L-.08)/.244)));
    return {n,slot:Math.floor(n*.36),at:i=>(i+.5-n/2)*(L-.112)/n};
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
  shopModels({C, FURN, dim, shelfSlots});
  bathModels({C, CONTACT3, FURN, PI});
  storageModels({C, FURN, PI, emitter, roundProfile, shadowAlong});
  passagesModels({C, FURN, PI, dim, emitter, stairMetal, stairTimber, stairWood});
  householdModels({C, CONTACT3, FURN, PI, shadowAlong});
  return {FURN,fridgeSize,cabinetWidth,setBack,shelfSlots,emitters,placeEmitter};
}
