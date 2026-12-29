// 与站厅、换乘通道共用 StationEntry 的开口、踏步和梯井。
const StationEntryModel=(()=>{
  const {bottom,turn,outer,street,passage,layout,steps}=StationEntry;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const ivory='#f4eee0',steel='#9c9c98';
  const brass='#edbd6e',graphite='#413e3b',glow='#fff4d7';
  function build(hub,env,onBearingBroken){
    const {city,segment,post,solid,captureStation}=env;
    const decor=StationInterior.kit(env,hub);
    const {wall:stone,base:wood,ink:graphite}=decor;
    const levels=hub.accessLevels,ground=levels.findIndex(q=>q.id==='street');
    const {facing:f,stairSide:k}=hub;
    const at=(a,b,y)=>({...city.entryPoint(hub,a,b),y});
    // 相机与建模共用同一批墙板、踏步和休息平台，记录绝对高度以区分上下层。
    const lens=(a,b,d,w,y,h)=>{
      if(!design||h<.06||Math.min(d,w)<.06)return;
      design.well.box(a,b,d,w,y-h/2,y+h/2,false,CITYPARTS.current()||entryPanels);
    };
    const along=(a,b,c,y,w,h,mat,lit=false)=>{
      lens(a,(b+c)/2,w,Math.abs(c-b),y,h);
      return segment(at(a,b,y),at(a,c,y),w,h,mat,lit);
    };
    const across=(a,b,c,y,w,h,mat,lit=false)=>{
      lens((a+b)/2,c,Math.abs(b-a),w,y,h);
      return segment(at(a,c,y),at(b,c,y),w,h,mat,lit);
    };
    const lamp=env.stationLights(env.root,null,hub);
    const pier=(a,b,l,h,d,c)=>{
      if(design&&l<.33&&h>.23&&!CITYPARTS.current())
        return CITYPARTS.frame(entryPanels,()=>post(at(a,b,0),l,h,d,c));
      return post(at(a,b,0),l,h,d,c);
    };
    const low=levels[0].y,high=levels.at(-1).y+3.08;
    const lines=hub.lines.map(id=>city.stationIndex.lines.get(id));
    const accent=lines[0].color;
    const stop=i=>city.stationIndex.levels.get(levels[i].id);
    const faces=levels.map(({id,marina,venue},i)=>!id?0:i===ground||marina||venue?1:hub.branch?hub.face:layout(city,stop(i)).face);
    const destination=(i,dir)=>{
      for(let j=i+dir;levels[j];j+=dir)if(levels[j].id)return j;
      return -1;
    };
    function route(i){
      if(levels[i].venue)return {title:'3F 观众环廊',ink:brass};
      if(hub.branch&&i===ground)return {title:hub.label,ink:brass};
      if(levels[i].marina)return {title:'帆影汇 3F · 餐饮',ink:brass};
      const st=stop(i);
      if(!st)return hub.id==='marina'?{title:'1F · 客轮',ink:brass}:
        {title:'出站',ink:brass};
      if(st.id===TIDE_SITE.terminal.station)return {title:'A  快线 / T1',ink:accent};
      const ls=lines.filter(l=>l.stations.some(s=>st.platforms.includes(s.id)));
      return {title:ls.map(l=>l.code).join(' / ')+'  '+(ls.length===1?ls[0].name:'同层换乘'),
        ink:ls[0].color};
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
    // 门牌只朝来人方向，背面不再把反向的箭头投到另一条梯段。
    const entryPanel=(text,sub,p,dx,dz,w,h,bg,ink)=>{
      const paint=()=>env.panel(text,sub,p,dx,dz,w,h,bg,ink,null,true);
      if(!marina&&!CITYPARTS.current())CITYPARTS.frame(entryPanels,paint);
      else paint();
    };
    const panel=entryPanel;
    const part=(type,fn,bearing=false,pos=null)=>{
      const o=CITYPARTS.group(type,fn,'station','street');
      o.hubId=hub.id;
      hub._entryParts.push(o);
      if(bearing){
        hub._entryBearings.push(o);
        o.beforeBreak=()=>onBearingBroken(hub,o,pos||at(2,0,1.5));
      }
      return o;
    };
    const design=StationExterior.enabled(city,hub)?StationExterior.entrance(env,hub,part,faces.slice(ground)):null;
    // 站口门楣、无障碍引导线和两扇真实入口。
    const buildPavilion=()=>{
    const {back,front,left,right,thickness,strip}=hub.branch?StationEntry.branchApron:StationEntry.apron;
    const middle=(back+front)/2,pavingY=StationEntry.apronTop(hub);
    along(middle,left,right,pavingY-thickness/2-.004,front-back,thickness,'#9b9c96');
    // 拼缝和边口嵌入基板，所有装饰随站口原有的破坏批次移除。
    const paving=['#abaeac','#b6b5ac','#adaea4','#b3aca1'];
    const da=(front-back)/4,db=(right-left)/7;
    for(let i=0;i<4;i++)for(let j=0;j<7;j++){
      const a=back+(i+.5)*da,b=left+j*db;
      segment(at(a,b+.007,pavingY-.011),at(a,b+db-.007,pavingY-.011),da-.014,.022,
        paving[(i*7+j*5+i*j)%4],false,true);
    }
    along(front-.022,left,right,pavingY-.032,.044,.068,steel);
    if(hub.branch){
      const trim=StationEntry.jinghu[hub.branch].color;
      const inside=hub.branch==='stadium';
      const y=inside?2.91:3.23;
      along(2.25,left,right,y,1.79,.16,ivory);
      along(front-.05,left,right,y-.13,.10,.12,trim,true);
      lamp(along(2.31,left+.18,right-.18,y-.118,.32,.05,glow,true),street,1);
      entryPanel('B04  '+hub.name,inside?'站厅  ↓    观众环廊  ↑':'中央线  ·  站厅  ↓',
        at(front,.8,y-.465),f.x,f.z,4.38,.68,'#154756');
    }else if(design){
      // 原有照明系统继续跟踪檐下灯和顶棚的损毁状态。
      CITYPARTS.frame(design.use('canopy'),()=>{
        const y=hub.id==='old'?2.90:3.09;
        lamp(along(2.83,-1.15,2.91,y,.10,.04,glow,true),street,1.06);
      });
    }else if(!marina){
      part('stationCanopy',()=>{
        along(3.08,-2.04,3.61,3.23,2.92,.2,ivory);
        lamp(along(3.08,-1.94,3.54,3.108,2.78,.05,glow,true),street,1.06);
        // The northern arcade has a low lintel. Mount the board beyond
        // the canopy fascia, clear of its beam and the two supporting posts.
        const bay=hub.id==='central';
        // 西关的站名与两条线的编号已经挂在北拱门上。雨棚保留线路色条。
        if(hub.id!=='west')panel(hub.name,lines.map(t=>t.code+'  '+t.name).join('   '),at(bay?4.65:4.48,.72,bay?2.94:3.2),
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
      const start=b?streetDir*.77:1.51;
      across(start,front-.01,b,pavingY+(strip-.003)/2,.16,strip-.003,brass);
      for(const side of [-1,1])segment(at(start,b+side*.044,pavingY+strip-.001),
        at(front-.012,b+side*.044,pavingY+strip-.001),.021,.007,'#b28134',false,true);
      if(!b)for(const side of [-1,1])along(1.72,.08*side,.47*side,pavingY+strip/2,.21,strip,brass);
      else for(const a of hub.branch?[2.18]:[2.18,3.43]){
        // 嵌入式导向箭头，避免两翼悬在窄盲道以外。
        for(const side of [-1,1])segment(at(a+.133,b+side*.051,pavingY+strip),
          at(a,b,pavingY+strip),.032,.009,graphite,false,true);
      }
    }
    // 灯具前沿在 a=1.545，门楣前沿在 1.628。标牌装在门楣外侧，留出整扇门。
    for(const [b,w,name] of [[0,2,'直梯'],[2.23,1.435,'楼梯']]){
      CITYPARTS.frame(entryPanels,()=>{
        along(1.593,b-w/2-.018,b+w/2+.018,2.625,.132,.442,graphite);
        along(1.662,b-w/2,b+w/2,2.423,.018,.026,decor.trim);
        panel(name,'',at(1.639,b,2.642),f.x,f.z,w,.361,graphite);
      });
    }
    // 只在转角给出实际能到达的线路。上下行并列在一块墙牌上。
    const guides=[];
    for(const dir of [-1,1]){
      const dest=destination(ground,dir);
      if(dest>=0)guides.push(route(dest).title+(dir>0?' ↑':' ↓'));
    }
    if(guides.length){
      const turnGuide=s=>k>0?'←  '+s:s+'  →';
      entryPanel(turnGuide(guides[0]),guides[1]?turnGuide(guides[1]):'',
        at(-1.456,2.23,1.405),f.x,f.z,1.397,guides.length>1?.693:.422,graphite);
    }
    if(!design&&!marina&&!hub.branch&&hub.id!=='central')part('stationSign',()=>{
      const flag=at(4.31,-2.20,0);
      post(flag,0,3.22,.127,graphite);
      lines.forEach((l,i)=>panel(l.code,'',at(4.31,-2.20,3.1-i*.74),f.x,f.z,.73,.69,l.color,'#17191b'));
    });
    // 梯井按各层连廊方向独立开门，随行轿门和层门分别滑动。
    for(const a of [-1.38,1.38])for(const b of [-1.37,1.37])pier(a,b,low-.23,high,.18,steel);
    for(const b of [-1.36,1.36])across(-1.35,1.35,b,(low+high)*.5,.13,high-low,stone);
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
        lamp(along(face*1.5,-1.07,1.07,y+2.38,.09,.07,glow,true),y,.43);
        along(face*1.5,1.13,1.3,y+1.18,.13,.31,graphite);
        along(face*1.575,1.16,1.27,y+1.19,.026,.09,brass,true);
        // 从门楣挑出标牌，避开门灯。上沿 2.79 m 低于连廊灯带，下沿保留 2.23 m 净高。
        if(i!==ground){
          for(const b of [-.77,.77])across(face*1.42,face*1.88,b,y+2.72,.04,.04,steel);
          along(face*1.866,-1.06,1.06,y+2.51,.083,.533,graphite);
          panel('直梯',hub.lines.length>1?'换乘 · 出口':'街面出口',at(face*1.89,0,y+2.51),face*f.x,face*f.z,2.10,.509,graphite);
        }
      }
      // 每个平层、半层都有休息平台。站厅一侧是可自由步行的绕行连廊。
      along(0,1.34,bottom+.012,y-.091,3.12,.182,stone);
      lamp(along(0,1.42,bottom,y+2.69,2.86,.085,glow,true),y,1.16);
      if(levels[i].venue){
        along(1.51,-1.41,bottom,y-.091,.30,.182,stone);
        entryPanel('体育场 3F','西侧观众环廊',at(1.63,2.22,y+2.43),-f.x,-f.z,1.43,.45,graphite);
      }
      if(id && i!==ground && !levels[i].marina && !hub.branch){
        const st=stop(i),link=layout(city,st),face=link.face;
        const join=clamp(st.exitDistance-7.69,1.4,3.18),back=link.axial?-1.39:-3.09;
        along(face*2.28,back,3.08,y-.121,1.91,.252,stone);
        along(face*2.30,back,3.03,y+2.97,1.94,.14,ivory);
        lamp(along(face*2.36,back+.18,2.85,y+2.864,.18,.064,glow,true),y,.86);
        along(face*2.3,link.axial?0:-2.29,2.24,y+.022,.16,.035,brass);
        const r=route(i),c=passage.center;
        // 连廊外侧连续护栏。站厅入口一侧只围两端，转角不横跨通道。
        const rail=(a,b,c,d)=>{
          segment(at(a,b,y+.52),at(c,d,y+.52),.098,1.04,stone);
          segment(at(a,b,y+1.06),at(c,d,y+1.06),.12,.083,wood);
          segment(at(a,b,y+.22),at(c,d,y+.22),.103,.047,r.ink);
          if(y<0){
            // The retaining wall continues above the handrail underground.
            // In the elevated halls this same opening is an outdoor view.
            segment(at(a,b,y+2.008),at(c,d,y+2.008),.091,1.87,ivory);
            segment(at(a,b,y+1.47),at(c,d,y+1.47),.096,.151,r.ink);
            segment(at(a,b,y+2.79),at(c,d,y+2.79),.108,.085,steel);
          }
        };
        across(face*c,-face*.77,2.23,y+.019,.16,.036,brass);
        dot(face*c,2.23,y);arrow(face*1.83,2.23,y,face,0,graphite);
        arrow(face*c,1.52,y,0,-1,graphite);
        panel(k*face<0?'站厅  →':'←  站厅',r.title,at(face*3.10,2.26,y+2.47),-face*f.x,-face*f.z,1.30,.50,graphite);
        if(link.axial){
          if(id==='west'){
            across(-2.29,-3.18,2.23,y+.019,.16,.036,brass);
            arrow(-3.04,2.23,y,-1,0,graphite);
          }else if(!link.connected)rail(face*3.18,passage.half,face*3.18,3.07);
          else if(link.limit<3.07)rail(face*3.18,link.limit,face*3.18,3.07);
          // 西关上层转角的东侧接钟楼检修梯，保留轿门旁一小段护栏。
          if(id==='west'){
            rail(-1.95,-1.36,-1.39,-1.36);
            along(-2.55,-1.35,0,y+.019,.16,.036,brass);
            arrow(-2.55,-1.15,y,0,-1,graphite);
            panel('钟楼检修梯','湾心里',at(-2.55,-1.34,y+2.46),-f.z*k,f.x*k,1.17,.52,graphite,brass);
          }else rail(face*join,-1.36,face*1.39,-1.36);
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
          if(id!=='west-g')rail(1.38,-join,1.38,-1.37);
          dot(-c,-c,y);dot(0,-c,y);
          const dir=id==='central-b'?1:-1;
          arrow(-c,-1.64,y,0,dir,graphite);arrow(-.67,-c,y,-dir,0,graphite);
        }
        const bound=link.axial && link.limit>=3.07?join:3.18;
        if(bound>1.42)rail(face*bound,3.07,face*1.42,3.07);
        if(bound>2.9)panel(k*face<0?'楼梯  →':'←  楼梯','',at(face*2.25,2.967,y+1.69),f.z*k,-f.x*k,1.47,.457,graphite);
      }
      // 地下层的梯间侧墙封至上层板底。开门侧在通道吊顶以上仍需封梁。
      const wallH=design||y<0?ceiling-y:2.64;
      if((design||y<0)&&faces[i]&&wallH>2.9){
        const h=hub.branch?3.025:2.9;
        if(wallH>h)along(faces[i]*1.54,1.36,bottom,y+(h+wallH)/2,.14,wallH-h,stone);
      }
      if(design&&i===ground)design.contact(entryPanels,-1.53,(1.36+bottom)/2,.09,bottom-1.36,0,ceiling);
      if(faces[i]!==-1)along(-1.53,1.36,bottom,y+wallH/2,.09,wallH,stone);
      if(id==='west'||id==='west-g'){
        // 北口与梯井并排，保留两侧角柱和原有楼梯净宽。
        along(1.54,1.35,bottom,y+2.46,.105,.52,graphite);
        panel(id==='west'?'钟表修配廊':'4F 茶园','湾心里',at(1.47,2.23,y+2.46),-f.x,-f.z,1.41,.48,graphite,brass);
        across(.77,1.56,2.23,y+.019,.16,.036,brass);
        arrow(1.39,2.23,y,1,0,graphite);
      }else if(faces[i]!==1)along(1.54,1.35,bottom,y+wallH/2,.105,wallH,stone);
      if(!id)across(-.77,.77,2.23,y+.018,.16,.035,brass);
      for(const d of [-1,1])if(faces[i]!==d && !(d===1&&(id==='west'||id==='west-g'))){
        along(d*1.472,1.44,bottom,y+.361,.026,.708,wood);
        along(d*1.468,1.44,bottom,y+.74,.023,.043,decor.trim);
      }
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
        // 中间层能选两个方向才需要分道牌。其余楼层沿地面箭头走。
        if(id&&i!==ground&&levels[i-1]&&levels[i+1]){
          across(a-.687,a+.687,bottom-.041,y+2.365,.061,.387,graphite);
          panel(r.title+(dir>0?' ↑':' ↓'),'',at(a,bottom-.071,y+2.365),f.z*k,-f.x*k,1.355,.359,graphite,r.ink);
        }
      }
      if(id){
        const title=i===ground?(marina?'商场 · 轮渡':'街面出口'):route(i).title;
        const label=faces[i]*k>0?title+'  →':'←  '+title;
        // 末层只有一跑来人，向这跑偏移以避开梯段中心的扶手。
        const offset=i===0?.503:i===levels.length-1?-.503:0;
        across(-1.327,1.327,1.433,y+.386,.023,.772,wood);
        across(-1.327,1.327,1.438,y+.809,.028,.043,decor.trim);
        entryPanel(label,'',at(offset,1.453,y+1.616),-f.z*k,f.x*k,offset?1.565:2.145,.481,graphite);
      }
    }
    // 地下梯井的最低层没有下一跑。封实底板和转角基座，栏杆下不再直通模型外。
    if(low<0||design)along(0,bottom,outer,low-.11,3.12,.216,stone);
    if(low<0){
      const top=(low+levels[1].y)*.5-.12;
      along(0,turn,outer,(low+top)*.5,3.06,top-low,stone);
    }
    // 两跑之间是可以转身的平层。中部扶手与碰撞边界共用 b 值。
    for(let i=0;i<levels.length-1;i++){
      const y=levels[i].y,Y=levels[i+1].y,half=(Y+y)*.5;
      along(0,turn-.013,outer,half-.092,3.12,.184,stone);
      lamp(along(0,turn+.08,outer-.12,half+2.62,2.97,.096,glow,true),half,1.16);
      // 每个入口只在最靠近街面的一个转角留本站图案。其余层保持素墙。
      const endOwner=design&&i>=ground?design.use('end'):entryPanels;
      CITYPARTS.frame(endOwner,()=>{
        across(-1.489,1.489,outer-.083,half+.361,.029,.732,wood);
        across(-1.489,1.489,outer-.088,half+.739,.03,.042,decor.trim);
        if(i===Math.min(ground,levels.length-2))
          decor.draw(at(-1.027,outer-.091,half+1.443),at(1.027,outer-.091,half+1.443),.509);
      });
      across(-.77,.77,7.31,half+.016,.145,.03,brass);
      for(const dir of [-1,1]){
        const y0=dir>0?y:Y,a=dir*.77;
        const n=steps(Y-y);
        for(let j=0;j<n;j++){
          const b=bottom+(turn-bottom)*j/n,c=bottom+(turn-bottom)*(j+1)/n;
          const h=y0+(half-y0)*(j+.5)/n;
          const fill=low<0&&!i&&dir>0,base=fill?low-.025:h-.2565;
          along(a,fill?b:b-.007,fill?c:c+.007,(h+.0005+base)/2,design?1.54:1.50,h+.0005-base,ivory);
          along(a,b,b+.048,h+.01,1.47,.022,brass);
        }
        for(const edge of [dir*1.47,dir*.04]){
          segment(at(edge,bottom,y0+.89),at(edge,turn,half+.89),.067,.073,wood);
          if(edge===dir*1.47){
            // Keep the two recessed lenses between the outer rail posts.
            const lens=t=>at(edge,bottom+(turn-bottom)*t,y0+(half-y0)*t+.835);
            for(const t of [.375,.625]){
              const p=lens(t-.065),q=lens(t+.065);
              lamp(segment(p,q,.061,.018,glow,true),Math.min(p.y,q.y)-.835,.42);
            }
          }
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
      if(!marina&&!hub.branch){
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
        else if(design){
          const o=design.use('side',Math.sign(a),i-ground);
          const base=i===ground?0:y,top=y+h;
          CITYPARTS.frame(o,()=>{
            along(Math.sign(a)*1.53,bottom,outer,(base+top)/2,.082,top-base,stone);
          });
          if(i===ground)design.contact(o,Math.sign(a)*1.55,(bottom+outer)/2,.122,outer-bottom,0,top);
        }else{
          const wall=()=>{
            along(a,bottom,outer,y+.49,.14,.98,wood);
            along(a,bottom,outer,y+.98+(h-1.6)/2,.103,h-1.6,stone);
            along(a,bottom,outer,y+h-.31,.14,.62,ivory);
            along(a,bottom,outer,y+.97,.163,.041,decor.trim);
            if(i===ground && a>0){
              // Face the street on either stair handedness. Leave the gate and tactile path clear.
              const mid=4.68,height=y+1.39;
              along(a+.115,mid-1,mid+1,height,.092,1.62,graphite);
              const map=(g,w,h)=>StationDiagram.paint(g,StationDiagram.network(city.stationIndex),hub.hubId||hub.id,w,h);
              entryPanel(map,'',at(a+.136,mid,height),f.x,f.z,1.90,1.52,graphite);
            }
          };
          if(marina||hub.branch)wall();
          else part('stationWall',wall);
        }
        if(y<0||design){
          const d=Math.sign(a),owner=y<0?entryPanels:design.use('side',d,i-ground);
          CITYPARTS.frame(owner,()=>{
            // 贴紧梯井内衬，所有装饰均在现有扶手外。分层挂在对应的可破坏墙板上。
            const A=d*1.48;
            along(A,bottom,outer,y+.369,.022,.738,wood);
            along(A,bottom,outer,y+.756,.024,.031,decor.trim);
          });
        }
      }
    }
    if(!marina && !hub.branch && high>0){
      if(low<0)across(-1.59,1.59,outer,low*.5,.14,-low,stone);
      if(design){
        const end=design.use('end');
        CITYPARTS.frame(end,()=>across(-1.57,1.57,outer,high*.5,.12,high,stone));
        design.contact(end,0,outer,3.14,.12,0,high);
        CITYPARTS.frame(design.use('roof'),()=>along(0,1.40,outer,high-.07,3.14,.12,ivory));
        design.draw();
      }else{
        part('stationWall',()=>across(-1.59,1.59,outer,high*.5,.14,high,stone));
        part('stationCanopy',()=>along(0,1.40,outer,high,3.43,.18,ivory));
      }
    }else{
      across(-1.59,1.59,outer,(low+high)*.5,.14,high-low,stone);
      along(0,1.40,outer,high,3.43,.18,ivory);
    }
    };
    if(!marina && captureStation)captureStation(hub._entryItems,buildPavilion);
    else buildPavilion();
    if(design){
      // 街面只围住井道两侧和后壁，正门交给实际轿门与进站逻辑。
      for(const d of [-1,1]){
        design.contact(entryPanels,0,d*1.36,2.7,.13,0,high);
        design.contact(entryPanels,1.39,d*1.2075,.135,.345,0,2.5);
      }
      design.contact(entryPanels,-1.37,0,.112,2.76,0,high);
    }else{
      const centre=at(0,5.61,0),yaw=Math.atan2(f.x,f.z);
      solid(hub.shaft.x,hub.shaft.z,2.87,high,2.77,0,yaw);
      solid(centre.x,centre.z,5.19,high,3.07,0,yaw);
    }
    const cab=cabin(hub,env,ground,levels,faces);
    if(design){
      // 轿厢离站后层门仍然挡住井道。镜头和角色可以穿过两扇门之间已经打开的部分。
      for(const d of [-1,1])for(let j=0;j<8;j++){
        const gate={get broken(){return entryPanels.broken||cab.level===ground&&cab.open*.997>=(j+1)*.125-.005;}};
        design.contact(gate,1.392,d*(j+.5)*.125,.083,.125,street,street+2.296);
      }
    }
    return cab;
  }

  // 同一轿厢来回服务所有停层，离站呼梯时也会实际运行，门未齐平不会打开。
  function cabin(hub,env,ground,levels,faces){
    const {root,cube,color,body,luminous}=env,{facing:f}=hub;
    const decor=StationInterior.theme(hub);
    const frame=new THREE.Group();frame.name='station:'+hub.id+':lift';
    frame.position.set(hub.shaft.x,0,hub.shaft.z);frame.rotation.y=Math.atan2(f.x,f.z);
    root.add(frame);
    const parts=[],walls=[],doors=[],mat=new THREE.Matrix4();
    const box=(a,b,y,w,d,h,c)=>parts.push({a,b,y,w,d,h,c});
    const wall=(a,b,y,w,d,h,c)=>{
      box(a,b,y,w,d,h,c);
      walls.push({a,b,w,d,low:y-h/2,high:y+h/2});
    };
    box(0,0,-.104,2.57,2.56,.205,'#bbb3a4');
    wall(0,0,2.54,2.5,2.57,.09,ivory);
    for(const side of [-1,1]){
      wall(0,side*1.262,1.24,2.55,.075,2.56,decor.wall);
      box(0,side*1.216,.419,2.48,.014,.791,decor.base);
      box(0,side*1.188,.85,2.38,.068,.065,steel);
      for(const k of [-1,1])box(k*.74,side*1.221,.85,.056,.075,.055,graphite);
      box(.71,side*1.169,1.58,.28,.024,.125,'#172328');
      box(.71,side*1.15,1.58,.16,.018,.038,brass);
      box(.71,side*1.195,1.14,.38,.038,1.23,graphite);
      for(let n=0;n<levels.length;n++)if(levels[n].id)
        box(.71,side*1.16,.79+n*.11,.104,.027,.071,n===ground?brass:ivory);
      wall(side*1.23,0,2.40,.08,2.45,.23,graphite);
      for(const k of [-1,1])wall(side*1.19,1.13*k,1.15,.11,.225,2.34,steel);
    }
    const shell=new THREE.InstancedMesh(cube,body,parts.length);
    shell.frustumCulled=false;frame.add(shell);
    parts.forEach(({a,b,y,w,d,h,c},i)=>{
      mat.makeScale(d,h,w);mat.setPosition(-hub.stairSide*b,y,a);
      shell.setMatrixAt(i,mat);shell.setColorAt(i,color(c));
    });
    // Keep both lenses and their light in the moving car's coordinates.
    const panels=new THREE.InstancedMesh(cube,luminous,2);
    panels.frustumCulled=false;shell.add(panels);
    for(let i=0;i<2;i++){
      const x=(2*i-1)*.82,y=2.467,d=2.42,h=.045;
      panels.setMatrixAt(i,mat.makeScale(.24,h,d).setPosition(x,y,0));
      panels.setColorAt(i,color('#fffbe3'));
      const source=y-h/2-.045;
      const bar=LIGHT3.bar(shell,x,source,0,0,d,.76,null,null,source+.35);
      bar.color=0xfffbe3;bar.entry=hub;
    }
    const gate=(floor,dir,a)=>{
      for(const k of [-1,1]){
        const add=(b,y,w,h,d,col)=>doors.push({floor,dir,a,b:b*k,y,k,w,h,d,col});
        add(.512,1.143,1.024,2.296,.083,k>0?'#b3afa6':'#bfbab1');
        add(.043,1.15,.043,2.29,.095,graphite);
        add(.52,1.71,.83,.054,.095,decor.trim);
      }
    };
    for(const dir of [-1,1])gate(-1,dir,1.256*dir);
    faces.forEach((dir,i)=>{if(dir)gate(i,dir,dir*1.392);});
    const leaves=new THREE.InstancedMesh(cube,body,doors.length);
    leaves.frustumCulled=false;frame.add(leaves);
    doors.forEach((d,i)=>leaves.setColorAt(i,color(d.col)));
    const cab={hub,levels,ground,faces,frame,walls,level:ground,goal:ground,y:street,open:1,wait:0,phase:'open'};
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
      frame.visible=near&&(!hub._entryRuined||levels[0].y<0);
      panels.visible=!hub._entryRuined;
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
  return {build,cabin};
})();
