// Public furniture is permanent, including when seen from the square. Dimensions
// here are in metres, with the same local origin for the mesh and its contacts.
const BAY_CONCOURSE=(()=>{
  const {frame}=TIDE_KIT,{x:ox,z:oz,heights}=newBayFrame;
  const pi=Math.PI,tau=2*pi;
  const walnut=0x684331,oak=0xa6744e,bronze=0xb78a52,ink=0x243a38,cream=0xeadcc2;
  const light=0xffdfaa,linen=0xd6bd97,petrol=0x315854,clay=0x994e39;
  const greens=[0x345f45,0x66884d,0x416f49,0x91a75d];
  function piece(k,geo,x,y,z,w,h,d,c,kind,yaw=0,pitch=0,roll=0){
    k.piece(geo,frame(x,y,z,yaw,pitch,roll).scale(new THREE.Vector3(w,h,d)),c,kind);
  }
  function circle(k,x,y,z,rx,rz,c,kind='matte',inner=0){
    const g=new THREE.RingGeometry(inner,1,72).rotateX(-pi/2);
    piece(k,g,x,y,z,rx,1,rz,c,kind);
  }
  function band(k,r,y,h,c,kind='metal'){
    k.piece(new THREE.CylinderGeometry(r,r,h,84),frame(0,y,0),c,kind);
  }
  function crown(k,x,y,z,w,h,d,i){
    piece(k,leafyCrown(i%3),x,y,z,w,h,d,greens[i%4],'foliage',2.4*i);
  }
  function drops(draw){
    for(let i=0;i<32;i++){
      const a=tau*i/32;
      draw(i,6.86*Math.sin(a),5.15+1.85*Math.cos(a*2+.4)+.42*Math.sin(5*a),4.05*Math.cos(a));
    }
  }
  function garden(k,block){
    const {seat,seatTop,soil,soilTop}=newBayTree;
    const base=.038;
    k.at(ox,0,oz,0,()=>{
      // Recessed toe, illuminated reveal, radial timber seat and stone planter.
      circle(k,0,base+.006,0,7.4,6.02,0xb2a18b);
      circle(k,0,base+.01,0,7.24,5.9,bronze,'metal',.991);
      circle(k,0,base+.013,0,5.65,5.65,walnut,'wood',.977);
      circle(k,0,base+.016,0,5.39,5.39,0x442f21,'shadow');
      band(k,seat-.23,.215,.36,ink);
      band(k,seat-.195,.275,.067,light,'emit');
      band(k,seat-.041,.38,.127,walnut,'wood');
      band(k,seat,.444,.035,bronze);
      band(k,seat,seatTop-.035,.07,oak,'wood');
      for(let i=0;i<84;i++){
        const a=tau*i/84,r=(seat+soil)/2;
        k.box(r*Math.sin(a),seatTop+.005,r*Math.cos(a),.017,.006,seat-soil-.014,walnut,'wood',a);
      }
      for(const r of [soil+.14,seat-.12])circle(k,0,seatTop+.01,0,r,r,bronze,'metal',1-.023/r);
      band(k,soil,(seatTop+soilTop)/2,soilTop-seatTop,cream,'matte');
      band(k,soil,soilTop-.026,.038,bronze);
      circle(k,0,soilTop+.004,0,soil-.11,soil-.11,0x453325);
      // Keep a clear view under the higher branches. Low foliage is confined
      // to the raised bed so that the outer ring remains a landing surface.
      k.cyl(0,2.94,0,.33,4.57,0x533b2b,'wood',0,0,.59);
      for(let i=0;i<11;i++){
        const a=i*2.4,r=1.76+.45*(i%3),x=Math.cos(a)*r,z=Math.sin(a)*r;
        const y=2.74+i*.426;
        const fork=[x*.39,y-.89,z*.39];
        k.beam([0,Math.max(.89,y-2.05),0],fork,.141,walnut,'wood');
        k.beam(fork,[x,y,z],.085,walnut,'wood');
        k.beam(fork,[x*.73-z*.36,y+.16,z*.73+x*.36],.049,walnut,'wood');
        crown(k,x,y+.28,z,1.34,.83,1.29,i);
        crown(k,x*.74-z*.37,y+.34,z*.74+x*.37,.95,.69,1,i+1);
      }
      crown(k,0,7.35,0,2.26,1.31,2.35,2);
      for(let i=0;i<28;i++){
        const a=tau*i/28,c=Math.cos(a),s=Math.sin(a);
        crown(k,2.18*c,.91+.073*(i%3),2.18*s,.69,.34+.09*(i%4),.57,i);
        for(let j=0;j<3;j++){
          const q=a+(j-1)*.67;
          k.ellipse(2.46*c+.15*Math.cos(q),1.07+.12*j,2.46*s+.15*Math.sin(q),
            .194,.81,.092,greens[(i+j)%4],'foliage',pi/2-q,.5+j*.13);
        }
        if(i%2===0)k.cyl(2.9*c,.713,2.9*s,.058,.025,light,'emit');
      }
      // Pendant glass drops describe a rising spiral in the three-storey void.
      drops((i,x,y,z)=>{
        k.cyl(x,(9.8+y)/2,z,.011,9.8-y,bronze);
        k.cyl(x,y+.34,z,.069,.21,bronze);
        k.ellipse(x,y,z,.256,.62,.256,light,'emit');
        k.ellipse(x,y,z,.45,.86,.45,0xf1c284,'glass');
      });
    });
    const drum=(r,lo,hi)=>block(2,ox,(lo+hi)/2,oz,r*2,hi-lo,r*2,0,true);
    drum(seat-.23,base,.319);drum(seat,.319,seatTop);
    drum(soil,seatTop,soilTop);drum(.31,soilTop,5.23);
  }
  // Curved, open-backed bentwood shell. The pad and the lower cross rails
  // sit between the four legs. +Z is the direction of the table.
  function chair(k,x,z,yaw,fabric,contact){
    k.at(x,0,z,yaw,()=>{
      for(const u of [-1,1])for(const v of [-1,1]){
        k.beam([u*.248,.035,v*.251],[u*.19,.43,v*.18],.026,walnut,'wood');
        k.cyl(u*.25,.037,v*.252,.029,.068,bronze);
      }
      for(const side of [-1,1]){
        k.beam([side*.222,.208,-.22],[side*.222,.208,.22],.014,bronze);
        k.beam([side*.227,.386,-.15],[side*.249,.779,-.196],.024,walnut,'wood');
      }
      k.pad(0,.403,0,.568,.078,.547,walnut);
      k.pad(0,.465,.007,.57,.109,.548,fabric);
      // The outer and inner arcs share the same two end caps and top piping.
      const rim=(a,y,r)=>[r*Math.sin(a),y,.043-r*Math.cos(a)-.075*(y-.57)];
      const shell=(r,y,h,depth,color,finish)=>{
        const arc=new THREE.CylinderGeometry(r,r,h,20,1,true,pi-1.095,2.19);
        piece(k,arc,0,y,.043-.075*(y-.57),1,1,1,color,finish,0,-.075);
        for(const t of [-1,1]){
          const a=t*1.095;
          k.beam(rim(a,y-h/2,r),rim(a,y+h/2,r),depth,color,finish);
        }
      };
      shell(.322,.769,.337,.019,walnut,'wood');
      shell(.294,.773,.289,.018,fabric,'cloth');
      for(const [h,color] of [[.936,bronze],[.6,walnut]]){
        const g=new THREE.TorusGeometry(.308,.019,6,20,2.19);
        piece(k,g,0,h,.043-.075*(h-.57),1,1,1,color,'metal',0,pi/2,pi*1.5-1.095);
      }
    });
    if(contact){
      const c=Math.cos(yaw),s=Math.sin(yaw);
      for(const u of [-.22,.22])for(const v of [-.22,.22])
        contact(x+c*u+s*v,.213,z-s*u+c*v,.11,.426,.116,yaw);
      contact(x,.447,z,.566,.194,.55,yaw);
      contact(x-.225*s,.749,z-.225*c,.57,.384,.188,yaw);
    }
  }
  // The working seat stays bound to the desk slot and the actor's sitting
  // height. Its wheelbase and arms are parts of the same breakable object.
  function taskChair(batch,x,z){
    const metal=0x343e3c;
    for(let j=0;j<5;j++){
      const a=tau*j/5,s=Math.sin(a),c=Math.cos(a);
      batch.box(metal,.049,.042,.294,x+s*.149,.117,z+c*.149,'metal',a,.228);
      for(const d of [-.019,.019])
        batch.cyl(0x242b29,.029,.074,x+s*.283+c*d,.044,z+c*.283-s*d,'rubber');
    }
    batch.cyl(metal,.066,.191,x,.21,z,'metal');
    batch.cyl(bronze,.043,.125,x,.351,z,'metal');
    batch.box(metal,.474,.052,.438,x,.399,z,'metal');
    batch.box(petrol,.523,.094,.481,x,.456,z+.019,'cloth');
    batch.box(metal,.097,.407,.043,x,.64,z-.264,'metal',0,-.103);
    batch.box(petrol,.474,.461,.088,x,.793,z-.213,'cloth',0,-.116);
    batch.box(0x59716a,.42,.166,.079,x,.655,z-.155,'cloth',0,-.116);
    for(const s of [-1,1]){
      batch.box(metal,.033,.241,.06,x+s*.269,.548,z-.046,'metal');
      batch.box(walnut,.069,.061,.319,x+s*.269,.67,z-.014,'wood');
      batch.box(bronze,.024,.328,.032,x+s*.212,.782,z-.261,'metal',0,-.116);
    }
  }
  function vase(k,x,y,z){
    k.cyl(x,y+.111,z,.093,.222,0xc5ad8b,'ceramic',0,0,.62);
    for(let j=0;j<5;j++){
      const a=j*2.4;
      k.ellipse(x+.068*Math.sin(a),y+.256+.026*j,z+.068*Math.cos(a),
        .071,.292,.043,greens[j%4],'foliage',a,.63);
    }
  }
  function cup(k,x,y,z){
    k.cyl(x,y+.013,z,.114,.023,cream,'ceramic');
    k.cyl(x,y+.069,z,.064,.106,cream,'ceramic',0,0,1.16);
    k.cyl(x,y+.122,z,.062,.005,0x543426,'gloss');
    k.piece(new THREE.TorusGeometry(.038,.009,5,10),frame(x+.074,y+.071,z),cream,'ceramic');
  }
  function booth(k,contact,i,level){
    const office=level===5,meal=level===4;
    const fabric=office?petrol:meal?clay:0x517865;
    const w=office?2.39:1.56,z=office?-.04:0;
    circle(k,0,.008,0,office?2.19:1.96,office?1.47:meal?1.68:1.14,bronze,'metal');
    circle(k,0,.012,0,office?2.15:1.92,office?1.43:meal?1.64:1.1,office?0x877564:0x907360,'cloth');
    if(office){
      k.box(0,1.39,-1.423,3.86,2.78,.119,walnut,'wood');
      for(let j=-13;j<=13;j++)k.box(j*.139,1.72,-1.336,.079,1.98,.079,oak,'wood');
      k.box(0,2.77,-1.22,3.92,.107,.54,bronze,'metal');
      k.box(0,2.705,-1.057,3.75,.027,.073,light,'emit');
      k.box(0,.24,-.974,3.11,.438,.728,walnut,'wood');
      k.box(0,.11,-.6,3.03,.027,.032,light,'emit');
      for(let j=-1;j<=1;j++){
        k.pad(j*1.02,.472,-.937,1.013,.139,.669,fabric);
        k.pad(j*1.02,.902,-1.201,1.008,.91,.182,fabric,-.121);
      }
      contact(0,1.34,-1.392,3.86,2.68,.17);
      contact(0,.266,-.975,3.11,.532,.749);
      contact(0,.903,-1.198,3.08,.91,.272);
      for(const s of [-1,1])chair(k,s*.677,.861,pi-s*.12,linen,contact);
    }else{
      for(const s of [-1,1]){
        chair(k,s*1.136,.03,-s*pi/2,fabric,contact);
        if(meal)chair(k,-.22*s,s*.901,s===1?pi:0,linen,contact);
      }
    }
    for(const s of [-1,1]){
      const a=s*w*.293;
      k.cyl(a,.066,z,.228,.076,ink,'metal');
      k.cyl(a,.394,z,.084,.649,bronze,'metal');
      k.cyl(a,.658,z,.114,.047,walnut,'wood');
      contact(a,.369,z,.17,.68,.17,0,true);
    }
    k.box(0,.718,z,w-.044,.081,.846,walnut,'wood');
    k.section('sill','x',0,.772,z,w,.062,.898,office?oak:cream,office?'wood':'matte');
    contact(0,.742,z,w,.13,.895);
    vase(k,0,.804,z);
    for(const s of [-1,1]){
      const x=s*w*.283;
      cup(k,x+.153*s,.805,z-.21);
      if(office){
        k.box(x,.827,z+.112,.38,.044,.264,i%2?clay:ink,'cloth',s*.17);
        k.box(x,.855,z+.112,.363,.013,.249,cream,'matte',s*.17);
      }else{
        k.cyl(x,.828,z+.061,.196,.04,linen,'ceramic');
        k.cyl(x,.849,z+.061,.164,.008,cream,'ceramic');
        for(let j=-1;j<=1;j++)k.ellipse(x+j*.074,.89,z+.049+j*j*.035,.103,.086,.138,
          [0x8d4d29,0xd18a42,0xa55e31][j+1],'matte',j*.45);
      }
    }
  }
  function salon(k,contact,i,station){
    const tone=station?0x3d5860:i?0x8f503d:petrol;
    const y=station?0:.038;
    circle(k,0,y+.008,0,station?2.07:2.32,station?.827:2,bronze,'metal');
    circle(k,0,y+.012,0,station?2.02:2.27,station?.787:1.95,station?0x74807a:0x827362,'cloth');
    for(const side of (station?[1]:[-1,1])){
      const z=station?0:-1.09*side;
      k.at(0,y,z,side===1?0:pi,()=>{
        k.box(0,.163,0,2.85,.281,.693,walnut,'wood');
        k.box(0,.213,.351,2.79,.024,.016,light,'emit');
        k.box(0,.326,0,3.08,.078,.833,bronze,'metal');
        k.box(0,.71,-.383,3.06,.854,.099,walnut,'wood');
        for(let j=-1;j<=1;j++){
          k.pad(j*.943,.434,.04,.927,.174,.722,tone);
          k.pad(j*.943,.797,-.267,.926,.709,.196,tone,-.118);
          if(station)k.box(j*.943,.591,.027,.024,.029,.534,bronze,'metal');
          else if(j)k.pad(j*1.11,.681,-.057,.422,.403,.176,linen,-.22);
        }
        for(const s of [-1,1]){
          k.pad(s*1.477,.503,0,.144,.47,.81,tone);
          k.box(s*1.477,.75,0,.133,.047,.756,oak,'wood');
        }
      });
      contact(0,y+.314,z,3.08,.587,.84);
      contact(0,y+.863,z-side*.313,3.08,.59,.252);
    }
    if(station)return;
    for(const s of [-1,1]){
      const r=s>0?.419:.331,h=s>0?.427:.352;
      k.cyl(s*.41,y+h/2,0,r*.6,h-.038,walnut,'wood',0,0,.8);
      k.cyl(s*.41,y+h-.044,0,r*.95,.046,bronze,'metal');
      k.cyl(s*.41,y+h,0,r,.047,cream,'matte');
      contact(s*.41,y+h/2,0,r*1.19,h,r*1.19,0,true);
      contact(s*.41,y+h,0,r*2,.065,r*2,0,true);
      if(s>0)vase(k,s*.41,y+h+.024,0);
      else cup(k,s*.41,y+h+.024,0);
    }
  }
  function exhibit(k,contact,i){
    circle(k,0,.009,0,1.63,1.52,0x876644,'metal');
    circle(k,0,.012,0,1.56,1.45,0xb8ab96);
    band(k,.878,.168,.322,ink);
    band(k,.908,.294,.043,light,'emit');
    band(k,.939,.516,.386,cream,'matte');
    band(k,.946,.712,.036,bronze);
    contact(0,.36,0,1.89,.73,1.89,0,true);
    // Interlocking bronze ribbons and a suspended pearl, offset in depth.
    k.at(0,0,0,.53*i-.72,()=>{
      for(let j=0;j<3;j++){
        const ring=new THREE.TorusGeometry(.64,.077,8,36);
        const yaw=.56*j+.24*i,roll=.49*(i-1)+j*.22;
        piece(k,ring,.11*(j-1),1.582,.08*(j-1),1.06,1.29,.67,
          [bronze,petrol,0xcf9e65][j],'metal',yaw,.159*(j-1),roll);
      }
      k.ellipse(0,1.57,0,.489,.489,.489,cream,'gloss');
      k.cyl(0,.872,0,.102,.308,bronze);
      k.cyl(0,.768,0,.372,.099,ink);
    });
    k.box(0,.49,.932,.415,.164,.037,ink,'metal');
    for(let j=0;j<3;j++)k.box(-.033*j,.53-.038*j,.955,.314-.066*j,.014,.008,bronze,'metal');
  }
  // An illuminated frieze covers the solid stair enclosure, never its opening
  // at street level. A second run stops short of the station lobby upstairs.
  function frieze(k,x,y,z,width,height,night){
    k.at(x,y,z,0,()=>{
      k.box(0,height/2,0,width,height,.058,walnut,'wood');
      const n=Math.ceil(width/.155);
      for(let i=1;i<n;i++)k.box(width*(i/n-.5),height/2,.041,.079,height-.09,.047,oak,'wood');
      k.box(0,1.389,.085,width*.78,1.91,.077,bronze,'metal');
      k.box(0,1.389,.132,width*.78-.078,1.823,.032,night?0x26494c:0xddc5a2,'matte');
      k.cyl(-width*.191,1.688,.161,.383,.022,night?light:0xce7951,night?'emit':'matte',pi/2);
      for(let j=0;j<3;j++){
        const w=width*.743;
        for(let i=0;i<27;i++){
          const t=i/26,q=.66+.181*Math.sin(t*7.5+j*1.1)+.09*Math.cos(t*14-2*j)-j*.138;
          k.box((t-.5)*w,.51+q/2,.165+j*.017,w/26+.003,q,.019,[0x92a28b,0x527978,0x24474b][j],'matte');
        }
      }
      for(let i=0;i<7;i++)k.box(-width*.19+Math.sin(i)*.133,1.295-i*.093,.223,.47-i*.045,.025,.01,bronze,'metal');
      k.box(0,height-.119,.121,width,.179,.279,walnut,'wood');
      k.box(0,height-.218,.216,width-.14,.027,.076,light,'emit');
      k.box(0,.116,.064,width,.232,.138,ink,'metal');
    });
  }
  function portal(k){
    // Terrazzo runner and a stepped ceiling continue up to the outside
    // paving. The narrow inlays follow the two real door widths.
    for(const {cx,cz,nz,w} of newBayArcades){
      const north=nz<0;
      const width=north?5.76:5.28;
      const x=north?624.347:cx;
      const z=cz-nz*4.973;
      k.box(x,.041,z,width,.008,9.96,0xc7b9a1,'matte');
      for(const side of [-1,1]){
        for(const [offset,color] of [[.043,walnut],[.173,bronze]]){
          k.box(x+side*(width/2-offset),.048,z,.058,.009,9.96,color,'metal');
        }
        const u=cx+side*(w/2-2.18);
        k.box(u,3.153,cz-nz*1.65,.528,.222,3.55,walnut,'wood');
        k.box(u,3.026,cz-nz*1.65,.113,.043,3.4,light,'emit');
      }
      for(let i=0;i<6;i++){
        const a=x+(i-2.5)*.375;
        k.box(a,3.18,cz-nz*3.16,.187,.194,5.84,oak,'wood');
      }
      for(let i=0;i<11;i++)k.box(x,.047,cz-nz*(.24+i*.095),width-.62,.008,.047,ink,'metal');
    }
  }
  function copyBay(k,y,block){
    const {x,z}=newBayShops.copyStation;
    // The player can still step on the copier plate in the open centre.
    k.at(x,y,z,0,()=>{
      k.box(0,.009,0,3.19,.016,1.887,0x7a6b57,'cloth');
      k.box(0,1.423,-1.077,3.21,2.84,.154,walnut,'wood');
      k.box(0,1.82,-.983,2.976,1.81,.068,ink,'matte');
      k.box(0,2.777,-.677,3.232,.119,.965,oak,'wood');
      k.box(0,2.704,-.338,3.054,.032,.102,light,'emit');
      k.sign(0,2.225,-.927,2.51,.394,'自助文印   /   PRINT','',0,'#243a38','#ffe8c2',null);
      for(const s of [-1,1]){
        const u=s*.99;
        k.box(u,.476,-.153,.924,.944,1.003,ink,'metal');
        k.box(u,.962,-.153,.952,.061,1.026,oak,'wood');
        for(let j=0;j<3;j++){
          k.box(u,.224+j*.271,.351,.856,.253,.048,walnut,'wood');
          k.box(u,.287+j*.271,.393,.23,.027,.038,bronze,'metal');
        }
        for(let j=0;j<4;j++)k.box(u,1.023+j*.065,-.055,.413,.06,.316,j===3?linen:cream,'matte',.028*j*s);
        for(let j=0;j<5;j++){
          k.box(u+(j-2)*.115,1.232,-.765,.097,.476,.242,j%2?linen:petrol,'cloth');
          k.box(u+(j-2)*.115,1.304,-.638,.071,.127,.016,cream,'matte');
        }
        block(5,x+u,y+.49,z-.153,.944,.98,1.01);
      }
      block(5,x,y+1.42,z-1.077,3.21,2.84,.154);
    });
  }
  // South gallery. Local +Z faces the walking aisle. These pieces are baked
  // into the cuttable facade so they are present before a floor is entered.
  function southWall(k,level){
    const y=heights[level]+(level===2?.038:0);
    for(const b of newBayShops.south[level])k.at(b.x,y,b.z,pi,()=>{
      const {w,depth:d,base:h,height:top,kind}=b;
      const seat=kind==='seat',tone=[petrol,0x344657,clay][level-2];
      k.box(0,top/2,0,w,top,.171,walnut,'wood');
      k.box(0,top/2,.098,w-.131,top-.14,.048,ink,'matte');
      for(const s of [-1,1]){
        k.box(s*(w/2-.047),top/2,.106,.078,top,.193,oak,'wood');
        k.box(s*(w/2-.048),top/2,.206,.019,top,.012,bronze,'metal');
      }
      k.box(0,top-.083,.571,w,.166,1.16,walnut,'wood');
      k.box(0,top-.132,1.152,w,.037,.024,bronze,'metal');
      k.box(0,top-.176,.899,w-.14,.022,.081,light,'emit');
      k.box(0,.067,d/2,w,.134,d,ink,'metal');
      k.box(0,.141,d/2,w,.024,d,light,'emit');
      const cap=h-(seat?.122:.044);
      k.box(0,(cap+.107)/2,d/2,w,cap-.199,d,seat?walnut:tone,seat?'wood':'matte');
      k.box(0,cap-.023,d/2,w,.046,d,bronze,'metal');
      k.box(0,.009,d+.154,w,.012,.047,bronze,'metal');
      if(seat){
        for(let j=-12;j<=12;j++)
          k.box(j*(w-.29)/24,top/2,.154,.073,top-.218,.064,oak,'wood');
        const pitch=(w-.33)/3;
        for(let j=-1;j<=1;j++){
          k.pad(j*pitch,h-.061,.595,pitch-.019,.122,.722,tone);
          k.pad(j*pitch,.858,.282,pitch-.02,.784,.192,tone,-.112);
        }
        for(const s of [-1,1]){
          k.box(s*(w/2-.097),.596,.556,.139,.372,.787,walnut,'wood');
          k.box(s*(w/2-.097),.794,.556,.144,.028,.8,bronze,'metal');
          k.pad(s*(w/2-.479),.738,.493,.489,.446,.186,linen,-.18);
        }
        // A small triptych above each seat, clear of the low third-floor soffit.
        const mid=(top+1.077)/2;
        for(let i=-1;i<=1;i++){
          const x=i*.766;
          k.box(x,mid,.206,.706,.916,.052,bronze,'metal');
          k.box(x,mid,.241,.659,.871,.023,i?cream:tone,'matte');
          k.cyl(x,mid+.104,.263,.196,.018,i?clay:linen,'matte',pi/2);
          for(let n=0;n<3;n++)
            k.box(x,mid-.105-n*.081,.278,.659,.054,.018,[petrol,oak,bronze][n],'matte',0,0,.093*i);
        }
        return;
      }
      k.box(0,h-.022,d/2,w,.044,d,cream,'matte');
      if(kind==='garden'){
        k.box(0,h,.322,w-.17,.031,.481,0x483526,'matte');
        const side=b.x<ox?-1:1;
        k.piece(new THREE.CylinderGeometry(.473,.473,.026,40),
          frame(side*.72,top-.887,.14,0,pi/2),0xffcf89,'emit');
        for(let i=0;i<14;i++){
          const x=(i-6.5)*.26;
          crown(k,x,h+.158,.324,.213,.256+.113*Math.sin(i*1.3),.217,i);
          const a=.56*Math.sin(i*2.4);
          k.ellipse(x,h+.41+.31*Math.cos(i*1.27),.31,.233,.96,.103,greens[i%4],'foliage',0,0,a);
        }
        return;
      }
      for(let i=-18;i<=18;i++)k.box(i*.148,.411,d,.051,.433,.026,oak,'wood');
      if(kind==='vinyl')recordWall(k);
      else teaWall(k);
    });
  }
  function recordWall(k){
    // Layered vinyl, paper label and tonearm in front of a brass waveform.
    const disc=(r,z,c,finish='metal')=>k.piece(
      new THREE.CylinderGeometry(r,r,.026,56),frame(0,1.784,z,0,pi/2),c,finish);
    disc(.892,.147,light,'emit');
    disc(.841,.178,0x161c23,'gloss');
    for(const r of [.449,.533,.679,.757])
      k.piece(new THREE.TorusGeometry(r,.009,4,56),frame(0,1.784,.199),0x49535b,'metal');
    disc(.271,.218,clay,'matte');disc(.071,.244,bronze);
    k.beam([.837,2.416,.26],[.581,1.485,.26],.029,bronze);
    k.box(.549,1.45,.263,.145,.071,.069,cream,'matte',0,0,.62);
    for(const s of [-1,1]){
      for(let i=0;i<19;i++){
        const h=.097+.73*Math.pow(Math.cos(i*.516+s),2)*(.3+.7*Math.sin(i*pi/19));
        k.box(s*(1.001+i*.09),1.879,.162,.048,h,.067,i%5?bronze:light,i%5?'metal':'emit');
      }
      k.box(s*2.405,1.197,.36,.579,.833,.41,walnut,'wood');
      k.box(s*2.405,1.197,.573,.528,.789,.028,0x19282a,'matte');
      for(const [y,r] of [[1.062,.188],[1.412,.088]]){
        k.cyl(s*2.405,y,.596,r,.026,bronze,'metal',pi/2);
        k.cyl(s*2.405,y,.619,r*.87,.032,ink,'rubber',pi/2);
        k.cyl(s*2.405,y,.646,r*.39,.036,0x465354,'gloss',pi/2);
      }
      for(let j=0;j<3;j++){
        const x=s*(.732+j*.498);
        k.box(x,1.01,.344,.449,.456,.078,[clay,linen,petrol][j],'matte');
        k.cyl(x,1.021,.396,.142,.025,0x1e262a,'gloss',pi/2);
        k.cyl(x,1.021,.418,.047,.024,bronze,'metal',pi/2);
      }
    }
  }
  function teaWall(k){
    k.piece(new THREE.CylinderGeometry(.648,.648,.027,48),frame(0,1.577,.148,0,pi/2),0xf2c88c,'emit');
    for(const s of [-1,1]){
      k.box(s*1.854,1.438,.339,1.761,.052,.466,oak,'wood');
      k.box(s*1.854,1.403,.521,1.663,.018,.061,light,'emit');
      for(let i=0;i<3;i++){
        const x=s*(1.231+i*.603);
        k.cyl(x,1.641,.347,.136,.362,[petrol,linen,clay][i],'ceramic',0,0,1.108);
        k.cyl(x,1.834,.347,.153,.044,bronze,'metal');
        cup(k,x,.78,.319);
      }
    }
    k.box(0,.861,.316,1.684,.165,.542,oak,'wood');
    k.ellipse(0,1.19,.325,.676,.524,.502,petrol,'ceramic');
    k.cyl(0,1.431,.325,.206,.042,bronze);
    k.ellipse(0,1.488,.325,.128,.099,.128,petrol,'ceramic');
    k.piece(new THREE.TorusGeometry(.2,.034,7,24),frame(-.327,1.2,.32),petrol,'ceramic');
    k.beam([.224,1.094,.32],[.533,1.355,.32],.066,petrol,'ceramic');
  }
  function build(level,k,block){
    const y=heights[level];
    if(level===2){
      garden(k,block);
      portal(k);
    }
    if(level>=2&&level<=4){
      const finish=y+(level===2?.038:0);
      circle(k,ox,finish+.006,oz,10.56,6.37,0x98816b,'matte',.934);
      circle(k,ox,finish+.009,oz,10.49,6.329,0xc9bba5,'matte',.956);
      circle(k,ox,finish+.012,oz,10.01,6.045,bronze,'metal',.99);
      // Wrap the four solid faces of the transfer lift. Keep all trim within
      // the wall thickness apart from a shallow light reveal.
      const h=level===4?2.54:3.23;
      for(let n=0;n<4;n++)k.at(629.15,finish,216.5,n*pi/2,()=>{
        k.box(0,h/2,1.386,2.79,h,.025,ink,'metal');
        k.box(0,h/2,1.402,2.51,h-.41,.025,0x835637,'wood');
        for(let j=-8;j<=8;j++)k.box(j*.142,h/2,1.424,.075,h-.42,.034,oak,'wood');
        for(const t of [.183,h-.185])k.box(0,t,1.419,2.694,.048,.054,light,'emit');
        k.box(0,1.342,1.451,1.244,1.16,.033,bronze,'metal');
        k.sign(0,1.342,1.474,1.192,1.113,(level-1)+'F','N E W   B A Y',0,'#25403e','#ffedcf',null);
      });
      if(level<4)for(const side of [-1,1]){
        const {offset,toe,top,rail}=newBayGallery,x=ox+side*offset;
        for(const t of [-1,1]){
          const u=x+rail*t;
          k.beam([u,finish-.013,toe],[u,heights[level+1]-.013,top],.105,walnut,'wood',true);
          k.beam([u+t*.107,finish+.017,toe],[u+t*.107,heights[level+1]+.017,top],.019,light,'emit',true);
        }
      }
      if(level>2){
        const e=newBayEntry();
        frieze(k,e.x,y,e.z+e.d/2+.088,e.w,level===3?3.24:2.59,level===3);
        block(level,e.x,y+.12,e.z+e.d/2+.154,e.w,.24,.145);
      }
    }
    if(level===5){
      copyBay(k,y,block);
      frieze(k,619.43,y,224.31,10.41,3.71,false);
      block(level,619.43,y+.12,224.376,10.41,.24,.145);
    }
    if(level===6)for(const x of [606.5,635.9]){
      frieze(k,x,y,224.31,9.88,2.81,true);
      block(level,x,y+.12,224.376,9.88,.24,.145);
    }
    newBayShops.suites[level].forEach(([x,z],i)=>{
      const contact=(u,h,v,w,t,d,yaw=0,disc=false)=>block(level,x+u,y+h,z+v,w,t,d,yaw,disc);
      k.at(x,y,z,0,()=>{
        if(level===3)exhibit(k,contact,i);
        else if(level===2||level===6)salon(k,contact,i,level===6);
        else booth(k,contact,i,level);
      });
    });
  }
  // A single schedule feeds both the model and the active floor lights.
  // The emitting face sits below its shade to avoid self-shadowing.
  function fixtures(level,k,spot){
    const y=heights[level],top=[3.18,3.18,3.3,3.3,2.52,4.13,3.05][level];
    const down=(x,z,h,angle,strength,tint,target=.65)=>{
      k?.cyl(x,y+h+.052,z,.123,.107,ink);
      k?.cyl(x,y+h,z,.103,.041,bronze);
      k?.cyl(x,y+h-.025,z,.081,.015,0xffedcf,'emit');
      spot?.(x,y+h-.061,z,angle,strength,tint,target);
    };
    newBayShops.suites[level].forEach(([x,z],i)=>{
      if(level===3||level===6){
        for(const s of [-1,1])down(x+s*.64,z+.33,top-.163,.54,.87,level===3?0xffd397:0xffebcd);
        return;
      }
      const h=level===5?2.33:level===2?2.26:2.035;
      k?.box(x,y+top-.112,z,level===2?3.26:2.48,.179,level===2?2.41:1.28,walnut,'wood');
      for(const side of [-1,1])k?.box(x,y+top-.203,z+side*(level===2?1.063:.504),
        level===2?3.03:2.26,.022,.049,light,'emit');
      for(const u of (level===2||level===5?[-.63,.63]:[0])){
        k?.cyl(x+u,y+(top+h)/2,z,.016,top-h,bronze);
        k?.cyl(x+u,y+h+.151,z,.082,.166,bronze);
        k?.cyl(x+u,y+h+.045,z,.302,.198,level===5?petrol:bronze,'metal',0,0,.44);
        k?.cyl(x+u,y+h-.056,z,.282,.036,light,'emit');
        k?.ellipse(x+u,y+h-.068,z,.267,.167,.267,light,'emit');
        spot?.(x+u,y+h-.178,z,.89,1.04,0xffcd8a,.62);
      }
    });
    if(level===2){
      for(const {cx,cz,nz,w} of newBayArcades)for(const s of [-1,1])
        spot?.(cx+s*(w/2-2.18),2.977,cz-nz*1.65,.72,.72,0xffdfa8,0);
      drops((i,x,h,z)=>{
        if(i%3===0&&h<5.4)spot?.(ox+x,h-.324,oz+z,.69,.68,0xffcb87,.76);
      });
      for(const s of [-1,1])for(const x of [608.86,630.07])
        down(x,oz+s*5.9,3.13,.7,.66,0xffe1ac);
    }
    if(level===3||level===4)for(const x of [612.85,616.1,619.35])
      down(x,208.67,top-.138,.67,.6,0xffcd91);
    if(level===5){
      const {x,z}=newBayShops.copyStation;
      spot?.(x,y+2.61,z-.338,.736,.82,0xffdead,.47);
    }
    if(level===5||level===6)for(const x of (level===5?[615.76,619.4,623.05]:[602.3,606.52,610.72,632.71,636.15,639.8]))
      down(x,224.96,top-.17,.59,.72,0xffddb1);
    if(level<2){
      for(const x of [597.16,602.86,608.66,614.46,624.46,636.06,641.11]){
        if(!level&&x===636.06)continue;
        for(const z of [219,222,225]){
          if(!level&&x>620&&z>220)continue;
          down(x,z,top-.177,.77,.91,level?0xffd79f:0xffe5c1,1.08);
        }
      }
    }
  }
  return {build,fixtures,chair,cup,taskChair,southWall};
})();
