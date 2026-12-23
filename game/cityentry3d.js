/* 车站垂直交通。a 指向街道，b 指向楼梯。轿厢、楼板开洞、踏步和
   角色脚下高度都使用城市规划里的同一组平台坐标。 */
const BAYENTRY=(function(){
  'use strict';
  const bottom=3.04,turn=6.53,outer=8.19,street=.13;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const ivory='#f4eee0',stone='#cfc8bb',steel='#9c9c98',wood='#a27550';
  const brass='#edbd6e',graphite='#413e3b',glow='#fff4d7';
  // 以真实连廊的中心线投影到站厅边缘。换乘层从侧面接入，长连桥只在
  // 桥头留口。近站的转角紧贴站厅，护栏需一直退到转角平台的外缘。
  const layouts=new WeakMap();
  const passage={center:2.29,edge:3.23,half:1.25};
  function layout(city,st){
    // 共站的反向里程没有独立梯井，沿用实体站厅的开口。
    if(st.shared)st=city.railStops.find(s=>s.id===st.hubId);
    let q=layouts.get(st);
    if(q)return q;
    const hub=city.stations.find(h=>h.id===st.hubId);
    const rail=city.railways.find(l=>l.id===st.lineId);
    // 并排的两座站台共用中间梯井。若另一条线从正面接入，整座
    // 转角平台（含电梯开门方向）沿 a 轴镜像，不能用侧向连廊近似。
    const door=st.door,length=Math.hypot(door.a,door.b);
    const axial=Math.abs(door.a)>=Math.abs(door.b),face=axial && door.a>0?1:-1;
    const da=door.a/length,db=door.b/length;
    const toward=axial?'a':'b',along=axial?'b':'a';
    const local=(u,v)=>{
      const p=rail.at(st.s+u,v*st.side);
      return city.entryLocal(hub,p.x,p.z);
    };
    const center=st.exitOffset||0;
    const sense=Math.sign(local(center+.5,st.exitDistance)[along])*(axial?1:-1);
    const connected=st.exitDistance-7.69<passage.edge+.25;
    const span=(lo,hi)=>sense>0?[center+lo,center+hi]:[center-hi,center-lo];
    const [lo,hi]=connected?span(-1.39,passage.edge+.04):span(-passage.half,passage.half);
    const [wellL,wellR]=span(-1.69,axial?outer+.18:1.69);
    const atWell=(a,b)=>a<wellR && b>wellL;
    // 弯道前后断面各量一次，雨棚和地下顶板均收到井壁外侧。
    function clearance(u){
      const p=local(u,st.exitDistance),n=local(u,st.exitDistance-1);
      return st.exitDistance-(p[toward]-face*1.65)/(p[toward]-n[toward]);
    }
    const edge=(a,b)=>atWell(a,b)?Math.min(clearance(a),clearance(b)):Infinity;
    // 连在一起的两块楼板可以斜着穿过。门口宽度不延伸到站台楼梯的洞口。
    const limit=sense>0?6-center:Infinity;
    const enter=t=>t>(connected?-1.06:-1.02) &&
      t<(connected?Math.min(st.id==='central-b'?2.99:2.79,limit-.24):1.02) && center+sense*t<5.80;
    // 两线斜交时，连廊会偏离梯井的局部轴。门槛和通行宽度按连廊
    // 自己的纵横向测量，长连桥远端仍能与站厅开口对齐。
    const bridge=(a,b,atDoor=false)=>{
      const depth=a*da+b*db;
      return depth>=(atDoor?length:axial?2.49:2.05) && depth<=length+.45 &&
        enter(face*(b*da-a*db));
    };
    q={lo,hi,connected,axial,face,edge,limit,enter,bridge,fromHall:u=>enter(sense*(u-center)),cut:(a,b)=>a<hi && b>lo};
    layouts.set(st,q);
    return q;
  }
  // 单跑的踏步数由楼高决定。脚落在踏面上，只有跨过踏步前缘时抬脚。
  const steps=rise=>Math.ceil(Math.abs(rise)/.366);
  function footY(from,to,b){
    const n=steps(to-from),t=clamp((b-bottom)/(turn-bottom),0,1)*n;
    const j=Math.round(t),k=clamp(.5+(t-j)/.68,0,1);
    return from+(to-from)*.5*(j-.5+k*k*(3-2*k))/n;
  }
  function build(hub,env){
    const {city,root,cube,body,luminous,segment,post,panel,solid,color,captureStation}=env;
    const levels=hub.accessLevels,ground=levels.findIndex(q=>q.id==='street');
    const {facing:f,stairSide:k}=hub;
    const at=(a,b,y)=>({...city.entryPoint(hub,a,b),y});
    const along=(a,b,c,y,w,h,mat,lit=false)=>segment(at(a,b,y),at(a,c,y),w,h,mat,lit);
    const across=(a,b,c,y,w,h,mat,lit=false)=>segment(at(a,c,y),at(b,c,y),w,h,mat,lit);
    const pier=(a,b,l,h,d,c)=>post(at(a,b,0),l,h,d,c);
    const low=levels[0].y,high=levels.at(-1).y+3.08;
    const lines=hub.lines.map(id=>city.railways.find(l=>l.id===id));
    const accent=lines[0].color;
    const stop=i=>city.railStops.find(st=>st.id===levels[i].id);
    const faces=levels.map(({id,marina},i)=>!id?0:i===ground||marina?1:layout(city,stop(i)).face);
    const floorLabel=i=>{
      if(levels[i].marina)return '帆影汇 3F · 餐饮商场';
      const st=stop(i);
      if(st?.id===TIDE_SITE.terminal.station)return 'A 机场快线 · 经 1 站台往 T1 出发厅';
      return !st?(hub.id==='marina'?'1F 商场 · 轮渡':'街面出口'):st.platforms.map(id=>city.railways.find(l=>
        l.stations.some(x=>x.id===id)).name).join(' / ')+'  站厅';
    };
    const destination=(i,dir)=>{
      for(let j=i+dir;levels[j];j+=dir)if(levels[j].id)return j;
      return -1;
    };
    function route(i){
      if(levels[i].marina)return {title:'帆影汇 3F · 餐饮',label:floorLabel(i),ink:brass};
      const st=stop(i);
      if(!st)return hub.id==='marina'?{title:'1F · 客轮',label:floorLabel(i),ink:brass}:
        {title:'出站',label:'街面出口',ink:brass};
      if(st.id===TIDE_SITE.terminal.station)return {title:'A  快线 / T1',label:floorLabel(i),ink:accent};
      const ls=lines.filter(l=>l.stations.some(s=>st.platforms.includes(s.id)));
      return {title:ls.map(l=>l.code).join(' / ')+'  '+(ls.length===1?ls[0].name:'同层换乘'),
        label:floorLabel(i),ink:ls[0].color};
    }
    // 转角处的短箭头和凸点从老鼠的低视角也能辨读。
    const arrow=(a,b,y,da,db,c)=>{
      for(const s of [-1,1])segment(at(a-da*.24-s*db*.17,b-db*.24+s*da*.17,y+.048),
        at(a,b,y+.048),.071,.019,c);
    };
    const dot=(a,b,y)=>along(a,b-.078,b+.078,y+.027,.156,.052,brass);
    const streetDir=ground===0?1:-1;
    const marina=levels.some(l=>l.marina);
    hub._entryItems=[];hub._entryParts=[];hub._entryBearings=[];hub._entryBrokenBearings=new Set();hub._entryRuined=false;
    const entryPanels=CITYPARTS.asset('stationShell','station');entryPanels.noIndex=true;
    hub._entryPanels=entryPanels;
    const entryPanel=(text,sub,p,dx,dz,w,h,bg,ink)=>{
      if(!marina && !CITYPARTS.current())CITYPARTS.frame(entryPanels,()=>panel(text,sub,p,dx,dz,w,h,bg,ink));
      else panel(text,sub,p,dx,dz,w,h,bg,ink);
    };
    const part=(type,fn,bearing=false,pos=null)=>{
      const o=CITYPARTS.group(type,fn,'station','street');
      o.hubId=hub.id;
      hub._entryParts.push(o);
      if(bearing){
        hub._entryBearings.push(o);
        o.beforeBreak=()=>BAYRAIL.onEntryBearingBroken(hub,o,pos||at(2,0,1.5));
      }
      return o;
    };
    // 站口门楣、无障碍引导线和两扇真实入口。
    const buildPavilion=()=>{
    along(2.92,-2.02,3.58,.064,3.12,.132,stone);
    if(!marina){
      part('stationCanopy',()=>{
        along(3.08,-2.04,3.61,3.23,2.92,.2,ivory);
        along(3.08,-1.94,3.54,3.108,2.78,.05,glow,true);
        // The northern arcade has a low lintel. Mount the board beyond
        // the canopy fascia, clear of its beam and the two supporting posts.
        const bay=hub.id==='central';
        panel(hub.name,lines.map(t=>t.code+'  '+t.name).join('   '),at(bay?4.65:4.48,.72,bay?2.94:3.2),
          f.x,f.z,bay?5.45:5.62,bay?.81:1.28,bay?'#143f47':'#303638');
        for(let i=0;i<lines.length;i++){
          along(4.5,-2.04+5.58*i/lines.length,-2.04+5.58*(i+1)/lines.length,2.49,.14,.11,lines[i].color,true);
        }
      });
      // 前部两根入口雨棚承重柱
      for(const b of [-1.86,3.48]){
        part('stationColumn',()=>pier(4.18,b,.15,3.26,.145,steel),true,at(4.18,b,1.5));
      }
    }else{
      for(const b of [-1.77,3.44])pier(4.42,b,3.55,6.12,.053,steel);
      panel(hub.name,lines.map(t=>t.code+'  '+t.name).join('   '),at(4.48,.72,3.03),
        f.x,f.z,5.62,1.03,'#11374a');
      for(let i=0;i<lines.length;i++){
        along(4.5,-2.04+5.58*i/lines.length,-2.04+5.58*(i+1)/lines.length,2.49,.14,.11,lines[i].color,true);
      }
    }
    for(const b of [0,2.22]){
      across(b?streetDir*.77:1.51,4.47,b,.148,.16,.036,brass);
      if(!b)along(1.72,-.47,.47,.149,.21,.037,brass);
      else for(const a of [2.18,3.43])arrow(a,b,street,-1,0,graphite);
    }
    entryPanel('直梯',marina?'R / A 站台 · 3F 餐饮':'',at(1.49,0,2.58),f.x,f.z,2,marina?.68:.53,graphite);
    const guides=[-1,1].filter(d=>levels[ground+d]).map(d=>
      route(destination(ground,d)).title+(d>0?' ↑':' ↓'));
    entryPanel('楼梯',guides.join('   '),at(1.56,2.25,2.48),f.x,f.z,1.49,.59,graphite);
    // 入口正对的是转角墙。把真正的去向标在低处，箭头朝向楼梯，颜色随线路。
    for(let j=0;j<guides.length;j++){
      const dir=ground===0 || j===1?1:-1,r=route(destination(ground,dir));
      const y=guides.length===1?1.1:.84+j*.60;
      entryPanel((k>0?'←  ':'')+guides[j]+(k<0?'  →':''),dir>0?'上行站厅':'下行站厅',
        at(-1.467,2.23,y),f.x,f.z,1.42,.52,graphite,r.ink);
    }
    if(!marina&&hub.id!=='central')part('stationSign',()=>{
      const flag=at(4.31,-2.20,0);
      post(flag,0,3.22,.127,graphite);
      lines.forEach((l,i)=>panel(l.code,'',at(4.31,-2.20,3.1-i*.74),f.x,f.z,.73,.69,l.color,'#17191b'));
    });
    // 梯井按各层连廊方向独立开门，随行轿门和层门分别滑动。
    for(const a of [-1.38,1.38])for(const b of [-1.37,1.37])pier(a,b,low-.23,high,.18,steel);
    for(const b of [-1.36,1.36])across(-1.35,1.35,b,(low+high)*.5,.13,high-low,'#969b99');
    along(0,-1.58,1.58,high,3.2,.18,graphite);
    for(let i=0;i<levels.length;i++){
      const {id,y}=levels[i],ceiling=levels[i+1]?.y??high;
      for(const face of [-1,1]){
        const open=face===faces[i],top=open?y+2.37:y;
        along(face*1.37,-1.38,1.38,(ceiling+top)*.5,.112,ceiling-top,'#989a95');
        if(!open)continue;
        for(const side of [-1,1]){
          along(face*1.39,side*1.035,side*1.38,y+1.18,.135,2.36,steel);
          pier(face*1.48,side*1.055,y,y+2.37,.045,ivory);
        }
        along(face*1.5,-1.07,1.07,y+2.38,.09,.07,glow,true);
        along(face*1.5,1.13,1.3,y+1.18,.13,.31,graphite);
        along(face*1.575,1.16,1.27,y+1.19,.026,.09,brass,true);
        if(i!==ground)panel('电梯  ↕','换乘 · 出口',at(face*1.5,0,y+2.77),-face*f.x,-face*f.z,2.48,.7,graphite);
      }
      // 每个平层、半层都有休息平台。站厅一侧是可自由步行的绕行连廊。
      along(0,1.34,bottom+.012,y-.091,3.12,.182,stone);
      along(0,1.42,bottom,y+2.69,2.86,.085,glow,true);
      if(id && i!==ground && !levels[i].marina){
        const st=stop(i),link=layout(city,st),face=link.face;
        const join=clamp(st.exitDistance-7.69,1.4,3.18),back=link.axial?-1.39:-3.09;
        along(face*2.28,back,3.08,y-.121,1.91,.252,stone);
        along(face*2.30,back,3.03,y+2.97,1.94,.14,ivory);
        along(face*2.36,back+.18,2.85,y+2.864,.18,.064,glow,true);
        along(face*2.3,link.axial?0:-2.29,2.24,y+.022,.16,.035,brass);
        const r=route(i),c=passage.center;
        // 连廊外侧连续护栏。站厅入口一侧只围两端，转角不横跨通道。
        const rail=(a,b,c,d)=>{
          segment(at(a,b,y+.52),at(c,d,y+.52),.098,1.04,stone);
          segment(at(a,b,y+1.06),at(c,d,y+1.06),.12,.083,wood);
          segment(at(a,b,y+.22),at(c,d,y+.22),.103,.047,r.ink);
        };
        across(face*c,-face*.77,2.23,y+.019,.16,.036,brass);
        dot(face*c,2.23,y);arrow(face*1.83,2.23,y,face,0,graphite);
        arrow(face*c,1.52,y,0,-1,graphite);
        panel(k*face<0?'站厅  →':'←  站厅',r.title,at(face*3.10,2.26,y+2.47),-face*f.x,-face*f.z,1.30,.50,graphite);
        if(link.axial){
          if(!link.connected)rail(face*3.18,passage.half,face*3.18,3.07);
          else if(link.limit<3.07)rail(face*3.18,link.limit,face*3.18,3.07);
          rail(face*join,-1.36,face*1.39,-1.36);
          across(face*c,face*1.37,0,y+.02,.16,.037,brass);
          dot(face*c,0,y);arrow(face*c,.58,y,0,-1,graphite);
        }else{
          across(-3.18,1.44,-2.31,y-.126,1.93,.25,stone);
          across(-3.18,1.44,-2.31,y+2.97,1.93,.14,ivory);
          across(-2.29,.05,-2.29,y+.025,.15,.04,brass);
          if(id==='central-b'){
            along(-3.19,-join,3.07,y+1.47,.14,2.96,stone);
            along(-3.1,-join,3.07,y+.58,.06,1.16,graphite);
            across(-3.19,-1.4,3.07,y+1.47,.14,2.96,stone);
            panel('←  换乘 R','海湾线  /  楼梯 · 直梯',at(0,-1.46,y+1.56),f.z*k,-f.x*k,2.25,.78,graphite);
          }else rail(-3.19,-join,-3.19,3.07);
          if(!link.connected)rail(-3.19,-3.15,-passage.half,-3.15);
          rail(1.38,-join,1.38,-1.37);
          dot(-c,-c,y);dot(0,-c,y);
          const dir=id==='central-b'?1:-1;
          arrow(-c,-1.64,y,0,dir,graphite);arrow(-.67,-c,y,-dir,0,graphite);
        }
        const bound=link.axial && link.limit>=3.07?join:3.18;
        if(bound>1.42)rail(face*bound,3.07,face*1.42,3.07);
        panel(k*face<0?'←  楼梯':'楼梯  →','换乘  ·  出站',at(face*2.25,2.97,y+1.77),-f.z*k,f.x*k,1.66,.71,graphite);
      }
      if(faces[i]!==-1)along(-1.53,1.4,bottom,y+1.32,.09,2.64,stone);
      if(faces[i]!==1)along(1.54,1.35,bottom,y+1.32,.105,2.64,y<0?stone:'#626568');
      if(!id)across(-.77,.77,2.23,y+.018,.16,.035,brass);
      for(const dir of [-1,1]){
        const a=.77*dir,to=destination(i,dir);
        if(to<0){
          for(const d of [-.69,0,.69])pier(a+d,bottom+.02,y,y+1.04,.057,steel);
          for(const height of [.28,.62,1.05])across(a-.715,a+.715,bottom+.02,y+height,.076,.076,height>1?wood:steel);
          continue;
        }
        const r=route(to);
        along(a,2.23,2.77,y+.017,.16,.034,brass);
        dot(a,2.23,y);
        for(let j=-3;j<=3;j++)along(a+j*.159,2.77,2.88,y+.021,.11,.042,brass);
        arrow(a,2.65,y,0,1,graphite);
        // 牌下留出净高，两跑在同一平层也有各自的目的地。
        if(id)panel(r.title+(dir>0?' ↑':' ↓'),'',at(a,3.005,y+2.35),f.z*k,-f.x*k,1.39,.39,graphite,r.ink);
      }
      if(id)panel(i===ground?(marina?'1F 商场 · 码头':'街面出口'):levels[i].marina?'3F 轨道大堂':'到达站厅',i===ground?hub.name:floorLabel(i),at(0,1.49,y+1.75),
        -f.z*k,f.x*k,2.04,.78,graphite);
    }
    // 两跑之间是可以转身的平层。中部扶手与碰撞边界共用 b 值。
    for(let i=0;i<levels.length-1;i++){
      const y=levels[i].y,Y=levels[i+1].y,half=(Y+y)*.5;
      along(0,turn-.013,outer,half-.092,3.12,.184,stone);
      along(0,turn+.08,outer-.12,half+2.62,2.97,.096,glow,true);
      const up=destination(i,1),down=destination(i+1,-1);
      // 两侧不同去向。沿来向看去，折返方向与梯井镜像关系保持一致。
      for(const dir of [-1,1]){
        const r=route(dir>0?up:down),left=dir*k<0;
        panel(r.title,(left?'←  ':'')+'转弯继续'+(dir>0?'上行':'下行')+(left?'':'  →'),
          at(.736*dir,outer-.114,half+1.32),-f.z*k,f.x*k,1.407,.58,graphite);
        across(.736*dir-.70,.736*dir+.70,outer-.081,half+.975,.076,.061,r.ink);
      }
      across(-.77,.77,7.31,half+.016,.145,.03,brass);
      for(const dir of [-1,1]){
        const y0=dir>0?y:Y,a=dir*.77;
        const n=steps(Y-y);
        for(let j=0;j<n;j++){
          const b=bottom+(turn-bottom)*j/n,c=bottom+(turn-bottom)*(j+1)/n;
          const h=y0+(half-y0)*(j+.5)/n;
          along(a,b-.007,c+.007,h-.128,1.50,.257,j%2?'#c1bcb2':'#cbc7bb');
          along(a,b,b+.048,h+.01,1.47,.022,'#e4bd79');
        }
        for(const edge of [dir*1.47,dir*.04]){
          segment(at(edge,bottom,y0+.89),at(edge,turn,half+.89),.067,.073,wood);
          for(let j=0;j<=4;j++){
            const h=y0+(half-y0)*j/4;
            pier(edge,bottom+(turn-bottom)*j/4,h-.09,h+.9,.058,steel);
          }
        }
        along(a,turn,7.31,half+.016,.145,.03,brass);
        dot(a,7.31,half);
      }
    }
    for(const a of [-1.56,1.56]){
      // 地面楼梯井两侧主承重角柱（与入口前柱共同构成站口 4 根承重柱）
      if(!marina){
        part('stationColumn',()=>pier(a,1.41,0,Math.min(high,3.35),.145,steel),true,at(a,1.41,1.5));
        if(low<0)pier(a,1.41,low-.23,0,.118,steel);
        if(high>3.35)pier(a,1.41,3.35,high,.118,steel);
        for(const b of [bottom,turn,outer])pier(a,b,low-.23,high,.118,steel);
      }else{
        for(const b of [1.41,bottom,turn,outer])pier(a,b,low-.23,high,.118,steel);
      }
      for(let i=0;i<levels.length;i++){
        const y=levels[i].y,h=(levels[i+1]?.y??high)-y;
        if(y<0)along(a,bottom,outer,y+h*.5,.14,h,stone);
        else if(!marina){
          part('stationWall',()=>{
            along(a,bottom,outer,y+.49,.14,.98,'#b5a89c');
            along(a,bottom,outer,y+h-.31,.14,.62,ivory);
            for(let b=bottom+.63;b<outer;b+=.88)pier(a,b,y+.97,y+h-.62,.077,steel);
            along(a,bottom,outer,y+.97,.163,.098,accent,true);
          });
        }else{
          along(a,bottom,outer,y+.49,.14,.98,'#b5a89c');
          along(a,bottom,outer,y+h-.31,.14,.62,ivory);
          for(let b=bottom+.63;b<outer;b+=.88)pier(a,b,y+.97,y+h-.62,.077,steel);
          along(a,bottom,outer,y+.97,.163,.098,accent,true);
        }
        if(y<0)along(a,bottom,outer,y+.97,.163,.098,accent,true);
      }
    }
    if(!marina && high>0){
      if(low<0)across(-1.59,1.59,outer,low*.5,.14,-low,stone);
      part('stationWall',()=>across(-1.59,1.59,outer,high*.5,.14,high,stone));
      part('stationCanopy',()=>along(0,1.40,outer,high,3.43,.18,ivory));
    }else{
      across(-1.59,1.59,outer,(low+high)*.5,.14,high-low,stone);
      along(0,1.40,outer,high,3.43,.18,ivory);
    }
    };
    if(!marina && captureStation)captureStation(hub._entryItems,buildPavilion);
    else buildPavilion();
    const centre=at(0,5.61,0),yaw=Math.atan2(f.x,f.z);
    solid(hub.shaft.x,hub.shaft.z,2.87,high,2.77,0,yaw);
    solid(centre.x,centre.z,5.19,high,3.07,0,yaw);
    return cabin(hub,env,ground,levels,faces);
  }

  // 同一轿厢来回服务所有停层，离站呼梯时也会实际运行，门未齐平不会打开。
  function cabin(hub,env,ground,levels,faces){
    const {root,cube,color,body}=env,{facing:f}=hub;
    const frame=new THREE.Group();frame.name='station:'+hub.id+':lift';
    frame.position.set(hub.shaft.x,0,hub.shaft.z);frame.rotation.y=Math.atan2(f.x,f.z);
    root.add(frame);
    const parts=[],doors=[],mat=new THREE.Matrix4();
    const box=(a,b,y,w,d,h,c)=>parts.push({a,b,y,w,d,h,c});
    box(0,0,-.104,2.57,2.56,.205,'#bbb3a4');
    box(0,0,2.54,2.5,2.57,.09,ivory);
    for(const side of [-1,1]){
      box(0,side*1.262,1.24,2.55,.075,2.56,'#b0aaa1');
      box(0,side*1.188,.85,2.38,.068,.065,steel);
      box(0,side*1.217,1.76,1.44,.024,1.01,'#dad6c8');
      box(0,side*.82,2.467,2.42,.24,.045,'#fffbe3');
      box(.71,side*1.195,1.14,.38,.038,1.23,graphite);
      for(let n=0;n<levels.length;n++)if(levels[n].id)
        box(.71,side*1.16,.79+n*.11,.104,.027,.071,n===ground?brass:ivory);
      box(side*1.23,0,2.40,.08,2.45,.23,graphite);
      for(const k of [-1,1])box(side*1.19,1.13*k,1.15,.11,.225,2.34,steel);
    }
    const shell=new THREE.InstancedMesh(cube,body,parts.length);
    shell.frustumCulled=false;frame.add(shell);
    parts.forEach(({a,b,y,w,d,h,c},i)=>{
      mat.makeScale(d,h,w);mat.setPosition(-hub.stairSide*b,y,a);
      shell.setMatrixAt(i,mat);shell.setColorAt(i,color(c));
    });
    const gate=(floor,dir,a)=>{
      for(const k of [-1,1]){
        const add=(b,y,w,h,d,col)=>doors.push({floor,dir,a,b:b*k,y,k,w,h,d,col});
        add(.51,1.145,1.013,2.29,.083,k>0?'#b3afa6':'#bfbab1');
        add(.043,1.15,.043,2.29,.095,graphite);
        add(.52,1.71,.83,.054,.095,brass);
      }
    };
    for(const dir of [-1,1])gate(-1,dir,1.256*dir);
    faces.forEach((dir,i)=>{if(dir)gate(i,dir,dir*1.392);});
    const leaves=new THREE.InstancedMesh(cube,body,doors.length);
    leaves.frustumCulled=false;frame.add(leaves);
    doors.forEach((d,i)=>leaves.setColorAt(i,color(d.col)));
    const cab={hub,levels,ground,faces,frame,level:ground,goal:ground,y:street,open:1,wait:0,phase:'open'};
    function render(){
      shell.position.y=cab.y;
      doors.forEach((d,i)=>{
        const face=faces[cab.level];
        const open=d.floor<0 ? d.dir===face?cab.open:0 : d.floor===cab.level?cab.open:0;
        // 两片门收到门框的侧袋里，不穿过相邻楼梯。
        const height=d.floor<0?cab.y:levels[d.floor].y;
        const w=d.w*(1-open*.96),b=d.b*(1-open*.96)+d.k*open*.997;
        mat.makeScale(w,d.h,d.d);mat.setPosition(-hub.stairSide*b,height+d.y,d.a);
        leaves.setMatrixAt(i,mat);
      });
      leaves.instanceMatrix.needsUpdate=true;
    }
    cab.reset=()=>{
      cab.level=cab.goal=ground;cab.y=levels[ground].y;cab.open=1;
      cab.elapsed=cab.duration=0;cab.phase='open';render();
    };
    cab.go=i=>{
      if(cab.phase!=='open'||i===cab.level||!levels[i]?.id)return false;
      cab.goal=i;cab.phase='closing';cab.elapsed=0;
      cab.duration=.61+Math.abs(levels[i].y-cab.y)/5.55;
      return true;
    };
    cab.tick=(dt,near)=>{
      frame.visible=near;
      if(cab.phase==='open'||!dt)return;
      if(cab.phase==='closing'){
        cab.open=Math.max(0,cab.open-dt*1.76);
        if(!cab.open)cab.phase='travel';
      }else if(cab.phase==='travel'){
        const f=clamp((cab.elapsed+=dt)/cab.duration,0,1),u=f*f*(3-2*f);
        cab.y=levels[cab.level].y+(levels[cab.goal].y-levels[cab.level].y)*u;
        if(f===1){cab.level=cab.goal;cab.phase='opening';}
      }else{
        cab.open=Math.min(1,cab.open+dt*1.76);
        if(cab.open===1)cab.phase='open';
      }
      render();
    };
    render();return cab;
  }
  return {bottom,turn,outer,passage,layout,footY,build,cabin};
})();
