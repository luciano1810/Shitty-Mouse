function yardVehicles(kit){
  const {PI, amber, asset, at, batch, beam, blue, box, branch, cyl, glass, grade, half, ink, lamp,
    movable, plan, put, rand, red, shadow, silver, solid, state, steel, teal, tire, trackingPart,
    vehicles, white, yellow}=kit;
  // The inward cap of each flange and bolt sits inside its backing.
  // After the quarter turn around Z, local +Y points towards -X.
  function hub(side,x,y,z,r,h,color,n){
    const geo=RIG.cachedGeo('site:hub:'+side+':'+n,()=>{
      const g=RIG.cylG(1,1,1,n).clone(),ids=g.index.array,normal=g.attributes.normal;
      const keep=[];
      for(let i=0;i<ids.length;i+=3)
        if(normal.getY(ids[i])*side<.99)keep.push(ids[i],ids[i+1],ids[i+2]);
      g.setIndex(keep);
      return g;
    });
    put(geo,color,x,y,z,r,h,r,0,0,half);
  }
  function axle(z,r,track,dual=false){
    cyl(0,r,z,r*.28,track*2,ink,0,half,8);
    const heavy=r>.60;
    const shoulder=RIG.cachedGeo('site:tyre:'+heavy,()=>{
      const a=heavy?.959:1;
      return FORM3.loft('x',[[-.305,.814,.814],[-.293,.909,.909],[-.235,a,a],
        [.235,a,a],[.293,.909,.909],[.305,.814,.814]],24);
    });
    for(const side of [-1,1]){
      for(let i=0;i<(dual?2:1);i++){
        const x=side*(track-i*r*.62);
        put(shoulder,tire,x,r,z,r,r,r);
        if(heavy)for(let j=0;j<20;j++){
          const a=2*PI*j/20;
          box(x,r+.953*r*Math.cos(a),z+.953*r*Math.sin(a),.525*r,.094*r,.171*r,0x303337,a,side*.209);
        }
        hub(side,x+side*r*.31,r,z,r*.61,r*.04,steel,14);
        hub(side,x+side*r*.33,r,z,r*.507,r*.022,ink,14);
      }
      const x=side*(track+r*.344);
      hub(side,x,r,z,r*.39,.075,track<.9?yellow:silver,10);
      for(let k=0;k<6;k++)
        hub(side,x+side*.04,r+Math.sin(k*PI/3)*r*.29,z+Math.cos(k*PI/3)*r*.29,.033,.038,ink,6);
    }
  }
  function cab(x,base,z,w,h,d,color){
    at(x,base,z,0,()=>{
      put(FORM3.bevel(w,.36,d,.048),color,0,.18,0);
      put(FORM3.loft('y',[[.294,w*.464,d*.472],[.45,w*.474,d*.483],
        [h-.19,w*.471,d*.47],[h-.037,w*.456,d*.457]],20,.204,i=>{
        const k=[.49,.68,1.16,1.42][i];
        return [k,k,k];
      }),glass,0,0,0);
      put(FORM3.loft('y',[[h-.074,w*.492,d*.51],[h-.045,w*.519,d*.539],
        [h+.023,w*.516,d*.537],[h+.064,w*.484,d*.504],[h+.077,w*.41,d*.425]],24,.29),color,0,0,0);
      box(0,h-.1,d*.53,w,.14,.105,ink);
      for(const k of [-1,1]){
        for(const m of [-1,1])put(FORM3.section('mullion'),color,k*w*.476,h/2,m*d*.47,.074,h,.089);
        box(k*w*.477,h*.55,-d*.125,.064,h*.85,.055,ink);
        box(k*w*.506,.285,-d*.18,.035,.05,.23,silver);
        box(k*(w*.5+.102),h*.64,d*.43,.2,.055,.055,ink);
        put(FORM3.bevel(.1,.32,.14,.035),ink,k*(w*.5+.21),h*.63,d*.43);
        box(k*(w*.5+.21),h*.63,d*.43-.076,.086,.26,.024,silver);
        for(const y of [.408*h,.784*h]){
          cyl(k*w*.497,y,d*.414,.023,.108,steel);
          box(k*w*.491,y,d*.424,.025,.052,.125,color);
        }
      }
      // The rear window is in full view while approaching a machine from the yard.
      box(0,.362,-d*.485,w*.926,.052,.046,ink);
      box(0,h-.156,-d*.475,w*.93,.047,.051,ink);
      for(const s of [-1,1]){
        box(s*w*.311,h*.554,-d*.482,.041,h-.459,.046,steel);
        box(s*w*.311,h-.136,-d*.501,.177,.111,.092,ink);
        box(s*w*.311,h-.136,-d*.551,.138,.072,.019,0xf1e9d2);
        beam([s*w*.431,.355,-d*.496],[s*w*.434,h-.134,-d*.477],.027,ink);
      }
      beam([0,.37,-d*.51],[w*.236,h*.61,-d*.496],.019,ink);
      box(w*.195,h*.581,-d*.511,w*.309,.029,.021,ink,0,0,.236);
      box(0,h*.6,d*.486,.046,h*.78,.04,ink);
      box(0,h*.32,d*.492,w*.92,.068,.05,ink);
      for(const s of [-1,1]){
        const x=s*w*.23;
        beam([x,.331*h,d*.505],[x+.141*w,.564*h,d*.507],.023,ink);
        box(x+.084*w,.54*h,d*.508,w*.292,.028,.016,ink,0,0,.11);
      }
      // 顶棚遮阳檐、侧窗防护栏和门把手跟随驾驶室旋转。
      put(FORM3.bevel(w+.068,.058,.197,.017),ink,0,h-.049,d*.537);
      for(const side of [-1,1]){
        const x=side*(w*.5+.028);
        for(const y of [.427,.71])beam([x,y,-d*.36],[side*w*.473,y,-d*.36],.027,steel,true);
        beam([x,.426,-d*.36],[x,.714,-d*.36],.027,yellow,true);
        box(side*w*.482,.374,0,.046,.044,d*.887,ink);
        box(side*w*.482,.307,d*.252,.047,.052,d*.144,amber);
        box(side*w*.358,h+.069,-d*.047,.054,.038,d*.756,steel);
      }
      // Separate the lens, foot and guard of the rotating beacon.
      cyl(w*.33,h+.086,0,.117,.041,ink);
      cyl(w*.33,h+.146,0,.088,.108,amber);
      cyl(w*.33,h+.206,0,.093,.014,silver);
      for(const side of [-1,1]){
        box(side*w*.315,h-.141,d*.584,w*.173,.11,.025,silver);
        lamp(side*w*.315,h-.141,d*.604,w*.134,.073,.024,0xffebc2);
      }
      lamp(w*.33,h+.163,0,.127,.072,.127,0xffb82e);
    });
  }
  function truck(c){
    box(0,.8,0,1.72,.42,7,ink);
    put(FORM3.loft('z',[[1.45,1.048,.318],[1.53,1.126,.369],[3.27,1.127,.37],
      [3.473,1.092,.365],[3.561,.987,.314]],28,.286),c,0,1.16,0);
    cab(0,1.46,2.52,2.19,1.44,1.99,c);
    put(FORM3.bevel(1.464,.635,.099,.045),steel,0,1.21,3.537);
    put(FORM3.bevel(1.39,.562,.077,.031),ink,0,1.21,3.566);
    put(FORM3.bevel(2.313,.32,.315,.074),silver,0,.69,3.53);
    for(let n=0;n<4;n++)box(0,.99+n*.14,3.61,1.284,.024,.026,steel);
    for(const s of [-1,1]){
      box(s*1.109,1.875,2.577,.065,.134,1.807,c===white?teal:white);
      for(let i=0;i<5;i++)box(s*1.224,1.175,-1.08-i*.47,.058,.126,.35,i%2?red:white);
      put(FORM3.bevel(.436,.255,.086,.031),ink,s*.91,.95,3.551);
      for(const dx of [-.079,.079]){
        cyl(s*.91+dx,.95,3.601,.073,.029,silver,half,0,12);
        lamp(s*.91+dx,.95,3.621,.099,.092,.022,0xffedbd);
      }
      lamp(s*1.061,.959,3.596,.052,.111,.019,amber);
      lamp(s*.93,.85,-3.48,.31,.14,.085,red);
      box(s*1.1,1.12,2.49,.26,.15,1.48,ink);
      box(s*1.08,.45,1.57,.31,.1,.57,steel);
      put(FORM3.bevel(.45,.56,1.22,.067),steel,s*.92,.79,.51);
      for(const z of [.135,.886])box(s*1.147,.79,z,.018,.474,.051,ink);
      box(s*1.06,1.17,-2.08,.36,.16,2.55,steel);
      for(let i=0;i<3;i++)box(s*1.145,.73+i*.13,.18,.06,.06,1.85,silver);
    }
    for(const z of [2.45,-1.35,-2.74])axle(z,.52,1,z<0);
    box(0,.72,3.7,.54,.16,.027,yellow);
    cyl(-.91,1.87,1.26,.093,2.52,steel);
    cyl(-.91,3.14,1.26,.08,.02,ink);
  }
  function vehicle(type,name,x,z,angle,w,d,h,draw){
    at(x,grade,z,angle,()=>asset(type,o=>{
      solid(0,0,w,d,0,h);
      const [x0,z0]=plan.world(x,z);
      Object.assign(o,{name,run:0,x0,z0,chassis:{...o.box}});
      draw(o);
      vehicles.push(o);
    }));
  }
  function drumFinish(){
    const azimuth=1.88;
    // 随圆筒半径变化的螺旋漆带，顶点与滚筒共用周向分段。
    const profile=[[-2.02,.43],[-1.63,.64],[-.29,1.056],[.1,1.056],[.69,1.056],[.94,1.02],[2.04,.53]];
    for(let i=1;i<profile.length;i++){
      const [z,r]=profile[i-1],[end,rt]=profile[i];
      cyl(0,0,(z+end)*.5,r,end-z,i===1||i===6?blue:white,half,0,48,rt/r);
    }
    const pos=[],ix=[];
    for(let j=0;j<3;j++){
      for(let k=0;k<=96;k++){
        const z=-1.628+3.506*k/96,a=2*j*PI/3+azimuth*(z+.22);
        const i=profile.findIndex(p=>p[0]>=z);
        const [z0,r0]=profile[i-1],[z1,r1]=profile[i];
        const r=.006+r0+(r1-r0)*(z-z0)/(z1-z0);
        const n=pos.length/3;
        for(let seg=0;seg<=7;seg++){
          const theta=a+.647*seg/7;
          pos.push(Math.sin(theta)*r,Math.cos(theta)*r,z);
          if(k<96 && seg<7){
            const vertex=n+seg;
            ix.push(vertex,vertex+8,vertex+1,vertex+1,vertex+8,vertex+9);
          }
        }
      }
    }
    const stripes=new THREE.BufferGeometry();
    stripes.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    stripes.setIndex(ix);stripes.computeVertexNormals();
    put(stripes,teal,0,0,0);
  }
  function roadFleet(){
    vehicle('dumpTruck','自卸车',96,398.5,half,2.44,7.38,3.07,o=>{
      truck(amber);
      // 货斗铰链在尾端，油缸随动；卡车、石料与车头分开着色。
      const base=movable(o,0,0,0);
      const pivot=branch(base,0,1.31,-3.57);
      batch(pivot,()=>{
        box(0,.09,2.38,2.36,.18,4.86,yellow);
        box(0,.65,4.73,2.38,1.29,.14,amber);
        box(0,.62,.03,2.34,1.15,.13,yellow);
        for(const s of [-1,1]){
          box(s*1.112,.67,2.4,.136,1.04,4.77,yellow);
          box(s*1.115,1.215,2.4,.18,.107,4.87,amber);
          for(let j=0;j<6;j++)box(s*1.208,.685,.28+j*.84,.1,1.1,.13,amber,.16);
          for(let j=0;j<5;j++)box(s*1.218,.184,.32+j*.84,.026,.106,.56,white);
        }
        for(let j=0;j<37;j++)
          box(rand()*1.48-.74,.4+rand()*.48,.54+rand()*2.82,.55,.62,.63,j%2?shadow:0x987458,rand(),rand(),rand());
      });
      const rod=branch(base,0,1.02,-2.32);
      batch(rod,()=>{cyl(0,.5,0,.109,1,silver);cyl(0,.235,0,.158,.47,amber);});
      o.pose=(_,pulse)=>{
        pivot.rotation.x=-.31-pulse*.31;
        const h=.29-3.3*Math.sin(pivot.rotation.x),d=3.3*Math.cos(pivot.rotation.x)-1.25;
        rod.rotation.x=Math.atan2(d,h);rod.scale.y=Math.hypot(h,d);
      };
    });
    vehicle('concreteMixer','搅拌车',102,400.3,PI,2.45,7.42,3.33,o=>{
      truck(white);
      for(const s of [-1,1]){
        box(s*.82,1.24,-1.1,.24,.27,4.59,blue);
        beam([s*.8,1.22,-2.85],[s*.58,2.15,-2.75],.155,blue);
      }
      const pivot=movable(o,0,2.32,-.92);
      pivot.rotation.x=.155;
      const drum=branch(pivot);
      batch(drum,drumFinish);
      cyl(0,3,-3.23,.27,.59,steel,0,0,9,2.6);
      box(0,2,-3.315,.62,.18,1.7,silver,-.82);
      for(const x of [.52,1])box(x,1.78,-3.58,.055,2.61,.056,silver);
      for(let k=0;k<8;k++)box(.76,.57+.31*k,-3.6,.49,.052,.071,silver);
      o.pose=(dt,pulse)=>{drum.rotation.z+=dt*(.7+3.5*pulse);};
    });
    vehicle('pumpTruck','泵车',115,424,0,2.42,7.32,3.3,o=>{
      truck(0xdb4d37);
      box(0,1.55,-1.08,2.08,.81,4.66,white);
      for(const s of [-1,1]){
        box(s*1.046,1.58,-1.12,.024,.29,4.18,red);
        for(const k of [-1,1]){
          const z=-1.16+1.66*k;
          box(s*1.85,.97,z,2.34,.25,.28,red);
          cyl(s*2.9,.67,z,.117,1.26,silver);
          box(s*2.9,.088,z,.62,.18,.62,ink);
          solid(s*2.9,z,.48,.47,0,1.26);
          for(let i=0;i<4;i++)box(s*(1.54+.35*i),.974,z,.15,.256,.288,white);
        }
      }
      cyl(0,2.05,.13,.81,.42,red);
      const boom=[[0,2.28,.13],[-.85,9.84,.31],[-4.25,17.16,.29],[-10.48,20.22,.1],[-13.49,19.06,.05]];
      for(let i=1;i<boom.length;i++){
        const a=boom[i-1],b=boom[i];
        beam(a,b,.42-i*.044,red);
        beam([a[0],a[1],a[2]-.31],[b[0],b[1],b[2]-.31],.131,white,true);
        cyl(...b,.245,.53,red,half);
        cyl(...b,.115,.585,steel,half);
        const p=boom[i+1];if(!p)continue;
        const pt=(v,d)=>v.map((val,j)=>val*d+b[j]*(1-d));
        beam(pt(a,.22),pt(p,.21),.135,ink,true);
        beam(pt(a,.22),pt(p,.11),.215,silver,true);
      }
      const hose=movable(o,-13.49,19.06,-.24);
      batch(hose,()=>{cyl(0,-1.3,0,.116,2.71,ink);cyl(0,-2.63,0,.141,.13,steel);});
      o.pose=(dt,pulse)=>{hose.rotation.z=.034*Math.sin(state.time*1.1)+.22*pulse;};
    });
  }

  function scoop(width,depth,height){
    put(FORM3.bevel(width,.136,depth,.022),ink,0,.075,depth*.45,1,1,1,.11);
    box(0,.078,depth*.915,width-.055,.061,.162,0x817966,.107);
    for(const side of [-1,1]){
      box(side*width*.276,height*.482,.185,.064,height*.84,.077,steel,-.19);
      box(side*width*.274,height*.513,-.084,.087,height*.539,.242,steel,-.19);
    }
    box(0,height*.48,.077,width,height,.177,ink,-.19);
    for(const s of [-1,1]){
      box(s*(width/2-.041),height*.356,depth*.36,.09,height*.72,depth*.82,0x444749,.34);
      box(s*(width/2-.041),height*.63,depth*.174,.104,height*.39,depth*.37,0x444749,.34);
    }
    for(let j=-2;j<=2;j++){
      const x=j*width*.2;
      put(FORM3.bevel(.128,.083,.27,.02),silver,x,.034,depth,1,1,1,.054);
      cyl(x,.11,depth*.89,.021,.019,ink,0,0,6);
    }
  }
  function earthFleet(){
    vehicle('excavator','履带挖掘机',117.64,402.3,0,2.81,3.56,2.7,o=>{
      for(const s of [-1,1]){
        const x=s*1.013;
        box(x,.45,0,.661,.86,2.96,ink);
        for(let k=-2;k<=2;k++){
          cyl(x,.47,k*.677,.427,.7,tire,0,half,12);
          cyl(x+s*.36,.47,k*.677,.305,.093,steel,0,half,10);
          cyl(x+s*.41,.47,k*.677,.161,.102,ink,0,half,8);
        }
        for(let j=0;j<13;j++){
          for(const y of [.08,.86])box(x,y,-1.44+.233*j,.81,.128,.207,0x45494c);
        }
        for(const k of [-1,1])for(let j=1;j<6;j++){
          const a=PI*j/6;
          box(x,.47+.394*Math.cos(a),k*(1.44+.394*Math.sin(a)),.803,.112,.21,0x45494c,k*a);
        }
      }
      cyl(0,.91,0,.953,.39,ink,0,0,16);
      const house=movable(o,0,1.04,0);
      batch(house,()=>{
        box(0,.21,-.14,2.6,.42,3.24,yellow);
        box(0,.76,-1.163,2.66,1.03,1.51,yellow);
        box(0,.75,-1.93,2.67,.47,.055,ink);
        for(let i=0;i<4;i++)box(1.335,.654+i*.111,-1.2,.02,.048,.86,ink);
        cyl(.89,1.46,-1.24,.09,.57,ink);
        cab(-.68,.372,.552,1.22,1.81,1.68,ink);
        box(.677,.577,.21,1.24,.87,1.42,yellow);
        lamp(-.67,2.124,1.492,.52,.083,.074,0xffe9a5);
      });
      const shoulder=branch(house,.466,.68,.79);
      batch(shoulder,()=>{
        for(const s of [-1,1]){
          const x=.219*s;
          beam([x,0,0],[x,2.35,1.49],.32,yellow);
          beam([x,2.33,1.42],[x,2.97,3.58],.31,yellow);
          beam([x*1.77,.04,.48],[x*1.77,2.33,1.68],.114,silver,true);
          beam([x*1.77,.04,.48],[x*1.77,1.21,1.06],.19,ink,true);
          beam([x,2.53,1.12],[x,3.193,3.558],.049,ink,true);
        }
        beam([0,2.65,1.68],[0,3.41,3.52],.133,silver,true);
        beam([0,2.65,1.68],[0,3.1,2.76],.213,ink,true);
        cyl(0,2.96,3.55,.213,.93,steel,0,half);
      });
      const arm=branch(shoulder,0,2.96,3.55);
      batch(arm,()=>{
        beam([0,.47,-.04],[0,-3.69,1.24],.43,yellow);
        beam([0,.2,.33],[0,-3.56,1.66],.116,silver,true);
        beam([0,.2,.33],[0,-2.04,1.11],.21,ink,true);
        cyl(0,-3.56,1.22,.195,.973,steel,0,half);
      });
      const bucket=branch(arm,0,-3.56,1.22);
      batch(bucket,()=>at(0,-.8,.3,PI,()=>scoop(1.28,1.04,1.08)));
      const bucketPosition=new THREE.Vector3(),bucketShape=trackingPart(o,1.26,1.08,.91);
      o.pose=(dt,pulse)=>{
        house.rotation.y=.178*Math.sin(state.time*.29);
        shoulder.rotation.x=-.104-.093*Math.sin(state.time*.92)-pulse*.18;
        arm.rotation.x=.036+.117*Math.sin(state.time*.92-.69);
        bucket.rotation.x=-.27+.35*Math.sin(state.time*.92-.34)-pulse*.46;
        bucketShape(bucket.localToWorld(bucketPosition.set(0,-.39,-.16)),plan.yaw+house.rotation.y);
      };
    });
    vehicle('wheelLoader','轮式装载机',120.67,414.75,PI,2.45,4.27,2.68,o=>{
      axle(-1.34,.756,1);axle(1.244,.756,1);
      box(0,.92,0,1.578,.585,4.11,ink);
      put(FORM3.bevel(2.16,.877,1.64,.114),yellow,0,1.424,-1.585);
      for(const s of [-1,1]){
        box(s*1.079,1.575,-1.633,.018,.368,.895,ink);
        for(let j=-3;j<=3;j++)box(s*1.099,1.572,-1.633+.112*j,.039,.301,.038,steel,-.172);
        box(s*.905,1.593,-2.392,.19,.163,.068,red);
        box(s*.905,1.439,-2.392,.19,.079,.068,amber);
        for(const y of [.585,.884,1.182])box(s*1.063,y,0,.322,.052,.569,steel);
        for(const z of [-.259,.259])box(s*1.038,1.04,z,.047,1.002,.043,ink);
      }
      box(0,1.426,-2.412,1.49,.58,.09,ink);
      for(let i=0;i<4;i++)box(0,1.21+i*.14,-2.478,1.24,.04,.025,steel);
      put(FORM3.bevel(2.13,.163,.252,.039),ink,0,1.032,-2.466);
      for(const s of [-1,1]){
        box(.719*s,1.452,-2.47,.045,.563,.035,steel);
        cyl(.863*s,1.06,-2.612,.051,.053,silver,half,0,10);
        box(.905*s,1.52,-2.448,.226,.023,.043,ink);
        beam([.736*s,1.889,-2.108],[.736*s,1.889,-1.143],.034,ink,true);
        for(const z of [-2.108,-1.143])cyl(.736*s,1.865,z,.042,.121,steel);
      }
      for(let j=-4;j<=4;j++)box(j*.141,1.863,-1.625,.063,.031,.8,steel);
      cyl(-.873,2.033,-1.093,.091,.626,steel);
      cyl(-.873,2.33,-1.093,.098,.07,ink);
      beam([-.873,2.338,-1.093],[-.873,2.431,-1.257],.069,ink,true);
      cab(0,1.41,-.065,1.626,1.47,1.574,yellow);
      for(const s of [-1,1]){
        box(s,1.586,-1.378,.8,.105,1.851,yellow);
        box(s,1.586,1.378,.8,.105,1.851,yellow);
      }
      const lift=movable(o,0,1.61,.63);
      batch(lift,()=>{
        for(const s of [-1,1]){
          beam([s*.602,0,0],[s*.61,-.886,1.98],.222,yellow);
          beam([s*.38,-.41,.17],[s*.38,-.812,1.67],.14,silver,true);
          beam([s*.38,-.41,.17],[s*.38,-.67,1.05],.225,ink,true);
          cyl(s*.626,-.886,1.98,.163,.328,steel,0,half);
        }
        at(0,-1.5,1.943,0,()=>scoop(2.75,1.214,1.09));
      });
      const bucketPosition=new THREE.Vector3(),bucketShape=trackingPart(o,2.71,1.19,1.06);
      o.pose=(dt,pulse)=>{
        lift.rotation.x=-pulse*.42;
        bucketShape(lift.localToWorld(bucketPosition.set(0,-.997,2.536)),plan.yaw+PI);
      };
    });
    vehicle('roadRoller','单钢轮压路机',114.58,414.01,PI,2.19,4.78,2.7,o=>{
      box(0,.914,0,1.72,.55,3.52,amber);
      axle(-1.55,.64,.86);
      box(0,1.285,-1.52,2.1,.582,1.692,yellow);
      cab(0,1.144,-.199,1.5,1.49,1.366,ink);
      box(0,2.758,-.113,1.955,.134,1.81,yellow);
      for(const s of [-1,1]){
        box(s*1.05,.786,1.26,.145,.374,2.13,yellow);
        cyl(s*1.13,.81,1.594,.297,.097,ink,0,half);
        cyl(s*1.185,.81,1.594,.184,.059,yellow,0,half);
      }
      const roll=movable(o,0,.807,1.594);
      batch(roll,()=>{
        cyl(0,0,0,.805,1.97,steel,0,half,24);
        for(const k of [-1,1])cyl(.989*k,0,0,.71,.039,shadow,0,half,24);
        box(0,.803,0,1.936,.012,.066,shadow);
      });
      o.pose=(dt,pulse)=>{roll.rotation.x+=dt*3.5*pulse;};
    });
  }
  return {cab,roadFleet,earthFleet};
}
