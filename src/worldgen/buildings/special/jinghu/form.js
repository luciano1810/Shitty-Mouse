// 地契、通行与外墙共用的米制轮廓。只有球场和看台使用随中圈转动的局部坐标。
const JinghuForm=(()=>{
  const angle=7.1*Math.PI/180,co=Math.cos(angle),si=Math.sin(angle);
  const world=(u,v)=>[609.5+u*co+v*si,442.5+v*co-u*si];
  const local=(x,z)=>[(x-609.5)*co-(z-442.5)*si,(x-609.5)*si+(z-442.5)*co];
  // 每个象限的直边、圆角、门后短边分别为 20、18、10 个分格。
  const count=192;
  function rim(j,w,d,r,y){
    j=(j%count+count)%count;
    const q=Math.floor(j/48),k=q%2?48-j%48:j%48,a=(k-20)*Math.PI/36;
    const x=k<=20?(w-r)*k/20:k<38?w-r+r*Math.sin(a):w;
    const z=k<=20?d:k<38?d-r+r*Math.cos(a):(d-r)*(48-k)/10;
    return [q>=2?-x:x,y,q===1||q===2?-z:z];
  }
  function arc(j,r=13){
    const [u,,v]=rim(j,17+r,7+r,r,0);
    return world(u,v);
  }
  const bowl=[];
  for(const start of [134,76,38,-20]){
    for(let i=0;i<=18;i++)bowl.push(arc(start-i));
  }
  function clip(poly,dist){
    const out=[];
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length],u=dist(...a),v=dist(...b);
      if(u>=0)out.push(a);
      if(u*v<0)out.push(a.map((x,k)=>x+(b[k]-x)*u/(u-v)));
    }
    return out;
  }
  // 首层和训练层的西馆沿两条道路的人行道退让。南口收成中间门扇与两侧常开通道。
  const boundary=[(x,z)=>453.06+.12077*(x-579.0711)-z,(x,z)=>632.25-x,
    (x,z)=>630.05+.204*(z-430)-x,(x,z)=>626.86+.39*(z-421)-x].reduce(clip,bowl);
  // 环湖西路 12 路站牌在 z=436.18，敞廊设在它南面，留出读屏和下客空间。
  const busDoor={x:631,z0:437,z1:440};
  // 球队门设在南广场西端，独享门厅、楼梯和内廊。公共客梯和折返梯留在围墙外。
  const squadDoor={x:589.5,z:454,left:588,right:591};
  const lower=[];
  boundary.forEach((a,i)=>{
    lower.push(a);
    const next=boundary[(i+1)%boundary.length];
    if(a[1]<=busDoor.z0&&next[1]>=busDoor.z1&&a[0]>629)
      lower.push([busDoor.x,busDoor.z0],[busDoor.x,busDoor.z1]);
    if(a[1]>454&&a[0]>608&&next[0]<603)
      lower.push([608,456.554],[607.35,456.02],[603.65,456.02]);
    if(a[0]>squadDoor.right&&next[0]<squadDoor.left&&a[1]>453)
      lower.push([592,454.62],[squadDoor.right,squadDoor.z],[squadDoor.left,squadDoor.z],[587.28,454.05]);
  });
  const hall=[[642,430],[650.5,430],[650.5,450.5],[642,450.5]];
  const south=[604,456,607],streetDoors=[[435,438],[447,450]];
  const sidelights=[[604.02,456.02,.12,.24],[606.98,456.02,.12,.24],
    [603.65,456.02,.16,.33],[607.35,456.02,.16,.33]];
  // 从东北角连续转到停车场，再从桂园街上空回接南看台。
  const eastStart=76,eastBays=65;
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  function knots(r){
    return [
      [0,arc(eastStart,r)],
      [18,[651.27,431.2],[632,419.57],[646.24,420.59]],
      [27,[657.26,444.1],[652.82,435.72],[655.82,438.93]],
      [40,[659.63,471.02],[659.68,452.52],[659.63,462.46]],
      [45,[654.24,476.92],[659.63,475.37],[658.18,476.92]],
      [50,[644.38,476.92],[651,476.92],[648,476.92]],
      [56,[635.92,470.15],[639.72,476.92],[638.24,474.91]],
      [eastBays,arc(11,r),[632.03,462.23],[627.38,460.53]]
    ];
  }
  const curb=knots(13),eave=knots(12.86);
  function shoulder(i,roof=false){
    const path=roof?eave:curb,k=path.findIndex(([n])=>n>=i);
    if(!k)return path[0][1];
    const [start,a]=path[k-1],[end,d,b,c]=path[k],t=(i-start)/(end-start);
    return mix(mix(mix(a,b,t),mix(b,c,t),t),mix(mix(b,c,t),mix(c,d,t),t),t);
  }
  const outline=[];
  for(let i=0;i<=eastBays*2;i++)outline.push(shoulder(i*.5));
  for(let j=10;j>eastStart-count;j--)outline.push(arc(j));

  const stairs=[582,444,585,449],lift=[581,438,583,440];
  const squads=[
    {name:'镜湖',shirt:'197cb5',shorts:'17446c',keeper:'ecaa2d'},
    {name:'南港',shirt:'ee633e',shorts:'952f31',keeper:'795194'}
  ];
  // 南厅双梯贯穿训练馆，但仅在街层与环廊停靠。环廊端最后 5.6 米开洞。
  function express(x,from,rail,name){
    const to=from-8.6;
    const flight=LANDING3.straight([x,from],[x,to],rail,35);
    const cut=level=>[x-rail,to,x+rail,level===3?to+5.6:from];
    return {...flight,lower:1,upper:3,name,cut};
  }
  const entryFlights=[express(600.5,452.1,1.56,'南厅西梯'),express(610.5,452.1,1.56,'南厅东梯')];
  const squadFlight=express(squadDoor.x,451.7,1.02,'球队专梯');
  const expressFlights=[...entryFlights,squadFlight];
  // 赛事后勤与四角观众楼梯互不借道。低端对准更衣室出口，高端在西球门两翼。
  const teamFlights=[[583.86,434.32,440.67],[586.10,456.64,450.09]].map(([x,z,v],team)=>({
    ...LANDING3.straight([x,z],[x,v],.70,27),lower:3,team,name:team?'客队通道':'主队通道'
  }));
  // 平层只做低栏分流。从短梯看比赛时，栏顶低于前排视线，跳跃按实体高度处理。
  const halfWidth=12,benchZ=halfWidth+1.1;
  const field=[],fence=[],fenceHeight=.72,teamHeight=1.04;
  const visit=[-23.52,-2.5],westLine=-22.85,split=8.52;
  for(const [e,s] of [[1,1],[1,-1],[-1,-1],[-1,1]]){
    const corner=[[e*21.25,s*13.58],[e*22.34,s*13.08]];
    if(e>0)corner.push([23.52,s*11.62]);
    else corner.push([westLine,s*11.62],[westLine,s*5.25],[visit[0],s*4.46]);
    field.push(...(e*s>0?corner:corner.reverse()));
  }
  field.forEach((a,i)=>{
    const b=field[(i+1)%field.length];
    if(a[0]===visit[0]||b[0]===visit[0])return;
    fence.push([a,b]);
  });
  // 西球门后从北到南为主队、参观和客队三道口。球队通道沿实际井沿围合，
  // 两端横栏分别连到外壳和场边栏，观众从角厅出来只能沿外圈走向自己的分区。
  const x=visit[0],visitPosts=[[x,visit[1]-.66],[x,visit[1]+.66]];
  fence.push([[x,-3.35],visitPosts[0],teamHeight],[visitPosts[1],[x,3.35],teamHeight]);
  for(const g of teamFlights){
    const side=g.team?1:-1;
    const edge=(t,e)=>local(...g.point(t,e*g.dz*g.rail));
    const west=edge(g.run,-1),east=edge(g.run,1);
    const along=(a,b,v)=>mix(a,b,(v-a[1])/(b[1]-a[1]));
    const A=edge(0,-1),B=edge(0,1);
    const inner=along(A,west,side*3.35),outer=along(B,east,side*5.25);
    const left=along(A,west,side*split),right=along(B,east,side*split);
    g.mouth=[[x,side*3.35],[westLine,side*5.25]];
    fence.push([A,B],[A,left],[B,right],[[-29.91,side*split],left],[right,[westLine,side*split]],
      [left,inner,teamHeight],[right,east,teamHeight],[inner,g.mouth[0],teamHeight],[outer,g.mouth[1],teamHeight]);
  }
  // 四条看台梯沿着球场长边嵌入座席，低端接环廊，高端朝中线。
  // 门口整条平坡留给疏散，梯井前仍有两排座位。配色、区号和进出路线均随门编号。
  const gates=[],aisles=[],sections=[],fans=[],waves=6;
  const stand={back:.873,handrail:.78,pitch:.54,riser:.37};
  const row=([u,v,x,z],t,y)=>[u+x*t,y,v+z*t];
  function bank(a,b,rows){
    const [u,v]=a,w=Math.hypot(b[0]-u,b[1]-v),c=(b[0]-u)/w,s=(v-b[1])/w;
    const depth=Math.hypot(a[2],a[3]),height=rows*stand.riser;
    const edge=(t,y)=>({left:0,right:w,v:depth*t,y});
    const point=(d,t)=>[u+c*d+s*depth*t,v-s*d+c*depth*t];
    function contains(x,z,pad){
      const d=(x-u)*c-(z-v)*s,k=(x-u)*s+(z-v)*c;
      return d>=-pad&&d<=w+pad&&k>=-pad&&k<=depth+pad;
    }
    return {a,b,u,v,yaw:angle+Math.atan2(s,c),rows,height,depth,w,point,edge,contains};
  }
  const portal=10.24,ring=14.31;
  // 环路中心、横向通廊和梯前平台也给导向铺装、楼层图和步行验收使用。
  const concourse={west:597.78,east:631.48,north:429.14,south:454.61,cross:440.26,transfer:643.42};
  const visitHall=[[582,441.64],[580.33,441.64],[580.33,437.08],[582.05,434.43],[582.05,433],
    [584.68,430.24],[586.62,concourse.north],[concourse.west,concourse.north]];
  for(const [east,south,code,tint] of [[-1,-1,'A','217eaf'],[1,-1,'B','178573'],
    [1,1,'C','bc6536'],[-1,1,'D','77518c']]){
    const at=(u,v)=>[u*east,v*south],place=(u,v)=>world(...at(u,v));
    const name=code+'  '+(east>0?'东':'西')+(south>0?'南':'北')+'看台';
    const gate={...LANDING3.straight(place(18.02,17.92),place(11.12,17.92),1.05,27),
      lower:3,name,code,tint,east,south};
    const turn=gate.point(-1.9),x=east<0?concourse.west:concourse.east;
    const z=south<0?concourse.north:concourse.south;
    const bend=code==='D'?460.12:z;
    gate.lobby=[[x,concourse.cross],[x,z]];
    if(z!==bend)gate.lobby.push([x,bend]);
    if(Math.abs(x-turn[0])>.05)gate.lobby.push([turn[0],bend]);
    gate.lobby.push(turn,gate.entry);
    gates.push(gate);
    const landing=place(portal,17.92),front=place(portal,ring);
    gate.apron=[landing,place(portal,15.86),front];
    // 各段按前缘两端和进深放样，方向统一朝草地。短梯与同排座椅共用高度。
    function block(p,q,depth,n){
      const dx=q[0]-p[0],dz=q[1]-p[1],k=depth/Math.hypot(dx,dz);
      const entry=pt=>[...at(...pt),...at(-dz*k,dx*k)];
      return east*south>0?bank(entry(p),entry(q),n):bank(entry(q),entry(p),n);
    }
    function steps(f,outer){
      // 靠座席的一侧只留每排的短扶手。连续栏杆设在台阶临空边，避免横断排口。
      f.rails=outer?[east*south===outer?f.b:f.a]:[];
      f.steps=2*f.rows;
      // 末级兼作转身平台，扶手前留 58 厘米，足够最长身形的前后脚同时落地。
      const run=(f.depth-.58)/(f.steps-1);
      f.treads=Array.from({length:f.steps+1},(_,i)=>i===f.steps?1:i*run/f.depth);
      f.stop=1-.51/f.depth;
      aisles.push(f);
      return f;
    }
    const long=(l,r,n)=>block([l,15.05],[r,15.05],n*.70,n);
    if(east===1)steps(long(-.83,.83,6));
    const main=steps(long(7.97,9.19,6),1),wing=steps(long(18.08,19.38,2),1);
    const corner=steps(block([20.55,16.82],[21.59,15.78],2.08,3),-1);
    function sector(f,access,number,turns){
      const id=code+number,chairs=[],path=[...gate.apron,...turns.map(p=>place(...p))];
      const normal=-Math.PI/2-f.yaw;
      const atStep=t=>world(...access.point(access.w/2,t));
      path.push(atStep(-.69/access.depth));
      const size=Math.floor((f.w-.06)/stand.pitch);
      for(let r=0;r<f.rows;r++){
        const t=(r+.54)/f.rows,line=[];
        for(let k=0;k<size;k++){
          const d=f.w/2+(k-(size-1)/2)*stand.pitch;
          const [u,v]=f.point(d,t),[x,z]=world(u,v);
          const aisle=atStep(access.treads[2*r+1]+.07/access.depth);
          line.push({sector:id,r,k,u,v,x,z,ang:normal,rise:(r+1)*stand.riser,aisle});
        }
        chairs.push(line);
      }
      const accessPath=[gate.door,...path,atStep(access.stop)];
      Object.assign(f,{id,gate,chairs,path,access,accessPath});
      sections.push(f);
      // 票根持有真正的椅子。开场和散场依次通过本区出口、平台、场外走道。
      const count=Math.min(size,number===1?8:number===4?6:4);
      for(let i=0;i<count;i++){
        const seed=17*sections.length+31*i,line=chairs[seed%f.rows];
        const seat=line[Math.floor((i+.5)*size/count)];
        fans.push(Object.assign(seat,{seed,wave:seed%waves,path}));
      }
    }
    sector(long(.83,7.97,6),main,1,[]);
    sector(long(11.36,18.08,2),wing,2,[]);
    sector(block([21.59,15.78],[25.48,11.89],2.08,3),corner,3,[[20.4,ring],[21.97,14.48]]);
    if(east>0){
      const end=(l,r)=>block([24.96,r],[24.96,l],4.2,6);
      if(south>0)steps(end(-.83,.83));
      const aisle=steps(end(8.52,9.88),-1);
      sector(end(.83,8.52),aisle,4,[[20.4,ring],[21.97,14.48],[23.35,13.11],[24.25,11.52]]);
    }
  }
  // 网格供布局和寻路使用，实走和镜头用每排台基、扶手及井壁的实际接触面。
  function pitch(x,z,pad=0,broken){
    const [u,v]=local(x,z),a=Math.abs(u),b=Math.abs(v);
    if(Math.hypot(Math.max(0,a-17),Math.max(0,b-7))>12.33-pad)return false;
    if(sections.some(s=>s.contains(u,v,pad))||gates.some(g=>g.inside(x,z,pad)))return false;
    const side=u>0?'E':'W';
    if(!broken?.['goal'+side]&&a>=21.94-pad&&a<=23.16+pad&&b<1.61+pad&&
        (a>=23.04-pad||b>1.49-pad))return false;
    if(!broken?.['bench'+side]&&v>benchZ-.29-pad&&v<benchZ+.32+pad&&a>7.74-pad&&a<12.54+pad)return false;
    return true;
  }
  return {angle,world,local,bowl,lower,hall,outline,south,sidelights,streetDoors,busDoor,stairs,lift,squads,grass:11.218,
    coreHeight:3.11,squadDoor,squadFlight,expressFlights,visitHall,concourse,field,halfWidth,benchZ,fence,fenceHeight,visit,visitPosts,entryFlights,teamFlights,gates,sections,fans,waves,
    rim,arc,shoulder,count,eastStart,eastBays,stand,row,pitch,aisles};
})();
if(typeof module!=='undefined')module.exports=JinghuForm;
