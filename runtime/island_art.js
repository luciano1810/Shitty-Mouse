// Authored in the same metre frame as the street, shore and atlas.
// Fixed details are batched by material. Motion is limited to a few groups.
const TIDE_ISLAND_ART=(()=>{
  'use strict';
  const {Kit,branch,PI}=TIDE_KIT;
  const ink=0x173a43,sea=0x087f82,teal=0x43b0ab,pale=0xe7eee5,cream=0xffefc4,
    gold=0xffb436,red=0xea5b3c,steel=0x73868c,deep=0x273941,light=0xffe592;
  const solid=(x,z,w,d,h,yaw=0,disc=false)=>CONTACT3.cityPart(x,z,w,d,0,h,yaw,disc);
  function fixture(k,type,x,z,w,d,h,fn,angle=0){
    return CITYPARTS.group(type,o=>{
      k.object(o,fn);CITYPARTS.bounds(o,x,0,z,w,h,d);
      CONTACT3.cityPart(x,z,w,d,0,h,angle,false,o);
    },'city');
  }
  function ring(k,x,y,z,r,w,c,kind='metal',n=24){
    for(let i=0;i<n;i++){
      const a=(i+.5)*2*PI/n;
      k.box(x+Math.cos(a)*r,y,z+Math.sin(a)*r,w,.014,2*r*Math.tan(PI/n)+.018,c,kind,-a);
    }
  }
  function arch(k,x,z,w,h,text,sub,bg='#135664',collider=solid){
    for(const s of [-1,1]){
      const u=x+s*w/2;
      k.box(u,h*.5,z,.27,h,.34,ink,'metal');collider(u,z,.31,.39,h);
      k.box(u,.33,z,.56,.66,.6,0x939992,'stone');
      k.box(u,h-1.3,z,.29,.24,.36,gold,'emit');
      k.box(u,h+.15,z,.16,.17,.17,red,'emit');
    }
    k.box(x,h-.5,z,w+.52,1.12,.32,ink,'metal');
    for(const s of [-1,1])k.sign(x,h-.51,z+s*.168,w+.27,1.02,text,sub,s<0?PI:0,bg,'#fff2c8','#ffc23a');
    k.box(x,h+.08,z,w+.72,.095,.72,steel,'metal');
  }
  function road(k,points,w,c,y=.028){
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[u,v]=points[i];
      k.box((u+x)/2,y,(z+v)/2,Math.hypot(x-u,z-v)+.04,.012,w,c,'stone',Math.atan2(z-v,u-x));
      k.cyl(u,y,v,w/2,.012,c,'stone');
    }
  }
  function pier(root,p,index,paving){
    const group=branch(root,p.name+' · F'),k=new Kit(group,0);
    const x=p.x,z=p.z,len=z-p.land;
    const [boardX,boardZ]=TIDE_FERRY.place(index);
    if(index){
      // A bare timber landing on the uninhabited shore. No ticket hall,
      // street furniture, destination board or road behind the jetty.
      for(let j=0;j<28;j++)k.box(x,.11,z-(j+.5)*len/28,2*p.half,.1,len/28-.02,j%3?0x986d48:0xad845d,'wood');
      for(const side of [-1,1]){
        const u=x+side*(p.half-.26);
        k.box(u,.035,z-len/2,.24,.22,len,0x594430,'wood');
        for(let j=0;j<=3;j++){
          const v=z-.31-j*(len-.68)/3;
          k.cyl(u,.16,v,.14,1.03,0x634932,'wood');
          for(let n=0;n<3;n++)k.cyl(u,.52+n*.041,v,.152,.035,0xb69961,'matte');
          if(j)k.beam([u,.54,v],[u,.54,v+(len-.68)/3],.036,0xc0ac7b,'matte');
        }
      }
      const a=p.land-.82,b=p.land+.02;
      k.panel([[x-1.715,.01,a],[x-1.715,.14,b],[x+1.715,.14,b],[x+1.715,.01,a]],
        [0,1,0],.04,0xb39366,'wood');
      k.finish(paving);return group;
    }
    // A flush sill at the indoor boarding gates. Use the very same rise as
    // walkHeightAt, including the first 1.5 m, not a raised box over the door.
    const boarding=(a,b)=>TIDE_SITE.marina.surface(x,a)??b;
    const start=p.land+1.5,flat=z-start;
    k.box(x,.087,z-flat/2,11.98,.124,flat,ink,'metal');
    for(let i=0;i<48;i++){
      const a=p.land+len*i/48,b=p.land+len*(i+1)/48,c=i%3?0xb6885d:0xbb946d;
      const plank=(u,v)=>{
        const h=boarding(u,.16)-.014,H=boarding(v,.16)-.014;
        k.panel([[x-6,h,u],[x-6,H,v],[x+6,H,v],[x+6,h,u]],[0,1,0],.028,c,'wood');
      };
      if(a<start&&b>start){plank(a,start);plank(start,b);}
      else plank(a,b);
    }
    // A freely passable centreline, with yellow tactile edging at the lip.
    for(const s of [-1,1]){
      k.box(x+s*2.94,.16,z-flat/2,.09,.004,flat,gold,'matte');
      for(let j=0;j<3;j++){
        const a=x+s*4.05,b=j===2?p.land+2.41:z-3.8-j*4;
        k.cyl(a,.54,b,.123,.81,ink);k.cyl(a,.92,b,.17,.12,pale);
        solid(a,b,.29,.29,1);
        if(j===1){
          k.cyl(a,2,b,.055,3.3,steel);
          LIGHT3.fixture(group,a,3.28,b,1.24,8.8,true,1.28);
          k.cyl(a,3.56,b,.24,.47,light,'emit');k.cyl(a,3.85,b,.37,.13,sea);
          k.box(a,2.53,b,1.43,.78,.126,ink,'metal');
          for(const side of [-1,1])k.sign(a,2.53,b+side*.07,1.38,.73,'F  客轮','FERRY',side<0?PI:0);
        }
      }
      for(let j=0;j<2;j++){
        const a=x+s*3.96,b=z-6.67-j*4.1;
        fixture(k,'bench',a,b,.72,2.4,.88,()=>{
          k.box(a,.54,b,.62,.12,2.4,0x805337,'wood');
          k.box(a+s*.29,.78,b,.1,.44,2.4,0xb58a54,'wood');
          for(const e of [-.84,.84])k.box(a,.34,b+e,.48,.4,.1,steel,'metal');
        });
      }
      k.cyl(x+s*4.98,.37,z-.55,.23,.64,ink);
      k.cyl(x+s*4.98,.65,z-.55,.27,.14,gold);solid(x+s*4.98,z-.55,.54,.54,.71);
      k.box(x+s*3.88,.16,z-.34,3.88,.004,.34,gold,'matte');
    }
    ring(k,boardX,.155,boardZ,1.48,.15,gold,'emit');
    k.box(boardX,.16,boardZ,1.78,.004,.069,cream);
    for(const d of [-1,1])k.box(boardX+d*.25,.16,boardZ+.34,.64,.004,.095,cream,'metal',-d*.6);
    k.finish(paving);return group;
  }
  function build(){
    const root=new THREE.Group();root.name='潮湾 · 东部海岸';
    const paving=CR3.walkLayer(),campus=CR3.walkLayer();
    const docks=TIDE_SITE.ports.map((p,i)=>pier(root,p,i,paving)),ship=TIDE_FERRY_ART.build(root,TIDE_FERRY,TIDE_CAPSIZE,CL3.inView,CR3.walkLayer());
    const parts={Kit,branch,PI,ink,sea,teal,pale,cream,gold,red,steel,deep,light,fixture,ring,arch,road,campus};
    const station=TIDE_PLANT_ART(root,parts),island=TIDE_HILL_ART(root);
    function draw(eye){
      const t=G.t,b=TIDE_FERRY.boat();
      const close=(x,z,r)=>(x-eye.x)**2+(z-eye.z)**2<r*r;
      for(let i=0;i<docks.length;i++){
        const p=TIDE_SITE.ports[i];docks[i].visible=close(p.x,p.z,240);
      }
      ship(b,close(b.x,b.z,365),eye,t);
      station(t,close);island(close);
    }
    return {root,draw,paving,campus};
  }
  return {build};
})();

// The control room and turbine hall have real floor-level openings. Roofs,
// overhead frames and upper cladding cut away when the player goes inside.
function TIDE_PLANT_ART(root,p){
  const {Kit,branch,PI,ink,sea,teal,pale,cream,gold,red,steel,deep,light,ring,arch,road}=p;
  const frame={family:'city',type:'station',get broken(){return TIDE_DISTRICT.gone();}};
  const solid=(x,z,w,d,h,yaw=0,disc=false)=>CONTACT3.cityPart(x,z,w,d,0,h,yaw,disc,frame);
  const fittings=[];
  const fixture=(...args)=>fittings.push(p.fixture(...args));
  const X=x=>x+TIDE_SITE.moveX;
  // X() is for the hand-surveyed details only. Gate, paths, rooms and
  // every other point provided by TIDE_SITE already use world coordinates.
  const {gate:[gateX],towers,domes,paths,rooms,valves,rotors:rotorSpots,console:panel}=TIDE_SITE.plant;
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
      k.box(x,1.1,z,.12,2.2,.12,steel);k.box(x,.2,z,.29,.39,.29,concrete);
      if(i===n)break;
      const len=Math.hypot(dx,dz),yaw=Math.atan2(-dz,dx);
      k.box(x+dx*.5,1.08,z+dz*.5,len,1.68,.036,0x658783,'glass',yaw);
      for(const y of [.22,1.09,1.98])k.box(x+dx*.5,y,z+dz*.5,len,.065,.075,ink,'metal',yaw);
      for(const q of [.22,.42,.62,.82])k.box(x+dx*q,1.09,z+dz*q,.03,1.74,.03,steel);
      solid(x+dx*.5,z+dz*.5,len,.09,2.03,yaw);
    }
  }
  for(const q of paths)road(k,q,5.4,0x818c8d,.03);
  road(k,[[gateX,146],[gateX,141]],6.6,0x858d90,.031);
  for(let j=0;j<12;j++){
    const x=gateX-2.22+j*.42;
    k.box(x,.043,145.6,.245,.012,1.78,pale,'matte');
    k.box(x,.043,127.7,.245,.012,1.54,pale,'matte');
  }
  for(const s of [-1,1])for(let j=0;j<16;j++)
    k.box(gateX+s*2.52,.043,106.5+2.45*j,.094,.012,1.82,gold,'matte');
  for(const s of [-1,1])for(let j=0;j<16;j++)
    k.box(X(1101)+2.65*j,.045,120+s*2.4,1.85,.01,.1,cream);
  arch(k,gateX,144.4,8,4.6,'白帆核电站','BAIFAN NUCLEAR POWER STATION','#103d56',solid);
  fence([X(1093),144.4],[gateX-4,144.4]);fence([gateX+4,144.4],[X(1163),144.4]);
  fence([X(1093),98],[X(1093),144.4]);fence([X(1163),144.4],[X(1170),137]);
  fence([X(1170),137],[X(1172),100]);fence([X(1093),98],[X(1098),72]);
  for(const s of [-1,1]){
    const x=gateX+s*5;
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
      for(let n=0;n<3;n++)m.ellipse(Math.cos(n*2.1)*2.4,n*.87,Math.sin(n*2.1)*2.9,
        9.7,6.5,8.5,0xf3f9fa,'glass');
      m.finish();mist.push({puff,j,idx});
    }
    // Paired process halls behind the domes have contrasting clerestories.
    const a=idx?X(1160):X(1170),b=93;
    wall(a,b,8.4,9.5,12.2,concrete,'stone');
    k.box(a,9.58,b,8.68,.32,12.57,blue);
    for(let n=0;n<5;n++)k.box(a-3.2+n*1.6,7.53,b+6.12,1.42,1.75,.12,ink,'pane');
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
      k.box(c,.64,d,.45,.42,.54,gold);
    }
    k.at((x+u)/2,5.77,(z+v)/2,angle,()=>{
      k.box(0,-.06,0,len,.21,w+.16,deep);
      for(const f of [-1,0,1])k.beam([-len/2,.32,f*.53],[len/2,.32,f*.53],.23,f?alloy:teal);
      for(let j=0;j<=n*2;j++)k.box(j*len/(n*2)-len/2,.65,0,.094,.13,w+.21,steel);
    });
  }
  gantry([X(1098),101.4],[X(1159),101.4]);gantry([X(1148),102],[X(1148),140]);
  gantry([X(1095.8),98],[X(1095.8),135]);gantry([X(1106),127.75],[X(1148),127.75]);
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
      r.sign(x,office?3.52:5.35,z+s*(depth+.17),office?3.98:6,office?.83:1.3,
        office?'值班室':'汽机大厅','',s>0?0:PI,'#164666');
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
  for(const [idx,x] of [X(1096.35),X(1105.55)].entries()){
    wall(x,119,2.19,.68,12.72,concrete,'stone');
    for(let j=0;j<4;j++){
      const z=114.72+j*2.95;
      k.cyl(x,1.62,z,1.01,2.72,j%2?steel:teal,'metal',PI/2);
      for(const d of [-1.31,1.31])k.cyl(x,1.62,z+d,1.09,.11,pale,'metal',PI/2);
      k.box(x,2.56,z,.63,.24,.71,steel);
    }
    const g=branch(campus,'旋转叶轮',x,1.64,125.03),f=new Kit(g,0);
    for(let j=0;j<9;j++)f.box(.42*Math.cos(j*.698),.42*Math.sin(j*.698),0,.75,.18,.07,alloy,'metal',0,0,j*.698+.29);
    f.cyl(0,0,0,.2,.14,gold,'metal',PI/2);f.finish();rotors.push({g,baseX:x});
    const rl=branch(campus,'叶轮告警灯',x,2.85,125.03),rm=new Kit(rl,0);
    rm.cyl(0,0,0,.16,.28,red,'emit');rm.finish();rl.visible=false;rotorLamps.push(rl);
  }
  // Unit 01: low cooling pump cable box (chew cables).
  // Unit 02: low flexible cooling hose manifold (bite hose -> water jet).
  for(const [i,[vx,vz]] of valves.entries()){
    const h=i===0?.74:.68;
    wall(vx,vz,.82,h,1.24,steel);
    k.box(vx,h+.03,vz,.88,.07,1.3,gold);
    k.cyl(vx+1.1,.34,vz,.21,1.9,i===0?ink:teal,'metal',0,0,PI/2);
    k.cyl(vx+.56,.34,vz,.27,.1,pale,'metal',0,0,PI/2);
    k.sign(vx-.42,h*.68,vz,.98,.32,i===0?'01 冷却电箱':'02 冷却软管','',-PI/2,'#164666','#fff2c8');
    const intact=branch(campus,i===0?'冷却电缆':'冷却软管',vx-.48,0,vz),im=new Kit(intact,0);
    const cut=branch(campus,i===0?'断线端':'破管口',vx-.48,0,vz),cm=new Kit(cut,0);
    let fxGroup=null;
    if(i===0){
      // Three exposed rodent-height insulated cables looping along the west slot.
      for(const [off,col] of [[-.18,orange],[0,gold],[.18,teal]]){
        im.beam([.08,.36,off],[-.12,.29,off*.9],.038,col,'rubber');
        im.beam([-.12,.29,off*.9],[-.12,.14,off*.9],.038,col,'rubber');
        im.beam([-.12,.14,off*.9],[.08,.11,off],.038,col,'rubber');
        cm.beam([.08,.36,off],[-.09,.28,off*1.2],.036,col,'rubber');
        cm.beam([-.09,.28,off*1.2],[-.15,.08,off*1.35],.034,col,'rubber');
        cm.beam([.08,.11,off],[-.07,.06,off*.7],.034,col,'rubber');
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
      im.cyl(-.08,.26,0,.095,.92,teal,'rubber',PI/2);
      for(const s of [-1,1]){
        im.beam([.08,.26,s*.45],[-.08,.26,s*.45],.095,teal,'rubber');
        im.cyl(-.08,.26,s*.36,.115,.08,gold,'metal',PI/2);
        cm.beam([.08,.26,s*.45],[-.12,.24,s*.42],.092,teal,'rubber');
        cm.beam([-.12,.24,s*.42],[-.24,.15,s*.32],.082,teal,'rubber');
        cm.cyl(-.06,.26,s*.4,.115,.07,gold,'metal',PI/2);
      }
      fxGroup=branch(campus,'高压水柱',vx-.62,.25,vz);
      const jm=new Kit(fxGroup,0);
      for(let j=0;j<5;j++){
        const u=j/4;
        jm.ellipse(-.18-u*1.15,.08+Math.sin(u*PI)*.42-u*.22,0,.38+.18*u,.18+.09*u,.18+.11*u,
          j%2?0xd8f8ff:0x7dd6e6,'glass');
      }
      jm.cyl(-1.25,-.22,0,.62,.02,0x64b9cc,'glass');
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
  const dutyNpc=spawnNPC('guard',0,0,{seed:npcHash32('tidebay-plant-duty')});
  Object.assign(dutyNpc.look,{top:'uniform',shirt:'#215368',pants:'#182c3a',hatKind:'guardcap',
    hat:'#e8a82e',hatColor:'#e8a82e',hasUmb:false,prop:'none',pattern:'solid',phone:false,scale:1});
  dutyNpc.look.sig=npcLookKey(dutyNpc.look);
  const officer=RIGHUMAN.createHuman(dutyNpc.look);
  const duty=branch(campus,'白帆核电站 · 值班员');
  duty.add(officer.group);
  const dutyShadow=new Kit(duty,0);
  dutyShadow.ellipse(0,.008,0,.52,.009,.48,0x273441,'shadow');dutyShadow.finish();
  let lastT=0;
  for(const s of [-1,1]){
    const x=gateX+s*4;
    wall(x,132.62,2.86,.84,.78,0x566b72);
    for(let j=-1;j<=1;j++){
      const a=x+.93*j;
      k.box(a,1.32,132.58,.85,.63,.08,ink);
      k.box(a,1.35,132.63,.78,.54,.025,0x143c4e);
      for(let n=0;n<7;n++)k.box(a-.29+n*.094,1.28,132.648,.062,.09+.18*Math.abs(Math.sin(n+j)),.014,n===3?gold:teal,'emit');
      k.box(a,.89,132.89,.59,.041,.19,0xd3dbce);
    }
    fixture(k,'chair',x,133.76,.55,.51,1.12,()=>{
      k.cyl(x,.32,133.76,.081,.54,steel);k.box(x,.57,133.76,.48,.094,.46,ink);
      k.box(x,.87,133.98,.46,.56,.08,ink);
    });
    for(let i=0;i<3;i++){
      const u=x+i*.7-.69;
      fixture(k,'cabinet',u,137.9,.67,.55,1.87,()=>{
        k.box(u,.94,137.9,.67,1.88,.54,steel);
        k.box(u,.98,137.61,.61,1.76,.02,0xa6bab4);
        for(let j=0;j<3;j++)k.box(u,1.49+j*.078,137.59,.38,.022,.02,deep);
      });
    }
  }
  // The central aisle stays open. The two shifts leave logbooks, mugs
  // and desk lamps at opposite ends of the same bank of consoles.
  for(const s of [-1,1]){
    const x=gateX+s*3.38;
    k.box(x,.863,132.86,.32,.04,.24,0x2e676e,'cloth',.17*s);
    k.box(x,.89,132.86,.29,.021,.21,cream,'matte',.17*s);
    k.cyl(x+s*.27,.96,132.88,.082,.21,s>0?pale:orange,'gloss');
    k.cyl(x+s*.27,1.066,132.88,.069,.003,0x5c4030,'matte');
    k.cyl(gateX+s*5.19,.913,132.88,.13,.088,ink);
    k.beam([gateX+s*5.19,.94,132.88],[gateX+s*5.19,1.75,132.68],.029,alloy);
    k.beam([gateX+s*5.19,1.75,132.68],[gateX+s*4.76,1.88,132.93],.029,alloy);
    k.cyl(gateX+s*4.76,1.81,132.93,.16,.15,blue,'metal',0,0,.49);
    k.cyl(gateX+s*4.76,1.73,132.93,.14,.021,light,'emit');
    LIGHT3.fixture(campus,gateX+s*4.76,1.68,132.93,.52,2.25,false,.98);
  }
  // Mechanical service yard with painted curbs and night lights.
  for(const [x,z] of [[X(1100),134],[X(1104),134],[X(1108),134],[X(1135),110],[X(1139),110],[X(1133),135]]){
    fixture(k,'crate',x,z,2.75,2.26,1.64,()=>{
      k.box(x,.84,z,2.73,1.6,2.24,steel);
      for(let j=-4;j<=4;j++)k.box(x+.28*j,.87,z+1.134,.143,1.15,.046,ink);
      k.box(x,1.68,z,2.88,.13,2.31,pale);
      for(const s of [-1,1])k.cyl(x+s*.62,1.76,z,.43,.071,deep);
    });
  }
  for(const [x,z] of [[X(1115),142],[X(1129),142],[X(1113),125],[X(1132),125],[X(1116),106],[X(1130),106],[X(1145),133]]){
    k.cyl(x,3,z,.1,6,steel);solid(x,z,.24,.24,6);
    k.box(x,5.97,z,2.26,.07,.14,ink);
    for(const s of [-1,1]){
      k.box(x+s*.91,5.9,z,.64,.13,.39,light,'emit');
      LIGHT3.fixture(campus,x+s*.91,5.77,z,1.85,12,true,1.06);
    }
    const g=branch(campus,'厂区灯',x,6.25,z),m=new Kit(g,0);
    m.cyl(0,0,0,.09,.21,red,'emit');m.finish();beacons.push(g);
  }
  k.finish(p.campus,.002,.13);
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
    const gone=TIDE_DISTRICT.gone();
    const inView=close(X(1130),109,420);
    const age=TIDE_DISTRICT.show()?.age||0;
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
    const st=TIDE_DISTRICT.plant();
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
      const {g,baseX}=rotors[i],hit=st.rotors[i]||st.phase==='escape';
      g.rotation.z=gone?0:t*(st.phase==='escape'?18:hit?13:3.65);
      g.position.x=baseX+(hit&&!gone?.055*Math.sin(t*52+i):0);
      rotorLamps[i].visible=!gone&&hit&&(t%.38<.22);
    }
    for(let i=0;i<valveRig.length;i++){
      const {intact,cut,fxGroup,openLamp,shutLamp,isHose}=valveRig[i],shut=st.valves[i];
      intact.visible=!gone&&!shut;
      cut.visible=!gone&&shut;
      if(fxGroup){
        fxGroup.visible=!gone&&shut&&(isHose||t%.42<.18);
        if(fxGroup.visible){
          if(isHose)fxGroup.scale.set(1+.12*Math.sin(t*19),1+.16*Math.sin(t*23+1),1+.1*Math.cos(t*17));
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
    dutyNpc.state=h.phase==='panic'?'panic':h.slipT>0?'slip':h.phase==='repair'?'watch':h.speed>.15?'walk':'idle';
    dutyNpc.vx=h.speed*TILE;dutyNpc.vy=0;dutyNpc.lookDown=h.lookDown;
    duty.position.set(h.x,h.slipT>0?.14:.03,h.z);
    duty.rotation.set(h.slipT>0?-1.15:0,h.yaw,0,'YXZ');
    officer.update(dutyNpc,dt);
    duty.visible=!gone&&age<1.4;
    const flash=st.phase==='escape'?t%.28<.16:st.alert?t%.65<.38:t%1.6<.84;
    for(const g of beacons)g.visible=!gone&&flash;
  };
}

// A wind-swept beach and an irregular grassy rise. The same elevation
// function places the terrain, trees, cats and the player on the slope.
function TIDE_HILL_ART(root){
  const {Kit,branch,PI}=TIDE_KIT;
  const {offshore:hub,hillY}=TIDE_SITE;
  const island=branch(root,'外海'),k=new Kit(island,32);
  const rand=i=>{const v=Math.sin(912.617*i+63.274)*17824;return v-Math.floor(v);};
  const rim=CITY3D.landforms.find(l=>l.id==='cat-island').points.slice(0,-2);
  function beach(size,y,color){
    const shape=new THREE.Shape(rim.map(([x,z])=>new THREE.Vector2(hub.x+(x-hub.x)*size,-hub.z-(z-hub.z)*size)));
    const geo=new THREE.ShapeGeometry(shape);
    geo.rotateX(-PI/2);k.piece(geo,new THREE.Matrix4().makeTranslation(0,y,0),color);
  }
  // One sloping section from the grass through the swash zone to the sea
  // bed. Close the sand underneath the first plank of the jetty.
  beach(.905,.026,0x7ba950);
  function strand(inner,outer,color){
    const positions=[],faces=[];
    for(let i=0;i<=rim.length;i++){
      const p=rim[i%rim.length],x=p[0]-hub.x,z=p[1]-hub.z;
      for(const [scale,y] of [inner,outer])
        positions.push(hub.x+x*scale,y,hub.z+z*scale);
      if(i){const j=2*i;faces.push(j-2,j,j-1,j-1,j,j+1);}
    }
    const strip=new THREE.BufferGeometry();
    strip.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    strip.setIndex(faces);strip.computeVertexNormals();
    k.piece(strip,new THREE.Matrix4(),color);
  }
  const grass=[.905,.026],dry=[.972,.031],wet=[1,.015];
  strand(grass,dry,0xe1c994);
  strand(dry,wet,0xc7a570);
  strand(wet,[1.04,-.14],0x998469);
  const range=47,n=range*2+1,pts=[],indices=[],colors=[];
  const high=new THREE.Color(0x879c3f).convertSRGBToLinear(),low=new THREE.Color(0x7ba950).convertSRGBToLinear();
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=hub.x+i-range,z=hub.z+j-range;
    const y=hillY(x,z);
    pts.push(x,y,z);
    const mix=Math.max(0,Math.min(1,(y-.03)/12));
    const col=low.clone().lerp(high,mix).multiplyScalar(1+Math.min(1,(y-.03)*2)*(-.07+.07*Math.sin(x*.54+z*.23)+.065*rand(i+n*j)));
    colors.push(col.r,col.g,col.b);
    if(!i||!j)continue;
    const v=i+n*j;
    if([v,v-1,v-n,v-n-1].some(u=>pts[3*u+1]>.03001))indices.push(v-n-1,v-1,v,v-n-1,v,v-n);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  k.piece(geo,new THREE.Matrix4(),0xffffff);
  const stone=new THREE.DodecahedronGeometry(.5,0);
  const rocks=[0x646f6a,0x888773,0x939589,0xa99a7e];
  function boulder(x,y,z,w,h,d,i){
    const m=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(.15,rand(i)*PI,.3*rand(i+8)));
    m.scale(new THREE.Vector3(w,h,d)).setPosition(x,y,z);
    k.piece(stone,m,rocks[i%4]);
  }
  function pine(x,y,z,h,i){
    const lean=rand(i)*.83;
    const trunk=0x634637;
    k.beam([x,y-.6,z],[x+lean,y+h*.77,z+.19],h*.037,trunk,'wood');
    for(let a=0;a<4;a++){
      const dir=a*2.39+i,r=a===3?.05:h*(.15-.018*a);
      const u=x+lean+Math.sin(dir)*r,v=z+Math.cos(dir)*r;
      const tip=y+h*(.55+.108*a);
      k.beam([x+lean*.68,tip-.17*h,z],[u,tip,v],.015*h,trunk,'wood');
      const color=[0x21584b,0x2e6a52,0x327b59,0x539056][a];
      k.ellipse(u,tip,v,h*.54,h*.29,h*.47,color,'matte',dir);
      k.ellipse(u+.043*h,tip+h*.066,v-.01*h,h*.42,h*.23,h*.34,color,'matte',dir);
    }
  }
  // Avoid the open patch between the foot of the hill and the timber pier.
  for(let i=1;i<=485;i++){
    const x=hub.x-65+rand(i*7)*131,z=12+rand(i*7+1)*127;
    const u=x-hub.x;
    if(CITY3D.landAt(x,z)?.id!=='cat-island'||Math.abs(u)<4.3&&z>132)continue;
    const d=CITY3D.shoreDistance[Math.floor(z)*CITY3D.COLS+Math.floor(x)],y=hillY(x,z);
    const v=rand(i*7+2);
    if(d<5){
      if(z<128||Math.abs(u)>14)boulder(x,y-.12,z,1+v*3,.63+v*2.1,1.7+v*1.6,i);
      continue;
    }
    if(z>106&&Math.abs(u)<17)continue;
    if(i%5===0 && d>7){
      pine(x,y,z,3.1+v*4.5,i);
    }else if(i%3===1){
      const w=(y>4?3.25:1.42)*(1+v);
      boulder(x,y,z,w,w*(.5+.54*rand(i*7+4)),w*1.18,i);
      boulder(x+w*.38,y-.25,z+w*.35,.74*w,w*.55,.81*w,i+1);
    }else{
      for(let j=0;j<3;j++){
        const a=x+.55*Math.sin(j*2),b=z+.56*Math.cos(j*2),scale=.74+v;
        k.ellipse(a,hillY(a,b)+.18,b,1.2*scale,.88*scale,1.13*scale,[0x54883f,0x74a643,0x395f39][j],'matte');
      }
    }
  }
  for(let i=0;i<395;i++){
    const x=hub.x-32+rand(i*11+8)*64,z=98+rand(i*11+2)*38;
    if(CITY3D.landAt(x,z)?.id!=='cat-island'||Math.abs(x-hub.x)<3&&z>125)continue;
    const y=hillY(x,z),beachEdge=z>129||Math.abs(x-hub.x)>23;
    if(beachEdge){
      boulder(x,y+.02,z,.15+rand(i)*.32,.11,.24,i);
      continue;
    }
    const h=(.24+.55*rand(i+12))*(z<117||Math.abs(x-hub.x)>11?1:.4);
    for(let j=0;j<5;j++){
      const a=j*2.37+i*.71;
      const u=Math.sin(a)*h*.5,v=Math.cos(a)*h*.4;
      const tip=[x+u+.13*h,y+h*(.73+.32*rand(i+j)),z+v];
      k.panel([[x+u*.35-.04,y-.06,z+v*.35],tip,[x+u*.35+.047,y-.04,z+v*.35]],[0,0,1],.012,
        j%3===0?0xadc851:0x568e35,'matte');
      if(j===2&&i%5===0)k.ellipse(tip[0],tip[1],tip[2],.13,.095,.13,i%2?0xf7b836:0xfff3ca);
    }
  }
  k.finish();
  return close=>{island.visible=close(hub.x,hub.z,427);};
}
