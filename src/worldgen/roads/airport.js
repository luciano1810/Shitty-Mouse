// The last kilometre of the airport journey. Road, vehicle path, rail
// clearances, map, bridge piers and walkable deck share the sampled centreline.
const TIDE_INTERCHANGE=(()=>{
  // Coordinates along T1 are in metres in the same frame as the two doors.
  // Keep the entire kerb on the tangent, including the ends of the footway.
  const berth={lane:-10,start:42,end:-8,door:TIDE_SITE.terminal.entranceV,walkU:-8,walkMin:-1.29,walkMax:41.31,
    postU:-4.468,posts:[1,9,16,25,33,41],pullIn:1.43};
  // One southbound spine, three staggered junctions. The airport arrivals
  // loop uses this very same carriageway from the slip road to the seafront.
  const {quay,moveX,moveZ}=TIDE_SITE;
  const landing=quay(994,365),junction=quay(994,390),entry=quay(994,438),east=quay(1041,312);
  const returnToe=quay(967,366);
  const world=(u,v)=>TIDE_SITE.world(u,v);
  function straight(u,a,b){
    return [...world(u,(2*a+b)/3),...world(u,(a+2*b)/3),...world(u,b)];
  }
  // Two quarter circles. The outer viaduct has a larger turning radius and
  // sits on the seaward side of the arrivals road so it can have its own piers.
  function turnaround(u){
    const {lane,start}=berth,v=start+1,r=(lane-u)/2,k=4/3*Math.tan(Math.PI/8)*r;
    return [straight(u,-12,v),
      [...world(u,v+k),...world(u+r-k,v+r),...world(u+r,v+r)],
      [...world(u+r+k,v+r),...world(lane,v+k),...world(lane,v)],
      straight(lane,v,start)];
  }
  function frontage(){
    const {lane,start,end,door}=berth;
    return [straight(lane,start,door),straight(lane,door,end)];
  }
  function approach(alignment){
    return alignment(landing,[[...quay(994,373),...quay(994,383),...junction],[...quay(994,406),...quay(994,422),...entry]],.8);
  }
  function forecourt(alignment){
    return alignment(entry,[
      [...quay(994,451),...world(-26,-23),...world(-26,-12)],
      ...turnaround(-26),...frontage(),
      [...world(berth.lane,-20),...quay(1013,429),...quay(1013,411)],
      [...quay(1013,397),...quay(1006,390),...junction]],.8);
  }
  function returnSlip(alignment){
    return alignment(junction,[[...quay(981,390),...quay(980,372),...returnToe]],.75);
  }
  const replaced=new Set(['sail-loop','sail-boulevard','sail-05','sail-06',
    'sail-07','sail-08','sail-09','sail-10','sail-12','sail-15','sail-16',
    'sail-l3','sail-l4','sail-l6','sail-l7']);
  function access(street,alignment){
    const road=(id,name,cls,points,width,smooth=false)=>street(id,name,cls,points,{width,world:true,smooth});
    const xy=p=>[p.x,p.z];
    const p=TIDE_SITE.project;
    const curve=(a,c)=>alignment(a,c,.86).map(xy);
    // The outer road runs around the district. The last 73 m are the
    // approach itself, not a second ring next to a taxi loop. On the quay
    // side all cross streets meet one avenue, clear of the low ramp.
    const main=road('sail-loop','白帆环岛路','arterial',[
      entry,quay(969,438),quay(937,434.5),quay(915,434.5),p([608,328]),quay(873,434.5),quay(873,403),
      quay(890,365),quay(890,330),quay(890,312),quay(890,299),quay(861,279),quay(861,268),quay(861,258),
      ...[[575,200],[588,181],[596,170],[596,152],[582,134],[589,115],[613,95],
        [641,83],[675,83],[703,99],[706,129],[697,163],[702,201] ].map(p),
      quay(1041,254),quay(1041,269),quay(1041,291),east],6.2,true);
    function atCoast(z){
      z+=moveZ;
      const hits=[];
      for(let i=1;i<main.points.length;i++){
        const a=main.points[i-1],b=main.points[i];
        if((a.z-z)*(b.z-z)>0||a.z===b.z||Math.max(a.x,b.x)>912+moveX)continue;
        hits.push(a.x+(z-a.z)*(b.x-a.x)/(b.z-a.z));
      }
      return [Math.min(...hits),z];
    }
    road('sail-boulevard','潮汐大街','arterial',[
      ...[[678,82],[686,116],[681,153],[660,179]].map(p),quay(955,248),quay(955,269),quay(955,312)],6.1,true);
    road('sail-05','剧场街','street',[atCoast(269),quay(915,269),quay(955,269),quay(997,269),quay(1041,269)],4.5);
    // Keep the entire cross-section south of the solid ramp embankments.
    road('sail-06','游艇街','street',[atCoast(312),quay(915,312),quay(955,312),quay(997,312),east],4.4);
    road('sail-07','观澜路','street',[
      ...[[615,132],[621,158],[613,187]].map(p),quay(915,247),quay(915,269),quay(915,312)],3.95,true);
    road('sail-08','帆影街','street',[
      p([660,156]),p([644,185]),quay(935,244),quay(935,269)],3.62,true);
    road('sail-16','船协路','street',[p([668,177]),quay(997,248),quay(997,269),quay(997,312)],4,true);
    road('sail-15','海洋路','street',[quay(915,312),quay(915,335),quay(915,363),quay(915,397),quay(915,434.5)],4.6);
    road('sail-l6','海角巷','local',[atCoast(335),quay(915,335)],2.82);
    road('sail-12','水手街','street',[atCoast(363),quay(915,363)],3.95);
    road('sail-10','码头街','street',[atCoast(397),quay(915,397)],4.1);
    // East shore distributor, turning into a single T at the airport slip.
    road('airlink','空港大道','arterial',curve(east,[
      [...quay(1041,318),...quay(1041,324),...quay(1041,330)],[...quay(1041,351),...quay(1027,365),...quay(1007,365)],
      [...quay(1003,365),...quay(998,365),...landing]]),6.45);
    road('air-arrive','接机路','arterial',approach(alignment).map(xy),6.45);
    road('air-curb','航站楼路','street',forecourt(alignment).map(xy),5.8);
    road('sail-09','帆厂路','street',returnSlip(alignment).map(xy),4.8);
  }
  function build(main,alignment,elevated,lanePoint,interchanges){
    // Match the asphalt beneath the two ramp toes and the arrivals loop.
    const routes=[],upper=TIDE_SITE.terminal.storey,ground=.032;
    const lane=(s,dir)=>{
      const pts=main.points;
      let i=1;
      while(i<pts.length-2 && pts[i].s<s)i++;
      const p=lanePoint(pts,i,dir);
      const a=pts[i-dir],b=pts[i+dir],dx=b.x-a.x,dz=b.z-a.z;
      const d=Math.hypot(dx,dz);
      return {xy:[p.x,p.z],move:t=>[p.x+t*dx/d,p.z+t*dz/d],y:p.y};
    };
    const ramps=[];
    function ramp(id,name,pts,h0,h1,from,to,w=3.72,lead=5,tail=5){
      const r=elevated(id,name,pts,h0,h1,{links:[from,to],width:w,lead,tail});
      r.airport=true;
      ramps.push(id);
      return r;
    }
    // Keep both northern connections south of exit 02's merge lanes.
    // On the bridge side stagger the two noses to leave room for the climb.
    const north=317,sw=lane(397,-1),ne=lane(north,-1);
    const up=ramp('fy-dep-in','帆影 · 出发层入口',alignment(sw.xy,[
      // Wrap the north wing on the east. The approach crosses under the
      // A line, never below the ticket hall or through the station core.
      [...sw.move(14),...quay(958.5,391),...quay(964,407)],
      [...quay(969.5,423),...quay(965,437),...quay(977,448)],
      [...quay(989,459),...world(-32,-29),...world(-32,-12)],
      ...turnaround(-32)],.8),sw.y,upper,main.id,'fy-dep');
    const platform=ramp('fy-dep','T1 出发层',alignment(world(berth.lane,berth.start),
      frontage(),.8),upper,upper,up.id,'fy-dep-out',6.45);
    const down=ramp('fy-dep-out','帆影 · 白帆方向',alignment(world(berth.lane,berth.end),[
      straight(berth.lane,berth.end,berth.end-2),
      [...world(berth.lane,-29),...quay(993,430),...quay(993,410)],
      [...quay(993,381),...ne.move(-26),...ne.xy]],.75),upper,ne.y,platform.id,main.id);
    // 在出发层末端分流。公交沿两幅路之间的空地回转下坡，与地面接机车同向合流。
    // 上方岔口和下方并道段保持平坡，转弯外缘给 7.5 米车的前后悬留出扫掠宽度。
    const u=berth.lane,v=-13,r=5.35,k=4/3*Math.tan(Math.PI/8)*r,inner=u-2*r;
    const link=ramp('fy-curb-link','T1 · 到达层回转',alignment(world(u,berth.end),[
      straight(u,berth.end,v),
      [...world(u,v-k),...world(u-r+k,v-r),...world(u-r,v-r)],
      [...world(u-r-k,v-r),...world(inner,v-k),...world(inner,v)],
      straight(inner,v,19),
      [...world(inner,29),...world(-26,32),...world(-26,berth.start+1)]
    ],.48),upper,ground,platform.id,'air-curb',3.72,11,11);
    link.access={exit:true,side:1,number:'06',street:'T1 到达层',group:'fy-airport'};
    for(const p of link.points){
      const t=Math.max(0,Math.min(1,(32-p.s)/8));
      p.w+=1.22*t*t*(3-2*t);
    }
    // The curb widens to two lanes before the first drop-off and narrows
    // gradually on departure, preserving both the deck and guardrail edges.
    for(const r of [up,down])for(const p of r.points){
      const t=Math.max(0,1-(r===up?r.length-p.s:p.s)/12);
      p.w+=(platform.width-p.w)*t*t*(3-2*t);
    }
    // Descend around the block between Yacht Street and the return slip.
    // The eastbound leg passes under the main deck north of its own fork.
    const a=lane(north,1),b=lane(429,1);
    const loop=alignment(a.xy,[
      [...a.move(10),...quay(962,351),...quay(945,351)],
      [...quay(934,351),...quay(927,345),...quay(927,335)],
      [...quay(927,325),...quay(934,319),...quay(945,319)],
      [...quay(974,319),...quay(994,341),...landing]],.78);
    const arr=ramp('fy-arr-in','帆影 · 到达层入口',loop,a.y,ground,main.id,'air-arrive',3.65,11,21);
    // Stay level beneath the highway, then climb west of it. Finish the
    // climb before the two bridge edges meet at the southbound merge.
    const leave=ramp('fy-arr-out','帆影 · 双岛大桥方向',alignment(returnToe,[
      [...quay(954,360),...quay(951.5,370),...quay(946.5,379)],
      [...quay(941.5,388),...quay(933,392),...quay(925,398)],
      [...quay(918,404),...b.move(-15),...b.xy]],.8),ground,b.y,'sail-09',main.id,3.65,8,21);
    for(const [r,exit] of [[arr,true],[leave,false]]){
      r.access={exit,side:1,number:'06',street:'白帆机场 T1',group:'fy-airport'};
    }
    const curb=approach(alignment).concat(forecourt(alignment).slice(1),returnSlip(alignment).slice(1));
    for(const p of curb)p.y=ground;
    interchanges.push({id:'ix-marina',number:'06',name:'帆影码头 · 机场立交',kind:'arterial-highway',
      type:'terminal',highways:[main.id],roads:['air-curb','air-arrive','airlink','sail-09'],ramps,
      x:956+moveX,z:355+moveZ,deckY:upper});
    routes.push({id:'departures',name:'双岛大桥 → 白帆机场出发',sections:[up.id,platform.id,down.id],
      points:up.points.concat(platform.points.slice(1),down.points.slice(1))});
    routes.push({id:'arrivals',name:'白帆 → 机场到达',sections:[arr.id,'air-arrive','air-curb','sail-09',leave.id],
      points:arr.points.concat(curb.slice(1),leave.points.slice(1))});
    return routes;
  }
  function connect(loops,paths,nearest){
    for(const route of paths){
      const a=route.points[0],b=route.points.at(-1);
      let best=null;
      for(const line of loops){
        if(line.airport||line.access)continue;
        const p=line.points;
        const start=nearest(p,a.x,a.z),end=nearest(p,b.x,b.z);
        const error=Math.hypot(a.x-p[start].x,a.z-p[start].z)+Math.hypot(b.x-p[end].x,b.z-p[end].z);
        const span=(end-start+p.length)%p.length;
        if(error>.65||span<10||span>300)continue;
        if(!best||best.error>error)best={error,p,start,end,line};
      }
      if(!best)throw Error('Missing airport ramp connection: '+route.id);
      const {p,start,end,line}=best;
      const rest=end<start?p.slice(end+1,start):p.slice(end+1).concat(p.slice(0,start));
      loops.push({id:'fy-'+route.id,name:route.name,airport:true,
        points:route.points.concat(rest),sections:line.sections.concat(route.sections)});
    }
  }
  return {build,connect,berth,forecourt,access,replaced};
})();
if(typeof module!=='undefined')module.exports=TIDE_INTERCHANGE;
