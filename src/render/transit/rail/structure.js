function railwayStructure(city,kit,cityPart,drain,trackage,stations){
  const {root,cube,luminous,pt,box,segment,post,panel,solid,color,captureStation,flush,finishSheet}=kit;
  // Godot 读取材质属性。站房石材按世界尺寸取样，车厢烤漆随列车移动。
  function stationMaterial(car=false){
    const mat=new THREE.MeshStandardMaterial({
      roughness:car?.295:.63,metalness:car?.105:.022,
      color:car?0xffffff:0xfffbf5
    });
    SURFACE3.apply(mat,car?'mixedProp':'stone',car);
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
  function railbed(rail){
    const at=rail.at, L=rail.drawEnd,profile=RailSection.profile;
    const {half,retainingHeight}=city.railSection;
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
      const base=strip(0,-.48,city.railSection.bedWidth,.64,'#77848a');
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
        for(const off of gauges){
          // 轨头朝上受光，凹进去的轨腰在小动物的视角里保持暗部。
          piece(strip(off*side,.037,.089,.125,'#656159'));
          piece(strip(off*side,profile.railTop-profile.railHeight/2,profile.railWidth,profile.railHeight,'#e5e3d6'));
        }
        for(let j=0;j<2;j++){
          const t=j?(a+b)*.5:a;
          const wear=Math.imul((2*i+j)*3+side,0x9e3779b1)>>>29;
          const y=profile.sleeperTop-.137/2;
          piece(segment(track(t,.29*side,y),track(t,2.43*side,y),.206,.137,sleeper[wear],false,true),t);
          for(const off of gauges)piece(segment(track(t,(off-.155)*side,.028),track(t,(off+.155)*side,.028),.13,.05,clips[wear],false,true),t);
        }
        const wire=strip(1.36*side,3.19,.035,.043,'#4a4e50',true);
        if(aerial||aerialStation)trackage.recordStructure(rail,'wire',side,mid,wire,aerialStation);
      }
      if(low && (grade||!onPlatform((a+b)/2))){
        // 引道只宽约六米，在站台平端处收窄。按端面裁切，避免站外留缝或站内多出围栏。
        let lo=a,hi=b;
        for(const st of groundStops){
          if(b<=st.s-half || a>=st.s+half)continue;
          if(a<st.s-half)hi=st.s-half;
          else lo=st.s+half;
        }
        if(hi>lo)for(const k of [-1,1]){
          // 挡墙下沿也接到站台板，体型最小的金丝熊不会从两者的接缝钻进轨道。
          if(grade)railContact(segment(track(lo-.018,k*2.84,-.01),track(hi+.018,k*2.84,-.01),.17,.37,'#99a2a2'));
          const fence=segment(track(lo-.018,k*2.94,.62),track(hi+.018,k*2.94,.62),.14,1.3,'#657d81');
          segment(track(lo-.018,k*2.94,1.31),track(hi+.018,k*2.94,1.31),.14,.075,'#d6d7c3');
          if(grade)railContact(fence);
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
          return segment(point(a-.055),point(b+.055),width+(extra&&!wide&&!o?.48:0),high,c,glow);
        };
        wall(0,-.89,w*2+.4,.26,'#444e5a');
        wall(side*(roof-w-.23)/2,h,roof+w+.23,.33,'#46515c');
        for(const k of [-1,1]){
          const opening=wide && side===k && link.cut(u,vEnd);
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
            wall(k*w,2.05,.31,6.16,'#c3b7a3');
            // 站台层保持封闭，站厅层的墙退到梯井一侧，过梁不横穿梯段。
            if(!opening)wall(k*(roof-.16),(5.11+h)/2,.31,h-5.11,'#c3b7a3');
            else if(!inset)wall(k*w,(8.355+h)/2,.31,h-8.355,'#798995');
          }else wall(k*w,h*.5-.42,.31,h+.97,wide?'#c3b7a3':'#817f7d');
          if(!opening)wall(k*(w-.19),1.44,.078,.22,rail.color,true);
          if(wide){
            if(!opening)wall(k*(w-.19),3.34,.115,.16,'#ded4be');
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
    for(const dir of [1,-1]){
      const st=rail.stations[dir===1?0:rail.stations.length-1];
      const cross=(t,o)=>v(st.s+dir*(17+22*t),dir*1.36*(2*t*t*(3-2*t)-1)+o,.052);
      for(const o of [-.6,.6])for(let i=0;i<28;i++){
        const t=(i+.5)/28;
        trackage.record(rail,t<.5?-dir:dir,st.s+dir*(17+22*t),segment(cross(i/28,o),cross((i+1)/28,o),.089,.16,'#d1cdc3'));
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
    if(rail.portal && !rail.underground){
      // 西关明挖段：隧道口、挡土墙、栏杆与地形孔洞对齐。
      const r=city.railCut;
      const x=(r.x0+r.x1)*.5,len=r.x1-r.x0;
      for(const z of [r.z0,r.z1]){
        box(x,-2.87,z,len,.01,.46,'#7d878a');
        box(x,-2.59,z,len,5.42,.38,'#83949a');
        box(x,.58,z,len,.1,.12,'#677782');
        box(x,1.08,z,len,.11,.15,'#a8b2b4');
        for(let j=r.x0;j<=r.x1;j+=2)box(j,.58,z,.09,1.08,.09,'#60707c');
      }
      const middle=(r.z0+r.z1)*.5,span=r.z1-r.z0;
      box(x,-5.31,middle,len,.24,span+.24,'#485761');
      box(r.x1,-2.42,middle,.36,5.34,span+.31,'#819198');
      box(r.x0,.53,middle,.57,1.08,span+.32,'#85959f');
      for(let j=r.x0+4;j<r.x1;j+=8){
        const p=rail.at(rail.portal+j-r.x0);
        post(p,-5.31,p.y-.68,1.11,'#637e89');
      }
    }
    for(let s=3;s<L;s+=18.5){
      if(onPlatform(s) || s<(rail.portal||0))continue;
      const side=Math.floor(s/18.5)%2?1:-1;
      const p=track(s,side*2.74,0);
      const aerial=!rail.underground && !rail.byGroundStation(s) && p.y>=2.2;
      const m1=post(p,p.y,p.y+3.83,.122,'#465861');
      const m2=segment(track(s,2.79*side,3.75),track(s,-1.83*side,3.75),.121,.128,'#58646c');
      if(aerial){
        trackage.recordStructure(rail,'mast',side,s,m1);
        trackage.recordStructure(rail,'mast',side,s,m2);
      }
      for(const e of [-1,1]){
        const drop=segment(track(s,1.36*e,3.72),track(s,1.36*e,3.19),.055,.06,'#4a595d',false,true);
        if(aerial)trackage.recordStructure(rail,'mast',side,s,drop);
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
  const body=stationMaterial();
  stations.build({city,root,cube,body,luminous,pt,box,segment,post,panel,solid,color,railContact,captureStation,
    carFinish:stationMaterial(true)});
  flush(body);
  finishSheet();
}
