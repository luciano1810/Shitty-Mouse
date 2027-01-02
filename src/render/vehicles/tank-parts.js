// +Z 朝前，所有尺寸相对原车体、炮塔、俯仰轴或后坐轴。每个关节只缓存一组投影档。
const TankParts=(()=>{
  const cache=new Map(),pi=Math.PI;
  const paint=0x536e56,edge=0x91a36b,shade=0x30483e,deck=0x718960,black=0x17262b;
  const iron=0x3b4c50,steel=0x899390,cream=0xffe2aa,amber=0xffb337,glass=0x479aa7;
  let finish;
  function stock(id,pixels,make){
    if(cache.has(id))return cache.get(id);
    finish??=SURFACE3.apply(new THREE.MeshStandardMaterial({vertexColors:true}),'mixedProp',true);
    finish.__keep=true;
    const levels=pixels.map((cut,lod)=>{
      const parts=[],n=[20,12,8][lod];
      const add=(geo,c,x,y,z,kind='matte',rx=0,ry=0,rz=0)=>{
        RIG.addPart(parts,geo,c,x,y,z,rx,ry,rz);
        parts.at(-1).finish=SURFACE3.codes[kind];
      };
      function plate(c,x,y,z,w,h,d,rx=0,ry=0,rz=0,kind='matte'){
        const bevel=!lod&&Math.min(w,h,d)>.046&&Math.max(w,h,d)>.18;
        add(bevel?FORM3.bevel(w,h,d):new THREE.BoxGeometry(w,h,d),c,x,y,z,kind,rx,ry,rz);
      }
      function drum(c,x,y,z,r,h,axis='y',kind='metal',sides=n){
        add(RIG.cylG(r,r,h,sides),c,x,y,z,kind,axis==='z'?pi/2:0,0,axis==='x'?pi/2:0);
      }
      function tube(c,r,...pts){
        add(FORM3.tube(pts.map(p=>new THREE.Vector3(...p)),r,lod?5:8),c,0,0,0,'metal');
      }
      function shape(c,axis,sections,x=0,y=0,z=0,power=.36,facets=12,kind='matte'){
        const g=FORM3.loft(axis,sections,lod===2?8:facets,power,(i,a,b)=>{
          const v=.76+.24*i/(sections.length-1)+(axis==='z'?b*.073:0);
          return [v,v,v];
        });
        if(power<.6){
          const skin=g.toNonIndexed();
          skin.computeVertexNormals();
          add(skin,c,x,y,z,kind);
        }else add(g,c,x,y,z,kind);
      }
      make({plate,drum,shape,tube,add,n,lod});
      const geometry=RIG.bake(parts);
      geometry.__keep=true;
      return {geometry,pixels:cut};
    });
    const g=levels[0].geometry;
    g.lods=levels;
    cache.set(id,g);
    return g;
  }
  function mount(parent,id,pixels,make,count=0){
    const g=stock(id,pixels,make);
    const m=count?new THREE.InstancedMesh(g,finish,count):new THREE.Mesh(g,finish);
    m.name='tank:'+id;
    m.castShadow=m.receiveShadow=true;
    if(count){
      m.frustumCulled=false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    }
    parent.add(m);
    return m;
  }
  // 共用一片履带板。中远景仅保留履带包络，近处能看见胶垫、销轴和边齿。
  function track({plate,drum,lod}){
    plate(iron,0,0,0,.556,.071,.178,0,0,0,'metal');
    if(lod===2)return;
    plate(black,0,.039,0,.399,.026,.131,0,0,0,'rubber');
    if(!lod){
      drum(steel,0,0,-.073,.024,.586,'x','metal',6);
      for(const s of [-1,1])plate(steel,s*.239,.041,0,.055,.021,.122);
    }
  }
  function roadWheel({drum,plate,shape,n,lod}){
    drum(black,0,0,0,.294,.422,'x','rubber');
    drum(shade,0,0,0,.252,.443,'x','matte');
    drum(deck,0,0,0,.207,.476,'x','matte');
    if(lod===2)return;
    shape(iron,'x',[[.236,.167,.167],[.239,.157,.157],[.244,.121,.121],[.275,.085,.085]],
      0,0,0,1,n,'metal');
    drum(edge,.278,0,0,.059,.021,'x');
    if(lod)return;
    for(let j=0;j<8;j++){
      const a=pi*j/4;
      drum(steel,.25,.135*Math.cos(a),.135*Math.sin(a),.016,.024,'x','metal',6);
    }
    plate(cream,.239,.204,0,.005,.061,.025);
  }
  function idler({drum,lod}){
    drum(black,0,0,0,.304,.452,'x','rubber');
    drum(iron,0,0,0,.263,.482,'x');
    drum(edge,0,0,0,.135,.506,'x');
    if(!lod)for(let i=0;i<9;i++){
      const t=i*pi*2/9;
      drum(black,.244,.195*Math.cos(t),.195*Math.sin(t),.039,.015,'x','metal',8);
    }
  }
  const gauge=1.24,span=1.52,contacts=[];
  for(const x of [gauge,-gauge])for(let j=0;j<6;j++)contacts.push({x,y:0,z:span*(j*.4-1)});
  function drive(parent){
    const mat=new THREE.Matrix4(),R=.331,half=1.981,base=.561;
    // Uniform arc-length samples around both raised idlers. Two short ramps
    // join the bottom run to the idlers at the common tangent.
    const dz=half-span,dy=base-.384,angle=Math.atan2(dy,dz),ramp=Math.hypot(dz,dy);
    const arc=(pi-angle)*R,perimeter=2*(span+ramp+arc+half);
    const count=Math.round(perimeter/.178);
    const belt=mount(parent,'links',[111,39,0],track,count*2);
    const wheels=mount(parent,'rollers',[118,37,0],roadWheel,12);
    const idlers=mount(parent,'idlers',[118,37,0],idler,4);
    const side=new THREE.Matrix4().makeRotationY(pi);
    let previous,previousTurn;
    return (distance,turn=0,jounce,changed=false)=>{
      if(!changed&&previous===distance&&previousTurn===turn)return;
      previous=distance;previousTurn=turn;
      // 急转时外侧多走、内侧少走。按每条环带的弧长排布销轴，转角跨 ±π 也连续。
      for(let k=0;k<2;k++){
        const x=k?-gauge:gauge,travel=distance+x*turn;
        const offset=((travel%perimeter)+perimeter)%perimeter;
        for(let j=0;j<count;j++){
          const u=(offset+j*perimeter/count)%perimeter;
          const sign=u<perimeter/2?1:-1;
          const v=Math.min(u,perimeter-u);
          let a,z,y;
          if(v<half){a=0;z=v;y=base+R;}
          else if(v<half+arc){
            a=(v-half)/R;
            z=half+R*Math.sin(a);y=base+R*Math.cos(a);
          }else if(v<half+arc+ramp){
            const r=v-half-arc;
            a=pi-angle;
            z=half+R*Math.sin(angle)-r*Math.cos(angle);
            y=base-R*Math.cos(angle)-r*Math.sin(angle);
          }else{a=pi;z=perimeter*.5-v;y=.384-R;}
          let pitch=a*sign;
          // 每块下行带沿相邻负重轮插值，两端渐收至导轮。上行带及主动轮不随路沿跳动。
          if(jounce&&y<.271){
            const localZ=z*sign,t=(localZ+span)/(.4*span);
            const left=Math.max(0,Math.min(4,Math.floor(t)));
            const b=k*6+left,travelA=jounce[b],travelB=jounce[b+1];
            const mix=Math.max(0,Math.min(1,t-left));
            const fade=Math.min(1,(half+.117-Math.abs(localZ))/.58);
            const offset=travelA+(travelB-travelA)*mix;
            y+=offset*fade;
            const rise=fade<1?-Math.sign(localZ)*offset/.58:(travelB-travelA)/(.4*span);
            pitch-=Math.atan(rise);
          }
          mat.makeRotationX(pitch).setPosition(x,y,z*sign);
          belt.setMatrixAt(j+k*count,mat);
        }
        for(let j=0;j<6;j++){
          mat.makeRotationX(travel/.32).setPosition(x,.36+(jounce?.[k*6+j]||0),span*(j*.4-1));
          if(k)mat.multiply(side);
          wheels.setMatrixAt(j+k*6,mat);
        }
        for(let j=0;j<2;j++){
          mat.makeRotationX(travel/R).setPosition(x,base,j?half:-half);
          if(k)mat.multiply(side);
          idlers.setMatrixAt(j+k*2,mat);
        }
      }
      idlers.instanceMatrix.needsUpdate=wheels.instanceMatrix.needsUpdate=belt.instanceMatrix.needsUpdate=true;
    };
  }
  function hull({plate,shape,drum,tube,lod}){
    shape(shade,'z',[[-2.22,.768,.208,0,.724],[-1.94,1.001,.362,0,.677],
      [1.62,1.01,.355,0,.653],[2.24,.964,.235,0,.564],[2.48,.825,.125,0,.61]]);
    shape(deck,'z',[[-2.16,1.052,.123,0,1],[-1.96,1.272,.207,0,.954],
      [1.12,1.33,.198,0,.991],[1.56,1.29,.136,0,.936],[2.43,.964,.056,0,.694]]);
    plate(iron,0,.554,2.41,2.17,.168,.155);
    plate(black,0,1.167,-1.488,1.69,.051,1.04);
    for(const s of [-1,1]){
      const x=1.24*s;
      // Separate hanging skirt leaves reveal the road wheels and front sprocket.
      plate(shade,x,.984,-.05,.637,.085,4.24);
      const panels=lod===2?1:6;
      for(let i=0;i<panels;i++){
        const z=((i+.5)/panels-.5)*3.74;
        const c=i===0||i===4?paint:i===1?shade:deck;
        plate(c,1.543*s,.822,z,.149,.414,3.69/panels,0,0,-s*.11);
        if(!lod){
          plate(iron,1.629*s,.961,z,.042,.076,.382);
          for(const v of [-1,1])drum(steel,1.655*s,.961,z+.133*v,.021,.02,'x','metal',6);
          plate(shade,1.609*s,.675,z,.019,.028,.53);
        }
      }
      plate(paint,x,.921,2.139,.638,.119,.494,.39);
      plate(black,x,.719,2.342,.577,.335,.048,.17,0,0,'rubber');
      drum(iron,s*.86,1.04,2.043,.155,.257,'z');
      drum(steel,s*.86,1.04,2.166,.123,.061,'z');
      plate(iron,s*1.298,.979,-2.143,.185,.138,.086);
      if(lod===2)continue;
      drum(steel,s*1.298,.979,-2.187,.058,.012,'z');
      if(!lod)for(const dy of [-.037,.037])plate(iron,s*.86,1.04+dy,2.232,.182,.01,.013);
      plate(black,s*.86,.885,2.033,.214,.19,.19);
      plate(amber,x,.911,2.216,.56,.049,.107,.39);
      drum(paint,s*.535,.843,-2.263,.222,.824,'x','matte');
      for(const v of [-1,1])drum(steel,s*.535+v*.269,.843,-2.263,.23,.046,'x');
      plate(iron,s*1.279,1.092,-1.39,.425,.179,1.018);
      plate(black,s*1.279,1.186,-1.39,.363,.024,.892);
      plate(black,s*.662,.672,2.43,.222,.171,.107);
      if(lod===0){
        for(let i=0;i<10;i++)plate(steel,s*1.279,1.205,-1.774+i*.085,.337,.027,.027);
        tube(amber,.032,[s*.755,.71,2.484],[s*.72,.515,2.58],[s*.582,.515,2.58],[s*.564,.71,2.484]);
        for(const dx of [-.105,.105])tube(iron,.014,[.86*s+dx,.934,2.173],
          [.86*s+dx,1.179,2.23],[.86*s+dx,1.176,1.953]);
        for(const v of [-1,1])plate(cream,s*.427+v*.112,.918,1.929,.289,.015,.081,.29,v*.52);
      }
    }
    if(lod===2)return;
    for(let i=0;i<9;i++)plate(iron,0,1.21,-1.925+.109*i,1.6,.044,.049,.17);
    for(let j=-3;j<=3;j++)plate(j%2?black:amber,.239*j,.557,2.49,.238,.13,.014,0,0,-.22);
    plate(shade,0,1.104,1.36,.584,.137,.358,.17);
    plate(glass,0,1.117,1.541,.423,.074,.018,.17,0,0,'glass');
  }
  function turret({plate,shape,drum,tube,lod}){
    drum(iron,0,.081,0,1.018,.158);
    drum(shade,0,.166,0,.98,.103);
    // Offset octagonal sections give the cheeks a forward rake and sloped roof.
    shape(paint,'y',[[.15,.849,.99,0,.02],[.257,1.049,1.19,0,-.01],
      [.423,1.136,1.274,0,-.054],[.77,.934,1.075,0,.022],[.812,.86,.977,0,.041]],0,0,0,.47,12);
    for(const s of [-1,1]){
      shape(deck,'z',[[-.48,.123,.176],[-.09,.173,.239],[.414,.173,.221,0,.015],
        [.943,.159,.163,-s*.214],[1.159,.092,.107,-s*.375]],s*.99,.494,0,.39,8);
      plate(shade,1.063*s,.477,-.592,.108,.428,.626,0,0,-s*.14);
      if(lod===2)continue;
      for(const z of [-.716,-.519])for(const t of [-1,1])
        plate(cream,s*1.124,.51+t*.062,z,.022,.045,.171,t*.823);
      for(let j=0;j<3;j++){
        const x=(1.116-j*.052)*s,z=.352+j*.164;
        drum(iron,x,.654,z,.069,.184);
        drum(steel,x,.735,z,.074,.043);
        drum(black,x,.76,z,.057,.015);
      }
      if(!lod){
        tube(steel,.017,[s*.745,.73,-.509],[s*.745,.832,-.509],[s*.745,.832,.098],[s*.745,.733,.098]);
        for(const j of [-1,1])drum(steel,s*.787,.729,-.247+j*.32,.024,.027,'y','metal',6);
      }
    }
    // Rear basket, rolled tarpaulin and two leather retaining straps.
    plate(iron,0,.324,-1.387,1.788,.089,.517);
    drum(0x9c8662,0,.548,-1.409,.188,1.624,'x','cloth');
    for(const s of [-1,1])drum(0x5c4632,s*.533,.548,-1.409,.198,.074,'x','cloth');
    if(lod<2){
      for(const h of [.424,.634])plate(iron,0,h,-1.627,1.806,.039,.036);
      for(let j=-2;j<=2;j++)plate(iron,j*.439,.482,-1.612,.043,.358,.036);
    }
    drum(shade,-.42,.867,-.24,.361,.128);
    drum(paint,-.42,.982,-.24,.316,.143);
    drum(edge,-.42,1.069,-.24,.345,.05,'y','matte');
    drum(deck,-.42,1.112,-.24,.296,.048,'y','matte');
    plate(shade,.397,.902,.188,.344,.25,.282);
    plate(glass,.397,.927,.337,.261,.121,.029,0,0,0,'glass');
    if(lod<2){
      for(let i=0;i<8;i++){
        const a=i*pi/4;
        plate(glass,-.42+Math.sin(a)*.315,.983,-.24+Math.cos(a)*.315,.146,.078,.032,0,a,0,'glass');
      }
      tube(steel,.021,[-.528,1.125,-.244],[-.528,1.196,-.244],[-.313,1.196,-.244],[-.313,1.125,-.244]);
      drum(iron,.625,.85,-.754,.086,.215);
      tube(black,.014,[.625,.946,-.754],[.635,1.652,-.802],[.602,2.236,-.946]);
      drum(amber,.602,2.212,-.94,.024,.077);
    }
  }
  function mantlet({shape,drum,lod}){
    shape(shade,'z',[[-.342,.458,.281],[-.071,.423,.304],[.181,.325,.227],[.293,.194,.18]],0,0,0,.54);
    drum(iron,0,0,.287,.194,.141,'z');
    if(lod===0)for(let j=0;j<5;j++)drum(black,0,0,.174+j*.039,.219-j*.005,.019,'z','rubber');
  }
  function barrel({drum,shape,n,lod}){
    drum(steel,0,0,.593,.129,.846,'z');
    drum(paint,0,0,1.668,.125,1.864,'z','matte');
    shape(deck,'z',[[.866,.126,.126],[.928,.189,.189],[1.411,.189,.189],[1.508,.124,.124]],0,0,0,1,n);
    if(lod<2){
      for(const z of [.946,1.373])drum(iron,0,0,z,.195,.042,'z');
      for(const z of [2.222,2.341])drum(cream,0,0,z,.129,.068,'z','matte');
    }
    // Return the muzzle lip into the bore. The dark cap sits behind it.
    shape(iron,'z',[[2.55,.119,.119],[2.684,.178,.178],[3.047,.178,.178],
      [3.139,.157,.157],[3.143,.111,.111],[2.887,.111,.111]],0,0,0,1,n,'metal');
    drum(0x090f13,0,0,2.898,.11,.015,'z','rubber');
    shape(steel,'z',[[3.022,.179,.179],[3.026,.182,.182],[3.061,.182,.182],
      [3.061,.159,.159],[3.023,.159,.159]],0,0,0,1,n,'metal');
  }
  function fit(chassis,tower,axis,gun,runningGear=chassis){
    mount(chassis,'hull',[301,97,0],hull);
    mount(tower,'armour',[211,62,0],turret);
    mount(axis,'mantlet',[116,31,0],mantlet);
    mount(gun,'tube',[216,64,0],barrel);
    const roll=drive(runningGear);
    roll(0);
    return roll;
  }
  // A static pose for a disabled vehicle. Reuse wheel instances, armour
  // and weapon joints without mutating materials on live pursuit units.
  let soot;
  function wreck(){
    const frame=new THREE.Group(),tower=new THREE.Group(),axis=new THREE.Group(),gun=new THREE.Group();
    frame.name='tank:wreck';
    frame.add(tower);tower.add(axis);axis.add(gun);
    fit(frame,tower,axis,gun);
    tower.position.set(-.42,1.42,-.28);
    tower.rotation.set(.084,-.91,.263,'YXZ');
    axis.position.set(0,.52,1.24);axis.rotation.x=.355;
    gun.position.z=-.4;
    const belt=frame.getObjectByName('tank:links'),matrix=new THREE.Matrix4();
    // First links on the right slip down from the front idler.
    for(let j=0;j<16;j++){
      matrix.makeRotationY(.46*Math.sin(j*.34)).setPosition(1.55+.34*Math.sin(j*.32),.049,2.43-j*.157);
      belt.setMatrixAt(j,matrix);
    }
    belt.instanceMatrix.needsUpdate=true;
    soot??=SURFACE3.apply(new THREE.MeshStandardMaterial({vertexColors:true,color:0x352923}),'mixedProp',true);
    soot.__keep=true;
    frame.traverse(o=>{if(o.isMesh)o.material=soot;});
    mount(frame,'fractured-deck',[150,50,0],({plate,drum,tube,lod})=>{
      drum(0x211f20,.14,1.191,.32,.696,.025);
      for(let j=0;j<11;j++){
        const a=j*pi/6;
        plate(j%2?0x4a3833:0x302d28,.1+.625*Math.sin(a),1.253,.31+.625*Math.cos(a),
          .266,.24+.123*Math.cos(j*5),.087,.42*Math.cos(j*7),a,.23,'metal');
      }
      plate(0x5a4535,1.49,.47,.694,.089,.762,1.128,.22,.29,-.74,'metal');
      if(lod<2){
        tube(0x44251f,.037,[1.34,.89,1.21],[1.735,.58,1.47],[1.662,.121,1.47],[1.83,.057,1.618]);
        for(let j=0;j<6;j++)plate(0x9f582e,.39+j*.07,1.222,.75+j*.032,.065,.02,.149,.17,.412);
      }
    });
    return frame;
  }
  return {fit,wreck,contacts};
})();
