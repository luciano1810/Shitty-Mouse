function stationApproachesPlan({region, COLS, inLegacy, isNew, landforms, landGrid, bridgeGrid, reserved, indexAt, landAt,
  fringe, highways, railways, stations, railStops, railById, stationById, bankMask,
  roadMask, sideMask, structureMask, shoreDistance}){
  /* 换乘站只占一个街口。沿各自轨道把共用梯井投影到站厅边缘，
     每一层的楼梯、候车区和换乘通道仍保持独立的方向。 */
  function projectStop(st,p){
    var l=railById.get(st.lineId),u=0;
    for(var k=0;k<3;k++){
      var q=l.at(st.s+u);u+=(p.x-q.x)*q.dx+(p.z-q.z)*q.dz;
    }
    var q=l.at(st.s+u);
    return {u:u,v:(p.z-q.z)*q.dx-(p.x-q.x)*q.dz};
  }
  // 站口与整座城市共用同一套坐标。a 朝街，b 朝楼梯，0,0 在电梯中心。
  // 街面、换乘层和各站厅使用一部贯通直梯及一座双跑楼梯。
  var stationCuts=[];
  if(region)for(const [l,t,r,b] of newBayRoads.portals)
    stationCuts.push({hub:'xinwancheng',island:landforms.indexOf(landAt(l,t)),points:t===247?[[l,t],[r-.8,t],[r,b],[l+.8,b]]:[[l,t],[r,t],[r,b],[l,b]]});
  // 地下练球馆仅在客梯和楼梯穿过街面。地形与海面共用这两个实际井口。
  if(region)for(const [l,t,r,b] of [JinghuForm.lift,JinghuForm.stairs])
    stationCuts.push({hub:JinghuSite.stadium,island:landforms.indexOf(landAt((l+r)/2,(t+b)/2)),points:[[l,t],[r,t],[r,b],[l,b]]});
  function entryPoint(hub,a,b){
    var f=hub.facing,k=b*hub.stairSide;
    return {x:hub.shaft.x+a*f.x-k*f.z,z:hub.shaft.z+a*f.z+k*f.x};
  }
  function entryLocal(hub,x,z){
    var f=hub.facing,u=x-hub.shaft.x,v=z-hub.shaft.z;
    return {a:u*f.x+v*f.z,b:(v*f.x-u*f.z)*hub.stairSide};
  }
  // 站口正面和转弯平台留给进出站的人。仅用于街面人流选点、寻路，不增加玩家碰撞。
  var stationApproaches=new Set();
  function stationApproachAt(x,z){
    return stationApproaches.has(Math.floor(z)*COLS+Math.floor(x));
  }
  function makeAccess(hub,levels){
    var floors=levels.map(function(st){
      st.hallHeight=st.y+5.55;
      var l=railById.get(st.lineId),q=l.at(st.s+st.exitOffset,st.side*6.74);
      st.door=entryLocal(hub,q.x,q.z);
      st.rearDoor=st.door.a< -1.4;
      return {id:st.id,y:st.hallHeight};
    });
    floors.push({id:'street',y:.13});
    finishAccess(hub,floors);
  }
  function finishAccess(hub,floors){
    const e=hub.entrance;
    floors.sort(function(a,b){return a.y-b.y;});
    var landings=[floors[0]];
    for(var j=1;j<floors.length;j++){
      var a=floors[j-1],b=floors[j],n=Math.ceil((b.y-a.y)/4.62);
      for(var i=1;i<n;i++)landings.push({id:null,y:a.y+(b.y-a.y)*i/n});
      landings.push(b);
    }
    if(region&&hub.id==='marina'){
      // Two double-height public floors align exactly with the mall. No
      // independent bridge landing or grade between lift and restaurant.
      landings[1].y=region.marina.storey;
      landings[2].y=2*region.marina.storey;
      landings[3].y=(landings[2].y+landings[4].y)/2;
    }
    hub.accessLevels=landings;
    hub.stairEntry=entryPoint(hub,2.75,2.24);
    if(floors[0].y<0){
      // 让楼梯与电梯真正在地面开洞。基地、铺装和下方的海面使用同一个轮廓。
      [[-1.38,1.38,-1.37,1.37],[-1.56,1.56,2.99,8.19]].forEach(function(r){
        var mid=entryPoint(hub,0,(r[2]+r[3])*.5);
        var island=mid.x<0||mid.z<0 ? -1 : landforms.indexOf(landAt(mid.x,mid.z));
        var poly=[[r[0],r[2]],[r[1],r[2]],[r[1],r[3]],[r[0],r[3]]].map(function(d){
          var p=entryPoint(hub,d[0],d[1]);return [p.x,p.z];
        });
        stationCuts.push({hub:hub.id,island:island,points:poly});
      });
    }
    for(var z=e.y-13;z<=e.y+13;z++)for(var x=e.x-13;x<=e.x+13;x++){
      var k=entryLocal(hub,x+.5,z+.5);
      if(k.a>=-1.74 && k.a<(hub.branch?3.18:4.46) && k.b>=-1.55 && k.b<=3.47)stationApproaches.add(z*COLS+x);
      if(!isNew(x,z)||!landAt(x,z))continue;
      if(hub.branch){
        // 两座场馆负责自己的退界。只占用井道和门前通路，不挪动相邻网球场。
        if(k.a>=-1.63&&k.a<(k.b>3.16?1.63:3.18)&&k.b>=-1.48&&k.b<=8.26)
          reserved[z*COLS+x]=1;
        continue;
      }
      if(Math.abs(x-e.x)<=7 && Math.abs(z-e.y)<=7 || k.b>0 && k.b<9.25 && Math.abs(k.a)<2.84)
        reserved[z*COLS+x]=1;
    }
  }
  stations.forEach(function(hub){
    var levels=railStops.filter(function(v){return v.hubId===hub.id;});
    var line=railById.get(hub.lineId),best=Infinity;
    let spanLimit=14.25;
    function consider(t,d,side){
      if(hub.id==='airport' && side>0)return; // The near platform goes directly into T1.
      var a=line.at(hub.s+t),shaft=line.at(hub.s+t,side*d);
      var f={x:-side*a.dz,z:side*a.dx};
      var e={x:Math.floor(shaft.x+f.x*3.8),y:Math.floor(shaft.z+f.z*3.8)};
      var i=indexAt(e.x,e.y);
      if(hub.id!=='old' && (i<0 || !landGrid[i] || shoreDistance[i]<3 || bankMask[i] || roadMask[i] || bridgeGrid[i] || inLegacy(e.x,e.y)))return;
      var score=Math.abs(t)*.6+Math.abs(d-9.8)+(sideMask[i]?0:1)+(side!==hub.side?6:0);
      for(var v of levels){
        var p=projectStop(v,shaft);
        if(Math.abs(p.v)<8.97 || Math.abs(p.v)>spanLimit || p.u>5.15 || p.u< -11.25)return;
        score+=Math.abs(p.u)*.32+Math.abs(Math.abs(p.v)-9.7);
      }
      if(score>=best)return;
      for(var z=Math.floor(shaft.z)-2;z<=Math.floor(shaft.z)+2;z++)for(var x=Math.floor(shaft.x)-2;x<=Math.floor(shaft.x)+2;x++){
        if(hub.id==='old'){
          if(fringe.cell(x,z)!=='y')return;
          continue;
        }
        var j=indexAt(x,z);
        if(j<0||!landGrid[j]||inLegacy(x,z)||bankMask[j]||roadMask[j]||bridgeGrid[j])return;
      }
      // 梯井本身不能穿过相邻高架或有独立路权的匝道。
      for(var h of highways)for(var q of h.points){
        if(q.y>hub.y+9.5 || q.y<.25)continue;
        var r=q.w/2+2.13;
        if((q.x-shaft.x)*(q.x-shaft.x)+(q.z-shaft.z)*(q.z-shaft.z)<r*r)return;
      }
      // 在梯井两侧试排双跑楼梯。优先平整的人行区，避开第二条线的连廊、
      // 近地轨行区、海岸、匝道和支柱。街口朝向仍优先采用车站原朝向。
      for(var k of [-1,1]){
        var cost=score;
        for(var st of levels){
          var pr=projectStop(st,shaft),to=railById.get(st.lineId).at(st.s+pr.u,Math.sign(pr.v)*6.74);
          var sideDist=((to.z-shaft.z)*f.x-(to.x-shaft.x)*f.z)*k;
          if(sideDist>1.3)cost+=200;
        }
        if(cost>=best)continue;
        for(var b=1.5;b<8.61;b+=.62)for(var a of [-1.52,-.8,0,.8,1.52]){
          var sx=shaft.x+a*f.x-b*k*f.z,sz=shaft.z+a*f.z+b*k*f.x;
          var index=indexAt(sx,sz);
          if(hub.id==='old'){
            if(fringe.cell(sx,sz)!=='y')cost+=100;
          }else if(index<0 || !landGrid[index] || inLegacy(sx,sz) || bankMask[index] || bridgeGrid[index])cost+=100;
          else if(roadMask[index])cost+=8;
          else if(structureMask[index])cost+=.15;
        }
        if(cost>=best)continue;
        for(var h of highways)for(var q of h.points){
          if(q.y>hub.y+9.5 || q.y<.25)continue;
          var u=q.x-shaft.x,v=q.z-shaft.z;
          if(Math.abs(u)>16 || Math.abs(v)>16)continue;
          var dx=Math.max(0,Math.abs(u*f.x+v*f.z)-1.57);
          var dz=Math.max(0,Math.abs((v*f.x-u*f.z)*k-4.8)-3.5);
          if(dx*dx+dz*dz<(q.w/2+.32)**2)cost+=22;
        }
        if(cost>=best)continue;
        best=cost;hub.entrance=e;hub.shaft={x:shaft.x,z:shaft.z};hub.facing=f;hub.stairSide=k;
      }
    }
    if(region&&hub.id==='marina'){
      const m=region.marina;
      hub.shaft={...m.shaft};hub.facing={...m.facing};hub.stairSide=1;
      const q=entryPoint(hub,4,0);
      hub.entrance={x:Math.floor(q.x),y:Math.floor(q.z)};
    }else for(var side of [hub.side,-hub.side])for(var t=-11;t<=5;t+=.5)
      for(var d=9.1;d<14.1;d+=.5)consider(t,d,side);
    // A wider boulevard may need a longer suspended passage before the stairs.
    // Its two ends still project to the same platform and street coordinates.
    if(!hub.entrance){
      spanLimit=24;
      for(const side of [hub.side,-hub.side])for(let t=-11;t<=5;t+=.5)
        for(let d=9.1;d<spanLimit;d+=.5)consider(t,d,side);
    }
    if(!hub.entrance)throw new Error('没有可达的站口 '+hub.name);
    for(var v of levels){
      var p=projectStop(v,hub.shaft);
      v.shaft=hub.shaft;v.facing=hub.facing;v.entrance=hub.entrance;
      v.side=Math.sign(p.v);v.exitOffset=p.u;v.exitDistance=Math.abs(p.v);
    }
    makeAccess(hub,levels);
    if(region&&hub.id==='mirror'){
      // 每座梯井有独立的电梯与中间平台，地下均接同一个 B04 非付费区。
      // 井道的 a 轴指向街面门，地下前室在电梯西侧。b 轴朝双跑梯。
      const branch=(key,label,x,z,f,points)=>{
        const node={id:'mirror-'+key,hubId:hub.id,name:hub.name+' · '+label,
          branch:key,label,shaft:{x,z},facing:{x:f,z:0},stairSide:1,face:-f,
          lines:hub.lines,lineId:hub.lineId,underground:true};
        const street=entryPoint(node,2.75,2.29);
        node.entrance={x:Math.floor(street.x),y:Math.floor(street.z)};
        const floors=[{id:hub.id,y:hub.hallHeight},{id:'street',y:.13}];
        if(key==='stadium')floors.push({id:'stadium',y:6.40,venue:true});
        finishAccess(node,floors);
        const [u,v]=key==='stadium'?[-6,-5]:[-.6,-7.83];
        const a=line.at(hub.s+u,v),b=entryPoint(node,node.face*2.8,f>0?3.04:-1.41);
        node.route=[[a.x,a.z],...points,[b.x,b.z]];
        return node;
      };
      hub.branches={
        stadium:branch('stadium','体育场口',647,443.54,-1,
          [[730.5,488.49],[719.5,466.45],[691,464.1],[677,461.1],[666,455],[659,449.8],[644.2,449.8]]),
        music:branch('music','音乐厅口',754.65,399.71,1,
          [[740.2342,480.5],[750.5,414],[751.85,408.2]])
      };
    }
  });
  railways.forEach(function(l){
    l.stations.forEach(function(st){
      var h=stationById.get(st.hubId);
      if(st.shared){st.entrance=h.entrance;st.shaft=h.shaft;st.facing=h.facing;}
    });
  });
  return {stationCuts, entryPoint, entryLocal, stationApproaches, stationApproachAt};
}
if(typeof module!=='undefined')module.exports=stationApproachesPlan;
