// Project authoring coordinates before tessellating, measuring or rasterising.
// A metre stays a metre inside vehicles, stations, buildings and the old town.
const TIDE_SITE=(()=>{
  // Grow the blocks that need space, not the mouse, the buildings or the
  // cross sections of the roads. Keep the old town, its railway portal and
  // the wharf access on their original coordinates. The full airport is a
  // rigid district, including both road decks and the shared platform wall.
  //             archive x   125   220   395    520
  //             built   x   125   467   869.5  1107
  const marina=TIDE_MARINA_FORM;
  const x=u=>u<=125?u:u<=220?125+(u-125)*3.6:
    u<=395?467+(u-220)*2.3:u<=520?869.5+(u-395)*1.9:1107+(u-520)*1.6;
  const z=v=>v<=115?v:v<=200?115+(v-115)*3.5:412.5+(v-200)*1.5;
  const unX=u=>u<=125?u:u<=467?125+(u-125)/3.6:
    u<=869.5?220+(u-467)/2.3:u<=1107?395+(u-869.5)/1.9:520+(u-1107)/1.6;
  const unZ=v=>v<=115?v:v<=412.5?115+(v-115)/3.5:200+(v-412.5)/1.5;
  const moveX=x(520)-757,moveZ=z(200)-242.5;
  const quay=(u,v)=>[u+moveX,v+moveZ];
  const project=p=>[x(p[0]),z(p[1])];
  // Macau-inspired construction. Chainage s follows the runway centreline.
  // Positive t is inland. All seawalls, threshold bars, lamps, pavement
  // markings and the map derive from this single straight survey baseline.
  const runway={a:quay(1288,421),b:quay(1062,761),width:23,numbers:['21','03']};
  const dx=runway.b[0]-runway.a[0],dz=runway.b[1]-runway.a[1];
  const length=Math.hypot(dx,dz),ux=dx/length,uz=dz/length;
  function axis(s,t=0){return [runway.a[0]+ux*s-uz*t,runway.a[1]+uz*s+ux*t];}
  function survey(u,v){
    const rx=u-runway.a[0],rz=v-runway.a[1];
    return {s:rx*ux+rz*uz,t:rz*ux-rx*uz};
  }
  // The terminal, gates and stands use a rigid metre frame. +u runs NE
  // alongside the runway, +v points from check-in towards the apron.
  const origin=axis(168,199),along=[-ux,-uz],forward=[uz,-ux];
  function world(u,v){return [origin[0]-ux*u+uz*v,origin[1]-uz*u-ux*v];}
  function local(x,z){
    const a=x-origin[0],b=z-origin[1];
    return [-ux*a-uz*b,uz*a-ux*b];
  }
  const yaw=Math.atan2(along[1],along[0]);
  const apronSurface=[[0,42],[68,42],[68,51],[98,51],[106,43],[106,8],[145,8],
    [152,15],[152,84],[141,96],[-43,96],[-43,74],[-26,57],[-4,57],[0,53]];
  // One continuous reclaimed peninsula. Long, straight seawalls soften into
  // the ferry cove at the south-west corner. No channel under the taxiways.
  const coast=[quay(1069,302),quay(1071,307),quay(1076,310),quay(1085,311),quay(1135,301),
    quay(1145,300),quay(1156,301),quay(1167,304),axis(-39,132),axis(-39,-12),axis(-29,-22),
    axis(length+29,-22),axis(length+39,-12),axis(length+39,37),axis(length+28,48),
    axis(296,48),axis(277,53),axis(260,68),axis(240,109),axis(228,137),
    quay(1015,523),quay(1006,519),quay(995,516),quay(984,515)];
  Object.assign(runway,{length,ux,uz,links:[48,202],bridges:[],apronSurface,
    parallel:[axis(0,30),axis(length,30)],apron:[axis(0,89),axis(222,89)]});
  // The last platform slab (5.18 m from track centre, 5.19 m wide)
  // ends at the departures curtain wall. Keep survey, gate, floor and map
  // on a common boundary so there is no intervening bridge or pavement.
  const stationOffset=5.18+5.19/2,stationV=18.5,stationHalf=19;
  // Local T1 survey, +u points toward the A-line, +v toward the aircraft.
  const entranceV=20.5;
  const facilities=[
    {name:'行李寄存中心',code:'LEFT LUGGAGE',u:8.5,v:-12,w:13,d:9,h:4.9,service:'locker'},
    {name:'机场巴士调度站',code:'AIRPORT BUS',u:41,v:-14,w:14,d:11,h:5.1,service:'bus'},
    {name:'空勤楼',code:'CREW CENTRE',u:57,v:-14,w:12,d:12,h:8.3,service:'crew'}
  ];
  const terminal={id:'sail-airport',name:'白帆机场 T1',x0:1020+moveX,y0:404+moveZ,w:68,d:42,
    door:1046+moveX,station:'airport',hub:'marina',floors:2,storey:4.8,
    origin,along,forward,yaw,stationOffset,stationV,stationHalf,
    entranceV,facilities,entrance:world(-.92,entranceV),sideEntrance:world(26.5,-.5),platform:world(68+stationOffset,stationV)};
  function airportZone(x,z){
    if(!airfield(x,z))return '';
    const {s,t}=survey(x,z),[u,v]=local(x,z);
    if(s>=-39&&s<=length+39&&t<22)return '白帆机场 · 21 / 03 跑道';
    if(s>=-39&&s<=length+39&&t<102)return '白帆机场 · 滑行区';
    if(u>=terminal.w&&u<terminal.w+stationOffset*2&&Math.abs(v-stationV)<stationHalf)
      return '白帆机场站 · T1';
    if(v>42&&u>=-43||u>=104&&v>0)return '白帆机场 · 停机坪';
    if(u<0&&v>=-20&&v<46)return '白帆机场 · T1 接送区';
    if(u>=0&&u<=68&&v<0&&v>=-21)return '白帆机场 · 西北服务区';
    return '白帆机场';
  }
  function airfield(u,v){
    if(u<908+moveX||v<287+moveZ||landing(u,v)||marina.district(u,v))return false;
    const [a,b]=local(u,v);
    u-=moveX;v-=moveZ;
    // 北岸接停机坪，西南角从海堤起算，避免把码头尽头切进机场。
    return (a>=-37&&a<=165&&b>=-26&&b<=110) ||
      v>=297&&u>=1110 || v>=343&&u>=987 && (u>=1088||v>354+Math.max(0,1050-u)*.43) ||
      v>=465 && u>=984;
  }
  // The following surveys are already in metres. Translate each district
  // as a unit so its buildings, berths and walkable paths remain coincident.
  const northPoint=([u,v,...data])=>[u+moveX,v,...data];
  const westPoint=([u,v])=>[u,v+moveZ];
  const yardOrigin=westPoint([331,317]);
  const yard={
    id:'south-quay',name:'南港二期工地',floors:5,storey:3.2,
    origin:yardOrigin,yaw:-Math.PI/2,
    world:(u,v)=>[yardOrigin[0]-v,yardOrigin[1]+u],
    local:(x,z)=>[z-yardOrigin[1],yardOrigin[0]-x],
    x0:-100,y0:407+moveZ,x1:-65,y1:440+moveZ,
    gate:{x:-63,z:424+moveZ},pedestrian:{x:-63,z:429+moveZ},
    approach:[[-62,424],[-29,424],[-6,410]].map(westPoint),
    frame:{x0:-96,x1:-80,z0:409+moveZ,z1:422+moveZ},tower:{x:-76.8,z:415+moveZ},
    contains(x,z,pad=0){return x>=this.x0-pad&&x<this.x1+1+pad&&z>=this.y0-pad&&z<this.y1+1+pad;},
    access(x,z){return x>=-64&&x<10&&z>=405+moveZ&&z<433+moveZ;}
  };
  const westBank=[[4,454],[-15,454],[-51,448],[-58,451],[-101,451],[-107,445],
    [-107,403],[-101,397],[-57,397],[-51,400],[9,400]].map(westPoint);
  // A low natural headland far beyond the urban shore. The relief function
  // is also sampled by the terrain mesh, paws, camera and player footing.
  const offshore={x:1814,z:77,land:136,arrival:129};
  function hillY(x,z){
    const u=x-offshore.x,v=z-offshore.z;
    const knoll=(dx,dz,w,d,h)=>h*Math.max(0,1-((u-dx)/w)**2-((v-dz)/d)**2)**2;
    return .03+knoll(-4,-2,40,43,14.8)+knoll(14,8,29,32,4.1)+knoll(-18,19,21,22,2.1);
  }
  const ports=[
    {id:'marina',name:'帆影码头',x:939+moveX,z:522+moveZ,land:505+moveZ,shore:515+moveZ,half:6},
    {id:'offshore',name:'外海',x:offshore.x,z:145,land:offshore.land,half:3.5}
  ];
  const pier=p=>[[p.x+p.half,p.land],[p.x+p.half,p.z],[p.x-p.half,p.z],[p.x-p.half,p.land]];
  const plant={
    name:'白帆核电站',gate:northPoint([1122,143]),approach:northPoint([1122,184]),
    apron:{z0:141,z1:151,width:7.2,top:.037,gateHalf:5},
    towers:[[1112,88],[1141,90]].map(northPoint),domes:[[1160,115],[1159,137]].map(northPoint),
    paths:[[[1122,145],[1122,120],[1122,107]],[[1099,120],[1143,120],[1143,143]],
      [[1100,120],[1100,140],[1122,140],[1143,140]]].map(path=>path.map(northPoint)),
    // Centre, room label, width, depth. Use the entire walkable room for play.
    rooms:[[1122,135,'值班室',12.5,7.6],[1101,119,'汽机大厅',13.6,16]].map(northPoint),
    valves:[[1150.5,115,'01 号冷却线'],[1149.8,137,'02 号冷却管']].map(northPoint),
    rotors:[[1096.35,125.03,'西侧叶轮'],[1105.55,125.03,'东侧叶轮']].map(northPoint),
    console:northPoint([1119.25,132.62,'低位超载红钮'])
  };
  const sanctuary=(u,v)=>Math.abs(u-offshore.x)<73&&v>=5&&v<=ports[1].z+1;
  const plantZone=(u,v)=>u>=1092+moveX&&u<1190+moveX&&v>=51&&v<=178;
  const landing=(u,v)=>Math.abs(u-ports[0].x)<=9&&v>=439+moveZ&&v<=ports[0].z;
  const designed=(u,v)=>sanctuary(u,v)||plantZone(u,v)||landing(u,v)||marina.district(u,v);
  // Move only the outer edge of the promenade. Distances are in projected
  // metres, so this never stretches a street, building, bridge or berth.
  function widenBank(points,width){
    const n=points.length;
    return points.map(([u,v],i)=>{
      const w=width(u,v);
      if(!w)return points[i];
      const [ax,az]=points[(i+n-1)%n],[bx,bz]=points[(i+1)%n];
      const l=Math.hypot(u-ax,v-az),r=Math.hypot(bx-u,bz-v);
      if(!l||!r)return points[i];
      const dx=(u-ax)/l+(bx-u)/r,dz=(v-az)/l+(bz-v)/r;
      const scale=w/Math.max(1.5,Math.hypot(dx,dz));
      return [u+dz*scale,v-dx*scale];
    });
  }
  function shores(lands,lakes,round=points=>points){
    for(const s of [...lands,...lakes])s.points=s.points.map(project);
    const {smooth01:fade}=CityMath;
    // Leave a continuous public strip on the fishing village and resort
    // shores. The narrower northern channel keeps the rail portals fixed.
    lands[2].points=widenBank(lands[2].points,(u,v)=>4.5+2*fade((v-850)/50));
    const edge=lands[1].points,at=edge.findIndex(p=>Math.abs(p[0]-x(715))<.01&&Math.abs(p[1]-z(236))<.01);
    const end=edge.findIndex((p,i)=>i>at && p[0]<=x(598)&&p[1]>z(338));
    if(at<0||end<0)throw Error('Missing south-eastern quay control point');
    // Trim the whole rounded old bank. Retaining its intermediate points
    // would cut back through the west end of the terminal and leave a lagoon.
    edge.splice(at+1,end-at-1,...coast,...pier({...ports[0],land:ports[0].shore}),[1247,685],[1239,682],[1234,675],[1232,662]);
    // The expanded east loop begins south of the old plant junction.
    // Ease the headland back to the pre-existing shore below its new bend.
    const start=edge.findIndex(([u,v])=>u>1072+moveX&&v>55&&v<85);
    const finish=edge.findIndex((p,i)=>i>start&&p[1]>=z(160));
    if(start<0||finish<0)throw Error('Missing Baifan headland');
    const bank=[[1094,56],[1108,56],[1133,65],[1148,75],[1172,76],
      [1186,84],[1184,113],[1178,136],[1174,149],[1158,154],[1152,166],
      [1138,175],[1136,189],[1129,201],[1116,209],[1114,222],
      [1122,247],[1129,275]].map(northPoint);
    edge.splice(start+1,finish-start-1,...round(bank,false));
    // Sweep around the east shore and return to the square harbour mouth.
    const straight=edge.findIndex(([u,v])=>Math.abs(u-x(749))<.01&&v===z(166));
    if(straight>=0)edge.splice(straight,2,...round([[1129,294],[1127,318],
      [1132,342],[1133,365],[1129,388],[1123.4,405.5]].map(northPoint),false));
    lands[1].points=widenBank(edge,u=>4.5*fade((1265-u)/54));
    const mainland=lands[0].points;
    const corner=mainland.findIndex(([u,v])=>u<16&&v<457+moveZ&&v>432+moveZ);
    const north=mainland.findIndex((p,i)=>i>corner&&p[1]<396+moveZ);
    if(corner<0||north<0)throw Error('Missing west quay');
    mainland.splice(corner,north-corner,...westBank);
    lands[0].points=widenBank(mainland,(u,v)=>{
      if(u<55&&u>0&&v<565)return 4*fade((v-z(202))/26)*fade((565-v)/26);
      if(u>=330&&v>540)return 5*fade((u-330)/64)*fade((v-540)/45);
      if(u>925&&v<23)return 3*fade((u-925)/45)*fade((23-v)/12);
      return 0;
    });
    // The first and last vertices meet the two corners of the ferry apron.
    const rim=round([[-3.5,136],[-17,139],[-26,134],[-28,124],[-44,114],[-49,100],
      [-62,97],[-65,78],[-55,66],[-54,46],[-47,38],[-31,34],[-21,20],[-3,13],
      [13,16],[12,27],[28,34],[36,49],[51,54],[54,70],[66,85],[59,97],
      [44,102],[42,119],[30,133],[19,139],[3.5,136]].map(([u,z])=>[offshore.x+u,z]),false);
    lands.push({id:'cat-island',name:'',points:rim.concat(pier(ports[1]).slice(1,-1))});
  }
  // Curbs and the last approach onto the ramp share geometry with traffic.
  function forecourt(alignment){
    return TIDE_INTERCHANGE.forecourt(alignment);
  }
  function access(street,alignment){
    TIDE_INTERCHANGE.access(street,alignment);
  }
  // The east end leaves the road bridge before landfall, while the western
  // approach bends from Lu Bay along the north shore. Keep both platforms
  // straight over the entire length of the train, with a shared R/G axis.
  function northWing(coast,alignment,nearestIndex){
    // R diverges from the highway on Baifan and joins the shared span
    // offshore. Exactly 23 m on either side of the doors is tangent track.
    const [cx,cz]=marina.stop,{x:s,z:c}=marina.facing;
    const along=d=>[cx-c*d,cz+s*d];
    const i=nearestIndex(coast,1330,521),j=nearestIndex(coast,1188,670);
    const p=coast[i],q=coast[j];
    const drive=(n,d)=>{
      const a=coast[n-1],b=coast[n+1],k=d/Math.hypot(b.x-a.x,b.z-a.z);
      return [coast[n].x+(b.x-a.x)*k,coast[n].z+(b.z-a.z)*k];
    };
    const path=alignment([p.x,p.z],[
      [...drive(i,21),...along(-46),...along(-23)],
      [...along(-16),...along(-8),cx,cz],
      [...along(8),...along(16),...along(23)],
      [...along(51),...drive(j,-35),q.x,q.z]
    ],.75);
    for(const u of path)u.y=9.55;
    return {points:coast.slice(0,i).concat(path,coast.slice(j+1)),join:q};
  }
  function southernRail(coast,alignment,nearestIndex){
    const reroute=northWing(coast,alignment,nearestIndex);
    coast=reroute.points;
    const i=nearestIndex(coast,x(533),z(412.33)),j=nearestIndex(coast,x(225.625),z(443.67));
    const a=coast[i],b=coast[j],h=z(439.9333333333),hub=x(403.75),bay=z(468);
    const path=alignment([a.x,a.z],[
      [a.x-26,a.z+25.15,x(505),h,x(461.25),h],
      [x(442.5),h,x(423.125),h,hub,h],
      [x(384.375),h,x(368.125),h,x(346.25),z(442.33)],
      [x(316.25),z(445.67),x(291.875),bay,x(266.875),bay],
      [x(258.75),bay,x(251.875),bay,x(245),bay],
      [x(236.25),bay,b.x+12,b.z+18,b.x,b.z]
    ],.8);
    path.forEach(q=>q.y=9.55);
    const points=coast.slice(0,i).concat(path,coast.slice(j+1));
    // 双岛大桥向西分岔的铁路从上层公路上方斜跨。两侧按米数缓升缓降，
    // 交叉区保持与东埠上跨段相同的轨高，不改变帆影码头及望潮街站场。
    for(const dir of [-1,1]){
      const flat=dir>0?91:30;
      let distance=0;
      for(let k=i;distance<flat+78;k+=dir){
        const p=points[k],q=points[k+dir];
        p.y=13.4-3.85*CityMath.smooth01((distance-flat)/78);
        distance+=Math.hypot(q.x-p.x,q.z-p.z);
      }
    }
    return {points,split:nearestIndex(points,hub,h),fork:a,join:reroute.join};
  }
  function airportLine(red,hub,alignment,route,station){
    // Two tangents and one constant-radius fillet. Sample the stationary
    // stretches separately so each platform lands exactly on its centre.
    const p=red.at(hub.s,-2*marina.trackOffset),a=[p.x,p.z],b=terminal.platform;
    const d=[-p.dx,-p.dz],e=forward;
    const extend=(q,v,t)=>[q[0]+t*v[0],q[1]+t*v[1]];
    const cross=(v,w)=>v[0]*w[1]-v[1]*w[0];
    const corner=extend(a,d,cross([b[0]-a[0],b[1]-a[1]],e)/cross(d,e));
    const theta=Math.atan2(cross(d,e),d[0]*e[0]+d[1]*e[1]);
    const radius=35,run=radius*Math.tan(Math.abs(theta)/2);
    const enter=extend(corner,d,-run),leave=extend(corner,e,run);
    const centre=extend(enter,[-d[1],d[0]],radius*Math.sign(theta));
    const hops=[];
    function straight(from,to){
      const n=Math.ceil(Math.hypot(to[0]-from[0],to[1]-from[1])/.75);
      for(let i=0;i<n;i++)hops.push({x:from[0]+(to[0]-from[0])*i/n,z:from[1]+(to[1]-from[1])*i/n});
    }
    straight(extend(a,d,-25),a);straight(a,enter);
    const n=Math.ceil(Math.abs(theta)*radius/.72),q=Math.atan2(enter[1]-centre[1],enter[0]-centre[0]);
    for(let i=0;i<n;i++){
      const rad=q+theta*i/n;
      hops.push({x:centre[0]+radius*Math.cos(rad),z:centre[1]+radius*Math.sin(rad)});
    }
    straight(leave,b);straight(b,extend(b,e,26));
    let dist=0;
    hops.forEach((q,i)=>{
      if(i)dist+=Math.hypot(q.x-hops[i-1].x,q.z-hops[i-1].z);
      q.chain=dist;
    });
    for(const q of hops){
      const t=Math.min(1,Math.max(0,(q.chain-45)/(dist-91)));
      q.y=13.35-(13.35-(terminal.storey-.655))*t*t*(3-2*t);
    }
    const shuttle=route('airport','机场快线','A','#779dff',hops);
    shuttle.shuttle=true;
    station(shuttle,'marina-a','帆影码头站',p.x,p.z,-1,'marina');
    station(shuttle,'airport','白帆机场站',b[0],b[1],-1);
  }
  return {x,z,unX,unZ,project,world,local,shores,coast,airfield,airportZone,terminal,runway,axis,survey,forecourt,access,airportLine,southernRail,
    marina,yard,westBank,ports,plant,offshore,hillY,sanctuary,plantZone,landing,designed,
    wetlandSite:{
      x:746,z:797.6,name:'清岬湿地公园 · 观鸟观测点',
      overlaps(x,z,r){return Math.abs(x-this.x)<2.61+r&&z>this.z-1.7-r&&z<this.z+2.4+r;}
    },
    columns:1920,rows:1024,quay,moveX,moveZ,quayShift:140+moveZ};
})();
if(typeof module!=='undefined')module.exports=TIDE_SITE;
