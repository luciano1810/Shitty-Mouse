// 空间陈设只按房间生命周期装配。厅门、楼梯、候梯标识及可损毁家具由 CI3 提供。
function jinghuInterior(p,group,contact,owned){
  const F=JinghuForm,l=p.level-(p.stadium?1:0),park=p.jinghuParking,high=p.ceilY-p.floorY;
  const root=TIDE_KIT.branch(group,p.tenant),k=new TIDE_KIT.Kit(root,16);
  const ink=0x143946,cream=0xf6edd5,brass=0xd4994a,jade=0x246c69;
  const box=(x,y,z,w,h,d,c,yaw=0,mat='stone')=>k.box(x,y,z,w,h,d,c,mat,yaw);
  const wall=(x,z,w,d,h=high,yaw=0,owner=null)=>contact.wall(p,x,h*.5,z,w,h,d,yaw,owner);
  const label=(name,x,z,a,w,y)=>k.sign(x,y,z,w,.47,name,'',a,'#143946','#fff8df',null);
  function sign(name,x,z,a=0,w=3,y=2.36,back=name){
    y=Math.min(y,high-.47);
    const c=Math.cos(a),s=Math.sin(a);
    box(x,y,z,w+.12,.558,.076,ink,a,'metal');
    box(x,y-.269,z,w+.12,.032,.089,brass,a,'metal');
    const top=p.ceiling?high:y+.85;
    for(const t of [-.37,.37]){
      const dx=x+t*w*c,dz=z-t*w*s;
      if(p.ceiling)box(dx,(top+y)/2,dz,.038,top-y,.038,ink);
      else box(dx,y/2,dz,.051,y,.051,ink);
    }
    label(name,x+s*.057,z+c*.057,a,w,y);
    label(back,x-s*.057,z-c*.057,a+Math.PI,w,y);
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
    const holes=verticalOpenings(p,p.level<p.stairs.last);
    // 先扣除梯口所在的矩形，斜向井边由下面的局部楼板补齐。
    if(p.stadium)for(const g of F.expressFlights){
      if(p.level>=g.lower&&p.level<g.upper)holes.push(g.cut(p.level+1));
    }
    for(const g of p.galleryFlights||[]){
      if(g.cut)continue;
      const xs=g.ends.map(a=>a[0]),zs=g.ends.map(a=>a[1]);
      holes.push([Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]);
    }
    slabPanels3(p.x0,p.y0,p.x1+1,p.y1+1,holes,(a,b,c,d)=>p.slabs.push(slabBox3(a,b,c,d,p.ceilY,p.ceilY+.21)));
  }
  // 训练馆的洞口四面封闭。环廊端保留完整的北向落脚区。
  for(const [x,z,u,v] of p.galleryVoids||[]){
    const stop=p.galleryFlights?.some(g=>g.cut&&g.upper===p.level);
    for(const a of [x,u])wall(a,(z+v)/2,.085,v-z,1.10);
    if(!stop){
      // 直达梯的上半跑高于训练层栏杆。镜头按各级实际高度避开台基。
      const g=F.expressFlights.find(f=>Math.abs(f.entry[0]-(x+u)/2)<.01);
      const floors=CITY3D.getBuilding(p.buildingId).floors,base=floors[g.lower].y+p.surfaceY;
      for(let i=0;i<g.steps;i++){
        const top=base+(floors[g.upper].y+p.surfaceY-base)*(i+1)/g.steps;
        if(top>p.floorY)p.slabs.push(slabBox3(x,z+g.run*(1-(i+1)/g.steps),u,z+g.run*(1-i/g.steps),p.floorY,top));
      }
    }
    wall((x+u)/2,v,u-x,.085,1.10);
    if(!stop)wall((x+u)/2,z,u-x,.085,1.10);
    wall((x+u)/2,(z+v)/2,u-x-.05,v-z-.54,stop?.25:1.05);
  }
  for(const g of p.galleryFlights||[]){
    const {run,rail:r,yaw,steps}=g,up=p.level===g.lower;
    if(g.cut&&!up)continue;
    const barrier=(s,w,width,depth,h)=>wall(...g.point(s,w),width,depth,h,yaw);
    // 门内留出角色半径，跨层结束立即停步或反向走都不会被接触解算弹开。
    barrier(run/2,0,2*r-.05,run-.54,up?high:.25);
    for(const side of [-1,1])barrier(run/2,side*r,.086,run,up?high:1.09);
    barrier(up?run:0,0,2*r,.075,up?high:1.09);
    if(!up)continue;
    const base=p.floorY+p.surfaceY,deck=g.cut?p.entryDeck:F.grass-.018;
    const slab=(s,w,width,depth,lo,hi)=>
      p.slabs.push(ContactMath.shape(null,...g.point(s,w),width,depth,lo,hi,yaw));
    if(g.cut){
      // 直达梯没有中间停靠层，需从下层同时登记上方厚板，按实际梯井扣除洞口。
      const end=g.along(...g.cut(g.upper).slice(2));
      const [x,z,u,v]=g.cut(g.upper);
      const openings=F.expressFlights.map(f=>f.cut(g.upper));
      slabPanels3(x-1.6,z-2,u+1.6,v+3,openings,(a,b,c,d)=>
        p.slabs.push(slabBox3(a,b,c,d,deck-JinghuSite.link.deck,deck)));
      for(const side of [-1,1])slab(run/2,side*r,.086,run,base,deck+1.10);
      slab(end,0,2*r,.085,deck,deck+1.10);
    }else{
      for(const side of [-1,1]){
        slab(run/2,side*(r+1.5),3,run,deck-.32,deck);
        slab(run/2,side*r,.086,run,base,deck+1.05);
        slab(side<0?-1.5:run+1.5,0,2*r+6,3,deck-.32,deck);
      }
      slab(0,0,2*r,.066,deck,deck+1.05);
    }
    for(let i=0;i<steps;i++)slab(run*(i+.5)/steps,0,2*r,run/steps,base,base+(deck-base)*(i+1)/steps);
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
    sign(l===3?'设备层':'P'+(l+1)+'    客梯 →',650,461,0,2.4,2.36,l===3?'设备层':'← 客梯    P'+(l+1));
  }else if(l===3){
    const {back}=F.stand;
    function local(u,v,w,t,h,o){
      const [x,z]=F.world(u,v);
      wall(x,z,w,t,h,F.angle,o);
    }
    function rimAt(q,t){
      const [u,,v]=F.row(q,t,0);
      return F.world(u,v);
    }
    function guard([x,z],[u,v],h){
      wall((x+u)*.5,(z+v)*.5,Math.hypot(u-x,v-z)+.01,.086,h,-Math.atan2(v-z,u-x));
    }
    for(const [a,b,h=F.fenceHeight] of F.fence)guard(F.world(...a),F.world(...b),h);
    for(const opening of [F.visitPosts,...F.teamFlights.map(g=>g.mouth)]){
      for(const end of opening)wall(...F.world(...end),.078,.078,2.88);
      const [[a,b],[c,d]]=opening,[x,z]=F.world((a+c)/2,(b+d)/2);
      contact.wall(p,x,2.88,z,Math.hypot(a-c,b-d)+.06,.42,.094,F.angle+Math.PI/2+Math.atan((c-a)/(d-b)));
    }
    function frame({u,v,yaw}){
      const [x,z]=F.world(u,v);
      return {x,z,yaw,low:0,solidShape:{c:Math.cos(yaw),s:Math.sin(yaw)}};
    }
    const room=contact.room(p);
    // 每排座区只挡到该排椅背。转动视角时，镜头不会穿入高排或被内圈的整面墙推回。
    for(const section of F.sections){
      const owner=frame(section),{edge,rows,height}=section;
      for(let i=0;i<rows;i++){
        const t=i/rows,last=(i+1)/rows,y=height*last+back;
        const block=ContactMath.wedge(owner,edge(t,y),edge(last,y));
        block.owner=null;
        room.add(block);
      }
    }
    // 后墙跟随围护圆角。各段单独封住最后一级，不再用一条弦穿过转角席。
    const rearRim=q=>{const [u,,v]=F.rim(q,29.52,19.52,12.52,0);return F.world(u,v);};
    for(let q=0;q<F.count;q++)guard(rearRim(q),rearRim(q+1),3.1);
    for(const f of F.sections)if(f.rows>=3)guard(rimAt(f.a,1),rimAt(f.b,1),f.height+1.04);
    for(const aisle of F.aisles){
      const owner=frame(aisle),{a,b,edge,rails,steps,height,treads}=aisle;
      guard(rimAt(a,1),rimAt(b,1),height+.85);
      // 踏面、镜头和座席侧板共用渲染的分段。即使在弧形看台，转角处也只升一级。
      for(let i=0;i<steps;i++){
        const t=treads[i],last=treads[i+1],y=height*(i+1)/steps;
        const block=ContactMath.wedge(owner,edge(t,y),edge(last,y));
        room.cover(block);
        p.slabs.push({...block,low:p.floorY,high:p.floorY+y,midY:p.floorY+y});
        const reach=Math.min(1,(t+last)*.5/treads[steps-1]);
        for(const q of rails)guard(rimAt(q,t),rimAt(q,last),height*reach+F.stand.handrail);
      }
    }
    for(const o of p.objs){
      if(!o.jinghu||o.broken)continue;
      const s=o.jinghu.endsWith('E')?1:-1;
      if(o.jinghu.startsWith('goal')){
        local(s*23.09,0,.088,3.1,2.06,o);
        for(const v of [-1.55,1.55])local(s*22.55,v,1.16,.085,2.06,o);
      }else if(o.jinghu==='score')local(-28.85,-.76,.45,.51,1.1,o);
      else if(o.jinghu.startsWith('bench')){
        local(s*9.93,F.benchZ+.01,4.29,.55,.90,o);
        local(s*12.319,F.benchZ+.035,.431,.444,.50,o);
      }
    }
    // 西看台上方的比分屏和转播窗只限制镜头，不影响下面的三条通路。
    p.slabs.push(ContactMath.shape(null,...F.world(-27.22,0),4.33,16.94,14.418,16.69,F.angle));
    p.slabs.push(ContactMath.shape(null,...F.world(-24.81,0),.36,7.11,14.69,16.82,F.angle));
    // 西侧参观廊：引导线绕过井道，不在客梯、楼梯和球员出口前另立支架。
    const [lx,,rx,front]=F.lift,[sx,rear]=F.stairs;
    const {x:stairsX,mid,front:end}=p.flight;
    const liftX=(lx+rx)/2,turn=sx-.47,gate=F.world(...F.visit);
    const through=[turn,gate[1]-.26];
    // 顶层西跑封口，抵达和下行共用东跑。地面引导从开放的梯口起步。
    const route=[[stairsX+mid,end+.08],[stairsX+mid,end+.61],[turn,end+.61],through,gate];
    function trace([x,z],[u,v]){
      box((x+u)/2,.022,(z+v)/2,Math.hypot(u-x,v-z)+.056,.007,.062,brass,-Math.atan2(v-z,u-x),'metal');
    }
    for(let i=1;i<route.length;i++)trace(route[i-1],route[i]);
    trace([liftX,front+.08],[liftX,front+.86]);
    trace([liftX,front+.86],through);
    function plate(name,x,y,z,yaw,w){
      box(x,y,z,w+.07,.51,.047,ink,yaw,'metal');
      label(name,x+.028*Math.sin(yaw),z+.028*Math.cos(yaw),yaw,w,y);
    }
    plate('出口  ·  参观客梯 ↓',liftX,2.75,front+.093,0,1.87);
    plate('← 球场参观    楼梯 →',stairsX,1.52,rear-.076,Math.PI,2.59);
    plate('← 客梯    出口楼梯 →',sx-.073,1.52,(rear+end)/2,-Math.PI/2,2.98);
  }else{
    const poly=l===2?F.outline:F.lower;
    poly.forEach(([x,z],i)=>{
      const [u,v]=poly[(i+1)%poly.length];
      if(!l&&(x===F.busDoor.x&&u===x||x===F.squadDoor.right&&u===F.squadDoor.left))return;
      if(!l&&x===607.35&&u===603.65){
        segment(x,z,606.98,z,true);segment(604.02,z,u,v,true);
      }else{
        segment(x,z,u,v,l===0||l===1);
        if(l<0){
          const a=-Math.atan2(v-z,u-x),len=Math.hypot(u-x,v-z),cx=(x+u)/2,cz=(z+v)/2;
          box(cx,high/2,cz,len+.04,high,.16,cream,a);
          box(cx,.52,cz,len+.04,1.04,.18,jade,a);
          box(cx,1.06,cz,len+.04,.057,.19,brass,a);
        }
      }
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
      const {west,east,north,south,cross,transfer}=F.concourse;
      const {link}=JinghuSite,mx=(link.x0+link.x1)/2,mz=(z0+z1)/2;
      // 四段环廊与中间横廊共用一条标高。每条色带从分岔处一直延伸到对应梯口。
      const paving=(l,t,r,b)=>box((l+r)/2,.015,(t+b)/2,r-l,.006,b-t,0xc5b493);
      paving(west-1,north-1,east+1,north+1);
      paving(west-1,south-1,east+1,south+1);
      for(const u of [west,east]){
        paving(u-1,north+1,u+1,cross-1.36);
        paving(u-1,cross+1.36,u+1,south-1);
      }
      paving(west-1,cross-1.36,transfer+1.44,cross+1.36);
      paving(transfer-1.44,cross+1.36,transfer+1.44,451);
      paving(transfer+1.44,z0,x,z1);
      paving(transfer-1.44,451,link.x1,454);
      paving(link.x0,454,link.x1,link.z);
      const line=(points,tint,y=.024,w=.14)=>{
        for(let j=1;j<points.length;j++){
          const [x,z]=points[j-1],[u,v]=points[j];
          box((x+u)/2,y,(z+v)/2,Math.hypot(u-x,v-z),.007,w,tint,-Math.atan2(v-z,u-x),'rubber');
        }
      };
      line(F.visitHall,brass,.029,.115);
      line([[582,440.24],F.visitHall[0],[581.42,441.64],[581.42,449.92],[583.64,449.92]],brass,.028,.087);
      for(const room of p.teamRooms){
        const color=parseInt(F.squads[room.team].shirt,16),shift=room.team?.19:-.19;
        const [a,b,c,d]=room.approach;
        line([[a[0]+shift,a[1]],[b[0]+shift,b[1]+shift],[c[0],c[1]+shift],d],color,.034,.147);
      }
      line([[west,cross-.41],[transfer-.33,cross-.41],[transfer-.33,mz],[x,mz]],jade);
      line([[west,cross+.41],[transfer+.33,cross+.41],[transfer+.33,452.5],[mx,452.5],[mx,link.z]],brass,.026);
      for(const gate of F.gates){
        const {code,tint,lobby,east:e,south:s}=gate,c=parseInt(tint,16);
        const [[a,b],[u,v]]=lobby;
        line(lobby,c,.034,.205);
        line([[u,v],[(west+east)/2,v]],c,.031,.15);
        // 楼梯侧墙的大号区字在低机位也可见，吊牌放在直段前方，避开实体墙和顶梁。
        const yaw=s<0?0:Math.PI;
        const text=code+'   '+gate.name.slice(3)+'    ↑';
        sign(text,a+(e<0?.48:0),b+s*5.1,yaw,3.04,2.84,'散场   ↑   南门  /  地铁');
        const [tx]=lobby.at(-2),turn=code==='D'?lobby[2][1]:v;
        const arrow=Math.abs(tx-a)<.05?'↑':(tx-a)*s>0?'←':'→';
        sign(code+' 区   '+arrow,a,turn-s*.36,yaw,2.14,2.4,'南门  /  地铁  ↑');
        for(const travel of [2.35,7.56,9.34]){
          const z=b+s*travel;
          for(const side of [-1,1])box(a+.174*side,.042,z,.51,.006,.088,c,side*s*.79);
        }
        const [gx,gz]=gate.point(3.49,-e*s*(gate.rail+.012));
        const rot=gate.yaw-e*s*Math.PI/2;
        box(gx,1.86,gz,5.56,2.72,.058,c,rot,'metal');
        k.sign(gx+.038*Math.sin(rot),1.9,gz+.038*Math.cos(rot),5.3,1.38,gate.name,'',rot,'#'+tint,'#fff7df',null);
      }
    }
    for(const {type,x,z,w,d} of p.fittings){
      wall(x,z,w,d);
      if(type==='post'){
        box(x,high/2,z,w,high,d,cream);
        for(const y of [.29,high-.21])box(x,y,z,w+.06,.42,d+.06,jade);
        box(x,.52,z,w+.08,.066,d+.08,brass);
      }else{
        box(x,high/2,z,w,high,d,type==='back'?jade:cream);
        box(x,.18,z,w+.024,.36,d+.024,ink);
        box(x,high-.15,z,w+.027,.157,d+.027,ink);
        if(type==='back'){
          for(let t=.6;t<w-.3;t+=1.26)box(x-w/2+t,1.27,z,.023,1.82,d+.03,brass);
        }
      }
    }
    for(const {name,x,z,width,yaw,back} of p.wayfinding)sign(name,x,z,yaw,width,l===1?2.07:2.38,back);
    // 每跨灯带留在楼板下方，贯通井、门楣和球员登场口上方不横穿吊顶。
    const strip=(x,z,w,d)=>box(x,high-.087,z,w,.054,d,0xffe8bc,0,'emit');
    if(l<0){
      jinghuPractice(p,k,contact);
      box(623,.017,446.4,9.7,.008,8.95,0x36585b,0,'rubber');
      box(591.4,.017,447.6,9.15,.008,7.18,0xb3b299);
      for(const [x,w] of [[592,12],[618,4]]){
        for(const s of [-1,1])box(x,.021,439.5+s*1.17,w,.007,.092,brass);
      }
      for(const x of [621,626])for(const z of [443.5,448.5])
        for(const side of [-1,1])box(x+side*1.55,.024,z,.05,.006,2.94,brass);
      for(const x of [591,602,611,623])for(const z of [430,437,445,451]){
        box(x,high-.11,z,4.67,.14,.46,ink,0,'metal');
        box(x,high-.198,z,4.39,.058,.31,cream,0,'emit');
      }
      sign('B1   青训练球馆   ↑',587.5,441,Math.PI/2,3,2.61,'B1    客梯  ↑');
    }else{
      for(const x of [590,598,613,622])for(const z of [430,438,447])strip(x,z,.19,4.8);
      for(const x of [592,615,625])strip(x,451,4.1,.17);
      if(l===1){
        box(592,.017,446.4,11.9,.008,8.84,0x364e55,0,'rubber');
        box(618.98,.017,447.33,11.29,.008,8.84,0xb9ae97);
        for(let i=0;i<4;i++)for(const s of [-1,1])
          k.sign(607+s*18.36,.031,436.7+i,.56,.58,String(i+1),'',s*Math.PI/2,'#235a59','#fff2cc',null,-Math.PI/2);
        box(607,.017,438.2,40,.008,4.2,0x357b77,0,'rubber');
        for(let i=0;i<=4;i++)box(607,.024,436.2+i,39.8,.006,.044,cream);
        for(const x of [588,626])box(x,.026,438.2,.09,.006,4,cream);
        for(const x of [591,601,611,621])for(const s of [-1,1])
          box(x,.027,437.7+s*.165,.45,.006,.073,cream,s*.78);
      }else if(!l){
        // 南门中轴的椭圆场标、分向色带和票厅共用一个地坪。两侧梯井的实体包边直抵楼板。
        const {x,z0,z1}=F.busDoor,z=(z0+z1)/2;
        sign('← 看台直梯     球队商店 ↑',x-3.15,z,Math.PI/2,3.95,2.34,'东门出口  ↑    公交 12 路');
        sign('← 球队商店    公交东门 →',605.5,z,0,4.86,2.38,'← 公交东门    球队商店 →');
        for(const side of [-1,1]){
          const g=F.squadFlight,px=g.entry[0],pz=g.entry[1],color=parseInt(F.squads[side<0?0:1].shirt,16);
          box(px+side*(g.rail+.01),high/2,g.point(g.run/2)[1],.078,high,g.run,ink);
          box(px+side*.55,.024,pz+.43,.096,.008,1.83,color);
          box(617.8,.018,z+side*1.07,26.24,.009,.066,brass);
          box(605.5+side*2.87,.018,448.75,.066,.009,10.76,brass);
        }
        box(605.5,.019,455.06,3.39,.013,1.67,jade,0,'cloth');
        for(const [i,g] of F.entryFlights.entries()){
          const x=g.entry[0],colors=i?[F.gates[1],F.gates[2]]:[F.gates[0],F.gates[3]];
          const names=i?'B   C    东看台':'A   D    西看台';
          sign(names+'   ↑',x,452.8,0,3.08,2.31,'南门出口   ↑');
          for(const s of [-1,1]){
            const [a,b]=g.point(g.run/2,s*g.rail);
            box(a,high/2,b,.076,high,g.run,ink);
            box(a,high-.24,b,.094,.17,g.run,brass);
            box(a,.31,b,.09,.19,g.run,jade);
            for(const [i,gate] of colors.entries()){
              const color=parseInt(gate.tint,16),c=g.point((.27+i*.46)*g.run,s*(g.rail+.046));
              box(c[0],1.38,c[1],.031,1.72,3.75,color);
              k.sign(c[0]-.027*s,1.39,c[1],3.63,1.07,gate.name,'',-s*Math.PI/2,'#'+gate.tint,'#fff8df',null);
            }
          }
          for(let i=0;i<2;i++){
            const c=parseInt(colors[i].tint,16);
            box(x+(i-.5)*1.35,.021,453.07,1.28,.01,1.92,c,0,'rubber');
            for(const s of [-1,1])box(x+(i-.5)*1.35+s*.17,.032,453.24,.54,.007,.072,cream,s*.76);
          }
        }
        // 中圈图案沿大厅轴线排布，吊顶灯带与地面中圈上下对齐。
        const medallion=(r,w,h,c,mat)=>k.piece(new THREE.RingGeometry(r-w,r,56).rotateX(h>1?Math.PI/2:-Math.PI/2),
          TIDE_KIT.frame(605.5,h,449.25),c,mat);
        medallion(2.41,.18,.027,jade,'rubber');
        medallion(2.17,.044,.029,brass,'metal');
        medallion(1.83,.11,high-.16,0xffe6ae,'emit');
        medallion(2.12,.16,high-.14,ink,'metal');
        box(605.5,.022,449.25,.08,.006,4.11,brass);
        box(625.5,.017,445.52,10.31,.008,5.84,0xbebaa2);
        for(const x of [594,617]){
          box(x,.018,450.66,5.2,.008,4.72,0xc8c1a7);
          for(const side of [-1,1])box(x+side*2.53,.025,450.66,.048,.006,4.7,brass);
        }
        box(609,.018,429,19.3,.009,7.5,0xbfae90);
        box(609,.026,428.11,18.5,.006,.052,brass);
        for(const x of [601.5,606.5,611.5,616.5]){
          strip(x,428,2.36,.29);
          box(x,.027,428.11,.22,.007,.22,brass,Math.PI/4);
        }
      }else{
        box(618.5,.017,447.37,10.05,.008,9.57,0xbcb9a1);
        for(const {team,x,z,front,door,exit:[a,b]} of p.teamRooms){
          const tint=parseInt(F.squads[team].shirt,16);
          box(x+5,.018,z+(team?4.91:4.5),8.76,.009,team?8.6:7.82,tint,0,'rubber');
          box(door[0],.026,front,2.02,.009,1.15,tint,0,'rubber');
          box((a+x+.62)/2,.018,b,x+.62-a,.009,.94,tint,0,'rubber');
          for(const s of [-1,1]){
            box(x+.14,.027,b+s*.14,.46,.006,.048,cream,-s*.75);
            box(door[0]+s*1.14,1.26,front,.09,2.52,.19,tint);
          }
          for(const a of [x+2,x+6])strip(a,z+4,.18,4.72);
          for(const d of [1,team?8:7])box(x+3.47,2.19,z+d+.5,5.63,.045,.086,cream,0,'emit');
        }
        for(const [x,north,south] of [[597.78,'A','D'],[631.48,'B','C']]){
          sign('← '+south+'  南看台     '+north+'  北看台 →',x,440.26,Math.PI/2,4.32,2.73,
            '← '+north+'  北看台     '+south+'  南看台 →');
        }
        for(const g of F.entryFlights)
          sign('← A  D     B  C →',g.door[0],442.11,0,3.37,2.63,'1F  南门  ↓');
        sign('参观客梯  ·  西梯 ↑',587.47,429.21,Math.PI/2,2.49,2.47,'A—D  看台  ↑');
        sign('看台环廊  ↑',580.5,436.65,0,2.06,2.41,'参观客梯  ↑');
        sign('球队出口  ↓',589.5,442.78,Math.PI,2.26,2.51,'球队报到  ↑');
      }
    }
    if(l===0||l===1)sign('← 楼梯     客梯 →',586.65,442.3,Math.PI/2,2.98,2.22,'主厅  ↑');
  }
  k.finish();
  root.traverse(o=>{if(o._kitBaked)owned.geos.push(o.geometry);});
}

// B1 与楼层共用地坪、物件所有权和接触索引，门洞内不生成围护碰撞。
function jinghuPractice(p,k,contact){
  const {x,z,w,d,clearW,clearD,gateZ}=p.practiceCourt;
  const ink=0x163b43,deep=0x164f57,lake=0x247b78,mint=0x89bcb0,maple=0xe3b87e;
  const white=0xfff7dc,steel=0x638288,orange=0xde6337,sun=0xed9d46;
  const sides=[-1,1],base=p.surfaceY,mat=base+.049,turf=base+.063;
  const edge=clearW/2-.08,end=clearD/2-.082;
  k.box(x,base+.0245,z,clearW,.049,clearD,0x26766a,'rubber');
  const a=d/2+.045,b=w/2+.045;
  jinghuTurf(k.root,x,turf,z,-Math.PI/2,d/2,w/2,[[-a,-b],[a,-b],[a,b],[-a,b]]);
  const ground=contact.room(p);
  ground.cover(ContactMath.shape(p,x,z,clearW,clearD,0,mat,0,false));
  ground.cover(ContactMath.shape(p,x,z,w,d,0,turf,0,false));
  for(const s of sides){
    for(const v of [-8.83,-3.51,4.89,9.15])k.box(x+s*7.77,mat+.01,z+v,.149,.013,.539,white,'rubber');
    // 两侧门框单独落地，拆掉软网也不会悬空。门上方留出完整的通行净高。
    const u=x+s*edge;
    for(const v of [gateZ-1.5,gateZ+1.5]){
      k.box(u,1.615,v,.191,3.23,.132,deep,'metal');
      contact.wall(p,u,1.615,v,.191,3.23,.132,0);
    }
    k.box(u,2.93,gateZ,.196,.62,3.162,ink,'metal');
    contact.wall(p,u,2.93,gateZ,.196,.62,3.162,0);
    k.sign(u+s*.107,2.946,gateZ,2.899,.477,'练 球 馆  /  01','',s*Math.PI/2,'#163b43','#fff7dc',null);
    k.box(x-4.1+s*.373,turf+.013,z+4.35,.052,.026,5.25,ink,'rubber');
  }
  for(let i=0;i<=10;i++)k.box(x-4.1,turf+.019,z+1.753+i*.518,.771,.026,.058,sun,'rubber');

  function fence(o){
    const long=o.practice==='side',span=long?o.to-o.from:clearW;
    const u=long?x+o.side*edge:x,v=long?(o.from+o.to)/2:z+o.side*end;
    const yaw=long?Math.PI/2:0,depth=long?.149:.12;
    contact.wall(p,u,1.68,v,span,3.36,depth,yaw,o);
    k.at(u,0,v,yaw,()=>{
      k.box(0,mat+(long?.41:.362),0,span,long?.819:.723,depth,long?lake:deep,'rubber');
      if(long)k.box(0,mat+.862,0,span,.085,.187,maple,'wood');
      const posts=long?5:8,run=span-.19;
      for(let i=0;i<=posts;i++)k.box((i/posts-.5)*run,1.67,0,.069,3.34,.089,steel,'metal');
      for(let i=0;i<5;i++)k.box(0,1+i*.568,0,span-.11,.023,.024,mint,'cloth');
      const strands=Math.floor(span/.427);
      for(let i=0;i<=strands;i++)k.box((i-strands/2)*.427,2.055,0,.014,2.59,.014,mint,'cloth');
    });
  }
  function goal(o){
    const s=o.side,front=z+s*d/2,rear=front+s*.88,top=base+1.73;
    for(const t of sides){
      const u=x+t*1.19;
      k.beam([u,turf,front],[u,top,front],.054,white);
      k.beam([u,top,front],[u,turf+.009,rear],.039,steel);
      k.beam([u,turf+.009,rear],[u,turf+.009,front],.039,steel);
      contact.wall(p,u,(turf+top)/2,front,.108,top-turf,.108,0,o);
      contact.wall(p,u,turf+.009,(front+rear)/2,.078,.078,.88,0,o);
    }
    k.beam([x-1.237,top,front],[x+1.237,top,front],.052,white);
    contact.wall(p,x,top,front,2.474,.104,.104,0,o);
    for(let i=-6;i<=6;i++){
      const u=x+i*.17;
      k.beam([u,turf+.007,rear],[u,top,front],.011,white,'cloth');
    }
    // 只拦斜网，球门正面和两侧三角空隙均可穿行。
    for(let i=0;i<9;i++){
      const y=base+.07+i*.183,v=rear-s*i*.097;
      k.beam([x-1.19,y,v],[x+1.19,y,v],.011,white,'cloth');
      contact.wall(p,x,y+.091,v-s*.049,2.45,.185,.121,0,o);
    }
  }
  function cone(o){
    const {u,v}=o;
    k.cyl(u,turf+.034,v,.193,.058,orange,'rubber');
    k.cyl(u,turf+.198,v,.119,.292,orange,'rubber',0,0,.035/.119);
    k.cyl(u,turf+.223,v,.079,.04,white,'rubber',0,0,.86);
    contact.wall(p,u,turf+.034,v,.273,.058,.273,0,o);
    contact.wall(p,u,turf+.198,v,.049,.292,.049,0,o);
    contact.bayFixture(p,u,v,.386,.386,turf,turf+.063,0,true,o);
    contact.bayFixture(p,u,v,.208,.208,turf+.052,turf+.195,0,true,o);
    contact.bayFixture(p,u,v,.137,.137,turf+.195,turf+.344,0,true,o);
  }
  function balls(o){
    const {ball,bands}=FORM3.football();
    for(const [a,b] of [[-7.6,-5],[-7.74,-5.26],[-7.52,-5.45]]){
      const u=x+a,v=z+b;
      k.at(u,mat+.11,v,b,()=>{
        k.piece(ball,TIDE_KIT.frame(0,0,0),white,'gloss');
        for(const band of bands)k.piece(band,TIDE_KIT.frame(0,0,0),ink,'gloss');
      },a);
      contact.wall(p,u,mat+.11,v,.153,.22,.153,0,o);
      contact.bayFixture(p,u,v,.22,.22,mat,mat+.22,0,true,o);
    }
  }
  const build={goal,end:fence,side:fence,cone,balls};
  for(const o of p.objs){
    if(!o.practice||o.broken||o._hidden)continue;
    k.object(o,()=>build[o.practice](o));
    o.roomBounds=contact.bounds(o);
  }
}
