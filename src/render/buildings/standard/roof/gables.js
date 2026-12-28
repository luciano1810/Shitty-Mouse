// 局部 X 沿坡向下、Z 沿檐口。每块玻璃或通风板只占一个楼壳实例，细分随投影收简。
const streetGablePanels=new WeakMap();
function streetGablePanel(segment,type){
  let cache=streetGablePanels.get(segment);
  if(!cache){
    const material=SURFACE3.apply(new THREE.MeshStandardMaterial({vertexColors:true}),'mixedProp',true);
    cache={material,unit:new THREE.BoxGeometry(1,1,1),panels:new Map()};
    streetGablePanels.set(segment,cache);
  }
  if(cache.panels.has(type))return cache.panels.get(type);
  const levels=[135,41,0].map((pixels,lod)=>{
    const parts=[],iron=0x34434b,silver=0xb8ccca,cream=0xeee0bb;
    function box(tint,x,y,z,a,t,l,finish='metal',geometry=cache.unit){
      RIG.addPart(parts,geometry,tint,x,y,z,0,0,0,a,t,l);
      parts.at(-1).finish=SURFACE3.codes[finish];
    }
    if(type==='vent'){
      // 圆形铜包边的通风口，叶片在圆内逐档缩短，中央一根压条固定。
      const disc=RIG.cylG(.5,.5,1,lod===2?9:14);
      box(0xca884a,0,-.142,0,1,.716,1,'metal',disc);
      box(0x1e383b,0,.231,0,.842,.086,.842,'metal',disc);
      if(lod<2){
        const n=lod?3:6;
        for(let i=-n;i<=n;i++){
          const x=.377*i/n;
          box(0x68908a,x,.304,0,.251/n,.102,Math.sqrt(.708-4*x*x));
        }
        box(cream,0,.401,0,.862,.116,.032);
      }
    }else if(type==='solar'){
      // 暗色电池片成两排。保留整片底板和分格，近景才出现细银栅线。
      box(silver,0,-.163,0,1,.674,1);
      if(lod===2)box(0x162d50,0,.227,0,.955,.15,.975,'glass');
      else for(const side of [-1,1])for(let j=-2;j<=2;j++){
        const x=side*.242,z=j*.196;
        box(j%2?0x1a3c6b:0x162c51,x,.227,z,.467,.171,.189,'glass');
        if(!lod){
          for(const k of [-1,1])box(0x6b87a7,x+.079*k,.337,z,.003,.056,.187);
          box(0x7594ae,x,.337,z,.467,.056,.002);
        }
      }
    }else{
      const ridge=type==='ridge',small=type==='row',frame=ridge?silver:small?cream:iron;
      const step=ridge?6:small?1:2;
      box(iron,0,-.215,0,1,.57,1);
      box(frame,0,.123,0,.965,.161,ridge?.996:.971);
      for(let j=0;j<step;j++){
        const width=(ridge?.976:.9)/step,z=(j+.5-step*.5)*width;
        box(ridge?(j%2?0x579aa9:0x70b4bf):small?0x385561:0x61a9a4,
          0,.233,z,.874,.114,width*(ridge?.948:.927),'glass');
      }
      if(lod<2){
        if(!ridge)box(frame,small?.197:0,.337,0,.027,.111,.921);
        for(const k of [-1,1])box(frame,0,.265,k*(ridge?.489:.453),.915,.176,ridge?.011:.034);
        box(0x754635,.456,.256,0,.034,.152,.964);
        if(!lod)for(let j=0;j<step;j++){
          const z=(j+.5-step*.5)*(ridge?.976:.9)/step;
          box(0xd3e8e2,-.391,.298,z,.018,.033,.74/step);
          box(iron,.412,.342,z,.035,.104,.136/step);
        }
      }
    }
    return {pixels,geometry:RIG.bake(parts)};
  });
  const geometry=levels[0].geometry;
  geometry.lods=levels;
  const panel={name:'street-gable-'+type,geometry,material:cache.material,padding:.08};
  cache.panels.set(type,panel);
  return panel;
}

function streetGableDetails({type,r,w,d,face,at,segment}){
  const h=r.b.height,run=d*.5+.1,pitch=.84/run;
  const side=r.b.style.seed&16?1:-1;
  let count=0;
  // 原瓦面中心线从 1.08 降到 .24，瓦脊外表在 1.196。泛水板的下缘嵌进瓦片。
  // r.fit 以 +v 端为起点，反坡的升程为负。矩形承载只取低檐值，余下高度由坡面给出。
  function mount(u,v,width,depth){
    const a=Math.abs(v)-depth*.5,b=a+depth,s=Math.sign(v);
    if(a<.203)return false;
    const top=1.24-pitch*Math.abs(v+depth*.5),rise=s*pitch*depth;
    if(!r.fit(u,v,width,depth,top,rise))return false;
    if(rise<0)r.items.at(-1).top+=rise;
    const point=t=>at(u,s*t,h+1.207-t*pitch);
    segment(point(a),point(b),width,.074,0xffffff,false,false,streetGablePanel(segment,type));
    count++;
    return true;
  }
  if(type==='ridge'){
    // 采光带在屋脊两侧对齐。整跨被检修口占用时，沿中缝拆成左右两樘。
    for(const s of [-1,1]){
      const depth=Math.min(1.76,d*.15),v=s*(.234+depth*.5);
      if(mount(0,v,w*.784,depth))continue;
      for(const end of [-1,1]){
        if(!mount(end*w*.219,v,w*.366,depth))
          mount(end*w*.303,s*(.238+depth*.356),w*.225,depth*.71);
      }
    }
  }else if(type==='solar'){
    // 先试完整的双排阵列，再选没有检修盖、风铃或食物篮的一侧缩短安装。
    search:for(const scale of [1,.81,.64,.48])for(const s of [side,-side]){
      const width=w*.733*scale,depth=d*.323*Math.sqrt(scale);
      for(const u of [0,-1,1]){
        if(mount(u*(w-width-1)*.487,s*d*.245,width,depth))break search;
        if(scale===1)break;
      }
    }
  }else if(type==='stagger'){
    // 两块大窗分列屋脊两侧，错开半个开间；缩窗时保留对角关系。
    for(const s of [-1,1]){
      const u=s*side*w*.213;
      if(mount(u,s*d*.24,w*.351,d*.257))continue;
      for(const v of [.204,.329,.133])
        if(mount(u,s*d*v,w*.267,d*.177)||mount(u*.46,s*d*v,w*.223,d*.177))break;
    }
  }else if(type==='row'){
    // 独立阁窗之间露出整排陶瓦，留空的开间不挤占邻窗。
    const n=w>13?5:4,step=w*.802/n;
    for(const s of [side,-side]){
      for(let j=0;j<n;j++){
        const u=step*(j+.5-n*.5);
        mount(u,s*d*.253,step*.548,Math.min(d*.183,2.38));
      }
      if(count>=3)break;
    }
  }else if(type==='vent'){
    const diameter=Math.min(3.57,w*.267,d*.277);
    for(const end of [-1,1]){
      const u=w*.218*end;
      for(const s of [side,-side]){
        if(mount(u,s*d*.268,diameter,diameter/Math.hypot(1,pitch))||
           mount(u,s*d*.174,diameter*.695,diameter*.695/Math.hypot(1,pitch)))break;
      }
    }
  }
  if(count)return type;
  if(type!=='plain')return null;
  // 传统封山：抹灰山墙帽下露出深色滴水线，脊端和檐角收陶瓦。
  // 压顶在两侧最外沿，不伸入检修盖的最小退距。烟囱由原有程序独立避让、登记。
  for(const end of [-1,1]){
    const u=end*(w*.5+.018);
    for(const s of [-1,1]){
      segment(at(u,s*run,h+.318),at(u,0,h+1.158),.354,.206,'#ead6b2');
      segment(at(u,s*run,h+.429),at(u,0,h+1.269),.382,.058,'#834135');
      face(u,s*(run-.126),h+.267,.374,.322,.175,'#dcc89e');
    }
    face(u,0,h+1.244,.416,.54,.14,'#813c2a');
  }
  return 'plain';
}
