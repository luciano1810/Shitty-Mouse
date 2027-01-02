// Local equipment is baked with the pavement. Moving loads, lamps, soft
// tyre marks and touchdown spray each share a single batch across the field.
const TIDE_AIRFIELD_OPS=(()=>{
  'use strict';
  const {world,local,axis,terminal,runway}=TIDE_SITE;
  const {branch,PI}=TIDE_KIT;
  const ink=0x203743,steel=0x82989e,trim=0xdce2de,amber=0xeeb03e,teal=0x187e89;
  const red=0xd64f39,white=0xf1eddf,black=0x222d31,green=0x71f2a6;
  const cases=[0x1e626f,0xb75643,0xe3a43b,0x355479,0x7a4357,0xa9bbb7];
  const {clamp01:clamp,smooth01:ease}=CityMath;
  const near=(eye,x,z,r)=>(eye.x-x)**2+(eye.z-z)**2<r*r;
  const north=runway.links[0];
  const centre=world(34,65);
  const feederV=43.91,cartV=63.59;
  const heel=6.73,head=1.52,bottom=.531,top=2.784;
  const slope=Math.atan2(top-bottom,heel-head),rise=Math.tan(slope);
  const halfPI=PI/2;

  function create(root,{H,turn,offset,patch,bar,piece,stencil,available,heat:hasHeat}){
    const docks=[],loaders=[],signals=[];
    const stopLine=offset+turn;
    const stand=branch(root,'T1 · 行李作业',terminal.origin[0],0,terminal.origin[1],-terminal.yaw);
    const cube=new THREE.BoxGeometry(1,1,1);
    function batch(parent,name,geo,mat,n){
      const mesh=new THREE.InstancedMesh(geo,mat,n);
      mesh.name=name;mesh.frustumCulled=false;mesh.visible=false;mesh.count=0;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      parent.add(mesh);return mesh;
    }
    const loads=batch(stand,'行李传输与机舱装卸',cube,new THREE.MeshStandardMaterial({
      metalness:.17,roughness:.54}),124);
    const lights=batch(root,'机坪灯号与顺序闪光灯',cube,new THREE.MeshBasicMaterial({toneMapped:false}),64);
    const under=batch(root,'轮胎与发动机接地阴影',new THREE.CircleGeometry(.5,18).rotateX(-halfPI),
      new THREE.MeshBasicMaterial({transparent:true,opacity:.25,depthWrite:false,side:THREE.DoubleSide}),36);
    const parts=[loads,lights,under];
    const m=new THREE.Matrix4(),r=new THREE.Matrix4(),scale=new THREE.Vector3(),colors=new Map();
    function insert(mesh,x,y,z,w,h,d,c,yaw=0,roll=0){
      if(mesh.count>=mesh.instanceMatrix.count || w<.001 || h<.001 || d<.001)return;
      if(!colors.has(c)){
        const tint=new THREE.Color(c);
        if(THREE.ColorManagement.legacyMode)tint.convertSRGBToLinear();
        colors.set(c,tint);
      }
      m.makeRotationY(yaw);
      if(roll)m.multiply(r.makeRotationZ(roll));
      m.scale(scale.set(w,h,d)).setPosition(x,y,z);
      mesh.setMatrixAt(mesh.count,m);mesh.setColorAt(mesh.count++,colors.get(c));
    }
    function glow(p,y,size,c){insert(lights,p[0],y,p[1],size,size*.69,size,c);}
    function shadow(x,z,w,d,yaw,h=.045){
      insert(under,x,h,z,w,1,d,0x16242a,yaw);
    }
    function airside(k){
      // The swale is entirely between the paved shoulders. Do not carry it
      // through the two end loops or put standing objects on the loop arcs.
      const length=runway.length-76;
      for(let i=0;i<22;i++){
        patch(k,38+(i+.5)*length/22,18.58,length/22,8.26,.0166,
          i%2?0x74805b:0x6f7c56);
      }
      patch(k,runway.length/2,19.39,length,.79,.018,0x919787);
      patch(k,runway.length/2,19.39,length,.493,.020,0x525f58);
      for(let i=42;i<runway.length-37;i+=9.25){
        patch(k,i,19.39,.72,.782,.0215,steel);
        for(let j=-2;j<=2;j++)patch(k,i+j*.128,19.39,.075,.51,.0232,black);
      }
      for(const s of runway.links){
        for(const f of [-1,1]){
          const t=stopLine+.35;
          for(const h of [.15,.47])patch(k,s,t+f*h,11.5,.138,.0371,ink);
          if(f<0){
            for(let n=-5;n<=5;n++)for(const h of [.15,.47])
              patch(k,s+n*1.041,t+f*h,.628,.134,.0385,amber);
          }else{
            for(const h of [.15,.47])patch(k,s,t+f*h,11.5,.134,.0385,amber);
          }
          const x=s+f*7.11,z=stopLine+1.21;
          const o=piece(k,'light',x,z,.475,.477,.893,k=>{
            k.cyl(0,.109,0,.222,.218,0x697477);
            k.cyl(0,.462,0,.081,.668,amber);
            for(const h of [.346,.614])k.cyl(0,h,0,.084,.092,black);
            k.box(0,.829,0,.429,.237,.266,ink,'metal');
          });
          signals.push({s,o,p:axis(x,z),side:f});
        }
      }
      for(let i=0;i<7;i++){
        const s=-34+i*4.5;
        patch(k,s,0,.482,.424,.031,black);
        patch(k,s,0,.214,.269,.033,trim);
      }
    }

    function stands(k){
      // A legible one-way circuit, with a clear edge to the live taxilane.
      for(const [x,z,dx,dz] of [[2.05,73,0,-1],[66.5,72,0,1],[66.5,80,0,1],
        [12,90.5,-1,0],[32,90.5,-1,0],[56,90.5,-1,0],[81,60.2,1,0],[98,60.2,1,0]]){
        bar(k,[x-dx*.79,z-dz*.79],[x+dx*.61,z+dz*.61],.125,.036,white);
        for(const f of [-1,1])bar(k,[x+dx*.69,z+dz*.69],[x-.054*dx+f*dz*.414,z-.054*dz-f*dx*.414],.135,.0368,white);
      }
      for(const [a,b] of [[-13,12.8],[24.2,44.8],[56.2,81],[101,114]]){
        patch(k,(a+b)/2,93.26,b-a,.192,.0365,red);
        patch(k,(a+b)/2,93.44,b-a,.085,.0369,white);
      }
      for(const g of TIDE_T1.gates){
        const u=g.axis+4.53;
        // Dock centre is beside the first trailer. Its telescoping table
        // retracts behind the road edge before the tractor is allowed to go.
        const owner=piece(k,'cargoKiosk',u,feederV,2.508,1.813,1.677,k=>{
          k.box(0,.249,0,2.502,.491,1.81,teal,'metal');
          k.box(0,.52,0,2.48,.056,1.85,black,'metal');
          k.box(0,.934,-.711,2.424,.854,.323,ink,'metal');
          k.box(0,1.346,0,2.546,.311,1.914,ink,'metal');
          k.box(0,1.534,0,2.611,.116,1.947,trim,'metal');
          for(const f of [-1,1]){
            k.box(f*1.169,.856,0,.161,.822,1.812,steel,'metal');
            for(let j=0;j<3;j++)k.box(f*1.171,.696+.199*j,.919,.157,.085,.041,amber,'metal');
          }
          k.sign(0,1.341,.968,2.194,.272,g.id+'   行李转运   BAGGAGE','',0,'#183e4b','#f9ce64',null);
        });
        docks.push({u,owner,p:world(u,feederV+.814)});
        patch(k,u+4.595,46.45,.168,2.69,.036,white);
        for(const s of [-1,1]){
          patch(k,u+s*1.51,43.98,.106,1.97,.034,amber);
          patch(k,u+s*1.534,45.461,.629,.093,.0345,amber);
        }
        // Stand service boxes, worn roller zones, drain grilles and the
        // centrelines into the forward cargo door are all flush paint.
        const x=g.axis;
        patch(k,x+6.23,58.99,4.38,.126,.037,white);
        for(const n of [-1,1])patch(k,x+6.23+n*2.16,56.94,.087,4.12,.037,white);
        for(let j=0;j<6;j++)bar(k,[x+8.53+j*.475,55.1],[x+9.21+j*.475,56.75],.11,.0358,amber);
        for(const s of [-1,1]){
          patch(k,x+4.567,cartV+s*.971,6.482,.084,.038,amber);
          patch(k,x+4.745*s,68.49,2.71,.107,.0374,red);
          for(let j=0;j<4;j++)patch(k,x+4.745*s-1.053+j*.71,68.83,.116,.512,.0369,red,'stone',-.35);
        }
        for(const z of [50,82.44]){
          patch(k,x+10.17,z,1.29,.68,.0309,steel);
          for(let j=-3;j<=3;j++)patch(k,x+10.17+j*.165,z,.086,.556,.0321,black);
        }
        patch(k,x,84.42,3.28,1.87,.037,ink);
        stencil(k,x,84.42,g.id,2.69,1.431,.0386,0,amber);
      }
    }
    function loader(k,g,cart){
      const x=g.axis,at=4.72;
      const o=piece(k,'beltLoader',x+at,cartV,2.945,1.345,.746,k=>{
        k.box(0,.383,0,2.941,.421,1.221,teal,'metal');
        k.box(-.156,.619,0,2.142,.093,1.181,ink,'metal');
        for(const sign of [-1,1]){
          for(const j of [-1,1]){
            k.cyl(j*1.026,.281,.608*sign,.277,.176,black,'rubber',halfPI);
            k.cyl(j*1.026,.281,.702*sign,.17,.034,steel,'metal',halfPI);
            k.cyl(j*1.026,.281,.724*sign,.072,.019,trim,'metal',halfPI);
            k.box(j*1.387,.432,.619*sign,.098,.074,.019,amber,'emit');
          }
          k.beam([-.091,.639,.457*sign],[-2.546,2.292,.457*sign],.071,steel,'metal',true);
          k.beam([-.97,.461,.457*sign],[-.987,1.614,.457*sign],.064,trim,'metal',true);
          k.box(0,.467,sign*.63,2.113,.056,.082,amber,'metal');
        }
        const len=Math.hypot(top-bottom,heel-head);
        k.at((heel+head)*.5-at,(top+bottom)*.5,0,0,()=>{
          k.box(0,-.061,0,len,.122,.997,black,'metal');
          for(const sign of [-1,1]){
            k.box(0,-.066,sign*.546,len+.035,.223,.107,amber,'metal');
            k.box(-.084,.277,sign*.538,len-.412,.05,.042,trim,'metal');
            for(let j=-2;j<=2;j++)k.box(j*1.24,.127,sign*.536,.053,.313,.052,steel,'metal');
          }
          for(let i=-9;i<=9;i++)k.box(i*.286,.002,0,.019,.009,.96,0x596968,'metal');
        },0,-slope);
      });
      loaders.push({g,o,cart,lamp:world(x+4.66,cartV+.619),
        deck:world(x+at,cartV),wheels:world(x+7.91,cartV)});
    }

    function bag(x,y,z,c,yaw=0,roll=0,w=.657){
      const cs=Math.cos(yaw),sn=Math.sin(yaw),s=Math.sin(roll),a=Math.cos(roll);
      function layer(u,h,v,l,t,d,color){
        const dx=u*a-h*s;
        insert(loads,x+dx*cs+v*sn,y+u*s+h*a,z-dx*sn+v*cs,l,t,d,color,yaw,roll);
      }
      layer(0,.144,0,w,.268,.444,c);
      layer(0,.144,0,.068,.288,.461,trim);
      layer(0,.301,0,Math.min(.26,w),.052,.084,black);
      if(w>.461)for(const v of [-1,1])layer(-w*.39,.047,v*.177,.085,.091,.103,ink);
    }
    let running=0,gate='',held=false;
    function service(t,tow){
      const trailer=tow.vehicles[1],phase=tow.progress;
      const dock=docks[tow.dock],transfer=dock&&!dock.owner.broken&&!trailer.o.broken;
      gate=transfer?TIDE_T1.gates[tow.dock].id:'';
      for(const d of docks)if(!d.owner.broken){
        const busy=d===dock&&transfer;
        glow(d.p,H+1.651,.137,busy&&Math.sin(10*t)>0?0xffb346:green);
      }
      if(transfer){
        const reach=ease(phase/.209)*ease((1-phase)/.209);
        const v=44.774+.504*reach;
        insert(loads,dock.u,H+.689,v,1.839,.09,1.011*reach,black);
        for(const sign of [-1,1])insert(loads,dock.u+sign*.902,H+.699,v,.089,.145,1.017*reach,amber);
      }
      if(!trailer.o.broken && (tow.loaded||transfer)){
        const p=trailer.g.position,[u,v]=local(p.x,p.z);
        const yaw=trailer.g.rotation.y+terminal.yaw+halfPI;
        for(let i=0;i<2;i++){
          const off=i?.446:-.446;
          if(transfer){
            const f=ease((phase-.239-i*.062)/.446),q=tow.dock===0?f:1-f;
            const lift=.202*ease(q/.21)*ease((1-q)/.23);
            bag(dock.u+off,H+.542+lift,feederV+.08+(46.45-feederV-.08)*q,cases[3+i]);
          }else bag(u+off*Math.cos(yaw),H+.531,v-off*Math.sin(yaw),cases[3+i],yaw);
        }
      }
      for(const {o,g,d} of tow.vehicles)if(!o.broken){
        shadow(g.position.x,g.position.z,d?1.52:1.73,d?2.631:3.128,g.rotation.y);
      }
    }
    function belts(t){
      for(const {g,o,cart,lamp,deck,wheels} of loaders){
        if(!o.broken)shadow(...deck,3.419,1.468,-terminal.yaw);
        if(!cart.broken)shadow(...wheels,2.611,1.491,-terminal.yaw);
        // The aircraft mesh owns the skin behind the cargo hatch. Its trim
        // and the animated luggage must not remain suspended after damage.
        if(!available(g.id))continue;
        const x=g.axis;
        insert(loads,x+1.614,3.269,cartV,.066,1.161,1.389,black,0,-.37);
        insert(loads,x+2.138,3.984,cartV,.827,.069,1.469,trim,0,.265);
        for(const f of [-1,1]){
          insert(loads,x+1.642,3.298,cartV+f*.708,.086,1.239,.054,steel,0,-.361);
          insert(loads,x+2.04,3.672,cartV+f*.672,.054,1.007,.047,steel,0,-.744);
        }
        if(o.broken||cart.broken)continue;
        running++;
        glow(lamp,H+.562,.078,Math.sin(t*6.2+x)>0?green:0xffb549);
        // Clip each bag to the covered end of the cart and to the hold,
        // keeping the base on the inclined belt for the entire movement.
        for(let j=0;j<4;j++){
          const q=(t*.693+x*.741+j*1.83)%7.32;
          const a=Math.max(head,8.247-q-.314),b=Math.min(7.902,8.247-q+.314);
          if(b-a<.092)continue;
          const u=(a+b)*.5;
          const tilt=ease((heel+.326-u)/.648);
          const y=bottom+Math.max(0,heel-u)*rise+.061*Math.sin(PI*tilt);
          bag(x+u,H+y+.004,cartV,cases[(j+Number(g.id))%cases.length],0,-slope*tilt,(b-a)/Math.cos(slope*tilt));
        }
      }
    }
    function cues(t,eye,traffic){
      const inbound=traffic.some(a=>a.phase==='进近');
      held=traffic.some(a=>a.holding);
      const reserved=held||traffic.some(a=>a.t>=stopLine+15.8&&a.s>=north-.01&&a.s<north+turn+7);
      for(const l of signals){
        if(l.o.broken || !near(eye,l.p[0],l.p[1],156))continue;
        const stop=reserved && l.s===north;
        const moving=traffic.some(a=>Math.abs(a.s-l.s)<12 && Math.abs(a.t-stopLine)<22);
        const color=stop?0xff4135:moving?green:0xffb038;
        if(stop||moving||Math.sin(t*7.61)*l.side>0)glow(l.p,H+.991,.182,color);
      }
      if(near(eye,...axis(north,stopLine),157)){
        for(let i=-3;i<=3;i++)glow(axis(north+i*1.542,stopLine+.35),.073,.154,reserved?0xff372e:green);
      }
      if(inbound&&near(eye,...runway.a,268)){
        const step=Math.floor((t*1.38%1)*11);
        if(step<7)glow(axis(-34+step*4.5,0),.125,.239,0xfff5d8);
      }
    }
    function gear(a){
      for(const w of a.wheels){
        const h=Math.max(0,w.y-w.r-H);
        const strength=1-ease(h/.31);
        shadow(w.wx,w.wz,w.r*2.898*strength,w.r*2.63*strength,a.yaw,.048);
      }
      const f=1-ease(a.height/1.84),c=Math.cos(a.yaw),s=Math.sin(a.yaw);
      shadow(a.x+s*1.54,a.z+c*1.54,4.318*f,25.68*f,a.yaw,.042);
      for(const d of [-1,1])shadow(a.x+c*d*4.745-s*.495,a.z-s*d*4.745-c*.495,
        1.874*f,3.348*f,a.yaw,.043);
    }
    function fans(a,time){
      // The moving jet has a low-detail intake. Put a single set of turning
      // blades inside each lip only while the engines can be viewed up close.
      const [u,v]=local(a.x,a.z),yaw=a.yaw+terminal.yaw;
      const c=Math.cos(yaw),s=Math.sin(yaw);
      for(const side of [-1,1]){
        for(let j=0;j<9;j++){
          const angle=time*5.42+j*2*PI/9+side;
          const x=4.745*side+.431*Math.cos(angle);
          insert(loads,u+c*x-s*1.661,a.floor-1.349+.431*Math.sin(angle),v-s*x-c*1.661,
            .523,.101,.029,j%2?0x48535d:0x616f79,yaw,angle+.289);
        }
      }
    }

    // Camera-facing particles are uploaded by the Godot adapter as one
    // MultiMesh. A deterministic falloff avoids a ring of solid billboards.
    const count=72,size=48,texels=new Uint8Array(size*size*4);
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const x=(i+.5)/size*2-1,z=(j+.5)/size*2-1,index=(j*size+i)*4;
      const radius=Math.hypot(x,z)+.056*Math.sin(x*9)*Math.cos(z*7)+.029*Math.cos(x*22+z*19);
      texels[index]=texels[index+1]=texels[index+2]=255;
      texels[index+3]=Math.round(255*(1-ease(radius)));
    }
    const tex=new THREE.DataTexture(texels,size,size);
    tex.magFilter=tex.minFilter=THREE.LinearFilter;tex.needsUpdate=true;
    const cloud=new THREE.BufferGeometry();
    const attr=(name,n)=>{
      const a=new THREE.BufferAttribute(new Float32Array(count*n),n);
      cloud.setAttribute(name,a);return a.array;
    };
    const pos=attr('position',3),alpha=attr('aAlpha',1),tint=attr('aColor',3),radius=attr('aSize',1);
    const puffs=new THREE.Points(cloud,new THREE.PointsMaterial({
      map:tex,transparent:true,depthWrite:false,toneMapped:false}));
    puffs.name='主轮接地 · 胎烟与水雾';puffs.frustumCulled=false;puffs.visible=false;root.add(puffs);
    let n=0;
    function puff(x,y,z,d,k){
      if(n>=count || k<.003)return;
      const j=n*3;
      pos[j]=x;pos[j+1]=y;pos[j+2]=z;
      tint[j]=.726;tint[j+1]=.766;tint[j+2]=.805;
      radius[n]=d;alpha[n++]=k;
    }
    function wake(a,t,eye,indoor,flights){
      const wet=clamp(G.weather?.rain||0),wind=G.weather?.wind;
      const age=a.sinceTouch;
      if(age>=0&&age<2.73&&near(eye,...axis(flights.touchS,0),214)){
        for(const d of [-1,1])for(let j=0;j<19;j++){
          const dt=age-j*.0142;
          if(dt<0||dt>2.42)continue;
          const seed=j*53.71+d*7.98;
          const spread=.19+dt*.72;
          const s=flights.touchS+.669*j+2.65*dt+.697*Math.sin(seed)*spread;
          const [x,z]=axis(s,d*(2.91+.384*dt)+spread*Math.cos(4.51*seed));
          puff(x+(wind?.x||0)*dt*1.9,H+.164+dt*(.459+.24*Math.sin(seed*2.09)),
            z+(wind?.y||0)*dt*1.9,.59+dt*(1.28+.28*Math.sin(seed)),(.28+.11*wet)*(1-ease(dt/2.42)));
        }
      }
      if(a.speed<16 || a.height>4.3 || !near(eye,a.x,a.z,119))return;
      const c=Math.cos(a.yaw),s=Math.sin(a.yaw);
      if(wet>.079 && a.wheels){
        for(const w of a.wheels){
          if(w.y-w.r>H+.04)continue;
          for(let j=0;j<9;j++){
            const t0=((t*1.854+j/9)%1),z=t0*a.speed*.337;
            const x=(.376+t0*.51)*Math.sin(j*41.427+t0);
            puff(w.wx+s*z+c*x,.131+t0*.284,w.wz+c*z-s*x,
              .433+t0*1.123,wet*.33*(1-t0));
          }
        }
      }
      if(indoor||hasHeat()||!near(eye,a.x,a.z,63))return;
      const e=Math.sign((eye.x-a.x)*c-(eye.z-a.z)*s)*4.745;
      const heat=clamp((a.speed-16)/27)*(1-.55*wet);
      FINISH3.shimmer(a.x+c*e+s*5.81,a.floor-1.349,a.z-s*e+c*5.81,1.26,.315*heat);
    }
    function update(t,eye,indoor,traffic,flights,tow){
      n=0;running=0;gate='';
      for(const p of parts)p.count=0;
      if(near(eye,...centre,142)){service(t,tow);belts(t);}
      cues(t,eye,traffic);
      for(const a of traffic){
        if(a.wheels)gear(a);
        if(a.speed<15 && a.height<.01 && near(eye,a.x,a.z,49))fans(a,t);
        wake(a,t,eye,indoor,flights);
      }
      for(const p of parts){
        p.visible=p.count>0;
        if(p.visible){p.instanceMatrix.needsUpdate=true;p.instanceColor.needsUpdate=true;}
      }
      puffs.visible=n>0;
      if(n)cloud.setDrawRange(0,n);
    }
    function reset(){
      for(const p of parts)p.visible=false;
      puffs.visible=false;n=running=0;held=false;gate='';
    }
    return {airside,stands,loader,docks,update,reset,
      state:()=>({belts:running,dock:gate,holding:held,spray:n})};
  }
  return {create};
})();
