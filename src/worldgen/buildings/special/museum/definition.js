// 博物馆街临街地契有两次退界。设计原点也是所有楼层、门和展品的测量基点。
const MuseumPlan=(()=>{
  const id='bld-civic-park-120',cx=639,cz=575.5,name='潮湾自然博物馆';
  const boundary=[[613,568],[666,568],[666,580],[649,580],[649,586],[629,586],[629,583],[613,583]];
  const absorbed=['infill-0344','infill-0554'];
  const art=[[-24.5,-5.76],[-24.79,5.91],[25.46,-5.92],[25.48,2.99]];
  const beds=[[-18,-6.11,3.17],[14,-6.11,2.98],[21.53,-5.35,1.76],[-22.93,4.63,1.96],[23.6,2.86,1.57]];
  const lamps=[[-3.33,-6.89],[2.92,-6.89],[-10.8,-6.8],[9.58,-6.84]];
  const pedestal=[632.7,569.32],button=[2.42,-2.61];
  const gates=[{id,x:638,z:571,cx:638.5,cz:570.76,nx:0,nz:-1,main:true,width:4.36,half:1.22},
    {id,x:639,z:582,cx:639,cz:583.28,nx:0,nz:1,width:3.91,half:.995}];
  const heights=[.13,4.65,8.9,13.05],ceiling=[4.36,8.61,12.76,16.374];
  const levels=['海湾大厅','白垩纪展厅','标本回廊','海岸温室'];
  const stalls=[[-20.19,-1.43,3.89,'云端花店','pine','flowers'],[-14.46,-2.04,4.32,'城市集市','sea','market'],
    [-19.76,3.96,3.2,'红砖披萨','rust','pizza'],[14.31,-2.04,4.37,'霓虹唱片','deep','music'],
    [20.31,.571,3.766,'港湾火锅','wood','food']];
  const islands=[[-5.38,1.21,3.06,2.31],[.4,-2.69,3.37,1.69],[5.32,1.01,2.51,1.95]];
  const loose=[
    [['carton',-16.87,-1.46],['bottle',-9.39,-2.55],['can',17.42,1.21],['orange',-20.63,1.38]],
    [['carton',-17.01,-4.7],['can',4.91,-2.93],['bottle',12.31,2.65]],
    [['carton',-18.77,-1.4],['bottle',13.1,-2.24],['can',17.54,1.97]],
    [['carton',-17.17,-4.35],['bucket',-7.53,-3.51],['can',9.41,1.29],['orange',-2.75,5.88]]
  ];
  // 按图稿的弧长取样。三次曲线每段 200 个弦长样本，整圈共 320 个截面。
  const curves=[];
  let length=0;
  function curve(a,b,c,d){
    function at(t){
      const u=1-t;
      return a.map((v,i)=>u*u*u*v+3*u*u*t*b[i]+3*u*t*t*c[i]+t*t*t*d[i]);
    }
    const start=length,dist=[0];
    let prev=a;
    for(let i=1;i<=200;i++){
      const q=at(i/200);
      dist.push(dist[i-1]+Math.hypot(q[0]-prev[0],q[1]-prev[1]));
      prev=q;
    }
    length+=dist[200];
    curves.push({start,end:length,dist,at});
  }
 curve([-25.4,-.2],[-25.4,-6.4],[-20.7,-7.17],[-15,-7.17])
 curve([-15,-7.17],[-3,-7.17],[5,-6.74],[15.4,-7.12])
 curve([15.4,-7.12],[22.1,-7.35],[26.36,-5.97],[26.36,-1.44])
 curve([26.36,-1.44],[26.36,3.75],[21.05,4.12],[14.07,4.12])
 curve([14.07,4.12],[2.15,4.12],[5.6,9.83],[-1.73,9.83])
 curve([-1.73,9.83],[-6.31,9.83],[-5.7,6.68],[-15.21,6.68])
 curve([-15.21,6.68],[-20.37,6.68],[-25.4,5.88],[-25.4,-.2])
  const ring=Array.from({length:320},(_,i)=>{
    const u=i*length/320,{start,dist,at}=curves.find(q=>q.end>=u);
    const t=u-start,j=Math.max(1,dist.findIndex(v=>v>=t));
    return at((j-1+(t-dist[j-1])/(dist[j]-dist[j-1]))/200);
  });
  const lobby=ring.map(([x,z])=>[x*.915,z*(z<0?.671:.815)]);
  const upper=ring.map(([x,z])=>[x*.949,z*.881]);
  const stairCuts=[-1,1].map(s=>[[11.95*s,-.73],[16.61*s,-.73],[16.61*s,1.73],[11.95*s,1.73]]);
  const liftCut=[[-11.34,.35],[-9.24,.35],[-9.24,2.61],[-11.34,2.61]];
  const voidRing=[[-8.4,-6.331],...Array.from({length:93},(_,j)=>{
    const a=Math.PI*j/92;
    return [.6-9*Math.cos(a),-.74+4*Math.sin(a)];
  }),[9.6,-6.236]];
  const outline=level=>level?upper:lobby;
  const contour=level=>outline(level).map(([x,z])=>({x:cx+x,z:cz+z}));
  function inside(poly,x,z){
    let hit=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const [u,v]=poly[i],[a,b]=poly[j];
      if((v>z)!==(b>z)&&x<u+(a-u)*(z-v)/(b-v))hit=!hit;
    }
    return hit;
  }
  function contains(l,x,z){
    return inside(outline(l),x-cx,z-cz)&&!(l===2&&inside(voidRing,x-cx,z-cz));
  }
  function inLot(x,z){return x>=613&&x<666&&z>=568&&z<(x<629?583:x<649?586:580);}
  const gap=(x,z)=>z<0?Math.abs(x+.5)<2.06:Math.abs(x)<1.7;
  const screens=[];
  function panels(level){
    if(screens[level])return screens[level];
    const points=contour(level),out=[];
    for(let j=0;j<points.length;j++){
      const a=points[j],b=points[(j+1)%points.length],dx=b.x-a.x,dz=b.z-a.z;
      const u=(a.x+b.x)/2,v=(a.z+b.z)/2;
      if(!level&&gap(u-cx,v-cz))continue;
      const nx=Math.abs(dz)>=Math.abs(dx)?Math.sign(dz):0,nz=nx?0:-Math.sign(dx);
      let x=Math.floor(u),z=Math.floor(v);
      if(!inside(outline(level),x+.5-cx,z+.5-cz)){x-=nx;z-=nz;}
      out.push({id,x,z,cx:u,cz:v,nx,nz,w:Math.hypot(dx,dz)+.022,yaw:-Math.atan2(dz,dx),lv:level,base:heights[level]});
    }
    return screens[level]=out;
  }
  function nearest(level,x,z){
    let best,d=Infinity;
    for(const p of panels(level)){
      const delta=(x-p.cx)**2+(z-p.cz)**2;
      if(delta<d){best=p;d=delta;}
    }
    return {...best};
  }
  function register(b,registerFloors){
    Object.assign(b,{museum:true,liveInterior:true,name,landmark:true,passages:[gates[1]],height:19.112,floorCount:4,
      x0:613,y0:568,w:53,d:18,x1:665,y1:585,entrance:{x:638,y:567,dir:'N'},dir:'N',
      shafts:{stairs:[38,7,5,2],elevator:[15,8,2,2],service:[9,7,5,2]}});
    b.style.signText=name;
    registerFloors(b,'special','museum');
    b.floors.forEach((floor,i)=>{
      const theme=levels[i],y=heights[i];
      Object.assign(floor,{label:(i+1)+'F',program:['lobby','observatory','office','restaurant'][i],
        theme,tenant:theme,y,height:ceiling[i]-y,liftStop:true,hours:[510,1260],work:null,
        loose:loose[i].map(([kind,x,z])=>({kind,x:cx+x,z:cz+z}))});
    });
  }
  return {id,name,cx,cz,boundary,absorbed,art,beds,lamps,pedestal,button,gates,heights,ceiling,levels,stalls,islands,
    ring,lobby,upper,stairCuts,liftCut,voidRing,outline,contour,inside,contains,inLot,gap,panels,nearest,register};
})();
if(typeof module!=='undefined')module.exports=MuseumPlan;
