// White Sail Airport. Distances in metres. s follows the runway south-west;
// t increases inland. The apron and stands use the terminal's rigid frame,
// while the runway and taxiways use surveyed chainage. Both are in metres.
const TIDE_AIRFIELD=(()=>{
  'use strict';
  const {Kit,branch,PI}=TIDE_KIT;
  const {axis,survey,world,runway:rw,terminal}=TIDE_SITE;
  const L=rw.length,angle=Math.atan2(-rw.uz,rw.ux),H=.03,TAU=2*PI;
  const [north,south]=rw.links;
  const width=rw.width,edge=width*.5,turn=16;
  const offset=survey(...rw.parallel[0]).t,apron=survey(...rw.apron[0]).t;
  const [taxiStart,taxiEnd]=rw.apron.map(p=>survey(...p).s);
  const apronV=TIDE_SITE.local(...rw.apron[0])[1];
  const quarter=PI*.5,clamp=(v,l=0,h=1)=>Math.max(l,Math.min(h,v));
  const ink=0x283640,rubber=0x222a2d,steel=0x8998a0,pale=0xd3d8d6,
    paint=0xe6e1d0,amber=0xd9a63a,vermilion=0xda583d,blue=0x34617b,
    turquoise=0x178087,slate=0x586469,fluor=0xffefca;
  const plane=new THREE.PlaneGeometry(1,1).rotateX(-quarter);
  let root,elapsed=0,ready=false,ops,tow;
  const areas=[],operations=[],lamps=[];
  const clampDelta=d=>Number.isFinite(d)?clamp(d,0,.125):0;
  const dist2=(x,z,p)=>(x-p.x)**2+(z-p.z)**2;

  // Preserve the drawing order of turf, paving, joints, paint and signs,
  // but fit every layer into three millimetres either side of walkHeightAt.
  // This also covers airfield_ops, which shares patch(), bar() and stencil().
  const pavementY=layer=>H+(layer-H)*(layer<=H ? .2 : 1/3);
  function patch(k,x,z,w,d,y,color,kind='stone',heading=0){
    const m=new THREE.Matrix4().makeRotationY(-heading).setPosition(x,pavementY(y),z);
    m.scale(new THREE.Vector3(w,1,d));
    k.piece(plane,m,color,kind);
  }
  function bar(k,a,b,width,y,color,kind){
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
    if(len>.001)patch(k,(a[0]+b[0])/2,(a[1]+b[1])/2,len,width,y,color,kind,Math.atan2(dz,dx));
  }
  function arc(s,t,r,start,sweep,n=16){
    const pts=[];
    for(let i=0;i<=n;i++){
      const a=start+sweep*i/n;
      pts.push([s+Math.cos(a)*r,t+Math.sin(a)*r]);
    }
    return pts;
  }
  // Share both endpoints across consecutive curved tiles. This avoids
  // pinholes even from a near-horizontal camera at mouse height.
  function strip(k,pts,width,y,color,kind='stone',shift=0){
    const xyz=[],normal=[],indices=[];
    const top=pavementY(y);
    for(let i=0;i<pts.length;i++){
      const [x,z]=pts[i],a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)];
      const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)||1;
      for(const v of [shift-width/2,shift+width/2]){
        xyz.push(x-v*dz/len,top,z+v*dx/len);normal.push(0,1,0);
      }
      if(i){const a=2*i-2;indices.push(a,a+1,a+2,a+2,a+1,a+3);}
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));
    g.setIndex(indices);
    k.piece(g,new THREE.Matrix4(),color,kind);
  }
  function area(name,x,z,r,range,make,runwayFrame=false){
    const group=branch(root,name),k=new Kit(group,55);
    const [ox,oz]=runwayFrame?rw.a:terminal.origin;
    // Bake static pieces into world space, including every breakable's bounds.
    k.at(ox,0,oz,runwayFrame?angle:-terminal.yaw,()=>make(k,group));
    k.finish();
    group.visible=false;
    areas.push({group,x,z,r2:(range+r)**2});
    return group;
  }
  function piece(k,type,x,z,w,d,height,draw,base=H,yaw=0,disc=false){
    const o=CITYPARTS.asset(type,'airfield');
    k.object(o,()=>k.at(x,base,z,yaw,()=>draw(k,o)));
    const m=new THREE.Matrix4().makeRotationY(yaw).setPosition(x,base,z).premultiply(k.matrix).elements;
    const a=Math.atan2(-m[2],m[0]),c=Math.abs(m[0]),s=Math.abs(m[2]);
    CONTACT3.cityPart(m[12],m[14],w,d,m[13],height,a,disc,o);
    CITYPARTS.bounds(o,m[12],m[13],m[14],disc?w:w*c+d*s,height,disc?d:d*c+w*s);
    return o;
  }
  function pointLight(parent,u,y,v,color,energy,distance,owner){
    const [x,z]=world(u,v);
    const lamp=new THREE.PointLight(color,0,distance,2);
    lamp.position.set(x,y,z);
    parent.add(lamp);lamps.push({lamp,energy,owner});
    return lamp;
  }
  function stencil(k,x,z,text,width,depth,h,yaw,color=paint){
    const glyphs={0:'abcedf',1:'bc',2:'abged',3:'abgcd',4:'fgbc',
      5:'afgcd',6:'afgcde',7:'abc',8:'abcdefg',9:'abfgcd'};
    const cell=width/text.length;
    k.at(x,0,z,yaw,()=>{
      for(let i=0;i<text.length;i++){
        const u=cell*(i-(text.length-1)*.5),w=cell*.79,thick=w*.176;
        const bars=glyphs[text[i]]||'';
        for(const [mark,s] of [['a',-1],['g',0],['d',1]]){
          if(bars.includes(mark))patch(k,u,zBias(s),w-.045*cell,thick,h,color);
        }
        for(const [mark,dx,dz] of [['b',1,-1],['c',1,1],['e',-1,1],['f',-1,-1]]){
          if(bars.includes(mark))patch(k,u+dx*(w-thick)*.5,dz*depth*.25,thick,
            depth*.5-thick*.74,h+.0003,color);
        }
        if(text[i]==='1')bar(k,[u+w*.457,-depth*.465],[u-.053*w,-depth*.35],thick,h,color);
        function zBias(s){return s*(depth-thick)*.5;}
      }
    });
  }
  // The L-turns are also the actual tug/aircraft centrelines.
  const eastLoop=arc(L-22,15,15,-quarter,PI,30);
  const westLoop=arc(22,15,15,quarter,PI,30);
  const toApron=arc(south+turn,offset+turn,turn,-quarter,-quarter);
  const atApron=arc(south-turn,apron-turn,turn,0,quarter);
  const offApron=arc(north+turn,apron-turn,turn,quarter,quarter);
  const toThreshold=arc(north-turn,offset+turn,turn,0,-quarter);
  // Keep the whole pattern visible at distance. Only nearby lenses need
  // spill on wheels and pavement. k.matrix includes the reversed threshold.
  const markers=[],markerPool=[];
  let markersMinX=Infinity,markersMaxX=-Infinity,markersMinZ=Infinity,markersMaxZ=-Infinity;
  function marker(k,x,y,z,color,owner){
    const p=new THREE.Vector3(x,y,z).applyMatrix4(k.matrix);
    if(p.x<markersMinX)markersMinX=p.x;if(p.x>markersMaxX)markersMaxX=p.x;
    if(p.z<markersMinZ)markersMinZ=p.z;if(p.z>markersMaxZ)markersMaxZ=p.z;
    markers.push({p,color,owner});
  }
  const _nearM=[null,null,null,null,null],_nearD=[1e9,1e9,1e9,1e9,1e9];
  function runwayLights(eye,on){
    if(on<=.01 || eye.x<markersMinX-12 || eye.x>markersMaxX+12 || eye.z<markersMinZ-12 || eye.z>markersMaxZ+12){
      for(let i=0;i<markerPool.length;i++)if(markerPool[i])markerPool[i].intensity=0;
      return;
    }
    let found=0;
    for(let k=0;k<5;k++){_nearM[k]=null;_nearD[k]=100;}
    for(let i=0;i<markers.length;i++){
      const m=markers[i];
      if(m.owner?.broken)continue;
      const dx=m.p.x-eye.x,dz=m.p.z-eye.z,d2=dx*dx+dz*dz;
      if(d2>=_nearD[4])continue;
      let pos=4;
      while(pos>0&&d2<_nearD[pos-1]){_nearD[pos]=_nearD[pos-1];_nearM[pos]=_nearM[pos-1];pos--;}
      _nearD[pos]=d2;_nearM[pos]=m;
      if(found<5)found++;
    }
    const cutoff=found>4?_nearD[4]:100;
    for(let i=0;i<4;i++){
      const m=_nearM[i];
      if(!m){if(markerPool[i])markerPool[i].intensity=0;continue;}
      if(!markerPool[i]){
        markerPool[i]=new THREE.PointLight(0xffffff,0,1.32,2);
        root.add(markerPool[i]);
      }
      const lamp=markerPool[i],d2=_nearD[i];
      lamp.position.copy(m.p);lamp.color.setHex(m.color);
      lamp.intensity=.24*on*(1-THREE.MathUtils.smoothstep(d2,.6*cutoff,cutoff));
    }
  }
  function inset(k,x,z,color,level=.097){
    // Freestanding approach lights can be knocked over. Embedded taxiway
    // lights remain flush and add no blockers to the wheel path.
    if(level>.18){
      const owner=piece(k,'light',x,z,.154,.154,level+.053,k=>{
        k.cyl(0,level*.47,0,.048,level,slate);
        k.cyl(0,level+.02,0,.078,.066,color,'emit');
      },H,0,true);
      marker(k,x,H+level+.02,z,color,owner);
      return;
    }
    // Flush metal bezel and lens. Stock lights used to rise by up to 196 mm
    // with no corresponding body, so the player's feet disappeared in them.
    k.cyl(x,H-.0005,z,.098,.005,slate);
    k.cyl(x,H+.002,z,.074,.002,color,'emit');
    marker(k,x,H+.068,z,color);
  }
  function runway(k){
    // Continuous turf and drainage swales between parallel paved lanes (with mowed grass bands).
    patch(k,L/2,9,L+62,56,.015,0x6e7b54,'foliage');
    for(let gx=-16;gx<L+20;gx+=14){
      patch(k,gx,9,7,54,.0156,0x78855c,'foliage');
    }
    const inland=apron-37;
    patch(k,(taxiStart+taxiEnd)*.5,37+inland*.5,taxiEnd-taxiStart+27,inland,.015,0x6e7b54,'foliage');
    for(let gx=taxiStart-6;gx<taxiEnd+8;gx+=14){
      patch(k,gx,37+inland*.5,7,inland-2,.0156,0x77845b,'foliage');
    }
    patch(k,L/2,-19.17,L+61,1.13,.019,slate,'asphalt');
    patch(k,L/2,0,L+53,width+5.4,.019,0x9a9f99,'stone');
    patch(k,L/2,0,L+50,width+1.71,.022,0x505b5b,'asphalt');
    patch(k,L/2,0,L,width,.026,0x40494e,'asphalt');
    patch(k,L/2,offset,L-43,13.8,.023,0x5b6668,'asphalt');
    patch(k,L/2,offset,L-42,11.75,.025,0x525c5f,'asphalt');
    for(const pts of [eastLoop,westLoop,toApron,toThreshold]){
      strip(k,pts,13.06,.027,0x596367,'asphalt');
    }
    for(const s of [north,south]){
      const arr=arc(s+(s===north?turn:-turn),offset+turn,turn,-quarter,(s===north?-1:1)*quarter);
      strip(k,arr,13.08,.027,0x596367,'asphalt');
      strip(k,arr,.19,.035,amber,'asphalt');
    }
    for(let i=0;i<=L+1;i+=14){
      patch(k,i,0,.027,width,.028,0x30383b,'asphalt');
      patch(k,i+3,offset,.039,11.68,.029,0x3f4c50,'asphalt');
    }
    for(const t of [-5.43,5.43]){
      patch(k,L/2,t,L,.035,.029,0x344046,'asphalt');
    }
    for(let i=44;i<L-40;i+=13.8){
      patch(k,i,0,7.11,.319,.036,0xe3e3d9);
    }
    for(const sign of [-1,1]){
      for(const [u,v] of [[0,10],[33,L-33],[L-10,L]])
        patch(k,(u+v)*.5,sign*(edge-.415),v-u,.265,.036,paint);
      for(let i=4;i<L;i+=10){
        if(Math.abs(i-22)<12||Math.abs(i-L+22)<12)continue;
        inset(k,i,sign*(edge+.54),i>L-82?0xffc75c:0xfff4d8);
      }
      for(const [start,end] of [[26,north-17],[north+17,south-17],[south+17,L-25]]){
        if(end<=start)continue;
        for(const t of [0,.184])patch(k,(start+end)/2,offset+sign*(5.31+t),
          end-start,.089,.032,amber,'asphalt');
      }
      for(let i=27;i<L-20;i+=10){
        if(sign===1&&rw.links.some(s=>Math.abs(i-s)<17))continue;
        inset(k,i,offset+sign*6.54,0x5fbeff,.143);
      }
    }
    for(let i=22;i<L-21;i+=7.7)patch(k,i,offset,.167,.167,.038,0x5efeb5,'emit');
    patch(k,L/2,offset,L-44,.204,.0353,amber,'asphalt');
    for(const pts of [eastLoop,westLoop,toApron,toThreshold])strip(k,pts,.218,.0352,amber,'asphalt');
    for(let end=0;end<2;end++){
      k.at(end?L:0,0,0,end?PI:0,()=>{
        patch(k,.51,0,.88,width-.75,.036,paint);
        for(let j=0;j<9;j++)inset(k,-.55,(j-4)*2.6,end?0xff574c:0x6cfdb4,.036);
        for(const sign of [-1,1]){
          for(let i=0;i<6;i++)patch(k,5.82,sign*(1.527+i*1.61),7.431,.861,.036,paint);
          for(let i=0;i<3;i++){
            const x=-5-i*7.01;
            bar(k,[x,0],[x-3.74,sign*9.4],.64,.036,amber);
          }
          patch(k,53,sign*5.83,12.1,2.71,.036,paint);
          for(let j=0;j<2;j++){
            patch(k,84.7,sign*(4.91+j*1.196),6.38,.655,.036,paint);
            patch(k,118.8,sign*(4.91+j*1.196),6.38,.655,.036,paint);
          }
          // Tire shadows vary by track, rather than one solid black stripe.
          for(let j=0;j<14;j++){
            const l=24+((j*19+end*37)%65);
            patch(k,57+l*.5+8*Math.sin(j*5),sign*(2.56+j*.064),l,.063,
              .0301+j*.000046,j%2?0x30383a:0x374046,'asphalt',.00174*Math.cos(j*4.25));
          }
          for(let j=0;j<4;j++)inset(k,-29.5,sign*(1.12+j*2.38),0xfef0ce,.314);
          for(let j=0;j<3;j++)inset(k,80+j*.783,sign*15.46,j<2?0xf98666:0xfff6e7,.224);
        }
        stencil(k,19.742,0,rw.numbers[end],7.94,10.932,.037,-quarter);
      });
    }
    ops.airside(k);
  }
  // Level connectors span the infield. Curved fillets and the travelling
  // aircraft use the same tangent points at both ends of each connector.
  function taxiLink(k,s){
    const mid=(offset+apron)*.5,start=offset+turn,end=apron-turn;
    patch(k,s,mid,13.06,apron-offset,.0264,0x5d686a,'asphalt');
    patch(k,s,mid,.2,end-start+.04,.0357,amber,'asphalt');
    for(let t=start+1;t<end;t+=6.4)patch(k,s,t,.169,.169,.039,0x57e2af,'emit');
    for(const side of [-1,1]){
      for(const d of [5.91,6.13])patch(k,s+side*d,mid,.102,end-start,.034,amber,'asphalt');
      for(let t=start+3;t<end;t+=7.65)inset(k,s+side*6.84,t,0x5ac4ff,.11);
    }
  }

  // Service lanes pass under the boarding galleries and behind both tails.
  // The first and last points coincide but there are no zero-length segments.
  const servicePath=[
    ...arc(7.95,52.35,5.9,PI,quarter,12),
    ...arc(60.6,52.35,5.9,-quarter,quarter,12),
    ...arc(60.6,84.6,5.9,0,quarter,12),
    ...arc(7.95,84.6,5.9,quarter,quarter,12),
    [2.05,52.35]
  ];
  // Baggage exit, marked crossing and ground-level fork. Both ramps and
  // the taxiway are reachable in the same apron frame as the tow vehicles.
  function baggageWalk(k){
    const path=TIDE_T1.apronRoute(),[door,fork,bend,,,turnoff,join]=path;
    const ramp=TIDE_T1.ramp,west=TIDE_T1.gates[0].x-ramp.offset;
    function guide(points){
      strip(k,points,1.24,.0364,0x376d6c);
      for(const edge of [-.55,.55])strip(k,points,.075,.0372,paint,'stone',edge);
    }
    guide(path.slice(0,4));
    guide([[west,fork[1]],fork]);
    for(const g of TIDE_T1.gates){
      const u=g.x-ramp.offset;
      guide([[u,fork[1]],[u,ramp.toe]]);
    }
    for(let i=0;i<7;i++)patch(k,door[0],45.08+i*.45,1.12,.206,.038,paint);
    // Keep the vehicle lane intact. The runway spur runs along its edge
    // and turns into the northern taxiway on the existing centreline.
    const edge=turnoff[1];
    guide([...path.slice(3,-1),[join[0],join[1]-5.8]]);
    const tip=(x,z,dx,dz)=>{
      for(const s of [-1,1])bar(k,[x-.41*dx+s*.32*dz,z-.41*dz-s*.32*dx],[x,z],.09,.0387,amber);
    };
    for(let x=west+3;x<fork[0]-1;x+=4.5)tip(x,fork[1],-1,0);
    for(let x=70;x<turnoff[0];x+=5)tip(x,edge,1,0);
    for(let z=edge+4;z<join[1]-6;z+=4.6)tip(join[0],z,0,1);
    for(const z of [51.5,55,58.5])tip(door[0],z,0,1);
    k.sign(door[0],.033,43.68,4.31,.88,'↑ 跑道     机位 01 · 02 →','RUNWAY      /      STANDS',PI,'#163b45','#ffdc87',null,-quarter);
    k.sign(door[0],.033,57.62,2.92,.73,'←  跑道 21','RUNWAY 21',PI,'#163b45','#ffdc87',null,-quarter);
    k.sign(join[0],.033,join[1]-7.18,3.92,.92,'↑  跑道 21','TAXIWAY    /    RWY 21',PI,'#943c32','#fff1bf',null,-quarter);
  }
  function apronFloor(k){
    // The same T1-local outline drives the base map and the concrete pour.
    const poly=rw.apronSurface;
    const raw=poly.map(p=>new THREE.Vector2(...p));
    const geometry=new THREE.BufferGeometry(),vertices=[],normals=[];
    for(const [x,z] of poly){vertices.push(x,pavementY(.022),z);normals.push(0,1,0);}
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
    geometry.setIndex(THREE.ShapeUtils.triangulateShape(raw,[]).flatMap(([a,b,c])=>[c,b,a]));
    k.piece(geometry,new THREE.Matrix4(),0x999e9b,'stone');
    // Break each concrete joint at the actual perimeter, including the recess
    // at the airport station. These are surface markings, not raised kerbs.
    for(const side of [0,1]){
      const bounds=poly.map(p=>p[side]);
      for(let at=Math.min(...bounds)+3.125;at<Math.max(...bounds);at+=6.25){
        const cuts=[];
        for(let i=0;i<poly.length;i++){
          const p=poly[i],q=poly[(i+1)%poly.length];
          if((p[side]>at)===(q[side]>at))continue;
          cuts.push(p[1-side]+(q[1-side]-p[1-side])*(at-p[side])/(q[side]-p[side]));
        }
        cuts.sort((a,b)=>a-b);
        const xy=v=>side?[v,at]:[at,v];
        for(let i=0;i<cuts.length-1;i+=2)bar(k,xy(cuts[i]),xy(cuts[i+1]),.023,.0236,0x727c7b);
      }
    }
    const yardRoad=[[66.5,60.2],[103,60.2],[114,60.2],[145.5,60.2]];
    strip(k,servicePath,3.18,.028,0x5d6464,'asphalt');
    strip(k,yardRoad,3.18,.0284,0x5d6464,'asphalt');
    for(const side of [-1,1]){
      strip(k,servicePath,.088,.033,paint,'stone',1.423*side);
      strip(k,yardRoad,.088,.0331,paint,'stone',1.423*side);
    }
    for(const u of [15,34,53]){
      bar(k,[u-1.12,45.72],[u,46.45],.17,.035,paint);
      bar(k,[u-1.12,47.18],[u,46.45],.17,.035,paint);
    }
    for(const g of TIDE_T1.gates){
      const u=g.axis, v=69;
      const outline=[[-6.8,-15.5],[6.4,-15.5],[6.4,-4.6],[15.38,.4],[15.38,9.49],
        [6.6,11.21],[6.6,16.78],[-6.6,16.78],[-6.6,11.21],[-15.38,9.49],
        [-15.38,.4],[-6.8,-4.6],[-6.8,-15.5]].map(([x,z])=>[u+x,v+z]);
      strip(k,outline,.163,.033,vermilion);
      strip(k,outline,.056,.0335,paint,'stone',.122);
      const join=apronV-turn;
      patch(k,u,(v-13+join)*.5,.181,join-v+13,.034,amber);
      for(const z of [-11.6,-9.57,-7.49])patch(k,u,v+z,2.15,.141,.0344,amber);
      // The pushback alignment meets the parallel lane tangentially.
      const lead=arc(u+turn,join,turn,PI,-quarter,22);
      strip(k,lead,11.04,.0262,0x848f8b,'asphalt');
      strip(k,lead,.18,.0354,amber);
      patch(k,u,v-17.81,4.691,2.379,.033,ink);
      stencil(k,u,v-17.81,g.id,3.54,1.834,.035,PI,amber);
      for(const [x,z,w,d] of [[0,-9.57,.731,.867],[-2.91,2.03,1.31,1.186],[2.91,2.03,1.31,1.186]]){
        patch(k,u+x,v+z,w,d,.039,0x585e61,'shadow');
        for(const s of [-1,1])piece(k,'chock',u+x,v+z+s*d*.42,w*.66,.136,.15,k=>{
          k.box(0,.075,0,w*.66,.15,.136,amber);
          k.box(0,.083,0,w*.19,.155,.139,rubber);
        });
      }
    }
    // Service parking is clear of the rail entrance and hangar doorway.
    for(const u of [107,114,121,128]){
      patch(k,u,48.95,.119,16.812,.034,paint);
      if(u<128)patch(k,u+3.5,40.57,7,.117,.034,paint);
    }
    for(let i=-4;i<=4;i++)patch(k,109.5+i*.473,60.2,.266,2.88,.034,paint);
    for(let i=0;i<7;i++)patch(k,2.05,62.18+i*.314,2.768,.171,.034,paint);
    for(let i=0;i<6;i++)patch(k,49.54+i*.314,46.45,.181,2.778,.034,paint);
    ops.stands(k);
    baggageWalk(k);
    // Keep a continuous paved route from the maintenance door to the apron.
    const hangarLead=[[134,48],...arc(134-turn,apronV-turn,turn,0,quarter,22)];
    strip(k,hangarLead,11.04,.0263,0x848f8b,'asphalt');
    strip(k,hangarLead,.18,.0356,amber);
  }
  function apronGuide(k){
    const span=taxiEnd-taxiStart,mid=(taxiStart+taxiEnd)*.5;
    patch(k,mid,apron,span,13.77,.027,0x7e8785,'asphalt');
    const gaps=[[taxiStart,north-turn],[north+turn,south-turn],[south+turn,taxiEnd]];
    for(const [x0,x1] of gaps){
      if(x1>x0)patch(k,(x0+x1)/2,apron-6.26,x1-x0,.123,.035,amber);
    }
    for(const s of rw.links){
      taxiLink(k,s);
      const bend=arc(s+(s===north?-turn:turn),apron-turn,turn,quarter,(s===north?-1:1)*quarter);
      strip(k,bend,13.06,.029,0x788280,'asphalt');
      strip(k,bend,.185,.035,amber);
    }
    for(const pts of [atApron,offApron]){
      strip(k,pts,13.06,.028,0x788280,'asphalt');
      strip(k,pts,.195,.035,amber);
    }
    patch(k,mid,apron,span,.22,.0359,amber);
    for(let i=taxiStart+2;i<taxiEnd;i+=7.93){
      if(rw.links.every(s=>Math.abs(i-s)>17.1))inset(k,i,apron-6.91,0x59c8ff,.108);
      patch(k,i,apron,.146,.163,.038,0x5cdebc,'emit');
    }
    // Flush location signs share ownership with their posts and lettering.
    for(const [i,s] of rw.links.entries())for(const end of [0,1]){
      const t=end?apron-turn-2.3:offset+turn+2.3;
      const side=i?-1:1;
      piece(k,'sign',s+side*10.02,t,2.895,.323,.755,k=>{
        for(const d of [-1,1])k.box(d*.97,.137,0,.116,.273,.14,steel,'metal');
        k.box(0,.49,0,2.835,.657,.274,rubber,'metal');
        for(const f of [-1,1])k.sign(0,.494,.141*f,2.707,.514,
          end?'A'+(i+1)+'   T1':'21 — 03','',f>0?0:PI,
          end?'#e9b941':'#b33a35',end?'#162932':'#fff2db',null);
      });
    }
  }
  function safetyLamp(k,group,x,z,height,yaw){
    const owner=piece(k,'lamp',x,z,.606,.606,height,k=>{
      k.box(0,.443,0,.643,.856,.629,slate);
      k.cyl(0,height*.482,0,.145,height*.945,pale,'metal',0,0,.515);
      k.box(0,height-.633,0,2.142,.119,.127,steel,'metal');
      for(const d of [-.769,0,.769]){
        k.box(d,height-.369,.145,.635,.421,.405,oldMetal,'metal',0,-.491);
        k.box(d,height-.455,.334,.518,.292,.045,fluor,'emit',0,-.491);
      }
      k.cyl(0,height-.02,0,.093,.154,vermilion,'emit');
      for(const h of [.376,.62])k.box(0,h,0,.646,.095,.642,amber);
    },H,yaw,true);
    // The housing is only 33 cm in front of the mast. Aim the beam
    // towards the apron instead of moving its origin out over the pavement.
    const along=d=>world(x+Math.sin(yaw)*d,z+Math.cos(yaw)*d);
    const [sx,sz]=along(.41),[tx,tz]=along(height*.58);
    const flood=new THREE.SpotLight(0xffefcd,0,height*1.86,.93,.46,2);
    flood.position.set(sx,H+height-.51,sz);
    flood.target.position.set(tx,H,tz);
    group.add(flood);
    lamps.push({lamp:flood,energy:5.8,owner});
  }
  const oldMetal=0x495a66;
  function bollard(k,x,z){
    piece(k,'bollard',x,z,.18,.18,.885,k=>{
      k.cyl(0,.445,0,.079,.882,amber);
      for(const h of [.211,.645])k.cyl(0,h,0,.081,.13,ink);
      k.cyl(0,.056,0,.144,.106,slate);
    },H,0,true);
  }
  function cabinet(k,x,z,w=1.24,d=.649,h=1.396){
    piece(k,'cabinet',x,z,w,d,h,k=>{
      k.box(0,.081,0,w+.112,.162,d+.102,oldMetal);
      k.box(0,h*.5,0,w,h,d,steel,'metal');
      k.box(0,h,0,w+.118,.059,d+.121,pale,'metal');
      for(let j=0;j<5;j++)k.box(0,.273+j*.086,-d/2-.014,w*.62,.037,.058,slate,'metal');
      k.box(0,h*.792,-d/2-.011,w*.256,.164,.041,amber);
      k.box(.397*w,h*.551,-d*.5-.017,.029,.197,.038,ink);
    });
  }
  function controlTower(k,group,x,z){
    const [wx,wz]=world(x,z);
    const tower=piece(k,'tower',x,z,8.63,8.63,29.35,(c,o)=>{
      c.cyl(0,.375,0,4.481,.747,0x7e8787);
      c.cyl(0,2.369,0,4.274,3.863,0xd2cebc,'stone',0,0,.945);
      c.cyl(0,4.024,0,4.373,.429,teal,'metal');
      c.cyl(0,11.299,0,2.788,15.577,0xc5c8be,'stone',0,0,.662);
      c.box(0,11.461,1.371,1.611,16.72,2.776,oldMetal);
      for(let j=0;j<8;j++)c.box(0,5.48+j*1.713,2.766,1.177,1.033,.12,0x43687a,'gloss');
      for(const yy of [4.49,10.227,16.935])c.cyl(0,yy,0,yy>15?2.152:yy>9?2.501:2.91,.118,pale);
      c.cyl(0,19.719,0,2.148,4.703,0x6c8890,'metal',0,0,2.348);
      c.cyl(0,21.885,0,5.468,.424,pale);
      c.cyl(0,22.425,0,4.04,.763,oldMetal);
      c.cyl(0,23.984,0,4.083,2.441,0x225365,'gloss',0,0,1.165);
      c.cyl(0,25.242,0,5.182,.342,0xdde1d6);
      c.cyl(0,25.445,0,4.926,.171,turquoise);
      c.cyl(0,25.755,0,3.181,.513,slate);
      for(let i=0;i<16;i++){
        const a=TAU*i/16,s=Math.sin(a),c0=Math.cos(a);
        c.beam([4.058*s,22.635,4.058*c0],[4.732*s,25.232,4.732*c0],.074,steel);
        c.cyl(s*5.293,22.459,c0*5.293,.043,.989,pale);
        const b=a+TAU/16;
        c.beam([s*5.293,22.977,c0*5.293],[Math.sin(b)*5.293,22.977,Math.cos(b)*5.293],.039,steel);
        if(i%3!==1)c.box(s*4.098,22.87,c0*4.098,1.314,.076,.102,0xffdf9b,'emit',a);
      }
      for(const s of [-1,1]){
        c.cyl(s*2.298,27.256,.518,.036,3.497,pale);
        c.cyl(s*2.298,29.04,.518,.073,.167,0xff5e50,'emit');
      }
      c.cyl(0,26.442,0,.191,1.237,whiteMetal);
      c.box(0,1.854,-4.209,1.636,2.143,.119,ink,'metal');
      c.box(0,1.876,-4.286,1.373,1.917,.066,blue,'gloss');
      c.sign(0,3.39,-4.264,3.441,.61,'白帆塔台     TWR','',PI,'#1f4249','#f0f1e8');
      const radar=branch(o.group,'气象扫描仪',wx,27.103+H,wz);
      const m=new Kit(radar,0);
      m.box(0,.33,0,2.348,.598,.298,pale,'metal');
      for(let j=0;j<6;j++)m.box(-.993+j*.401,.332,.166,.047,.531,.039,steel);
      m.finish();
      operations.push({x:wx,z:wz,range:316,run:t=>{if(!o.broken)radar.rotation.y=t*1.318;}});
    },H,0,true);
    tower.beforeBreak=()=>{window.TideDynamics?.collapse({x0:wx-4,x1:wx+4,y0:wz-4,y1:wz+4,w:8,height:26});};
    pointLight(group,x,24.198,z,0xffd9ac,1.6,8,tower);
  }
  const whiteMetal=0xb8c4c9,teal=turquoise;
  function hangar(k,group,x,z){
    const w=24.66,d=20.742,h=8.332;
    const [wx,wz]=world(x,z);
    const spanX=Math.abs(rw.ux)*w+Math.abs(rw.uz)*d;
    const spanZ=Math.abs(rw.uz)*w+Math.abs(rw.ux)*d;
    const silver=0xc9d1cd,lap=0x829398;
    const structure=CITYPARTS.asset('hangarRoof','airfield'),walls=[];
    CITYPARTS.bounds(structure,wx,h-1.4,wz,spanX,2.71,spanZ);
    structure.beforeBreak=()=>{
      window.TideDynamics?.collapse({x0:wx-spanX/2,x1:wx+spanX/2,y0:wz-spanZ/2,
        y1:wz+spanZ/2,w:spanX,height:h});
    };
    function transfer(wall){
      walls.push(wall);
      wall.beforeBreak=()=>{
        if(!structure.broken&&walls.filter(o=>o.broken).length>=2)CITYPARTS.remove(structure);
      };
    }
    patch(k,x,z,w,d,.028,0x787e81,'asphalt');
    for(const side of [-1,1]){
      transfer(piece(k,'wall',x+side*w/2,z,.266,d,h,k=>{
        k.box(0,h/2,0,.231,h,d,silver,'metal');
        k.box(0,.513,0,.316,1.029,d,slate);
        for(let j=0;j<7;j++)k.box(0,h*.49,-d*.48+j*d*.16,.368,h,.222,oldMetal,'metal');
        for(let j=0;j<5;j++)k.box(0,5.343,-d*.407+j*d*.2,.298,1.531,3.366,blue,'gloss');
      }));
      transfer(piece(k,'wall',x+side*w*.411,z+d*.5,4.331,.326,h,k=>{
        k.box(0,h*.5,0,4.331,h,.295,silver,'metal');
        for(let j=-4;j<=4;j++)k.box(j*.45,3.639,.153,.081,7.123,.058,lap);
        k.box(0,1.13,.186,1.436,2.264,.074,teal,'gloss');
        k.box(0,1.537,.24,.956,.794,.072,blue,'gloss');
      }));
      k.object(structure,()=>{
        k.box(x+side*w*.25,h+.556,z,w*.53,.261,d+1.283,silver,'metal',0,0,-side*.094);
        for(let j=-4;j<=4;j++){
          const u=z+j*d/8;
          k.beam([x+side*w*.5,h,u],[x,h+1.128,u],.08,ink,'metal',true);
          k.beam([x+side*w*.5,h,u],[x,h,u],.07,lap,'metal',true);
        }
      });
      for(const d0 of [-1,1])bollard(k,x+side*(8.284+d0*.41),z+11.37);
      for(let j=0;j<3;j++)cabinet(k,x+side*10.727,z-3.16+j*1.593,1.221,.964,1.399);
    }
    transfer(piece(k,'wall',x,z-d*.5,w,.252,h,k=>{
      k.box(0,h*.5,0,w,h,.218,silver,'metal');
      k.box(0,1.011,0,w,1.962,.262,oldMetal);
      for(let j=-3;j<=3;j++)k.box(j*2.871,5.603,0,2.631,1.849,.254,blue,'gloss');
    }));
    k.object(structure,()=>{
      k.box(x,h-.61,z+d*.5,w+.325,1.529,.518,turquoise,'metal');
      k.box(x,h-.484,z+d*.5+.313,14.981,.939,.226,ink,'metal');
      k.sign(x,h-.486,z+d*.5+.429,14.652,.884,'白帆航空   /   机务中心     03    MAINTENANCE','',0,'#102e3a','#eff1e7');
      for(const dx of [-6.41,0,6.41]){
        k.box(x+dx,7.719,z,.223,.107,13.64,fluor,'emit');
        const [cx,cz]=world(x+dx,z),[ex,ez]=world(x+dx,z+6.82);
        LIGHT3.bar(group,cx,7.61,cz,2*(ex-cx),2*(ez-cz),2.65,null,structure,8.1);
      }
    });
    for(let i=0;i<3;i++){
      const p=x-6.41+i*6.41;
      patch(k,p,z+7,.122,26,.036,amber);
    }
    for(let j=-3;j<=3;j++)patch(k,x+j*2.226,z-6.751,1.377,.134,.035,amber);
  }
  function windsock(k,group,x,z){
    const o=piece(k,'lamp',x,z,.451,.451,5.16,k=>{
      k.cyl(0,.204,0,.311,.401,slate);
      k.cyl(0,2.82,0,.052,5.046,paint);
      for(let i=0;i<4;i++)k.cyl(0,.874+i*1.12,0,.055,.51,vermilion);
    });
    const [wx,wz]=world(x,z);
    const pole=o.group=branch(group,'风向标',wx,5.233+H,wz);
    const sock=branch(pole,'风袋');
    const m=new Kit(sock,0);
    for(let i=0;i<5;i++)m.cyl(0,0,.233+i*.466,.309-i*.041,.484,i%2?paint:vermilion,
      'cloth',quarter,0,(.268-i*.041)/(.309-i*.041));
    m.finish();
    operations.push({x:wx,z:wz,range:243,run:t=>{
      const wind=typeof G!=='undefined'?G.weather?.wind:null;
      const side=wind?.x||0,forward=wind?.y||0;
      pole.rotation.y=Math.atan2(side,forward||.018)+Math.sin(.89*t)*.165;
      sock.rotation.x=.72-.57*clamp(Math.hypot(side,forward))+.07*Math.sin(t*3.67);
    }});
  }

  function wheel(k,x,z,r,w){
    k.cyl(x,r,z,r,w,rubber,'rubber',0,quarter);
    k.cyl(x,r,z,r*.584,w+.014,steel,'metal',0,quarter);
    k.cyl(x,r,z,r*.279,w+.028,pale,'metal',0,quarter);
  }
  function tug(k,staffed=false){
    k.box(0,.414,0,1.429,.568,2.766,amber,'gloss');
    k.box(0,.28,.008,1.504,.235,2.889,oldMetal,'metal');
    k.box(0,.773,-.96,1.397,.361,.879,0xe7a92e,'gloss');
    k.box(0,.86,.86,1.393,.465,.927,pale,'gloss');
    k.box(0,1.856,-.018,1.462,.093,1.259,pale,'gloss');
    k.box(0,1.342,-.581,1.271,.865,.027,0x83b0bd,'glass',0,-.108);
    k.box(0,1.365,.534,1.259,.827,.031,0x426378,'tint');
    k.box(0,.948,.211,.684,.519,.188,slate,'cloth');
    k.cyl(0,1.055,-.389,.147,.041,ink,'metal',.705);
    if(staffed===true){
      k.ellipse(0,1.196,.055,.447,.568,.278,0xe9ab35,'cloth');
      k.ellipse(0,1.163,.055,.456,.103,.285,paint,'cloth');
      k.ellipse(0,1.565,-.009,.231,.282,.246,0xc78862,'skin');
      k.ellipse(0,1.657,.008,.242,.153,.269,ink,'cloth');
      k.box(0,1.662,-.138,.219,.025,.136,blue,'cloth');
      for(const s of [-1,1]){
        k.ellipse(.117*s,1.556,-.003,.059,.133,.103,amber,'metal');
        k.beam([.165*s,1.338,.031],[.205*s,1.087,-.094],.066,blue,'cloth');
        k.beam([.205*s,1.087,-.094],[.118*s,1.105,-.34],.052,blue,'cloth');
        k.ellipse(.118*s,1.103,-.34,.104,.107,.129,oldMetal,'cloth');
      }
    }
    for(const sign of [-1,1]){
      for(const s of [-1,1]){
        wheel(k,.672*sign,s*.918,.304,.208);
        k.box(.636*sign,1.281,.573*s,.047,1.142,.055,ink,'metal');
      }
      k.box(sign*.458,.733,-1.411,.237,.136,.047,fluor,'emit');
      k.box(sign*.44,.747,1.339,.183,.09,.045,vermilion,'emit');
    }
    k.cyl(0,1.98,0,.106,.196,0xffac43,'emit');
    k.box(0,.385,1.529,.161,.113,.389,steel,'metal');
    k.sign(0,.822,1.33,1.017,.218,'白帆地勤','',0,'#eef2e9','#285463',null);
  }
  function dolly(k,n){
    k.box(0,.356,0,1.237,.214,2.229,oldMetal,'metal');
    k.box(0,.482,0,1.347,.072,2.292,amber,'gloss');
    k.box(0,.348,-1.382,.092,.119,.731,steel,'metal');
    for(const sign of [-1,1]){
      for(const s of [-1,1]){
        wheel(k,sign*.534,s*.768,.198,.182);
        k.box(sign*.618,.982,1.057*s,.042,1.043,.049,steel,'metal');
      }
      k.box(0,1.489,1.057*sign,1.311,.065,.06,pale,'metal');
      k.box(.628*sign,.592,0,.061,.133,2.233,steel,'metal');
    }
    k.box(0,1.539,0,1.342,.069,2.279,pale,'metal');
    if(n===2){
      // The open end lines up with the foot of the aircraft belt loader.
      for(const side of [-1,1])k.box(.621*side,.963,0,.05,.893,2.062,steel,'metal');
      k.box(0,.986,-.592,1.216,.884,.934,steel,'metal');
      k.box(0,.956,-.11,1.195,.871,.032,ink,'metal');
    }else if(n===3){
      // Clear-sided transfer trailer. Both loads move with the coupling.
      k.box(0,.974,-1.034,1.202,.89,.044,steel,'metal');
      k.box(0,.974,1.034,1.202,.89,.044,steel,'metal');
    }else if(n===1){
      k.box(0,.976,0,1.221,.885,2.033,0xa0aaac,'metal');
      for(let i=0;i<4;i++)k.box(0,.984,-.859+i*.574,1.252,.869,.05,0xd8e2df,'metal');
    }else{
      const colors=[vermilion,ink,turquoise,0x984558,amber,blue];
      for(let i=0;i<6;i++){
        const x=i%2?-.301:.301,z=.674*(Math.floor(i/2)-1);
        k.box(x,.846,z,.492,.652,.547,colors[i],'gloss');
        k.box(x,1.21,z,.281,.069,.086,ink);
        k.box(x,.789,z,.507,.086,.564,pale);
      }
    }
  }
  function shuttle(k){
    k.box(0,1.478,0,2.469,2.26,10.624,0xdef0e7,'gloss');
    k.box(0,1.391,0,2.499,.329,10.67,turquoise,'metal');
    k.box(0,.584,0,2.528,.316,10.754,blue,'metal');
    k.box(0,2.666,-.064,2.446,.131,10.47,pale,'metal');
    k.box(0,2.819,1.111,1.691,.224,4.267,steel,'metal');
    k.box(0,1.952,-5.324,2.278,1.078,.066,0x21445b,'gloss',0,-.044);
    k.box(0,1.913,5.324,2.209,.844,.063,0x234659,'gloss');
    for(const sign of [-1,1]){
      for(let i=0;i<8;i++){
        const z=-4.501+i*1.284;
        k.box(sign*1.243,2.034,z,.049,1.022,1.213,0x254554,'gloss');
        k.box(sign*1.274,2.366,z,.026,.046,1.14,0x5d7986,'gloss');
      }
      for(const z of [3.314,-3.355])wheel(k,sign*1.131,z,.433,.282);
      k.box(sign*1.264,1.239,1.24,.026,1.673,1.275,ink,'gloss');
      for(const z of [.948,1.546])k.box(sign*1.284,1.579,z,.024,1.034,.537,blue,'gloss');
      k.box(sign*.871,.822,-5.36,.487,.209,.078,fluor,'emit');
      k.box(sign*1.075,.997,5.36,.113,.464,.065,vermilion,'emit');
    }
    k.sign(0,2.367,-5.395,1.587,.252,'T1   机场摆渡','',PI,'#10232d','#ffc84f',null);
    k.sign(0,1.097,5.351,1.642,.297,'WHITE SAIL','',0,'#e5f1f1','#246873',null);
  }
  function freight(k,x,z,c){
    piece(k,'pallet',x,z,1.836,1.391,1.812,k=>{
      k.box(0,.093,0,1.872,.143,1.425,oldMetal,'metal');
      k.box(0,.905,0,1.838,1.569,1.379,c,'metal');
      for(let i=0;i<3;i++)k.box(0,.904,-.649+i*.648,1.881,1.597,.083,pale,'metal');
      k.box(0,1.708,0,1.887,.089,1.437,pale,'metal');
      k.box(0,.994,.719,1.541,.839,.041,blue);
      k.box(0,.858,.75,.982,.064,.037,amber);
    });
  }
  function equipment(k,group){
    for(const g of TIDE_T1.gates){
      const x=g.axis;
      piece(k,'trolley',x+6.22,56.826,1.47,2.803,1.908,tug,H,-quarter+.152);
      const cart=piece(k,'cart',x+7.91,63.59,1.314,2.302,1.538,k=>dolly(k,2),H,-quarter);
      ops.loader(k,g,cart);
      for(const sign of [-1,1]){
        const u=x+sign*11.853;
        piece(k,'cone',u,67.63,.363,.363,.614,k=>{
          k.box(0,.04,0,.362,.076,.362,rubber);
          k.cyl(0,.341,0,.153,.555,vermilion,'stone',0,0,.198);
          k.cyl(0,.421,0,.081,.122,paint,'stone',0,0,.674);
        },H,0,true);
      }
    }
    piece(k,'bus',110.5,49.2,2.5,10.729,2.926,shuttle,H,PI);
    piece(k,'trolley',117.5,53.18,1.471,2.812,1.914,tug,H,PI);
    for(let j=0;j<3;j++)piece(k,'cart',117.5,50.179-j*2.82,1.317,2.302,1.538,
      k=>dolly(k,j%2),H,PI);
    for(let i=0;i<4;i++)freight(k,122.83+i%2*2.144,47.62+Math.floor(i/2)*1.793,i%2?pale:steel);
    for(let j=0;j<3;j++)freight(k,130.85+j*2.101,20.23,steel);
    for(let j=0;j<2;j++)freight(k,136.61+j*2.101,25.41,j===0?slate:pale);
    // No floodlight post on the tug route, on rail platforms or under wings.
    for(const [u,v,yaw] of [[5.25,52.98,.61],[34.45,51.3,0],[62.7,52.98,-.681],
      [107.23,55.75,.98],[145.78,54.94,-.51]])safetyLamp(k,group,u,v,12.672,yaw);
    for(const [u,v] of [[107.8,28.64],[107.8,30.31],[118.15,28.65],
      [118.15,30.31],[120.12,36.77]])cabinet(k,u,v);
    for(let j=0;j<5;j++)bollard(k,108.36+j*2.49,33.28);
    patch(k,113.32,36.87,11.41,.127,.035,paint);
    patch(k,107.62,35.721,.126,5.33,.035,paint);
    for(let j=0;j<5;j++)patch(k,124.57,52.26+j*.824,5.173,.142,.033,amber,'stone',-.229);
  }
  // Wheel locations are resolved by arc length, so the carts track one
  // another around bends without extending or collapsing their drawbars.
  function towing(parent){
    const route=servicePath.map(([u,v])=>world(u,v));
    const lengths=[0],vehicles=[],end=route.length-1;
    for(let i=1;i<=end;i++){
      const p=route[i-1],q=route[i];
      lengths.push(lengths[i-1]+Math.hypot(p[0]-q[0],p[1]-q[1]));
    }
    const total=lengths[end];
    function at(s){
      s=(s%total+total)%total;
      let i=1;
      while(i<end&&lengths[i]<s)i++;
      const a=route[i-1],b=route[i],f=(s-lengths[i-1])/(lengths[i]-lengths[i-1]);
      return [a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];
    }
    for(let i=0;i<3;i++){
      const g=branch(parent,i?'行李挂车':'白帆地勤牵引车'),k=new Kit(g,0);
      if(i===0)tug(k,true);else dolly(k,i===1?3:0);
      k.finish();
      const o=CITYPARTS.asset(i?'cart':'trolley','life');
      o.group=g;
      const follow=CONTACT3.trackingPart(o,i?1.328:1.489,i?2.261:2.822,i?1.477:1.837);
      vehicles.push({o,g,follow,d:i===0?0:i===1?3.178:6.037});
    }
    const beacon=branch(vehicles[0].g,'牵引车闪灯',0,1.976,0),kit=new Kit(beacon,0);
    kit.cyl(0,0,0,.137,.276,0xffb52a,'emit');kit.finish();
    // All stops are measured on the straight service lane behind T1. Align
    // the first trailer (not the tractor nose) with the baggage carousel.
    const stops=ops.docks.map(d=>lengths[12]+d.u-servicePath[12][0]+vehicles[1].d);
    const state=tow={vehicles,loaded:true,dock:-1,progress:0};
    const dwell=5.4;
    let station,speed,next,timer;
    const reset=()=>{
      station=38;speed=timer=0;
      next=stops.findIndex(s=>s>station);
      if(next<0)next=0;
      state.dock=-1;state.loaded=next===1;state.progress=0;
    };
    reset();
    const run=(t,dt)=>{
      const [ax,az]=at(station+2.243),[bx,bz]=at(station+3.715);
      let blocked=vehicles.some(v=>v.o.broken);
      if(!blocked&&typeof rat!=='undefined'&&rat&&!G.inBuilding&&!G.floor&&!rat.deck){
        const x=rat.x/TILE,z=rat.y/TILE;
        blocked=Math.hypot(x-ax,z-az)<1.72||Math.hypot(x-bx,z-bz)<1.31;
      }
      if(timer>0){
        timer=Math.max(0,timer-dt);
        state.progress=1-timer/dwell;
        if(!timer || ops.docks[next].owner.broken || vehicles[1].o.broken){
          if(state.progress>.52)state.loaded=next===0;
          timer=0;state.dock=-1;next=(next+1)%stops.length;
        }
      }else{
        const remaining=(stops[next]-station+total)%total;
        const goal=blocked?0:Math.min(2.623,Math.sqrt(2*1.51*remaining));
        speed+=clamp(goal-speed,-dt*3.703,dt*1.257);
        if(remaining<=speed*dt+.0001){
          station=stops[next];speed=0;
          if(!ops.docks[next].owner.broken && state.loaded===(next===1)){
            timer=dwell;state.dock=next;state.progress=0;
          }else next=(next+1)%stops.length;
        }else station=(station+dt*speed)%total;
      }
      for(const {o,g,follow,d} of vehicles){
        // Once a coupling is lost the following trailers stay where they were.
        if(o.broken)break;
        const s=station-d,[x,z]=at(s),front=at(s+1),back=at(s-1);
        const yaw=Math.atan2(back[0]-front[0],back[1]-front[1]);
        g.position.set(x,H,z);g.rotation.y=yaw;
        o.x=x;o.z=z;
        follow({x,y:H+(d===0?.973:.79),z},yaw);
      }
      beacon.visible=Math.sin(t*8.42)>.18;
    };
    run(0,0);
    const [x,z]=world(34,69);
    operations.push({x,z,range:237,run,reset});
  }

  // Constant-acceleration interpolation between surveyed control points.
  // The complete circuit returns offshore, outside the reclaimed strip, so
  // neither end of a flight needs a disappearing model or a teleport.
  function timetable(){
    const samples=[];
    const taxiSpeed=6.2,rotation=221,flare=47,far=760,returnAt=-360;
    const rise=(v,blend,slope)=>slope*Math.max(0,v>blend?v-blend/2:v>0?v*v/(2*blend):0);
    const smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
    function add(s,t,speed,phase,height=0,pitch=0,roll=0){
      const [x,z]=axis(s,t),prev=samples.at(-1);
      const length=prev?Math.hypot(x-prev.x,z-prev.z,height-prev.height):0;
      if(prev&&length<.0001)return;
      const time=prev?prev.time+2*length/(speed+prev.speed):0;
      samples.push({x,z,s,t,speed,time,height,pitch,roll,phase});
    }
    function curve(pts,phase='滑行'){
      for(const [s,t] of pts)add(s,t,taxiSpeed,phase);
    }
    function series(from,to,spacing,fn){
      const n=Math.max(1,Math.ceil(Math.abs(from-to)/spacing));
      for(let i=0;i<=n;i++)fn(from+(to-from)*i/n,i/n);
    }
    function approach(s){
      const height=rise(flare-s,74,.173);
      const pitch=.073*smooth((s+61)/84)*smooth((97-s)/50)-.046*smooth((-s-32)/114);
      const speed=taxiSpeed+(48-taxiSpeed)*Math.sqrt(clamp((L-43-s)/275))+10*smooth(-s/285);
      add(s,0,speed,s<flare?'进近':'落地减速',height,pitch);
    }
    series(returnAt,flare,3.3,approach);
    const touchdown=samples.at(-1);
    series(flare,L-22,3.3,approach);
    curve(eastLoop);
    const vacated=samples.at(-1).time;
    series(L-22,south+turn,6.61,(s,q)=>add(s,offset,taxiSpeed+5*Math.sin(PI*q),'平行滑行道'));
    curve(toApron);
    series(offset+turn,apron-turn,4.6,t=>add(south,t,taxiSpeed,'南联络滑行道'));
    curve(atApron);
    series(south-turn,north+turn,4.8,(s,q)=>add(s,apron,taxiSpeed+2.3*Math.sin(PI*q),'通过机坪'));
    curve(offApron);
    // Keep the nose 1.1 m behind the illuminated stop bar at the bend.
    // Decelerate from the straight's tangent, wait, and power out again.
    const stopT=offset+turn+15.8;
    add(north,stopT,0,'等候放行');
    const queued=samples.length-1;
    add(north,offset+turn,taxiSpeed,'北联络滑行道');
    curve(toThreshold);
    add(22,offset,taxiSpeed,'滑行');
    const lineUp=samples.at(-1).time;
    curve(westLoop);
    series(22,far,3.44,s=>{
      const u=s-rotation;
      const height=rise(u,99,.226);
      const speed=Math.sqrt(taxiSpeed**2+10.73*Math.min(s-22,373))+9*smooth(u/345);
      const pitch=.183*smooth((u+27)/82)-.117*smooth((u-262)/230);
      add(s,0,speed,u<=0?'滑跑':'爬升',height,pitch);
    });
    const high=rise(far-rotation,99,.226);
    const low=rise(flare-returnAt,74,.173);
    const radius=235;
    series(quarter,-quarter,.064,(a,q)=>{
      add(far+Math.cos(a)*radius,radius*(Math.sin(a)-1),72,'外海转弯',high+7*smooth(q),
        .066-.044*smooth(q),.365*Math.sin(q*PI));
    });
    series(far,returnAt,22,(s,q)=>add(s,-2*radius,72,'外海巡航',high+7-(high-87)*smooth(q),.022-.064*smooth(q)));
    series(-quarter,-3*quarter,.064,(a,q)=>{
      add(returnAt+Math.cos(a)*radius,radius*(Math.sin(a)-1),72-14*smooth(q),'进近转弯',
        94-(94-low)*smooth(q),-.042-.004*smooth(q),.344*Math.sin(q*PI));
    });
    // The other service is half a circuit ahead. Holding for h seconds
    // shifts runway entry by only h/2 relative to its predecessor.
    const wait=Math.max(6,2*(vacated+2.2-lineUp)+samples.at(-1).time);
    samples.splice(queued+1,0,{...samples[queued],phase:'获准滑行'});
    for(let i=queued+1;i<samples.length;i++)samples[i].time+=wait;
    const end=samples.length-1,duration=samples[end].time;
    for(let i=0;i<=end;i++){
      const prev=samples[i===0?end-1:i-1],next=samples[i===end?1:i+1],o=samples[i];
      o.yaw=Math.atan2(prev.x-next.x,prev.z-next.z);
    }
    function place(seconds){
      let lo=0,hi=end;
      seconds=(seconds%duration+duration)%duration;
      while(hi>lo+1){
        const mid=(lo+hi)>>1;
        if(samples[mid].time<seconds)lo=mid;else hi=mid;
      }
      const a=samples[lo],b=samples[hi],f=(seconds-a.time)/(b.time-a.time);
      const u=a.speed+b.speed>0?f*(2*a.speed+f*(b.speed-a.speed))/(a.speed+b.speed):0;
      const lerp=key=>a[key]+(b[key]-a[key])*u;
      const dyaw=b.yaw-a.yaw;
      return {x:lerp('x'),z:lerp('z'),s:lerp('s'),t:lerp('t'),
        yaw:a.yaw+Math.atan2(Math.sin(dyaw),Math.cos(dyaw))*u,phase:a.phase,
        sinceTouch:seconds-touchdown.time,holding:lo===queued,
        speed:a.speed+(b.speed-a.speed)*f,height:lerp('height'),roll:lerp('roll'),pitch:lerp('pitch')};
    }
    const apronTime=samples.find(o=>o.phase==='通过机坪'&&o.s<south-turn-8).time;
    const exitTime=samples.find(a=>a.phase==='落地减速'&&a.s>=L-22-.05).time;
    const release=samples[queued+1].time;
    const rejoin=samples.find(a=>a.phase==='爬升'&&a.s>=490);
    return {duration,place,apronTime,exitTime,release,rejoin,wait,clearance:lineUp+wait-duration*.5-vacated,
      touchS:touchdown.s-2.029*Math.cos(touchdown.pitch)+(TIDE_JET.floor-.449)*Math.sin(touchdown.pitch)};
  }
  let flights=null;
  const airTraffic=[];
  function movingJet(parent,index,airframe){
    const vehicle=branch(parent,'白帆航空 / '+(index===0?'CW 321':'CW 610'));
    // The two flights share geometry. Damage belongs to this flight alone.
    const owner=CITYPARTS.asset('aircraft','airfield');
    if(airframe)vehicle.add(airframe.clone(true));
    else{
      const m=new Kit(branch(vehicle,'支线客机'),0);
      TIDE_JET.airframe(m,0x224c6e,false,true);m.finish();
    }
    const blink=branch(vehicle,'航行灯'),lightKit=new Kit(blink,0);
    lightKit.ellipse(0,2.44,-.24,.246,.203,.257,0xff3034,'emit');
    for(const s of [-1,1])lightKit.ellipse(s*14.378,.919,6.136,.188,.171,.198,0xe8fbff,'emit');
    lightKit.finish();
    const beam=new THREE.SpotLight(0xffedca,0,23,.377,.51,2);
    parent.add(beam);
    const wheels=[[0,-9.572,.563,.304],[2.91,2.029,.798,.449],[-2.91,2.029,.798,.449]]
      .map(([x,z,w,r])=>{
        const o={core:true,type:'landingGear',_hidden:true};
        return {x,z,r,o,follow:CONTACT3.trackingPart(o,w,r*2,r*2)};
      });
    const hide=()=>{vehicle.visible=false;for(const w of wheels)w.o._hidden=true;beam.intensity=0;};
    owner.beforeBreak=hide;
    // Simulation queries the same pose before the render pass advances time.
    let poseTime,pose,shift=0,divert=null;
    const epoch=flights.apronTime+index*flights.duration*.5;
    function reset(){hide();shift=0;poseTime=undefined;divert=null;}
    // A player may wait or brake indefinitely. Reserve a moving gap,
    // never a fixed number of seconds from the first cockpit interaction.
    function yieldToPilot(t,dt){
      const pilot=TIDE_RUNAWAY.state(),now=t+epoch+shift;
      // Wheel contact may have sampled this frame before queue priority
      // changed. Physics, rendering and the next movement all use one pose.
      if(pilot||divert)poseTime=undefined;
      if(divert){
        if(t>=divert.until){
          shift=flights.rejoin.time-t-epoch;
          divert=null;
        }
        return;
      }
      if(!pilot||owner.broken)return;
      const a=flights.place(now);
      // New inbound flights fly over an occupied strip. Airframes already
      // taxiing finish their turn and defer to a player ahead of them.
      if(a.phase==='进近'&&a.s< -64){
        const end=flights.rejoin;
        divert={from:a,start:t,until:t+(end.s-a.s)/55};
      }else if(a.holding){
        // Keep the queue outside the bend for the entire roll, including a
        // stop and second attempt. It can clear as the player taxis home.
        if(pilot.d>=pilot.plan.two-26&&!pilot.landed)shift-=dt;
        else shift+=flights.release-((now%flights.duration)+flights.duration)%flights.duration;
      }else if(pilot.pose&&!pilot.hit&&a.height<1&&pilot.pose.height<7){
        const dx=pilot.pose.x-a.x,dz=pilot.pose.z-a.z;
        const ahead=-Math.sin(a.yaw)*dx-Math.cos(a.yaw)*dz;
        const sideways=Math.abs(Math.cos(a.yaw)*dx-Math.sin(a.yaw)*dz);
        if(ahead>0&&ahead<36&&sideways<12&&pilot.d>=pilot.plan.back-1&&!pilot.waiting)shift-=dt;
      }
    }
    const sample=t=>{
      if(t===poseTime)return pose;
      let a=flights.place(t+epoch+shift);
      if(divert){
        const {from,start,until}=divert,end=flights.rejoin;
        let q=clamp((t-start)/(until-start));
        const s=from.s+q*(end.s-from.s),[x,z]=axis(s,0);
        q=q*q*(3-2*q);
        a={...from,x,z,s,speed:55,height:from.height+q*(end.height-from.height),phase:'复飞',
          pitch:from.pitch+q*(end.pitch-from.pitch)};
      }
      // Pitch about the main axle, so the front contact rises with rotation.
      a.floor=H+a.height+.449+(TIDE_JET.floor-.449)*Math.cos(a.pitch)+2.029*Math.sin(a.pitch);
      poseTime=t;pose=a;
      return a;
    };
    const run=(t,eye,lampsOn)=>{
      hide();
      if(owner.broken)return;
      const a=sample(t);
      const close=dist2(a.x,a.z,eye);
      airTraffic.push(a);
      if(close>=479*479)return;
      vehicle.visible=true;
      const sn=Math.sin(a.yaw),cs=Math.cos(a.yaw);
      const sp=Math.sin(a.pitch),cp=Math.cos(a.pitch);
      const floor=a.floor;
      vehicle.position.set(a.x,floor,a.z);
      vehicle.rotation.set(a.pitch,a.yaw,a.roll,'YXZ');
      const tick=(t*1.17+index*.271)%1;
      blink.visible=tick<.065||tick>.157&&tick<.201;
      if(a.height<8&&lampsOn>.16&&close<129*129){
        beam.intensity=1.78*lampsOn;
        // Apply the same pitch and roll as the nose mesh on rotation and flare.
        beam.position.set(0,.05,-13.828).applyQuaternion(vehicle.quaternion).add(vehicle.position);
        beam.target.position.set(a.x-sn*25.34,H,a.z-cs*25.34);
      }
      if(close<123*123 && a.height<2){
        for(const w of wheels){
          const dz=(w.r-TIDE_JET.floor)*sp+w.z*cp;
          w.wx=a.x+cs*w.x+sn*dz;w.wz=a.z-sn*w.x+cs*dz;
          w.y=floor+(w.r-TIDE_JET.floor)*cp-w.z*sp;
          w.o._hidden=close>58*58 || w.y-w.r>1.6;
          if(!w.o._hidden)w.follow({x:w.wx,y:w.y,z:w.wz},a.yaw);
        }
        a.wheels=wheels;
      }
    };
    return {owner,run,reset,yieldToPilot,model:vehicle.children[0],sample,frame:new THREE.Matrix4(),hide};
  }
  const jets=[];
  function initialise(){
    if(ready)return;
    ready=true;
    ops=TIDE_AIRFIELD_OPS.create(root,{H,turn,offset,patch,bar,piece,stencil});
    const [rx,rz]=axis(L/2,10);
    area('21 / 03  白帆机场跑道',rx,rz,L/2+50,372,runway,true);
    area('机坪与停机线',...world(54,58),114,318,apronFloor);
    area('A  联络滑行道',...axis((taxiStart+taxiEnd)/2,(offset+apron)/2),121,351,apronGuide,true);
    area('塔台和机务中心',...world(129,38),52,386,(k,g)=>{
      controlTower(k,g,113,21);
      hangar(k,g,134,28);
      windsock(k,g,149,75);
    });
    area('站坪设备',...world(75,48),79,189,equipment);
    towing(root);
    flights=timetable();
    jets.push(movingJet(root,0));
    jets.push(movingJet(root,1,jets[0].model));
    CITYPARTS.commit();
  }
  function build(parent,city){
    if(root)return root;
    root=branch(parent,'白帆机场 / 飞行区');
    initialise();
    root.visible=false;
    return root;
  }
  function update(dt,eye,indoor){
    if(!root||!eye)return;
    const step=clampDelta(dt);
    elapsed+=step;
    // The north-west house never incurs any mesh construction or simulation
    // traversal for this site. Once active, ordinary Godot frustum culling
    // operates on the 55-metre surface batches within each distance group.
    const inRange=dist2(fieldX,fieldZ,eye)<(L*.5+481)**2;
    if(!inRange){
      if(root.visible)for(const j of jets)j.hide();
      root.visible=false;return;
    }
    if(!ready)initialise();
    root.visible=true;
    const on=globalThis.DAY3?.view?.lamps||0;
    for(const {group,x,z,r2} of areas)group.visible=dist2(x,z,eye)<r2;
    for(const {x,z,range,run} of operations)if(dist2(x,z,eye)<range*range)run(elapsed,step);
    runwayLights(eye,on);
    for(const {lamp,energy,owner} of lamps){
      const p=lamp.position;
      const d2=dist2(p.x,p.z,eye);
      const fade=1-THREE.MathUtils.smoothstep(d2,40**2,49**2);
      lamp.intensity=owner?.broken?0:energy*on*fade;
    }
    airTraffic.length=0;
    for(const j of jets){j.yieldToPilot(elapsed,step);j.run(elapsed,eye,on);}
    ops.update(elapsed,eye,indoor,airTraffic,flights,tow);
  }
  function reset(){
    elapsed=0;
    for(const op of operations)op.reset?.();
    for(const j of jets)j.reset();
    ops?.reset();
    if(root)root.visible=false;
    airTraffic.length=0;
  }
  function state(){
    return {ready,visible:!!root?.visible,runway:L,bridges:rw.bridges.length,links:rw.links.length,
      aircraft:airTraffic.map(({x,z,s,t,phase,height,speed,yaw})=>({x,z,s,t,phase,height,speed,yaw})),
      cycle:flights?.duration||0,hold:flights?.wait||0,clearance:flights?.clearance||0,
      ramp:ops?.state()||null};
  }
  // Reuse the poses computed for this frame. Do not wake an unloaded airport
  // or serialise the full diagnostic state for a 42 m mini-map.
  function mapAircraft(full,x,z){
    if(!ready)return;
    const points=TIDE_RUNAWAY.markers().filter(([u,v])=>full||Math.hypot(u-x,v-z)<44);
    if(!root?.visible)return points.length?points:undefined;
    for(const a of airTraffic){
      if(!a||(!full&&dist2(x,z,a)>44*44))continue;
      points.push([a.x,a.z,a.yaw,a.height]);
    }
    return points.length?points:undefined;
  }
  function occupied(before,p,entering=false){
    if(!before)return false;
    if(entering){
      const {s,t}=survey(p.x,p.z);
      // A crossing jet may be moving away from this point yet still be
      // ahead on the shared strip. Wait until its whole route is clear.
      if(t<41&&s<=north+turn+4&&airTraffic.some(o=>o.height<10&&
          o.phase!=='复飞'&&o.t<offset+3&&o.t>=-6&&o.s>=-64&&o.s<292))return true;
    }
    return airTraffic.some(other=>other.height<9&&dist2(p.x,p.z,other)<34*34&&
      dist2(before.x,before.z,other)>dist2(p.x,p.z,other));
  }
  function returnPath(after,stopS){
    if(!flights)return null;
    const p=flights.place(flights.exitTime+after);
    if(p.phase==='通过机坪'&&p.s<=stopS)return null;
    return p;
  }
  function forecast(duration,interval){
    const points=[];
    for(let after=0;after<duration;after+=interval)for(const jet of jets){
      const {x,z,height}=jet.sample(elapsed+after);
      if(height<30)points.push({x,z,height,after});
    }
    return points;
  }
  const attitude=new THREE.Euler();
  function groundJets(visit,dt=0){
    if(!root?.visible)return;
    for(const jet of jets){
      if(jet.owner.broken)continue;
      const a=jet.sample(elapsed+clampDelta(dt));
      if(a.height>=.85)continue;
      jet.frame.makeRotationFromEuler(attitude.set(a.pitch,a.yaw,a.roll,'YXZ')).setPosition(a.x,a.floor,a.z);
      visit(jet.frame,a.speed,jet.owner);
    }
  }
  const [fieldX,fieldZ]=axis(L*.5,64);
  return {build,update,reset,state,stats:state,mapAircraft,groundJets,forecast,occupied,returnPath};
})();
