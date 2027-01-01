// A wind-swept beach and an irregular grassy rise. The same elevation
// function places the terrain, trees, cats and the player on the slope.
function islandModel(root){
  const {Kit,branch,PI}=TIDE_KIT;
  const {offshore:hub,hillY}=TIDE_SITE;
  const island=branch(root,'外海'),k=new Kit(island,32);
  const grove=branch(island,'coast:grove'),pines=[];
  const rand=i=>{const v=Math.sin(912.617*i+63.274)*17824;return v-Math.floor(v);};
  const rough=CITY3D.landforms.find(l=>l.id==='cat-island').points.slice(0,-2),rim=[];
  for(let i=0;i<rough.length;i++){
    const [x,z]=rough[i],[u,v]=rough[(i+1)%rough.length],n=Math.ceil(Math.hypot(u-x,v-z)/1.54);
    for(let j=0;j<n;j++)rim.push([x+(u-x)*j/n,z+(v-z)*j/n]);
  }
  function beach(size,y,color){
    const shape=new THREE.Shape(rim.map(([x,z])=>new THREE.Vector2(hub.x+(x-hub.x)*size,-hub.z-(z-hub.z)*size)));
    const geo=new THREE.ShapeGeometry(shape);
    geo.rotateX(-PI/2);k.piece(geo,new THREE.Matrix4().makeTranslation(0,y,0),color,'matte');
  }
  // One sloping section from the grass through the swash zone to the sea
  // bed. Close the sand underneath the first plank of the jetty.
  beach(.905,.026,0x7ba950);
  // 一条连续剖面跨过草边、干沙、湿带和水下。相邻带复用顶点和法线，
  // 湿痕随同一条断面插值，不再用五个单色平面拼出规则的同心线。
  const profile=[
    [.905,.026,0x7ba950,0],[.918,.029,0xa4a95d,0],[.931,.03,0xdfc990,0],
    [.963,.031,0xe4ca97,.02],[.977,.029,0xdac08f,.19],[.989,.022,0xc7a771,.64],
    [1,.015,0xbb9b6c,1],[1.04,-.14,0x887d63,1]
  ];
  const shades=profile.map(([,,hex])=>{
    const c=new THREE.Color(hex);
    if(THREE.ColorManagement.legacyMode)c.convertSRGBToLinear();
    return c;
  });
  const shore=[],tint=[],uv=[],faces=[],stride=profile.length;
  const nodes=rim.map(([x,z],i)=>{
    const u=x-hub.x,v=z-hub.z;
    const drift=.0048*Math.sin(u*.655+v*.57)+.003*Math.sin(u*2.563-v*.715);
    const scales=profile.map(([s,y,,wet],j)=>{
      const t=(j===0||s>=1)?s:s+drift;
      const tone=shades[j],factor=j===0?1:.96+.079*rand(i*stride+j)+.034*Math.sin(u*.59+v*.21);
      shore.push(hub.x+u*t,y,hub.z+v*t);
      tint.push(tone.r*factor,tone.g*factor,tone.b*factor);
      uv.push(SURFACE3.codes.matte,waterfrontMaterials.shore.sand-wet);
      if(j){
        const a=i*stride+j,b=(i+1)%rim.length*stride+j;
        faces.push(a-1,b-1,a,a,b-1,b);
      }
      return t;
    });
    return {x:hub.x,z:hub.z,nx:u,nz:v,scales,wash:.92+.27*Math.sin(.72*u+v*.46)+.13*Math.sin(v*3.17-u)};
  });
  const bed=MeshKit.geometry({position:shore,color:tint,uv,index:faces,box:true});
  bed.computeVertexNormals();
  const bank=new THREE.Mesh(bed,waterfrontMaterials(CITY3D).bank);
  bank.name='coast:sand';bank.receiveShadow=true;bank.matrixAutoUpdate=false;
  island.add(bank);
  // 岩块和沙砾按各自落点取样。海岛边缘由曲线构成，格子中心的
  // 归属在浅滩会偏离真实地面半格，不能用它决定小石子落脚高度。
  function bedHeight(x,z){
    const hill=hillY(x,z);
    if(hill>.03001)return hill;
    const u=x-hub.x,v=z-hub.z;
    for(let i=0;i<nodes.length;i++){
      const a=nodes[i],b=nodes[(i+1)%nodes.length];
      const left=u*b.nz-v*b.nx,right=v*a.nx-u*a.nz;
      if(left<0||right<0)continue;
      const cross=a.nx*b.nz-a.nz*b.nx;
      if(cross<1e-8)continue;
      // 按 faces 中的同一条对角线作重心插值。
      let inner=left/a.scales[0]+right/b.scales[0];
      if(inner<=cross)return profile[0][1];
      for(let j=1;j<stride;j++){
        const outer=left/a.scales[j]+right/b.scales[j];
        if(outer<=cross){
          const [a0,a1,b0,b1]=[a.scales[j-1],a.scales[j],b.scales[j-1],b.scales[j]];
          const t=left/a1+right/b0<=cross
            ?(inner-cross)*a0/(cross*(a1-a0))
            :1-(cross-outer)*b1/(cross*(b1-b0));
          return profile[j-1][1]+(profile[j][1]-profile[j-1][1])*t;
        }
        inner=outer;
      }
      return null;
    }
    return null;
  }
  const wash=waterfrontMaterials.swash(CITY3D,island);
  const surge=[[1.016,.006,0],[1.004,.013,.016],[.997,.012,.028],[.969,.009,0]];
  for(let i=0;i<rim.length;i++){
    const [x,z]=rim[i],u=x-hub.x,v=z-hub.z;
    if(z>130&&Math.abs(u)<5.3)continue;
    wash.add(nodes[i],nodes[(i+1)%rim.length],surge);
    if(rand(i+844)<.4)continue;
    const scale=.901+rand(i+211)*.015;
    const a=hub.x+u*scale,b=hub.z+v*scale;
    const lift=hillY(a,b);
    for(let j=0;j<5;j++){
      const angle=j*2.41+rand(i+12)*6.24,s=Math.sin(angle),c=Math.cos(angle),height=.114+rand(i*12+j)*.185;
      const m=a+s*.112,n=b+c*.112;
      k.panel([[m-.021*c,lift-.014,n+.021*s],[m+.083*s,lift+height,n+.083*c],
        [m+.025*c,lift-.014,n-.025*s]],[s,0,c],.006,j%2?0x809045:0x9fa854,'foliage');
    }
  }
  wash.finish();
  const range=47,n=range*2+1,pts=[],indices=[],colors=[];
  const high=new THREE.Color(0x879c3f).convertSRGBToLinear(),low=new THREE.Color(0x7ba950).convertSRGBToLinear();
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=hub.x+i-range,z=hub.z+j-range;
    const y=hillY(x,z);
    pts.push(x,y,z);
    const mix=Math.max(0,Math.min(1,(y-.03)/12));
    const col=low.clone().lerp(high,mix).multiplyScalar(1+Math.min(1,(y-.03)*2)*(-.07+.07*Math.sin(x*.54+z*.23)+.065*rand(i+n*j)));
    // A sheltered hollow retains cooler vegetation. Use the same hill as
    // the collision surface, so the shading follows the actual ridgelines.
    const bowl=(hillY(x-2,z)+hillY(x+2,z)+hillY(x,z-2)+hillY(x,z+2))*.25-y;
    const valley=Math.max(0,Math.min(1,bowl*1.6))*Math.min(1,mix*12);
    colors.push(col.r*(1-.28*valley),col.g*(1-.125*valley),col.b*(1+.16*valley));
    if(!i||!j)continue;
    const v=i+n*j;
    if([v,v-1,v-n,v-n-1].some(u=>pts[3*u+1]>.03001))indices.push(v-n-1,v-1,v,v-n-1,v,v-n);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  k.piece(geo,new THREE.Matrix4(),0xffffff,'matte');
  // The architectural stone finish projects mortar courses at fixed heights.
  // Beach rocks carry their own grain and damp gradient on an unjointed surface.
  const rocks=[0x646f6a,0x888773,0x939589,0xa99a7e];
  const stones=new Kit(branch(island,'coast:boulders'),32);
  function boulder(x,z,w,h,d,i,embed,tide=false){
    const floor=bedHeight(x,z);
    if(floor==null)return;
    const yaw=rand(i)*PI,stone=waterfrontEdges.stone(i);
    const m=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(.15,yaw,.3*rand(i+8)));
    m.scale(new THREE.Vector3(w,h,d)).setPosition(x,floor-embed,z);
    stones.piece(w<.55?stone.lods[1].geometry:stone,m,rocks[i%4],'matte');
    if(!tide||h<.96)return;
    // Stagger partially buried fragments along the exposed toe, leaving
    // the landward side and the ferry approach unobstructed.
    const outward=Math.atan2(z-hub.z,x-hub.x)+.96*(rand(i+32)-.5);
    const n=1+i%3;
    for(let j=0;j<n;j++){
      const seed=17*i+j;
      const angle=outward+(j-(n-1)*.5)*(.48+.41*rand(seed+1));
      const r=(.44+.119*rand(seed+2))/Math.hypot(Math.cos(yaw+angle)/w,Math.sin(yaw+angle)/d);
      const a=x+r*Math.cos(angle),b=z+r*Math.sin(angle);
      const size=(.18+.195*rand(seed+3))*Math.min(2.45,h);
      const base=bedHeight(a,b);
      if(base==null)continue;
      const foot=TIDE_KIT.frame(a,base-.042,b,angle+.9*rand(seed+4),.14,-.18);
      foot.scale(new THREE.Vector3(size*1.34,.22+size*.58,size));
      stones.piece(waterfrontEdges.stone(seed).lods[1].geometry,foot,rocks[(i+j)%4],'matte');
    }
  }
  function pine(x,y,z,h,i){
    // 树根、朝向、树高和迎风倾斜沿用原种子。局部高度 .77 处仍对应
    // 原主干的顶点。倾斜写进实例变换，树干和叶簇共用同一份变换。
    const c=Math.cos(i)*h,s=Math.sin(i)*h;
    pines.push(new THREE.Matrix4().set(
      c,rand(i)*.83/.77,s,x,
      0,h,0,y,
      -s,.19/.77,c,z,
      0,0,0,1
    ));
  }
  function pineLevel(level){
    // 原来按材质和各自中心分格，树冠可能先于主干上传。每档烘焙一棵
    // 完整树，用混合材质编号保留枝干与松针的表面差异。
    const parts=[],bark=0x634637,leaves=[0x21584b,0x2e6a52,0x327b59,0x539056];
    function limb(base,tip,r0,r1,sides){
      RIG.addSeg(parts,base,tip,r0,r1,bark,sides);
      parts[parts.length-1].finish=SURFACE3.codes.wood;
    }
    limb({x:0,y:-.18,z:0},{x:0,y:.77,z:0},.043,.029,level?6:10);
    for(let a=0;a<leaves.length;a++){
      const dir=a*2.39,r=a===3?.01:.15-.018*a;
      const x=Math.sin(dir)*r,y=.55+.108*a,z=Math.cos(dir)*r;
      if(level<2)limb({x:0,y:y-.17,z:0},{x,y,z},.017,.009,6);
      const g=leafyCrown.lod(a%3).lods[level].geometry;
      const color=level?RIG.shadeHex(leaves[a],.91):leaves[a];
      RIG.addPart(parts,g,color,x,y,z,0,dir,0,.278,.165,.242);
      parts[parts.length-1].finish=SURFACE3.codes.foliage;
    }
    return RIG.bake(parts);
  }
  // Avoid the open patch between the foot of the hill and the timber pier.
  for(let i=1;i<=485;i++){
    const x=hub.x-65+rand(i*7)*131,z=12+rand(i*7+1)*127;
    const u=x-hub.x;
    if(CITY3D.landAt(x,z)?.id!=='cat-island'||Math.abs(u)<4.3&&z>132)continue;
    const d=CITY3D.shoreDistance[Math.floor(z)*CITY3D.COLS+Math.floor(x)],y=hillY(x,z);
    const v=rand(i*7+2);
    if(d<5){
      if(z<128||Math.abs(u)>14)boulder(x,z,1+v*3,(.63+v*2.1)*(.83+.27*rand(i+418)),
        1.5+1.43*v+.5*rand(i+111),i,.12,true);
      continue;
    }
    if(z>106&&Math.abs(u)<17)continue;
    if(i%5===0 && d>7){
      pine(x,y,z,3.1+v*4.5,i);
    }else if(i%3===1){
      const w=(y>4?3.25:1.42)*(1+v);
      boulder(x,z,w,w*(.5+.54*rand(i*7+4)),w*1.18,i,.035);
      boulder(x+w*.38,z+w*.35,.74*w,w*.55,.81*w,i+1,.25);
    }else{
      for(let j=0;j<3;j++){
        const a=x+.55*Math.sin(j*2),b=z+.56*Math.cos(j*2),scale=.74+v;
        const ground=hillY(a,b),yaw=i*.866+j*2.38;
        k.piece(leafyCrown((i+j)%3),TIDE_KIT.frame(a,ground+.264*scale,b,yaw).scale(
          new THREE.Vector3(.562*scale,.417*scale,.498*scale)),[0x54883f,0x74a643,0x395f39][j],'foliage');
      }
    }
  }
  for(let i=0;i<395;i++){
    const x=hub.x-32+rand(i*11+8)*64,z=98+rand(i*11+2)*38;
    if(CITY3D.landAt(x,z)?.id!=='cat-island'||Math.abs(x-hub.x)<3&&z>125)continue;
    const y=hillY(x,z),beachEdge=z>129||Math.abs(x-hub.x)>23;
    if(beachEdge){
      boulder(x,z,.15+rand(i)*.32,.11,.24,i,-.004);
      continue;
    }
    const h=(.24+.55*rand(i+12))*(z<117||Math.abs(x-hub.x)>11?1:.4);
    for(let j=0;j<5;j++){
      const a=j*2.37+i*.71;
      const u=Math.sin(a)*h*.5,v=Math.cos(a)*h*.4;
      const tip=[x+u+.13*h,y+h*(.73+.32*rand(i+j)),z+v];
      k.panel([[x+u*.35-.04,y-.06,z+v*.35],tip,[x+u*.35+.047,y-.04,z+v*.35]],[0,0,1],.012,
        j%3===0?0xadc851:0x568e35,'matte');
      if(j===2&&i%5===0)k.ellipse(tip[0],tip[1],tip[2],.13,.095,.13,i%2?0xf7b836:0xfff3ca);
    }
  }
  // 沿弧长布置零散的冲积砾石，给曲线加密过的岬角与长直滩相同密度。
  // 使用远档岩块直接并入已有分区，不为每颗石子创建独立对象或碰撞。
  let along=0,next=3.2;
  for(let i=0;i<nodes.length;i++){
    const a=nodes[i],b=nodes[(i+1)%nodes.length];
    along+=Math.hypot(b.nx-a.nx,b.nz-a.nz);
    if(along<next)continue;
    next=along+4.2+rand(671+i)*8;
    if(a.nz>47&&Math.abs(a.nx)<9)continue;
    const band=.952+.042*rand(i+234),count=2+Math.floor(3*rand(914+i));
    for(let j=0;j<count;j++){
      const seed=2087+7*i+j,size=(.083+rand(seed+51)*.142)/(1+j*.27);
      const x=hub.x+a.nx*band+.52*(rand(seed+31)-.5);
      const z=hub.z+a.nz*band+.43*(rand(seed+63)-.5);
      boulder(x,z,size,size*.48,size*(.52+.37*rand(seed+17)),seed,.004);
    }
  }
  // 潮痕按顶点到海岸的距离和实际海拔着色，山上的岩石沿用同一网格
  // 和材质，不从自己的模型中心算一圈“水线”。
  stones.finish();
  for(const mesh of stones.root.children){
    const {position:p,uv:channels}=mesh.geometry.attributes;
    for(let j=0;j<p.count;j++){
      const index=Math.floor(p.getZ(j))*CITY3D.COLS+Math.floor(p.getX(j));
      const d=CITY3D.shoreDistance[index];
      const extent=Math.max(0,Math.min(1,(4-d)/3));
      channels.setY(j,waterfrontMaterials.shore.rock-extent);
    }
  }
  if(pines.length){
    const levels=[190,61,0].map((pixels,i)=>({pixels,geometry:pineLevel(i)}));
    const tree=levels[0].geometry;
    tree.lods=levels;
    // 低档冠幅和实例横向倾斜都包含在同一棵树的裁剪球内。
    const sphere=tree.boundingSphere;
    for(const {geometry:g} of levels){
      const b=g.boundingSphere;
      sphere.radius=Math.max(sphere.radius,sphere.center.distanceTo(b.center)+b.radius);
    }
    sphere.radius*=1.14;
    const finish=SURFACE3.apply(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.84}),'mixedProp');
    const trees=new THREE.InstancedMesh(tree,finish,pines.length);
    trees.name='coast:pine';trees.castShadow=true;trees.receiveShadow=true;
    trees.matrixAutoUpdate=false;
    for(let i=0;i<pines.length;i++)trees.setMatrixAt(i,pines[i]);
    trees.instanceMatrix.needsUpdate=true;
    grove.add(trees);
  }
  k.finish();
  return close=>{island.visible=close(hub.x,hub.z,427);};
}
