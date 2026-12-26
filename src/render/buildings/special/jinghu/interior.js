// 空间陈设只按房间生命周期装配。厅门、楼梯、候梯标识及可损毁家具由 CI3 提供。
function jinghuInterior(p,group,contact,owned){
  const F=JinghuForm,l=p.level,park=p.jinghuParking,high=p.ceilY-p.floorY;
  const root=TIDE_KIT.branch(group,p.tenant),k=new TIDE_KIT.Kit(root,16);
  const ink=0x143946,cream=0xf6edd5,brass=0xd4994a,jade=0x246c69;
  const box=(x,y,z,w,h,d,c,yaw=0,mat='stone')=>k.box(x,y,z,w,h,d,c,mat,yaw);
  const wall=(x,z,w,d,h=high,yaw=0,owner=null)=>contact.wall(p,x,h*.5,z,w,h,d,yaw,owner);
  const label=(name,x,z,a,w,y)=>k.sign(x,y,z,w,.47,name,'',a,'#143946','#fff8df',null);
  function sign(name,x,z,a=0,w=3,y=2.36,back=name){
    const c=Math.cos(a),s=Math.sin(a);
    box(x,y,z,w+.12,.558,.076,ink,a,'metal');
    box(x,y-.269,z,w+.12,.032,.089,brass,a,'metal');
    const top=p.ceiling?high:y+.85;
    for(const t of [-.37,.37]){
      const dx=x+t*w*c,dz=z-t*w*s;
      if(p.ceiling)box(dx,(top+y)/2,dz,.038,top-y,.038,ink);
      else box(dx,y/2,dz,.051,y,.051,ink);
    }
    label(name,x+s*.044,z+c*.044,a,w,y);
    label(back,x-s*.044,z-c*.044,a+Math.PI,w,y);
  }
  function segment(x,z,u,v,outer=false,h=high){
    const length=Math.hypot(u-x,v-z),n=outer?Math.ceil(length):1;
    for(let i=0;i<n;i++){
      const t=(i+.5)/n,a=x+(u-x)*t,b=z+(v-z)*t;
      let owner=null;
      if(outer){
        const tx=Math.min(p.x1,Math.max(p.x0,Math.floor(a))),tz=Math.min(p.y1,Math.max(p.y0,Math.floor(b)));
        owner=PartIndex.recordPanel(p,tx,tz,true);
      }
      wall(a,b,length/n+.01,.16,h,-Math.atan2(v-z,u-x),owner);
    }
  }
  if(p.ceiling){
    const holes=verticalOpenings(p,l<p.stairs.last);
    slabPanels3(p.x0,p.y0,p.x1+1,p.y1+1,holes,(a,b,c,d)=>p.slabs.push(slabBox3(a,b,c,d,p.ceilY,p.ceilY+.21)));
  }
  if(park){
    const h=l===3?high:1.09;
    const edge=(...a)=>segment(...a,true,h);
    if(l===2){edge(640,455,653,455);edge(656,455,658,455);}
    else edge(640,455,658,455);
    if(!l){edge(640,455,640,464);edge(640,465,640,475);}
    else edge(640,455,640,475);
    edge(658,455,658,475);edge(640,475,658,475);
    for(const z of [463,468]){
      box(649,high-.17,z,17.5,.19,.26,ink);
      for(const x of [644,653])box(x,high-.285,z,3,.055,.15,cream,0,'emit');
    }
    if(l===2)sign('↑  球场东厅    B04',654.44,459,0,3.6,2.36,'停车区   P3');
    sign(l===3?'设备层':'P'+(l+1)+'    客梯 →',650,461,0,2.4,2.36,l===3?'设备层':'← 客梯    P'+(l+1));
  }else if(l===3){
    const [a,b,d]=[F.stand.aisle,F.stand.west,F.stand.d];
    function local(u,v,w,t,h,o){
      const [x,z]=F.world(u,v);
      wall(x,z,w,t,h,F.angle,o);
    }
    for(let i=0;i<F.count;i++){
      const [x,,z]=F.row(i,0,0),[u,,v]=F.row(i+1,0,0);
      if(x<-24&&Math.abs(z+v)/2<b||Math.abs(x+u)*.5<a)continue;
      segment(...F.world(x,z),...F.world(u,v),false,2.74);
    }
    local(-29.32,0,.16,2*b,3.1);
    for(const s of [-1,1]){
      local(-27,s*b,4.8,.14,2.64);
      local(0,s*(d+3.48),a*2,.16,3.3);
      for(const side of [-1,1])local(side*a,s*(d+1.74),.11,3.48,3.1);
    }
    for(const o of p.objs){
      if(!o.jinghu||o.broken)continue;
      const s=o.jinghu.endsWith('E')?1:-1;
      if(o.jinghu.startsWith('goal')){
        local(s*23.09,0,.088,3.1,1.47,o);
        for(const v of [-1.55,1.55])local(s*22.55,v,1.16,.085,1.51,o);
      }else if(o.jinghu==='score')local(-28.85,-.76,.45,.51,1.1,o);
      else local(s*9.93,15.18,4.55,.55,.92,o);
    }
    label('西看台   ·   观众环廊 ↓',583,449.024,0,1.94,2.77);
  }else{
    const poly=l===2?F.outline:F.lower;
    poly.forEach(([x,z],i)=>{
      const [u,v]=poly[(i+1)%poly.length];
      if(!l&&x===607.35&&u===603.65){
        segment(x,z,606,z,true);segment(605,z,u,v,true);
      }else segment(x,z,u,v,l<2);
    });
    if(l===2){
      const {x,z0,z1}=StationEntry.jinghu.venue;
      segment(x,435.29,x,z0);segment(x,z1,x,445);
      segment(x,435.29,648.66,435.29);segment(x,445,648.66,445);
      segment(648.66,435.29,648.66,445);
      segment(640,455,653,455);segment(656,455,658,455);
      segment(640,455,640,475);segment(658,455,658,475);segment(640,475,658,475);
      sign('B04  镜湖站',x-.17,442.5,-Math.PI/2,2.98,2.83,'镜湖足球场   ·   东厅');
      sign('← 停车楼    球场看台 ↑',639.4,441,Math.PI/2,4.2,2.91,'镜湖站 ↑    停车楼 →');
      sign('停车楼 P3  ↑',654.5,453,Math.PI,2.88,2.36,'← 球场东厅');
      for(const z of [438.3,439.1])box(615,.019,z,56,.012,.119,z<439?jade:brass);
      for(const x of [643.32,644.12])box(x,.019,445.4,.119,.012,14.2,jade);
      box(649.3,.019,452.5,11.18,.012,.13,jade);
      box(654.84,.019,453.75,.13,.012,2.5,jade);
    }
    for(const {type,x,z,w,d,name} of p.fittings){
      wall(x,z,w,d);
      if(type==='post'){
        box(x,high/2,z,w,high,d,cream);
        for(const y of [.29,high-.21])box(x,y,z,w+.06,.42,d+.06,jade);
        box(x,.52,z,w+.08,.066,d+.08,brass);
      }else{
        box(x,high/2,z,w,high,d,type==='back'?jade:cream);
        box(x,.18,z,w+.024,.36,d+.024,ink);
        if(name){
          const top=high-.36;
          box(x,top,z+6.95,w,.68,.34,ink);
          box(x,top-.31,z+6.95,w,.065,.38,brass);
          label(name,x,z+7.13,0,3.4,top);
          for(const dx of [-2.7,0,2.7]){
            box(x+dx,high-.084,z+3.62,.25,.068,4.52,cream,0,'emit');
            box(x+dx,1.28,z+.13,.036,1.93,.06,brass);
          }
          box(x,.019,z+3.85,w-.85,.011,6.46,l===1?0x90b4a4:0xcbba9d);
        }
      }
    }
    for(const x of [589,598,612,622]){
      box(x+.5,high-.1,440,.34,.19,11.2,jade);
      box(x+.5,high-.21,439,.18,.054,5.5,cream,0,'emit');
    }
    if(l===1)for(let i=0;i<4;i++)box(606+i,.019,444,.063,.012,19.4,cream);
    if(!l){
      sign('← 球队商店     售票  ↑',605.5,444,0,4.2,2.36,'南门  ↑     奖杯廊 →');
      sign('南门   ↑',605.5,452,Math.PI,2.72,2.36,'票务大厅   ↑');
    }
    sign('楼梯 ↑   客梯 ←',585.1,446,Math.PI/2,2.94,2.36,l===2?'镜湖站  ↑':'主厅  ↑');
  }
  k.finish();
  root.traverse(o=>{if(o._kitBaked)owned.geos.push(o.geometry);});
}
