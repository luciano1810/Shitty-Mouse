function seaCrossings(city,kit,roads,bridges){
  const {box,local,panel,post,pt,segment}=kit;
  /* 上层汽车主线由 CR3 生成。这里负责共享墩台、轨道托梁和下层人行桥面。 */
  function crossing(b){
    const L=b.length,R=b.roadWidth*.5,H=b.half,dir=Math.sign(b.railOffset);
    const pos=(s,o,y)=>local(b,s,o,y);
    const surface=(s,o,y)=>pos(s,o,b.height(s)+y);
    const upper=(s,o,y)=>pos(s,o,b.roadY(s)+y);
    const {sections:n,step,overlap}=b;
    const dark='#394551',concrete='#88969b',accent=b.color;
    for(let i=0;i<n;i++){
      const a=i*step,z=(i+1)*step;
      const strip=(u,w,h,c,thick,light=false,near=false)=>{
        segment(surface(a-overlap,u,h),surface(z+overlap,u,h),w,thick,c,light,near);
      };
      strip(0,H*2,-.31,concrete,.54);
      strip(0,R*2,-.019,dark,.038);
      const head=!b.onSpan((a+z)*.5);
      for(const side of [-1,1]){
        if(!head){
          strip(side*(R+H)/2,H-R,.0325,'#9fa49e',.145);
          strip(side*(R+.071),.142,.059,'#c9c9bb',.108);
          strip(side*(R-.16),.082,.0015,'#eee4ce',.003,true,true);
          strip(side*.095,.08,.0015,'#e1b85b',.003,true,true);
          if(b.roadWidth>6&&i%4<2)strip(side*R*.52,.072,.0015,'#c4c5bf',.003,true,true);
        }
        strip(side*(H-.48),.66,-.65,'#4a5d67',.50);
        if(head)continue;
        const edge=side*(H-.145);
        strip(edge,.22,.25,'#788996',.31);
        strip(edge,.09,.68,'#5d7384',.08,false,true);
        strip(edge,.13,1.13,'#748995',.114);
        strip(edge,.079,1.202,accent,.037,true);
        if(i%2===0) post(surface(a,edge,0),b.height(a)+.25,b.height(a)+1.16,.10,'#667788',false,true);
      }
    }
    for(const station of [b.start,b.end]){
      segment(surface(station,-R,.002),surface(station,R,.002),.166,.004,'#2e3639',false,true);
      for(const k of [-1,1]){
        const s=station+k*.097;
        segment(surface(s,-R,.002),surface(s,R,.002),.035,.004,'#89959b',false,true);
      }
    }
    for(let s=b.start+.8;s<b.end;s+=14){
      for(const side of [-1,1]){
        const p=surface(s,side*(H-.21),0);
        RoadRubble.mount(p,()=>{
          post(p,p.y,p.y+3.33,.095,'#48596a');
          segment(surface(s,side*(H-.21),3.08),surface(s,side*(H-1.10),3.45),.095,.09,'#47555e');
          segment(surface(s,side*(H-1.10),3.45),surface(s,side*(H-1.66),3.45),.24,.117,'#ffe9bc',true);
          segment(surface(s,side*(H-1.06),3.535),surface(s,side*(H-1.73),3.535),.28,.077,'#455663',false,true);
        });
      }
    }
    const A=-dir*(H+.55),B=dir*11.43;
    const cableColor=b.type==='arch'?'#d66845':'#b7c8cc';
    const cable=(p,q,w=.074,c=cableColor)=>segment(p,q,w,w,c);
    const piers=[],line=city.stationIndex.lines.get(b.railLine);
    const railAt=s=>line.at(b.railAt(s)).y;
    // 桥头减速车道外扩，在分流口外设整跨门架，桥柱不得落在匝道上。
    const rampPts=city.highways.filter(h=>h.access).flatMap(h=>h.points);
    function clearPier(s,off){
      const p=pos(s,off,0);
      if(roads.carriageAt(p.x,p.z,-2,1.05)||city.buildingAt(p.x,p.z))return false;
      return !rampPts.some(q=>Math.abs(q.x-p.x)<q.w/2+1.32&&Math.hypot(q.x-p.x,q.z-p.z)<q.w/2+1.32);
    }
    const first=b.start,last=b.end;
    // 索、拱和横梁共用纵梁节点。主跨净空内不另插普通桥墩。
    for(let i=0;i<n;i++){
      const a=i*step,c=a+step;
      if(!b.onSpan((a+c)*.5))continue;
      // 纵梁端和轨道托柱伸到道路剪裁框之外，按所在桥节归属，失去支撑时整件脱开。
      RoadRubble.mount(upper((a+c)*.5,0,0),()=>{
        for(const off of [A,B]){
          segment(upper(a-.018,off,-.59),upper(c+.018,off,-.59),.62,.82,'#697d87');
          if(b.type==='viaduct'){
            const edge=off+Math.sign(off)*.32;
            segment(upper(a,edge,-.54),upper(c,edge,-.54),.077,.12,accent,true);
          }
        }
      });
      if(i%4===0){
        RoadRubble.mount(upper(a,0,0),()=>{
          segment(upper(a,A,-.64),upper(a,B,-.64),.42,.49,'#687b83');
          if(b.carriesRail(a))post(pos(a,b.railOffset,0),b.roadY(a)-.77,railAt(a)-.56,.54,'#839499');
        });
        segment(surface(a,-H,-.67),surface(a,H,-.67),.45,.36,'#6a7c86');
        const hanger=RoadRubble.mount(surface(a,0,0),()=>{
          for(const k of [-1,1])segment(surface(a,k*(H+.03),-.57),upper(a,k*(H+.03),-.65),.25,.23,'#89999d');
        });
        RoadRubble.mount(upper(a,0,0),hanger);
      }
    }
    for(let i=0;i<=Math.ceil((last-first)/17);i++)piers.push(first+(last-first)*i/Math.ceil((last-first)/17));
    const towerAt=b.type==='stayed'?[L*.355,L*.645]:b.type==='arch'?[L*.238,L*.762]:[];
    kit.mode.pier=true;
    for(const s of piers.filter(v=>!towerAt.some(t=>Math.abs(t-v)<6) &&
        !(towerAt.length && v>towerAt[0] && v<towerAt[1])).concat(towerAt)){
      const base=b.height(s)-.58,top=b.roadY(s)-.74;
      const frame= towerAt.includes(s);
      const wide=frame?1.92:1.1;
      const supports=[A,B].map(off=>{
        let u=off;
        while(!frame && !clearPier(s,u) && Math.abs(u)<20)u+=Math.sign(u)*1.2;
        if(u!==off){
          segment(pos(s,off,top-.17),pos(s,u,top-.17),wide,.54,'#84959b');
          segment(pos(s,off,base-.21),pos(s,u,base-.21),wide,.63,'#6b7d83');
        }
        return u;
      });
      for(const off of supports){
        const foot=pos(s,off,0);
        post(foot,-1.32,top-.12,wide,concrete);
        post(foot,-.82,.12,wide+.98,'#5c6d71');
        if(frame)post(foot,.1,.66,wide+.24,'#9c9c8d');
        // 潮湿围边压在承台上；不在水面新增接触体。支承垫只在同一根盖梁下装配。
        const collar=frame?wide+.24:wide;
        box(foot.x,.167,foot.z,collar+.35,.094,collar+.35,'#435553');
        box(foot.x,.245,foot.z,collar+.19,.062,collar+.19,'#72837b',false,true);
        box(foot.x,top-.474,foot.z,wide+.17,.078,wide+.17,'#435059');
        box(foot.x,top-.58,foot.z,wide+.09,.134,wide+.09,'#647079');
        if(base>1.24){
          box(foot.x,base-.567,foot.z,wide+.18,.085,wide+.18,'#36434b');
          box(foot.x,base-.66,foot.z,wide+.11,.114,wide+.11,'#65757c',false,true);
        }
      }
      segment(pos(s,A-.5*dir,base-.21),pos(s,B+.5*dir,base-.21),wide+.14,.63,'#6b7d83');
      // 汽车行车层的盖梁，北侧外挑出铁路支座。
      segment(pos(s,A,top-.17),pos(s,B,top-.17),wide,.54,'#84959b');
      if(b.carriesRail(s)){
        const railY=railAt(s)-.64;
        post(pos(s,b.railOffset,0),top-.24,railY,.99,'#70838b');
        segment(pos(s,b.railOffset-2.81,railY),pos(s,b.railOffset+2.81,railY),1.10,.46,concrete);
      }
      if(frame)for(const side of [A,B])box(pos(s,side,0).x,top+.24,pos(s,side,0).z,1.18,.13,1.18,accent,true);
    }
    kit.mode.pier=false;
    const rec={name:b.name,bridge:b,towers:[],cables:[],collapsed:false};
    if(towerAt.length)bridges.push(rec);
    if(b.type==='stayed'){
      // 外侧桥塔给铁路留出净空，成对扇形斜索锚固在盖梁外缘。
      for(const s of towerAt){
        const cap=b.roadY(s)+23.3;
        const a=pos(s,A+dir*2.2,cap),c=pos(s,B-dir*2.2,cap);
        const lintel=CITYPARTS.group('bridgeTrim',o=>{
          o.noIndex=true;
          segment(a,c,1.18,1.1,'#c8d3ce');
          segment(pt(a.x,a.y+.59,a.z),pt(c.x,c.y+.59,c.z),.09,.094,accent,true);
        });
        for(const off of [A,B]){
          const foot=upper(s,off,-1),k=off===A?1:-1;
          const shoulder=pos(s,off,cap-12);
          const peak=off===A?a:c;
          const tw=CITYPARTS.group('bridgeTower',()=>{
            segment(foot,shoulder,1.28,1.31,'#c6d0cb');
            segment(shoulder,peak,1.21,1.32,'#c6d0cb');
            segment(pos(s,off+.66,cap-12),pos(s,off+.66+dir*k*2.2,cap),.10,.11,accent,true);
            box(peak.x,peak.y+.35,peak.z,.3,.51,.3,'#ff7457',true);
          });
          tw.bridgeRec=rec;tw.bridgeS=s;rec.towers.push(tw);
          const fan=[];
          tw.beforeBreak=()=>{
            CITYPARTS.remove(lintel);
            for(const cable of fan)CITYPARTS.remove(cable);
          };
          for(const sign of [-1,1]){
            const range=sign*(s-L/2)>0?.295:.132;
            for(let j=1;j<=9;j+=3){
              const midX=s+sign*range*L*(Math.min(9,j+1)/9);
              const cb=CITYPARTS.group('bridgeCable',()=>{
                for(let m=j;m<Math.min(10,j+3);m++){
                  const t=m/9,x=s+sign*range*L*t;
                  const high=cap-9+8.5*t;
                  const anchor=pos(s,off+dir*k*2.2*(high-(cap-12))/12,high);
                  cable(anchor,upper(x,off,-.22),.092);
                  if(off===B) cable(upper(x,B,-.22),upper(x,dir*4.3,-.22),.28,'#91a0aa');
                }
              });
              cb.bridgeRec=rec;cb.bridgeS=midX;rec.cables.push(cb);fan.push(cb);
            }
          }
        }
      }
    }else if(b.type==='arch'){
      const l=towerAt[0],r=towerAt[1];
      const arch=(j,off)=>upper(l+(r-l)*j/84,off,-.53+19.8*Math.sin(Math.PI*j/84));
      // 两侧拱脚桥塔可炸毁，导致整座拱桥主跨坍塌
      for(const [j0,j1,sAnchor] of [[0,12,l],[72,84,r]]){
        const tw=CITYPARTS.group('bridgeTower',()=>{
          for(let j=j0;j<j1;j++){
            for(const off of [A,B]){
              const p=arch(j,off),q=arch(j+1,off);
              segment(p,q,.92,.81,'#b85a40');
              segment(pt(p.x,p.y+.41,p.z),pt(q.x,q.y+.41,q.z),.11,.12,'#ffc58c',true);
            }
          }
        });
        tw.bridgeRec=rec;tw.bridgeS=sAnchor;rec.towers.push(tw);
      }
      for(let j=12;j<72;j++){
        for(const off of [A,B]){
          const p=arch(j,off),q=arch(j+1,off);
          segment(p,q,.92,.81,'#b85a40');
          segment(pt(p.x,p.y+.41,p.z),pt(q.x,q.y+.41,q.z),.11,.12,'#ffc58c',true);
        }
        if(j%6===0){
          const sx=l+(r-l)*j/84;
          const cb=CITYPARTS.group('bridgeCable',()=>{
            for(const off of [A,B])cable(arch(j,off),upper(sx,off,-.42),.122);
          });
          cb.bridgeRec=rec;cb.bridgeS=sx;rec.cables.push(cb);
        }
        if(j>=18 && j<=60 && j%6===0){
          cable(arch(j,A),arch(j,B),.48);
          cable(arch(j,A),arch(j+6,B),.23);
        }
      }
    }else{
      // 长跨连续梁使用深蓝色斜撑和成对的航道标。
      for(let j=1;j<piers.length;j++)for(const off of [A,B]){
        const a=piers[j-1],z=piers[j],m=(a+z)/2;
        for(const end of [a,z]){
          const strut=RoadRubble.mount(surface(m,0,0),()=>cable(upper(end,off,-.92),surface(m,off,-.73),.24,'#627fa2'));
          RoadRubble.mount(upper(end,0,0),strut);
        }
      }
    }
    // 两端方向牌，桥名与目标地点一并显示。
    for(const start of [true,false]){
      const t=start?b.start+2.6:b.end-2.6,dest=city.landforms.find(l=>l.id===(start?b.to:b.from));
      RoadRubble.mount(surface(t,0,0),()=>{
        for(const side of [-1,1])post(surface(t,side*(R+.28),0),b.height(t)+.104,b.height(t)+3.75,.13,'#435564');
        segment(surface(t,-R-.28,3.75),surface(t,R+.28,3.75),.14,.18,'#445665');
        panel(b.name,'↑  '+(dest?.name||'滨海大道'),surface(t,0,3.56),b.dx,b.dz,4.18,.53,'#17645e');
      });
    }
  }
  for(const bridge of city.bridges)crossing(bridge);
}
