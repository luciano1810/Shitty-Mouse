// White Sail Terminal 1. The building spans [0,68] x [0,42] in this frame.
// The lifts and the two flights of stairs use the city's standard simulation.
function terminalExterior({structure,indexBridge,buildPilot,opening,preview,onStairs,ruined}){
  const {Kit,branch,PI}=TIDE_KIT;
  const {signBoard}=TIDE_FITTINGS;
  const kWhite=0xe5e8e6,roof=0xc9d4d9,ink=0x163341,ash=0x5d7382,
    frame=0x668996,blue=0x306885,teal=0x168d8b,glass=0x77bbd2,amber=0xf1bb4d,warm=0xffe3ad;
  const id=TIDE_SITE.terminal.id;
  let root,envelope,outer,planes,curb,shades;
  const leaves=[],facilityOwners=new Map(),bridgeEnds=new Map();
  // Only the fixed collar and the fractured foot remain after the
  // retractable sleeve has been lost. They do not support the player.
  function damagedBridge(g){
    const root=branch(planes,g.id+' / 廊桥断座'),k=new Kit(root,0);
    const metal=0x435d65,edge=0x97734d,core=0x233239,coat=0xabb9ba;
    const z=TIDE_T1.hall;
    k.at(g.x,TIDE_SITE.terminal.storey,z,0,()=>{
      k.box(0,-.113,.16,2.88,.176,.34,metal,'metal');
      k.box(0,2.705,.118,2.86,.194,.256,coat,'metal');
      for(const s of [-1,1]){
        k.box(s*1.315,1.31,.123,.128,2.658,.232,metal,'metal');
        k.box(s*1.315,.453,.295,.097,.183,.38,core,'rubber');
        for(const h of [0,2.55]){
          const a=[s*1.294,h,.22],b=[s*1.268,h-.055,.454];
          k.beam(a,b,.067,edge,'metal',true);
          k.beam(b,[s*1.187,h-.221,.56+s*.106],.056,metal,'metal',true);
        }
        for(const i of [0,1]){
          const a=[s*(.65+i*.164),2.734,.157],b=[a[0]-.043,2.62,.423+i*.054];
          k.beam(a,b,.022,core,'rubber');
          k.beam(b,[b[0]+s*.132,2.27+i*.13,.446],.021,core,'rubber');
        }
      }
      for(let i=0;i<9;i++){
        const a=i*.29-1.3,h=.093+Math.cos(i*2)*.06;
        k.panel([[a,.005,.166],[a+.293,.005,.166],[a+.23,-h*.79,.425],[a+.041,-h,.32+h*1.31]],
          [0,1,0],.035,i%3===1?metal:coat,'metal');
      }
    });
    // Squashed sheet metal stays below the original bearing. The broken
    // post has no ownership or collision record of its own.
    k.at(g.x,.036,TIDE_T1.pier.z,0,()=>{
      k.box(0,.042,0,.804,.086,.84,core,'metal');
      k.cyl(0,.118,0,.291,.126,coat,'metal');
      k.cyl(.012,.229,-.015,.194,.14,core,'metal');
      for(let i=0;i<9;i++){
        const a=i*2*PI/9,b=a+.694,h=.173+Math.cos(i*2.7)*.085;
        const x=Math.cos(a),v=Math.sin(a);
        k.panel([[.193*x,.173,.193*v],[.193*Math.cos(b),.173,.193*Math.sin(b)],
          [.24*Math.cos(a+.41),.293+h,.24*Math.sin(a+.41)],[.222*x,.235+h,.222*v]],
          [x,0,v],.024,i%3?metal:edge,'metal');
      }
      for(const s of [-1,1])for(const r of [-1,1])
        k.cyl(.312*s,.103,.314*r,.038,.042,edge,'metal');
    });
    k.finish();
    return root;
  }
  // The two large opaque slabs share the curb's transform and lifetime.
  // No coverage from glazing, gaps above the road or retracting bridges.
  const covers=[];
  function prepareCover(view){
    if(!curb||!root.visible||!outer.visible||!curb.visible||TerminalFrame.inside())return;
    if(!covers.some(s=>view.intersectsBox(s.box)))return;
    for(let g=root.parent;g;g=g.parent)if(!g.visible)return;
    for(const m of curb.children)
      if(m._kitBaked&&(!m.visible||!m.material.visible||BuildingCuts.pierced(m)))return;
    for(const slab of covers)VISIBILITY3.blockSlab(slab,view);
  }
  function overhead(u,v,y,w,d){
    const corners=[[-1,-1],[-1,1],[1,1],[1,-1]];
    covers.push(VISIBILITY3.slab(corners.map(([a,b])=>{
      const [x,z]=TIDE_SITE.world(u+a*w*.5,v+b*d*.5);
      return [x,y,z];
    })));
  }
  // Continuous laminated glass: retain both optical faces and the
  // metal frame, omitting the four strips buried in adjoining panels.
  const sheet=new THREE.PlaneGeometry(1,1);
  sheet.setAttribute('color',new THREE.Float32BufferAttribute([
    .91,1,1, .91,1,1, .46,.69,.77, .46,.69,.77
  ],3));
  function curtain(k){
    // Four-metre structural rhythm with intermediate aluminium transoms.
    function side(span,edge){
      for(const level of [0,1]){
        const base=level*TIDE_SITE.terminal.storey,h=TerminalEnvelope.paneTop(level);
        const {breaks,pieces}=TerminalEnvelope.curtain(span,edge,level);
        for(let i=1;i<pieces.length;i++){
          const a=pieces[i-1],b=pieces[i],w=b-a,x=(a+b)/2;
          if(w<.001)continue;
          const cut=breaks.some(r=>a+.01>=r[0]&&b-.01<=r[1]);
          const low=cut?2.79:.064;
          const glazed=()=>{
            for(const side of [-1,1]){
              const m=TIDE_KIT.frame(x,base+(h+low)/2,side*.0225,side<0?PI:0);
              k.piece(sheet,m.scale(new THREE.Vector3(w,h-low,1)),glass,'glass');
            }
            if(!cut){
              k.box(x,base+.143,0,w,.282,.156,ash,'metal');
              // Clamp the glass at the existing shoe. Both gaskets go away
              // with the corresponding breakable panel.
              k.box(x,base+.292,0,w,.023,.091,ink,'rubber');
              k.box(x,base+.279,0,w,.018,.17,frame,'metal');
              k.box(x,base+1.151,0,w,.052,.094,teal,'metal');
            }
          };
          if(cut)glazed();
          else structure.pane(k,level,edge,x,w,glazed);
          if(!(a%2)&&!breaks.some(r=>a>r[0]+.01&&a<r[1]-.01))
            k.section('mullion','y',a,base+h/2,0,a%4===0?.125:.069,h,.185,ink,'metal');
        }
        k.box(span/2,base+2.796,0,span,.121,.174,ink,'metal');
        k.box(span/2,base+h-.14,0,span,.29,.219,ash,'metal');
        // Recess the joint below the fascia and terminate the pressure caps
        // at the four-metre structural bays, clear of the sliding leaves.
        for(const s of [-1,1]){
          k.box(span/2,base+h-.294,s*.082,span,.029,.041,ink,'rubber');
          for(let i=0;i<span;i+=4){
            const len=Math.min(4,span-i);
            k.box(i+len/2,base+h-.239,s*.109,len-.038,.045,.021,roof,'metal');
          }
        }
        for(const [a,b] of breaks){
          for(const x of [a,b])k.box(x,base+1.4,0,.136,2.8,.218,kWhite,'metal');
          k.box((a+b)/2,base+2.754,0,b-a,.132,.409,teal,'metal');
        }
      }
      for(const y of [4.589,10.239])k.box(span/2,y,0,span,.412,.479,frame,'metal');
    }
    side(68,'N');
    k.at(0,0,42,0,()=>side(68,'S'));
    k.at(0,0,0,-PI/2,()=>side(42,'W'));
    k.at(68,0,0,-PI/2,()=>side(42,'E'));
    // The outward curve of the canopy is modelled with a vaulted skin,
    // steel ribs, V-shaped struts and a glazed longitudinal roof light.
    const y=u=>10.55+1.48*Math.sin((u+5)*PI/26)**2+.41*Math.sin(u*.088);
    for(let j=-4;j<46;j++){
      const a=y(j),b=y(j+1),pitch=-Math.atan2(b-a,1);
      const clear=(j>=7&&j<10)||(j>=32&&j<35);
      // The east fascia is also the station wall. Stop at its inner edge,
      // leaving the raised concourse and its stairs clear overhead.
      k.box(32,(a+b)*.5,j+.5,72.02,clear?.086:.225,Math.hypot(b-a,1)+.022,
        clear?0x89d8df:j%6===0?0xb1c7cf:roof,clear?'glass':'metal',0,pitch);
      if(j%2===0)k.box(32,a+.133,j,72.05,.054,.053,ash,'metal');
      for(let x=-3;x<68;x+=8)k.beam([x,a-.206,j],[x,b-.206,j+1],.121,kWhite,'metal',true);
    }
    for(let x=2;x<68;x+=8){
      for(const z of [-2,44]){
        k.beam([x,8.762,z<0?.04:41.96],[x-2.07,y(z)-.24,z],.114,kWhite);
        k.beam([x,8.762,z<0?.04:41.96],[x+2.07,y(z)-.24,z],.114,kWhite);
      }
    }
    for(const z of [-4.064,46.064]){
      k.section('beam','x',32,y(z)-.167,z,72.054,.556,.154,teal,'metal');
      k.box(32,y(z)-.357,z,72.055,.06,.169,warm,'emit');
    }
    for(let i=0;i<6;i++){
      const x=3.7+i*10.8;
      k.box(x,12.304,19.5,7.27,.38,3.612,ash,'metal');
      for(let n=-3;n<=3;n++){
        k.box(x+n,12.539,19.5,.956,.1,3.483,0x264653,'gloss',0,.056);
      }
    }
    signBoard(k,'白 帆 机 场   T1','WHITE SAIL AIRPORT',33.8,8.68,-.349,17.9,2.18);
    signBoard(k,'白帆机场','WHITE SAIL   /   T1',34.5,8.61,42.397,10.29,1.722,0);
    signBoard(k,'侧门   /   到达厅','SIDE ENTRANCE     ·     ARRIVALS',26.5,3.487,-.322,6.232,.982);
    signBoard(k,'行李提取  01 · 02','T1   /   BAGGAGE CLAIM',TIDE_T1.baggage,3.21,42.215,3.62,.802,0);
    // Bridge and exposed lamp canopies share the same footprint as indoors.
    for(const g of TIDE_T1.gates){
      signBoard(k,g.id,'GATE',g.x+2.578,6.55,42.286,1.804,1.614,0);
    }
  }
  // Each service building owns its facade, sign, roof plant and collider.
  // All three public windows open onto the pedestrian side of the court.
  function serviceCourt(k){
    facilityOwners.clear();
    for(const f of TIDE_SITE.terminal.facilities){
      const {u,v,w,d,h,service}=f,front=v+d/2;
      const color=service==='bus'?blue:service==='crew'?teal:amber;
      const owner=structure.amenity(k,'kiosk',u,v,w,d,.03,h,()=>{
        k.box(u,h/2,v,w,h,d,service==='crew'?0xb5cac9:0xe2ddce);
        k.box(u,.28,v,w+.06,.49,d+.06,ash);
        k.box(u,h-.18,v,w+.34,.37,d+.36,frame,'metal');
        k.box(u,h-.48,v,w+.05,.25,d+.05,color,'metal');
        for(const y of service==='crew'?[1.73,5.72]:[1.73]){
          for(let i=0;i<6;i++){
            const x=u+(i-2.5)*w/6;
            k.box(x,y,front+.038,w/6-.19,2.17,.079,ink,'metal');
            k.box(x,y,front+.082,w/6-.31,2.02,.028,glass,'tint');
            k.box(x,y+.52,front+.121,w/6-.19,.055,.062,ash);
          }
          for(const side of [-1,1])for(let i=0;i<4;i++)
            k.box(u+side*(w/2+.024),y,v+(i-1.5)*d/4,.052,1.79,d/4-.36,blue,'metal');
        }
        // The service road overlooks the rear elevations, with loading
        // shutters for baggage, dispatch windows and a crew entrance.
        const rear=v-d/2;
        for(const y of service==='crew'?[1.91,5.72]:[1.91]){
          for(const side of [-1,1])for(let i=0;i<2;i++){
            const x=u+side*(2.68+i*1.81);
            k.box(x,y,rear-.044,1.67,1.94,.09,ink,'metal');
            k.box(x,y,rear-.098,1.54,1.79,.04,blue,'metal');
            k.box(x,y+.45,rear-.134,1.56,.06,.046,ash);
          }
        }
        k.box(u,1.49,rear-.062,3.13,2.96,.13,ink,'metal');
        if(service==='locker'){
          for(let j=0;j<15;j++)k.box(u,.14+j*.189,rear-.137,2.94,.176,.052,ash,'metal');
        }else for(const side of [-1,1]){
          k.box(u+side*.737,1.47,rear-.152,1.40,2.76,.058,blue,'metal');
          k.box(u+side*.155,1.21,rear-.214,.062,.69,.058,kWhite);
        }
        k.box(u,3.08,rear-.58,3.78,.12,1.26,color,'metal');
        signBoard(k,f.name,f.code,u,3.74,rear-.115,4.91,.85);
        k.box(u,3.17,front+.77,w-.46,.19,1.72,color,'metal');
        k.box(u,3.06,front+1.33,w-1.1,.036,.12,warm,'emit');
        signBoard(k,f.name,f.code,u,3.79,front+.18,6.98,.98,0);
        k.box(u,1.05,front+.22,4.25,.118,.56,kWhite);
        if(service==='locker'){
          for(const side of [-1,1])for(let i=0;i<5;i++)for(let j=0;j<4;j++){
            const x=u+side*(2.68+i*.69),y=.6+j*.56;
            k.box(x,y,front+.14,.66,.531,.18,(i+j)%3?teal:ash,'metal');
            k.box(x+.197,y,front+.24,.1,.09,.04,kWhite);
          }
        }else signBoard(k,service==='bus'?'接机  ←  T1':'机组服务',service==='bus'?'GROUND TRANSPORT':'CREW SERVICES',u+3.92,1.81,front+.2,2.82,.95,0);
        for(const side of [-1,1]){
          k.box(u+side*2,h+.36,v-1,2.39,.77,1.85,roof,'metal');
          k.cyl(u+side*2,h+.77,v-1,.73,.099,ink,'metal');
          for(let j=-3;j<=3;j++)k.box(u+side*2+j*.18,h+.84,v-1,.058,.04,1.34,ash);
        }
      });
      facilityOwners.set(service,owner);
    }
  }
  function forecourt(k){
    // The plaza leads to arrivals. On the east the train platform shares
    // a doorway and floor level with the upstairs departures hall.
    // These are the same surveyed top faces as roadPlan.indexStreetFaces.
    // Paint has no side faces or unmodelled step at mouse height.
    const plaza=.0415,arrivals=.1125,departures=TIDE_SITE.terminal.storey;
    covers.length=0;
    overhead(-3.433,20.005,departures-.118,6.876,43.11);
    overhead(-7.81,20.007,8.388,15.71,48.005);
    const plane=new THREE.PlaneGeometry(1,1).rotateX(-PI/2);
    const mark=(x,y,z,w,d,col)=>{
      const m=new THREE.Matrix4().makeScale(w,1,d).setPosition(x,y,z);
      k.piece(plane,m,col,'stone');
    };
    k.box(32,plaza-.0125,-7.1,62,.025,14.12,0xabb3b3);
    k.box(26.5,plaza-.008,-.02,1.8,.016,.04,ash,'metal');
    k.panel([[25.6,plaza-.006,0],[25.6,.016,.62],[27.4,.016,.62],[27.4,plaza-.006,0]],
      [0,1,0],.012,ash,'metal');
    for(let i=0;i<17;i++)mark(1.48+i*3.73,plaza+.001,-7,.018,13.92,0x848f92);
    mark(26.5,plaza+.002,-2.15,.26,4.18,amber);
    mark(32.75,plaza+.002,-4.31,48.76,.21,amber);
    for(const f of TIDE_SITE.terminal.facilities){
      const end=f.v+f.d/2+.66;
      mark(f.u,plaza+.002,(end-4.4)/2,.21,-4.4-end,amber);
      mark(f.u,plaza+.003,end,.8,.5,amber);
    }
    for(const x of [19,32]){
      structure.amenity(k,'canopyPost',x,-6.317,.256,.256,.04,4.2,()=>{
        k.cyl(x,2.084,-6.317,.127,4.12,ash);
        k.cyl(x,.153,-6.317,.151,.217,ink);
        k.cyl(x,.274,-6.317,.157,.026,frame);
        k.cyl(x,3.097,-6.317,.145,.189,ink);
        k.beam([x,3.094,-6.317],[x,4.173,-9.293],.097,ash);
      },true);
    }
    k.box(25.5,4.221,-5.202,15.28,.135,10.405,glass,'glass');
    for(let i=0;i<=9;i++)k.section('beam','z',18+i*1.6667,4.113,-5.2,.088,.182,10.418,frame,'metal');
    k.section('sill','x',25.5,4.142,-10.346,15.233,.249,.172,ash,'metal');
    signBoard(k,'T1  侧门   ·   西北服务区','SERVICE COURT    /    SIDE ENTRANCE',25.5,3.391,-9.214,6.452,1.04);
    signBoard(k,'←  寄存     机场巴士  →','LEFT LUGGAGE    /    AIRPORT BUS',25.5,3.391,-8.991,6.452,1.04,0);
    leaves[2]=[];
    for(const sign of [-1,1]){
      const leaf=branch(curb,'到达厅自动门',26.5+sign*.433,0,-.035);
      const dl=new Kit(leaf,0);
      dl.box(0,1.347,0,.861,2.684,.061,glass,'tint');
      dl.box(sign*-.408,1.348,0,.045,2.692,.082,ink,'metal');
      dl.box(0,1.188,0,.858,.101,.075,teal,'metal');
      dl.finish();leaves[2].push(leaf);
    }
    structure.portal(2,leaves[2]);
    k.box(-3.433,departures-.118,20.005,6.876,.236,43.11,0x879ca2,'stone');
    // Cut the entire doorway out of the slab. A second sloping face on
    // top of an uncut slab would still clip the player at the low end.
    const paving=(x0,x1,z0,z1)=>k.box((x0+x1)/2,arrivals-.051,(z0+z1)/2,
      x1-x0,.102,z1-z0,0xbcc2c0);
    paving(-6.676,-1.65,-1.5,41.5);
    paving(-1.65,-.153,-1.5,18.85);
    paving(-1.65,-.153,22.15,41.5);
    const threshold=.016;
    k.panel([[-1.65,arrivals-.006,18.85],[-1.65,arrivals-.006,22.15],
      [0,threshold-.006,22.15],[0,threshold-.006,18.85]],[0,1,0],.012,0xbcc2c0,'stone');
    k.box(-7.81,8.388,20.007,15.71,.265,48.005,roof,'metal');
    for(let j=-3;j<44;j+=2){
      k.box(-7.841,8.197,j,15.762,.176,.078,frame,'metal');
      for(const s of [-1,1])k.box(-5.22+3.4*s,8.052,j,.101,.047,1.824,warm,'emit');
    }
    for(const z of [1,9,16,25,33,41]){
      structure.amenity(k,'canopyPost',-4.468,z,.514,.514,.042,8.19,()=>{
        k.cyl(-4.468,4.126,z,.256,8.196,ash);
        for(const base of [arrivals,departures]){
          k.cyl(-4.468,base+.225,z,.287,.449,ink);
          k.cyl(-4.468,base+.459,z,.287,.036,amber);
          k.cyl(-4.468,base+1.53,z,.265,.338,teal);
          for(const y of [1.345,1.714,2.687])
            k.cyl(-4.468,base+y,z,.273,.037,kWhite);
        }
        for(const y of [4.246,7.939]){
          const cap=y<6?4.564:8.24;
          k.cyl(-4.468,y-1.286,z,.288,.295,ink);
          for(const x of [-6.838,-1.888]){
            k.box(x,(cap+y)*.5,z,.254,cap-y,.253,ash,'metal');
            k.box(x,cap,z,.425,.088,.482,ink,'metal');
            k.box(x,y+.044,z,.324,.072,.354,amber,'metal');
          }
          k.beam([-4.468,y-1.286,z],[-6.838,y,z],.119,kWhite);
          k.beam([-4.468,y-1.286,z],[-1.888,y,z],.119,kWhite);
        }
      },true);
    }
    // Recessed aluminium ceiling bays with warm baffles and inset luminaires.
    for(const x of [-5.91,-2.16]){
      k.box(x,4.468,20,.385,.179,42.98,ink,'metal');
      for(const s of [-1,1])k.box(x+s*.212,4.422,20,.054,.12,42.98,0xb17b4d,'metal');
      for(let i=0;i<11;i++)k.box(x,4.369,i*3.88+.66,.11,.031,3.31,warm,'emit');
    }
    for(let i=0;i<22;i++){
      const z=-1.24+i*2;
      k.box(-3.427,4.512,z,6.834,.106,.114,frame,'metal');
    }
    for(const lv of [0,1]){
      const base=lv*departures,top=lv?departures:arrivals;
      // Concrete slab expansion joints and subtle tonal bays along the curb promenade.
      for(let i=0;i<16;i++){
        const z0=-1.5+i*43/16, zc=z0+43/32;
        const onRamp=!lv && z0>18.7 && z0<22.3;
        mark(onRamp?-4.06:-3.34,top+.001,z0,onRamp?4.76:6.22,.028,0x8c979a);
        if(i%2===0 && (!lv?zc<18.5||zc>22.5:true))
          mark(-4.10,top+.0006,zc,4.55,43/16-.08,0xb1b9b8);
      }
      mark(-4.468,top+.001,20,.032,42.8,0x899497);
      mark(-1.85,top+.001,20,.028,42.8,0x8f9a9d);
      mark(-5.58,top+.001,20,.055,42.8,0x97a2a4);
      for(let i=0;i<31;i++)mark(-6.573,top+.002,-1.5+(i+.5)*43/31,.206,43/31,i%2?amber:ink);
      for(let z=2;z<42;z+=2.6){
        if(Math.abs(z-20.5)<3.5)continue;
        structure.amenity(k,'bollard',-6.018,z,.178,.178,top,.933,()=>{
          k.cyl(-6.018,top+.4665,z,.084,.933,steelColor);
          k.cyl(-6.018,top+.8015,z,.089,.067,amber);
        },true);
      }
      for(const dz of [-.21,.21])mark(-4.07,top+.002,20.5+dz,4.84,.114,amber);
      for(const x of [-6.21,-1.91])mark(x,top+.003,20.5,.47,1.28,amber);
      // The sliding leaves run behind this portal. Keep all the floor
      // markings flush with the pavement and clear of the sloping threshold.
      const band=lv?0x23638a:0x0e756e;
      k.at(-.283,base,20.5,-PI/2,()=>{
        for(const side of [-1,1]){
          const u=side*1.747;
          k.box(u,1.375,0,.245,2.75,.245,ink,'metal');
          k.box(u,1.501,.134,.198,2.224,.044,band,'metal');
          k.box(u,.264,.108,.236,.347,.095,ash,'metal');
          k.box(u-side*.091,1.556,.17,.03,2.103,.028,warm,'emit');
          k.box(u,1.255,.172,.136,.219,.039,ink,'metal');
          k.box(u,1.29,.196,.082,.044,.012,0x86ffca,'emit');
          k.box(side*3.216,2.986,.012,.105,.626,.19,amber,'metal');
        }
        k.box(0,2.669,.11,3.809,.144,.521,band,'metal');
        k.box(0,2.592,.261,3.509,.026,.063,warm,'emit');
        k.box(0,2.67,.38,.285,.085,.048,ink,'rubber');
      });
      for(const v of [18.26,22.74]){
        mark(-4.138,top+.003,v,4.733,.393,band);
        for(let j=0;j<19;j++)mark(-6.33+j*.244,top+.005,v,.124,.086,kWhite);
      }
      const panels=[];
      for(const sign of [-1,1]){
        const leaf=branch(curb,'路侧感应门',-.076,base,20.5+sign*.792);
        const dl=new Kit(leaf,0);
        dl.box(0,1.318,0,.064,2.627,1.572,glass,'tint');
        dl.box(0,1.319,sign*-.761,.094,2.624,.059,ash,'metal');
        dl.box(0,1.117,0,.096,.129,1.564,teal,'metal');
        for(const i of [-1,1]){
          dl.box(0,1.117+i*.085,0,.097,.019,1.56,kWhite,'metal');
          dl.box(-.051,1.117,i*.457,.009,.069,.18,warm,'matte',0,sign*.32);
        }
        dl.finish();panels.push(leaf);
      }
      leaves[lv]=panels;structure.portal(lv,panels);
      // Both boards clear the 2.75 m portal. Only departures has a low 3.309 m beam.
      const signY=lv?3.03:3.42;
      signBoard(k,lv?'T1  主入口   ·   出发  2F':'T1  主入口   ·   到达  1F',lv?'DEPARTURES':'ARRIVALS',
        -.62,base+signY,20.5,6.42,.961,-PI/2,lv?.48:1);
      signBoard(k,lv?'即停即走  →':'出租车   /   接机',lv?'DROP-OFF   ·   T1':'PICK-UP   ·   T1',-9.616,base+3.201,35.5,5.222,1.123,0);
    }
    for(let n=0;n<6;n++)mark(-10,.035,19.05+n*.632,5.8,.318,kWhite);
    for(const z of [8,16,28,36]){
      mark(-9.333,departures+.003,z,.085,4.017,kWhite);
      mark(-12.693,departures+.003,z,.134,5.016,amber);
    }
  }
  const steelColor=0x98a9a7;
  function build(parent,city){
    const b=city.getBuilding(id);
    const t=TIDE_SITE.terminal;
    root=branch(parent,'白帆机场 · T1',t.origin[0],0,t.origin[1],TerminalFrame.theta);
    outer=branch(root,'航站楼');
    envelope=branch(outer,'玻璃幕墙及大跨屋面');
    const k=new Kit(envelope,23,true);
    curtain(k);k.finish();
    curb=branch(outer,'到达广场与双层路侧');
    const cover=new Kit(curb,18);forecourt(cover);cover.finish();
    const court=new Kit(branch(root,'西北服务区'),17);
    serviceCourt(court);court.finish();
    shades=[];
    const holes=TIDE_T1.shaftOpenings(b.core);
    for(const lv of [0,1]){
      const inner=branch(outer,'候机楼透景 '+lv,0,lv*b.floorHeight,0);
      const k=new Kit(inner,24,true);
      // 玻璃后还能看见相邻层。它的楼板、隔断和灯槽也要让出实际井道。
      const panel=(x,y,z,w,h,d,c,finish,cuts=holes)=>
        slabPanels3(x-w/2,z-d/2,x+w/2,z+d/2,cuts,(l,t,r,b)=>
          k.box((l+r)/2,y,(t+b)/2,r-l,h,b-t,c,finish));
      panel(34,-.143,21,68,.26,42,0x9ba8a8,undefined,lv?holes:[]);
      const ceiling=lv?5.05:4.25;
      panel(34,ceiling,21,67.88,.11,41.9,0xe9e5d6,undefined,lv?[]:holes);
      for(let i=0;i<9;i++){
        panel(3+i*7.5,lv?4.952:4.162,21,.15,.044,40.19,warm,'emit');
        for(const z of [4,20,38])k.cyl(3+i*7.5,ceiling*.5,z,.215,ceiling,kWhite);
      }
      for(const z of [10,32])panel(34,1.334,z,52,2.657,.47,0x426477,'tint');
      k.finish();shades.push(inner);
    }
    planes=branch(root,'停机坪 · 靠桥航班');
    for(const g of TIDE_T1.gates){
      // Keep the bridge on a separate pivot fixed to its terminal end.
      const parked=branch(planes,g.flight+' / 靠桥'),sleeve=branch(planes,g.id+' / 廊桥');
      const jets=new Kit(parked,18),bridge=new Kit(sleeve,18);
      // Engines and gear lie entirely below the wing. Only the docked
      // aircraft combines them. Its flying and wrecked versions retain
      // their separate pivots. No additional batch per engine.
      const belly=new Kit(branch(parked,'靠桥发动机与起落架'),0);
      const {jet,link}=structure.aircraft(g,parked,sleeve);
      bridgeEnds.set(g,{link,trim:null,belly:belly.root});
      jets.object(jet,()=>{
        jets.at(g.axis,TIDE_JET.floor,69,0,()=>{
          belly.matrix.copy(jets.matrix);
          const parts={gear:belly,pods:{[-1]:belly,1:belly}};
          belly.object(jet,()=>TIDE_JET.airframe(jets,g.id==='01'?teal:blue,true,false,parts));
        });
        jets.ellipse(g.axis,.031,69,5.8,.002,31.5,0x182430,'shadow');
        jets.ellipse(g.axis,.0315,71.44,27.4,.002,5.14,0x182430,'shadow');
      });
      bridge.object(link,()=>bridge.at(0,b.floorHeight,0,0,()=>TIDE_JET.bridge(bridge,g)));
      jets.finish();belly.finish();indexBridge(g,bridge,b.floorHeight);
    }
    buildPilot(parent);
    outer.updateMatrixWorld(true);
    root.visible=false;
    return root;
  }
  function section(cut,floor){
    // 机场路侧、停机坪和两架靠桥飞机与大厅分开，机身和廊桥仍走原事故入口。
    if(cut)for(const group of [envelope,...shades])
      group.traverse(mesh=>BuildingCuts.aperture(mesh,cut));
    SectionView.floorCuts(outer,floor,true);
    SectionView.terminalShell(BuildingDamage.states.get(id),!TerminalFrame.inside());
  }
  function update(eye,plan,panorama){
    if(!root)return;
    const [cx,cz]=TIDE_SITE.world(34,41);
    const near=Math.hypot(eye.x-cx,eye.z-cz);
    root.visible=panorama||near<329;
    if(!root.visible)return;
    outer.visible=!ruined(id);
    const cam=Tide.editorPreview&&Tide.inspectionCamera||R3.camera;
    const local=TerminalFrame.inside()&&!cam?.isOrthographicCamera&&cam?.position;
    for(const [g,end] of bridgeEnds){
      end.belly.visible=!(local&&TIDE_JET.belowSill(local,g)&&structure.available(g.id));
      const lost=outer.visible&&end.link.broken;
      if(lost&&!end.trim)end.trim=damagedBridge(g);
      if(end.trim)end.trim.visible=lost;
    }
    for(let lv=0;lv<2;lv++)for(let j=0;j<2;j++)
      leaves[lv][j].position.z=20.5+(2*j-1)*(.792+opening(lv)*1.545);
    for(let j=0;j<2;j++)leaves[2][j].position.x=26.5+(2*j-1)*(.433+opening(2)*.91);
    const visible=plan?.airport?plan:preview();
    const climbing=visible?.airport&&onStairs();
    shades[0].visible=!climbing&&visible?.level!==0;shades[1].visible=!climbing&&visible?.level!==1;
  }
  return {build,update,section,prepareCover,changeExterior:structure.hole,facility:service=>facilityOwners.get(service)};
}
