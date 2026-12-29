// 普通幕墙、斜向航站楼和弧形商场共用一个近景三角片批次。
// 每片只在损伤或可见范围变化时更新，玻璃表面和断口均按原来的切线排布。
function glassFractures(parent){
  const wedge=MeshKit.geometry({
    position:[0,0,0, 1,0,0, 0,1,0],
    normal:[0,0,1, 0,0,1, 0,0,1]
  });
  const batch=new THREE.InstancedMesh(wedge,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}),1536);
  batch.name='wreck:glass-edges';
  batch.frustumCulled=false;
  batch.count=0;
  batch.visible=false;
  parent.add(batch);
  const matrix=new THREE.Matrix4(),color=new THREE.Color();
  function pane(h,inside,frame,close){
    if(batch.count>=batch.instanceMatrix.count)return;
    const {cx,cz,nx,nz,base,glassTop:top}=h;
    const dx=h.dx??nz,dz=h.dz??nx,half=(h.w??1)*.5-.024;
    const {leanX=0,leanZ=0}=h;
    const side=inside?-1:1;
    const seed=Math.floor(cx*713+cz*1291+h.lv*1753);
    const sample=i=>hash(seed,i);
    function triangle(u,y,bu,by,cu,cy,tint,offset){
      if(batch.count>=batch.instanceMatrix.count)return;
      // 基向量分别是沿片宽度和高度的两条边；保持法向量为单位长度。
      const det=(bu-u)*(cy-y)-(cu-u)*(by-y);
      if(Math.abs(det)<.000001)return;
      matrix.set(
        dx*(bu-u)+leanX*(by-y), dx*(cu-u)+leanX*(cy-y), nx, cx+u*dx+offset*nx+leanX*y,
        by-y,      cy-y,      0,  base+y,
        dz*(bu-u)+leanZ*(by-y), dz*(cu-u)+leanZ*(cy-y), nz, cz+u*dz+offset*nz+leanZ*y,
        0,         0,         0,  1
      );
      if(frame)matrix.premultiply(frame);
      batch.setMatrixAt(batch.count,matrix);
      batch.setColorAt(batch.count++,color.setHex(tint));
    }
    // 从框边向内的断口留出整扇通路。近处才画断面反光。
    const count=Math.ceil(half*6);
    for(const k of [-1,1]){
      const y=h.leanX!=null?(k>0?0:top+.033):(k>0?.069:top-.012);
      for(let i=0;i<count;i++){
        const a=half*(i*2/count-1),b=a+2*half/count;
        const q=sample(13+i+k*29);
        const u=a+(b-a)*(.23+.55*q),v=y+k*(.032+q*q*(k>0?.076:.21));
        triangle(a,y,b,y,u,v,q<.34?0x4b7886:0x73aeb9,.002);
        if(close)triangle(a,y,a+(b-a)*.12,y,u,v,0xc8edf0,side*.006);
      }
    }
  }
  function finish(){
    batch.visible=!!batch.count;
    if(!batch.count)return;
    batch.instanceMatrix.needsUpdate=true;
    batch.instanceColor.needsUpdate=true;
  }
  return {pane,finish,clear(){batch.count=0;batch.visible=false;}};
}
