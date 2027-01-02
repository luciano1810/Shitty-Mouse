// Normalised infill between two floor slabs. Each frame is a real ring
// with an open centre, back returns, drip sill, reveal and separated sash.
// The same opening dimensions drive the window mesh and all three frame LODs.
function streetBayPanels(){
  // World-metre courses continue across adjoining bays rather than stretching
  // a unit tile over each panel. The metal and rubber tags remain per face.
  const wall=SURFACE3.apply(new THREE.MeshStandardMaterial({vertexColors:true}),'mixedProp',false);
  const glass=windowGlass();
  const pane={name:'street-pane',geometry:new THREE.PlaneGeometry(1,1),material:glass};
  const solidPane={...pane,name:'street-pane:opaque',material:windowGlass(WINDOW_FADE,true)};
  const templates={};
  for(const [key,width,low,high] of [
    ['street',.672,.277,.787],['shop',.836,.135,.783],
    ['tall',.51,.18,.89],['strip',.916,.56,.892],['band',.916,.285,.831]
  ]){
    const mid=(high+low)*.5-.5,h=high-low,wide=key==='strip'||key==='band';
    const levels=[161,46,0].map((pixels,lod)=>{
      const parts=[];
      const panel=(x,y,z,w,t,d,c=0xffffff,kind='plaster')=>{
        RIG.addPart(parts,new THREE.BoxGeometry(w,t,d),c,x,y,z);
        parts.at(-1).finish=SURFACE3.codes[kind];
      };
      const stone=0xfff4e0,iron=0x445767,rim=0xeee7da;
      if(lod===2){
        // 远景也保留凹入的暗窗套，收口接到玻璃平面，斜看不会从缝隙望穿楼板。
        function ring(w,y0,y1,z){
          return [-w/2,y0,z,w/2,y0,z,w/2,y1,z,-w/2,y1,z];
        }
        function surround(a,b,color,kind){
          const g=new THREE.BufferGeometry(),idx=[];
          for(let j=0;j<4;j++){const k=(j+1)%4;idx.push(j,k,k+4,j,k+4,j+4);}
          g.setAttribute('position',new THREE.Float32BufferAttribute([...a,...b],3));
          g.setIndex(idx);g.computeVertexNormals();
          RIG.addPart(parts,g,color,0,0,0);
          parts.at(-1).finish=SURFACE3.codes[kind];
        }
        const lip=ring(width+.042,low-.529,high-.477,.5);
        surround(ring(1,-.5,.5,.5),lip,stone,'plaster');
        surround(lip,ring(width,low-.5,high-.5,.128),iron,'metal');
      }else{
        panel(0,(low-1)/2,0,1,low,1);
        panel(0,high/2,0,1,1-high,1);
        for(const s of [-1,1])panel(s*(1+width)/4,mid,0,(1-width)/2,h,1);
        if(lod)panel(0,low-.519,.218,width+.063,.038,1.56,stone,'stone');
        else{
          // Fold the outer part of the sill down to a drip nose. Leave the inside level.
          const sill=new THREE.BoxGeometry(width+.063,.038,1.56,1,1,2);
          const pos=sill.attributes.position;
          for(let i=0;i<pos.count;i++){
            if(pos.getZ(i)>.7 && pos.getY(i)>0)pos.setY(i,pos.getY(i)-.009);
          }
          sill.computeVertexNormals();
          RIG.addPart(parts,sill,stone,0,low-.519,.218);
          parts.at(-1).finish=SURFACE3.codes.stone;
        }
        // 不缩小玻璃。上楣和两侧包边落在实体墙上，窗台向外多伸出一段。
        const trim=key==='shop'||key==='tall'?iron:0xadb6b4;
        for(const side of [-1,1])
          panel(side*(width+.022)*.5,mid,.424,.022,h,.56,trim,'metal');
        panel(0,high-.486,.49,width+.048,.028,key==='strip'?.97:.49,trim,'metal');
        panel(0,low-.55,.572,width+.053,.023,.27,iron,'metal');
        if(wide){
          for(const s of [-1,1])panel(s*.157,mid,.274,.014,h,.42,iron,'metal');
        }else panel(0,mid,.274,.017,h,.42,iron,'metal');
        if(!lod){
          for(const s of [-1,1]){
            panel(s*(width-.023)*.5,mid,.264,.023,h,.468,iron,'metal');
            panel(0,mid+s*(h-.019)*.5,.264,width,.019,.468,iron,'metal');
          }
          // Recessed rubber beads against the glass and a narrow anodised glazing cap.
          for(const s of [-1,1]){
            panel(s*(width-.053)*.5,mid,.186,.007,h-.038,.105,0x202f35,'rubber');
            panel(0,mid+s*(h-.045)*.5,.186,width-.046,.007,.105,0x202f35,'rubber');
          }
          panel(0,mid+.224*h,.319,width,.013,.357,rim,'metal');
          panel(0,mid+.214*h-.006,.353,width-.046,.006,.22,iron,'rubber');
          panel(0,high-.472,.722,width+.048,.009,.122,0x293d43,'metal');
          panel(0,low-.54,.953,width+.077,.011,.134,iron,'metal');
          panel(0,.481,.551,1,.029,.193,stone,'stone');
          // Fold the two jamb covers back to the stop. Close each end of
          // the sill with a mitred cheek, without extending the opening.
          for(const s of [-1,1]){
            panel(s*(width+.009)*.5,mid,.69,.009,h,.036,rim,'metal');
            panel(s*(width+.044)*.5,low-.504,.766,.016,.021,.428,trim,'metal');
          }
          if(key==='street'){
            // 双层石窗楣，两端留短托块。
            panel(0,high-.454,.693,width+.123,.039,.57,stone,'stone');
            // 压顶向外翻出滴水边，阴线和中间的釉砖仍在同一窗框实例内。
            panel(0,high-.428,.767,width+.142,.014,.538,0xfff1ce,'stone');
            panel(0,high-.469,.986,width+.118,.009,.047,0x79533e,'metal');
            panel(0,high-.451,.992,.064,.044,.052,0x34777a,'ceramic');
            for(const s of [-1,1]){
              panel(s*(width/2+.041),high-.493,.645,.039,.064,.36,stone,'stone');
              panel(s*(width/2+.041),high-.503,.838,.024,.017,.054,0xc58947,'metal');
            }
          }else if(key==='tall'){
            for(const s of [-1,1])panel(s*(width/2+.043),mid,.646,.022,h+.054,.431,stone,'stone');
            panel(0,low-.491,.781,width+.096,.018,.215,0xc89b61,'metal');
          }else if(key==='strip'){
            for(const s of [-1,1])panel(s*.157,high-.523,.654,.011,.045,.542,iron,'metal');
            panel(0,high-.467,.956,width+.058,.016,.094,rim,'metal');
          }else{
            panel(0,high-.465,.713,width+.074,.016,.207,0xc9995e,'metal');
          }
          // 扣座固定在中梃，不把孤立的拉手插进玻璃后方的内衬。
          const latch=wide?-.157:0;
          panel(latch-.006,mid-.051,.506,.012,.045,.067,iron,'metal');
          panel(latch-.016,mid-.033,.563,.028,.009,.073,0xb78643,'metal');
          panel(latch-.026,mid-.057,.605,.009,.055,.053,0xd1a860,'metal');
        }
      }
      const geometry=RIG.bake(parts);
      // The inner reveal is shielded by the head and sill. Colour only the
      // template, leaving all per-address instances and lamp slots intact.
      const {position,normal,color}=geometry.attributes;
      for(let v=0;v<position.count;v++){
        const inset=Math.max(0,Math.min(1,(.5-position.getZ(v))*2));
        const cover=.21*inset+.17*Math.max(0,-normal.getY(v));
        const h=v*color.itemSize;
        color.array[h]*=1-cover;color.array[h+1]*=1-cover*.88;color.array[h+2]*=1-cover*.74;
      }
      geometry.computeBoundingSphere();
      return {geometry,pixels};
    });
    const geometry=levels[0].geometry;geometry.lods=levels;
    const name=key==='shop'?'shop-frame':key==='street'?'street-frame':'street-frame:'+key;
    templates[key]={geometry,name,material:wall,padding:.18,width,mid,h};
  }
  return {pane,solidPane,templates};
}
// 从街屋现有窗片实例取开间。进屋、重建与破坏都读取原矩阵，不能用切换楼层后
// 隐藏外壳的零矩阵，也不能按室内米格再猜一次窗位。
function streetWindowRows(building,shell){
  const {x0,y0,w,d,dir,floors}=building;
  const storey=building.height/building.floorCount;
  const rows=new Map();
  for(const {mesh,m,col} of shell){
    if(!mesh?.name.startsWith('bay:street-pane:'))continue;
    const level=Math.floor(m[13]/storey),story=floors[level];
    if(!story||story.mezzanine||story.program==='roof')continue;
    const nx=Math.sign(m[8]),nz=Math.sign(m[10]),base=level*storey;
    const key=level*5+nx*2+nz;
    if(!rows.has(key))rows.set(key,{level,base,panes:[],
      edge:{nx,nz,mx:x0+(nx+1)*w*.5,mz:y0+(nz+1)*d*.5,len:nx?d:w}});
    const front=level===0&&dir===(nx?(nx>0?'E':'W'):(nz>0?'S':'N'));
    const pattern=front?null:CityMath.hashStr(building.id+':'+level+':'+m[12]+':'+m[14])>>>0;
    rows.get(key).panes.push({cx:m[12],cz:m[14],cy:m[13],w:Math.hypot(m[0],m[2]),h:m[5],
      nx,nz,base,lit:col.r>.7,pattern,office:story.program!=='apartment'&&story.program!=='hotel'});
  }
  return [...rows.values()];
}
// 每种屋面组合只烘焙一次。以一米立方体为模板，长轴沿檐口，+Z 指向屋后。
// 同一套实例随楼壳升降、拆除，格栅、叶簇、支架和玻璃分格按投影尺寸收简。
function streetRoofModels(){
  const material=SURFACE3.apply(new THREE.MeshStandardMaterial({vertexColors:true}),'mixedProp',true);
  const unit=new THREE.BoxGeometry(1,1,1);
  function model(name,draw,bands=[126,38,0],prefix='street-roof-'){
    const levels=bands.map((pixels,lod)=>{
      const parts=[];
      const part=(g,c,x,y,z,w,h,d,coat,tilt=0)=>{
        RIG.addPart(parts,g,c,x,y,z,tilt,0,0,w,h,d);
        parts.at(-1).finish=SURFACE3.codes[coat];
      };
      const box=(c,x,y,z,w,h,d,coat='metal',tilt=0)=>part(unit,c,x,y,z,w,h,d,coat,tilt);
      const drum=(c,x,y,z,w,h,d)=>part(RIG.cylG(.5,.5,1,[24,12,8][lod]),c,x,y,z,w,h,d,'metal');
      draw(lod,box,drum,part);
      return {pixels,geometry:RIG.bake(parts)};
    });
    const geometry=levels[0].geometry;
    geometry.lods=levels;
    return {name:prefix+name,geometry,material,padding:.18};
  }
  const iron=0x334549,silver=0xbac5be;
  // 屋沿折边、泛水槽与屋面拼缝合成一个实例。沿檐按比例缩放，竖向始终用米。
  const sheet=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  function edging(name,industrial){
    return model(name,(lod,box,drum,part)=>{
      const cap=industrial?0x93a4a4:0xb8b9aa;
      for(const s of [-1,1]){
        box(cap,0,.012,s*.492,1,.094,.016);
        box(cap,s*.492,.012,0,.016,.094,.968);
        if(lod===2)continue;
        part(sheet,iron,0,.009,s*.475,.968,1,.018,'metal');
        part(sheet,iron,s*.475,.009,0,.018,1,.932,'metal');
      }
      if(lod===2)return;
      // 拼缝保持细而哑光，工业屋面的顺坡接缝只在近看时显示。
      if(industrial&&lod)return;
      const n=industrial?7:5;
      for(let i=1;i<n;i++){
        const t=(i/n-.5)*.932;
        part(sheet,0x596869,t,.007,0,.0016,1,.932,'matte');
      }
      if(!industrial)for(let j=1;j<4;j++)
        part(sheet,0x596869,0,.008,(j/4-.5)*.932,.932,1,.0016,'matte');
      if(!lod)for(const s of [-1,1])for(let i=-2;i<=2;i++){
        box(iron,i*.19,.061,s*.492,.003,.006,.016);
        box(iron,s*.492,.061,i*.19,.016,.006,.003);
      }
    },[300,92,0],'street-trim-');
  }
  const coping=edging('coping',false),flashing=edging('flashing',true);
  const fan=model('cooler',(lod,box,drum)=>{
    box(0x758789,0,-.08,0,1,.84,1);
    box(silver,0,.375,0,1,.07,1);
    for(const x of [-.235,.235]){
      drum(iron,x,.454,0,.404,.09,.578);
      if(lod===2)continue;
      drum(0x202e34,x,.48,0,.328,.044,.485);
      drum(0x737f7d,x,.5,0,.1,.037,.14);
      if(!lod){
        for(const s of [-1,1])box(iron,x,.417,s*.385,.438,.024,.04);
        box(0x49585a,x,.504,0,.306,.012,.046);
        box(0x49585a,x,.504,0,.033,.012,.459);
      }
      if(!lod)for(let j=-4;j<=4;j++)
        box(0x9faeac,x+.035*j,.51,0,.006,.012,.48*Math.sqrt(1-(j*.21)**2));
    }
    if(lod<2)for(const s of [-1,1]){
      box(iron,0,-.461,s*.358,1,.084,.126);
      box(iron,s*.499,-.062,0,.015,.54,.687);
      if(!lod)for(let j=-3;j<=3;j++)box(silver,s*.512,-.064+j*.068,0,.018,.028,.638);
      box(iron,0,-.07,s*.501,.926,.53,.006);
      for(let j=-2;j<=2;j++)box(silver,0,-.07+j*.105,s*.508,.93,.038,.014);
    }
  });
  // 旧楼的抽风井有筒式和百叶式两种收口，底座大小和出风高度保持一致。
  const turbine=model('turbine',(lod,box,drum)=>{
    box(0x4e615e,0,-.392,0,1,.216,1);
    box(0x839992,-.257,-.036,0,.481,.521,.66);
    drum(0x335457,.177,-.007,0,.576,.599,.855);
    drum(0xb3734d,.177,.341,0,.605,.21,.903);
    drum(iron,.177,.449,0,.512,.112,.768);
    if(lod===2)return;
    drum(silver,.177,.497,0,.135,.04,.202);
    for(let i=-3;i<=3;i++)box(iron,-.252+i*.053,.233,0,.029,.026,.53);
    if(!lod)for(let i=-5;i<=5;i++)
      box(0x89a09b,.177+i*.044,.512,0,.008,.013,.758*Math.sqrt(1-(i*.174)**2));
  });
  const louvers=model('louvers',(lod,box)=>{
    box(0x687379,0,-.258,0,.985,.484,.908);
    for(const end of [-1,1]){
      box(0x466069,.245*end,.192,0,.456,.433,1);
      box(iron,.245*end,.438,0,.411,.089,.913);
      box(0xc78e43,.245*end,.397,-.478,.454,.142,.064);
    }
    if(lod===2)return;
    for(let j=-4;j<=4;j++)for(const end of [-1,1])
      box(silver,.245*end,.499,.093*j,.389,.037,.055,'metal',.32);
    if(!lod)for(const end of [-1,1])for(const z of [-.35,0,.35])
      box(iron,.495*end,-.236,z,.042,.434,.046);
  });
  const garden=model('garden',(lod,box,drum,part)=>{
    box(0x885336,0,-.346,0,1,.308,1,'wood');
    box(0xbd9467,0,-.163,0,1,.064,1,'wood');
    if(lod<2){
      box(0x49392d,0,-.127,0,.952,.018,.82,'rough');
      for(const x of [-.41,.41])box(iron,x,-.34,0,.022,.306,1.012);
    }
    const leaves=lod===2?new THREE.IcosahedronGeometry(1,0):lod?FORM3.crown(1):leafyCrown(1);
    for(const [i,x] of [-.35,-.145,.08,.32].entries()){
      const radius=[.26,.182,.325,.213][i];
      part(leaves,[0x709842,0x467739,0x507e40,0x94ac46][i],
        x,radius-.17,i%2?.076:-.058,.15,radius,.407,'foliage');
      if(!lod)for(let j=0;j<3;j++)
        part(RIG.sphG(1,5,4),i%2?0xffb358:0xe77655,x+(j-1)*.047,radius*1.83-.165,
          (i%2?.1:-.06)+(j===1?.11:-.09),.013,.036,.052,'foliage');
    }
  });
  const solar=model('solar',(lod,box)=>{
    // 上缘比下缘高六成架高，屋面承载也按这一坡度取值。
    const tilt=-Math.atan(.60),length=Math.hypot(1,.60);
    for(const x of [-.385,.385]){
      for(const z of [-.38,.38]){
        const h=.62+.6*z;
        box(iron,x,h*.5-.5,z,.03,h,.058);
        if(!lod)box(0x838888,x,-.469,z,.082,.062,.15,'stone');
      }
      if(!lod)box(silver,x,-.17,0,.013,.036,.9,'metal',-.54);
    }
    box(silver,0,.129,0,1,.072,length,'metal',tilt);
    for(let j=-1;j<=1;j++){
      box(j?0x285379:0x246682,.327*j,.17,0,.309,.024,length*.95,'glass',tilt);
      if(lod===2)continue;
      for(let k=-1;k<=1;k++)
        box(0x88aab4,j*.327,.188+k*.141,k*.235,.309,.007,.009,'metal',tilt);
      if(!lod)for(const s of [-1,1])
        box(0x7699ab,j*.327+s*.053,.188,0,.002,.007,length*.95,'metal',tilt);
    }
  });
  const monitor=model('monitor',(lod,box)=>{
    box(0x53666b,0,-.32,0,1,.36,1);
    box(0x5495a4,0,.115,0,.965,.53,.82,'glass');
    box(silver,0,.439,0,1,.122,.975);
    for(const x of [-.475,.475])box(iron,x,.117,0,.047,.54,.86);
    if(lod===2)return;
    for(const side of [-1,1]){
      for(let j=-2;j<=2;j++)box(iron,j*.15,.117,side*.423,.013,.52,.036);
      if(!lod)for(let j=0;j<3;j++)
        box(silver,0,.19+j*.063,side*.444,.9,.021,.085,'metal',side*.32);
    }
    if(!lod)for(let j=-3;j<=3;j++)box(0x8a9899,j*.14,.51,0,.007,.028,.96);
  });
  // 单坡玻璃房的排气窗对齐两端分格，玻璃沿屋面坡度嵌进金属框。
  const nursery=model('nursery',(lod,box)=>{
    const tilt=-Math.atan(.30),length=Math.hypot(1,.30);
    box(0x50666b,0,-.401,0,.986,.198,.984);
    box(0x538984,0,-.064,0,.954,.48,.952,'glass');
    box(0x376361,0,.18,.474,.95,.5,.047,'glass');
    box(0x658e90,0,.316,0,1,.041,length,'glass',tilt);
    for(const z of [-.492,.492])box(iron,0,.336+.30*z,z,1,.05,.04);
    if(lod===2)return;
    for(let i=-3;i<=3;i++){
      box(iron,i*.162,.346,0,.012,.048,length,'metal',tilt);
      for(const z of [-.482,.482]){
        const h=.623+.30*z;
        box(0xe4d4b2,i*.162,h/2-.303,z,.012,h,.044);
      }
    }
    const ventZ=.21,ventY=.316+.30*ventZ;
    for(const s of [-1,1]){
      box(iron,s*.324,ventY+.03,ventZ,.312,.023,.387,'metal',tilt);
      box(0x466e77,s*.324,ventY+.046,ventZ,.289,.016,.352,'glass',tilt);
    }
    if(!lod)for(const s of [-1,1])for(let j=-3;j<=3;j++){
      const z=j*.13,h=.155+.3*z;
      box(0x54857d,s*.474,.164+h/2,z,.019,h,.132,'glass');
    }
  });
  // 山墙从楼板接到瓦片背面，封住双坡屋顶两端的三角空隙。
  const prism=new THREE.CylinderGeometry(.5,.5,1,3,1,false,Math.PI/2)
    .rotateZ(Math.PI/2).translate(0,-.125,0).scale(1,4/3,2/Math.sqrt(3));
  const gable=model('gable',(lod,box,drum,part)=>part(prism,0xdac7a6,0,0,0,1,1,1,'plaster'),[0]);
  const tiles=model('tiles',(lod,box)=>{
    for(let j=1;j<36;j++)box(j%3?0x964e38:0x9f5b40,0,0,j/36-.5,1,1,.0034,'ceramic');
  },[0]);
  return {coping,flashing,fan,turbine,louvers,garden,solar,monitor,nursery,gable,tiles,...streetRoofKit(model),frontage:streetFrontageKit(model)};
}
function streetTenements(city,kit,shells,roads,fixtures){
  const {pane,solidPane,templates}=streetBayPanels();
  const litGlass=new THREE.Color(1,.86,.65),coolGlass=new THREE.Color(.29,.45,.53);
  const roofModels=streetRoofModels(),selectFacade=facadeProfiles();
  const district=roofSpacing(city.buildings),pendingRoofs=[];
  const {pt,box,segment,solid,panel,finishSheet,mode}=kit;
  const addressPlates=[];
  const paint=['#cfb695','#bfa28b','#caa78d','#9eadac','#abc2b8','#c7b893','#d4c7af','#b29e90'];
  const cladding=['#9aadb2','#c7b8a1','#759798','#af8066','#858fa0','#b1b8ae'];
  const marketCovers=[],frontage=roofModels.frontage;
  // segment 的局部 Z 指向窗外。四个朝向均沿真实墙面排布。
  function ornament(source,x,y,z,nx,nz,width,height=1,depth=1){
    segment(pt(x-nz*width/2,y,z+nx*width/2),pt(x+nz*width/2,y,z-nx*width/2),
      depth,height,0xffffff,false,true,source);
  }
  function fitStreetRoof({r,face,ns,sign,w,d,red,dock,bb,options}){
    const b=r.b,h=b.height,seed=b.style.seed>>>0,side=seed&8?1:-1;
    const x=(b.x0+b.x1+1)*.5,z=(b.y0+b.y1+1)*.5;
    const at=(u,v,y)=>ns?pt(x+u,y,z+v*sign):pt(x+v*sign,y,z+u);
    function place(shape,u,v,y,l,t,height){
      const half=l*.5*(ns?-sign:sign);
      segment(at(u-half,v,y),at(u+half,v,y),t,height,0xffffff,false,false,roofModels[shape]);
    }
    const metal='#3a5257',rim='#bbc6c1';
    const choices=district.rank(bb,options,(seed>>>5)%options.length);
    function record(design){
      r.streetDesign=design;
      district.add(bb,design);
    }
    if(red){
      for(const type of choices){
        if(streetGableDetails({type,r,w,d,face,at,segment})){record(type);break;}
      }
      const run=d*.5+.10;
      place('gable',0,0,h+.634,w-.02,run*1.645,.718);
      for(const s of [-1,1]){
        face(0,s*run,h+.222,w+.18,.132,.19,metal);
        for(const end of [-1,1]){
          const u=end*(w*.5+.038);
          segment(at(u,run*s,h+.26),at(u,0,h+1.10),.12,.224,'#713c2b');
        }
        segment(at(0,run*s,h+.337),at(0,0,h+1.177),w,.038,0xffffff,false,true,roofModels.tiles);
      }
      for(const a of [side,-side])for(const k of [-1,1]){
        const u=a*(w*.5-1.31),v=k*d*.17;
        if(!r.fit(u,v,.94,.86,2.22))continue;
        face(u,v,h+1.39,.78,.72,1.45,'#925039');
        face(u,v,h+2.155,.94,.86,.13,'#d9bd94');
        face(u,v,h+2.22,.59,.48,.012,'#302c29',false,true);
        for(let j=0;j<5;j++)face(u,v,h+1.06+j*.206,.803,.735,.028,'#c38964',false,true);
        return;
      }
      return;
    }
    place(dock?'flashing':'coping',0,0,h+.32,w+.08,d+.08,1);
    // 保留原风机和水阀的位置、大小和交互高度；检修口和食物已经完成抽签。
    if(!dock){
      const [fan,tank]=r.items;
      const along=o=>ns?o.x-x:o.z-z,across=o=>(ns?o.z-z:o.x-x)*sign;
      const [model]=district.rank(bb,['fan','louvers','turbine'],CityMath.hashStr(b.id+'/roof/air')%3);
      district.add(bb,model);
      place(model,along(fan),across(fan),(r.base+fan.top)*.5,ns?fan.w:fan.d,ns?fan.d:fan.w,fan.top-r.base);
      const u=along(tank),v=across(tank);
      face(u,v,(r.base+tank.top)*.5,ns?tank.w:tank.d,ns?tank.d:tank.w,tank.top-r.base,'#47787c');
      face(u,v,tank.top-.04,.65,.82,.08,rim,false,true);
      face(u,v,tank.top-.005,.29,.29,.034,'#915038',false,true);
      for(const s of [-1,1])face(u+s*.32,v,h+.49,.046,.55,.29,metal,false,true);
    }

    // 连排街屋优先在原设备对侧留整幅主区。用实际放下的构件登记布局，避免
    // 检修口挡住某种布置后，相邻屋顶一起退化成只剩同一台风机的空地。
    const designs={
      orchard:['garden',Math.min(w*.57,6.4),1.44,1.42,.37],
      solar:['solar',Math.min(w*.7,8.4),2.46,1.12,.384,.60],
      conservatory:['nursery',Math.min(w*.57,6.5),2.98,2.18,.70,.30],
      cistern:['cistern',3.16,3.16,3.63,1],
      terrace:['awning',5.32,3.21,2.63,1],
      duct:['duct',Math.min(w*.6,6.34),2.77,1.66,1],
      lantern:['lantern',3.8,3.8,1.14,1],
      monitor:['monitor',Math.min(9.4,w*.71),2.13,1.52,1]
    };
    function mount([model,a,c,t,offset,rise=0],extra=false){
      const facing=dock?side:1;
      for(const scale of [1,.82,.66]){
        const l=a*scale,depth=c*scale,height=t*(.62+.38*scale);
        const across=(w-l)*.5-.53,back=(d-depth)*.5-.53;
        if(across<0||back<0)continue;
        const rows=extra?[-.75,.19,.91]:[.68,.98,.19,-.94,-.52];
        for(const z of rows)for(const x of [side*.74,0,-side*.75,side,-side]){
          const u=x*across,v=z*back*facing;
          if(!r.fit(u,v,l,depth,.32+height*offset,rise*height))continue;
          place(model,u,v,r.base+height*.5,l,depth,height);
          return true;
        }
      }
      return false;
    }
    for(const design of choices){
      if(!mount(designs[design]))continue;
      record(design);
      if(design==='orchard'||(dock&&design!=='conservatory')||(design==='solar'&&(seed&4)))
        mount(designs[design],true);
      break;
    }
  }
  const streetShop=b=>b?.district==='commercial' ? b.infill||b.marketShop : b?.fringe&&b.marketShop;
  // u 沿店面，v 从地块线向街道。挑檐按开间收放，转角两面的檐口不能互穿。
  function marketFront(b,x,z,ns,sign,w,d,door,face,lit,bay,fill){
    const front=d*.5+.05, half=w*.5+.05, limit=Math.min(2.7,b.path??2);
    const at=(u,v,y=0)=>ns?pt(x+u,y,z+sign*(front+v)):pt(x+sign*(front+v),y,z+u);
    const reach=half+front+4;
    const nearby=marketCovers.filter(q=>Math.abs(x-q.x)<reach+q.rx && Math.abs(z-q.z)<reach+q.rz);
    const stations=city.stations.filter(s=>s.shaft && Math.hypot(x-s.shaft.x,z-s.shaft.z)<reach+11);
    function blocked(u,v){
      const p=at(u,v,0), X=p.x,Z=p.z;
      const tile=X<0||Z<0?city.fringe.cell(X,Z):city._ground[Math.floor(Z)]?.[Math.floor(X)];
      if(roads.carriageAt(X,Z) || tile==='=' ||
         city.buildingAt(X,Z) || city.fillAt(X,Z) || city.stationApproachAt(X,Z) ||
         city.railBedAt(X,Z) || roads.overheadBlocked(X,Z,2.18,.94,.32) ||
         fixtures.roomFor(X,Z,.32)===false)return true;
      for(const s of stations){
        const q=city.entryLocal(s,X,Z);
        if(Math.abs(q.a)<2.02 && q.b> -1.85 && q.b<8.65)return true;
      }
      return false;
    }
    // 只有同向、齐平的相邻街铺才各自伸到缝中。超过两米的巷子保持露天。
    function seam(side){
      for(let gap=0;gap<=2;gap++){
        const p=at(side*(half+gap+.5),-.5), q=city.buildingAt(p.x,p.z);
        if(!q)continue;
        if(streetShop(q) && q.dir===b.dir && (ns?q.entrance.y===b.entrance.y:q.entrance.x===b.entrance.x))
          return gap*.5+.025;
        break;
      }
      return 0;
    }
    const left=seam(-1),right=seam(1);
    const seed=Math.abs(b.x0*13+b.y0*7);
    const trim=b.use==='restaurant'?'#a45240':['#367c72','#b56c4c','#517986','#b5894b','#52795e'][seed%5];
    const stone=['#e6d5b2','#d1dfd3','#efdbc5'][seed%3], iron='#374947';
    const canvas=b.use==='restaurant'||seed%5===1?frontage.clay:frontage.sea;
    function cover(a,c){
      if(limit<.5)return;
      const u=(a+c)/2,l=c-a,cols=Math.ceil(l/.48),rows=Math.ceil(limit/.36);
      let depth=0;
      // 门前 path 只描述入口中线。按实际弯道、站口和街具逐排核对整个檐面。
      scan:for(let j=0;j<=rows;j++){
        const v=limit*j/rows;
        // 同排檐口允许共边，垂直或相向的挑檐则按实际矩形截短。
        const p=at(u,v/2),rx=(ns?l:v)/2,rz=(ns?v:l)/2;
        for(const q of nearby)if(Math.abs(p.x-q.x)<q.rx+rx-.001 && Math.abs(p.z-q.z)<q.rz+rz-.001)break scan;
        for(let k=0;k<=cols;k++)if(blocked(a+l*k/cols,.16+v))break scan;
        depth=v;
      }
      if(depth<.5)return;
      const p=at(u,depth/2);
      const awning={x:p.x,z:p.z,rx:(ns?l:depth)/2,rz:(ns?depth:l)/2,y:3.03};
      marketCovers.push(awning);
      (mode.shell.awnings??=[]).push(awning);
      const lip=front+depth;
      face(u,front+depth/2-.045,2.95,l,depth+.09,.16,stone);
      // 承重边梁缩在帆布内侧，布边低于梁底，保留原有檐顶高度和步行净空。
      face(u,lip-.112,2.797,l,.144,.219,trim);
      face(u,lip-.035,2.977,l,.084,.069,stone,false,true);
      // 一跨帆布和垂边共用实例，随实际檐深收放。内侧止于墙面，外侧仍在梁前。
      const reach=depth+.018,center=at(u,reach*.5,2.926);
      ornament(canvas,center.x,center.y,center.z,ns?0:sign,ns?sign:0,l-.012,1,reach);
      // 回挑托架只接墙与檐底，最低点高于门楣。街面没有另加柱脚或碰撞。
      for(const side of [-1,1]){
        const k=Math.max(-half+.2,Math.min(half-.2,u+side*(l*.5-.17)));
        segment(at(k,-.045,2.53),at(k,Math.min(.78,depth-.16),2.88),.105,.098,iron,false,true);
      }
    }
    const opening=1.55, edge=half-.025;
    cover(door-opening,door+opening);
    for(const side of [-1,1]){
      const start=door+side*opening, span=edge-side*start;
      if(span<.45){
        if(span>0)fill(start+side*span*.5,span);
        continue;
      }
      const count=Math.max(1,Math.round(span/3.05)),step=span/count;
      for(let j=0;j<count;j++){
        const a=start+side*j*step, end=a+side*step;
        const c=end+(j===count-1?side*(side<0?left:right):0);
        cover(Math.min(a,c),Math.max(a,c));
        // 侧窗、横楣与卷闸导轨全部贴墙，三米入口保留到原有门洞。
        const u=(a+end)/2, pane=step-.24;
        bay(u,0,step,1,false,lit,true);
        face(u,front+.036,2.136,pane-.06,.035,.28,lit?'#d0ad77':'#608485',false,true);
        face(u,front+.044,1.401,.052,.056,1.86,stone,false,true);
        face(u,front+.049,1.957,pane,.044,.073,iron,false,true);
        for(const s of [-1,1])face(u+s*(pane/2+.043),front+.008,1.42,.086,.119,2.05,iron,false,true);
        face(u,front+.04,2.394,step-.08,.157,.172,trim,false,true);
        face(u,front+.032,.475,step-.09,.178,.097,stone,false,true);
        // 以橱窗净宽收边，柱脚和线脚落在玻璃外侧的实墙。
        face(u,front+.04,.197,step-.023,.124,.349,trim,false,true);
        face(u,front+.107,.201,step-.235,.024,.207,iron,false,true);
        face(u,front+.126,.2,step-.304,.022,.152,trim,false,true);
        for(const s of [-1,1]){
          const post=u+s*(step*.5-.068);
          face(post,front+.062,1.414,.118,.173,2.412,trim,false,true);
          face(post,front+.154,1.435,.023,.018,1.956,stone,false,true);
          face(post,front+.074,2.493,.134,.214,.134,stone,false,true);
        }
      }
    }
    face(0,front,2.567,w,.15,.11,stone,false,true);
    // 门楣围住门洞，不改变门扇、门槛或门牌的可见范围。
    for(const s of [-1,1]){
      const u=door+s*1.143;
      face(u,front+.039,1.306,.427,.129,2.507,trim,false,true);
      face(u,front+.112,1.327,.292,.035,2.097,iron,false,true);
      face(u,front+.14,1.327,.228,.031,2.014,trim,false,true);
      for(const y of [.177,2.463])face(u,front+.081,y,.484,.213,.169,stone,false,true);
    }
  }
  function tenement(b,i){
    if(b.production==='special')return;
    const shell=mode.shell=[];
    const exposure=StreetExposure.survey(city,b);
    shells.register(b.id,shell);
    BreachTrim.shell(b,true,shell);
    const h=b.height, x=(b.x0+b.x1+1)/2,z=(b.y0+b.y1+1)/2;
    mode.house={x,z};
    const glazing=opaqueDowntownWindows(b)?solidPane:pane;
    const glass=b.district==='downtown'||b.district==='sail-city';
    const dock=b.kind==='warehouse',oldRim=Math.hypot(Math.max(0,b.x0-99),Math.max(0,b.y0-94))<27;
    const red=b.district==='cape-village'||(b.district==='oldtown'||oldRim)&&i%4!==1;
    const ns=b.dir==='N'||b.dir==='S',sign=b.dir==='N'||b.dir==='W'?-1:1;
    const w=(ns?b.w:b.d)-.10,d=(ns?b.d:b.w)-.10;
    // 预览室内沿墙的外表面收口。街屋四边都比地契内收，东西向店面要换回世界轴。
    const halfX=(ns?w:d)/2,halfZ=(ns?d:w)/2;
    shell.wallBounds={x0:x-halfX,x1:x+halfX,z0:z-halfZ,z1:z+halfZ};
    const face=(u,v,y,l,t,height,c,lit=false,near=false)=>{
      return ns?box(x+u,y,z+v*sign,l,height,t,c,lit,near):
        box(x+v*sign,y,z+u,t,height,l,c,lit,near);
    };
    const generated=b.production==='standard'&&b.infill&&!b.fringe&&!b.marketShop&&
      !b.landmark&&!b.liveInterior&&!b.legacy&&b.district!=='oldtown';
    const profile=generated?selectFacade(b,red):null;
    const wall=profile&&(dock||glass)?cladding[(b.style.seed>>>9)%cladding.length]:
      glass?['#728899','#647e90','#8c949a','#839897'][i%4]:dock?'#809098':paint[Math.abs(i*7+Math.floor(x))%paint.length];
    // The distant shell spans the same lot from grade to the top slab.
    // The original floor, panel and damage records stay on this block.
    mode.house.block=kit.houseBlock(x,z,b.w-.1,h,b.d-.1,wall);
    const shopfront=streetShop(b),historic=b.marketShop||b.district==='oldtown'||b.district==='cape-village';
    const seed=b.style.seed>>>0;
    // 相接的山墙不挂窗饰，檐口在地块边界内相接。
    const joined=side=>{
      const u=side*(w*.5+.27);
      return !!city.buildingAt(ns?x+u:x,ns?z:z+u);
    };
    const leftJoined=historic||shopfront?joined(-1):false;
    const rightJoined=historic||shopfront?joined(1):false;
    const paintTone=new THREE.Color(wall);
    if(THREE.ColorManagement.legacyMode)paintTone.convertSRGBToLinear();
    const roof=red?'#a25940':glass?'#536671':dock?'#657987':'#918d80';
    // 入户凹廊按真实门洞对齐。整栋的镜头遮挡体从门楣起算，底层两翼由街面网格挡住。
    const door=(ns?b.entrance.x+.5-x:b.entrance.y+.5-z), jamb=.87;
    solid(x,z,b.w,h-2.44,b.d,2.44);
    // Do not fill the cabin behind the glass. Keep the existing camera
    // collision proxy above the entrance and all door/roof interaction data.
    const storey=h/b.floorCount;
    for(let floor=0;floor<b.floorCount;floor++){
      const base=floor*storey;
      face(0,0,base+storey-.087,w,d,.174,'#978979');
      for(const s of [-1,1]){
        face(0,s*(d/2-.18),base+storey-.256,w-.16,.233,.164,'#7b746d',false,true);
        face(s*(w/2-.18),0,base+storey-.256,.233,d-.596,.164,'#7b746d',false,true);
      }
      for(const s of [-1,1])for(const t of [-1,1])
        face(s*(w/2-.139),t*(d/2-.139),base+storey*.5,.128,.128,storey,'#887b70',false,true);
    }
    const fill=(u,span)=>face(u,d/2-.09,(storey-.174)/2,span,.18,storey-.174,wall);
    function bay(u,j,pitch,side,cross,bright,shop=false){
      if(pitch<=.01)return;
      const shape=templates[shop?'shop':profile?.frame??(glass?'shop':'street')];
      const v=side*((cross?w:d)/2-.09),a=cross?v:u,c=cross?u:v;
      const X=ns?x+a:x+c*sign,Z=ns?z+c*sign:z+a;
      const nx=cross?(ns?side:0):(ns?0:sign*side);
      const nz=cross?(ns?0:side):(ns?sign*side:0);
      const span=storey-.174,base=j*storey;
      function instance(t,y,l,depth,height,color,template){
        const p=X+nx*t,q=Z+nz*t;
        segment(pt(p-nz*l/2,y,q+nx*l/2),pt(p+nz*l/2,y,q-nx*l/2),
          depth,height,color,false,false,template);
      }
      // Tint only the solid frame. The red channel on a pane records whether
      // the room is lit and is read back by the interior streaming code.
      const loss=StreetExposure.shade(exposure,X,base+span*.5,Z,nx,nz);
      instance(0,base+span*.5,pitch,.18,span,StreetExposure.tint(exposure,loss,paintTone.clone()),shape);
      const tint=bright?litGlass:coolGlass;
      instance(.023,base+span*(.5+shape.mid),pitch*shape.width,.01,span*shape.h,tint,glazing);
      if(!j||dock||glass||pitch<1.7||j>3)return;
      const street=!cross&&side===1;
      const sill=base+span*(.5+shape.mid-shape.h*.5),height=span*shape.h;
      const fit=(source,y,width=pitch,scale=1)=>ornament(source,X+nx*.09,y,Z+nz*.09,nx,nz,width,scale);
      const index=Math.round(u/pitch+((cross?d-.36:w)/pitch-1)*.5);
      if(shape===templates.street){
        if(historic&&(street||(cross&&!(side<0?leftJoined:rightJoined))))fit(frontage.arch,sill+height);
        if(street&&(historic||shopfront)){
          // 铁栏布置在首个居住层，部分开间改用独立花架。高层留白。
          const garden=(index+j+(seed>>>4))%3===0;
          if(j===1&&!garden)fit(frontage.rail,sill);
          if(garden&&(j===1||!(seed&2)))fit(frontage.planter,sill-.041);
        }
      }else if(!cross&&(shape===templates.shop||shape===templates.tall)){
        fit(frontage.hood,sill,pitch*shape.width,height);
        if(j===1&&(index+seed)%3===0)fit(frontage.planter,sill+.012,pitch*shape.width);
      }
    }
    face(door,d*.5-.09,2.44+(storey-.174-2.44)/2,2*jamb,.18,storey-.174-2.44,wall);
    for(const s of [-1,1])face(door+s*.884,d*.5-.493,1.22,.049,.986,2.44,wall);
    const recess=d*.5;
    // The jambs and threshold remain behind the existing face. The return at
    // the back of each entry is darker, even with an open door.
    const lip=dock?'#56646b':glass?'#617881':'#a38c70';
    for(const s of [-1,1]){
      face(door+s*.884,recess-.206,1.215,.058,.044,2.43,lip,false,true);
      face(door+s*.884,recess-.91,1.215,.054,.042,2.43,'#443e39',false,true);
    }
    face(door,recess-.50,.035,1.74,1.01,.07,'#867862');
    face(door,recess-.071,.071,1.74,.098,.008,lip,false,true);
    face(door,recess-.164,.071,1.74,.026,.007,'#4c4542',false,true);
    face(door,recess-.51,2.456,1.722,.667,.039,'#665c53',false,true);
    const {px,pz,nx,nz}=BuildingDoors.mounting(b);
    const entry=EntryPanels.model(b);
    function mount(source,u,y,v,detail){
      const X=px+nz*u+nx*v,Z=pz-nx*u+nz*v;
      segment(pt(X-nz*.5,y,Z+nx*.5),pt(X+nz*.5,y,Z-nx*.5),1,1,0xffffff,false,detail,source);
    }
    mount(entry,0,0,0,false);
    for(const {source,matrix} of entry.markings){
      const e=matrix.elements;
      mount(source,e[12],e[13],e[14],true);
    }
    const wings=[[-w/2,door-jamb],[door+jamb,w/2]];
    for(const [a,b] of wings){
      const u=(a+b)/2;
      if(b>a)face(u,d*.5,.193,b-a,.12,.298,'#4d5559');
    }
    face(0,0,h-.12,w+.13,d+.15,.21,'#616570');
    face(0,0,h+.14,w+.08,d+.08,.28,roof);
    const finish=generated?b.style.seed>>>0:0;
    const deck=dock?['#798a91','#738992','#748282','#828a8b']:
      glass?['#617882','#526469','#758884','#5a6973']:['#847a6b','#687776','#847f74','#776f63'];
    face(0,0,h+.23,w-.35,d-.35,.18,red?'#bd7756':generated?deck[finish&3]:'#626969');
    if(red){
      // 双坡瓦顶
      const clay=generated?['#af6045','#995044','#b9714d','#8b5346'][finish&3]:'#af6045';
      const roofSide=(a,b)=>segment(a,b,w+.10,.19,clay);
      const at=(v,y)=>ns?pt(x,y,z+v):pt(x+v,y,z);
      for(const k of [-1,1]) roofSide(at(k*(d/2+.10),h+.24),at(0,h+1.08));
      face(0,0,h+1.17,w+.22,.25,.19,'#813b2f');
    }
    const roofPlan=RoofFixtures.house(b,red,dock,ns,sign,w,d,(x,y,z,l,h,t,c)=>box(x,y,z,l,h,t,c,false,true),generated);
    if(generated){
      const bb={x0:b.x0,z0:b.y0,w:b.w,d:b.d};
      const options=red?['ridge','solar','stagger','plain','row','vent']:dock?
        ['monitor','solar','duct','lantern','cistern','conservatory']:
        ['orchard','solar','conservatory','cistern','terrace','duct','lantern','monitor'];
      pendingRoofs.push({r:roofPlan,face,ns,sign,w,d,red,dock,bb,options,shell,house:mode.house});
    }
    for(const side of [-1,1]){
      const v=side*(d*.5+.075);
      for(let j=0;j<b.floorCount;j++){
        const lit=((i*13+j*5+(side+1)*2)%11)<4;
        if(j===0 && side===1) {
          if(b.address){
            const y=streetShop(b)?2.69:2.86;
            const p=ns?pt(x+door,y,z+sign*(v+.1)):pt(x+sign*(v+.1),y,z+door);
            addressPlates.push({text:b.address,p,dx:ns?0:sign,dz:ns?sign:0,shell});
          }
          if(streetShop(b)){
            for(const s of [-1,1])fill(door+s*(jamb+1.55)/2,1.55-jamb);
            marketFront(b,x,z,ns,sign,w,d,door,face,lit,bay,fill);
            continue;
          }
          const stripe=profile?profile.accent:dock?'#d9aa50':glass?['#e8af6a','#39afaa','#c8504e','#b19ad6'][i%4]:
            ['#cb674d','#488e83','#dfb673','#d47d5f'][i%4];
          for(const [a,c] of wings){
            if(c-a<.58){if(c>a)fill((a+c)*.5,c-a);continue;}
            const count=Math.max(1,Math.round((c-a)/2.7)),pitch=(c-a)/count;
            for(let k=0;k<count;k++)bay(a+(k+.5)*pitch,0,pitch,1,false,lit,true);
          }
          face(0,v,2.76,w*.99,.8,.21,stripe);
          shell.awnings=[{x:ns?x:x+sign*v,z:ns?z+sign*v:z,rx:ns?w*.495:.4,rz:ns?.4:w*.495,y:2.865}];
          face(0,v+.38,2.63,w*.99,.10,.115,stripe,glass,true);
        }else{
          const panes=streetBayCount(profile,w,false,glass),spacing=w/panes;
          for(let k=0;k<panes;k++){
            const bright=(lit&&(i+j+k)%4!==0)||(i*7+j+3*k)%13===1;
            bay((k-(panes-1)/2)*spacing,j,spacing,side,false,bright);
          }
        }
      }
    }
    for(const k of [-1,1])for(let j=0;j<b.floorCount;j++){
      const extent=d-.36;
      if(!j){
        const side=face(k*(w/2-.09),0,(storey-.174)/2,.18,extent,storey-.174,wall);
        if(side)side.streetWall=true;
        if(profile){
          // 首层侧墙用勒脚与端部石带收口，不越过前后转角。
          face(k*w/2,0,.204,.13,extent,.33,'#526267');
          face(k*w/2,0,.396,.16,extent,.055,profile.stone,false,true);
          for(const s of [-1,1])
            face(k*w/2,s*(extent*.5-.14),storey*.5+.11,.112,.28,storey-.59,profile.stone,false,true);
        }
        continue;
      }
      const n=streetBayCount(profile,extent,true),width=extent/n;
      for(let r=0;r<n;r++)bay((r-(n-1)*.5)*width,j,width,k,true,(i+j*7+k+r)%5===1);
    }
    if(profile)facadeRelief(b,profile,box);
    if(!dock&&!glass&&b.floorCount>1&&(historic||shopfront)){
      // 双层压檐转过街角。立柱布置在整跨外侧，顶端托住挑檐。
      const stone=historic?'#f4dcb5':'#d5d7c6',fascia=historic?'#975837':'#38585c';
      const top=h-.067,lo=storey-.141,high=h-.286;
      for(const [y,t,out,c] of [[top,.123,.3,stone],[h-.187,.114,.205,fascia],[h-.272,.056,.141,stone]]){
        const l=leftJoined?.049:out,r=rightJoined?.049:out;
        face((r-l)*.5,d/2+out*.5-.012,y,w+l+r,out+.024,t,c,false,true);
        for(const s of [-1,1]){
          if(s<0?leftJoined:rightJoined)continue;
          face(s*(w/2+out*.5-.009),-.013,y,out+.018,d-.026,t,c,false,true);
        }
      }
      if(!profile){
        for(const s of [-1,1]){
          const u=s*(w/2-.128);
          face(u,d/2+.061,(lo+high)/2,.249,.16,high-lo,stone,false,true);
          face(u,d/2+.147,(lo+high)/2,.108,.027,high-lo,fascia,false,true);
          for(const y of [lo+.112,high-.106])
            face(u,d/2+.084,y,.348,.212,.181,stone,false,true);
        }
        for(let j=1;j<b.floorCount;j++){
          face(0,d/2+.054,j*storey-.076,w,.128,.151,stone,false,true);
          face(0,d/2+.033,j*storey-.184,w,.088,.058,fascia,false,true);
        }
      }
    }
    mode.shell=mode.house=null;
  }
  city.fringe.lots.forEach(tenement);
  city.infill.forEach(tenement);
  // 只改变屋顶的排布顺序。壳体、门窗和原互动件仍按地契装配，构件回到各自的楼壳批次。
  for(const lot of district.order(pendingRoofs)){
    mode.shell=lot.shell;
    mode.house=lot.house;
    fitStreetRoof(lot);
  }
  mode.shell=mode.house=null;
  pendingRoofs.length=0;
  // 住宅单独紧排到一张图集，单面朝街，背面从室内不可见。
  finishSheet();
  for(const a of addressPlates)panel(a.text,'',a.p,a.dx,a.dz,1.04,.29,'#184947','#fff7de',a.shell);
  finishSheet();
}
