// Surveyed centre lines [east, south, elevation]. Both tunnels bypass the
// B1/B2 retail box on its north and west sides, above the deep rail tunnels.
const newBayRoads=(()=>{
  const basement={left:594,right:644,north:213,south:232,marketSouth:238,garageLeft:621,garageRight:626,garageSouth:249};
  // 预留大屏前的集散面及通往新湾城东站的窄巷，避免街具重新占道。
  function plaza(x,z){
    if(x<577||x>=673||z<183||z>=249)return false;
    if(z<187)return x>=616&&x<630;
    if(z>=198&&z<200)return true;
    return x<(z>=221&&z<239?659:658);
  }
  // Only the portions of these two streets between their portals went below grade.
  const replaced=(id,x,z)=>id==='st-n7'?x>=545&&x<=674:id==='st-n9'&&z>=143&&z<=268;
  function underground(level,x,z){
    const {left,right,north,south,marketSouth,garageLeft,garageRight}=basement;
    if(!level)return x>=left&&x<right&&z>=north&&z<marketSouth;
    if(z<south)return x>=left&&x<right&&z>=north;
    if(z<233)return x>=garageLeft&&x<garageRight;
    return x>=613&&x<643&&z<basement.garageSouth;
  }
  // East ramp continues on the original grade under the footway. The last
  // 4.5 m of roof leave a continuous passage between the wing and parapet.
  const eastMouth=657.5,plazaY=.038;
  // 铺地外圈沿四个坡口收边，内圈直接接到商场地坪。
  const pavingRim=[
    [577,187],[603.2,187],[603.2,173],[611.3,173],[611.3,187],
    [616,187],[616,183],[630,183],[630,187],[658,187],
    [658,198],[673,198],[673,200],[658,200],
    [658,213.8],[eastMouth,213.8],[eastMouth,219.2],[658,219.2],
    [658,221],[659,221],[659,239],[658,239],[658,247],[577,247],
    [577,220.6],[569,220.6],[569,212.4],[577,212.4]
  ];
  function paving(x,z){
    if(x<569||x>673||z<173||z>247)return false;
    // Only vertical edges of this orthogonal outline cross an eastward ray.
    let odd=false;
    for(let i=0,j=pavingRim.length-1;i<pavingRim.length;j=i++){
      const [u,v]=pavingRim[i];
      if(x<u&&(v>z)!==(pavingRim[j][1]>z))odd=!odd;
    }
    return odd&&!newBayShell.inside(x,z);
  }
  // 两条横向步道分别从树池外侧、橱窗前接入门廊。东侧随外墙收放，
  // 在盖板和东侧街屋之间连续通行。坡口两侧的人行道只接入各自一侧。
  const walks=[
    // 从直播车车尾与咖啡座之间绕过，沿发布台南侧横穿广场。
    [[578.5,189],[607,189],[610.25,187.8],[614.25,187.8],[618.5,190.4],[624.5,190.4],[631,189],[656,189]],
    [[624.5,202],[624.5,198.4],[624.5,190.4],[624.5,185]],
    [[578.5,189],[578.5,199],[591,199],[603,198.6],[612,199.7],[619.5,201]],
    [[656,189],[656,199],[645,199],[637,197.85],[632,198.15],[627,199.7],[624.5,201]],
    [[578.5,199],[578.5,211],[578.5,223],[578.5,246.1],[619.5,246.1]],
    [[619.5,239.7],[619.5,246.1],[656,246.1],[656,236],[657.8,230],[657.8,224],[656,219.9],[656,199]],
    [[543,213.1],[568,213.1],[574,213.1],[578.5,211]],
    [[543,220.25],[571,220.25],[578.5,220.25],[578.5,223]],
    [[603.8,140],[603.8,184],[604,189]],
    [[610.5,140],[610.5,174],[610.25,184],[610.25,187.8]],
    [[605.22,246.1],[605.54,255],[605.96,269]],
    [[612.3,246.1],[612.6,258],[613,269]],
    [[656,199],[656,212.85],[674,212.85]],
    [[656,219.9],[658,220.1],[674,220.1]],
    [[656,199],[672.5,199]]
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
  const portals=[[545,213.8,569,219.2],[eastMouth,213.8,674,219.2],[604.6,143,610,173],[605.9,247,612.1,268]];
  const cover=[[569,212.3,eastMouth,220.7],[603,173,613,247]];
  function ramp(x,z,pad=0){
    if(x<545-pad||x>674+pad||z<143-pad||z>268+pad)return false;
    if(z>=213.8-pad&&z<=219.2+pad&&(x<=569+pad||x>=eastMouth-pad))return true;
    if(z<=173+pad)return Math.abs(x-607.3)<=2.7+pad;
    return z>=247-pad&&Math.abs(x-608.6-.8*(z-247)/21)<=2.7+pad;
  }
  function site(x,z){
    return plaza(x,z)||ramp(x,z,1.44)||
      x>=569&&x<577&&z>=212&&z<=221||x>=603&&x<=613&&z>=173&&z<187;
  }
  function noFoot(x,z){
    return ramp(x,z,.44)||newBayFrontage.inside(x,z);
  }
  function customers(level,x,z){
    // The B1 parking aisle and the tunnel are never shopper destinations.
    // Don't spawn a standing customer in either street threshold.
    if(level===2&&Math.abs(x-newBayTree.x)<9&&Math.abs(z-221)>15.5)return false;
    return level!==1||z<231.8;
  }
  function traffic(r){
    if(!routes[r.id])return r;
    const a=routes[r.id],axis=r.id==='st-n9'?'z':'x',i=axis==='z'?1:0;
    const points=a.map(([x,z,y])=>({x,z,y}));
    // 双向地道的连续反弯与 B1 共墙，按最长可完整回转的车身限制地下段。
    return {...r,tunnelLimit:4.7,points:r.id==='bay-park'?points:[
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
      best=d;nearest={id:s.id,x:a,z:b,y:s.h+t*(s.y-s.h),d:Math.sqrt(d),ramp:s.ramp&&ramp(a,b)};
    }
    return nearest;
  }
  function grade(x,z){return project(x,z)?.y??null;}
  // 仅供观察距离调度。地上的平行道路、商场楼层和高机位不按下穿道处理。
  function roadView(x,y,z){
    if(y>3.15||y< -3.7||x<541||x>678||z<139||z>272)return false;
    const route=project(x,z,3.15);
    if(!route||route.id==='bay-park'||y-route.y<-.08||y-route.y>3.15)return false;
    return route.ramp||ramp(x,z,3)||y<-.18;
  }
  function ground(x,z,underground=false){
    if(x<543||x>676||z<142||z>269)return null;
    if(!underground&&!ramp(x,z))return null;
    return grade(x,z);
  }
  return {basement,underground,eastMouth,plazaY,pavingRim,paving,walks,site,plaza,replaced,noFoot,customers,routes,portals,cover,grade,roadView,network,parked,ground,project,ramp};
})();
if(typeof module!=='undefined')module.exports=newBayRoads;
