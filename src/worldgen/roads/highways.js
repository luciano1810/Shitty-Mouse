function highwayAlignments({region, east, south, roads, addPath, bridges, projected, alignment, roundBends, easeGrade}){
  const {clamp} = CityMath;
  /* 高架使用独立线位。每个三次曲线段共享切线，按实际弧长做竖曲线。
     匝道从外侧车道分出，保留渐变段。平面图、桥墩和车流共用这些采样点。 */
  var highways=[], interchanges=[];
  // 外车道保留固定的路肩和半车宽。收窄的接地段、匝道切点和运行线共享这个偏移。
  const outerLane=w=>w*.5-1.55;
  const lanePoint=(pts,i,dir)=>offsetAt(pts,i,dir*outerLane(pts[i].w??8.6));
  function elevated(id,name,pts,fromY,toY,opt) {
    opt=opt||{};
    var ramp=!!opt.links, w=opt.width || (ramp?3.25:8.6), L=0;
    pts.forEach(function(p,i) {
      if(i) L+=Math.hypot(p.x-pts[i-1].x,p.z-pts[i-1].z);
      p.s=L;
    });
    var h={id:id,name:name,class:ramp?'ramp':'highway',kind:ramp?'ramp':'deck',deckY:Math.max(fromY,toY),
      length:L,width:w,oneWay:ramp&&!opt.twoWay,links:opt.links||null,points:pts,piers:[]};
    var first=opt.lead||0,last=L-(opt.tail||0);
    pts.forEach(function(p){
      var k=easeGrade((p.s-first)/(last-first));
      p.y=fromY+(toY-fromY)*k;
      p.w=w;
    });
    // 单车道急弯按长车外角扫掠加宽，过渡区也作用于铺装、碰撞和护栏。
    if(h.oneWay&&!opt.width){
      for(let i=1;i<pts.length-1;i++){
        const a=pts[i-1],p=pts[i],b=pts[i+1];
        const cross=Math.abs((p.x-a.x)*(b.z-p.z)-(p.z-a.z)*(b.x-p.x));
        const chord=Math.hypot(b.x-a.x,b.z-a.z);
        const curvature=2*cross/((p.s-a.s)*(b.s-p.s)*chord);
        // 半长 3.9 米的车身在弯道上的外甩量近似为 L²/(2R)。
        const extra=Math.min(.55,7.6*curvature-.38);
        if(extra<=0)continue;
        for(let j=i;j>=0&&p.s-pts[j].s<10;j--)
          pts[j].w=Math.max(pts[j].w,w+2*extra*easeGrade(1-(p.s-pts[j].s)/10));
        for(let j=i+1;j<pts.length&&pts[j].s-p.s<10;j++)
          pts[j].w=Math.max(pts[j].w,w+2*extra*easeGrade(1-(pts[j].s-p.s)/10));
      }
    }
    highways.push(h);
    if(!ramp) {
      var r=addPath({id:id,name:name,class:'highway',width:w,elevated:true,deckY:h.deckY,main:true,smooth:false,
        points:pts.map(function(p){return {x:p.x,y:p.z};})});
      r.highway=true;
      r.points=pts;
    }
    return h;
  }
  var lower=4.65, upper=8.95, grade=0.052;
  /* 西入口转弯后沿港城大道直穿西环、东埠两座立交，东端与白帆大桥相切。 */
  var crossDeck=elevated('hw-cross','港城高架',projected([13.5,141],[
    [13.5,165.85,54,176.5,102,176.5],
    [169,176.5,236,176.5,303,176.5],
    [345,176.5,399,176.5,445,176.5],
    [454,176.5,459,175.44921875,468,174.5]
  ]),lower,lower);
  crossDeck.points.forEach(function(p){p.y=grade+(lower-grade)*easeGrade(p.s/67);});
  /* 北侧引入后沿东岸转弯，绕过镜湖。与南港段同向同高衔接。 */
  var eastLine=roundBends(projected([233,9],[
    [289,9,393.5,51.5,393.5,109],
    [393.5,151,393.5,192,393.5,229],
    [393.5,263,367,282.5,333,282.5]
  ]),24);
  var eastDeck=elevated('hw-east','东岸高架',eastLine,upper,upper);
  var arcStart=eastLine.find(function(p){return p.z>=south(229);}).s;
  // 金穗街两侧先在低层平坡分合流，再抬升至东埠立交上层。
  var climbStart=region?200:111;
  eastLine.forEach(function(p){
    p.y=lower+(upper-lower)*(easeGrade((p.s-climbStart)/73)-easeGrade((p.s-arcStart)/(eastDeck.length-arcStart)));
  });
  var southDeck=elevated('hw-south','南港高架',projected([333,282.5],[
    [255,282.5,176,282.5,111,282.5]
  ]),lower,lower);
  var westPort=elevated('ramp-port','西港接线',projected([111,282.5],[
    [74,282.5,42,284,42,307],
    [42,322,55,330,76,330]
  ]),lower,grade,{links:['hw-south','st-i4'],width:8.6,twoWay:true,lead:region?25:0,tail:region?8:0});

  /* 两个进城口沿各自街道的切线落地。路肩先渐缩，再接续地面四车道，
     预留一段等高铺装，路网、挡土墙、交通与总图共用相同的接坡位置。 */
  var approaches=[];
  function landing(h,streetId,reverse){
    var r=roads.find(function(v){return v.id===streetId;});
    h.landing={street:streetId,reverse:reverse,run:32};
    var line=reverse?h.points.slice().reverse():h.points;
    line.forEach(function(p){
      var d=reverse?h.length-p.s:p.s;
      p.w=r.width+(h.width-r.width)*easeGrade(d/h.landing.run);
    });
    approaches.push({highway:h.id,street:streetId,foot:line[0],points:line});
  }
  landing(crossDeck,'west-approach',false);
  landing(westPort,'st-i4',true);

  /* 东埠为部分苜蓿叶形互通。外圈为 4 条顺向匝道，内圈两个 270° 环道
     处理港口到新城的主转向，另一对左转分配到地面东埠大道。 */
  function link(id,name,pts,a,b,y0,y1,lead,tail) {
    return elevated(id,name,pts,y0,y1,{links:[a,b],lead:lead,tail:tail});
  }
  (function eastJunction(){
    var X=east(393.5),Z=south(176.5), ids=[];
    function turn(id,name,sx,sz,distX,distZ,run,rise,flatX,flatZ){
      const across=laneEnd(crossDeck.points,X+sx*distX,Z,sz);
      const vertical=laneEnd(eastDeck.points,X,Z+sz*distZ,-sx);
      const reverse=sx===sz;
      const path=reverse?cornerPath(vertical,across,rise,run):cornerPath(across,vertical,run,rise);
      ids.push(link(id,name,path,reverse?'hw-east':'hw-cross',reverse?'hw-cross':'hw-east',
        reverse?upper:lower,reverse?lower:upper,reverse?flatZ:flatX,reverse?flatX:flatZ).id);
    }
    turn('ramp-nw','北往西',-1,-1,74,69,24,23,14,14);
    turn('ramp-ne','东往北',1,-1,51.5,61,26,33,17,21);
    turn('ramp-sw','西往南',-1,1,64,52,40,30,25,18);
    turn('ramp-se','南往东',1,1,55,55,15,15,12,12);
    function loop(sign,r,id,name) {
      var R=r+(sign<0?6.33:5.95), k=r*0.55228475,off=outerLane(crossDeck.width);
      var pts=alignment([1,off],[
        [7,off,R-6,R-r,R,R-r],
        [R+k,R-r,R+r,R-k,R+r,R],
        [R+r,R+k,R+k,R+r,R,R+r],
        [R-k,R+r,R-r,R+k,R-r,R],
        [R-r,R-6,off,7,off,1]
      ]);
      pts.forEach(function(p){p.x=X+sign*p.x;p.z=Z+sign*p.z;});
      ids.push(link(id,name,pts,'hw-cross','hw-east',lower,upper,14,14).id);
    }
    loop(-1,10.5,'loop-nw','东往南');
    loop(1,8.15,'loop-se','西往北');
    interchanges.push({id:'ix-east',name:'东埠立交',x:X,z:Z,deckY:upper,type:'partial-cloverleaf',
      highways:['hw-cross','hw-east'],roads:[],ramps:ids,kind:'highway-highway'});
  })();

  /* 西环南北贯通。南港接线、北岸主线间不设落地段，南北各留直线
     供匝道并入。北弯在骑楼街市东侧展开，和东岸高架共切线、同标高。 */
  var westRing=elevated('hw-west','西环高架',roundBends(projected([170.5,264],[
    [170.5,232,170.5,199,170.5,173],
    [170.5,134,177.5,96,177.5,61],
    [177.5,28,198,9,233,9]
  ],.95),30),upper,upper);
  // 西环穿过西关上层复线下方，预留桥梁净空。
  westRing.points.forEach(function(p){p.y=lower+(upper-lower)*easeGrade((p.z-9)/58)+1.15*easeGrade((140-p.z)/25)*easeGrade((p.z-65)/37);});
  westRing.deckY=upper+1.15;
  // 在实际桥面取外侧车道和行车切线。转弯半径、渐变段都按米计，
  // 不能跟着周边街坊的横纵向放大倍数一起拉长。
  function laneEnd(pts,x,z,dir){
    const i=nearestIndex(pts,x,z),p=lanePoint(pts,i,dir);
    const a=pts[i-dir],b=pts[i+dir],dx=b.x-a.x,dz=b.z-a.z,k=1/Math.hypot(dx,dz);
    const at=t=>[p.x+dx*k*t,p.z+dz*k*t];
    at.y=p.y;
    return at;
  }
  function cornerPath(from,to,lead,tail){
    return alignment(from(0),[[...from(lead),...to(-tail),...to(0)]],.8);
  }
  (function westJunction(){
    var ids=[];
    const x=east(170.5),z=south(176.5);
    function corner(id,name,dx,dz,run,rise,flatX,flatZ){
      const across=laneEnd(crossDeck.points,x+dx,z,Math.sign(dz));
      const vertical=laneEnd(westRing.points,x,z+dz,Math.sign(dx));
      const flip=dx*dz>0;
      const path=flip?cornerPath(vertical,across,rise,run):cornerPath(across,vertical,run,rise);
      ids.push(link('market-'+id,name,path,flip?'hw-west':'hw-cross',flip?'hw-cross':'hw-west',
        flip?vertical.y:across.y,flip?across.y:vertical.y,flip?flatZ:flatX,flip?flatX:flatZ).id);
    }
    corner('nw','北往西',-38,-56,26,24,13,23);
    corner('en','东往北',42,-66,25,23,11,21);
    corner('ws','西往南',-68,63,31,31,18,16);
    corner('se','南往东',39,61,26,23,13,22);
    interchanges.push({id:'ix-city',name:'西环立交',x,z,deckY:upper,type:'directional',
      highways:['hw-cross','hw-west'],roads:[],ramps:ids,kind:'highway-highway'});
  })();

  const gateProfile=projected([182,327],[
    [173.607143,307,170.5,295,170.5,264]
  ]);
  const portOffset=outerLane(southDeck.width);
  (function portJunction(){
    if(region){
      const y=south(282.5),x=east(170.5),off=portOffset;
      const north='hw-west',port='hw-south',cape='hw-gate',ids=[];
      const quay=(dx,dir)=>laneEnd(southDeck.points,x+dx,y,dir);
      const ring=(dz,dir)=>laneEnd(westRing.points,x,y+dz,dir);
      const bridge=dir=>laneEnd(gateProfile,x+20,y+44,dir);
      function bend(id,name,path,from,to,lead,tail){
        ids.push(link(id,name,path,from,to,from===port?lower:upper,to===port?lower:upper,lead,tail).id);
      }
      bend('port-ws','西往青岬',cornerPath(quay(-68,-1),bridge(-1),25,22),port,cape,19,15);
      bend('port-se','青岬往东',cornerPath(bridge(1),quay(76,-1),24,26),cape,port,10,20);
      bend('port-nw','北往西港',cornerPath(ring(-79,-1),quay(-50,1),22,20),north,port,17,10);
      // 东侧的斜跨从两排街屋之间穿过。
      const eastIn=quay(96,1),northOut=ring(-71,1);
      bend('port-en','东往西环',alignment(eastIn(0),[
        [...eastIn(13),x+65,y-24,x+46,y-30],
        [x+27,y-36,...northOut(-30),...northOut(0)]],.8),port,north,10,13);
      // 内环在外侧定向匝道以内完成爬升，再贴青岬接线的弯道并入。
      const radius=8.5,k=radius*.55228475,cx=x-off-radius,cz=y-18;
      const loopIn=quay(13,1),loopOut=laneEnd(gateProfile,x,y-13,-1);
      bend('port-es','东往青岬',alignment(loopIn(0),[
        [...loopIn(11),cx+8,cz+radius,cx,cz+radius],
        [cx-k,cz+radius,cx-radius,cz+k,cx-radius,cz],
        [cx-radius,cz-k,cx-k,cz-radius,cx,cz-radius],
        [cx+k,cz-radius,cx+radius,cz-k,cx+radius,cz],
        [cx+radius,cz+2,...loopOut(-2),...loopOut(0)]],.7),port,cape,14,13);
      interchanges.push({id:'ix-port',name:'南港立交',x,z:y,deckY:upper,type:'partial-cloverleaf',
        highways:[port,cape,north],roads:['st-i6'],ramps:ids,kind:'highway-highway'});
      return;
    }
    var a='hw-south',b='hw-gate',ids=[];
    ids.push(link('port-ws','西往青岬',projected([111,285.65],[
      [140,285.65,163.2,289,175.15,318.7]]),a,b,lower,upper,9,5).id);
    ids.push(link('port-se','青岬往东',projected([180.9,316.3],[
      [174,299,204,285.65,241,285.65]]),b,a,upper,lower,5,10).id);
    ids.push(link('port-es','东往青岬',projected([170,279.35],[
      [163,279.35,162,276.5,156.85,276.5],
      [151.05,276.5,146.35,271.8,146.35,266],
      [146.35,260.2,151.05,255.5,156.85,255.5],
      [162.65,255.5,167.35,260.2,167.35,266]]),a,b,lower,upper,8,5).id);
    ids.push(link('port-nw','北往西港',projected([167.35,231],[
      [167.35,252,142,238,134,260],[129,273.75,124,279.35,111,279.35]
    ]),'hw-west',a,upper,lower,5,8).id);
    ids.push(link('port-en','东往西环',projected([237,279.35],[
      [198,279.35,173.65,258,173.65,231]]),a,'hw-west',lower,upper,7,6).id);
    interchanges.push({id:'ix-port',name:'南港立交',x:east(170.5),z:south(282.5),deckY:upper,type:'partial-cloverleaf',
      highways:[a,b,'hw-west'],roads:['st-i6'],ramps:ids,kind:'highway-highway'});
  })();

  /* 三座桥均设双向四车道高速和复线铁路。下层是接入本地街道的慢行层，
     岛上高速保持独立路权，匝道落在各岛的横向干道。 */
  var hById={};
  function bridgeDeck(bridge,reverse){
    var count=Math.ceil(bridge.length/1.65),pts=[];
    for(var i=0;i<=count;i++) {
      var s=bridge.length*(reverse?1-i/count:i/count);
      pts.push(bridge.point(s));
    }
    var h=elevated('hw-'+bridge.id,bridge.name,pts,lower,lower);
    h.crossing=bridge.id;
    bridge.highwayId=h.id;
    bridge.railOffset=reverse?7.65:-7.65;
    bridge.roadY=function(s){
      var portLift=bridge.id==='bridge-cape'?(upper-lower)*(1-easeGrade(s/(bridge.length*0.65))):0;
      return lower+portLift+bridge.height(s)-0.041;
    };
    pts.forEach(function(p){p.y=bridge.roadY(bridge.along(p.x,p.z));});
    h.deckY=Math.max.apply(null,pts.map(function(p){return p.y;}));
    return h;
  }
  var sailSpan=bridgeDeck(bridges[0],false);
  // 游艇街以南让主线向东展开，给帆厂路回程坡留出独立桥幅。
  // 两端分别与白帆出入口、双岛大桥相切，桥头位置不变。
  var sailBend=region?[
    [668.5,238,666.75,245.5,663.5,253.5],
    [658.625,265.5,656,280.5,644,294],
    [636,303,620,315.60976,608,328]
  ]:[[668.5,260,640,294.95935,608,328]];
  var sailHighway=elevated('hw-sail','白帆高速',projected([596,161],[
    [637,156.67578125,668.5,164,668.5,207.5],
    [668.5,214,668.5,224,668.5,230.5]
  ].concat(sailBend)),lower,lower);
  var straitSpan=bridgeDeck(bridges[2],true);
  var capeLine=projected([485,455],[
    [457,483.91057,441,497.5,418.5,497.5],
    [412,497.5,406,497.5,400,497.5],
    [382,497.5,373,510.5,343,510.5],
    [285,510.5,249,486.65957,229,439]
  ]);
  // 投影后按实桥轴线调整桥头切线，避免横纵缩放比例不同造成折角。
  function matchTangent(line,atStart,dx,dz,run){
    const i=atStart?0:line.length-1,step=atStart?1:-1,p=line[i],q=line[i+step];
    const a=q.x-p.x,b=q.z-p.z;
    const delta=Math.atan2(a*dz-b*dx,a*dx+b*dz);
    for(let j=i+step;line[j];j+=step){
      const u=line[j],x=u.x-p.x,z=u.z-p.z,t=Math.hypot(x,z)/run;
      if(t>=1)break;
      const angle=delta*(1-t)**2*(1+t);
      u.x=p.x+x*Math.cos(angle)-z*Math.sin(angle);
      u.z=p.z+x*Math.sin(angle)+z*Math.cos(angle);
    }
  }
  if(region){
    const start=straitSpan.points[0],end=bridges[1].point(0);
    matchTangent(capeLine,true,capeLine[0].x-start.x,capeLine[0].z-start.z,32);
    matchTangent(capeLine,false,capeLine.at(-1).x-end.x,capeLine.at(-1).z-end.z,32);
  }
  var capeHighway=elevated('hw-cape','环岬高速',capeLine,lower,lower);
  var capeSpan=bridgeDeck(bridges[1],true);

  elevated('hw-gate','青岬接线',gateProfile,upper,upper);

  function offsetAt(pts,i,off){
    var p=pts[i],a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)];
    var L=Math.hypot(b.x-a.x,b.z-a.z)||1;
    return {x:p.x-off*(b.z-a.z)/L,z:p.z+off*(b.x-a.x)/L,y:p.y};
  }
  function nearestIndex(pts,x,z){
    var best=Infinity,at=0;
    pts.forEach(function(p,i){
      var d=(p.x-x)*(p.x-x)+(p.z-z)*(p.z-z);
      if(d<best){best=d;at=i;}
    });
    return at;
  }
  /* 每组出入口有两个落地点，分别在横街与上下行辅道的交点上。
     先在连续主线上量取渐变段和坡长，再将端点投到横街。桥头允许跨段分流。 */
  function accessHub(id,no,name,main,local,targets,runs,curves,longSplit=false) {
    var pts=[],ids=[],landings=[],mileage=0;
    main.forEach(function(h){
      h.points.forEach(function(p,i){
        if(i===0 && pts.length)return;
        var q=pts[pts.length-1];
        if(q)mileage+=Math.hypot(q.x-p.x,q.z-p.z);
        pts.push({x:p.x,z:p.z,y:p.y,w:p.w,s:mileage,owner:h.id});
      });
    });
    var street=roads.find(function(r){return r.id===local;});
    function snap(x,z){
      var best=Infinity,hit;
      for(var k=1;k<street.points.length;k++){
        var a=street.points[k-1],b=street.points[k],dx=b.x-a.x,dz=b.z-a.z;
        var t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
        var px=a.x+t*dx,pz=a.z+t*dz,d=Math.hypot(px-x,pz-z);
        if(d<best){best=d;hit={x:px,z:pz,tx:dx/(Math.hypot(dx,dz)||1),tz:dz/(Math.hypot(dx,dz)||1)};}
      }
      return hit;
    }
    [-1,1].forEach(function(side,si){
      // 注意别用 k 当外层索引：内层合并段里有两个 var k，会把它整个遮蔽掉。
      var foot=snap(east(targets[si][0]),south(targets[si][1]));
      var mid=nearestIndex(pts,foot.x,foot.z);
      var branches=[];
      [-1,1].forEach(function(dir,j){
        var end=mid,out=side!==dir;
        var run=Array.isArray(runs[si])?runs[si][j]:runs[j];
        while(pts[end+dir] && pts[end] && Math.abs(pts[end].s-pts[mid].s)<run)end+=dir;
        var merge=pts[end];
        // 从主线最外侧车道平滑外扩。用主线的法向偏移保留弯道内外侧，
        // 不能拿合流点与坡脚间的弦切穿弯道。最后一段顺着横街法线入路。
        var dist=Math.abs(pts[mid].s-merge.s);
        var off=Math.hypot(pts[mid].x-foot.x,pts[mid].z-foot.z);
        var bx=-foot.tz,bz=foot.tx;
        // 坡脚朝来车一侧退回；用反向切线会在路口多绕一个小回环。
        var runDir=pts[mid+dir]||pts[mid-dir];
        if((runDir.x-pts[mid].x)*bx+(runDir.z-pts[mid].z)*bz<0){bx=-bx;bz=-bz;}
        var start=outerLane(merge.w);
        // 白帆、望潮的曲线主路用更长的过渡段，避免刚分流就反打方向。
        var branch=[],split=longSplit?Math.min(35,dist*.62):Math.min(17,dist*.32),orient=Math.min(17,dist*.3);
        var refPts=[];
        // 狭窄街坊单独测设弯道。控制点从坡脚向主线排列，末端
        // 沿真实车道的切线收束，桥头接缝不再被放大的横向偏移拉折。
        const curve=curves?.[ids.length];
        if(curve?.path){
          const lane=laneEnd(pts,merge.x,merge.z,side);
          const control=curve.path.slice();
          const handle=curve.last||[foot.x+curve.lead*Math.cos(curve.angle),
                                    foot.z+curve.lead*Math.sin(curve.angle)];
          control.push([...handle,...lane(-dir*side*curve.tangent),...lane(0)]);
          branch=alignment([foot.x,foot.z],control,.75);
          if(out)branch.reverse();
        }else{
          for(var i=end;;i-=dir){
            var u=Math.abs(pts[i].s-merge.s),v=dist-u;
            var k=clamp(u/split,0,1),l=clamp(u/(dist*.85),0,1);
            var spread=start+3.46*k*k*(3-2*k)+(off-start-3.46)*l*l*(3-2*l);
            var pt=offsetAt(pts,i,side*spread);
            var eta=clamp(1-v/orient,0,1),w=eta*eta*(3-2*eta);
            pt.x+=(foot.x+bx*v-pt.x)*w;
            pt.z+=(foot.z+bz*v-pt.z)*w;
            branch.push(pt);refPts.push(pts[i]);
            if(i===mid)break;
          }
          if(!out){branch.reverse();refPts.reverse();}
        }
        // 单段三次曲线的首尾切线已经确定，保留路口两侧的共同方向。
        if(region&&curve?.angle==null){
          branch=roundBends(branch,curve?.path?9:10);
          const next=pts[end-dir];
          matchTangent(branch,out,next.x-merge.x,next.z-merge.z,longSplit&&!curve?.path?25:11);
        }
        var h=link(id+'-'+ids.length,name+(out?'出口':'入口'),branch,
          out?merge.owner:local,out?local:merge.owner,out?merge.y:grade,out?grade:merge.y,0,0);
        var flat=curve?.flat??((street.width+h.width)*.5+.45);
        var runout=curve?.runout??Math.min(h.length*.23,12.5);
        h.points.forEach(function(p,i){
          var u=out?p.s:h.length-p.s,fromFoot=h.length-u;
          var climb=easeGrade((fromFoot-flat)/(h.length-flat-runout),curve?.blend??.12);
          // 接坡区顺主线纵坡，之后按匝道实际长度匀速下降。
          var base=curve?.path?merge.y:refPts[i].y+(merge.y-refPts[i].y)*easeGrade((u-runout)/12);
          p.y=grade+(base-grade)*climb;
        });
        h.access={exit:out,side:side,number:no,street:street.name,group:id};
        ids.push(h.id);branches[out?0:1]=h.id;
      });
      landings.push({x:foot.x,z:foot.z,exit:branches[0],entry:branches[1],side:side});
    });
    var a=landings[0],b=landings[1],p=pts[nearestIndex(pts,(a.x+b.x)/2,(a.z+b.z)/2)];
    interchanges.push({id:'ix-'+id,number:no,name:name+'出入口',x:p.x,z:p.z,deckY:p.y,
      type:'diamond',highways:main.map(function(h){return h.id;}),roads:[local],
      ramps:ids,landings:landings,kind:'arterial-highway'});
  }
  accessHub('north-exit','01','新城北',[westRing,eastDeck],'st-n5',[[286,10],[285,region?31:32]],[56,61]);
  accessHub('sail-exit','02','白帆',[sailHighway],'sail-05',region?[[686,217.5],[655,217.5]]:[[694,217.5],[655,217.5]],[[51,55],[56,57]],null,true);
  // 东岬路坡脚与环海公路相交。平接过人行道再向东展线，跨过望潮路后接入双岛大桥平坡段。
  accessHub('cape-exit','03','望潮街',[straitSpan,capeHighway],'cape-east',[[481,477],[462,453]],
    region?[[52,55],[45,82]]:[45,48],region&&{
      0:{path:[[1040,819.3,1056,816,1056,805]],last:[1056,794],tangent:9,flat:8.5,runout:18.6,blend:.07},
      1:{flat:12.5,runout:11},
      3:{path:[[986,801,983,802,983,816],[983,826,970,828,962,837]],last:[954,846],tangent:10,flat:24.8,runout:19.2}
    },true);
  // 鹭湾东侧两条匝道共用一条斜穿渔人街的切线，坡脚两侧保持平坡。
  const villageAngle=40*Math.PI/180;
  accessHub('village-exit','04','鹭湾',[capeHighway,capeSpan],'cape-01',
    region?[[230,468],[259,474]]:[[232,469],[259,474]],region?[[60,49],[69,61]]:[57,52],region&&{
      0:{path:[[489,829,497,833,512,834]],last:[528,835],tangent:12,flat:5,runout:29},
      1:{path:[[491,802,481,797,480,783]],last:[479,769],tangent:7,flat:5,runout:12},
      2:{path:[],angle:villageAngle,lead:18,tangent:10,flat:6.25,runout:26.8,blend:.08},
      3:{path:[],angle:villageAngle,lead:-37,tangent:13,flat:9,runout:15.4}
    });
  accessHub('mirror-exit','05','镜湖南',[eastDeck,southDeck],'st-m6',[[363,292],[355,266]],
    region?[[74,56],[94,54]]:[[59,56],[79,54]],region&&{3:{runout:11.2}});
  const airportPaths=region?TIDE_INTERCHANGE.build(sailHighway,alignment,elevated,lanePoint,interchanges):[];
  highways.forEach(function(h){hById[h.id]=h;});

  /* 贯通车流按主线和匝道的实际里程拼接。正反向在南港和东埠各走自己的
     外侧车道和转向匝道，不在一座桥或单段高架的端头掉头。 */
  var highwayRoutes=[];
  function throughRoute(id,parts,{name='环湾高速',open=false}={}){
    var line=[];
    parts.forEach(function(spec,k){
      var h=hById[spec[0]],dir=spec[1],pts=h.points;
      // Cloverleaf radii stay in metres when the map grows. Snap through
      // lanes to the real ends of their ramps instead of scaling a tangent.
      var prev=parts[(k+parts.length-1)%parts.length],next=parts[(k+1)%parts.length];
      const upstream=open&&k===0?null:hById[prev[0]];
      const downstream=open&&k===parts.length-1?null:hById[next[0]];
      var first=spec[2]?nearestIndex(pts,east(spec[2][0]),south(spec[2][1])):dir>0?0:pts.length-1;
      var last=spec[3]?nearestIndex(pts,east(spec[3][0]),south(spec[3][1])):dir>0?pts.length-1:0;
      if(!h.oneWay){
        if(upstream?.oneWay && (open || region&&spec[2])){
          var p0=upstream.points[prev[1]===1?upstream.points.length-1:0];
          first=nearestIndex(pts,p0.x,p0.z);
        }
        if(downstream?.oneWay && (open || region&&spec[3])){
          var p1=downstream.points[next[1]===1?0:downstream.points.length-1];
          last=nearestIndex(pts,p1.x,p1.z);
        }
      }
      for(var i=first;i>=0 && i<pts.length;i+=dir){
        var p=lanePoint(pts,i,h.oneWay?0:dir),q=line[line.length-1];
        if(!q || Math.hypot(q.x-p.x,q.z-p.z)>0.35) line.push(p);
        if(i===last) break;
      }
    });
    // 闭合边与中间接缝采用相同的合点距离，车轮不会为了几厘米倒走一段。
    if(!open&&Math.hypot(line[0].x-line.at(-1).x,line[0].z-line.at(-1).z)<=.35)line.pop();
    highwayRoutes.push({id,name,open,points:line,sections:parts.map(p=>p[0])});
  }
  var islandSpine=[sailSpan,sailHighway,straitSpan,capeHighway,capeSpan];
  throughRoute('bay-clockwise',[
    ['hw-cross',1,[445,176.5]]
  ].concat(islandSpine.map(function(h){return [h.id,1];}),[
    ['hw-gate',1,null,[178,317]],['port-se',1],['hw-south',-1,[241,282.5]],
    ['hw-east',-1,null,[393.5,228.5]],['ramp-se',1]
  ]));
  throughRoute('bay-counterclockwise',[
    ['hw-cross',-1,null,[393,176.5]],['loop-nw',1],['hw-east',1,[393.5,175.5]],
    ['hw-south',1,null,[170,282.5]],['port-es',1],['hw-gate',-1,[170.5,266]]
  ].concat(islandSpine.slice().reverse().map(function(h){return [h.id,-1];})));
  // 两个方向的主岛环路都走西环，不再借用地面街道拼出闭环。
  throughRoute('inland-clockwise',[
    ['hw-west',1,[170.5,231]],['hw-east',1],['hw-south',1,null,[237,282.5]],['port-en',1]
  ]);
  throughRoute('inland-north',[
    ['hw-west',1,[173,133]],['hw-east',1,null,[393.5,110.5]],['ramp-nw',1],
    ['hw-cross',-1,[322.5,176.5],[239,176.5]],['market-en',1]
  ]);
  // 港城高架东行主线环路（补齐西环立交东行与东埠南向匝道，让港城高架双向均有连续车流）
  throughRoute('inland-south',[
    ['hw-west',1,[170.5,240],[170.5,208]],['market-se',1],
    ['hw-cross',1,[195,176.5],[360,176.5]],['ramp-sw',1],
    ['hw-east',1,[393.5,205]],['hw-south',1,null,[237,282.5]],['port-en',1]
  ]);
  throughRoute('bay-west',[
    ['hw-west',-1],['hw-gate',-1]
  ].concat(islandSpine.slice().reverse().map(function(h){return [h.id,-1];}),[
    ['hw-cross',-1,null,[445,176.5]],['ramp-ne',1],['hw-east',-1,[393.5,115.5]]
  ]));

  /* 一部分车走集散车道，从出口下到横街，减速过街后再上主线。
     复用主线车道的采样点，跨桥头、环路首尾也不瞬移或换向。 */
  (function accessTraffic(){
    var paths=new Map();
    interchanges.forEach(function(hub){
      (hub.landings||[]).forEach(function(k){
        var down=hById[k.exit].points,up=hById[k.entry].points;
        var a=down[0],b=up[up.length-1];
        for(var loop of highwayRoutes){
          var data=paths.get(loop),line=data?data.points:loop.points;
          var start=nearestIndex(line,a.x,a.z),end=nearestIndex(line,b.x,b.z);
          var d=function(p,q){return Math.hypot(p.x-q.x,p.z-q.z,p.y-q.y);};
          if(d(line[start],a)>.48 || d(line[end],b)>.48)continue;
          var span=(end-start+line.length)%line.length;
          if(span>280 || span<32)continue;
          if(!data){
            data={id:loop.id+'-local',name:'环湾高速辅路',points:line.slice(),sections:loop.sections.slice(),access:[]};
            paths.set(loop,data);
          }
          line=data.points;
          if(end<start){
            line.push.apply(line,line.splice(0,start));
            start=0;end=span;
          }
          data.points=line.slice(0,start).concat(down,up.slice(1),line.slice(end+1));
          data.access.push(k.exit,k.entry);
          break;
        }
      });
    });
    paths.forEach(function(route){highwayRoutes.push(route);});
  })();

  if(region)TIDE_INTERCHANGE.connect(highwayRoutes,airportPaths,nearestIndex);
  // 西侧引线从一个坡脚驶向另一个坡脚，在地面路网交接。匝道端点与闭环用相同的测量线。
  throughRoute('west-to-port',[
    ['hw-cross',1],['market-ws',1],['hw-west',-1],['port-nw',1],['hw-south',1],['ramp-port',1]
  ],{name:'港城西引线南行',open:true});
  throughRoute('port-to-west',[
    ['ramp-port',-1],['hw-south',-1],['hw-east',-1],['hw-west',-1],['market-nw',1],['hw-cross',-1]
  ],{name:'西港北行引线',open:true});
  return {highways, interchanges, portOffset, approaches, sailSpan, capeSpan, offsetAt, nearestIndex,
    highwayRoutes, islandSpine};
}
if(typeof module!=='undefined')module.exports=highwayAlignments;
