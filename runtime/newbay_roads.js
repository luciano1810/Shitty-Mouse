// Surveyed centre lines [east, south, elevation]. Both tunnels bypass the
// B1/B2 retail box on its north and west sides, above the deep rail tunnels.
const newBayRoads=(()=>{
  const basement={left:594,right:644,north:213,south:232,marketSouth:238,garageLeft:621,garageRight:626};
  const plaza=(x,z)=>x>=577&&x<658&&z>=187&&z<249;
  // Only the portions of these two streets between their portals went below grade.
  const replaced=(id,x,z)=>id==='st-n7'?x>=545&&x<=674:id==='st-n9'&&z>=143&&z<=268;
  const pavingAreas=[
    [577,187,658,203],[577,239,658,247],
    [577,203,585,239],[654,203,658,213.8],[654,219.2,658,239],
    [569,212.4,577,220.6],[603.2,173,611.3,187]
  ];
  function paving(x,z){
    return x>=569&&x<=658&&z>=173&&z<=247&&pavingAreas.some(([l,t,r,b])=>x>=l&&x<=r&&z>=t&&z<=b);
  }
  const walks=[
    [[578,189],[604,189],[624.5,189],[640,189],[656,189]],
    [[624.5,202],[624.5,197],[624.5,189],[624.5,185]],
    [[578,193],[578,201.8],[604,201.8],[609,200.8]],
    [[656,201.8],[635,201.8],[630,200.8],[624.5,201.8]],
    [[578,201.8],[578,211],[578,223],[578,246.25],[619.5,246.25]],
    [[619.5,239.7],[619.5,246.25],[656,246.25],[656,237],[656,222]],
    [[543,213.1],[568,213.1],[574,213.1],[578,211]],
    [[543,220.25],[571,220.25],[578,220.25],[578,223]],
    [[603.8,140],[603.8,184],[604,189]],
    [[610.5,140],[610.5,162],[611,184],[611,189]],
    [[605.22,246.25],[605.54,255],[605.96,269]],
    [[612.3,246.25],[612.6,258],[613,269]],
    [[656,201.8],[656,212.85],[674,212.85]],
    [[656,222],[658,220.1],[674,220.1]]
  ];
  const parked=[
    [614.5,235.5,'sedan','#dee4e8'],[617.5,235.5,'van','#345665'],
    [629.5,235.5,'z4','#a44334'],[632.5,235.5,'sedan','#a8b7c0'],
    [638.5,235.5,'sedan','#293541'],[641.5,235.5,'van','#e1d8c5'],
    [614.5,246.5,'van','#a6b0aa'],[620.5,246.5,'sedan','#e6e0d4'],
    [626.5,246.5,'z4','#42637e'],[629.5,246.5,'sedan','#464d54'],
    [635.5,246.5,'sedan','#b75536'],[638.5,246.5,'van','#dddede']
  ];
  // Centreline, lane offsets, mouse support and tunnel sections all use the
  // same stations. At both junctions the lanes meet on a level tangent.
  function bend(path,x,z,u,v,a,b){
    const [p,q]=path.at(-1);
    for(let i=1;i<=32;i++){
      const t=i/32,s=1-t;
      path.push([s**3*p+3*s*s*t*x+3*s*t*t*u+t**3*a,s**3*q+3*s*s*t*z+3*s*t*t*v+t**3*b,-3.6]);
    }
  }
  const east=[[545,216.5,0],[569,216.5,-3.6]];
  bend(east,576,216.5,575,198,583,198);
  east.push([587,198,-3.6],[636,198,-3.6]);
  bend(east,645,198,645,216.5,653,216.5);
  east.push([674,216.5,0]);
  const south=[[607.3,143,0],[607.3,173,-3.6]];
  bend(south,607.3,182,587,182,587,193);
  south.push([587,198,-3.6],[587,232,-3.6]);
  bend(south,587,237,591,241,596,241);
  south.push([608.6,241,-3.6],[608.6,247,-3.6],[609.4,268,0]);
  // The southern access and garage share a T junction with an east-west
  // through aisle. Route the main road around the bend at the T.
  south.splice(-3,1,[605.6,241,-3.6],[608.6,241,-3.6]);
  const routes={'st-n7':east,'st-n9':south,'bay-park':[[608.6,241,-3.6],[613,241,-3.6],[639,241,-3.6]]};
  const portals=[[545,213.8,569,219.2],[653,213.8,674,219.2],[604.6,143,610,173],[605.9,247,612.1,268]];
  const cover=[[569,212.3,653,220.7],[603,173,613,247]];
  function ramp(x,z,pad=0){
    if(x<545-pad||x>674+pad||z<143-pad||z>268+pad)return false;
    if(z>=213.8-pad&&z<=219.2+pad&&(x<=569+pad||x>=653-pad))return true;
    if(z<=173+pad)return Math.abs(x-607.3)<=2.7+pad;
    return z>=247-pad&&Math.abs(x-608.6-.8*(z-247)/21)<=2.7+pad;
  }
  function site(x,z){
    return plaza(x,z)||ramp(x,z,1.44)||
      x>=569&&x<577&&z>=212&&z<=221||x>=603&&x<=613&&z>=173&&z<187;
  }
  function noFoot(x,z){
    return ramp(x,z,.44)||x>=585&&x<654&&z>=203&&z<239;
  }
  function customers(level,x,z){
    // The B1 parking aisle and the tunnel are never shopper destinations.
    // Don't spawn a standing customer in either street threshold.
    if(level===2&&Math.abs(x-newBayTree.x)<9&&Math.abs(z-221)>15.5)return false;
    return level!==1||z<231.8;
  }
  function inDriveway(){
    return !!rat.bayTunnel || (G.inBuilding?.id==='xinwancheng'
      ? G.inBuilding.level===1&&!customers(1,rat.x/TILE,rat.y/TILE)
      : !G.inBuilding&&!G.floor&&!rat.deck&&ramp(rat.x/TILE,rat.y/TILE));
  }
  function traffic(r){
    if(!routes[r.id])return r;
    const a=routes[r.id],axis=r.id==='st-n9'?'z':'x',i=axis==='z'?1:0;
    const points=a.map(([x,z,y])=>({x,z,y}));
    return {...r,points:r.id==='bay-park'?points:[
      ...r.points.filter(p=>p[axis]<a[0][i]),...points,...r.points.filter(p=>p[axis]>a.at(-1)[i])]};
  }
  function network(roads){
    return roads.concat({id:'bay-park',name:'新湾城地下车库',class:'local',width:4.5,lanes:2,sidewalk:0}).map(traffic);
  }
  const bins=new Map();
  for(const [id,path] of Object.entries(routes))for(let i=1;i<path.length;i++){
    const [x,z,h]=path[i-1],[u,v,y]=path[i],dx=u-x,dz=v-z,d=Math.hypot(dx,dz);
    const seg={id,x,z,h,u,v,y,dx,dz,d,nx:-dz/d,nz:dx/d,ramp:y!==h};

    for(let a=Math.floor((Math.min(x,u)-4)/8);a<=Math.floor((Math.max(x,u)+4)/8);a++)
      for(let b=Math.floor((Math.min(z,v)-4)/8);b<=Math.floor((Math.max(z,v)+4)/8);b++){
        const key=a+b*1024;
        if(!bins.has(key))bins.set(key,[]);
        bins.get(key).push(seg);
      }
  }
  function project(x,z,radius=3.4){
    const list=bins.get(Math.floor(x/8)+Math.floor(z/8)*1024);
    if(!list)return null;
    let nearest=null,best=radius*radius;
    for(const s of list){
      const t=Math.min(1,Math.max(0,((x-s.x)*s.dx+(z-s.z)*s.dz)/(s.d*s.d)));
      const a=s.x+t*s.dx,b=s.z+t*s.dz,d=(x-a)**2+(z-b)**2;
      if(d>best)continue;
      best=d;nearest={x:a,z:b,y:s.h+t*(s.y-s.h),d:Math.sqrt(d),ramp:s.ramp};
    }
    return nearest;
  }
  function grade(x,z){return project(x,z)?.y??null;}
  function ground(x,z,underground=false){
    if(x<543||x>676||z<142||z>269)return null;
    if(!underground&&!ramp(x,z))return null;
    return grade(x,z);
  }
  // Do not let a ground-level pedestrian drop through a covered segment.
  function move(o,x,z,dx,dz){
    if(!o.bayTunnel&&(x<544||x>675||z<142||z>269))return false;
    if(!o.bayTunnel&&!ramp(x,z)&&!ramp(x+dx,z+dz))return false;
    let a=x+dx,b=z+dz;
    const p=project(a,b);
    if(!p){o.bayTunnel=false;return false;}
    if(!o.bayTunnel&&p.y<-.28&&!ramp(x,z)){o.x=x*TILE;o.y=z*TILE;return true;}
    if(p.y>-.001&&!ramp(a,b)){o.bayTunnel=false;return false;}
    if(p.d>2.36){a=p.x+(a-p.x)*2.36/p.d;b=p.z+(b-p.z)*2.36/p.d;}
    o.bayTunnel=true;o.x=a*TILE;o.y=b*TILE;
    return true;
  }
  function build(k){
    const white=0xe8dfc8,concrete=0x918e87,asphalt=0x424950,amber=0xe9aa46;
    const box=(...v)=>k.box(...v);
    // Both faces of the liner share the very same cross-section at every
    // sample. Round the wall-to-soffit corners with a quarter-circle.
    const junction=(x,z)=>Math.abs(x-587)<2.71&&Math.abs(z-198)<2.71||
      Math.abs(x-608.6)<2.71&&Math.abs(z-241)<2.71;
    for(const [id,path] of Object.entries(routes)){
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
        const at=(t,q,y)=>[A.x+(B.x-A.x)*t+q*(A.nx+(B.nx-A.nx)*t),
          A.h+(B.h-A.h)*t+y,A.z+(B.z-A.z)*t+q*(A.nz+(B.nz-A.nz)*t)];
        const span=(a,b,h,g,c,kind='stone',s=0,t=1,thick=.028)=>{
          const v=[at(s,a,h),at(t,a,h),at(t,b,g),at(s,b,g)];
          if(ramp&&a===b&&h<0&&g>h){v[2][1]=v[3][1]=.74;}
          const n=new THREE.Vector3().subVectors(new THREE.Vector3(...v[1]),new THREE.Vector3(...v[0]))
            .cross(new THREE.Vector3(...v[3]).sub(new THREE.Vector3(...v[0]))).normalize();
          k.panel(v,n.toArray(),thick,c,kind);
        };
        span(-2.73,2.73,-.062,-.062,asphalt,'stone',0,1,.124);
        if(!ramp)span(-2.78,2.78,3.36,3.36,concrete,'stone',0,1,.23);
        if(ramp){
          // One level coping and safety rail above each sloped retaining wall.
          for(const side of [-1,1]){
            const [x,,z]=at(.5,side*2.7,0),yaw=Math.atan2(A.z-B.z,B.x-A.x);
            box(x,.74,z,d+.04,.09,.23,white,'stone',yaw);
            box(x,1.03,z,d+.04,.062,.07,0x20454a,'metal',yaw);
            const n=Math.ceil(d/2.6);
            for(let j=0;j<=n;j++){
              const [px,,pz]=at(j/n,side*2.7,0);
              box(px,.89,pz,.07,.29,.07,0x20454a);
            }
            CONTACT3.cityPart(x,z,d,.22,0,1.07,yaw);
          }
          const [x,,z]=at(A.h?0:1,0,0),yaw=Math.atan2(A.z-B.z,B.x-A.x);
          box(x,.19,z,.28,1.08,5.58,concrete,'stone',yaw);
          box(x,-.32,z,.32,.08,5.54,amber,'stone',yaw);
          CONTACT3.cityPart(x,z,.28,5.58,0,.74,yaw);
        }
        const steps=Math.ceil(d/.48);
        for(let j=0;j<steps;j++){
          const s=j/steps,t=(j+1)/steps,m=(s+t)/2;
          const [x,,z]=at(m,0,0);
          if(!junction(x,z))span(-.043,.043,.008,.008,amber,'stone',s,t,.008);
          for(const side of [-1,1]){

            const gap=id==='st-n7'&&Math.abs(x-587)<2.7&&Math.abs(z-198)<.1||
              id==='st-n9'&&Math.abs(x-587)<.1&&Math.abs(z-198)<2.7||
              Math.abs(x-608.6)<2.7&&z===241&&side===1||
              id==='st-n9'&&A.z>=241&&A.x===608.6&&z<243.7;
            if(gap)continue;
            const q=side*2.7;
            span(side*2.32,side*2.4,.009,.009,white,'stone',s,t,.009);
            span(q,q,-.13,ramp?.74:2.94,concrete,'stone',s,t,.16);
            span(q*.967,q*.967,.52,.68,amber,'stone',s,t);
            if(!ramp){
              for(let l=0;l<4;l++){
                const pt=n=>[side*(2.26+.44*Math.cos(n*Math.PI/8)),2.83+.44*Math.sin(n*Math.PI/8)];
                const [a,h]=pt(l),[b,g]=pt(l+1);
                span(a,b,h,g,concrete,'stone',s,t,.08);
              }
              span(side*1.7,side*1.83,3.19,3.19,white,'emit',s,t);
            }
          }
        }
      }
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
    for(const s of [-1,1]){
      const c=s<0?teal:0xaf642e;
      const wall=(x,w)=>{
        box(x,-1.95,241+s*8,w,3.32,.2,concrete);
        box(x,-2.11,241+s*7.88,w,.88,.06,c);
      };
      if(s<0){wall(617,8);wall(634.5,17);}else wall(628,30);
      box(613,-1.95,241+s*5.5,.21,3.32,5,concrete);
      box(628,-.55,241+s*2.35,29,.11,.14,white,'emit');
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
      const car=A3.vehicleMesh(kind,paint);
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
  return {basement,pavingAreas,paving,walks,site,plaza,replaced,noFoot,customers,inDriveway,routes,portals,cover,grade,network,build,parked,move,ground,project,ramp};
})();
