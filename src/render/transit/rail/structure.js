function railwayStructure(city,kit,cityPart,drain,trackage,stations){
  const {root,cube,luminous,pt,box,segment,post,panel,solid,color,captureStation,flush,finishSheet}=kit;
  // 站内使用哑光板材。分缝和装饰取自本站的开间，不套用室外砌石的世界坐标砖缝。
  function stationMaterial(car=false){
    const mat=new THREE.MeshStandardMaterial({
      roughness:car?.295:.63,metalness:car?.105:.022,
      color:car?0xffffff:0xfffbf5
    });
    SURFACE3.apply(mat,car?'mixedProp':'matte',car);
    return mat;
  }
  /* 轨顶面是线路的 y=0 基准。双线分别向左右偏移，列车轮轴、站台、
     轨枕和穿桥横梁都按里程定位，不以控制点序号估算。 */
  // 与 segment 共用最终变换。坡梁沿长度分段，单段两端的净高差至多四厘米。
  // 只有接近街面的结构进入地面碰撞，空中的轨道继续从街道上方通过。
  function railContact(part){
    if(!part)return;
    const m=part.m,len=Math.hypot(m[0],m[2]),width=Math.hypot(m[8],m[10]);
    const count=Math.max(1,Math.ceil(Math.abs(m[1])/.04));
    const h=Math.abs(m[5])+Math.abs(m[1])/count,run=len/count+Math.hypot(m[4],m[6]);
    const yaw=Math.atan2(-m[2],m[0]);
    for(let i=0;i<count;i++){
      const u=(i+.5)/count-.5;
      cityPart(m[12]+u*m[0],m[14]+u*m[2],run,width,m[13]+u*m[1]-h/2,h,yaw);
    }
  }
  const body=stationMaterial(),lining={name:'stationLining',geometry:cube,material:body};
  function railbed(rail){
    const at=rail.at, L=rail.drawEnd,profile=RailSection.profile;
    const {half,bedWidth,bedDepth,fenceHeight,retainingHeight}=city.railSection;
    const groundStops=rail.stations.filter(st=>st.atGrade);
    const v=(s,o,h)=>{const p=at(s,o);p.y+=h;return p;};
    const flare=s=>RailSection.spread(rail,s);
    const track=(s,o,h)=>v(s,o+Math.sign(o)*flare(s),h);
    const n=Math.ceil(L/1.25);
    const onPlatform=s=>rail.stations.some(st=>Math.abs(st.s-s)<20.5);
    // 同一根轨枕和扣件共用磨损程度。沿里程取固定样色，复用原有实例批次。
    const sleeper=['#756b5e','#70665a','#7e7162','#726759','#796f62','#6d6256','#7a7166','#76695b'];
    const clips=['#5b5347','#554c42','#655a4d','#574f45','#60574b','#52493e','#63594d','#5a5045'];
    const gauges=[1.36-profile.halfGauge,1.36+profile.halfGauge];
    const switches=[1,-1].map(dir=>{
      const st=rail.stations[dir===1?0:rail.stations.length-1];
      return {line:rail,dir,leg:{turn:true,st},at:t=>st.s+dir*(17+22*t)};
    });
    // 轨底落在轨枕上，轨腰座与轨头相接。渡线与正线使用同一剖面与车轮标高。
    function steel(point,register,scale=1,branch=false){
      const foot=profile.sleeperTop,head=profile.railTop-profile.railHeight;
      const span=(lo,hi,w,c,detail=false)=>{
        const y=(lo+hi)*.5;
        register(segment(point(0,y),point(1,y),w*scale,hi-lo,c,false,detail));
      };
      span(foot,foot+(branch?.018:.019),.173,'#393b3a',true);
      span(foot+.017,head+.002,.068,'#655c53');
      span(head,profile.railTop-(branch?.0015:0),profile.railWidth,'#e5e3d6');
    }
    for(let i=0;i<n;i++){
      const a=L*i/n,b=L*(i+1)/n,mid=(a+b)*.5,grade=rail.byGroundStation(a)||rail.byGroundStation(b);
      const low=a>=(rail.portal||0) && at(a).y<retainingHeight;
      const aerial=!rail.underground && a>=(rail.portal||0) && !grade && !low && !onPlatform(mid) && at(mid).y>=2.2;
      const aerialStation=!rail.underground && a>=(rail.portal||0) && !grade && !low && onPlatform(mid) && at(mid).y>=2.2;
      const extra=flare(mid);
      const strip=(off,y,w,h,c,near=false)=>segment(track(a-.018,off,y),track(b+.018,off,y),w+(off?0:2*extra),h,c,false,near);
      const cutDrain=rail.id===drain.line && a-.055<drain.s+drain.half && b+.055>drain.s-drain.half;
      const besideDrain=(off,y,width,height,tint)=>{
        for(const [lo,hi] of [[a-.055,drain.s-drain.half],[drain.s+drain.half,b+.055]]){
          if(hi>lo)segment(v(lo,off,y),v(hi,off,y),width,height,tint);
        }
      };
      const base=strip(0,.64/2-bedDepth,bedWidth,.64,'#77848a');
      const deck=strip(0,-.17,5.48,.13,'#524f49');
      if(grade){railContact(base);railContact(deck);}
      if(aerial||aerialStation){
        trackage.recordStructure(rail,'girder',0,mid,base,aerialStation);
        trackage.recordStructure(rail,'deck',0,mid,deck,aerialStation);
      }
      for(const side of [-1,1]){
        const piece=(item,s=mid)=>trackage.record(rail,side,s,item);
        if(cutDrain && side===-1)besideDrain(-2.84,-.01,.17,.37,'#99a2a2');
        else if(!(grade&&low) && !onPlatform(mid)){
          const parapet=strip(2.84*side,-.01,.17,.37,'#99a2a2');
          if(aerial)trackage.recordStructure(rail,'parapet',side,mid,parapet,false);
        }
        const beam=strip(1.94*side,-.98,.46,.48,'#485e69');
        if(grade)railContact(beam);
        if(aerial||aerialStation)trackage.recordStructure(rail,'beam',side,mid,beam,aerialStation);
        // 分离轨腰、轨头与两线的枕木。损毁时只移除该股道命中的实例。
        for(const off of gauges)steel((j,y)=>track(j?b+.018:a-.018,off*side,y),piece);
        for(let j=0;j<2;j++){
          const t=j?(a+b)*.5:a;
          const wear=Math.imul((2*i+j)*3+side,0x9e3779b1)>>>29;
          const y=profile.sleeperTop-.137/2;
          piece(segment(track(t,.29*side,y),track(t,2.43*side,y),.206,.137,sleeper[wear],false,true),t);
          for(const off of gauges)piece(segment(track(t,(off-.155)*side,.042),track(t,(off+.155)*side,.042),.13,.035,clips[wear],false,true),t);
          // 渡线穿越两股道间隙时用长枕。按中心实际所属股道登记，不在损毁后留下一排短棍。
          for(const sw of switches){
            const d=(t-sw.at(0))*sw.dir;
            if(d<3||d>19||side!==(d<11?-sw.dir:sw.dir))continue;
            piece(segment(v(t,-.29,y),v(t,.29,y),.205,.136,sleeper[wear],false,true),t);
            for(const k of [-1,1]){
              const o=RailSection.pathOffset(sw,t)+k*profile.halfGauge;
              if(gauges.some(v=>Math.abs(v-Math.abs(o))<.22))continue;
              piece(segment(v(t,o-.14,.043),v(t,o+.14,.043),.113,.037,clips[wear],false,true),t);
            }
          }
        }
        const wire=strip(1.36*side,3.19,.035,.043,'#4a4e50',true);
        if(aerial||aerialStation)trackage.recordStructure(rail,'wire',side,mid,wire,aerialStation);
      }
      // 明挖段靠地面的护栏由挡墙承担。只有驶出槽口后才有高出轨面的围墙。
      if(low && (!rail.cut||b>rail.cut.end) && (grade||!onPlatform((a+b)/2))){
        // 引道只宽约六米，在站台平端处收窄。按端面裁切，避免站外留缝或站内多出围栏。
        let lo=rail.cut?Math.max(a,rail.cut.end):a,hi=b;
        for(const st of groundStops){
          if(b<=st.s-half || a>=st.s+half)continue;
          if(a<st.s-half)hi=st.s-half;
          else lo=st.s+half;
        }
        if(hi>lo)for(const k of [-1,1]){
          // 挡墙下沿也接到站台板，体型最小的金丝熊不会从两者的接缝钻进轨道。
          if(grade)railContact(segment(track(lo-.018,k*2.84,-.01),track(hi+.018,k*2.84,-.01),.17,.37,'#99a2a2'));
          const fence=segment(track(lo-.018,k*2.94,.62),track(hi+.018,k*2.94,.62),.14,1.3,'#657d81');
          segment(track(lo-.018,k*2.94,fenceHeight),track(hi+.018,k*2.94,fenceHeight),.14,.075,'#d6d7c3');
          railContact(fence);
          const A=track(lo,k*2.82,-.28),B=track(hi,k*2.82,-.28);
          if(Math.max(A.y,B.y)>.1){
            const wall=segment(pt(A.x,A.y/2,A.z),pt(B.x,B.y/2,B.z),.27,Math.max(A.y,B.y)+.25,'#859495');
            if(grade)railContact(wall);
          }
        }
      }
      if(rail.underground || a<rail.portal){
        const st=rail.stations.find(s=>Math.abs(s.s-(a+b)/2)<20.5);
        const wide=!!st,w=wide?8.64:3.62+extra;
        const finish=wide&&StationInterior.theme(city.stationIndex.hubOf(st));
        // The market stair descends through the old southern tunnel cap.
        // Behind the B3 end wall only the B4 train envelope needs a roof.
        const market=st?.id==='central-b',southEnd=market&&b+.055>st.s+14;
        const h=market?(southEnd?4.54:8.91):wide?10.4:4.49;
        // 地下梯井穿过隧道侧墙和顶板。按整段（含搭接）投影，不能只在
        // 站厅门中心挖一格，否则转角、第二跑与休息平台仍会被上层封住。
        const link=wide && StationEntry.layout(city,st),origin=st?.s??0,u=a-.055-origin,vEnd=b+.055-origin;
        const roof=wide?Math.min(w+.23,link.edge(u,vEnd)):w+.23;
        const side=st?.side||1;
        const wall=(o,y,width,high,c,glow=false)=>{
          const point=s=>v(s,o+(wide||!o?0:Math.sign(o)*(flare(s)-extra)),y);
          return segment(point(a-.055),point(b+.055),width+(extra&&!wide&&!o?.48:0),high,c,glow,false,
            wide&&!glow?lining:null);
        };
        wall(0,-.89,w*2+.4,.26,'#444e5a');
        wall(side*(roof-w-.23)/2,h,roof+w+.23,.33,'#46515c');
        for(const k of [-1,1]){
          const branch=st?.branches&&StationEntry.jinghu;
          // 北口穿过站盒侧墙。西侧通道向西出厅后折向北，同样只挖开站厅高度。
          const exits=branch&&k===-1&&((u<branch.music.hi&&vEnd>branch.music.lo)||
            (u< -8.25&&vEnd> -15.10));
          const opening=exits||wide && side===k && link.cut(u,vEnd);
          if(k===-1 && cutDrain){
            // 只在道床边切掉约一米的墙脚和线槽，隧道其余部分完整保留。
            const top=h+.065;
            wall(-w,(top+.85)/2,.31,top-.85,'#817f7d');
            besideDrain(-w,-.385,.31,2.47,'#817f7d');
            besideDrain(-3.28,.45,.26,.43,'#374756');
            wall(-(w-.19),1.44,.078,.22,rail.color,true);
            wall(-3.13,3.92,.89,.27,'#52656e');
            if(i%5===0)wall(-3.3,3.38,.115,.185,'#f6e5c1',true);
            continue;
          }
          const inset=side===k && roof<w+.23;
          if(opening || inset){
            wall(k*w,2.05,.31,6.16,finish.wall);
            // 站台层保持封闭，站厅层的墙退到梯井一侧，过梁不横穿梯段。
            if(!opening)wall(k*(roof-.16),(5.11+h)/2,.31,h-5.11,finish.wall);
            else if(!inset){
              const soffit=exits?8.64:8.355;
              wall(k*w,(soffit+h)/2,.31,h-soffit,'#798995');
            }
          }else wall(k*w,h*.5-.42,.31,h+.97,wide?finish.wall:'#817f7d');
          if(!opening)wall(k*(w-.19),1.44,.078,.22,rail.color,true);
          if(wide){
            wall(k*(w-.19),3.34,.115,.064,finish.base);
            if(!opening&&!inset)wall(k*(w-.19),7.05,.098,.07,finish.base);
            if(i%3===0)wall(k*2.59,4.79,.19,.08,'#ffefc0',true);
          }else{
            wall(k*(3.13+extra),3.92,.89,.27,'#52656e');
            wall(k*(3.28+extra),.45,.26,.43,'#374756');
            if(i%5===0)wall(k*(3.3+extra),3.38,.115,.185,'#f6e5c1',true);
          }
        }
        if(i>0 && wide!==onPlatform(a-(b-a)/2)){
          const prev=rail.stations.find(q=>Math.abs(q.s-(a-(b-a)/2))<20.5);
          if(prev?.id!=='central-b'){
            const top=market?8.91:10.44;
            segment(v(a,-8.7,(4.46+top)/2),v(a,8.7,(4.46+top)/2),.31,top-4.46,'#657683');
          }
          for(const k of [-1,1])segment(v(a,k*(3.6+flare(a)),1.83),v(a,k*8.7,1.83),.31,5.6,'#7c9498');
        }
      }
    }
    // 渡线与折返列车使用同一缓和曲线。望潮街两端分别设置一组道岔。
    for(const sw of switches){
      const center=t=>RailSection.pathOffset(sw,sw.at(t));
      for(let i=0;i<32;i++){
        const t=(i+.5)/32,shift=1.36-Math.abs(center(t)),lane=t<.5?-sw.dir:sw.dir;
        if(shift<.041)continue;
        const piece=item=>trackage.record(rail,lane,sw.at(t),item);
        for(const off of [-profile.halfGauge,profile.halfGauge]){
          const edge=(j,y)=>v(sw.at((i+j)/32),center((i+j)/32)+off,y);
          steel(edge,piece,Math.min(1,shift/.29),true);
        }
      }
      // 尖轨拉杆、转辙机、防护罩和辙叉护轨都跟随对应轨段移除。
      for(const j of [0,1]){
        const side=j?sw.dir:-sw.dir,s=sw.at(j? .87:.13);
        const piece=(a,b,w,h,c)=>trackage.record(rail,side,s,segment(v(...a),v(...b),w,h,c,false,true));
        const box=(o,y,l,w,h,c)=>piece([s-l/2,o*side,y],[s+l/2,o*side,y],w,h,c);
        box(2.476,-.015,.87,.38,.167,'#4d504b');
        box(2.476,.089,.81,.35,.041,'#c09241');
        box(2.476,.12,.54,.29,.024,'#65635a');
        for(const k of [-1,1])piece([s+k*.252,.67*side,.047],[s+k*.252,2.36*side,.047],.046,.028,'#373e45');
        const u=sw.at(j?.639:.361);
        for(const k of [-1,1]){
          const d=u+k*.87;
          const add=(a,b)=>trackage.record(rail,side,d,segment(v(...a),v(...b),.078,.074,'#9c9789',false,true));
          add([u,1.762*side,.084],[d,1.762*side,.084]);
          add([d,1.762*side,.084],[d+k*.31,1.663*side,.084]);
        }
      }
    }
    if(rail.drawEnd===rail.length){
      segment(v(L,-3.86,1.38),v(L,3.86,1.38),.45,6.1,'#637584');
    }
    // 尽头线止冲挡。望潮街红、绿共用轨道，中间不放车挡。
    for(const s of (rail.drawEnd===rail.length?[1.35,L-1.35]:[1.35])){
      for(const side of [-1,1]){
        const o=side*1.36;
        for(const k of [-1,1])segment(v(s-.56,o+k*.56,.12),v(s+.56,o+k*.56,.12),.22,.37,'#8f452d');
        segment(v(s,o-.89,.56),v(s,o+.89,.56),.25,.39,'#e76c3c');
        for(const k of [-1,1])segment(v(s,o+k*.27,.56),v(s,o+k*.66,.56),.27,.42,'#fff6ce',true);
        post(v(s,o,0),at(s).y+.76,at(s).y+1.06,.18,'#f85741',true);
      }
    }
    if(rail.stations[0].atGrade){
      railContact(segment(v(.12,-7.76,1.97),v(.12,7.76,1.97),.32,4.2,'#839597'));
      segment(v(.12,-7.77,4.11),v(.12,7.77,4.11),.5,.24,rail.color);
    }
    if(rail.underground || rail.portal){
      segment(v(0,-3.78,1.84),v(0,3.78,1.84),.36,5.5,'#536674');
    }
    if(rail.cut){
      // 西关明挖段：隧道口、挡土墙、栏杆与地形孔洞对齐。
      const r=rail.cut,bottom=at(rail.portal).y-1.63;
      const x=(r.x0+r.x1)*.5,len=r.x1-r.x0;
      for(const z of [r.z0-r.wall/2,r.z1+r.wall/2]){
        box(x,(bottom+.11)/2,z,len,.11-bottom,r.wall,'#83949a');
        box(x,.26,z,len,.075,.09,'#677782');
        box(x,r.guard-.05,z,len,.10,.14,'#a8b2b4');
        for(let j=r.x0;j<=r.x1;j+=2)box(j,r.guard/2,z,.09,r.guard,.09,'#60707c');
        cityPart(x,z,len,r.wall,bottom,r.guard-bottom);
      }
      const middle=(r.z0+r.z1)*.5,span=r.z1-r.z0;
      box(x,bottom,middle,len,.24,span+2*r.wall,'#485761');
      box(r.x1,(bottom+.14)/2,middle,.36,.14-bottom,span+2*r.wall,'#819198');
      railContact(box(r.x0,.53,middle,.57,1.08,span+2*r.wall,'#85959f'));
      for(let j=r.x0+4;j<r.x1;j+=8){
        const p=rail.at(rail.portal+j-r.x0);
        post(p,bottom,p.y-.68,1.11,'#637e89');
      }
    }
    for(let s=3;s<L;s+=18.5){
      if(onPlatform(s) || s<(rail.portal||0))continue;
      const side=Math.floor(s/18.5)%2?1:-1;
      const p=track(s,side*2.74,0);
      const aerial=!rail.underground && !rail.byGroundStation(s) && p.y>=2.2;
      const detail=(a,b,w,h,c)=>{
        const item=segment(track(s,...a),track(s,...b),w,h,c,false,true);
        if(aerial)trackage.recordStructure(rail,'mast',side,s,item);
      };
      detail([side*2.74,-.11],[side*2.74,.26],.286,.28,'#68747b');
      detail([side*2.74,.26],[side*2.74,.338],.225,.226,'#384d58');
      detail([side*2.74,3.013],[side*1.91,3.75],.062,.065,'#667174');
      const m1=post(p,p.y,p.y+3.83,.122,'#465861');
      const m2=segment(track(s,2.79*side,3.75),track(s,-1.83*side,3.75),.121,.128,'#58646c');
      if(aerial){
        trackage.recordStructure(rail,'mast',side,s,m1);
        trackage.recordStructure(rail,'mast',side,s,m2);
      }
      for(const e of [-1,1]){
        const drop=segment(track(s,1.36*e,3.72),track(s,1.36*e,3.19),.055,.06,'#4a595d',false,true);
        if(aerial)trackage.recordStructure(rail,'mast',side,s,drop);
        detail([e*1.36,3.337],[e*1.36,3.582],.113,.109,'#845445');
        for(const h of [3.36,3.455,3.55])detail([e*1.36,h],[e*1.36,h+.032],.167,.169,'#cfbd96');
      }
    }
    for(const support of rail.piers){
      const p=at(support.s,support.offset);
      const stop=rail.stations.find(st=>Math.abs(st.s-support.s)<20.5);
      const destructible=!rail.underground && !stop && p.y>=2.65;
      const stationPier=!rail.underground && stop && !stop.atGrade && !stop.underground &&
        stop.hubId!=='marina' && stop.id!==(TIDE_SITE.terminal.station) && p.y>=2.65;
      const drawPier=()=>{
        post(p,support.marine?-1.65:-.25,p.y-1.4,1.15,'#8898a1');
        if(support.marine)post(p,-1.06,.28,2.14,'#546876');
        else post(p,0,.7,1.6,'#546876');
        segment(track(support.s,-2.85,-1.39),track(support.s,2.85,-1.39),1.27,.55,'#819199');
        // The bearing plates straddle the existing longitudinal girders.
        // Use the same pier owner, leaving the deck independent on collapse.
        if(p.y>2.65){
          box(p.x,p.y-1.742,p.z,1.245,.155,1.245,'#657982');
          const foot=support.marine ? .28 : .7;
          box(p.x,foot+.046,p.z,1.276,.092,1.276,'#627582');
          for(const side of [-1,1]){
            const pad=(offset,h)=>track(support.s,offset*side,h);
            segment(pad(1.53,-1.111),pad(2.35,-1.111),1.17,.057,'#394954');
            segment(pad(1.59,-1.054),pad(2.29,-1.054),.97,.061,'#253640');
          }
        }
      };
      if(destructible){
        CITYPARTS.group('viaductPier',o=>{
          drawPier();
          o.railLine=rail.id;o.railS=support.s;
          o.beforeBreak=()=>trackage.collapsePier(rail,support,o);
        },'bay','street');
      }else if(stationPier){
        const physId=stop.shared?stop.hubId:stop.id;
        CITYPARTS.group('stationPier',o=>{
          drawPier();
          o.railLine=rail.id;o.railS=support.s;o.stationId=physId;
          o.beforeBreak=()=>stations.onStationBearingBroken(physId,o,p,support);
          stations.registerStationPier(physId,o,support);
        },'station','street');
      }else drawPier();
    }
  }
  city.railways.forEach(railbed);
  flush();
  stations.build({city,root,chunks:kit.chunks,cube,body,luminous,pt,box,segment,post,panel,solid,color,railContact,captureStation,
    carFinish:stationMaterial(true)});
  flush(body);
  finishSheet();
}
