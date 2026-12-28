// Reproducible plan in local metres. Uses the same storey sections as the curtain wall.
// All furniture groups use an oriented envelope. Their +Z edge faces the aisle.
module.exports=function layout(s,level,plan){
  const {key}=s, floor=s.levels[level],{program,tenant}=floor;
  const {parts,decks}=plan,rad=Math.PI/180;
  const items=[],zones=[],cores=[],access=[],entry=[];
  const point=(o,u,v)=>[o.x+o.c*u-o.s*v,o.z+o.s*u+o.c*v];
  function inside([x,z],loop){
    let yes=false;
    for(let i=0,j=loop.length-1;i<loop.length;j=i++){
      const [a,b]=loop[i],[c,d]=loop[j];
      if((b>z)!==(d>z)&&x<a+(c-a)*(z-b)/(d-b))yes=!yes;
    }
    return yes;
  }
  const box=(type,x,z,w,d,a,name)=>({type,x,z,w,d,a,c:Math.cos(a*rad),s:Math.sin(a*rad),name});
  function overlap(m,n,gap){
    const r=(o,x,z)=>Math.abs(o.c*x+o.s*z)*o.w/2+Math.abs(o.c*z-o.s*x)*o.d/2;
    return [[m.c,m.s],[-m.s,m.c],[n.c,n.s],[-n.s,n.c]].every(([x,z])=>
      Math.abs((m.x-n.x)*x+(m.z-n.z)*z)+.001<r(m,x,z)+r(n,x,z)+gap);
  }
  function within(o,pad=.085){
    const hw=o.w*.5+pad,hd=o.d*.5+pad;
    return parts.some(({loop,head})=>[loop,head].every(path=>[-1,1].every(i=>[-1,1].every(j=>
      inside(point(o,hw*i,hd*j),path)))));
  }
  function put(type,x,z,w,d,a=0,name='',gap=.135){
    const o=box(type,x,z,w,d,a,name);
    if(!within(o)||items.some(p=>overlap(o,p,gap))||access.some(p=>overlap(o,p,.04)))return null;
    items.push(o);
    if(name)zones.push(o);
    return o;
  }
  const corePosition={
    exchange:[[.68,0,90]],dawn:[[1.45,1.05,180]],galaxy:[[0,0,0]],
    gate:[[0,-6.22,0],...(level<23?[[0,6.22,180]]:[])],
    iron:[[-.12,.79,180]],civic:[[4.76,0,90]],
    bay:[[0,1.66,180]],marine:[[.52,-.68,90]],moon:[[3.85,6.31,180]]
  }[key];
  for(const [x,z,a] of corePosition){
    const o=box('core',x,z,4.96,2.12,a,key==='gate'?(z<0?'北翼梯厅':'南翼梯厅'):'电梯与楼梯');
    items.push(o);cores.push(o);
    access.push(box('clear',...point(o,0,1.66),4.93,1.16,a));
  }
  const range=(loop,i)=>[Math.min(...loop.map(p=>p[i])),Math.max(...loop.map(p=>p[i]))];
  const shell=parts[0].loop,[L,R]=range(shell,0),[N,S]=range(shell,1);
  const W=R-L,D=S-N,midX=(R+L)/2,midZ=(S+N)/2;
  const inward={N:0,E:90,S:180,W:-90};
  const label={exchange:'投资洽谈',dawn:'观景接待',galaxy:'共享前厅',gate:'酒店前台',iron:'来访登记',
    civic:'综合受理',bay:'宾客接待',marine:'船期查询',moon:'礼宾前台'}[key];
  const theme={
    exchange:[0x325e5c,0xb99468,0x93ada2],dawn:[0x42617d,0xb88760,0xa8b9c9],
    galaxy:[0x485c75,0xbb906e,0x9cb5bb],gate:[0x376979,0xab8566,0x93b8b9],
    iron:[0x44535a,0x95634d,0xb7b1a4],civic:[0x4e695e,0xb39169,0xb1bdab],
    bay:[0x4c766e,0xa16e47,0xbcad85],marine:[0x294c64,0x9c8266,0x9cb7c3],
    moon:[0x915d48,0xb28b67,0xc3b293]
  }[key];
  let name=tenant.replace(/ · F\d+$/,'').replace(s.name+' ','').replace(/^F\d+ /,'');
  if(program==='hotel'){
    const names={gate:level===3?'裙房套房':level===23?'北翼套房':'双翼套房',bay:'海景客房',moon:level>=9?'顶层套房':'庭院客房'};
    name=names[key];
  }
  let note='',story=false;
  const pot=(x,z)=>put('plant',x,z,.88,.88,0,'',.06);
  const lounge=(x,z,a=0,title='会客区')=>put('lounge',x,z,3.94,2.86,a,title);
  const food=(x,z)=>put('dine',x,z,2.92,2.92,0,'餐桌');
  function suite(x,z,w,d,a){
    const room=put('suite',x,z,w,d,a,'客房',.019);
    if(room)room.door=d<4.63&&w>5.1?.34:1.35-w/2;
    return room;
  }
  const special={gate:'最终董事会',iron:'投资者路演',bay:'婚宴厅'};
  if(!level){
    const NS='NS'.includes(s.dir),a=inward[s.dir];
    const o=box('entrance',NS?s.door:s.dir==='E'?R:L,NS?s.dir==='N'?N:S:s.door,3.2,.1,a,'正门');
    entry.push(o);access.push(box('clear',...point(o,0,1.97),2.42,3.93,a));
    const reception={
      exchange:[-4.6,-4.25,90],dawn:[-4.47,-4.38,180],galaxy:[4.27,-4.28,180],
      gate:[4.98,-2.86,-90],iron:[4.13,-5.21,180],civic:[-3.45,-4.48,90],
      bay:[5.71,3.68,-90],marine:[-4.47,3.62,90],moon:[3.86,-3.95,180]
    }[key];
    put('counter',reception[0],reception[1],4.78,1.72,reception[2],label);
    if(key==='galaxy'){
      put('model',-4.16,-3.8,3.9,3.65,29,'滨海沙盘');
      for(const q of [-1,1])put('lounge',q*3.59,-8.32,3.89,2.71,0,q>0?'访客等候':'前厅洽谈');
      for(const q of [-1,1])put('seats',q*8.34,4.61,4.85,1.22,q*90,'弧窗等候区');
    }else if(key==='civic'){
      put('counter',-3.48,4.44,4.81,1.72,90,'咨询台');
      for(const z of [-5.6,-3.9,3.9,5.6])put('seats',-7.23,z,3.85,1.09,0,'等候席');
      put('model',6.3,-6.06,4.02,3.35,0,'规划沙盘');
    }else if(key==='gate'||key==='bay'||key==='moon'){
      lounge(-4.74,.11,-90,'大堂吧');
      put('bar',-8.31,.2,5.7,1.71,-90,'咖啡吧');
      if(key==='gate')put('counter',5.63,4.16,3.86,1.68,-90,'行李寄存');
      else food(-1.34,-4.76);
    }else if(key==='marine'){
      put('chart',5.24,-.23,5.27,3.74,90,'港区海图');
      lounge(-4.29,-1.36,10,'候船席');
      lounge(4.99,6.06,156,'海景会客厅');
      put('seats',4.52,-6.37,4.05,1.28,0,'等候席');
      put('files',7.53,-5.28,3.07,1.27,90,'航线资料');
      pot(-7.88,6.81);pot(7.71,4.01);
    }else{
      const front=key==='exchange';
      put('model',front?5.08:-4.93,front?-.06:-4.76,4.72,3.17,front?90:0,'展示沙盘');
      lounge(3.91,5.96,180);
      if(key!=='dawn')lounge(-1.07,-4.01,0,'访客等候');
    }
    if(!['galaxy','civic'].includes(key))put('bar',-.21,S-1.61,4.37,1.85,180,'服务台');
    note='从'+s.street+({N:'北',E:'东',W:'西',S:'南'})[s.dir]+'门进入。'+
      (key==='marine'?'查询台靠近西门，梯厅移向北侧。东侧设港区海图，南窗留给候船和会面。':key==='gate'?'东门与海峡之间是通透的大堂，向两侧分别进入南北梯厅。':'接待台偏置在进门的一侧，中央留给来访者和通往梯厅的人流。');
  }else if(level===1&&special[key]){
    story=true;name=special[key]+' · '+name;
    if(key==='gate'){
      put('board',-5.43,0,5.24,8.23,0,'董事会长桌');
      put('seal',-.7,0,1.39,1.39,0,'零赔付巨印');

      for(const z of [-2.58,2.58])put('screen',1.19,z,2.52,.22,90);
      put('bar',8.98,0,7.51,1.89,90,'港湾火锅');
      for(const x of [4.77,7.94])for(const z of [-6.63,6.63])food(x,z);
      for(const z of [-1.91,1.91])food(5.07,z);
      note='董事会长桌设在西侧，后厨和卫生间分在两端。南北梯厅都能经格栅间的开口到达巨印，东侧保留港湾火锅的用餐区。';
    }else if(key==='iron'){
      put('stage',-.39,-8.13,10.45,4.09,0,'路演台');
      put('copier',6.71,-6.47,1.37,1.24,0,'复印机');
      for(const x of [-4.27,4.27])for(const z of [-4.54,-2.91])
        put('seats',x,z,5.14,1.11,180,'观众席');
      note='从梯厅穿过两排座位之间的过道到路演台，右侧单独留出复印机操作位。南侧两间研究室供投研团队日常使用。';
    }else{
      put('cake',.07,-5.61,3.15,2.17,0,'三层婚礼蛋糕');
      put('glasses',3.26,-5.61,1.93,1.97,0,'香槟塔');
      put('arch',.16,-7.51,8.84,.63,0);
      for(const z of [-5.46,-1.9])for(const x of [-8.83,-5.41,6.03,9.09])food(x,z);
      put('bar',-.05,6.85,5.18,2.1,180,'铁板料理台');
      note='宴席分列梯厅两边，中央保留婚礼通道，北端放置三层蛋糕和香槟塔。铁板工坊在南面设置备餐长台。';
    }
  }else if(program==='hotel'){
    if(key==='gate'){
      const bridge=parts.find(p=>p.name==='bridge');
      if(bridge){
        name='空中连廊 · '+(level===18?'海峡茶座':'阅读室');
        put(level===18?'bar':'files',-4.1,.02,2.68,1.32,-90,level===18?'茶座':'书架');
        put('bench',4.38,0,2.72,1.25,90,'望海席');
        note='连接南北两座梯厅的玻璃桥，两侧设休息位，中央留出贯通两翼的步行带。';
      }else note=level<4?'两座梯厅共用东侧前厅，套房分列南北。':level>=23?'南翼在本层以下收顶，北翼保留一组临海套房。':'两翼各有楼梯和电梯。西、东两端各设一间套房，客房入口朝向中间的梯厅。';
      for(const p of parts.filter(q=>q.name!=='bridge')){
        const [l,r]=range(p.head,0);
        for(const q of p.name==='main'?[-1,1]:[1]){
          const n=q*6.3;
          const [lo,hi]=p.name==='main'?[n-3.26,n+3.26]:
            [Math.max(range(p.loop,1)[0],range(p.head,1)[0]),Math.min(range(p.loop,1)[1],range(p.head,1)[1])];
          for(const sign of [-1,1]){
            const end=p.name==='main'?7.95:Math.min(-l,r)-.7,start=3.66;
            suite(sign*(end+start)*.5,(lo+hi)*.5,hi-lo-.46,end-start,sign*90);
          }
        }
      }
    }else if(key==='bay'){
      for(const x of [-6.75,-2.25,2.25,6.75])suite(x,-3.94,4.43,4.53,0);
      for(const x of [-6.46,6.46])suite(x,3.58,4.94,5.07,180);
      note='四间北向客房和两间南向套房共用中廊。卫生间与衣柜靠过道，床和休息椅靠近弧形阳台。';
    }else{
      const count=level<6?4:level<9?3:2;
      const l=L+.35,r=R-.4,back=N+.31,end=level<9?2.67:3.98;
      for(let i=0;i<count;i++)suite(l+(i+.5)*(r-l)/count,(back+end)/2,(r-l)/count-.07,end-back,0);
      if(level<9)lounge(L+2.72,6.15,180,'客房茶座');
      else put('bench',L+2.18,6.83,3.71,1.13,180,'客房茶座');
      note='客房面向北侧退台，向内的过道接东南梯厅。上部楼层随体量缩小，四开间逐步合并为两间套房。';
    }
  }else if(program==='gym'||program==='restaurant'){
    if(program==='gym'){
      put('gym',-5.85,-3.05,6.2,4.32,0,'有氧训练');
      put('climb',key==='gate'?5.99:1.76,key==='gate'?-6.69:-6.24,key==='gate'?5.49:6.61,2.45,0,'攀岩墙');
      put('yoga',-6.12,4.95,6.19,3.97,0,'拉伸区');
      lounge(6.42,5.42,180,'休息区');
      note='高强度训练和拉伸分处两边，器械朝向窗外，梯厅连到储物柜与休息区。';
    }else{
      put('bar',-6.48,-2.22,8.15,2.18,-90,'开放厨房');
      for(const x of [-2.25,1.19,4.61,8.06])for(const z of [-5.67,-2,1.72])food(x,z);
      note='西侧设置开放厨房，沿窗分组摆放餐桌，南侧候餐厅紧邻电梯。';
    }
  }else if(key==='marine'&&program==='roof'){
    name='港湾观景厅';
    put('chart',.71,3.74,4.79,2.36,-6,'航道图');
    for(const [x,z,a] of [[-3.3,5.56,21],[1.24,7.05,0],[5.05,5.65,-21]])
      put('scope',x,z,1.23,1.23,a,'观景望远镜');
    put('bench',-4.24,-.28,4.59,1.23,90,'西窗长椅');
    put('bench',5.26,.35,4.32,1.23,-90,'东窗长椅');
    pot(-5.05,3.67);pot(5.98,3.6);
    note='静态航道图设在梯厅以南。三处望远镜沿水侧弧窗错开，观众能从两侧长椅绕行至窗边。';
  }else if(program==='roof'){
    name=tenant.replace(s.name,'');
  }else if(key==='marine'&&program==='office'){
    const deck=decks.length>0;
    const a=Math.min(W*.298,5.89);
    if(deck){
      name='海景花园 · 员工茶水间';
      put('bar',a,-.98,4.58,1.94,90,'咖啡吧');
      put('lounge',-3.82,3.01,3.58,2.55,11,'临海沙发');
      put('lounge',3.78,3.69,3.59,2.64,-12,'窗边茶座');
      put('bench',-5.29,-2.38,4.2,1.24,-90,'休息长椅');
      pot(-2.4,5.48);
      note='南侧玻璃内退约三米。茶座分列花园入口两侧，电梯厅通向临海露台的过道保持空畅。';
    }else{
      const meeting=tenant.includes('会议'),archive=tenant.includes('档案'),control=tenant.includes('船期调度')&&!meeting;
      if(control){
        name='船期调度厅';
        // Three fan-shaped desks have their seats inland and their displays against the bay.
        for(const [x,z,yaw] of [[-3.62,5.77,22],[.65,6.53,-4],[4.84,5.57,-25]])
          put('bridgeDesk',x,z,3.23,2.14,yaw,'调度席');
        put('chart',a-.32,-.68,4.98,3.11,90,'船期海图');
        put('console',-a,.72,5.02,3.09,-90,'通信台');
        note='三组双人调度席沿南侧弧窗排开。通信台在西，海图在东，梯厅前的横向通道连接两组值班人员。';
      }else if(meeting){
        put('board',.67,5.03,8.44,3.86,-6,'航务会议桌');
        lounge(-a+.21,-.62,-90,'等候区');
        put('chart',a-.17,-.76,4.98,3.08,90,'航道图');
        note='会议长桌顺着南侧的水面展开。海图和等候区分居梯厅两侧，北窗下留作资料区。';
      }else{
        for(const q of [-1,1]){
          if(archive){
            for(const x of [4.22,6.92])put('files',q*x,-1.21,6.44,1.19,q*90,'航运档案');
          }else put('work',q*a,-.75,5.67,3.04,q*90,'业务席');
        }
        put('work',-2.33,5.36,4.71,2.93,12,archive?'查阅席':'港区联络席');
        put('chart',3.42,5.02,4.35,2.93,-19,'航道图');
        note=archive?'密集柜分列东西两侧，南侧的查阅桌和海图台共享自然光。':'两排办公席沿侧窗排布，弧窗下的联络席与海图台可以同时看到港湾。';
      }
    }
  }
  const p={level,floor,name,note,story,theme,parts,decks,gardens:plan.gardens,items,cores,zones,entry,access,portals:[]};
  const programFloor=typeof programme==='function'?programme:require('./programme.cjs');
  programFloor(s,p,{L,R,N,S,W,D,midX,midZ,box,put,point,within,overlap});

  for(const item of items)if(item.type==='studio'||item.type==='lab'){
    const half=Math.min(1.813,(item.d-1.02)/2);
    item.board={half,height:Math.min(1.388,half*1.041),mid:1.585,left:-item.w/2+.119};
  }
  // Public decks get a clear threshold. Private balcony openings belong to their suites.
  const {portals}=p;
  const circulation=typeof routes==='function'?routes:require('./routes.cjs');
  // A wedge outside a curved meeting room can fit a table while lacking a path to it.
  // Reject only these optional pieces, keeping every programmed room and its real doorway.
  if(items.some(t=>t.type==='sill')){
    const {blocked}=circulation(p);
    for(const t of blocked.filter(m=>m.type==='sill')){
      items.splice(items.indexOf(t),1);
      zones.splice(zones.indexOf(t),1);
    }
  }
  if(decks.length&&['galaxy','iron','civic','marine'].includes(key)){
    const candidates=[];
    for(let j=0;j<shell.length;j++){
      const [x,z]=shell[j],[a,b]=shell[(j+1)%shell.length],u=a-x,v=b-z;
      const len=Math.hypot(u,v),angle=Math.atan2(v,u)/rad;
      const count=Math.max(1,Math.floor(len/.56));
      for(let n=0;n<count;n++){
        const t=(n+.5)/count;
        if(len>2&&Math.min(t,1-t)*len<1.06)continue;
        const o=box('portal',x+t*u,z+t*v,Math.min(1.88,len*.93),.12,angle,'花园入口');
        const insideDoor=box('clear',...point(o,0,.71),1.47,1.39,angle);
        if(!inside(point(o,0,-1.29),decks[0])||items.some(item=>overlap(insideDoor,item,.02)))continue;
        const score=key==='marine'?Math.hypot(o.x-.62,o.z-S):key==='civic'?Math.hypot(o.x+1.51,o.z+2.59):key==='iron'?Math.hypot(o.x-(level===14?6.65:-6.65),o.z+3.97):Math.abs(o.x)+o.z;
        candidates.push({...o,score,j});
      }
    }
    candidates.sort((a,b)=>a.score-b.score);
    for(const candidate of candidates){
      portals[0]=candidate;
      if(circulation(p).lines.some(t=>t.label==='花园入口'))break;
      portals.pop();
    }
  }
  return p;
};
