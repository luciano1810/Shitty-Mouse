// 街面陈设以铺地为基准。花池、座面和树干的接触体与各自的模型一起放置，
// 不参与商场幕墙的曲面变形，也不会随楼层显隐切换。
function newBayForecourts(root,cityPart){
  const {Kit,frame,branch,PI}=TIDE_KIT;
  const garden=branch(root,'新湾城 · 街心花园'),k=new Kit(garden,24,true);
  const y=newBayRoads.plazaY,stone=0xd8cbb5,ink=0x21484b,brass=0xb8824c,light=0xffdf9c;
  const oak=[0xb16d40,0xc4854c,0xcc905b],leaves=[0x42795d,0x749356,0x396f58,0x608144];
  function crown(x,h,z,rx,ry,rz,i,color){
    k.piece(leafyCrown(i%3),frame(x,h,z,i*2.4).scale(new THREE.Vector3(rx,ry,rz)),color,'foliage');
  }
  function tree(x,z,r,i){
    const h=2.35+r*.74+.24*Math.sin(i*2.3),trunk=.065+.049*r;
    k.at(x,y,z,0,()=>{
      k.cyl(0,(h+.46)/2,0,trunk,h-.46,0x795038,'wood',0,0,.68);
      for(let j=0;j<3;j++){
        const a=i*1.73+j*2*PI/3,u=r*.49*Math.sin(a),v=r*.49*Math.cos(a);
        k.beam([0,h-.98+j*.19,0],[u,h+.23*j,v],trunk*.51,0x785034,'wood');
        crown(u,h+.23*j,v,r*.68,r*(.52+.06*j),r*.63,i+j,leaves[i%4]);
      }
      crown(0,h+.58*r,0,r*.79,r*.65,r*.8,i,leaves[(i+1)%4]);
    });
    cityPart(x,z,trunk*2,trunk*2,y+.46,h-.46,0,true);
  }
  function shrubs(x,z,i){
    crown(x,.61,z,.33,.24+.08*Math.sin(i),.32,i,i%3?0x598242:0x88a852);
    if(i%3===1)k.ellipse(x,.815,z,.19,.12,.16,i%2?0xf3bd71:0xe88969,'matte');
  }
  // 北庭的环凳以树池本身承重。石基落地，木面内侧留一圈种植槽。
  newBayGardens.north.forEach(([x,z,r],i)=>{
    k.at(x,y,z,0,()=>{
      k.cyl(0,.003,0,r+.32,.006,0x797e77,'stone');
      k.cyl(0,.008,0,r+.26,.008,stone,'stone');
      k.cyl(0,.19,0,r,.38,stone,'stone');
      k.cyl(0,.37,0,r+.004,.035,brass);
      k.cyl(0,.44,0,r-.47,.18,stone,'stone');
      k.cyl(0,.53,0,r-.58,.036,0x5b5236,'stone');
      // 树下的低矮地被围着树干，不侵占座面。
      for(let j=0;j<6;j++){
        const a=j*PI/3+i,d=(r-.86)*.48;
        crown(d*Math.sin(a),.65,d*Math.cos(a),d*.76,.26,d*.76,j,0x477148);
      }
      const n=32;
      for(let j=0;j<n;j++){
        const a=j*2*PI/n,u=Math.sin(a),v=Math.cos(a);
        // Divide the existing seat into radial staves. The inner and outer
        // edges follow the same angle so the seams stay narrow at the rim.
        const left=a-PI/n+.003,right=a+PI/n-.003;
        const corner=(angle,d)=>[Math.sin(angle)*d,.425,Math.cos(angle)*d];
        k.panel([corner(left,r-.47),corner(left,r-.005),corner(right,r-.005),corner(right,r-.47)],
          [0,1,0],.08,oak[j%3],'wood');
        if(!(j%4))k.cyl(u*(r-.135),.464,v*(r-.135),.019,.007,brass);
        if(!(j%2))shrubs(u*(r-.84),v*(r-.84),i+j);
      }
    });
    cityPart(x,z,2*r,2*r,y,.465,0,true);
    tree(x,z,r*.99,i);
  });
  // 侧巷、南庭把座椅收进花池长边，不在步道上单独留一排凳脚。
  newBayGardens.beds.forEach(([x,z,w,yaw],i)=>{
    const u=(i%2?1:-1)*w*.17,v=-.21;
    k.at(x,y,z,yaw,()=>{
      k.box(0,.19,0,w,.38,1.48,stone);
      k.box(0,.383,0,w,.033,1.48,brass,'metal');
      k.box(0,.45,-.255,w,.14,.97,stone);
      k.box(0,.523,-.255,w-.21,.035,.76,0x5b5236);
      for(let j=0;j<4;j++)k.box(0,.43,.306+j*.122,w-.05,.07,.111,oak[j%3],'wood');
      const n=Math.floor(w/.46);
      for(let j=0;j<n;j++)shrubs((j-(n-1)/2)*.46,-.255+.074*Math.sin(j*2),j+i);
    });
    cityPart(x,z,w,1.48,y,.465,yaw);
    tree(x+u*Math.cos(yaw)+v*Math.sin(yaw),z-u*Math.sin(yaw)+v*Math.cos(yaw),w*.255,i+3);
  });
  // 门前的两条嵌带在横向步道口展开，中间留出站口和大屏前的活动区。
  for(const [cx,cz,dir,run] of [[624.5,203,-1,14],[newBayFrame.x,239,1,7.1]]){
    for(const side of [-1,1]){
      const line=t=>[cx+side*(2.02+2.29*t**3),cz+dir*run*t];
      for(let j=0;j<16;j++){
        const [x,z]=line(j/16),[u,v]=line((j+1)/16);
        const yaw=Math.atan2(z-v,u-x),len=Math.hypot(u-x,v-z);
        k.at((x+u)/2,y,(z+v)/2,yaw,()=>{
          k.box(0,.004,0,len+.012,.008,.28,0x607370);
          k.box(0,.01,0,len+.004,.006,.046,brass,'metal');
          if(j%4===1)k.box(0,.016,0,len*.62,.009,.093,light,'emit');
        });
      }
    }
  }
  // 东巷只有两米宽。导向牌放在巷口外，巷内用齐平的边带接到公交站。
  for(const z of [198.23,199.77]){
    k.box(664.5,y+.005,z,17,.01,.12,0x607370);
    for(let i=0;i<6;i++)k.box(657+i*3,y+.012,z,.42,.008,.057,light,'emit');
  }
  for(const [x,z,angle,title,sub,back] of [
    [614.7,195,PI,'新湾城   北门','商场  ·  中央站换乘'],
    [625.3,243.5,0,'新湾城   南门','商场客梯  ·  B1 停车场'],
    [653.4,200.9,PI,'←  新湾城东站','04  新城环线   ·   X1  机场','新湾城东站  →']
  ]){
    k.at(x,y,z,angle,()=>{
      k.box(0,1.04,0,1.62,2.08,.32,ink,'metal');
      k.box(0,.14,0,1.64,.28,.34,stone);
      k.box(0,2.065,0,1.64,.036,.34,light,'emit');
      for(const s of [-1,1]){
        k.box(s*.78,1.17,0,.036,1.78,.339,brass,'metal');
        k.sign(0,1.5,s*.17,1.48,.75,s<0&&back?back:title,sub,s<0?PI:0,'#194145','#fff2cd');
        for(let j=0;j<3;j++)k.box(0,.51+j*.085,s*.164,1.4,.027,.012,brass,'metal');
      }
    });
    cityPart(x,z,1.62,.32,y,2.08,angle);
  }
  return k.finish();
}
