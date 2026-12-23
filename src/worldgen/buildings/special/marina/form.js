// The base and terrace have the same quay edge. Upper offices retreat toward
// the city, leaving the broadest balcony at the airport end. Local metres.
// Clockwise when north is up. One outline drives infill, walls, map and doors.
const TIDE_MARINA_FORM=(()=>{
  'use strict';
  function hull(start,arcs){
    const points=[start];
    for(const cmd of arcs){
      if(cmd.length===2){points.push(cmd);continue;}
      const [ax,az]=points.at(-1),[bx,bz,cx,cz,dx,dz,n]=cmd;
      for(let i=1;i<=n;i++){
        const t=i/n,v=1-t;
        points.push([ax*v**3+3*v*v*t*bx+3*v*t*t*cx+dx*t**3,
          az*v**3+3*v*v*t*bz+3*v*t*t*cz+dz*t**3]);
      }
    }
    points.pop();
    return points;
  }
  const base=hull([10,0],[[64,0],[70,0,75,3.5,75,8,8],[75,31],
    [75,37.25,61,39,51,39,11],[24,39],[9,39,0,35,0,31,10],
    [0,6],[0,1.5,3,0,10,0,7]]);
  const office=hull([14,5],[[55,5],[59,5,61,7.5,61,10,7],[61,27],
    [61,31.6,56,33,49,33,8],[17,33],[11,33,8,31,8,28,8],
    [8,10],[8,6.5,11,5,14,5,7]]);
  const contour=level=>level<3?base:office;
  // 站厅不是连接两栋楼的走廊。双线梯井、商铺和街面大厅共用裙楼北翼。
  // 按真实世界坐标出图，外廓东侧绕开 T1 车道，南侧整段与商场共墙。
  const wing=[[1281.6,609.6],[1304,609.6],[1307.5,610.1],[1310.8,611.7],[1313.1,614.2],
    [1314.4,617.5],[1315,621.2],[1315,636],[1276.25,636],[1276.25,615.6],
    [1276.65,613.4],[1277.77,611.51],[1279.46,610.18]];
  const streetX=1295,streetZ=609.6,shaft={x:1286.3,z:612.4},facing={x:.8,z:.6},trackOffset=10.2;
  const stop=[shaft.x-trackOffset*facing.x,shaft.z-trackOffset*facing.z];
  const outline=wing.slice(9).concat(wing.slice(0,8),base.slice(1).map(([x,z])=>[x+1252,z+636]),[[1262,636],wing[8]]);
  const inWing=(x,z,margin=0)=>x>=1276.25+margin&&x<=1315-margin&&z>=streetZ+margin&&z<=636-margin&&contains(wing,x,z,margin);
  const inside=(level,x,z,margin=0)=>contains(contour(level),x,z,margin);
  function contains(pts,x,z,margin){
    let a=pts.at(-1);
    for(const b of pts){
      const u=b[0]-a[0],v=b[1]-a[1];
      if(u*(z-a[1])-v*(x-a[0])<margin*Math.hypot(u,v)-1e-7)return false;
      a=b;
    }
    return true;
  }
  const area=level=>measure(contour(level));
  function measure(path){
    let a=0,last=path.at(-1);
    for(const p of path){a+=last[0]*p[1]-last[1]*p[0];last=p;}
    return a*.5;
  }
  // Track-facing winter garden. Its glazed diagonal is outside the A-line
  // train envelope. The south side opens out on to the public 4F terrace.
  const garden=[[1310.75,613.25],[1312.35,614.89],[1313.89,618.14],[1314.65,621.46],
    [1314.65,636],[1293.15,636]];
  const gardenGate=[1301,1308];
  const gardenHull=base.slice(0,1).concat(garden.slice(-1).concat(garden.slice(0,5)).map(([x,z])=>[x-1252,z-636]),base.slice(1));
  const inGarden=(x,z,margin=0)=>contains(garden,x,z,margin);
  const roofLine=[[-19.45,22.29],[-17.1,21.46],[-14,20.75],[-11,20.38],[-8,20.59],
    [-5,21.24],[-2,22.38],[0,23.18],[2.9,23.65],[6.5,23.82],[10.3,23.61],
    [13.7,23.53],[16.9,23.69],[19.68,24.13]];
  const eave=a=>20.19+1.41*(1-(a/20)**2)+.48*Math.cos(.355*a);
  const trackWorld=(a,b)=>[shaft.x+facing.x*a-facing.z*b,shaft.z+facing.z*a+facing.x*b];
  const transitHull=roofLine.map(([a])=>trackWorld(a,-eave(a))).concat(
    roofLine.slice().reverse().map(([a])=>trackWorld(a,eave(a))));
  const gates=[
    {level:0,x:37.5,z:0,width:6,role:'main',inside:true,side:'N'},
    {level:0,x:37.5,z:39,width:4.2,role:'pier',side:'S'},
    {level:2,x:37.5,z:0,width:6,role:'bridge',inside:true,side:'N'},
    {level:3,x:37.5,z:5,width:3,role:'terrace',side:'N'},
    {level:3,x:37.5,z:33,width:3,role:'terrace',side:'S'},
    {level:3,x:8,z:18.5,width:3,role:'terrace',side:'W'},
    {level:3,x:61,z:18.5,width:3,role:'terrace',side:'E'}
  ];
  // Trapezoids in world space. Each span has a constant cross slope of
  // zero. The last two sloping slabs approach the ferry counter from either
  // side, so they are expressed with x as the run instead of z.
  const paving=[];
  function path(nodes,across=false,shade=false){
    for(let i=1;i<nodes.length;i++){
      const [s,a,b,h]=nodes[i-1],[t,c,d,k]=nodes[i];
      const vertex=(u,v,y)=>across?[u,y,v]:[v,y,u];
      paving.push({s,t,a,b,c,d,h,k,across,shade,
        corners:[vertex(s,a,h),vertex(t,c,k),vertex(t,d,k),vertex(s,b,h)]});
    }
  }
  function strip(x0,x1,z0,z1,h=.065,k=h,shade=false){
    path([[z0,x0,x1,h],[z1,x0,x1,k]],false,shade);
  }
  // Only the north street exit crosses the ring road. The two trains and
  // ferry are on the same side of it. No crossing is required for a transfer.
  strip(streetX-3,streetX+3,598,600.9,.065,.058);
  strip(1276,1315,609.46,610,.056,.065);
  strip(1276,1315,610,635);
  strip(1276,1315,635,636,.065,.016);
  // The boarding deck begins at the south door itself. The deck supplies
  // the centre boards, these stone shoulders carry the two waterfront paths.
  for(const [a,b] of [[1277,1283],[1295,1301]]){
    strip(a,b,675,676.5,.016,.16,true);
    strip(a,b,676.5,685,.16);
  }
  strip(1246,1250,609.45,610,.056,.065);
  strip(1246,1250,610,681.5);
  strip(1329,1333,630.8,681.5);
  strip(1315,1329,630.8,634.8);
  strip(1315,1316,610,630.8);
  strip(1316,1320,610,634.8);
  strip(1250,1275,677.5,681.5);
  strip(1303,1329,677.5,681.5);
  path([[1275,677.5,681.5,.065],[1277,677.5,681.5,.16]],true,true);
  path([[1301,677.5,681.5,.16],[1303,677.5,681.5,.065]],true,true);
  return {id:'marina-tod',name:'帆影汇',x0:1252,y0:636,w:75,d:39,floors:5,axis:1289.5,aisleOffset:1.24,storey:3.2,
    contour,inside,area,gates,paving,wing,inWing,outline,streetX,streetZ,shaft,facing,trackOffset,stop,
    wingArea:measure(wing),garden,gardenGate,gardenHull,inGarden,gardenArea:measure(garden),
    gardenStops:[[1304.5,632,'温室入口'],[1307.5,628,'列车花园'],[1310,620,'观车台']],
    roofLine,eave,trackWorld,transitHull,
    // Storefront service lanes and two independent outside walks survive
    // even when the indoor passage is closed. Keep the western store clear.
    district(x,z){
      return x>=1243&&x<1336&&z>=635&&z<=685 ||
        x>=1245&&x<1252&&z>=609&&z<635||
        x>=1276&&x<1320&&z>=609&&z<635||
        x>=1320&&x<1335&&z>=630&&z<635||
        Math.abs(x-streetX)<4&&z>=598&&z<609;
    },
    passage(x,z){
      if(z<597||z>637)return false;
      return z>=609&&(Math.abs(x-1248)<2.4||x>=1275.6&&x<=1315.5||
        z>=630.5&&z<635&&x>1315&&x<=1334||x>1315&&x<=1320)||
        Math.abs(x-streetX)<3.65;
    },
    // Surface heights at the glass thresholds meet the actual indoor floor.
    surface(x,z){
      if(z<598||z>685||x<1246||x>1333)return null;
      if(x>=1283&&x<=1295&&z>=675)return .016+.144*Math.min(1,(z-675)/1.5);
      for(const q of paving){
        const u=q.across?x:z,v=q.across?z:x;
        if(u<q.s||u>q.t)continue;
        const f=(u-q.s)/(q.t-q.s);
        if(v>=q.a+(q.c-q.a)*f&&v<=q.b+(q.d-q.b)*f)return q.h+(q.k-q.h)*f;
      }
      return null;
    }
  };
})();
if(typeof module!=='undefined')module.exports=TIDE_MARINA_FORM;
