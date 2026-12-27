function newBayGarageLights(draw){
  for(const s of [-1,1])draw(628,-.55,241+s*2.35,29,1.16);
}

function buildNewBayRoads(k,cityPart,liner=k){
  const {routes,parked,eastMouth}=newBayRoads;
  const white=0xe8dfc8,concrete=0x918e87,asphalt=0x424950,amber=0xe9aa46;
  const box=(...v)=>k.box(...v);
  // Both faces of the liner share the very same cross-section at every
  // sample. Round the wall-to-soffit corners with a quarter-circle.
  const junction=(x,z)=>Math.abs(x-587)<2.71&&Math.abs(z-198)<2.71||
    Math.abs(x-608.6)<2.71&&Math.abs(z-241)<2.71;
  for(const [id,path] of Object.entries(routes)){
    // Join adjacent short facets on bends, preserving the actual breaks at
    // junctions. Only the enclosed sections have a luminous ceiling.
    const tracks=new Map();
    function flush(side){
      const run=tracks.get(side);
      if(!run)return;
      const {a,b}=run;
      LIGHT3.bar(liner.root,(a[0]+b[0])/2,a[1]-.065,(a[2]+b[2])/2,
        b[0]-a[0],b[2]-a[2],1.02,null,null,3.48).color=white;
      tracks.delete(side);
    }
    function track(side,a,b){
      const run=tracks.get(side);
      if(run&&(Math.hypot(a[0]-run.b[0],a[2]-run.b[2])>.01||
        Math.hypot(b[0]-a[0],b[2]-a[2])>=3.5))flush(side);
      if(tracks.has(side))run.b=b;
      else tracks.set(side,{a,b});
      const start=tracks.get(side).a;
      if(Math.hypot(b[0]-start[0],b[2]-start[2])>=3.5)flush(side);
    }
    const frames=path.map(([x,z,h],i)=>{
      const a=path[i-1]||path[i],b=path[i+1]||path[i];
      const angle=(p,q)=>Math.atan2(q[1]-p[1],q[0]-p[0]);
      const t=i?angle(a,path[i]):angle(path[i],b),u=i===path.length-1?t:angle(path[i],b);
      const theta=id==='st-n9'&&(z<=173||z>=247)?Math.PI/2:
        id==='st-n7'&&(x<=569||x>=653)||id==='st-n9'&&z===241&&x===608.6?0:Math.atan2(Math.sin(t)+Math.sin(u),Math.cos(t)+Math.cos(u));
      return {x,z,h,nx:-Math.sin(theta),nz:Math.cos(theta)};
    });
    for(let i=1;i<frames.length;i++){
      const A=frames[i-1],B=frames[i];
      if(id==='bay-park'&&A.x>=613)continue;
      if(id==='st-n9'&&A.x===608.6&&A.z===241){A.nx=-1;A.nz=0;}
      const ramp=A.h!==B.h,d=Math.hypot(A.x-B.x,A.z-B.z);
      // Only the exposed length gets rails. Keep the original sloping
      // asphalt and lane markings under the level pedestrian deck.
      const lid=ramp&&id==='st-n7'&&A.h<0?(eastMouth-A.x)/d:0;
      const at=(t,q,y)=>[A.x+(B.x-A.x)*t+q*(A.nx+(B.nx-A.nx)*t),
        A.h+(B.h-A.h)*t+y,A.z+(B.z-A.z)*t+q*(A.nz+(B.nz-A.nz)*t)];
      const span=(a,b,h,g,c,kind='stone',s=0,t=1,thick=.028)=>{
        const v=[at(s,a,h),at(t,a,h),at(t,b,g),at(s,b,g)];
        if(ramp&&a===b&&h<0&&g>h){v[2][1]=v[3][1]=t<=lid?-.13:.74;}
        const n=new THREE.Vector3().subVectors(new THREE.Vector3(...v[1]),new THREE.Vector3(...v[0]))
          .cross(new THREE.Vector3(...v[3]).sub(new THREE.Vector3(...v[0]))).normalize();
        const out=!ramp&&A.h+3.31<0?liner:k;
        out.panel(v,n.toArray(),thick,c,kind);
      };
      span(-2.73,2.73,-.062,-.062,asphalt,'stone',0,1,.124);
      if(!ramp)span(-2.78,2.78,3.36,3.36,concrete,'stone',0,1,.23);
      if(ramp){
        if(lid)box((A.x+eastMouth)/2,-.18,A.z,d*lid,.24,5.56,concrete);
        const length=d*(1-lid);
        // One level coping and safety rail above each sloped retaining wall.
        for(const side of [-1,1]){
          const [x,,z]=at((1+lid)/2,side*2.7,0),yaw=Math.atan2(A.z-B.z,B.x-A.x);
          box(x,.74,z,length+.04,.09,.23,white,'stone',yaw);
          box(x,1.03,z,length+.04,.062,.07,0x20454a,'metal',yaw);
          const n=Math.ceil(length/2.6);
          for(let j=0;j<=n;j++){
            const [px,,pz]=at(lid+(1-lid)*j/n,side*2.7,0);
            box(px,.89,pz,.07,.29,.07,0x20454a);
          }
          cityPart(x,z,length,.22,0,1.07,yaw);
        }
        const [x,,z]=at(A.h?lid:1,0,0),yaw=Math.atan2(A.z-B.z,B.x-A.x);
        box(x,.19,z,.28,1.08,5.58,concrete,'stone',yaw);
        box(x,-.32,z,.32,.08,5.54,amber,'stone',yaw);
        cityPart(x,z,.28,5.58,0,.74,yaw);
      }
      // 仍按原有采样决定交叉口边界。同一直线连续的墙、标线和拱脚只提交一次。
      const steps=Math.ceil(d/.48);
      const run=(side,write)=>{
        let first=-1;
        for(let j=0;j<=steps;j++){
          const [x,,z]=at((j+.5)/steps,0,0);
          const gap=!side?junction(x,z):
            id==='st-n7'&&Math.abs(x-587)<2.7&&Math.abs(z-198)<.1||
            id==='st-n9'&&Math.abs(x-587)<.1&&Math.abs(z-198)<2.7||
            Math.abs(x-608.6)<2.7&&z===241&&side===1||
            id==='st-n9'&&A.z>=241&&A.x===608.6&&z<243.7;
          if(j<steps&&!gap){
            if(first<0)first=j;
          }else if(first>=0){
            write(first/steps,j/steps);
            first=-1;
          }
        }
      };
      run(0,(s,t)=>span(-.043,.043,.008,.008,amber,'stone',s,t,.008));
      for(const side of [-1,1])run(side,(s,t)=>{
        const q=side*2.7;
        span(side*2.32,side*2.4,.009,.009,white,'stone',s,t,.009);
        if(lid)span(q,q,-.13,.74,concrete,'stone',0,lid,.16);
        span(q,q,-.13,ramp?.74:2.94,concrete,'stone',Math.max(s,lid),t,.16);
        span(q*.967,q*.967,.52,.68,amber,'stone',s,t);
        span(side*2.59,side*2.59,.014,.167,0x485355,'stone',s,t,.066);
        if(!ramp){
          const pt=n=>[side*(2.26+.44*Math.cos(n*Math.PI/8)),2.83+.44*Math.sin(n*Math.PI/8)];
          for(let l=0;l<4;l++){
            const [a,h]=pt(l),[b,g]=pt(l+1);
            span(a,b,h,g,concrete,'stone',s,t,.08);
          }
          span(side*1.7,side*1.83,3.19,3.19,white,'emit',s,t);
          track(side,at(s,side*1.765,3.19),at(t,side*1.765,3.19));
        }
        // 沿沉降缝分组的反光片，避开岔口、挡土墙顶部与连续腰线。
        const n=Math.floor((t-s)*d/3.35);
        for(let j=0;j<n;j++){
          const f=s+(j+.5)*(t-s)/n;
          const top=ramp?(f<lid?-.32:.68)-at(f,0,0)[1]:2.87;
          if(top>.83){
            span(side*2.607,side*2.607,.698,top,0x656961,'stone',f-.015/d,f+.015/d,.014);
          }
          span(side*2.591,side*2.591,.496,.708,0x394044,'metal',f-.136/d,f+.136/d,.024);
          span(side*2.574,side*2.574,.535,.672,side>0?0xffce66:0xfff0cd,'emit',f-.08/d,f+.08/d,.016);
        }
      });
    }
    for(const side of [-1,1])flush(side);
  }
  // A/B rows flank a six metre aisle. The two central bays on the north
  // side are reserved for the commercial lift and the marked crossing.
  const teal=0x116861;
  box(628,-3.74,241,30,.28,16,asphalt);
  box(628,-.31,241,30,.2,16,concrete);
  box(643,-1.96,241,.2,3.3,16,concrete);
  box(623.5,-3.735,232.5,5,.25,1.05,concrete);
  box(623.5,-.31,232.5,5,.2,1.1,concrete);
  for(const x of [620.9,626.1])box(x,-1.96,232.5,.2,3.4,1.1,concrete);
  newBayGarageLights((x,y,z,w,power)=>{
    box(x,y,z,w,.11,.14,white,'emit');
    LIGHT3.bar(k.root,x,y-.105,z,w,0,power,null,null,y-.105+3.6+.35).color=white;
  });
  for(const s of [-1,1]){
    const c=s<0?teal:0xaf642e;
    const wall=(x,w)=>{
      box(x,-1.95,241+s*8,w,3.32,.2,concrete);
      box(x,-2.11,241+s*7.88,w,.88,.06,c);
    };
    if(s<0){wall(617,8);wall(634.5,17);}else wall(628,30);
    box(613,-1.95,241+s*5.5,.21,3.32,5,concrete);
    box(628,-3.579,241+s*3,29,.024,.09,white);
    for(let j=0;j<11;j++){
      const x=613+j*3;
      if(s<0&&j===4)continue;
      box(x,-3.581,241+s*5.45,.094,.02,4.92,white);
      if(j===10||s<0&&j===3)continue;
      box(x+1.5,-3.463,241+s*7,1.65,.21,.16,amber);
      const n=j+1-(s<0&&j>4?2:0);
      k.sign(x+1.5,-2.04,241+s*7.82,1.9,.62,(s<0?'A':'B')+'  '+String(n).padStart(2,'0'),'',s<0?0:Math.PI,s<0?'#116861':'#995124','#ffffff');
    }
  }
  for(const [x,z,kind,paint] of parked){
    const car=RoadModels.vehicleMesh(kind,paint);
    car.position.set(x,-3.584,z);car.rotation.y=z<241?0:Math.PI;
    car.scale.setScalar(1.16);
    car.name='新湾城 B1 · '+kind;
    k.root.add(car);
  }
  for(const x of [621.25,625.75]){
    box(x,-1.96,234.8,.36,3.24,3.36,concrete);
    box(x,-2.53,236.51,.38,1.36,.12,teal);
    box(x,-3.18,237.21,.19,.82,.19,amber);
  }
  box(623.5,-3.57,234,4.06,.034,7.98,teal);
  for(let z=238.4;z<244;z+=.69)box(623.5,-3.564,z,2.74,.023,.34,white);
  k.sign(623.5,-.93,236.58,4.5,.76,'↑  商场客梯','B2   B1   1F — 5F',0,'#115851','#ffffff');
  k.sign(623.5,-1.06,232.94,4.43,.64,'P   地下停车场','',Math.PI);
  k.sign(614,-.94,241,4.28,.68,'P   新湾城    B1','',-Math.PI/2);
  k.sign(614.05,-.94,241,4.28,.68,'↑   出口   光华路','',Math.PI/2);
  k.sign(608.6,-.96,245,4.28,.68,'新湾城   P  →','',0);
}
