// T1 fittings. The same physical object owns the model, use point, collision
// primitives, original game's damage key and any animated moving parts.
const TIDE_FITTINGS=(()=>{
  const {Kit,branch,frame,PI}=TIDE_KIT;
  const steel=0x8799a0,pale=0xd1d9d8,ink=0x20343f,old=0x445663,
    amber=0xf5b437,blue=0x326886,teal=0x188984,glass=0x75b6c7,white=0xf6f0dc,
    rubber=0x222a32,wood=0xb98954;
  const colors=[0xc9703d,0x264e69,0x278c83,0xb8a07e,0x92384e,0x353e51];
  // Reuse the city's cached forms. Fittings still share their owner's baked
  // ranges, including the small seatback details and the cloth piping.
  function form(k,x,y,z,w,h,d,r,c,kind='metal',pitch=0){
    k.piece(FORM3.bevel(w,h,d,r),frame(x,y,z,0,pitch),c,kind);
  }
  // A single vertex-coloured inset for every seatback, no texture or label
  // per seat. The sail matches the airline's tail, over a twilight horizon.
  let inset;
  function entertainment(k){
    if(!inset){
      const p=[],idx=[],colors=[];
      function face(points,z,top,base=top){
        const n=p.length/3;
        for(const [x,y] of points){
          const t=(y+.084)/.168;
          p.push(x,y,z);
          for(let i=0;i<3;i++)colors.push(top[i]*t+base[i]*(1-t));
        }
        for(let j=2;j<points.length;j++)idx.push(n,n+j,n+j-1);
      }
      face([[-.149,-.084],[.149,-.084],[.149,.084],[-.149,.084]],0,[.007,.035,.082],[.04,.25,.31]);
      face([[-.149,-.084],[.149,-.084],[.149,-.021],[.035,-.051],[-.149,-.038]],-.001,[.009,.054,.118]);
      face([[-.04,-.019],[.004,.049],[.001,-.016]],-.002,[.84,.83,.65]);
      face([[.009,-.016],[.012,.022],[.039,-.016]],-.002,[.22,.79,.68]);
      face([[-.057,-.024],[.054,-.024],[.019,-.034],[-.025,-.034]],-.002,[.48,.81,.84]);
      inset=new THREE.BufferGeometry();
      inset.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
      inset.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
      inset.setIndex(idx);inset.computeVertexNormals();
    }
    k.piece(inset,frame(0,.059,-.085),0xffffff,'emit');
  }
  function luggage(k,c=blue,side=false){
    k.at(0,side?.26:.35,0,0,()=>{
      form(k,0,0,0,.435,.605,.27,.034,c,'gloss');
      for(const s of [-1,1]){
        k.box(s*.218,0,0,.009,.55,.021,old,'rubber');
        form(k,s*.152,-.276,.097,.112,.071,.077,.014,ink,'rubber');
      }
      for(let i=-2;i<=2;i++)k.box(.076*i,.01,.136,.018,.51,.018,c,'gloss');
      for(const sign of [-1,1]){
        k.cyl(.13*sign,.365,0,.013,.14,steel);
        for(const s of [-1,1])k.cyl(.158*sign,-.314,.093*s,.039,.046,rubber,'rubber',0,PI/2);
      }
      k.box(0,.439,0,.278,.035,.045,rubber,'rubber');
      k.box(0,0,0,.444,.61,.028,ink,'matte');
      k.box(.132,.268,.146,.09,.149,.009,white,'stone',0,0,.23);
      k.box(.132,.255,.151,.077,.043,.01,amber);
    },0,side?PI/2:0);
  }
  function cart(k){
    for(const side of [-1,1]){
      k.beam([.23*side,.19,-.31],[.23*side,.19,.32],.026,steel);
      k.beam([.23*side,.19,-.29],[.23*side,.99,-.42],.026,pale);
      for(const d of [-.24,.25])k.cyl(.23*side,.09,d,.088,.048,rubber,'rubber',0,PI/2);
    }
    k.box(0,.2,0,.53,.048,.73,steel,'metal');
    for(let j=0;j<5;j++)k.box(0,.234,-.23+j*.119,.49,.031,.043,pale,'metal');
    k.box(0,.693,-.265,.56,.24,.248,ink,'metal');
    k.box(0,.699,-.134,.47,.16,.014,teal);
    k.box(0,.986,-.421,.594,.056,.052,ink,'rubber');
    k.box(0,.695,-.396,.354,.041,.026,amber);
  }
  function seatBack(k){
    form(k,0,.055,-.063,.353,.222,.039,.016,ink,'gloss');
    entertainment(k);
    form(k,0,-.195,-.064,.341,.216,.033,.012,0x92a7ad,'matte');
    k.box(0,-.106,-.085,.075,.025,.019,old,'metal');
    for(const s of [-1,1]){
      k.box(s*.17,-.243,-.082,.014,.103,.013,old,'metal');
      k.box(s*.12,-.059,-.085,.047,.006,.005,steel,'metal');
    }
    k.box(0,-.295,-.09,.301,.015,.004,0x344c59,'rubber');
    k.box(0,-.295,-.083,.274,.012,.008,steel,'metal');
  }
  // At a few pixels per waiting-room seat the bevels and fabric seam are
  // subpixel. Keep the same dimensions, pitch, upholstery, rail and arms.
  function plain(k,x,y,z,w,h,d,r,c,kind='metal',pitch=0){
    k.box(x,y,z,w,h,d,c,kind,0,pitch);
  }
  function seat(k,c,air,back,far=false){
    if(air){
      for(const side of [-1,1]){
        const dx=side*.265;
        form(k,dx,.409,.014,.481,.144,.517,.047,c,'cloth');
        k.at(dx,.807,-.242,0,()=>{
          form(k,0,0,0,.481,.875,.116,.046,c,'cloth');
          form(k,0,.321,.012,.414,.194,.159,.038,c,'cloth');
          // The cover turns over the top of the headrest. Both faces sit
          // outside the foam, and the sitter still has the original clearance.
          k.box(0,.424,.011,.316,.012,.16,0xebe6ce,'cloth');
          form(k,0,.359,.094,.316,.136,.013,.004,0xebe6ce,'cloth');
          k.box(0,.307,.101,.297,.012,.003,0x46a5a5,'cloth');
          k.box(0,.366,-.07,.307,.122,.009,0xdadcd3,'cloth');
          // Woven centre panel and two raised bolsters above the lap belt.
          const fabric=c===0x1b666c?0x388482:0x37668a;
          form(k,0,-.036,.058,.349,.486,.029,.012,fabric,'cloth');
          for(const edge of [-1,1]){
            form(k,edge*.199,-.031,.049,.068,.513,.068,.018,c,'cloth');
            k.box(edge*.156,-.037,.074,.006,.427,.003,0x89a8b4,'cloth');
            k.box(edge*.159,-.342,.148,.049,.012,.141,0x293846,'cloth',-edge*.17,.119);
          }
          k.box(0,-.198,.074,.307,.008,.004,0x213f59,'cloth');
          k.box(0,.312,-.073,.304,.009,.004,0x78bcb6,'cloth');
          if(back){
            // The detachable rear trim must follow its original damage owner.
            back.matrix.copy(k.matrix);
            back.object(k.owner,seatBack);
          }else seatBack(k);
        },-.119);
        k.box(dx,.176,0,.066,.351,.367,steel,'metal');
      }
      for(let i=-1;i<=1;i++){
        form(k,i*.511,.614,.003,.053,.059,.465,.017,ink,'matte');
        k.box(i*.511,.492,-.165,.035,.209,.057,steel,'metal');
      }
    }else{
      const panel=far?plain:form;
      panel(k,0,.377,-.006,.535,.058,.513,.023,steel);
      panel(k,0,.422,.004,.509,.083,.489,.033,c,'cloth');
      panel(k,0,.69,-.225,.535,.541,.087,.037,steel,'metal',-.143);
      panel(k,0,.696,-.188,.496,.493,.081,.032,c,'cloth',-.143);
      if(!far){
        // Separate upholstery insert follows the same rake as the metal shell.
        k.at(0,.696,-.188,0,()=>{
          k.box(0,0,.043,.366,.411,.01,c===teal?0x319998:0x457e97,'cloth');
          for(const sign of [-1,1])k.box(sign*.186,0,.047,.009,.409,.008,0x99c6c0,'cloth');
          k.box(0,.191,.051,.366,.016,.006,c===teal?amber:pale,'cloth');
        },-.143);
        k.box(0,.419,.249,.427,.011,.008,0x9fc5c5,'cloth');
        for(const y of [.562,.758])k.box(0,y,-.137-.143*(y-.696),.454,.009,.007,old,'cloth',0,-.143);
        panel(k,-.273,.599,.01,.049,.024,.341,.008,ink,'rubber');
      }
      panel(k,-.273,.579,0,.041,.041,.434,.013,pale);
      k.box(-.273,.469,-.167,.034,.23,.039,steel,'metal');
    }
  }
  function waitingRow(k,w,far=false){
    const count=Math.max(1,Math.floor(w/.62)),space=(w-.22)/count;
    for(let i=0;i<count;i++)k.at(-w/2+.11+space*(i+.5),0,0,0,()=>seat(k,i%7===5?teal:blue,false,null,far));
    k.box(0,.316,0,w-.186,.072,.127,steel,'metal');
    if(!far){
      k.box(0,.292,.058,.297,.078,.061,ink,'metal');
      for(const side of [-1,1])k.box(side*.053,.292,.091,.039,.014,.008,pale,'metal');
    }
    for(const s of [-1,1]){
      k.box(s*(w*.5-.49),.176,0,.091,.291,.079,steel,'metal');
      if(far)k.box(s*(w*.5-.49),.04,0,.136,.08,.531,steel,'metal');
      else{
        form(k,s*(w*.5-.49),.054,0,.136,.068,.531,.016,steel);
        for(const end of [-1,1])k.box(s*(w*.5-.49),.024,end*.19,.154,.028,.108,rubber,'rubber');
      }
    }
  }
  function screen(k,x,y,z,scale=1,flipped=false){
    k.at(x,y,z,flipped?PI:0,()=>{
      k.box(0,.074*scale,0,.064*scale,.15*scale,.088*scale,steel,'metal');
      k.at(0,.281*scale,0,0,()=>{
        form(k,0,0,0,.505*scale,.32*scale,.05*scale,.012,ink);
        k.box(0,0,.026*scale,.456*scale,.273*scale,.014*scale,0x184d69,'gloss');
        for(let i=0;i<3;i++)k.box(-.035*scale,(.074-.058*i)*scale,.035*scale,
          (.326-.061*i)*scale,.012*scale,.005*scale,i===0?amber:pale,'emit');
      },-.138);
    });
  }
  function signBoard(k,text,code,x,y,z,w,height,angle=PI,scale=1){
    k.at(x,y,z,angle,()=>{
      k.box(0,0,0,(w+.066)*scale,(height+.064)*scale,.121*scale,ink,'metal');
      k.sign(0,0,.064*scale,w*scale,height*scale,text,code,0);
    });
  }
  function carousel(k,r,tasks,labels,luggageRide){
    const {l,len,path}=TerminalCarousel;
    for(const s of [-1,1]){
      k.cyl(s*l,.273,0,2.38,.53,steel,'metal');
      k.cyl(s*l,.51,0,1.36,.16,old);
      k.cyl(s*l,.598,0,1.23,.056,pale);
    }
    k.box(0,.273,0,l*2,.53,4.76,old,'metal');
    k.box(0,.555,0,l*2,.132,2.51,pale,'metal');
    for(const side of [-1,1]){
      k.box(0,.09,side*2.375,2*l,.131,.028,ink,'metal');
      k.box(0,.481,side*2.379,2*l,.034,.022,pale,'metal');
      for(let j=-4;j<=4;j++)k.box(j*1.337,.31,side*2.381,.014,.309,.01,old,'metal');
    }
    const steps=136;
    for(let i=0;i<steps;i++){
      const [x,z,a]=path(i*len/steps);
      k.box(x,.559,z,len/steps*.978,.073,1.046,i%2?0x27313d:rubber,'rubber',a);
      k.box(x+Math.sin(a)*.52,.553,z+Math.cos(a)*.52,.369,.049,.039,amber,'metal',a);
    }
    const flight=TIDE_T1.gates[r.number-1];
    // Text belongs to the moving fixture's local root. The baked kit already
    // contains the room offset and must not translate this second time.
    for(const x of [-.76,.76])k.cyl(x,1.31,0,.043,1.43,steel);
    for(const a of [0,PI]){
      signBoard(labels,'行李提取   '+flight.id,'BAGGAGE CLAIM     '+flight.flight,0,2.105,.083*Math.cos(a),3.12,.85,a);
      labels.sign(-4.1,.313,2.404*Math.cos(a),1.43,.283,flight.id+'   /   '+flight.flight,'',a);
    }
    const moving=r.group;
    luggageRide.carousel(r,tasks,path,len);
    const pieces=[];
    for(let i=0;i<10;i++){
      const g=branch(moving,'行李 '+i);
      const kit=new Kit(g,0);
      luggage(kit,colors[(i+2*r.number)%colors.length],true);kit.finish();
      pieces.push(g);
    }
    tasks.push((t,s)=>{
      if(r.broken)return;
      for(let i=0;i<pieces.length;i++){
        const [x,z,yaw]=path(i*len/10+t*.58+r.number*6);
        const g=pieces[i];g.position.set(x,.603,z);g.rotation.y=yaw+((i%3)-1)*.29;
        g.visible=!(s.claimed.has(r.number)&&i===0);
      }
    });
  }
  function fixtures(p,root,kit,tasks,{contacts,available,luggageRide},cabins){
    for(const o of p.objs){
      if(o.broken||o.core||!o.terminal)continue;
      const model=o.terminal,w=o.w,d=o.h,x=o.x-p.x0+w/2,z=o.y-p.y0+d/2;
      const air=z>TIDE_T1.hall,base=air?-TIDE_T1.drop:0;
      if(air&&o.gate&&!available(o.gate)){o._hidden=true;continue;}
      const yaw=o.face?PI:0;
      o.group=branch(root,model+' / '+(o.plate||o.number||''),x,base,z,yaw);
      const labels=new Kit(o.group,0);
      const solid=(width,depth,high,low=0,dx=0,dz=0)=>{
        if(air){
          contacts.wall(p,p.x0+x+dx,base+(low+high)/2,p.y0+z+dz,width,high-low,depth,0,o);
          return;
        }
        contacts.record(o,p.x0+x+dx,p.y0+z+dz,width,depth,low,high);
      };
      const row=model==='cabinSeat'?cabins?.row(o):null;
      const lounge=model==='seats'?cabins?.lounge(o,x,z,w):null;
      const batch=row?.body||lounge?.body||kit;
      batch.at(x,base,z,yaw,()=>batch.object(o,k=>{
        const mat=colors[o.seed%colors.length];
        if(model==='seats'){
          waitingRow(k,w);
          if(lounge){
            lounge.far.matrix.copy(k.matrix);
            waitingRow(lounge.far,w,true);
          }
          solid(w-.14,.545,.982,.34);
          for(const s of [-1,1])solid(.131,.514,.35,0,s*(w*.5-.49));
        }else if(model==='cabinSeat'){
          k.at(o.side*.071,0,0,PI,()=>seat(k,o.row<=2?0x1b666c:0x254963,true,row?.back));
          solid(1.08,.79,1.26,0,o.side*.071);
        }else if(model==='planter'){
          k.cyl(0,.302,0,.325,.59,0xc9b795,'stone',0,0,1.19);
          k.cyl(0,.6,0,.365,.04,0x56392b);
          for(let i=0;i<12;i++){
            const a=i*2.4;
            k.ellipse(.176*Math.sin(a),.95+.28*(i%3)/2,.176*Math.cos(a),
              .197,.78+(i%4)*.156,.072,[0x477958,0x699752,0x346e55][i%3],'foliage',a,.28+(i%4)*.18);
          }
          solid(.728,.728,.66);
        }else if(model==='checkin'||model==='desk'||model==='gateDesk'){
          const counter=model==='checkin',width=counter?2.37:w-.13,dx=counter?-.632:0;
          form(k,dx,.54,0,width,1.023,.792,.042,teal);
          k.box(dx,.113,0,width+.021,.173,.811,old,'metal');
          form(k,dx,1.069,0,width+.111,.089,.934,.024,pale,'gloss');
          const front=counter?1:-1;
          k.box(dx,1.004,front*.421,width-.055,.021,.023,0xffdf9d,'emit');
          for(let j=0;j<8;j++)k.box(dx+width*(j-3.5)*.119,.57,front*.397,.016,.736,.012,0x167575,'metal');
          screen(k,dx-.31,1.111,-.063,1,counter);
          k.box(dx+.378,1.139,.169,.41,.049,.201,ink);
          solid(width,.82,1.09,0,dx);
          if(counter){
            k.box(1.291,.18,0,1.176,.354,1.87,steel,'metal');
            for(let j=-7;j<=7;j++)k.cyl(1.291,.365,.119*j,.051,1.062,j%2?rubber:old,j%2?'rubber':'metal',0,PI/2);
            for(const side of [-1,1])k.box(1.291+side*.56,.417,0,.047,.14,1.88,pale,'metal');
            if(o.service==='bag'||(o.seed&3)===1)k.at(1.291,.416,-.153,0,()=>luggage(k,mat,true));
            solid(1.176,1.88,.47,0,1.291);
            k.box(dx,2.396,-.368,.088,2.724,.091,steel,'metal');
            const plate=o.service==='bag'?'托运':'值机';
            const flight=TIDE_T1.gates[o.plate[0]==='A'?0:1];
            const title=o.service==='bag'?'BAG DROP':'CHECK-IN';
            signBoard(labels,o.plate+'  '+plate,title,dx,2.867,0,2.95,.833,0);
            labels.sign(dx,.595,.412,width*.793,.579,o.plate+'    '+plate,flight.flight+'    /    '+flight.to,0);
          }else{
            signBoard(labels,model==='gateDesk'?'登机口  '+o.plate:o.plate,
              model==='gateDesk'?'GATE   ·   CW '+(o.gate==='01'?'213':'607'):'WHITE SAIL   /   T1',0,.537,-.465,
              width*.872,.503,PI);
          }
        }else if(model==='kiosk'||model==='reader'){
          const reader=model==='reader',side=reader?-1:1,angle=reader?PI:0;
          form(k,0,.063,0,.609,.095,.623,.024,ink);
          form(k,0,.612,.041,.464,1.044,.372,.043,reader?ink:pale);
          k.at(0,0,.041,angle,()=>{
            form(k,0,.88,.193,.402,.081,.114,.014,rubber);
            k.box(0,.889,.253,.306,.013,.009,0x47e4c7,'emit');
            k.box(0,.532,.187,.273,.044,.014,ink,'metal');
            k.box(0,.521,.201,.149,.017,.027,white);
            for(let i=0;i<4;i++)k.box(0,.224+i*.025,.189,.273,.008,.006,steel,'metal');
          });
          screen(k,0,1.025,.041,1.22,reader);
          const desk=o.service==='checkin'?TIDE_T1.gates[x<30?0:1]:null;
          const title=reader?'登机   '+o.plate:desk?'自助值机':o.plate;
          const sub=reader?'BOARDING':desk?desk.flight+'    '+desk.to:o.service==='travel'?'TRANSPORT':'FLIGHTS';
          labels.sign(0,1.377,.041+.056*side,.546,.331,title,sub,angle,'#114667','#f4faf4','#4dd4b9',-.138);
          labels.sign(0,.706,.041+.193*side,.378,.139,reader?'BOARD':desk?'CHECK-IN':sub,'',angle,'#113346','#e8edeb',null);
          solid(.602,.594,1.54);
        }else if(model==='rope'){
          for(const s of [-1,1]){
            k.cyl(0,.043,s*1.279,.151,.075,old);
            k.cyl(0,.535,s*1.279,.034,.999,steel);
            k.cyl(0,.978,s*1.279,.058,.18,blue);
            solid(.21,.21,1,0,0,s*1.279);
          }
          const height=z=>.865+.094*(z/1.279)**2;
          for(let j=-4;j<4;j++){
            const a=j*1.279/4,b=(j+1)*1.279/4,slope=height(b)-height(a);
            k.box(0,(height(a)+height(b))*.5,(a+b)*.5,.024,.064,Math.hypot(b-a,slope)+.003,
              teal,'cloth',0,-Math.atan2(slope,b-a));
          }
        }else if(model==='tray'){
          luggageRide.scanner(o,tasks,x-2.5);
          k.box(0,.417,0,1.34,.791,4.86,old,'metal');
          k.box(0,.097,0,1.355,.142,4.871,ink,'metal');
          for(let i=-16;i<=16;i++)k.cyl(0,.839,i*.142,.063,1.211,steel,'metal',0,PI/2);
          // Open inspection tunnel. Leave the existing belt, task and contact
          // envelope intact. The curtain parts at the centre of the moving tray.
          form(k,0,1.913,0,1.651,.411,2.377,.063,0xd9dfdf);
          k.box(0,1.695,0,1.18,.029,2.319,ink,'rubber');
          for(const s of [-1,1]){
            form(k,.702*s,1.273,0,.245,.958,2.373,.033,0xc6d0d3);
            k.box(.576*s,1.277,0,.016,.842,2.32,ink,'rubber');
            k.box(.488*s,1.651,0,.052,.025,2.307,0xffe9a6,'emit');
            k.box(.699*s,1.261,1.198*s,.15,.484,.034,amber,'metal');
            for(let i=-5;i<=5;i++){
              const gap=Math.abs(i),length=.434+.052*gap+.035*Math.cos(i*3+s);
              k.box(i*.101,1.685-length/2,1.128*s,.096,length,.022,
                gap%2?0x354652:0x25343c,'rubber',0,.044*s*(5-gap));
            }
            k.box(0,1.69,1.18*s,1.17,.067,.045,ink,'metal');
            for(const side of [-1,1]){
              k.section('sill','z',.628*side,.897,1.808*s,.086,.109,1.22,steel);
              k.box(.628*side,.954,1.808*s,.055,.013,1.185,amber,'gloss');
            }
            k.box(0,1.93,1.197*s,.83,.055,.046,teal,'emit');
            k.box(.821*s,1.351,0,.026,.108,2.317,teal,'metal');
            for(let i=0;i<5;i++)k.box(.827*s,1.49+i*.042,-.458,.014,.023,.676,old,'metal');
            for(const end of [-1,1])k.box(.59*s,.464,2.436*end,.032,.455,.017,steel,'metal');
            form(k,0,.927,1.82*s,.603,.05,.43,.018,0x465f72);
            for(const side of [-1,1]){
              k.box(.294*side,.981,1.82*s,.026,.109,.43,0x7599ac,'gloss');
              k.box(0,.981,1.82*s+.203*side,.57,.109,.026,0x7599ac,'gloss');
            }
            k.cyl(.732*s,1.81,1.197*s,.075,.031,amber,'metal',PI/2);
            k.cyl(.732*s,1.81,1.229*s,.049,.046,0xb22e2b,'gloss',PI/2);
          }
          solid(1.46,4.85,1.97);
        }else if(model==='display'){
          for(const s of [-1,1])k.box(s*.927,1.256,0,.076,2.505,.157,old,'metal');
          form(k,0,1.739,0,2.872,1.253,.209,.028,ink);
          for(const a of [PI,0]){
            const front=.109*Math.cos(a);
            labels.sign(0,2.112,front,2.795,.414,o.plate,'',a,'#193746','#fbe4a3');
            for(const [i,g] of TIDE_T1.gates.entries()){
              const lane=p.level?'登机口':'转盘';
              labels.sign(0,1.706-i*.368,front,2.795,.357,g.flight+'      '+g.to+'      '+lane+'   '+g.id,'',a,
                i?'#183344':'#204559','#ebfaf8',null);
            }
          }
          solid(2.61,.2,2.41);
        }else if(model==='partition'){
          const a=o.vertical?PI/2:0,n=o.vertical?d:w;
          k.at(0,0,0,a,()=>{
            k.box(0,1.479,0,n,2.96,.065,glass,'glass');
            for(const y of [.13,2.94,1.03])k.box(0,y,0,n,y<.3?.26:.064,.097,y>2?steel:teal,'metal');
            for(let i=0;i<=Math.ceil(n/2);i++)k.box(i*n/Math.ceil(n/2)-n/2,1.45,0,.052,2.9,.079,steel,'metal');
          });
          solid(o.vertical?.09:n,o.vertical?n:.09,2.97);
        }else if(model==='carousel'){
          carousel(k,o,tasks,labels,luggageRide);solid(12.47,4.735,.62);
          for(const side of [-1,1])contacts.record(o,p.x0+x+side*TerminalCarousel.l,p.y0+z,4.74,4.74,0,.63,0,true);
        }else if(model==='case'||model==='carryon'){
          luggage(k,mat);solid(.449,.304,.741);
        }else if(model==='trolley'){
          cart(k);solid(.538,.803,.97);
        }else if(model==='galley'){
          // The galley faces the boarding doorway. Keep the cabinet envelope
          // and food interaction identical to the existing floor plan.
          k.at(0,0,0,-PI/2,()=>{
            form(k,0,.967,-.066,1.899,1.927,.739,.039,pale);
            k.box(0,.991,.014,1.895,.065,.863,steel,'metal');
            k.box(0,1.28,.307,1.837,.455,.028,ink,'gloss');
            for(let i=-1;i<=1;i++){
              const x=i*.607;
              form(k,x,.516,.339,.576,.823,.098,.022,old);
              k.box(x,.853,.401,.331,.042,.051,pale,'metal');
              k.box(x,.589,.395,.32,.176,.015,teal,'metal');
              form(k,x,1.719,.338,.581,.349,.089,.018,steel);
              k.box(x,1.621,.395,.137,.047,.037,ink,'metal');
              k.box(x,1.51,.352,.503,.024,.064,0xffe4b4,'emit');
            }
          });
          labels.sign(-.416,.591,0,.308,.157,'餐饮','GALLEY',-PI/2,'#155c60','#fffaf0',null);
          solid(w-.1,d-.061,2);
        }else if(model==='cafe'){
          k.box(0,.51,0,3.86,1.02,1.547,wood,'wood');
          k.box(0,1.071,0,3.99,.102,1.653,white,'gloss');
          for(let i=-7;i<=7;i++)k.box(i*.243,.553,-.787,.035,.853,.036,0xd2ad78,'wood');
          k.box(.817,1.477,0,1.067,.706,.695,old,'metal');
          for(const i of [-1,1])k.cyl(.817+i*.248,1.926,0,.153,.226,0x774636);
          for(let i=0;i<4;i++)k.cyl(-1.506+i*.235,1.189,-.406,.062,.162,i%2?teal:white);
          signBoard(labels,'候机咖啡','TIDE COFFEE',0,.617,-.813,1.763,.52);
          solid(3.93,1.66,1.06);
        }else if(model==='sink'||model==='toilet'){
          if(model==='sink'){
            k.box(0,.458,0,1.91,.894,.743,pale,'gloss');
            k.ellipse(0,.907,0,.622,.046,.431,old);
            k.cyl(0,1.052,.269,.029,.302,steel);
            k.cyl(0,1.182,.16,.025,.241,steel,'metal',PI/2);
            solid(1.91,.763,.91);
          }else{
            k.box(0,.593,-.516,.527,.784,.237,white,'gloss');
            k.ellipse(0,.314,.021,.545,.441,.811,white,'gloss');
            k.ellipse(0,.499,.061,.395,.051,.578,blue,'gloss');
            solid(.655,1.315,.72);
          }
        }else{
          k.box(0,.98,0,w-.099,1.96,d-.081,air?pale:teal,'metal');
          for(let row=0;row<4;row++){
            k.box(0,.59+row*.33,-d*.5+.028,w-.171,.272,.027,old);
            for(let i=0;i<5;i++)k.cyl((i-2)*.148*w,.59+row*.33,-d*.5+.004,
              .056,.211,colors[(i+row)%6],'gloss');
          }
          solid(w-.1,d-.061,2);
        }
      }));
      labels.finish();
      if(!air)contacts.room(p).object(o);
    }
  }
  return {fixtures,screen,signBoard,seat,cart,luggage};
})();
