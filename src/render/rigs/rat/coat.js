// 近景模型与原配方共用关节位置和绒毛。触地点、尾根和五官仍由原骨架控制。
const RatCoat=(()=>{
  const {clamp}=RIG;
  // 蓝灰头巾花枝鼠：柔润蓝灰头巾披肩 + 奶白圆滚身躯，鼻吻浅银绒毛、粉嫩花瓣耳与小粉爪。
  const hoodHex='#5f6878',deepHex='#485161',whiteHex='#eaecef';
  const rgb=c=>RIG.colorOf(c).toArray();
  const hoodCol=rgb(hoodHex),hoodDeep=rgb(deepHex),light=rgb(whiteHex);
  const bellyTint=rgb('#cfd4dc');
  const sat=v=>clamp(v,0,1);
  const tint=(a,b,w,k=1)=>a.map((v,i)=>(v+(b[i]-v)*sat(w))*k);

  function mount(pose,headPivot){
    const bodyMesh=FancyRatModels.mesh('hoodedCoat'),headMesh=FancyRatModels.mesh('blueMask');
    bodyMesh.name='rat:coat';
    headMesh.name='rat:face';
    SURFACE3.coat(bodyMesh,.0034,3400);
    SURFACE3.coat(headMesh,.0028,2200);
    pose.add(bodyMesh,headPivot);
    headPivot.add(headMesh);
    return bodyMesh;
  }
  return {mount,sat,tint,rgb,whiteHex,hoodCol,hoodDeep,light,bellyTint};
})();
