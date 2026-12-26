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
  // 首层和训练层的西馆沿两条道路的人行道退让。南口收成平直的一米自动门。
  const boundary=[(x,z)=>453.06+.12077*(x-579.0711)-z,(x,z)=>632.25-x,
    (x,z)=>630.05+.204*(z-430)-x,(x,z)=>626.86+.39*(z-421)-x].reduce(clip,bowl);
  const lower=[];
  boundary.forEach((a,i)=>{
    lower.push(a);
    if(a[1]>454&&a[0]>608&&boundary[(i+1)%boundary.length][0]<603)
      lower.push([608,456.554],[607.35,456.02],[603.65,456.02]);
  });
  const hall=[[642,430],[650.5,430],[650.5,450.5],[642,450.5]];
  const south=[605,456,606],streetDoors=[[435,438],[447,450]];
  const sidelights=[[604.35,456.02,1.3,.11],[606.65,456.02,1.3,.11],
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

  const stairs=[581,441,584,445],lift=[582,447,584,449];
  const squads=[
    {name:'镜湖',shirt:'197cb5',shorts:'17446c',keeper:'ecaa2d'},
    {name:'南港',shirt:'ee633e',shorts:'952f31',keeper:'795194'}
  ];
  const stand={w:24.7,d:15.85,r:5.1,dw:4.63,dd:3.48,dr:7.23,height:2.05,steps:10,aisle:1.1,west:5.45};
  function row(j,t,y){
    return rim(j,stand.w+stand.dw*t,stand.d+stand.dd*t,stand.r+stand.dr*t,y);
  }
  // 每个看台分区以同一条排线给出座面与内圈通道。远景合批和楼层观众共用座号。
  const sections=[],fans=[],waves=6;
  const cuts=[0,7,14,21,32,39,48].flatMap(v=>[v,96-v,96+v,192-v]);
  const sorted=[...new Set(cuts)].sort((a,b)=>a-b);
  const gap=v=>v%96===0?1.32:v%96===21||v%96===75?.84:.632;
  for(let j=0;j<sorted.length-1;j++){
    const lo=sorted[j],hi=sorted[j+1];
    if(lo===135||lo===144)continue;
    const a=lo+gap(lo),b=hi-gap(hi);
    sections.push({lo,a,b,m:gap(lo)});
    const size=2+(j*7+3)%4;
    for(let k=0;k<size;k++){
      const seed=17*j+31*k,r=1+seed%4;
      const q=a+(.12+.76*((k+.5)/size))*(b-a),t=(r+.51)/5,rise=(r+1)*stand.height/5;
      const [u,,v]=row(q,t,0),[u1,,v1]=row(q,0,0),[x,z]=world(u,v);
      const ang=Math.atan2(v1-v,u1-u)-angle;
      const aisle=world(u1+(u1-u)*.32,v1+(v1-v)*.32);
      fans.push({x,z,ang,rise,aisle,seed,q,t,wave:seed%waves});
    }
  }
  function rise(x,z){
    const [u,v]=local(x,z),d=Math.abs(v)-stand.d;
    if(Math.abs(u)>stand.aisle||d<=0||d>stand.dd)return 0;
    return Math.ceil(stand.steps*d/stand.dd)*stand.height/stand.steps;
  }
  // 座席不穿行。西区留出两座交通核和门前回转区，两条边线中部有登看台的实梯。
  function pitch(x,z,pad=0,broken){
    const [u,v]=local(x,z),a=Math.abs(u),b=Math.abs(v);
    if(u<-23.16-pad&&u>=-29.23+pad&&b<=stand.west-pad)return true;
    if(a<=stand.aisle-pad&&b<=stand.d+stand.dd-pad)return true;
    const dx=Math.max(0,a-stand.w+stand.r),dz=Math.max(0,b-stand.d+stand.r);
    if(dx*dx+dz*dz>(stand.r-pad)**2)return false;
    // 球门口可进入，背网和两侧网片有独立接触面。拆除后即时开放该段场地。
    const side=u>0?'E':'W';
    if(!broken?.['goal'+side]&&a>=21.94-pad&&a<=23.16+pad&&b<1.61+pad&&
        (a>=23.04-pad||b>1.49-pad))return false;
    if(!broken?.['bench'+side]&&v>14.83-pad&&v<15.44+pad&&a>7.74-pad&&a<12.54+pad)return false;
    return true;
  }
  return {angle,world,local,bowl,lower,hall,outline,south,sidelights,streetDoors,stairs,lift,squads,grass:11.218,
    coreHeight:3.11,sections,fans,waves,rim,arc,shoulder,count,eastStart,eastBays,stand,row,pitch,rise};
})();
if(typeof module!=='undefined')module.exports=JinghuForm;
