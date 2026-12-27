function railNetwork({region, east, south, oldX, oldZ, bridges, projected, alignment, easeGrade, sailSpan,
  capeSpan, offsetAt, nearestIndex, islandSpine}){
  const {clamp} = CityMath;
  /* 环湾三线与机场快线独立双向运营。站序按真实里程排列，折返时不穿越城市首尾。
     望潮街上层两端分别接红绿线，下层中央线继续往青岬。 */
  var railways=[],stations=[],railStops=[],railById=new Map(),stationById=new Map();
  // 石梯街连同两侧步道在隧道顶通过。明挖段从东侧步道外缘开始，
  // 净宽沿用双线道床，两侧的挡墙和护栏都落在开口之外。
  const railCut={x0:44,x1:72,z0:106,z1:112,guard:.59,wall:.28};
  // 地面站的端面、外墙和引道与渲染共用尺寸。楼梯、站台内侧另用站内坐标。
  var railSection=Object.freeze({half:region?region.terminal.stationHalf:19,lip:.024,wall:7.77,wallWidth:.24,
    bedWidth:5.85,bedDepth:.8,fenceHeight:1.31,retainingHeight:3});
  (function transitNetwork(){
    var coast=[];
    islandSpine.forEach(function(h){
      h.points.forEach(function(p,i){
        var a=offsetAt(h.points,i,-7.65);
        a.y=9.55;
        if(h===sailSpan)a.y+=3.85*(1-easeGrade(p.s/(h.length-21)));
        if(h===capeSpan)a.y+=3.85*easeGrade(p.s/(h.length-6));
        if(!i && coast.length) return;
        coast.push(a);
      });
    });
    function route(id,name,code,color,raw){
      var pts=[],length=0;
      raw.forEach(function(v){
        var prev=pts[pts.length-1],d=prev?Math.hypot(prev.x-v.x,prev.z-v.z):0;
        if(prev && d<.05)return;
        length+=d;pts.push({x:v.x,z:v.z,y:v.y,s:length});
      });
      // 横向偏移使用连续法向，车厢、站台和行走不会在采样点横跳。
      var tangent=pts.map(function(p,i){
        var a=pts[Math.max(i-1,0)],b=pts[Math.min(i+1,pts.length-1)];
        var d=Math.hypot(b.x-a.x,b.z-a.z)||1;
        return [(b.x-a.x)/d,(b.z-a.z)/d];
      });
      function at(s,off){
        s=clamp(s,0,length);
        var a=0,b=pts.length-1;
        while(b>a+1){var i=(a+b)>>1;if(pts[i].s<=s)a=i;else b=i;}
        var p=pts[a],q=pts[b],d=q.s-p.s,t=(s-p.s)/d;
        var dx=tangent[a][0]*(1-t)+tangent[b][0]*t,dz=tangent[a][1]*(1-t)+tangent[b][1]*t;
        var mag=Math.hypot(dx,dz)||1;dx/=mag;dz/=mag;
        return {x:p.x+(q.x-p.x)*t-dz*(off||0),z:p.z+(q.z-p.z)*t+dx*(off||0),
          y:p.y+(q.y-p.y)*t,dx:dx,dz:dz,grade:(q.y-p.y)/d};
      }
      var line={id:id,number:railways.length+1,name:name,code:code,color:color,points:pts,stations:[],piers:[],length:length,drawEnd:length,at:at};
      railways.push(line);railById.set(id,line);
      return line;
    }
    function station(line,id,name,x,z,side,hubId,shared){
      if(region&&!shared&&id!=='tide'&&line.id!=='airport'){
        x=east(x);z=south(z);
        if(id==='marina')[x,z]=region.marina.stop;
        if(id==='west'||id==='market-b')x=east(155.5)-10;
        if(id==='central')x=east(290.5)-10;
        if(id==='central-b')z=south(144)-10;
        if(id==='cape')z=south(512)+8;
      }
      var p=line.points[nearestIndex(line.points,x,z)];
      var st={id:id,hubId:hubId||id,name:name,x:p.x,z:p.z,y:p.y,s:p.s,side:side,lineId:line.id,
        code:line.code+String(line.stations.length+1).padStart(2,'0'),orient:shared?-1:1,shared:!!shared,
        underground:p.y<0,lines:[],platforms:[]};
      if(!hubId){stations.push(st);stationById.set(id,st);}
      var hub=stationById.get(st.hubId);
      hub.lines.push(line.id);
      if(shared)hub.platforms.push(id);
      else{railStops.push(st);st.platforms.push(id);}
      line.stations.push(st);
      return st;
    }
    var split,southern;
    if(region){
      southern=region.southernRail(coast,alignment,nearestIndex);
      coast=southern.points;split=southern.split;
    }else{
    // 未扩建的原版街区种子沿用青岬站场；扩建版不再占用湖区南岸。
    var i0=nearestIndex(coast,east(490.5),south(460.3)),i1=nearestIndex(coast,east(312),south(516));
    var a=coast[i0],b=coast[i1],u=coast[i1+1];
    var m=Math.hypot(u.x-b.x,u.z-b.z);
    var apron=alignment([a.x,a.z],[
      [a.x-21,a.z+21*127/123,east(460),south(512),east(433),south(512)],
      [east(420),south(512),east(404),south(512),east(388),south(512)],
      [east(354),south(512),b.x-30*(u.x-b.x)/m,b.z-30*(u.z-b.z)/m,b.x,b.z]
    ],.82);
    apron.forEach(function(q){
      q.y=.26+9.29*easeGrade(Math.max((q.x-east(431))/(a.x-east(431)),(east(389)-q.x)/(east(389)-b.x)));
    });
    coast=coast.slice(0,i0).concat(apron,coast.slice(i1+1));
    split=nearestIndex(coast,east(395.5)+15,south(512));
    }
    var first=coast[0],last=coast[coast.length-1];
    var urban=projected([4.5,2],[
      [4.5,20,4.5,42,4.5,58],
      [4.5,86,8,109,34,109],
      [62,109,121,109,155,109],
      [192,109,212,144,254,144],
      [273,144,295,144,315,144],
      [364,144,oldX(first.x)-55,oldZ(first.z)+55*13.5/128,oldX(first.x),oldZ(first.z)]
    ],.88);
    var dist=0;
    urban.forEach(function(p,i){
      if(i)dist+=Math.hypot(p.x-urban[i-1].x,p.z-urban[i-1].z);
      // 西关红线走上层，绿线从街面缓升到下层，避免出站立即爬陡坡。
      p.y=-12+28.8*easeGrade((dist-100)/130,.08)-6.1*easeGrade((oldX(p.x)-187)/71)+2.7*easeGrade((oldX(p.x)-306)/68);
    });
    var red=route('red','海湾线','R','#ff6354',urban.concat(coast.slice(0,split+25)));
    // 这里是直线段。用实际洞口而非最近采样点换算里程，行走和挡墙共用同一条边。
    const portal=red.points[nearestIndex(red.points,railCut.x0,109)];
    red.portal=portal.s+railCut.x0-portal.x;
    red.cut=railCut;
    railCut.lineId=red.id;
    railCut.half=(railCut.z1-railCut.z0)/2;
    railCut.end=red.points.find(p=>p.s>=red.portal&&p.y>=.28).s;
    station(red,'old','海角站',4.5,31.5,1);
    station(red,'west','西关站',145.5,109,-1);
    station(red,'central','海湾中央站',280.5,144,-1);
    station(red,'docks','东埠港站',426,165,-1);
    station(red,'sail-west','白帆西站',595,153,-1);
    station(red,'sail','白帆站',676,218,-1);
    station(red,'marina','帆影码头站',635,311,-1);
    var terminus=station(red,region?'tide':'cape',region?'望潮街站':'青岬站',coast[split].x,coast[split].z,-1);
    red.drawEnd=terminus.s;
    var north=projected([155.5,.5],[
      [155.5,42,155.5,69,155.5,113],
      [155.5,155,153.5,183,153.5,220],
      [153.5,252,oldX(last.x)-47/112*52,oldZ(last.z)-52,oldX(last.x),oldZ(last.z)]
    ],.9);
    // 骑楼地面终点站，西关保持低位，过站后再跨越港城高架。
    north.forEach(function(p){
      // 出骑楼站后先完成抬升，让绸缎街整幅路面从箱梁下方通过。
      p.y=.26+4.54*easeGrade((p.z-41.5)/22,.10)+8.60*easeGrade((oldZ(p.z)-120)/56);
    });
    var green=route('green','南北线','G','#62dc88',north.concat(coast.slice(split-24).reverse()));
    station(green,'market','骑楼站',155.5,22,1);
    station(green,'west-g','西关站',155.5,100,1,'west');
    station(green,'banyan','榕荫里站',153.5,213,1);
    station(green,'harbor','南港站',167,308,1);
    station(green,'village','鹭湾站',region?256:238,468,1);
    green.drawEnd=station(green,region?'tide-g':'cape-g',terminus.name,terminus.x,terminus.z,1,terminus.id,true).s;
    var tunnel=projected([119,25.5],[
      [160,25.5,200,25.5,247,25.5],
      [276,25.5,290.5,41,290.5,69],
      [290.5,110,290.5,156,290.5,212],
      [290.5,242,305,254,337,254],
      [365,254,415.5,249,415.5,287],
      [415.5,333,415.5,357,411,396],
      [407,431,395.5,456,395.5,487],
      [395.5,501,395.5,516,395.5,540]
    ],.93);
    tunnel.forEach(function(p){p.y=-16.5-5.5*easeGrade((oldZ(p.z)-324)/46)+5.5*easeGrade((oldZ(p.z)-370)/44);});
    var blue=route('blue','中央线','B','#59a6ff',tunnel);
    blue.portal=blue.length;
    blue.underground=true;
    station(blue,'market-b','骑楼站',145.5,25.5,-1,'market');
    station(blue,'north','新城北站',244,25.5,1);
    station(blue,'central-b','海湾中央站',290.5,134,1,'central');
    station(blue,'mirror','镜湖站',339,254,1);
    station(blue,'bay','东湾站',415.5,302,1);
    if(region){
      station(blue,'tide-b','望潮街站',405,448,-1,'tide');
      station(blue,'cape','青岬站',395.5,520,-1);
      region.airportLine(red,stationById.get('marina'),alignment,route,station);
    }else{
      station(blue,'tide','望潮街站',407,438,-1);
      station(blue,'cape-b','青岬站',395.5,520,-1,'cape');
    }
    railways.forEach(function(line){
      var stops=line.stations;
      stops.forEach(function(st,k){
        st.terminal=k===0 || k===stops.length-1;
        st.atGrade=!st.underground && st.y<1;
      });
      // 只沿与地面站相连的低位引道展开，不影响地下线、隧道口及跨海段。
      var ranges=stops.filter(function(st){return st.atGrade;}).map(function(st){
        var pts=line.points,i=nearestIndex(pts,st.x,st.z),j=i;
        while(i>0 && pts[i].y<railSection.retainingHeight)i--;
        while(j+1<pts.length && pts[j].y<railSection.retainingHeight)j++;
        return {start:pts[i].s,end:pts[j].s};
      });
      line.byGroundStation=function(s){
        return ranges.some(function(r){return s>=r.start && s<=r.end;});
      };
    });
    // 桥梁使用自身坐标系，铁路按线路方向计算桥头里程。
    bridges.forEach(function(b){
      var line=b.id==='bridge-cape'?green:red;
      var a=b.point(0,b.railOffset);
      b.railLine=line.id;b.railStart=line.points[nearestIndex(line.points,a.x,a.z)].s;
      b.railMin=0;
      b.railMax=b.length;
      b.carriesRail=(s,margin=0)=>s>=b.railMin-margin&&s<=b.railMax+margin;
      b.railAt=s=>b.railStart+b.railDir*s;
      b.railDir=b.id==='bridge-strait'?-1:1;
      if(southern&&b.railDir===-1){
        // The last span is independent of the expressway.
        var fork=southern.fork;
        b.railMin=Math.hypot(fork.x-a.x,fork.z-a.z);
        b.railStart=line.points[nearestIndex(line.points,fork.x,fork.z)].s+b.railMin;
        b.railMax=b.railStart-line.points[nearestIndex(line.points,southern.join.x,southern.join.z)].s;
      }
    });
  })();
  var railway=railways[0];
  return {railways, stations, railStops, railById, stationById, railCut, railSection, railway};
}
if(typeof module!=='undefined')module.exports=railNetwork;
