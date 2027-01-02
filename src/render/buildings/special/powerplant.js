// The control room and turbine hall have real floor-level openings. Roofs,
// overhead frames and upper cladding cut away when the player goes inside.
function plantModel(root,p,district,CONTACT3){
  const {Kit,branch,PI,ink,sea,teal,pale,cream,gold,red,steel,deep,light,ring,arch,road}=p;
  const frame={family:'city',type:'station',get broken(){return district.gone();}};
  const solid=(x,z,w,d,h,yaw=0,disc=false)=>CONTACT3.cityPart(x,z,w,d,0,h,yaw,disc,frame);
  const fittings=[];
  const fixture=(...args)=>{
    const owner=p.fixture(...args);
    fittings.push(owner);
    return owner;
  };
  const X=x=>x+TIDE_SITE.moveX;
  // X() is for the hand-surveyed details only. Gate, paths, rooms and
  // every other point provided by TIDE_SITE already use world coordinates.
  const {gate:[gateX],apron,towers,domes,paths,rooms,valves,rotors:rotorSpots,console:panel}=TIDE_SITE.plant;
  const campus=branch(root,'白帆核电站'),k=new Kit(campus,30);
  const concrete=0xb6bcb9,alloy=0x91a5ab,blue=0x296488,orange=0xeb7033;
  const mist=[],beacons=[],roofs=[],rotors=[],valveRig=[],rotorLamps=[];
  function wall(x,z,w,h,d,c,kind='metal'){
    k.box(x,h/2,z,w,h,d,c,kind);solid(x,z,w,d,h);
  }
  function fence(a,b){
    const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/3);
    const dx=(b[0]-a[0])/n,dz=(b[1]-a[1])/n;
    for(let i=0;i<=n;i++){
      const x=a[0]+dx*i,z=a[1]+dz*i;
      k.box(x,1.1,z,.12,2.2,.12,steel,'metal');k.box(x,.2,z,.29,.39,.29,concrete);
      k.box(x,.405,z,.208,.029,.208,ink,'metal');
      k.box(x,2.171,z,.129,.057,.129,alloy,'metal');
      if(i===n)break;
      const len=Math.hypot(dx,dz),yaw=Math.atan2(-dz,dx);
      // The double-sided pane ends inside the uprights and rails.
      k.glass(x+dx*.5,1.08,z+dz*.5,len,1.68,0x658783,yaw);
      for(const y of [.22,1.09,1.98])k.box(x+dx*.5,y,z+dz*.5,len,.065,.075,ink,'metal',yaw);
      for(const q of [.22,.42,.62,.82])k.box(x+dx*q,1.09,z+dz*q,.03,1.74,.03,steel);
      solid(x+dx*.5,z+dz*.5,len,.09,2.03,yaw);
    }
  }
  for(const q of paths)road(k,q,5.4,0x818c8d,.03);
  const {gateHalf,z0,z1,width,top}=apron;
  k.box(gateX,top-.006,(z0+z1)*.5,width,.012,z1-z0,0x858d90,'stone');
  for(let j=0;j<12;j++){
    const x=gateX-2.22+j*.42;
    k.box(x,.043,145.6,.245,.012,1.78,pale,'matte');
    k.box(x,.043,127.7,.245,.012,1.54,pale,'matte');
  }
  for(const s of [-1,1])for(let j=0;j<16;j++)
    k.box(gateX+s*2.52,.043,106.5+2.45*j,.094,.012,1.82,gold,'matte');
  for(const s of [-1,1])for(let j=0;j<16;j++)
    k.box(X(1101)+2.65*j,.045,120+s*2.4,1.85,.01,.1,cream);
  arch(k,gateX,144.4,gateHalf*2,4.6,'白帆核电站','BAIFAN NUCLEAR POWER STATION','#103d56',solid);
  fence([X(1093),144.4],[gateX-gateHalf,144.4]);fence([gateX+gateHalf,144.4],[X(1163),144.4]);
  fence([X(1093),98],[X(1093),144.4]);fence([X(1163),144.4],[X(1170),137]);
  fence([X(1170),137],[X(1172),100]);fence([X(1093),98],[X(1098),72]);
  for(const s of [-1,1]){
    const x=gateX+s*(gateHalf+.5);
    wall(x,143.5,1.3,.87,2.95,concrete,'stone');
    k.box(x,.93,143.5,1.33,.15,3.02,sea);
    for(let i=0;i<6;i++)k.box(x,.48,142.4+i*.44,1.34,.49,.2,gold,'metal',0,.35);
  }
  // These shells have independent pivots, so towers and domes keep
  // their volume while they tip. Only the fixtures use the main batch.
  const shells=[];
  function shellBatch(x,z,i,tall){
    const anchor=branch(root,tall?'冷却塔':'机组穹顶',x,0,z);
    const local=branch(anchor,'外壳',-x,0,-z);
    shells.push({anchor,tall,sign:(i?1:-1)*(tall?1:-1),start:tall?1.38+.30*i:1.22+.30*i});
    return new Kit(local,0);
  }
  // Broad-footed hyperboloids. A dark throat, alternating ribs and a
  // concrete rim make the opening readable even from a distant bridge.
  const sections=[[2.9,11.8],[5.1,11.05],[10,9.35],[16,7.93],[21,7.17],[26,6.75],
    [31,6.64],[34,6.74],[36,6.97],[37,7.09],[39,7.39],[40,7.57],[41,7.78]];
  for(const [idx,[x,z]] of towers.entries()){
    const tower=shellBatch(x,z,idx,true);
    tower.cyl(x,.4,z,12.23,.82,0x707c7e,'stone');solid(x,z,24,24,40,0,true);
    tower.cyl(x,1.85,z,10.64,2.5,deep);
    for(let i=0;i<36;i++){
      const a=i*PI/18,p0=[x+12*Math.cos(a),.54,z+12*Math.sin(a)];
      for(const f of [-1,1]){
        const an=a+f*PI/36;
        tower.beam(p0,[x+11.57*Math.cos(an),3.47,z+11.57*Math.sin(an)],.155,concrete,'stone',true);
      }
    }
    for(let j=1;j<sections.length;j++){
      const [h1,r1]=sections[j-1],[h2,r2]=sections[j];
      const color=j===9||j===11?0xbd4939:j===8||j===10||j===12?0xeae1c9:0xbac5c2;
      const geom=new THREE.CylinderGeometry(r2,r1,h2-h1,48,1,true);
      tower.piece(geom,new THREE.Matrix4().makeTranslation(x,(h1+h2)*.5,z),color,'stone');
      if(j<9)for(let n=0;n<24;n++){
        const a=n*PI/12,c=Math.cos(a),s=Math.sin(a);
        tower.beam([x+c*r1,h1,z+s*r1],[x+c*r2,h2,z+s*r2],.041,0x98a7a5,'stone',true);
      }
    }
    tower.cyl(x,37.52,z,7.12,.15,0x3e5155,'stone');
    tower.cyl(x,3.15,z,11.92,.65,steel,'stone');
    ring(tower,x,41,z,7.75,.55,pale,'stone',48);
    for(let n=0;n<12;n++){
      const a=n*PI/6;
      tower.cyl(x+Math.cos(a)*7.66,41.16,z+Math.sin(a)*7.66,.12,.32,red,'emit');
    }
    tower.sign(x,7.2,z+10.87,4,1.7,'C 0'+(idx+1),'白帆能源',0,'#1d5266','#f8f1d0');
    tower.finish();
    const plume=branch(campus,'白汽',x,40.6,z);
    for(let j=0;j<7;j++){
      const puff=branch(plume,'水汽 '+j),m=new Kit(puff,0);
      for(let n=0;n<3;n++){
        const a=n*2.094+j*1.71+idx*.72;
        m.ellipse(Math.cos(a)*2.4,n*.87,Math.sin(a)*2.9,
          9.7+1.64*Math.sin(a),6.5+1.24*Math.cos(a*3.12),8.5,0xf3f9fa,'glass',a);
      }
      m.finish();mist.push({puff,j,idx});
    }
    // Paired process halls behind the domes have contrasting clerestories.
    const a=idx?X(1160):X(1170),b=93;
    wall(a,b,8.4,9.5,12.2,concrete,'stone');
    k.box(a,9.58,b,8.68,.32,12.57,blue);
    for(let n=0;n<5;n++){
      const cx=a-3.2+n*1.6;
      k.box(cx,7.53,b+6.12,1.42,1.75,.12,ink,'pane');
      k.section('mullion','y',cx,7.53,b+6.19,.069,1.75,.12,alloy);
      k.section('sill','x',cx,6.61,b+6.2,1.56,.12,.36,alloy);
    }
    for(let i=0;i<6;i++)k.section('beam','y',a+(i-2.5)*1.6,4.75,b+6.125,.16,9.48,.23,blue);
    for(const h of [.44,6.22,8.77])k.section('beam','x',a,h,b+6.168,8.4,.21,.21,alloy);
  }
  for(const [i,[x,z]] of domes.entries()){
    const dome=shellBatch(x,z,i,false);
    dome.cyl(x,6.3,z,7.6,12.6,0xd0d6d1,'stone');solid(x,z,15.2,15.2,17.8,0,true);
    dome.ellipse(x,12.53,z,15.19,13.47,15.19,pale,'stone');
    for(const [y,h,c] of [[.49,.98,steel],[2.1,.21,blue],[10.7,1.2,blue],[12.38,.28,concrete]])
      dome.cyl(x,y,z,7.7,h,c);
    for(let m=0;m<16;m++){
      const a=m*PI/8;
      dome.box(x+7.57*Math.cos(a),5.95,z+7.57*Math.sin(a),.23,7.6,.16,concrete,'stone',-a);
    }
    dome.cyl(x,19.35,z,1.15,.42,steel);dome.cyl(x,19.95,z,.09,1.03,red,'emit');
    dome.sign(x-7.76,7.45,z,4.6,1.96,'白帆 0'+(i+1),'BAIFAN POWER',-PI/2,'#174b64');
    dome.sign(x,6.83,z+7.75,3.86,1.7,'0'+(i+1)+' 号机组','BAIFAN',0,'#174b64');
    dome.finish();
  }
  // Elevated utility galleries span the walking routes without blocking them.
  function gantry(a,b,w=1.5){
    const [x,z]=a,[u,v]=b,len=Math.hypot(x-u,z-v),n=Math.ceil(len/7);
    const angle=Math.atan2(z-v,u-x);
    for(let j=0;j<=n;j++){
      const t=j/n,c=x+(u-x)*t,d=z+(v-z)*t;
      if(Math.abs(c-gateX)<3||Math.abs(d-120)<3.3||Math.abs(c-X(1143))<2)continue;
      wall(c,d,.35,5.64,.44,steel);k.box(c,5.54,d,.34,.27,w+.51,gold,'metal',angle);
      k.box(c,.64,d,.45,.42,.54,gold,'metal');
      for(const s of [-1,1])if(j+s>=0&&j+s<=n)k.beam([c,4.39,d],[c+Math.cos(angle)*s*1.24,5.644,d-Math.sin(angle)*s*1.24],.071,steel,'metal',true);
    }
    k.at((x+u)/2,5.77,(z+v)/2,angle,()=>{
      k.box(0,-.06,0,len,.21,w+.16,deep,'metal');
      for(const s of [-1,1]){
        k.box(0,.334,s*.797,len,.073,.066,gold,'metal');
        k.box(0,.061,s*.797,len,.068,.066,alloy,'metal');
      }
      for(const f of [-1,0,1])k.beam([-len/2,.32,f*.53],[len/2,.32,f*.53],.23,f?alloy:teal);
      for(let j=0;j<=n*2;j++)k.box(j*len/(n*2)-len/2,.65,0,.094,.13,w+.21,steel,'metal');
    });
  }
  gantry([X(1098),101.4],[X(1159),101.4]);gantry([X(1148),102],[X(1148),140]);
  gantry([X(1095.8),98],[X(1095.8),135]);gantry([X(1106),127.75],[X(1148),127.75]);
  // Each bay follows the same four open thresholds as the actual hall.
  // Mount the upper works on the cutaway so the camera can still enter.
  function cladding(r,x,z,span,out,cut,h,office,yaw){
    const half=span*.5,door=cut*.5;
    r.at(x,0,z,yaw,()=>{
      const top=office?h-.25:h-2.62;
      for(const sign of [-1,1]){
        const run=half-door,c=sign*(door+run*.5);
        // Sill, intermediate transoms and brackets. Leave the glass clear.
        k.at(x,0,z,yaw,()=>{
          k.box(c,.17,out+.128,run,.286,.067,steel,'metal');
          k.box(c,1.107,out+.146,run,.098,.143,cream,'stone');
          for(let i=1;i<Math.ceil(run/1.48);i++){
            const u=sign*(door+run*i/Math.ceil(run/1.48));
            k.box(u,1.909,out+.064,.074,1.559,.085,ink,'metal');
          }
          k.box(c,2.328,out+.069,run,.057,.071,ink,'metal');
          k.box(sign*(door+.183),1.391,out+.15,.193,2.78,.149,blue,'metal');
          k.box(sign*(door+.183),.414,out+.235,.214,.726,.048,orange,'metal');
          for(let i=0;i<3;i++)
            k.box(sign*(door+.183),.185+i*.206,out+.267,.212,.079,.016,ink,'metal',0,0,sign*.28);
        });
        r.box(sign*(door+.183),(top+2.75)*.5,out+.169,.201,top-2.75,.184,blue,'metal');
        if(office)continue;
        // Deep-set intake grille, a folded metal brow and downpipes.
        r.box(c,5.16,out+.14,run*.66,1.916,.089,ink,'metal');
        for(let i=0;i<9;i++)r.box(c,4.336+i*.202,out+.212,run*.639,.091,.144,steel,'metal',0,.314);
        r.box(c,6.153,out+.201,run*.695,.078,.298,cream,'metal');
        r.cyl(sign*(half-.237),5.123,out+.241,.092,9.838,steel);
        for(const y of [1.25,3.84,6.69,9.39])
          r.cyl(sign*(half-.237),y,out+.241,.113,.09,ink);
      }
      const y=office?3.047:3.582;
      r.box(0,y,out+.54,cut+.82,.137,1.064,blue,'metal');
      r.box(0,y,out+1.066,cut+.818,.097,.066,orange,'metal');
      r.box(0,y-.092,out+.82,cut*.85,.062,.101,light,'emit');
      if(!office){
        for(const sign of [-1,1]){
          const u=sign*(door+.237);
          r.beam([u,y+.06,out+.948],[u,y+.847,out+.214],.046,ink,'metal',true);
        }
        r.box(0,7.472,out+.181,span,.188,.255,blue,'metal');
        for(let i=-5;i<=5;i++)r.box(i*span/12,h-1.8,out+.185,.072,1.481,.077,steel,'metal');
        r.box(0,h-.448,out+.147,span,.211,.085,orange,'metal');
      }
    });
  }
  // Tall turbine shed. A roof monitor, striped bridge crane, skylights and
  // louvers remain visible from outside, with open doors on three sides.
  function shed(x,z,w,d,h,cut,office){
    const half=w/2,depth=d/2;
    const group=branch(campus,office?'值班室上层':'汽机大厅上层'),r=new Kit(group,0);
    roofs.push({group,x,z,w,d});
    k.box(x,.027,z,w,.025,d,office?0x8a9e9c:0x798586,'stone');
    for(const s of [-1,1]){
      for(const t of [-1,1]){
        const u=x+s*(half+cut*.5)*.5,v=z+t*(depth+cut*.5)*.5;
        wall(u,z+t*depth,half-cut*.5,1.14,.23,concrete,'stone');
        wall(x+s*half,v,.23,1.14,depth-cut*.5,concrete,'stone');
        k.box(u,1.95,z+t*depth,half-cut*.5,1.62,.08,0x548698,'tint');
        k.box(x+s*half,1.95,v,.08,1.62,depth-cut*.5,0x548698,'tint');
        for(const a of [cut*.5,half]){
          wall(x+s*a,z+t*depth,.19,2.9,.25,ink);
          r.box(x+s*a,h*.5,z+t*depth,.22,h,.33,blue);
        }
        wall(x+s*half,z+t*cut*.5,.2,2.96,.23,ink);
      }
      for(const [a,b,l,e] of [[x,z+s*depth,w,.24],[x+s*half,z,.24,d]]){
        r.box(a,(h+2.89)/2,b,l,h-2.89,e,office?pale:alloy);
        r.box(a,3,b,l+.08,.25,e+.08,blue);
        if(!office)r.box(a,h-1.8,b,l+.05,1.48,e+.05,0x346076,'pane');
      }
      for(const y of [1.13,2.68]){
        for(const t of [-1,1]){
          k.box(x+s*(half+cut*.5)*.5,y,z+t*depth,half-cut*.5,.074,.26,blue);
          k.box(x+s*half,y,z+t*(depth+cut*.5)*.5,.26,.074,depth-cut*.5,blue);
        }
      }
      cladding(r,x,z,w,depth,cut,h,office,s>0?0:PI);
      cladding(r,x,z,d,half,cut,h,office,s*PI/2);
      // Only the opaque high spandrel can hide distant buildings.
      // Its group disappears when the roof is lifted or the hall is lost.
      if(!office)for(const [u,v,dx,dz] of [[x,z+s*depth,half-.02,.105],[x+s*half,z,.105,depth-.02]]){
        p.plantCover.push({owner:frame,parent:group,box:new THREE.Box3(
          new THREE.Vector3(u-dx,2.905,v-dz),new THREE.Vector3(u+dx,h-.03,v+dz))});
      }
      r.sign(x,office?3.52:5.35,z+s*(depth+.17),office?3.98:6,office?.83:1.3,
        office?'值班室':'汽机大厅','',s>0?0:PI,'#164666');
    }
    if(!office){
      // The old turbine entrance ended in grass. Connect the workshop
      // with the existing access lane, keeping the space level and open.
      const start=z+depth,end=137.24,left=x-3.72,right=x+half+3.27;
      const panel=new THREE.PlaneGeometry(1,1).rotateX(-PI/2);
      const stripe=(u,v,a,b,tint,y)=>k.piece(panel,TIDE_KIT.frame(u,y,v)
        .scale(new THREE.Vector3(a,1,b)),tint,'stone');
      const cols=6,rows=5,sx=(right-left)/cols,sz=(end-start)/rows;
      stripe((left+right)*.5,(start+end)*.5,right-left,end-start,0x536569,.035);
      for(let i=0;i<cols;i++)for(let j=0;j<rows;j++)
        stripe(left+(i+.5)*sx,start+(j+.5)*sz,sx-.027,sz-.028,
          [0x8f9997,0x959d9c,0x869193,0x909998][(i*5+j*j+i*j)%4],.039);
      for(const sign of [-1,1])stripe(x+sign*2.326,(start+end)*.5,.091,end-start,gold,.045);
      for(let i=0;i<11;i++)stripe(x-1.94+i*.389,start+.429,.216,.52,cream,.046);
      stripe(right-.516,(start+end)*.5,.31,end-start,ink,.046);
      for(let i=0;i<55;i++)stripe(right-.516,start+.088+i*.185,.296,.042,steel,.052);
    }
    r.box(x,h,z,w+.76,.38,d+.76,blue);
    for(let j=0;j<6;j++)r.box(x-w*.43+w*j*.17,h+.23,z,.118,.085,d+.4,0x79949f);
    if(!office){
      r.box(x,h+.86,z,w*.46,1.38,d-.92,0x3c6875,'pane');
      r.box(x,h+1.6,z,w*.54,.21,d-.54,blue);
      for(const off of [-2,2])r.box(x,6.9,z+off,w-.3,.51,.43,orange);
      for(let j=-3;j<=3;j++)r.box(x+j*1.5,6.57,z,.7,.09,.26,light,'emit');
    }else{
      for(let i=0;i<3;i++){
        r.box(x+2.5+i*.91,h+.45,z,.82,.58,1.75,concrete);
        r.cyl(x+2.5+i*.91,h+.76,z,.34,.05,ink);
      }
      r.cyl(x-3.9,h+2,z,.043,4.2,steel);r.cyl(x-3.9,h+4.2,z,.08,.24,red,'emit');
    }
    r.finish();
  }
  for(const [i,[x,z,,w,d]] of rooms.entries())shed(x,z,w,d,i?10.15:4.35,i?4.5:4,!i);
  const duct=(batch,points,r,col,finish='rubber',n=7)=>
    batch.piece(FORM3.tube(points.map(p=>new THREE.Vector3(...p)),r,n),TIDE_KIT.frame(0,0,0),col,finish);
  const trimRing=new THREE.TorusGeometry(.942,.089,7,32);
  for(const [x,hubZ] of rotorSpots){
    wall(x,119,2.19,.68,12.72,concrete,'stone');
    for(let j=0;j<4;j++){
      const z=114.72+j*2.95;
      k.cyl(x,1.62,z,1.01,2.72,j%2?steel:teal,'metal',PI/2);
      for(const d of [-1.31,1.31])k.cyl(x,1.62,z+d,1.09,.11,pale,'metal',PI/2);
      k.box(x,2.56,z,.63,.24,.71,steel);
      if(j<3)k.cyl(x,1.62,z+1.475,.89,.246,deep,'metal',PI/2);
      for(const side of [-1,1])k.box(x+side*.766,.923,z,.242,.531,1.658,steel,'metal');
    }
    const g=branch(campus,'旋转叶轮',x,1.64,hubZ),f=new Kit(g,0);
    k.cyl(x,1.64,hubZ-.071,.955,.091,deep,'metal',PI/2);
    k.piece(trimRing,TIDE_KIT.frame(x,1.64,hubZ),pale,'metal');
    const scorch=branch(g,'叶轮卡滞',0,0,.081),fault=new Kit(scorch,0);
    for(let j=0;j<10;j++){
      const a=j*PI/5,c=Math.cos(a),s=Math.sin(a);
      const turn=([u,v,w])=>[u*c-v*s,u*s+v*c,w];
      const face=[[.143,-.064,.021],[.518,-.106,.016],[.812,-.029,.029],[.78,.185,.065],
        [.608,.153,.071],[.173,.039,.042]].map(turn);
      f.panel(face,[0,0,1],.035,j%2?alloy:0xb7c6c6,'metal');
      f.beam(face[1],face[2],.021,pale);
      k.cyl(x+.948*c,1.64+.948*s,hubZ+.083,.044,.044,steel,'metal',PI/2);
      if(j<3)fault.panel(face.map(([u,v,w])=>[u,v,w-.033]),[0,0,1],.037,j?0x453936:0x674129,'metal');
    }
    f.cyl(0,0,0,.21,.21,gold,'metal',PI/2);
    f.cyl(0,0,.112,.125,.05,alloy,'metal',PI/2);
    f.cyl(0,0,.147,.066,.028,steel,'metal',PI/2);
    fault.finish();scorch.visible=false;f.finish();rotors.push({g,baseX:x,scorch});
    k.box(x,2.666,hubZ-.027,.233,.29,.184,steel,'metal');
    const rl=branch(campus,'叶轮告警灯',x,2.85,hubZ),rm=new Kit(rl,0);
    rm.cyl(0,0,0,.16,.28,red,'emit');rm.finish();rl.visible=false;rotorLamps.push(rl);
  }
  // Unit 01: low cooling pump cable box (chew cables).
  // Unit 02: low flexible cooling hose manifold (bite hose -> water jet).
  for(const [i,[vx,vz]] of valves.entries()){
    const h=i===0?.74:.68;
    wall(vx,vz,.82,h,1.24,steel);
    k.box(vx,h+.03,vz,.88,.07,1.3,gold);
    k.cyl(vx+1.1,.34,vz,.21,1.9,i===0?ink:teal,'metal',0,PI/2);
    const pipe=(x,r,d,c)=>k.cyl(vx+x,.34,vz,r,d,c,'metal',0,PI/2);
    pipe(.473,.292,.112,ink);
    pipe(.541,.286,.055,alloy);
    pipe(.588,.268,.045,steel);
    pipe(.648,.224,.098,pale);
    for(const x of [.714,1.53,1.59])pipe(x,.222,.029,alloy);
    for(let n=0;n<8;n++){
      const a=n*PI/4;
      k.cyl(vx+.599,.34+.247*Math.cos(a),vz+.247*Math.sin(a),.016,.049,alloy,'metal',0,PI/2);
    }
    k.box(vx,.052,vz,.858,.103,1.282,ink,'metal');
    k.box(vx,h-.021,vz,.843,.032,1.276,deep,'metal');
    for(const s of [-1,1]){
      k.box(vx,.356,vz+.625*s,.702,.476,.03,ink,'metal');
      for(let j=0;j<6;j++)k.box(vx,.189+.065*j,vz+.65*s,.63,.038,.061,alloy,'metal',0,.26*s);
      for(const t of [-1,1]){
        k.cyl(vx+.365*s,h+.072,vz+.578*t,.025,.022,steel);
        k.box(vx+.419,.341,vz+s*(.482+t*.071),.027,.421,.039,alloy,'metal');
      }
    }
    k.sign(vx-.42,h-.169,vz,.98,.282,i===0?'01 冷却电箱':'02 冷却软管','',-PI/2,'#164666','#fff2c8');
    const intact=branch(campus,i===0?'冷却电缆':'冷却软管',vx-.48,0,vz),im=new Kit(intact,0);
    const cut=branch(campus,i===0?'断线端':'破管口',vx-.48,0,vz),cm=new Kit(cut,0);
    let fxGroup=null;
    if(i===0){
      // Three exposed rodent-height insulated cables looping along the west slot.
      for(const [off,col] of [[-.18,orange],[0,gold],[.18,teal]]){
        for(const y of [.11,.36])k.cyl(vx-.443,y,vz+off,.058,.084,deep,'metal',0,PI/2);
        duct(im,[[.078,.36,off],[-.041,.35,off],[-.129,.274,off*.94],[-.14,.19,off*.92],
          [-.091,.125,off*.95],[.085,.11,off]],.038,col);
        duct(cm,[[.08,.36,off],[-.078,.317,off*1.19],[-.119,.215,off*1.26],[-.151,.169,off*1.38]],.036,col);
        duct(cm,[[.08,.11,off],[-.03,.103,off*.94],[-.081,.067,off*.812]],.034,col);
        for(const j of [-1,1]){
          cm.beam([-.146,.181,off*1.373],[-.186,.124,off*1.36+j*.021],.01,0xaa6433);
          cm.beam([-.077,.068,off*.81],[-.144,.049,off*.78+j*.013],.009,0xb87843);
        }
      }
      fxGroup=branch(campus,'电弧火花',vx-.61,.22,vz);
      const sm=new Kit(fxGroup,0);
      for(let j=0;j<6;j++){
        const a=j*PI/3;
        sm.box(Math.cos(a)*.06,Math.sin(a)*.06,Math.sin(a*2)*.08,.05,.05,.18,j%2?gold:0x9ef6ff,'emit',a,a*.5,0);
      }
      sm.finish();fxGroup.visible=false;
    }else{
      // Flexible teal rubber cooling hose with brass clamps at rodent height.
      duct(im,[[.084,.26,-.45],[-.064,.256,-.44],[-.121,.233,-.372],[-.149,.179,-.191],
        [-.153,.165,0],[-.149,.179,.191],[-.121,.233,.372],[-.064,.256,.44],[.084,.26,.45]],.091,teal,'rubber',10);
      for(const s of [-1,1]){
        k.cyl(vx-.471,.26,vz+s*.45,.117,.113,gold,'metal',0,PI/2);
        duct(cm,[[.08,.26,s*.45],[-.074,.257,s*.445],[-.159,.212,s*.406],[-.236,.151,s*.317]],
          [.093,.092,.089,.08],teal,'rubber',10);
        cm.beam([-.216,.166,s*.34],[-.24,.148,s*.314],.069,deep);
      }
      fxGroup=branch(campus,'高压水柱',vx-.72,.149,vz);
      const jm=new Kit(fxGroup,0);
      for(const side of [-1,1]){
        const stream=[];
        for(let j=0;j<=10;j++){
          const u=j/10,h=1.61*u*(1-u)-.151*u;
          stream.push([-u*(1.08+side*.176),h,side*(.314+.071*u)]);
          if(j%3===1)jm.ellipse(-u*(1.08+side*.176),h+.045,side*(.38+.121*u),.043,.036,.029,0xb9eaf6,'glass');
        }
        duct(jm,stream,[.053,.05,.045,.041,.039,.04,.042,.046,.055,.067,.081],0x7dd6e6,'glass');
        cm.ellipse(-1.29-side*.178,.024,side*.318,.931,.019,.795,0x64b9cc,'glass');
      }
      jm.finish();fxGroup.visible=false;
    }
    im.finish();cm.finish();cut.visible=false;
    const openLamp=branch(campus,'管线正常灯',vx,h+.18,vz),om=new Kit(openLamp,0);
    om.cyl(0,0,0,.11,.2,teal,'emit');om.finish();
    const shutLamp=branch(campus,'管线告警灯',vx,h+.18,vz),sm=new Kit(shutLamp,0);
    sm.cyl(0,0,0,.12,.22,red,'emit');sm.finish();shutLamp.visible=false;
    valveRig.push({intact,cut,fxGroup,openLamp,shutLamp,isHose:i===1});
  }
  // Floor-level emergency override stomp button in front of the west console.
  const [px,pz]=panel,bx=px,bz=pz+.62;
  k.box(bx,.055,bz,.54,.11,.46,deep);
  k.box(bx,.115,bz,.58,.03,.5,gold);
  k.beam([bx,.08,bz-.22],[bx,.08,pz+.36],.032,orange,'rubber');
  const buttonCap=branch(campus,'超载红钮',bx,.16,bz),bm=new Kit(buttonCap,0);
  bm.cyl(0,0,0,.155,.095,red,'gloss');
  bm.cyl(0,.052,0,.12,.02,0xff8b6b,'emit');
  bm.finish();
  const lockLamp=branch(campus,'锁定灯',bx-.2,.16,bz-.18),lkm=new Kit(lockLamp,0);
  lkm.cyl(0,0,0,.048,.09,gold,'emit');lkm.finish();
  const readyLamp=branch(campus,'待踩灯',bx+.2,.16,bz-.18),rkm=new Kit(readyLamp,0);
  rkm.cyl(0,0,0,.058,.11,teal,'emit');rkm.finish();readyLamp.visible=false;
  const alarmLamp=branch(campus,'超载灯',bx,.18,bz-.18),akm=new Kit(alarmLamp,0);
  akm.cyl(0,0,0,.072,.13,red,'emit');akm.finish();alarmLamp.visible=false;
  // On-site duty officer. Independent of street NPCs and pursuit grid.
  const officer=RIGHUMAN.create(district.plant().guard.look);
  const duty=branch(campus,'白帆核电站 · 值班员');
  duty.add(officer.group);
  const dutyShadow=new Kit(duty,0);
  dutyShadow.ellipse(0,.008,0,.52,.009,.48,0x273441,'shadow');dutyShadow.finish();
  // Printed marks and monitor graphics share a single outward face per stroke.
  const face=new THREE.PlaneGeometry(1,1);
  function printFace(x,y,z,w,h,c,kind='matte',yaw=0){
    k.piece(face,TIDE_KIT.frame(x,y,z,yaw).scale(new THREE.Vector3(w,h,1)),c,kind);
  }
  let lastT=0;
  for(const s of [-1,1]){
    const x=gateX+s*4;
    wall(x,132.62,2.86,.84,.78,0x566b72);
    k.box(x,.835,132.62,2.91,.056,.858,0x304859,'metal');
    k.box(x,.746,133.02,2.847,.066,.036,teal,'metal');
    for(let j=-1;j<=1;j++){
      const a=x+.93*j;
      k.box(a,.881,132.523,.432,.039,.231,ink,'metal');
      k.box(a,1.021,132.517,.083,.25,.081,alloy,'metal');
      k.box(a,1.32,132.58,.85,.63,.08,ink,'plastic');
      k.box(a,1.35,132.622,.784,.496,.016,0x092536,'matte');
      printFace(a,1.553,132.638,.773,.074,0x246078,'matte');
      printFace(a-.24,1.553,132.64,.235,.013,pale,'emit');
      for(const side of [-1,1])printFace(a+.265+.043*side,1.554,132.64,.021,.025,side===1?gold:teal,'emit');
      for(let n=0;n<3;n++)printFace(a,1.174+n*.121,132.637,.741,.008,0x356577,'matte');
      if(j===0){
        const sample=n=>[a-.34+n*.068,1.308+.084*Math.sin(n*1.23+s)+.051*Math.cos(n*2.43),132.648];
        for(let n=0;n<10;n++)k.beam(sample(n),sample(n+1),.009,0x68dacf,'emit',true);
      }else for(let n=0;n<7;n++){
        const h=.065+.257*Math.abs(Math.sin(n*1.273+j+s*.46));
        printFace(a-.298+n*.1,1.143+h*.5,132.641,.068,h,n===3?gold:teal,'emit');
      }
      k.box(a+.349,1.058,132.624,.024,.021,.014,0x74e89e,'emit');
      k.box(a,.887,132.89,.593,.041,.19,0x1f3741,'plastic');
      for(let row=0;row<3;row++)for(let col=0;col<6;col++)
        k.box(a-.233+col*.092,.919,132.835+.052*row,.078,.021,.038,col===5?row===1?orange:teal:pale,'plastic');
      k.box(a,.408,133.021,.857,.593,.031,0x324a55,'metal');
      for(let i=0;i<3;i++){
        const h=.218+.19*i;
        k.box(a,h,133.045,.831,.173,.032,0x66868a,'metal');
        k.box(a,h+.036,133.076,.25,.029,.043,alloy,'metal');
      }
    }
    fixture(k,'chair',x,133.76,.55,.51,1.12,()=>{
      k.cyl(x,.32,133.76,.051,.54,steel);
      k.cyl(x,.18,133.76,.074,.194,ink);
      k.cyl(x,.066,133.76,.239,.05,deep);
      k.box(x,.526,133.76,.459,.059,.427,ink,'plastic');
      k.pad(x,.586,133.76,.491,.097,.466,0x246068);
      k.box(x,.833,133.963,.445,.54,.063,ink,'plastic');
      k.pad(x,.86,133.91,.435,.457,.102,0x286a70);
      for(const side of [-1,1]){
        k.box(x+.239*side,.635,133.798,.034,.253,.048,alloy,'metal');
        k.box(x+.239*side,.772,133.742,.063,.042,.307,ink,'rubber');
      }
    });
    for(let i=0;i<3;i++){
      const u=x+i*.7-.69;
      fixture(k,'cabinet',u,137.9,.67,.55,1.87,()=>{
        k.box(u,.94,137.9,.67,1.88,.54,0x314c59,'metal');
        k.box(u,.98,137.615,.614,1.76,.036,i===1?0x719c9e:0xa6bab4,'metal');
        k.box(u,.145,137.586,.596,.078,.024,deep,'metal');
        for(const h of [.319,.975,1.712])k.box(u-.295,h,137.585,.038,.112,.044,alloy,'metal');
        for(const base of [.273,1.493])for(let j=0;j<4;j++){
          const y=base+j*.069;
          k.box(u,y,137.59,.403,.036,.022,ink,'matte');
          k.box(u,y+.015,137.571,.421,.018,.057,steel,'metal',0,-.28);
        }
        k.box(u+.201,1.021,137.582,.124,.289,.038,ink,'metal');
        k.box(u+.201,1.019,137.55,.04,.166,.052,alloy,'metal');
        k.cyl(u+.201,.932,137.542,.027,.033,gold,'metal',PI/2);
        k.box(u,1.334,137.581,.338,.148,.038,deep,'metal');
        k.box(u,1.334,137.556,.303,.114,.013,cream,'matte');
        printFace(u-.096,1.334,137.547,.08,.092,[orange,teal,blue][i],'matte',PI);
        for(let j=0;j<2;j++)printFace(u+.043,1.353-.041*j,137.547,.15-j*.042,.014,ink,'matte',PI);
      });
    }
  }
  // The central aisle stays open. The two shifts leave logbooks, mugs
  // and desk lamps at opposite ends of the same bank of consoles.
  for(const s of [-1,1]){
    const x=gateX+s*3.38;
    k.box(x,.883,132.86,.32,.04,.24,0x2e676e,'cloth',.17*s);
    k.box(x,.914,132.86,.29,.021,.21,cream,'matte',.17*s);
    k.cyl(x+s*.27,.96,132.88,.082,.21,s>0?pale:orange,'gloss');
    k.cyl(x+s*.27,1.066,132.88,.069,.003,0x5c4030,'matte');
    k.cyl(gateX+s*5.19,.913,132.88,.13,.088,ink);
    k.beam([gateX+s*5.19,.94,132.88],[gateX+s*5.19,1.75,132.68],.029,alloy);
    k.beam([gateX+s*5.19,1.75,132.68],[gateX+s*4.76,1.88,132.93],.029,alloy);
    k.cyl(gateX+s*4.76,1.81,132.93,.16,.15,blue,'metal',0,0,.49);
    k.cyl(gateX+s*4.76,1.73,132.93,.14,.021,light,'emit');
    LIGHT3.fixture(campus,gateX+s*4.76,1.68,132.93,.52,2.25,false,.98);
  }
  // Folded blades terminate inside the side rails and intake backing.
  // Only the exposed profile needs faces. Share it across the six cabinets.
  const blade=new THREE.BufferGeometry(),verts=[],normals=[],indices=[];
  const folds=[[-.028,-.04],[-.028,.032],[-.018,.0425],[.018,.0425],[.028,.032],[.028,-.04]];
  for(let i=1;i<folds.length;i++){
    const [y,z]=folds[i-1],[v,t]=folds[i],n=verts.length/3,len=Math.hypot(v-y,t-z);
    for(const [a,b] of [folds[i-1],folds[i]])for(const x of [-.58,.58]){
      verts.push(x,a,b);normals.push(0,(z-t)/len,(v-y)/len);
    }
    indices.push(n,n+1,n+2,n+2,n+1,n+3);
  }
  blade.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
  blade.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  blade.setIndex(indices);
  // Recessed fan wells have a single visible bed and no buried lower cap.
  const fanBed=new THREE.CircleGeometry(.467,10).rotateX(-PI/2).rotateY(PI/2);
  const fanRim=new THREE.CylinderGeometry(.511,.511,.052,10,1,true);
  const fanTop=new THREE.CircleGeometry(.511,10).rotateX(-PI/2).rotateY(PI/2);
  // Mechanical service yard with painted curbs and night lights.
  for(const [x,z] of [[X(1100),134],[X(1104),134],[X(1108),134],[X(1135),110],[X(1139),110],[X(1133),135]]){
    const owner=fixture(k,'crate',x,z,2.75,2.26,1.64,()=>{
      // Folded metal housing and two fan guards stay in the original damage group.
      k.box(x,.837,z,2.73,1.606,2.24,0x446372,'metal');
      k.box(x,1.638,z,2.794,.065,2.281,pale,'metal');
      k.box(x,.145,z,2.766,.126,2.264,ink,'metal');
      for(const s of [-1,1]){
        const u=x+s*.635;
        k.box(u,.889,z+1.126,1.22,1.267,.041,ink,'matte');
        for(let j=0;j<11;j++)k.piece(blade,TIDE_KIT.frame(u,.339+.109*j,z+1.144,0,.39),alloy,'metal');
        for(const side of [-1,1])k.box(u+side*.593,.891,z+1.162,.046,1.276,.066,pale,'metal');
        k.box(x+s*1.37,.9,z,.032,1.244,2.09,steel,'metal');
        for(const v of [-.53,.53]){
          k.box(x+s*1.39,.893,z+v,.019,1.168,1.003,0x90a8a6,'metal');
          k.box(x+s*1.406,1.07,z+v+.26,.021,.264,.067,deep,'metal');
        }
        k.box(x+s*1.412,1.231,z-.681,.014,.327,.431,cream,'matte');
        printFace(x+s*1.421,1.332,z-.681,.431,.087,orange,'matte',s*PI/2);
        for(let j=0;j<3;j++)printFace(x+s*1.421,1.238-j*.051,z-.681,.323-.051*j,.022,ink,'matte',s*PI/2);
        k.piece(fanRim,TIDE_KIT.frame(u,1.681,z),deep,'metal');
        k.piece(fanTop,TIDE_KIT.frame(u,1.707,z),deep,'metal');
        k.piece(fanBed,TIDE_KIT.frame(u,1.711,z),ink,'matte');
        for(let j=0;j<7;j++){
          const a=j*PI*2/7;
          k.box(u+.252*Math.cos(a),1.723,z+.252*Math.sin(a),.323,.024,.12,steel,'metal',.315-a);
        }
        k.cyl(u,1.745,z,.122,.056,alloy);
        for(let j=-4;j<=4;j++)k.box(u+.101*j,1.783,z,.018,.023,2*Math.sqrt(.251-.010201*j*j),pale,'metal');
        k.box(u,1.79,z,1.04,.022,.026,pale,'metal');
        for(const end of [-1,1])k.box(u+.493*end,1.738,z,.033,.096,.039,alloy,'metal');
      }
      k.box(x,.886,z+1.183,.092,1.348,.06,teal,'metal');
      k.box(x,1.296,z+1.227,.162,.223,.041,gold,'metal');
    });
    p.plantCover.push({owner,parent:campus,box:new THREE.Box3(
      new THREE.Vector3(x-1.35,.05,z-1.1),new THREE.Vector3(x+1.35,1.62,z+1.1))});
  }
  for(const [x,z] of [[X(1115),142],[X(1129),142],[X(1113),125],[X(1132),125],[X(1116),106],[X(1130),106],[X(1145),133]]){
    k.cyl(x,3,z,.1,6,steel);solid(x,z,.24,.24,6);
    k.box(x,5.97,z,2.26,.07,.14,ink);
    for(const s of [-1,1]){
      k.box(x+s*.91,5.9,z,.64,.13,.39,light,'emit');
      LIGHT3.fixture(campus,x+s*.91,5.77,z,LIGHT3.downlight(5.77,.19),12,true,1.06);
    }
    const g=branch(campus,'厂区灯',x,6.25,z),m=new Kit(g,0);
    m.cyl(0,0,0,.09,.21,red,'emit');m.finish();beacons.push(g);
  }
  k.finish(p.campus,.002,.13);
  for(const m of campus.children)if(m.material?.name==='T1 tint')m._facadePane=true;
  // Scorched footings, broken ribs and sheared sections of the outer
  // ring remain on the actual plots after the airborne debris settles.
  const ruins=branch(root,'白帆核电站 · 废墟'),dust=new Kit(ruins,30);
  for(const [x,z] of [...towers,...domes,[gateX,135],[X(1101),119]]){
    const radius=z<100?12.4:7.5;
    dust.cyl(x,.035,z,radius,.053,0x373536,'stone');
    dust.cyl(x,.066,z,radius*.75,.017,0x29252a,'stone');
    for(let j=0;j<59;j++){
      const a=j*2.4,r=Math.sqrt((j+1)/59)*radius*1.13;
      const h=.15+.84*(1-j/59)*Math.abs(Math.sin(j*13.26));
      dust.box(x+r*Math.cos(a),h*.48,z+r*Math.sin(a),.79+1.9*Math.abs(Math.sin(j)),h,.48+j%4*.28,
        [0x443d3a,0x76706a,deep,0x554b47,0x948a80,0x404550][j%6],'stone',a,.21,-.23);
      if(j%7===0)dust.box(x+r*Math.cos(a),h+.08,z+r*Math.sin(a),2.1,.06,.091,0xf26920,'emit',a);
    }
    if(z>=100)continue;
    for(let j=0;j<28;j++){
      if(j%8===0||j%8===1)continue;
      const a=j*PI/14,r=radius*.92+.82*Math.sin(j*64.32);
      dust.box(x+r*Math.cos(a),.32,z+r*Math.sin(a),2.48,.74+j%4*.28,.94,
        j%4?0x817d76:0x863f36,'stone',PI*.5-a,.29,.17*Math.sin(a*6));
    }
  }
  dust.finish();ruins.visible=false;
  return (t,close)=>{
    const gone=district.gone();
    const inView=close(X(1130),109,420);
    const age=district.show()?.age||0;
    const sink=Math.min(1,Math.max(0,(age-1.68)/1.26));
    campus.visible=!gone&&inView;
    campus.position.y=-14*sink*sink;
    ruins.visible=(gone||age>1.93)&&inView;
    for(const {anchor,tall,sign,start} of shells){
      const p=Math.max(0,Math.min(1,(age-start)/(tall?1.24:.98)));
      const f=p*p;
      anchor.visible=inView&&!gone&&p<1;
      anchor.rotation.z=sign*f*(tall?1.35:.78);
      anchor.rotation.x=(tall?-.38:.52)*f;
      anchor.position.y=-(tall?22:23)*f*f;
    }
    if(gone)for(const o of fittings)if(!o.broken)CITYPARTS.remove(o);
    if(!campus.visible)return;
    const st=district.plant();
    const dt=Math.max(0,Math.min(.05,t-lastT));lastT=t;
    const steamRate=st.phase==='escape'?.23:st.valves.every(Boolean)?.16:.098;
    const steamBoost=st.phase==='escape'?1.35:st.valves.some(Boolean)?1.12:1;
    for(const {puff,j,idx} of mist){
      const v=(t*steamRate+j/7+.213*idx)%1;
      puff.visible=!gone&&v<.986&&age<1.43+.31*idx;
      puff.position.set(v*v*17+1.12*Math.sin(j*4+t*.46),v*21,.8*Math.cos(t*.51+j*3)+v*v*5);
      puff.scale.setScalar((.52+v*1.39)*steamBoost*Math.min(1,(1-v)*4,v*8));
    }
    for(const q of roofs)q.group.visible=Math.abs(rat.x/TILE-q.x)>q.w/2+.43||Math.abs(rat.y/TILE-q.z)>q.d/2+.61;
    for(let i=0;i<rotors.length;i++){
      const {g,baseX,scorch}=rotors[i],hit=st.rotors[i]||st.phase==='escape';
      const jam=st.rotors[i]?Math.max(0,t-st.rotorAt[i]):0;
      scorch.visible=!gone&&hit;
      if(!gone)g.rotation.z+=dt*(st.phase==='escape'?18:hit?3.65*Math.max(0,1-2.4*jam):3.65);
      g.position.x=baseX+(hit&&!gone?.022*Math.sin(t*52+i):0);
      rotorLamps[i].visible=!gone&&hit&&(t%.38<.22);
    }
    for(let i=0;i<valveRig.length;i++){
      const {intact,cut,fxGroup,openLamp,shutLamp,isHose}=valveRig[i],shut=st.valves[i];
      intact.visible=!gone&&!shut;
      cut.visible=!gone&&shut;
      if(fxGroup){
        fxGroup.visible=!gone&&shut&&(isHose||t%.42<.18);
        if(fxGroup.visible){
          if(isHose)fxGroup.scale.set(1+.095*Math.sin(t*19),1+.078*Math.sin(t*23+1),1);
          else fxGroup.rotation.set(t*17,t*13,t*11);
        }
      }
      openLamp.visible=!gone&&!shut;
      shutLamp.visible=!gone&&shut&&(t%.7<.45);
    }
    const pull=st.overridePulled?Math.min(1,Math.max(0,(t-st.overrideAt)/.18)):0;
    buttonCap.position.y=.16-.07*pull;
    const canPull=!st.overridePulled&&st.guard.away&&st.phase==='console'&&st.consoleDirty;
    lockLamp.visible=!gone&&!st.overridePulled&&!canPull;
    readyLamp.visible=!gone&&canPull&&(t%.36<.22);
    alarmLamp.visible=!gone&&st.overridePulled&&(t%.28<.16);
    const h=st.guard;
    duty.position.set(h.x/TILE,h.slipT>0?.14:.03,h.y/TILE);
    duty.rotation.set(h.slipT>0?-1.15:0,h.yaw,0,'YXZ');
    officer.update(h,dt);
    duty.visible=!gone&&age<1.4;
    const flash=st.phase==='escape'?t%.28<.16:st.alert?t%.65<.38:t%1.6<.84;
    for(const g of beacons)g.visible=!gone&&flash;
  };
}
