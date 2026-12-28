// Interior modules face the corridor along local +Z. Banks are measured at the front
// of the rooms so a change in a facade never eats into the cross-aisle.
module.exports=function programme(s,p,h){
  const {key}=s,{level,floor,parts,decks,items,zones,access,cores}=p;
  const {tenant,program}=floor,{L,R,N,S,W,D,midX,midZ,box,put,point,within,overlap}=h;
  const meeting=tenant.includes('会议'),archive=tenant.includes('档案'),cafe=tenant.includes('茶水');
  const north=0,south=180,east=90,west=-90;
  const minima={
    studio:[3.42,3.64], review:[3.44,3.45], vault:[2.48,2.38], kitchen:[2.55,2.41],
    salon:[3.04,2.85], chief:[3.73,3.44], booth:[2.38,2.37], wash:[2.39,2.57],
    supply:[2.38,2.18], shower:[2.43,2.74], lab:[3.4,3.48], watch:[2.36,2.25]
  };
  function room(kind,title,x,z,w,d,a=0){
    const [minW,minD]=minima[kind];
    if(w<minW||d<minD)return;
    const m=box(kind,x,z,w,d,a,title);
    if(!within(m)||items.some(t=>overlap(m,t,.036))||access.some(t=>overlap(m,t,.045)))return;
    const width=kind==='studio'?1.23:1.04;
    const side=w*.5-width*.5-.23;
    const offsets=kind==='studio'?[-side,side]:['wash','shower'].includes(kind)?[side,-side]:[0,side*.67,-side*.67];
    let apron;
    for(const door of offsets){
      const clear=box('clear',...point(m,door,d/2+.485),width,.93,a);
      if(!within(clear,.02)||items.some(t=>overlap(clear,t,.03)))continue;
      Object.assign(m,{door,opening:width,enclosed:true});
      apron=clear;break;
    }
    if(!apron)return;
    items.push(m);zones.push(m);access.push(apron);
    return m;
  }
  // Start at the requested width and depth, then trim against both edges of the sloping wall.
  function bay(kind,title,x,z,w,d,a=0){
    const [minW,minD]=minima[kind],o=box('',x,z,w,d,a);
    if(minW>w||minD>d)return;
    let best=null,area=0;
    for(let ww=w;ww>minW-.001;ww=Math.max(minW,ww-.21)){
      for(let dd=d;dd>minD-.001;dd=Math.max(minD,dd-.18)){
        if(ww*dd<=area)break;
        const m=box(kind,...point(o,0,-dd/2),ww,dd,a);
        if(within(m)&&!items.some(t=>overlap(m,t,.036))&&!access.some(t=>overlap(m,t,.045))){
          best=m;area=ww*dd;break;
        }
        if(dd===minD)break;
      }
      if(ww===minW)break;
    }
    if(best)return room(kind,title,best.x,best.z,best.w,best.d,a);
  }
  const plant=(x,z)=>put('plant',x,z,.82,.82,0,'',.14);
  const along=(name,x,z,w,a=0,type='credenza')=>put(type,x,z,w,.76,a,name,.09);
  const small=(kind,title,x,z,w,d,a)=>bay(kind,title,x,z,w,d,a)||bay('booth',title,x,z,w,d,a);
  // The task and the number of visitors determine which sides are public, secure or quiet.
  const unit=tenant.replace(/ · F\d+$/,'').replace(/会议室|档案室|部$/,'');
  const teams={
    资产管理:['资产评审室','组合管理组','净值核算组','基金经理室','客户洽谈室','尽调档案室'],
    财务核算:['对账室','应收会计组','总账组','财务主管室','报销复核室','凭证库'],
    合规审查:['合规听证室','审查组','法务组','合规主管室','保密谈话室','合同库'],
    投资研究:['投委会议室','行业研究组','策略组','研究总监室','调研访谈室','研报库'],
    风险管理:['风控会商室','预警组','风险评估组','风控主管室','合规面谈室','风控卷宗室'],
    客户服务:['客户接待室','服务专席','回访组','客诉调解室','签约室','客户资料室'],
    业务运营:['运营例会室','运营组','调度组','值班经理室','业务洽谈室','运营资料室'],
    市场策划:['提案室','创意组','媒介组','项目主管室','样品评审室','样品库'],
    人力资源:['培训室','招聘组','人事组','人事主管室','面试室','人事档案室'],
    财务管理:['预算评审室','出纳组','预算组','财务主管室','审计室','会计档案室'],
    综合行政:['行政例会室','文秘组','行政组','主任室','来访登记室','公文库'],
    政务受理:['联审室','受理组','复核组','值班室','咨询室','受理档案室'],
    综合事务:['协调室','事务组','督办组','主任室','信访接待室','文书库'],
    城市规划:['规划评审室','规划组','测绘组','总师室','公示答疑室','图纸库'],
    公共服务:['听证室','服务组','工单组','值班室','调解室','个案档案室'],
    行政管理:['联席会议室','审批组','文书组','科长室','接访室','行政档案室']
  };
  const names=teams[unit]||['大会议室','协作组','业务组','主任室','洽谈室','资料室'];
  const A=['review',names[0]],B=['studio',names[1]],C=['studio',names[2]],E=['chief',names[3]];
  const interview=['booth',names[4]],store=['vault',names[5]],wc=['wash','卫生间'];
  const tea=['kitchen','茶水间'],library=['salon','阅览室'],supply=['supply','备品间'];
  const quiet=archive?['watch','登记室']:meeting?['booth','视频连线室']:cafe?['booth','安静休息室']:interview;
  const bank=meeting?[A,['review','分组讨论室'],['salon','会前等候厅'],['studio','会务工作间']]:
    archive?[store,['vault','密集库房'],['lab','编目与扫描室'],library]:
    cafe?[['kitchen','备餐间'],['salon','窗边茶室'],['review','共享餐厅'],['salon','员工休息室']]:
    /人力资源|客户服务/.test(unit)?[A,B,['salon',unit==='人力资源'?'面试等候厅':'客户等候厅'],C]:
    /合规|风险|财务/.test(unit)?[B,A,E,C]:level>=12?[C,E,A,B]:[A,B,C,E];
  const support=cafe?supply:archive?['supply','耗材间']:meeting?['supply','会务库房']:store;
  const workplace=program==='office'&&!p.story&&key!=='marine';
  const themeText=cafe?'备餐、用餐和安静休息分开布置。':archive?'收件登记与查阅区靠近通道，库房另设独立入口。':
    meeting?'来宾可在会前等候，分组讨论与主会场分开。':'';
  if(workplace&&key==='exchange'){
    const smallFloor=level>=25,shoulder=level>=18;
    const front=smallFloor?3.32:shoulder?3.99:4.51;
    const split=smallFloor?.28:.53,span=R-(smallFloor?1.19:1.61);
    const depth=S-front-.41;
    const size=span-split,cx=(span+split)/2;
    for(let i=0;i<4;i++){
      const q=i<2?-1:1,b=bank[i],x=(i%2?1:-1)*cx;
      bay(...b,x,q*front,size,depth,q<0?north:south);
    }
    // Toilets back on to the service side of the core. Two side aisles meet both cross-aisles.
    const inner=smallFloor?3.05:shoulder?3.69:4.08;
    const flank=smallFloor?2.03:shoulder?2.57:3.07;
    if(!smallFloor){
      for(const [q,b,c] of [[-1,quiet,support],[1,wc,tea]]){
        const x=q*inner,a=q<0?west:east;
        bay(...b,x,-flank/2-.038,flank,R-inner-.26,a);
        bay(...c,x,flank/2+.038,flank,R-inner-.26,a);
      }
      along('文印台',2.28,.09,3.92,-90);
    }else{
      bay(...wc,inner,0,3.74,R-inner-.22,east);
      bay(...quiet,-inner,0,3.74,R-inner-.22,west);
    }
    for(const q of [-1,1])for(const t of [-1,1])plant(q*(R-.86),t*(front+1.4));
    p.note=level===6?'客户从西侧梯厅进入洽谈室，向北可到资产评审室。两组工位与经理室分列南北，尽调档案单独收存，文印和茶水间在东侧。':
      themeText+(smallFloor?'塔身收窄后，南北两排房间之间保留横廊，洽谈与卫生间分设两侧。':'梯厅朝西，两条横廊连接南北两排房间。东侧集中布置茶水、文印和卫生间。');
    return;
  }
  if(workplace&&key==='dawn'){
    // Two asymmetrical banks follow the moving ridge of each folded window.
    const c=midX-.05,ww=W/2-.94;
    for(let i=0;i<4;i++){
      const q=i<2?-1:1,t=i%2?1:-1;
      const a=q<0?0:180,x=c+t*(ww/2+.43),z=q<0?-3.57:3.59;
      const spec=bank[i];
      bay(...spec,x,z,ww,6.82,a)||bay(...spec,x-t*.59,z,ww-1.17,5.6,a)
        ||bay(...spec,x-t*1.68,z,ww-2.96,5.4,a)||small(...quiet,x-t*.85,z,ww-1.78,4.62,a);
    }
    bay(...quiet,-2.37,-1.15,2.56,-L-2.61,west);
    bay(...support,-2.37,1.42,2.48,-L-2.61,west)||
      along('资料架',L+.67,1.53,2.31,-90);
    bay(...wc,5.21,.23,4.73,R-5.44,east);
    along('茶水与文印',1.47,2.64,4.37,0);
    const crown=parts[0].loop;
    if(level>1){
      for(const i of [1,4]){
        const [x,z]=crown[i];
        along('折窗读书台',x,z+(i===1?1.35:-1.35),2.24,i===1?0:180,'sill');
      }
    }
    p.note=themeText+'两列房间顺着折窗逐层错开，斜角留给采光。梯厅西侧设独立小间，东侧为卫生间。';
    return;
  }
  if(workplace&&key==='galaxy'){
    // One internal ring stays level. Peripheral rooms turn with the faster moving outer shell.
    if(level===16){
      bay('kitchen','点心厨房',0,-2.43,5.21,4.12);
      bay('salon','花园茶室',1.1,2.67,4.87,4.12,180);
      for(const q of [-1,1]){
        bay(...(q===1?wc:['booth','阅读角']),3.75*q,0,4.33,3.56,q*90);
      }
      p.note='茶室和点心厨房隔着梯厅相望。沿两边的弧形走道可以到达外圈花园。';
      return;
    }
    const base=level<3,angle=base?0:(-.54+2.13*(floor.y-9.6)/(s.roof-9.6))*180/Math.PI;
    // Fronts at four cardinal points leave a continuous aisle around the elevator.
    const rw=base?10.17:Math.min(7.59,W*.39);
    for(const q of [-1,1]){
      const r=base?3.94:2.72,z=r*q,a=q===1?180:0;
      const b=q===-1?bank[0]:bank[2][0]==='salon'&&bank[1][0]==='studio'?bank[1]:bank[2];
      bay(...b,0,z,rw,base?6.95:7.35,a)||bay(...b,0,q*2.47,5.75,5.82,a);
    }
    for(const q of [-1,1]){
      const x=(base?5.41:4.23)*q,a=q*90;
      if(base){
        bay(...bank[q===-1?1:3],x,q*3.77,6.92,4.77,a);
        bay(...(q<0?quiet:wc),x,-q*2.14,3.69,4.83,a);
        bay(...(q<0?support:tea),x,-q*5.74,3.39,4.88,a);
      }else{
        const ts=q===1?wc:bank[2][0]==='salon'&&bank[1][0]==='studio'?bank[2]:bank[1],ss=q===1?support:quiet;
        const sign=angle>0&&angle<90?q:-q;
        bay(...ts,x,sign*2.03,3.93,6.38,a)||bay(...ts,x,sign*1.87,3.62,5.8,a);
        bay(...ss,x,-sign*1.79,3.37,5.94,a);
      }
    }
    for(let i=0;i<8;i++){
      const a=angle+22.5+45*i,t=a*Math.PI/180;
      for(let r=11.2;r>5.55;r-=.28){
        if(along('弧窗读书台',r*Math.sin(t),-r*Math.cos(t),2.58,a,'sill'))break;
      }
    }
    p.note=themeText+'南北两间大房朝向环廊，东西两侧布置小开间。房门朝内，四角沿弧形外墙留出采光空间。';
    return;
  }
  if(workplace&&key==='iron'){
    if(decks.length){
      bay(...bank[0],-.03,-2.36,6.15,4.17);
      bay(...(meeting?bank[2]:B),.01,3.03,7.54,3.68,180);
      for(const q of [-1,1]){
        bay(...(q>0?wc:quiet),q*3.82,.64,3.23,2.7,q*90);
        plant(q*5.71,5.75);
      }
      p.note='南北两个房间缩进塔身，侧面的过道通往室外花园。花池和长椅沿露台较宽的两边排开。';
    }else{
      for(let i=0;i<4;i++){
        const q=i<2?-1:1,sign=i%2?1:-1,a=q<0?0:180;
        const z=q<0?-3.52:4.23;
        const w=W/2-.79;
        bay(...bank[i],midX+sign*(w/2+.61),z,w,(q<0?z-N:S-z)-.26,a);
      }
      const heavy=R>Math.abs(L)?1:-1;
      for(const q of [-1,1]){
        const a=q*90,x=4.04*q,d=(q<0?-L:R)-4.28;
        const first=q<0?quiet:wc,second=q<0?support:tea;
        bay(...first,x,-.83,2.64,d,a);bay(...second,x,1.99,2.83,d,a);
      }
      along('项目文印台',-.14,2.35,4.66,0);
      p.note=themeText+'南北两排项目室沿错动的楼板展开。'+(heavy>0?'东':'西')+'侧房间进深较大，文印台设在楼梯背面。';
    }
    return;
  }
  if(workplace&&key==='civic'){
    const narrow=W<15,publicDay=!meeting&&!archive&&!cafe;
    for(const q of [-1,1]){
      const z=3.76*q,a=q===-1?0:180;
      const which=publicDay?(q<0?B:C):bank[q<0?0:2];
      bay(...which,6.21,z,9.36,5.04,a);
      if(narrow){
        along('庭院窗座',-.59,5.63*q,3.38,-90,'sill');
      }else if(publicDay){
        const planning=unit==='城市规划';
        bay(...(q<0?interview:store),-1.71,z,5.48,4.88,a);
        if(planning&&q>0)put('model',-7.35,4.94,4.46,5.62,0,'规划沙盘');
        else{
          put('counter',-5.75,5.28*q,5.64,1.76,90,q<0?'综合窗口':'复核窗口');
          put('seats',-9.19,5.28*q,5.71,1.08,-90,'办事等候');
        }
      }else bay(...bank[q===-1?1:3],-4.77,z,10.42,4.85,a);
    }
    bay(...wc,7.27,0,4.81,3.7,east);
    if(!narrow){
      bay(...(publicDay?['watch','导办台']:quiet),-.44,0,3.72,3.32,west);
      along('自助填表台',-8.95,0,2.17,-90,'sill');
    }else if(!decks.length)along('取阅台',-.97,0,3.92,-90,'sill');
    p.note=narrow?'办公空间集中到东翼，西窗沿庭院设长座，南北两室之间留出通向梯厅的横廊。':
      publicDay?'西翼布置服务窗口和等候席，中央设导办台。咨询与文件复核各有房间，东翼留给工作人员。':themeText+'西翼面向来访者，东翼房间紧邻梯厅。';
    return;
  }
  // Outside the office banks the original programme fixes the public furniture.
  // These fittings occupy the remaining service strip, with real entrances on the aisle.
  if(program==='hotel'){
    const rooms=items.filter(m=>m.type==='suite');
    for(const [i,m] of rooms.entries()){
      m.number=(level+1)+String(i+1).padStart(2,'0');
      m.twin=(key==='bay'?i<4:key==='gate'?i%2===0:i===0)&&level%3!==0;
      m.balcony=key==='moon'||key==='bay';
    }
    if(key==='bay'){
      room('supply','客房服务间',.05,4.71,3.03,5.27,90);
      along('自助饮水台',-3.36,4.55,2.84,90);
      p.note='走廊两边分别是四间北向客房和两间南向客房。电梯背后是布草和客房服务间，服务车从西侧通道进入。';
    }else if(key==='moon'){
      const deep=level<6;
      if(deep)room('supply','布草房',-1.49,6.19,4.62,3.51,180);
      if(level<9)room('kitchen','住客茶房',8.4,6.19,3.49,3.63,180);
      else along('客房服务柜',8.64,7.46,2.95,180);
      if(!deep)along('自助茶台',.13,7.62,1.97,180);
      p.note='客房朝向北侧退台，沿窗设置休息位。'+(deep?'南廊分出住客茶房与独立布草房。':level<9?'南侧茶房与客房茶座隔着梯厅相望。':'顶层两间套房横向展开，卫浴集中在入口一侧。');
    }else{
      for(const core of cores){
        const q=core.z<0?-1:1,z=core.z+q*1.69;
        along(q<0?'北翼布草柜':'南翼布草柜',0,z,4.64,q<0?180:0);
        if(level>=4&&level<=22){
          const r=parts.find(o=>o.name!=='bridge'&&Math.sign(o.loop[0][1])===q);
          if(r){
            const bound=r.loop.reduce((v,b)=>Math.max(v,Math.abs(b[1])),0);
            for(const x of [-2.37,2.37])plant(x,q*(bound-.62));
          }
        }
      }
      if(level===3){
        room('supply','服务间',-7.63,0,4.95,5.29,-90);
        room('salon','住客休息厅',7.63,0,4.95,5.29,90);
      }else if(parts.length===3){
        for(const q of [-1,1]){
          put('endTable',q*2.093,0,.83,.83,0,'',.05);
          put('bench',-2.03,1.17*q,2.03,1.08,q===1?180:0,'连廊卡座');
          along('杂志架',2.54,1.82*q,2.32,q>0?180:0,'sill');
        }
      }
    }
    return;
  }
  if(!level){
    // Back-of-house rooms are placed opposite the parcel's actual public entrance.
    const hotel=['gate','bay','moon'].includes(key);
    const desks={
      exchange:[['booth','来访登记室',-7.43,-5.11,5.07,3.18,-90],['wash','卫生间',7.65,5.93,5.86,2.98,90],
        ['salon','贵宾接待厅',-5.23,5.72,6.91,5.73,180],['watch','安保值班室',5.02,-6.44,6.9,5.51,0],['supply','寄存间',-1.09,-8.97,4.47,4.08,0]],
      dawn:[['wash','卫生间',7.17,.17,5.21,4.28,90],['watch','访客登记室',-7.23,.14,4.97,4.29,-90],
        ['salon','企业会客厅',-4.64,5.91,6.37,4.74,180],['booth','咨询室',5.19,-6.24,5.98,4.68,0]],
      galaxy:[['wash','卫生间',7.98,-.43,4.23,4.29,90],['booth','预约接待室',-8.39,-.18,3.82,3.75,-90],
        ['watch','运营值班室',-3.61,6.16,5.65,5.75,180],['salon','共享会客厅',3.66,6.07,6.54,5.41,180]],
      gate:[['wash','卫生间',8.33,-4.89,4.36,3.51,90],['supply','行李房',8.6,4.73,4.28,3.01,90],
        ['salon','贵宾接待厅',-5.62,6.25,5.37,5.08,180],['watch','礼宾办公室',-5.62,-6.25,5.37,5.08,0]],
      iron:[['wash','卫生间',7.26,.85,5.73,5.5,90],['salon','项目会客厅',-5.61,5.52,7.54,5.31,180],
        ['watch','保安室',-7.22,.15,4.38,5.18,-90],['booth','签约室',8.43,-6.15,6.24,3.25,90]],
      civic:[['wash','公共卫生间',8.67,.25,5.23,3.72,90],['watch','后台值班室',6.63,6.22,6.93,5.02,180],
        ['booth','无障碍咨询室',.38,-5.58,4.8,5.7,0],['supply','公文收发室',.38,5.58,4.81,5.65,180]],
      bay:[['wash','卫生间',-5.75,5.91,5.89,4.63,180],['supply','行李房',9.01,4.59,4.23,3.16,90],
        ['salon','海景会客厅',5.02,-5.02,7.4,5.78,0],['watch','礼宾办公室',-5.99,-5.59,5.26,4.68,0]],
      moon:[['wash','卫生间',-6.21,5.78,5.58,4.32,180],['supply','行李房',8.01,-4.4,5.54,4.04,90],
        ['salon','庭院会客厅',-5.61,-5.43,6.47,4.59,0],['watch','夜班室',8.54,2.41,4.77,3.21,90]],
      marine:[['wash','卫生间',-4.54,-5.05,5.44,5.42,0],['watch','票务室',.39,-6.92,3.94,4.48,0],
        ['booth','港务咨询室',.01,5.27,4.78,4.56,180]]
    }[key];
    for(const [kind,title,x,z,w,d,a] of desks){
      const m=box(kind,x,z,w,d,a);
      if(!room(kind,title,x,z,w,d,a)){
        const [u,v]=point(m,0,d/2-.31);
        bay(kind,title,u,v,w-.1,d-.43,a);
      }
    }
    if(key==='moon')put('lounge',-.74,3.48,3.8,2.69,0,'阅读角');
    if(key==='dawn')put('model',-.48,-4.44,2.86,2.35,0,'展台');
    if(key==='iron')put('seats',-2.04,-9.55,5.27,1.08,0,'访客等候');
    if(key==='civic')along('自助填表台',-1.62,0,3.6,-90,'sill');
    else if(hotel)along('行李架',-3.89,.1,3.7,-90);
    else along('导览台',-1.65,-7.21,3.08,0,'sill');
    for(const x of [L+1.8,R-1.8])for(const z of [N+2.36,S-2.36,0])plant(x,z);
    return;
  }
  if(p.story){
    if(key==='gate'){
      for(const q of [-1,1]){
        room(q<0?'kitchen':'wash',q<0?'后厨':'卫生间',-5.37,7.33*q,5.25,4.11,q<0?0:180);
        along('备餐柜',2.89,q*6.64,4.08,-90);
      }
    }else if(key==='bay'){
      room('kitchen','宴会备餐间',-6.37,6.07,5.56,4.21,180);
      room('supply','婚礼更衣室',7.1,5.72,5.17,4.19,180);
    }else{
      for(const q of [-1,1]){
        bay(...(q<0?wc:['booth','路演洽谈室']),q*4.09,.55,4.1,5.9,q*90);
        bay('studio',q<0?'投研一组':'投研二组',q*5.27,3.94,9.34,6.91,180);
      }
    }
    return;
  }
  if(program==='gym'){
    const side=key==='gate';
    bay('shower','淋浴更衣室',side?4.29:4.18,-1.03,side?5.2:5.56,6.09,90);
    if(!side)bay('wash','卫生间',-1.32,4.28,2.92,4.18,180);
    else room('wash','卫生间',-5.84,-7.61,5.32,3.72,-90);
    if(key==='moon')room('booth','教练室',7.71,-5.97,4.39,3.63,90);
    for(const q of [-1,1])along('饮水台',q*4.79,.57,4.21,0);
    p.note='器械区和拉伸区分在两侧，临近梯厅留出热身通道。东侧集中布置淋浴、更衣柜和休息区。';
    return;
  }
  if(program==='restaurant'){
    room('kitchen','清洗备餐间',-6.29,5.63,6.82,4.56,180);
    room('wash','卫生间',-1.36,6.12,2.72,3.55,180);
    along('餐具柜',8.28,6.76,3.57,180);
    p.note='开放厨房沿西窗布置，后侧单独设清洗和备餐区。餐厅东南角留出从梯厅直达各排餐桌的通道。';
    return;
  }
  if(program==='roof'){
    const guide=['watch',key==='marine'?'航道值班室':'观景服务室'];
    if(key==='gate'||key==='moon'){
      const q=key==='gate'?-1:1,core=cores[0];
      bay(...guide,core.x-3.55,midZ,D-1.02,5.37,west);
      along('观景图册',core.x+3.42,midZ+1.89,2.59,180,'sill');
      put('scope',R-1.09,midZ,1.29,1.3,east,'望远镜');
      for(const x of [core.x-1.48,core.x+1.48])put('bench',x,midZ-1.92*q,2.76,1.03,q===-1?180:0,'看台座椅');
    }else if(key==='marine'){
      bay(...guide,3.34,-2.95,2.53,3.56,90);
      along('海图资料台',-.16,-4.23,4.92,0);
    }else{
      const core=cores[0],r=core.z;
      const horizontal=key==='exchange'||key==='civic';
      const wings=horizontal?[[midX,r-3.77,0],[midX,r+3.77,180]]:[[core.x-3.76,midZ,-90],[core.x+3.76,midZ,90]];
      for(const [i,[x,z,a]] of wings.entries()){
        bay(...(i?wc:guide),x,z,5.26,5.22,a);
      }
      if(horizontal)for(const q of [-1,1]){
        const x=q===1?R-1.358:L+1.358;
        put('bench',x,0,4.11,1.31,-q*90,'望景长椅');
        for(const v of [-1,1])plant(x,v*3.116);
      }
      for(let j=0;j<8;j++){
        const a=j*45,r=a*Math.PI/180;
        for(let t=1.09;t<4.85;t+=.4){
          const x=midX+(W/2-t)*Math.sin(r),z=midZ-(D/2-t)*Math.cos(r);
          if(j%2===0?put('scope',x,z,1.27,1.27,a,'观景望远镜'):put('bench',x,z,3.06,1.23,a+180,'望景长椅'))break;
        }
      }
      for(const q of [-1,1]){
        along('全景导览图',midX+q*(W*.5-1.03),midZ,4.1,q*90,'sill');
        along('观景台',midX,midZ+q*(D*.5-1.04),4.19,q===1?180:0,'sill');
      }
    }
    if(key!=='marine')p.note=(key==='civic'?'观景层位于停机坪下方。':'')+'靠窗位置留给观景和休息，服务台与主要视线错开。屋面和塔冠可在单栋视图查看。';
    return;
  }
  if(program==='data'||program==='mechanical'){
    const server=program==='data',type=server?'server':'hvac',title=server?'服务器列':'空调机组';
    const c=cores[0],q=key==='moon'||key==='gate',horiz=key==='exchange'||key==='civic'||key==='marine';
    if(q){
      bay('watch','值班室',c.x-3.53,midZ,D-.63,5.28,west);
      for(let i=-1;i<=1;i++)put(type,c.x+4.19,midZ+2.05*i,3.01,1.48,0,title);
    }else{
      const service=['watch',server?'网络值班室':'设备值班室'];
      if(horiz)bay(...service,midX,midZ+3.86,4.39,4.41,180);
      else bay(...service,c.x-3.73,midZ,4.41,4.51,west);
      if(key==='marine'){
        // Continue the west landing past the south stair wall, then turn into the duty room.
        // The usable south facade is offset considerably from the centre of the core.
        access.push(box('clear',-1.26,2.99,1.37,3.04,0));
        access.push(box('clear',-.33,4.43,3.17,1.31,0));
      }
      // Paired aisles and short cross-aisles for inspection; stacks terminate at the facade.
      const n=Math.floor((D-1.1)/2.62)+1;
      for(let i=0;i<n;i++){
        const z=midZ+(i-(n-1)*.5)*2.54;
        for(const q of [-1,1]){
          for(let edge=W*.5-.89;edge>W*.26;edge-=.47){
            let row=null;
            for(let w=Math.min(edge-1.025,6.37);w>=2.63;w-=.34){
              row=put(type,midX+q*(edge-w*.5),z,w,1.49,0,title);
              if(row)break;
            }
            if(row)break;
          }
        }
      }
      for(const q of [-1,1]){
        along('配电柜',midX,midZ+q*(D/2-.69),3.87,q>0?180:0,'switchgear');
        along('控制柜',midX+q*(W/2-.68),midZ,3.86,q*90,'switchgear');
      }
    }
    p.note=server?'成排机柜之间留有检修通道，值班室与主机区分开。机柜基座标出走线方向。':'设备分组置于防振台座上，机组之间留有检修通道，值班人员从梯厅进入。';
    return;
  }
  if(key==='marine'){
    const mb=decks.length>0,control=tenant.includes('船期调度')&&!meeting;
    const z=level>11?-3.53:-4.04;
    // Recessed back offices leave the entire water-facing arc to the watch floor.
    const westSide=mb?['kitchen','备餐间']:control?['watch','值班室']:archive?['watch','签收室']:meeting?['booth','会前洽谈室']:['booth','航务洽谈室'];
    const w=level<9?4.29:3.73;
    for(const q of [-1,1]){
      const role=q>0?wc:westSide;
      if(!bay(...role,q*(w/2+.32),z,w,6.17,0)){
        bay(...role,q*(w/2+.19),-4.48,w-.26,5.34,0);
      }
    }
    if(!items.some(o=>o.type==='wash')){
      bay(...wc,2.39,-3.94,3.01,4.1,0)||bay(...wc,-2.61,-3.29,3.16,3.62,0);
    }
    for(const q of [-1,1]){
      along('窗边资料台',q*6.69,-4.83,2.42,q*47,'sill');
      plant(q*7.12,3.67);
    }
    if(!mb){
      along('港务文件台',2.12,-.51,4.13,-90);
      if(control||meeting){
        along('通信设备柜',.41,-4.27,4.61,0);
        for(const q of [-1,1]){
          const x=q<0?-W*.426:W*.433+.54;
          put('screen',x,-.48,4.39,.216,q*90);
        }
        if(control){
          put('bench',.79,2.972,3.91,1.16,0,'交班等候席');
          along('信号台',.41,S-1.11,4.66,180,'switchgear');
        }
      }
    }
  }
};
