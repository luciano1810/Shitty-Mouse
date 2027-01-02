// 东港鱼市与木栈桥按同一套材质合批，保留临水步道。
function harbourMarket(kit,waterRects,WATER_Y,addPool){
  const {market:MARKET_APRON}=STREET_SPACE;
  const {batch,addBox,addCyl,addSphere,quad,quadUp,jitter}=kit;
  const front=MARKET_APRON.x1,mid=(MARKET_APRON.y0+MARKET_APRON.y1+1)*.5;
  const wood = batch('wood');
  const iron = batch('iron');
  const solid = batch('solid');
  const glass = batch('glass');
  const glow = batch('glow');
  const crate = batch('crate');
  const awning = batch('awning');
  const sign = batch('sign');
  const wet = batch('wet');
  const tank = batch('tankwater');
  const lampZ = [mid-3, mid+0.05, mid+3.1];
  const rowX = front-0.6;
  const backX = front-1.84;
  const stallW = 1.95;
  const blockers=[];
  function fixture(x,y,z,w,h,d,draw){
    const owner=CITYPARTS.group('dock',draw,'water');
    blockers.push({owner,box:new THREE.Box3().setFromCenterAndSize(
      new THREE.Vector3(x,y,z),new THREE.Vector3(w-.008,h-.008,d-.008))});
  }

  // 水箱、冰台和奇遇共用两种鱼。直接变换共用顶点，保留原索引和每条鱼的独立受损区间。
  const catchOfDay=[0,1].map(i=>{
    const mesh=DistrictModels.marketFish(i);
    StreetModels.detail(mesh,40);
    return mesh.geometry;
  });
  const q=new THREE.Quaternion(),e=new THREE.Euler(),v=new THREE.Vector3();
  const fish=CITYPARTS.wrap('water','buoy',(kind,x,y,z,size,yaw,roll=0)=>{
    const g=catchOfDay[kind],{position,normal,color}=g.attributes;
    q.setFromEuler(e.set(roll,yaw,0,'YXZ'));
    CITYPARTS.mark(solid,solid.p.length);
    const origin=solid.v;
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i).applyQuaternion(q);
      solid.p.push(x+size*v.x,y+size*v.y,z+size*v.z);
      v.fromBufferAttribute(normal,i).applyQuaternion(q);
      solid.n.push(v.x,v.y,v.z);
      solid.c.push(color.getX(i),color.getY(i),color.getZ(i));
      solid.u.push(0,0);
    }
    solid.v+=position.count;
    for(const idx of g.index.array)solid.idx.push(origin+idx);
  });

  /* 湿地面（只铺在 g 地上，保留码头一侧的临水步道） */
  quadUp(wet, front-1.96, mid-8.6, front-0.04, mid+8.6, 0.030,
    [0.82, 0.95, 0.98], [0, 0, 0, 17.2, 1.9, 17.2, 1.9, 0]);

  /* 市场招牌：6.2×1.16 灯箱，双面正向文字（宽高比匹配贴图 1024:192） */
  addBox(iron, front-0.13, 3.20, mid, 0.03, 1.16, 6.20, '#0d2529');
  /* 东面（朝水面） */
  quad(sign, [front-0.095, 3.78, mid-3.1], [front-0.095, 3.78, mid+3.1], [front-0.095, 2.62, mid+3.1], [front-0.095, 2.62, mid-3.1],
    [1, 1, 1], [1, 1, 0, 1, 0, 0, 1, 0]);
  /* 西面（朝陆地街道） */
  quad(sign, [front-0.155, 3.78, mid+3.1], [front-0.155, 3.78, mid-3.1], [front-0.155, 2.62, mid-3.1], [front-0.155, 2.62, mid+3.1],
    [1, 1, 1], [1, 1, 0, 1, 0, 0, 1, 0]);
  addBox(glow, front-0.15, 2.58, mid, 0.05, 0.045, 6.05, '#ffb862');
  addBox(iron, front-0.13, 3.82, mid, 0.10, 0.08, 6.30, '#182a2d');

  for (let i = 0; i < 5; i++) {
    const zc = mid-4.98 + i * 2.15;
    const z0 = zc - stallW / 2, z1 = zc + stallW / 2;
    addBox(wood, rowX - 0.16, 0.94, zc, 0.86, 0.10, stallW, '#6b4a2e');
    addBox(wood, rowX + 0.12, 0.62, zc, 0.10, 0.62, stallW, jitter('#3c5c5c', 0.18, i, 4));
    addBox(wood, rowX - 0.58, 0.58, zc, 0.07, 0.72, stallW, '#4a3a2b');
    /* 箱体柜台：把台面落到地面，不再悬空 */
    fixture(rowX-.14,.45,zc,.62,.90,stallW-.12,()=>{
      addBox(wood, rowX - 0.14, 0.45, zc, 0.62, 0.90, stallW - 0.12, jitter('#54412e', 0.20, i + 5, 3));
    });
    addBox(wood, rowX + 0.12, 0.16, zc, 0.10, 0.32, stallW, '#30494a');
    for (let k = 0; k < 3; k++) {
      addBox(wood, rowX + 0.175, 0.40 + k * 0.17, zc, 0.025, 0.035, stallW - 0.18, '#243536');
    }
    for (let s = -1; s <= 1; s += 2) {
      addBox(iron, rowX - 0.55, 0.30, zc + s * (stallW / 2 - 0.08), 0.05, 0.60, 0.05, '#2b3535');
      addBox(iron, rowX + 0.16, 0.30, zc + s * (stallW / 2 - 0.08), 0.05, 0.60, 0.05, '#2b3535');
    }
    addBox(wood, backX + 0.10, 1.28, zc, 0.42, 0.08, stallW - 0.1, '#6d4c30');
    addBox(wood, backX - 0.06, 0.66, zc, 0.06, 1.28, stallW - 0.1, '#503b28');
    // Mount the painted boards on the rear counter, leaving alternating
    // open bays for views through the stalls. Their trim breaks with them.
    if(i===0||i===2||i===3){
      const x=backX+.125;
      fixture(x,1.829,zc,.075,1.018,1.838,()=>{
        addBox(wood,x,1.829,zc,.075,1.018,1.838,i===3?'#723329':'#163941');
        for(const sign of [-1,1]){
          addBox(solid,x+.04,1.829+sign*.473,zc,.026,.038,1.84,'#e1ae65');
          addBox(solid,x+.04,1.829,zc+sign*.877,.026,.921,.038,'#e1ae65');
        }
        // A cream fish silhouette with a forked tail, eye and gill.
        const paint='#ffe8b1',u=x+.052,y=1.842;
        const point=(z,h)=>[u,y+h,zc+z];
        for(const dir of [-1,1]){
          const face=(...points)=>quad(solid,...(dir>0?points:points.reverse()),paint);
          face(point(-.63,0),point(-.21,.212*dir),point(.12,.173*dir),point(.432,0));
          face(point(.31,0),point(.612,.206*dir),point(.557,.023*dir),point(.487,0));
        }
        addBox(solid,u+.006,y+.034,zc-.371,.008,.056,.053,'#16434a');
        addBox(solid,u+.008,y,zc-.21,.009,.252,.027,'#a85937',.25);
      });
    }
    addBox(solid, rowX - 0.16, 1.03, zc, 0.70, 0.10, stallW - 0.16, '#b8cfd2');
    // Low enamel trays with an uneven bed of chipped ice.
    const rim=['#245a67','#d16132','#20726f','#385074','#1f6965'][i];
    for(const side of [-1,1]){
      addBox(solid,rowX-.16+.36*side,1.058,zc,.032,.081,1.828,rim);
      addBox(solid,rowX-.16,1.058,zc+.9*side,.701,.081,.03,rim);
    }
    for(let j=0;j<44;j++){
      const x=rowX-.16+.305*Math.sin(9.73*j+i),z=zc-.826+1.66*((j*.618+i*.097)%1);
      const r=.028+.021*(.5+.5*Math.cos(j*3+i));
      addBox(solid,x,1.079,z,r,.036,r*1.21,['#d5eff3','#96c7d1','#fff9dd'][j%3],.38,j,.27);
    }
    for(const sign of [-1,1]){
      addBox(solid,rowX+.195,.54,zc+sign*.836,.052,.83,.068,'#a87140');
      addBox(solid,rowX+.198,.545,zc+sign*.809,.06,.072,.154,'#deb063');
    }
    addBox(solid,rowX+.21,.823,zc,.042,.054,1.71,'#cd9250');
    addBox(solid,rowX+.197,.237,zc,.044,.035,1.71,'#639389');
    for (let f = 0; f < 6; f++) {
      const fx = rowX - 0.326 + (f % 2) * 0.332 + .036*Math.sin(i+f*3);
      const fz = zc - stallW / 2 + 0.28 + Math.floor(f / 2) * 0.574;
      if(i===4&&(f===2||f===3))continue; // 留出活鱼水箱的底座
      const size=.91+.052*((i+f*2)%4),side=f%2?1:-1;
      const yaw=(f%3===1?-1:1)*Math.PI*.5+.13*Math.sin(2*i+5*f);
      fish((i+(f>>1))%3===1?1:0,fx,1.08+size*.059,fz+(i===4&&f<2?-.03:.04),size,yaw,side*Math.PI*.5);
    }
    for (let f = 0; f < 3; f++) {
      const t=zc-.55+f*.55;
      addBox(solid,rowX+.228,1.034,t,.016,.116,.217,'#f6e6bf');
      addBox(solid,rowX+.238,1.064,t,.006,.022,.217,['#b83e29','#245469','#427a70'][f]);
      for(let a=0;a<3;a++)addBox(solid,rowX+.24,1.013,t-.048+a*.049,.004,.032,.023,'#564635');

    }
    const ay0 = 2.56, ay1 = 2.24;
    // Match the UVs over the fold. Leave an open sightline below the valance.
    const u0=i===1||i===2?.5:0,edge=rowX+.30;
    quad(awning,[backX-.06,ay0,z0-.04],[backX-.06,ay0,z1+.04],
      [edge,ay1,z1+.04],[edge,ay1,z0-.04],[1,1,1],
      [u0+.002,0,u0+.498,0,u0+.498,.86,u0+.002,.86]);
    for(let j=0;j<16;j++){
      const point=n=>[edge+.01*(n%2),ay1-.143-.037*(n%2),z0-.04+(stallW+.08)*n/16];
      const l=point(j),r=point(j+1),a=u0+.002+.496*j/16,b=a+.496/16;
      quad(awning,[edge,ay1,l[2]],[edge,ay1,r[2]],r,l,[.87,.86,.79],[a,.86,b,.86,b,1,a,1]);
    }
    for (let s = -1; s <= 1; s += 2) {
      addCyl(iron, rowX + 0.28, 0.98, zc + s * (stallW / 2 + 0.01), 0.032, 0.028, 1.28, 6, '#2b3535');
    }
    for (let b = 0; b < 4; b++) {
      addSphere(glow, rowX + 0.05, ay1 - 0.09, z0 + 0.25 + b * 0.48, 0.032, 0.032, 0.032, 6, 4, '#ffc87e');
    }
    /* 串灯电线：把灯泡挂在棚下，不悬空 */
    addBox(iron, rowX + 0.05, ay1 - 0.04, zc, 0.018, 0.018, stallW - 0.12, '#1c2829');
    addBox(crate, backX + 0.28, 0.22, zc - stallW / 2 + 0.25, 0.44, 0.40, 0.42, jitter('#a9845f', 0.2, i, 7), 0, 0.2, 0, 0.8);
    addBox(crate, backX + 0.28, 0.22, zc + stallW / 2 - 0.25, 0.40, 0.36, 0.40, jitter('#a9845f', 0.2, i + 1, 7), 0, -0.3, 0, 0.8);
    addBox(solid, rowX - 0.62, 1.12, zc + stallW / 2 - 0.18, 0.18, 0.26, 0.18, '#3d4646');
    if (i === 4) {
      /* 台面上的小玻璃水箱：活鱼展示 */
      addCyl(glass, rowX - 0.22, 1.00, zc - 0.30, 0.22, 0.22, 0.36, 10, '#9fdfe4');
      addCyl(tank, rowX - 0.22, 1.02, zc - 0.30, 0.19, 0.19, 0.31, 10, '#2c7f89');
      addCyl(iron, rowX - 0.22, 1.35, zc - 0.30, 0.225, 0.225, 0.035, 10, '#3b4b4c');
      addCyl(solid, rowX - 0.22, 1.34, zc - 0.30, 0.20, 0.20, 0.02, 10, '#2b7c84');
      for (let f = 0; f < 2; f++) {
        fish(f,rowX-.269+f*.098,1.144+f*.105,zc-.3,.61,f?-1.08:1.26);
      }
      for (let b = 0; b < 3; b++) {
        addSphere(solid, rowX - 0.26 + b * 0.04, 1.10 + b * 0.06, zc - 0.30 + b * 0.05, 0.012, 0.012, 0.012, 5, 3, '#c8f0f2');
      }
    }
  }

  const freezers = [mid-7.95,mid+7.95];
  for (let i = 0; i < freezers.length; i++) {
    const z = freezers[i];
    addBox(solid, front-1.45, 0.46, z, 0.92, 0.82, 1.18, '#cfd8d8');
    addBox(iron, front-1.45, 0.88, z, 0.98, 0.08, 1.24, '#9aa6a5');
    addBox(glass, front-1.45, 0.935, z, 0.78, 0.025, 1.02, '#9fdbe2');
    addBox(glow, front-1.45, 0.60, z + 0.60, 0.55, 0.10, 0.02, '#9fe8ef');
    addBox(solid, front-1.88, 0.62, z, 0.06, 0.40, 0.06, '#7d8b8b');
  }
  addBox(iron, front-1.45, 0.30, mid-6.22, 0.92, 0.30, 0.92, '#33484a');
  addCyl(glass, front-1.45, 0.42, mid-6.22, 0.38, 0.38, 0.66, 12, '#9fdfe4');
  addCyl(tank, front-1.45, 0.44, mid-6.22, 0.345, 0.345, 0.60, 12, '#2c7f89');
  addCyl(iron, front-1.45, 1.06, mid-6.22, 0.39, 0.39, 0.035, 12, '#3b4b4c');
  addCyl(solid, front-1.45, 0.98, mid-6.22, 0.36, 0.36, 0.02, 12, '#2b7c84');
  addCyl(solid, front-1.45, 1.00, mid-6.22, 0.10, 0.10, 0.03, 8, '#71c9cf');
  for (let f = 0; f < 3; f++) {
    fish(f%2,front-1.51+f*.079,.614+f*.125,mid-6.292+f*.066,.84+.079*f,[-1.22,1.4,-1.87][f]);
  }
  for (let s = 0; s < 2; s++) {
    const z = s ? mid+6.95 : mid-6.95;
    addCyl(iron, front-1.8, 0, z, 0.055, 0.045, 3.30, 7, '#253435');
    addBox(iron, front-1.8, 3.34, z, 0.10, 0.06, 0.10, '#1c2829');
  }
  addBox(iron, front-1.8, 3.28, mid, .084, .094, 13.9, '#1c2829');
  for(const z of [mid-2.65,mid+2.65]){
    addBox(iron,front-.97,3.28,z,1.68,.09,.085,'#1c2829');
  }
  for (let i = 0; i < lampZ.length; i++) {
    const z = lampZ[i];
    /* 吊灯挂在招牌下框，灯罩低于棚沿，行人/水面一侧能看到 */
    addBox(iron, front-0.14, 2.47, z, 0.018, 0.30, 0.018, '#1c2829');
    addCyl(solid, front-0.14, 2.10, z, 0.26, 0.09, 0.22, 10, '#2b3e3e');
    addSphere(glow, front-0.14, 2.06, z, 0.068, 0.068, 0.068, 9, 6, '#ffc47a');
    addPool(front-0.38, 0.036, z, 3.6, [0.84, 0.53, 0.20]);
    addPool(waterRects[2].x0+.1, WATER_Y + 0.026, z, 4.4, [0.92, 0.40, 0.05]);
  }
  for (let i = 0; i < 4; i++) {
    addBox(crate, front-1.5, .35 + (i % 2) * .63, mid+5.35 + (i>>1)*.84, 0.62, 0.62, 0.62,
      jitter('#b18b64', 0.24, i, 11), 0, i * 0.25, 0, 0.7);
  }
  return (camera,view)=>{
    if(!camera?.isPerspectiveCamera)return;
    const p=camera.position;
    if(Math.abs(p.x-front)>23||Math.abs(p.z-mid)>29||p.y>8)return;
    for(const {owner,box} of blockers)
      if(!owner.broken&&!box.containsPoint(p)&&view.intersectsBox(box))VISIBILITY3.detailWall(box);
  };
}
