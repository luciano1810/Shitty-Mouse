function waterfrontEdges(city,kit){
  const observation=TIDE_SITE.wetlandSite;
  const atDeck=(p,r)=>observation.overlaps(p.x,p.z,r);
  const {box,chunks,color,local,panel,plant,post,pt,root,segment,solid,unit}=kit;
  const woodSlat={name:'bench-slat',material:SURFACE3.apply(
    new THREE.MeshStandardMaterial({roughness:.79}),'wood')};
  const natural=waterfrontMaterials(city).bank;
  const stones=[0,1,2].map(i=>({name:'bank-stone-'+i,geometry:waterfrontEdges.stone(i),material:natural,padding:.21}));
  let joins=0;
  /* 断面沿岸线扫掠。相邻两片共用同一条法向边，消除内侧重叠和外侧楔形缝。
     栏杆、步道、挡墙和草坡都引用这条边，灯具与栏杆柱则按实际弧长排布。 */
  // 海堤按真实桥宽精确断开，避免斜桥两侧出现半格护栏或一条看得见水的缝。
  function shoreCuts(a,b,stops){
    const cut=(u,v,w)=>{
      if(Math.abs(v-u)<1e-6)return;
      for(const edge of [-w,w]){
        const t=(edge-u)/(v-u);
        if(t>.00001&&t<.99999)stops.push(t);
      }
    };
    for(const bridge of city.bridges){
      const l=bridge.along(...a),r=bridge.along(...b);
      if(Math.max(l,r)<0||Math.min(l,r)>bridge.length)continue;
      cut(bridge.across(...a),bridge.across(...b),bridge.half+.035);
    }
    if(!city.site?.runway.bridges.length)return;
    const p=city.site.survey(...a),q=city.site.survey(...b);
    for(const bank of [42,92])if(Math.abs(p.t-bank)<.15&&Math.abs(q.t-bank)<.15)
      for(const s of city.site.runway.links)cut(p.s-s,q.s-s,8.01);
  }
  // Fixed revetments sit on the water side. Their angular members share
  // the existing spatial batches and do not obstruct pedestrians or boats.
  function armour(a,airport){
    const k=Math.sin(a.s*5.17),depth=airport?1.62:1.13+.3*k;
    const foot=local(a,0,-depth,-.16);
    if(airport){
      const tip=local(a,.14*k,-depth+.17,.67+.15*k);
      segment(foot,tip,.47,.47,'#90948d',false,true);
      for(let n=0;n<3;n++){
        const t=2*Math.PI*n/3+k;
        segment(local(a,0,-depth,.22),local(a,Math.cos(t)*.93,Math.sin(t)*.93-depth,-.07),
          .4,.4,n===1?'#858c86':'#a3a59a',false,true);
      }
    }else{
      const cluster=1+Math.floor(2.61*(.5+.5*Math.cos(a.s*1.57)));
      for(let j=0;j<cluster;j++){
        const seed=a.s*2.29+j*4.13,s=Math.sin(seed),c=Math.cos(seed),lift=.094+.056*c-.066*j;
        const r=(.75+.241*k+.15*c)*(1-.188*j),d=depth+j*.289;
        const u=.633*j-.18;
        segment(local(a,u-r,-d-.25*s,lift-.122),local(a,u+r,-d+.25*s,lift+.122),
          (1.241+.25*k)*(1-.117*j),(.94+.19*s)*(1-.188*j),
          ['#6e726a','#837b6b','#71807a'][j],false,false,stones[(Math.floor(a.s)+j)%3]);
      }
    }
  }
  function seatFree(a){
    for(const dx of [-1.4,0,1.4])for(const dz of [2.7,3.65]){
      const p=local(a,dx,dz,0);
      const ground=p.x<0||p.z<0?city.fringe.cell(p.x,p.z):city._ground[Math.floor(p.z)]?.[Math.floor(p.x)];
      if(ground!=='y'||city.fillAt(p.x,p.z)||city.bridgeAt(p.x,p.z)||
          STREET_SPACE.clearway(p.x,p.z)||city.overheadAt(p.x,p.z))return false;
    }
    return true;
  }
  function seawall(outline,inner,island){
    const nodes=[];
    let length=0;
    for(let i=0;i<outline.length;i++){
      const a=outline[i],b=outline[(i+1)%outline.length];
      const d=Math.hypot(a[0]-b[0],a[1]-b[1]);
      if(d<1e-6)continue;
      const n=Math.ceil(d/1.45),stops=[0];
      for(let k=1;k<n;k++)stops.push(k/n);
      if(!inner)shoreCuts(a,b,stops);
      stops.sort((u,v)=>u-v);
      let last=-1;
      for(const t of stops){
        if(t-last<.000001)continue;
        last=t;
        nodes.push({x:a[0]+(b[0]-a[0])*t,z:a[1]+(b[1]-a[1])*t,s:length+d*t});
      }
      length+=d;
    }
    const count=nodes.length;
    for(let i=0;i<count;i++){
      const a=nodes[(i+count-1)%count],b=nodes[i],c=nodes[(i+1)%count];
      const l=Math.hypot(b.x-a.x,b.z-a.z),r=Math.hypot(c.x-b.x,c.z-b.z);
      const dx=(b.x-a.x)/l+(c.x-b.x)/r,dz=(b.z-a.z)/l+(c.z-b.z)/r;
      const t=Math.hypot(dx,dz);
      b.dx=t>1e-6?dx/t:(c.x-b.x)/r;b.dz=t>1e-6?dz/t:(c.z-b.z)/r;
      const factor=(inner?-1:1)*Math.min(1.49,2/t);
      b.nx=-b.dz*factor;b.nz=b.dx*factor;
      b.wash=.91+.19*Math.sin(b.x*.63+b.z*.48)+.14*Math.cos(b.x*1.64-b.z*.72);
    }
    const edge=(p,o,y)=>pt(p.x+p.nx*o,y,p.z+p.nz*o);
    const pieces=new Map();
    const material=SURFACE3.apply(new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.86}),'stone');
    let lampAt=3,postAt=0,plantAt=2.2,seatAt=8,capAt=2;
    let rockAt=0;
    for(let i=0;i<count;i++){
      const a=nodes[i],b=nodes[(i+1)%count];
      const x=(a.x+b.x)/2,z=(a.z+b.z)/2;
      const airSide=!inner&&city.site?.airfield(x,z);
      const old=island==='mainland'&&(x<0&&z<415||z<0);
      const port=island==='mainland'&&(z>564&&x<332||x>956&&z<560);
      const beach=island==='cape'&&z>865&&x>510&&x<909;
      const rock=island==='cape'&&!beach&&(z>870||x<137||x>1080)||
        island==='sail'&&z<406&&(x>1450||z<80);
      const deck=inner?'#b9a883':old?'#bcab91':port?'#82888a':
        island==='cape'?'#c1ad8b':island==='sail'&&!airSide?'#abb4ae':'#8f9290';
      let connection=!inner && city.site?.ports?.some(p=>Math.abs(z-p.z)<.1&&Math.abs(x-p.x)<6);
      if(airSide&&city.site.runway.bridges.length){
        const q=city.site.survey(x,z);
        connection=(Math.abs(q.t-42)<.16||Math.abs(q.t-92)<.16)&&
          city.site.runway.links.some(s=>Math.abs(q.s-s)<8.01);
      }
      if(!inner){
        const water=edge(a,-.5,0);
        if(city.pierAt(x,z)||city.pierAt(water.x,water.z)||
          city.waterRects.some(r=>water.x>=r.x0&&water.x<=r.x1+1&&water.z>=r.y0&&water.z<=r.y1+1))continue;
        for(const bridge of city.bridges){
          const s=bridge.along(x,z);
          if(s>=0&&s<=bridge.length&&Math.abs(bridge.across(x,z))<bridge.half+.035)connection=true;
        }
      }
      const kx=Math.floor(x/unit),kz=Math.floor(z/unit),key=kz*128+kx;
      let bin=pieces.get(key);
      if(!bin){bin={pos:[],rgb:[],idx:[],kx,kz};pieces.set(key,bin);}
      function strip(o1,h1,o2,h2,c,end1=h1,end2=h2,bed=null){
        CITYPARTS.mark(bin,bin.pos.length);
        const n=bin.pos.length/3,tint=color(c);
        const upper=bed?color(bed.tone):tint;
        if(bed)(bin.shore??=[]).push({first:n,low:bed.low,high:bed.high});
        for(const v of [edge(a,o1,h1),edge(a,o2,h2),edge(b,o1,end1),edge(b,o2,end2)]){
          const col=(bin.pos.length/3-n)%2?upper:tint;
          bin.pos.push(v.x,v.y,v.z);bin.rgb.push(col.r,col.g,col.b);
        }
        if(inner)bin.idx.push(n,n+2,n+1,n+2,n+3,n+1);
        else bin.idx.push(n,n+1,n+2,n+2,n+1,n+3);
      }
      if(connection){
        // 桥台一直封到桥板下缘，扶栏和铺装在边梁处终止。
        strip(-.08,-1.15,-.08,.012,'#535e62');
        strip(-.08,.012,.17,.012,'#92968c');
        joins++;
        continue;
      }
      if(airSide||rock||beach){
        // Raked stone and a wet tidal shelf replace the vertical city wall.
        const toe=beach?-3.6:airSide?-2.7:-1.92;
        const high=p=>.126+.016*Math.sin(p.x*.86+p.z*1.77)+.009*Math.sin(p.z*3.21+p.x*.4);
        const damp=p=>.076+.008*Math.cos(p.x*1.94+p.z*.29);
        const prefix=waterfrontMaterials.shore[beach?'sand':'rock'];
        const layer=(tone,lo,hi)=>airSide?null:{tone,low:prefix-lo,high:prefix-hi};
        const wet=beach?'#b59b75':'#536660',rim=beach?'#d3bb90':'#77867d';
        strip(toe,-.19,toe*.604,damp(a),beach?'#977a56':'#405655',-.19,damp(b),layer(wet,1,.85));
        strip(toe*.604,damp(a),toe*.52,high(a),airSide?'#63716a':wet,damp(b),high(b),layer(rim,.85,.23));
        strip(toe*.52,high(a),-.08,.09,airSide?'#868e82':rim,high(b),.09,
          layer(beach?'#dbc398':'#868e82',.23,0));
        if(!airSide){
          bin.wash??=waterfrontMaterials.swash(city,root);
          bin.wash.add(a,b,[[toe*.88,.036,0],[toe*.691,.057,.026],[toe*.606,.057,.043],[toe*.5,.052,0]]);
        }
        if(!beach&&a.s>=rockAt){
          armour(a,airSide);
          rockAt=a.s+(airSide?2.1:2.9)+.63*Math.sin(a.s*3);
        }
      }else strip(-.08,-1.15,-.08,-.15,'#33454b');
      // 深浅交界沿共用的边变化，岸线转角也能接上。
      if(inner){
        const stain=p=>.027+.012*Math.sin(p.x*1.4+p.z*.58)+.009*Math.cos(p.z*2.3);
        strip(-.08,-.15,-.08,stain(a),'#354e4c',-.15,stain(b));
        strip(-.08,stain(a),-.08,.09,'#75817b',stain(b),.09);
      }else strip(-.08,-.15,-.08,.09,'#606c6e');
      strip(-.08,.09,.24,.09,'#beb8a9');
      strip(.24,.09,.24,.06,'#766e65');
      const walkEnd=inner?2.75:airSide?1.21:2.14;
      strip(.24,.06,walkEnd,.06,deck);
      strip(.27,.064,.34,.064,port?'#e3b355':'#ded2b3');
      if(old||island==='cape'){
        if(Math.floor(a.s/3)!==Math.floor((a.s+Math.hypot(a.x-b.x,a.z-b.z))/3))
          segment(edge(a,.4,.065),edge(a,walkEnd-.05,.065),.032,.006,'#948977',false,true);
      }
      if(inner){
        strip(2.75,.06,2.97,.06,'#d7c999');
        strip(2.97,.059,5.9,.022,'#397052');
      }else strip(walkEnd,.06,walkEnd+.08,.015,'#777f7f');
      if(airSide)bin.air=true;
      if(airSide&&a.s>=capAt){
        const p=edge(a,.081,0),v=s=>local(pose(a,p),s,0,.099);
        segment(v(-.29),v(.29),.29,.033,'#b4b8aa');
        post(p,.112,.18,.109,'#ffe1a4',true,true);
        capAt=a.s+12;
      }
      CITYPARTS.group('railing',()=>{
        for(const y of [.54,.95]){
          strip(.09,y,.09,y+.066,'#556979');
          strip(.09,y+.066,.18,y+.066,'#a8b5b2');
        }
        if(a.s>=postAt){
          post(edge(a,.13,0),.08,1.03,.095,'#4e6268',false,true);
          postAt=a.s+2.52;
        }
      });
      if(!airSide && a.s>=lampAt){
        CITYPARTS.group('lamp',()=>{
          const p=edge(a,inner?2.89:.27,0),y=inner||beach||rock?1.04:old?2.74:3.36;
          post(p,.04,y,.13,'#2d4149');
          post(p,y-.4,y,.22,'#ffe2a4',true);
          box(p.x,y+.025,p.z,.27,.075,.27,'#38505d');
          if(inner||old){
            box(p.x,.128,p.z,.247,.165,.247,'#364750',false,true);
            box(p.x,y-.405,p.z,.275,.053,.275,'#46535a',false,true);
            box(p.x,y+.085,p.z,.175,.055,.175,'#627a7c',false,true);
            for(const s of [-.11,.11])for(const t of [-.11,.11])
              box(p.x+s,y-.195,p.z+t,.024,.39,.024,'#38505d',false,true);
          }
        });
        lampAt=a.s+(inner?12:rock?32:old?15:19);
      }
      if(!inner&&(airSide||port||a.s<seatAt||!seatFree(a)))continue;
      if(a.s>=seatAt){
        if(!atDeck(edge(a,3.2,0),1.25))CITYPARTS.group('bench',()=>{
          const p=edge(a,3.2,0);
          const along=(d,y,o=0)=>local(pose(a,p),d,o,y);
          // 扶手朝向水侧，背板向陆侧微倾。两只落地脚仍是原有的受力点。
          const back=inner?-1:1,metal='#31484c',wood=Math.cos(a.s)>.15?
            ['#ae6846','#c98556','#bb754b']:['#af8050','#ce9967','#be8955'];
          // 与座板和靠背同属一件可毁物，地面至横撑下方保持通透。
          const yaw=Math.atan2(-a.dz,a.dx),rest=along(0,0,back*.248);
          solid(p.x,p.z,2.28,.116,.476,.398,yaw);
          solid(rest.x,rest.z,2.28,.428,.099,.554,yaw);
          for(let i=0;i<4;i++){
            const o=(i-1.5)*.122,y=.494+.007*(i-1.5)**2;
            segment(along(-1.14,y,o),along(1.14,y,o),.11,.058,wood[i%3],false,false,woodSlat);
          }
          for(let i=0;i<3;i++){
            const o=back*(.214+.024*i),y=.638+.139*i;
            segment(along(-1.14,y,o),along(1.14,y,o),.053,.122,wood[2-i],false,false,woodSlat);
          }
          for(const k of [-.85,.85]){
            post(along(k,0),.04,.49,.105,metal);
            segment(along(k,.435,-.24),along(k,.435,.24),.081,.074,metal);
            segment(along(k,.091,-.205),along(k,.091,.205),.15,.052,metal,false,true);
            segment(along(k,.415,back*.225),along(k,.968,back*.329),.061,.057,metal);
            segment(along(k,.431,-back*.185),along(k,.698,-back*.185),.049,.045,metal,false,true);
            segment(along(k,.698,-back*.207),along(k,.698,back*.188),.076,.053,metal,false,true);
            for(const i of [0,2]){
              const v=along(k,.638+.139*i,back*(.185+.024*i));
              box(v.x,v.y,v.z,.027,.027,.027,'#e0bd84',false,true);
            }
          }
        });
        seatAt=a.s+(inner?25:39);
      }
      if(!inner)continue;
      if(a.s>=plantAt){
        const p=edge(a,4.58+.66*Math.sin(a.s),0);
        if(!atDeck(p,1.45))CITYPARTS.group('tree',()=>{
          const tall=Math.sin(a.s*3)>-.24;
          const h=tall?2.82+.65*Math.sin(a.s*.44):.33;
          const s=Math.sin(a.s*7.32),c=Math.cos(a.s*7.32);
          if(!tall){
            plant(p.x,h,p.z,.69,.42+.08*s,s>0?'#608747':'#56846b');
            plant(p.x+.4*c,h+.14,p.z+.4*s,.38,.32,'#88a75a');
            return;
          }
          const bark=s>0?'#715241':'#614838';
          post(p,0,h,.23,bark);
          for(let i=0;i<3;i++){
            const t=a.s*7.32+i*2.094,u=Math.cos(t),v=Math.sin(t);
            segment(pt(p.x,.37,p.z),pt(p.x+.32*u,.042,p.z+.32*v),.101,.105,bark,false,true);
            segment(pt(p.x,h*(.46+i*.073),p.z),pt(p.x+.68*u,h-.24,p.z+.68*v),.109,.105,bark,false,true);
          }
          plant(p.x,h,p.z,1.28+.23*c,1.28-.21*c,s>0?'#427553':'#496e46');
          plant(p.x+.58*c,h+.79,p.z+.58*s,.95,1.09,c>0?'#709852':'#568863');
          plant(p.x-.85*c,h+.02,p.z-.85*s,.79,.83,'#52804e');
        });
        plantAt=a.s+2.34+Math.sin(a.s)*.85;
      }
    }
    for(const bin of pieces.values()){
      if(bin.wash){
        const mesh=bin.wash.finish();
        chunks.push({mesh,x:(bin.kx+.5)*unit,z:(bin.kz+.5)*unit,bounds:mesh.geometry.boundingBox,range:84});
      }
      let uv;
      if(bin.shore){
        // 只给天然斜岸写湿痕带。相同批次的挡墙、栏杆和步道仍用原石材。
        uv=new Float32Array(bin.pos.length/3*2);
        for(let i=0;i<uv.length;i+=2)uv[i]=SURFACE3.codes.stone;
        for(const {first,low,high} of bin.shore)for(let i=0;i<4;i++){
          const j=(first+i)*2;
          uv[j]=SURFACE3.codes.matte;uv[j+1]=i%2?high:low;
        }
      }
      const geo=MeshKit.geometry({position:bin.pos,color:bin.rgb,uv,index:bin.idx,box:true,sphere:false});
      CITYPARTS.finish(bin,geo.attributes.position);
      geo.computeVertexNormals();
      const mesh=new THREE.Mesh(geo,bin.shore?natural:material);
      mesh.name=inner?'bay:lakewalk':'bay:quay';
      mesh.receiveShadow=true;root.add(mesh);
      chunks.push({mesh,x:(bin.kx+.5)*unit,z:(bin.kz+.5)*unit,bounds:geo.boundingBox,range:bin.air?250:141});
    }
  }
  function pose(a,p){return {x:p.x,z:p.z,dx:a.dx,dz:a.dz};}

  function waterfrontPaths(){
    // Planks stay within the parcel. The unbroken strip at the water's
    // edge remains available for people walking past a working quay.
    for(const f of city.fillers){
      if((f.kind!=='boardwalk'&&f.kind!=='dock')||f.painted!==f.area||STREET_SPACE.reservedLot(f))continue;
      const x=f.x0+f.w/2,z=f.y0+f.h/2;
      const along=f.w>=f.h,length=Math.max(f.w,f.h),width=Math.min(f.w,f.h);
      const count=Math.ceil(length/.38),slat=length/count;
      for(let j=0;j<count;j++){
        const s=(j+.5)*slat-length*.5;
        box(x+(along?s:0),.034,z+(along?0:s),along?slat-.014:width,.044,
          along?width:slat-.014,(j+f.seed)%3?'#aa8762':'#b69571',false,true);
      }
    }
    for(const {points,w} of city.shoreRoutes){
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i],length=Math.hypot(b.x-a.x,b.z-a.z);
        const line={x:a.x,z:a.z,dx:(b.x-a.x)/length,dz:(b.z-a.z)/length};
        const pathPoint=(s,off,y)=>local(line,s,off,y+(a.y-.065)+(b.y-a.y)*s/length);
        const paving=(off,y,width,h,col)=>segment(pathPoint(i===1?0:-.1,off,y),
          pathPoint(i===points.length-1?length:length+.1,off,y),width,h,col);
        paving(0,.033,w,.064,'#c4b69d');
        for(const side of [-1,1])paving(side*(w*.5-.1),.067,.15,.012,'#e4d7ba');
        for(let d=1.6;d<length;d+=1.6)
          segment(pathPoint(d,-w*.5+.2,.066),pathPoint(d,w*.5-.2,.066),.024,.006,'#a39783',false,true);
      }
    }
  }

  function beacon(b){
    const h=b.height,owner=CITYPARTS.current();
    owner.group=new THREE.Group();root.add(owner.group);
    const bBounds=new THREE.Box3(new THREE.Vector3(b.x-2.2,0,b.z-2.2),new THREE.Vector3(b.x+2.2,h+3.4,b.z+2.2));
    chunks.push({mesh:owner.group,x:b.x,z:b.z,bounds:bBounds,sweepBounds:bBounds,range:245});
    CITYPARTS.bounds(owner,b.x,0,b.z,3.56,h,3.56);
    solid(b.x,b.z,3.1,h,3.1);
    for(let i=0;i<7;i++){
      const r=1.78-i*.128;
      const geo=new THREE.CylinderGeometry(r-.13,r,h/7+.01,14);
      const mat=new THREE.MeshLambertMaterial({color:i%2===0?'#eee8cf':b.color});
      const mesh=new THREE.Mesh(geo,mat);
      mesh.position.set(b.x,(i+.5)*h/7,b.z);owner.group.add(mesh);
    }
    box(b.x,h+.13,b.z,3.27,.32,3.27,'#4a555a');
    box(b.x,h+1,b.z,1.64,1.64,1.64,'#ffebbb',true);
    for(const x of [-1,1])for(const z of [-1,1])post(pt(b.x+x*.86,0,b.z+z*.86),h,h+2,.14,'#415259');
    box(b.x,h+1.98,b.z,2.44,.31,2.44,b.color);
    post(b,h+2,h+3.1,.13,'#394b54');
    box(b.x,h+3.08,b.z,.22,.25,.22,'#ff856a',true);
    panel(b.name,'',pt(b.x,2.45,b.z+1.76),0,1,2.68,.8,'#2b5963');
  }
  for(const land of city.landforms){
    if(land.id==='cat-island')continue; // 自然沙滩不铺城市海堤、灯柱和长椅。
    // 老城扩展区保留原坐标。外圈两端与拉长后的主岛之间补直岸，不能斜切入海。
    const outline=land===city.landforms[0]&&city.fringe?.edge&&city.site
      ?city.fringe.edge.concat(land.points.slice(1)):land.outline||land.points;
    seawall(outline,false,land.id);
  }
  for(const lake of city.lagoons)seawall(lake.points,true);
  waterfrontPaths();
  return {joins,beacon};
}

// 海蚀平台、碎石和离岸岛复用岩体网格，旋转和宽高比由原地块种子驱动。
waterfrontEdges.stone=function(i=0){
  const bank=waterfrontEdges.cache??=[],v=Math.abs(i)%3;
  if(bank[v])return bank[v];
  const make=detail=>{
    // 沿二十面体切分表面，避免整圈等高放样。变形只取决于空间方向，
    // 相邻面的重复顶点和远景共用顶点得到同一轮廓，不会露缝。
    const g=new THREE.IcosahedronGeometry(1,detail?1:0);
    g.rotateX(.37+v*.31);g.rotateY(.19+v*.79);
    const p=g.attributes.position,colors=[],seed=v*2.63;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const shell=(Math.abs(x)**2.6+Math.abs(y)**2.6+Math.abs(z)**2.6)**(-1/2.6);
      const fold=Math.sin(3.17*x+2.65*z+seed)*Math.cos(4.61*y-2.34*z);
      const radius=shell*(.48+.049*fold-.027*y);
      const cap=Math.min(y*radius,.44+.097*x-.051*z+.027*fold);
      const h=cap+.059*Math.sin(x*3.5+z*2.67+seed);
      p.setXYZ(i,x*radius+.057*y,h,z*radius-.044*x*y);
      g.attributes.uv.setXY(i,SURFACE3.codes.matte,waterfrontMaterials.shore.rock-1);
      const dry=Math.min(1,Math.max(0,.29+1.94*h+.17*fold));
      const k=.62+.37*dry+.081*fold+.043*x;
      colors.push(k*.986,k,k*(1.017+.051*(1-dry)));
    }
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    g.computeVertexNormals();g.computeBoundingSphere();
    return g;
  };
  const geo=make(true);
  geo.lods=[{pixels:74,geometry:geo},{pixels:0,geometry:make(false)}];
  return bank[v]=geo;
};
