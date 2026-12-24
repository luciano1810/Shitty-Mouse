// A wind-swept beach and an irregular grassy rise. The same elevation
// function places the terrain, trees, cats and the player on the slope.
function islandModel(root){
  const {Kit,branch,PI}=TIDE_KIT;
  const {offshore:hub,hillY}=TIDE_SITE;
  const island=branch(root,'外海'),k=new Kit(island,32);
  const rand=i=>{const v=Math.sin(912.617*i+63.274)*17824;return v-Math.floor(v);};
  const rim=CITY3D.landforms.find(l=>l.id==='cat-island').points.slice(0,-2);
  function beach(size,y,color){
    const shape=new THREE.Shape(rim.map(([x,z])=>new THREE.Vector2(hub.x+(x-hub.x)*size,-hub.z-(z-hub.z)*size)));
    const geo=new THREE.ShapeGeometry(shape);
    geo.rotateX(-PI/2);k.piece(geo,new THREE.Matrix4().makeTranslation(0,y,0),color);
  }
  // One sloping section from the grass through the swash zone to the sea
  // bed. Close the sand underneath the first plank of the jetty.
  beach(.905,.026,0x7ba950);
  function strand(inner,outer,color){
    const positions=[],faces=[];
    for(let i=0;i<=rim.length;i++){
      const p=rim[i%rim.length],x=p[0]-hub.x,z=p[1]-hub.z;
      for(const [scale,y] of [inner,outer])
        positions.push(hub.x+x*scale,y,hub.z+z*scale);
      if(i){const j=2*i;faces.push(j-2,j,j-1,j-1,j,j+1);}
    }
    const strip=new THREE.BufferGeometry();
    strip.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    strip.setIndex(faces);strip.computeVertexNormals();
    k.piece(strip,new THREE.Matrix4(),color);
  }
  const grass=[.905,.026],dry=[.972,.031],wet=[1,.015];
  strand(grass,dry,0xe1c994);
  strand(dry,wet,0xc7a570);
  strand(wet,[1.04,-.14],0x998469);
  const range=47,n=range*2+1,pts=[],indices=[],colors=[];
  const high=new THREE.Color(0x879c3f).convertSRGBToLinear(),low=new THREE.Color(0x7ba950).convertSRGBToLinear();
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=hub.x+i-range,z=hub.z+j-range;
    const y=hillY(x,z);
    pts.push(x,y,z);
    const mix=Math.max(0,Math.min(1,(y-.03)/12));
    const col=low.clone().lerp(high,mix).multiplyScalar(1+Math.min(1,(y-.03)*2)*(-.07+.07*Math.sin(x*.54+z*.23)+.065*rand(i+n*j)));
    colors.push(col.r,col.g,col.b);
    if(!i||!j)continue;
    const v=i+n*j;
    if([v,v-1,v-n,v-n-1].some(u=>pts[3*u+1]>.03001))indices.push(v-n-1,v-1,v,v-n-1,v,v-n);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  k.piece(geo,new THREE.Matrix4(),0xffffff);
  const stone=new THREE.DodecahedronGeometry(.5,0);
  const rocks=[0x646f6a,0x888773,0x939589,0xa99a7e];
  function boulder(x,y,z,w,h,d,i){
    const m=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(.15,rand(i)*PI,.3*rand(i+8)));
    m.scale(new THREE.Vector3(w,h,d)).setPosition(x,y,z);
    k.piece(stone,m,rocks[i%4]);
  }
  function pine(x,y,z,h,i){
    const lean=rand(i)*.83;
    const trunk=0x634637;
    k.beam([x,y-.6,z],[x+lean,y+h*.77,z+.19],h*.037,trunk,'wood');
    for(let a=0;a<4;a++){
      const dir=a*2.39+i,r=a===3?.05:h*(.15-.018*a);
      const u=x+lean+Math.sin(dir)*r,v=z+Math.cos(dir)*r;
      const tip=y+h*(.55+.108*a);
      k.beam([x+lean*.68,tip-.17*h,z],[u,tip,v],.015*h,trunk,'wood');
      const color=[0x21584b,0x2e6a52,0x327b59,0x539056][a];
      k.ellipse(u,tip,v,h*.54,h*.29,h*.47,color,'matte',dir);
      k.ellipse(u+.043*h,tip+h*.066,v-.01*h,h*.42,h*.23,h*.34,color,'matte',dir);
    }
  }
  // Avoid the open patch between the foot of the hill and the timber pier.
  for(let i=1;i<=485;i++){
    const x=hub.x-65+rand(i*7)*131,z=12+rand(i*7+1)*127;
    const u=x-hub.x;
    if(CITY3D.landAt(x,z)?.id!=='cat-island'||Math.abs(u)<4.3&&z>132)continue;
    const d=CITY3D.shoreDistance[Math.floor(z)*CITY3D.COLS+Math.floor(x)],y=hillY(x,z);
    const v=rand(i*7+2);
    if(d<5){
      if(z<128||Math.abs(u)>14)boulder(x,y-.12,z,1+v*3,.63+v*2.1,1.7+v*1.6,i);
      continue;
    }
    if(z>106&&Math.abs(u)<17)continue;
    if(i%5===0 && d>7){
      pine(x,y,z,3.1+v*4.5,i);
    }else if(i%3===1){
      const w=(y>4?3.25:1.42)*(1+v);
      boulder(x,y,z,w,w*(.5+.54*rand(i*7+4)),w*1.18,i);
      boulder(x+w*.38,y-.25,z+w*.35,.74*w,w*.55,.81*w,i+1);
    }else{
      for(let j=0;j<3;j++){
        const a=x+.55*Math.sin(j*2),b=z+.56*Math.cos(j*2),scale=.74+v;
        k.ellipse(a,hillY(a,b)+.18,b,1.2*scale,.88*scale,1.13*scale,[0x54883f,0x74a643,0x395f39][j],'matte');
      }
    }
  }
  for(let i=0;i<395;i++){
    const x=hub.x-32+rand(i*11+8)*64,z=98+rand(i*11+2)*38;
    if(CITY3D.landAt(x,z)?.id!=='cat-island'||Math.abs(x-hub.x)<3&&z>125)continue;
    const y=hillY(x,z),beachEdge=z>129||Math.abs(x-hub.x)>23;
    if(beachEdge){
      boulder(x,y+.02,z,.15+rand(i)*.32,.11,.24,i);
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
  k.finish();
  return close=>{island.visible=close(hub.x,hub.z,427);};
}
