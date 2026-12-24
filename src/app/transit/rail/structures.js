// 受损构件、里程断口和落下的桥板由同一实体登记。移除装饰件不会触发停运。
function railStructures(data,{hideItem,hideTrackRange,gapAt,breakTrack,blast,brakeAtGap}){
  const {score,structures,viaductGaps,edgeBreaches,fallingSpans,arcs,stationRuins}=data;
  const onPlatform=(l,s)=>l.stations.some(st=>Math.abs(st.s-s)<21.2);
  // 生成高架胸墙破口或断桥坠落混凝土块。
  function spawnFallingChunk(spec){
    const cause=Evidence.active;
    if(cause)Evidence.attach(spec,cause);
    fallingSpans.push(spec);
    if(fallingSpans.length>96)fallingSpans.splice(0,fallingSpans.length-96);
  }

  // 列车冲出高架护栏或爆炸擦边时，摧毁命中侧的混凝土防撞胸墙、接触网立柱与接触线。
  function breachEdge(rail,side,s,halfLen=4.5,fromRat=true,gougeBeam=false){
    if(!rail||rail.underground||s<(rail.portal||0)+2||onPlatform(rail,s))return 0;
    const p0=rail.at(s,2.84*side);
    if(p0.y<2.1)return 0;
    const lo=Math.max((rail.portal||0)+2,s-halfLen),hi=Math.min(rail.drawEnd-2,s+halfLen);
    let brokenParapet=0,brokenMast=0;
    for(const entry of structures.get(rail.id)||[]){
      if(entry.station || entry.s<lo || entry.s>hi)continue;
      if(entry.kind==='parapet'&&entry.side===side){
        if(hideItem(entry.item))brokenParapet++;
      }else if((entry.kind==='wire'||entry.kind==='mast')&&(entry.side===side||Math.abs(entry.s-s)<halfLen*.75)){
        if(hideItem(entry.item)&&entry.kind==='mast')brokenMast++;
      }else if(gougeBeam&&entry.kind==='beam'&&entry.side===side&&Math.abs(entry.s-s)<halfLen*.6){
        hideItem(entry.item);
      }
    }
    if(!brokenParapet&&!brokenMast)return 0;
    score.edgeBreaches++;
    const yaw=Math.atan2(-p0.dz,p0.dx);
    edgeBreaches.push({line:rail,side,s,lo,hi,p:p0,yaw,at:data.clock});
    arcs.push({x:p0.x,y:p0.y+3.15,z:p0.z,until:data.clock+4.2,phase:s});
    const chunks=Math.min(7,Math.max(3,Math.ceil((hi-lo)/1.8)));
    for(let i=0;i<chunks;i++){
      const cs=lo+(hi-lo)*(i+.5)/chunks;
      const cp=rail.at(cs,2.88*side);
      const out=1.9+(i%3)*.85;
      spawnFallingChunk({
        x:cp.x,y:cp.y+.12,z:cp.z,
        vx:-cp.dz*side*out+cp.dx*(i%2?.9:-.9),
        vy:.35+(i%3)*.32,
        vz:cp.dx*side*out+cp.dz*(i%2?.9:-.9),
        w:1.18,h:.36,d:.24,c:i%3===0?'#69767d':'#99a2a2',
        yaw,roll:0,pitch:0,spin:side*(2.1+i*.4),pitchSpin:1.4*(i%2?1:-1),
        delay:i*.035,age:0,fromRat,primary:false
      });
    }
    if(brokenMast){
      spawnFallingChunk({
        x:p0.x,y:p0.y+1.9,z:p0.z,
        vx:-p0.dz*side*2.4,vy:.4,vz:p0.dx*side*2.4,
        w:.16,h:3.5,d:.16,c:'#465861',
        yaw,roll:side*.35,pitch:0,spin:side*2.6,pitchSpin:.9,
        delay:.02,age:0,fromRat,primary:false
      });
    }
    const fxAt={x:p0.x,y:p0.y+.24,z:p0.z,base:p0.y,scope:'street'};
    WRECK3.scatter(fxAt,'stone',22,1.45);
    WRECK3.scatter({...fxAt,y:p0.y+2.9},'fire',14,1.35);
    WRECK3.plume(fxAt,'dust',1.7,1.85);
    if(brokenParapet)CITYDAMAGE.record('railParapet',fxAt,true,fromRat);
    if(brokenMast)CITYDAMAGE.record('catenary',fxAt,true,fromRat);
    return brokenParapet+brokenMast;
  }
  // 炸毁或撞塌整跨轨道高架箱梁（含双线铁轨、枕木、箱梁底板、纵梁、双侧胸墙和接触网）。
  function collapseSpan(rail,s,halfLen=7.6,opts={}){
    if(!rail||rail.underground)return null;
    const minS=Math.max((rail.portal||0)+4,3.5),maxS=rail.drawEnd-3.5;
    if(s<minS||s>maxS||onPlatform(rail,s))return null;
    const center=rail.at(s);
    if(center.y<2.35)return null;
    let lo=Math.max(minS,s-halfLen),hi=Math.min(maxS,s+halfLen);
    for(const st of rail.stations){
      if(st.s<s&&lo<st.s+21.5)lo=Math.max(lo,st.s+21.5);
      if(st.s>s&&hi>st.s-21.5)hi=Math.min(hi,st.s-21.5);
    }
    if(hi-lo<3.6||gapAt(rail,s))return null;
    const fromRat=opts.fromRat??!!(Evidence.active);
    const cause=Evidence.active;
    let hidden=hideTrackRange(rail,0,lo,hi);
    for(const entry of structures.get(rail.id)||[]){
      if(!entry.station && entry.s>=lo&&entry.s<=hi&&hideItem(entry.item))hidden++;
    }
    if(!hidden)return null;
    const gap={line:rail,s:(lo+hi)*.5,lo,hi,p:center,at:data.clock,fromRat,cause};
    viaductGaps.push(gap);
    score.viaductSpans++;score.broken++;
    breakTrack({line:rail,d:gap.s,lane:1,p:center,at:data.clock,hit:true,viaduct:true},fromRat);
    CITYDAMAGE.record('viaductSpan',{x:center.x,y:center.y,z:center.z,base:center.y,scope:'street'},true,fromRat);
    for(const endS of [lo,hi]){
      const ep=rail.at(endS);
      arcs.push({x:ep.x,y:ep.y+3.12,z:ep.z,until:data.clock+5.6,phase:endS});
    }
    // 生成分段坠落的混凝土箱梁、纵梁、胸墙和扭曲钢轨，砸向下方街道或海面。
    const segs=Math.max(3,Math.min(6,Math.round((hi-lo)/2.6)));
    for(let i=0;i<segs;i++){
      const u=lo+(hi-lo)*(i+.5)/segs,segLen=(hi-lo)/segs*.94;
      const gp=rail.at(u),yaw=Math.atan2(-gp.dz,gp.dx);
      spawnFallingChunk({
        x:gp.x,y:gp.y-.48,z:gp.z,
        vx:gp.dx*(i-segs*.5)*.42-gp.dz*((i%2?1:-1)*.55),
        vy:-.35-.25*(i%3),
        vz:gp.dz*(i-segs*.5)*.42+gp.dx*((i%2?1:-1)*.55),
        w:segLen,h:.66,d:5.65,c:'#77848a',
        yaw,roll:0,pitch:0,spin:(i%2?1:-1)*(.75+.18*i),pitchSpin:(i<segs/2?.68:-.68),
        delay:.04*(i%3),age:0,fromRat,primary:i===Math.floor(segs/2),spanR:(hi-lo)*.5
      });
      for(const side of [-1,1]){
        const bp=rail.at(u,1.94*side);
        spawnFallingChunk({
          x:bp.x,y:bp.y-.95,z:bp.z,
          vx:-bp.dz*side*1.35,vy:-.6,vz:bp.dx*side*1.35,
          w:segLen*.96,h:.46,d:.46,c:'#485e69',
          yaw,roll:0,pitch:0,spin:side*1.45,pitchSpin:.52*side,
          delay:.02+.03*i,age:0,fromRat,primary:false
        });
      }
    }
    const fxAt={x:center.x,y:center.y-.2,z:center.z,base:center.y,scope:'street'};
    WRECK3.scatter(fxAt,'stone',44,1.72);
    WRECK3.scatter(fxAt,'metal',20,1.58);
    WRECK3.plume(fxAt,'dust',2.8,3.1);
    blast(center,false);
    brakeAtGap(gap);
    if(Math.hypot(center.x-rat.x/TILE,center.z-rat.y/TILE)<72){
      CITY_NEWS.breaking(rail.name+'高架桥面坍塌，线路全面中断！',
        '轨道箱梁坠落街面，沿线列车紧急制动',{topic:'rail',where:rail.name});
    }
    return gap;
  }

  function collapsePier(rail,support){
    const p=rail.at(support.s,support.offset||0);
    const saved=[];
    const grid=MAP.ground.grid;
    if(grid){
      const gx=Math.floor(p.x),gz=Math.floor(p.z);
      for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
        const row=grid[gz+dz];
        if(row?.[gx+dx]==='V'&&Math.hypot(gx+dx+.5-p.x,gz+dz+.5-p.z)<1.6){
          saved.push([row,gx+dx,'V']);row[gx+dx]='c';
        }
      }
    }
    const fromRat=!!(Evidence.active);
    const footAt={x:p.x,y:Math.min(2.4,p.y*.42),z:p.z,base:0,scope:'street'};
    WRECK3.scatter(footAt,'stone',34,1.68);
    WRECK3.plume(footAt,'dust',2.6,2.55);
    TideDynamics.emit('collapse',{x:p.x,y:Math.min(5.5,p.y*.72),z:p.z,base:0,scope:'street'},22,4.5);
    collapseSpan(rail,support.s,8.1,{fromRat});
    return ()=>{
      for(const [row,gx,ch] of saved)if(row[gx]==='c')row[gx]=ch;
    };
  }

  function addStationRuin(p,yaw,w,d){
    stationRuins.push({x:p.x,y:p.y,z:p.z,yaw,w,d});
  }

  // 整座高架站/地面站承重结构全部损毁后：切断站区轨道与箱梁、形成废墟与断口、令进站列车坠入废墟。
  function collapseStationTrack(rail,st,fromRat=true){
    if(!rail||!st)return null;
    const lo=Math.max(2,st.s-19.5),hi=Math.min(rail.drawEnd-2,st.s+19.5);
    const center=rail.at(st.s);
    const cause=Evidence.active;
    hideTrackRange(rail,0,lo,hi);
    for(const entry of structures.get(rail.id)||[]){
      if(entry.s>=lo&&entry.s<=hi)hideItem(entry.item);
    }
    score.stationsCollapsed++;
    score.broken++;
    breakTrack({line:rail,d:st.s,lane:1,p:center,at:data.clock,hit:true,viaduct:!st.atGrade,station:st.id},fromRat);
    const groundY=CITY3D.isSea(center.x,center.z)?-.42:RoadDamage.ground(center.x,center.z);
    const yaw=Math.atan2(-center.dz,center.dx);
    addStationRuin({x:center.x,y:groundY,z:center.z},yaw,34,14);
    for(const endS of [lo,hi]){
      const ep=rail.at(endS);
      arcs.push({x:ep.x,y:ep.y+3.12,z:ep.z,until:data.clock+6.2,phase:endS});
    }
    // 高架站坍塌：生成大块坠落站台板与屋盖梁，并登记断桥缺口让近处列车冲入废墟
    let gap=null;
    if(!st.atGrade && center.y>=2.2){
      gap={line:rail,s:st.s,lo,hi,p:center,at:data.clock,fromRat,cause,station:st.id};
      viaductGaps.push(gap);
      const segs=8;
      for(let i=0;i<segs;i++){
        const u=lo+(hi-lo)*(i+.5)/segs,segLen=(hi-lo)/segs*.92;
        const gp=rail.at(u),gy=Math.atan2(-gp.dz,gp.dx);
        spawnFallingChunk({
          x:gp.x,y:gp.y+2.6,z:gp.z,
          vx:gp.dx*(i-segs*.5)*.32-gp.dz*((i%2?1:-1)*1.15),
          vy:-.4-.35*(i%3),
          vz:gp.dz*(i-segs*.5)*.32+gp.dx*((i%2?1:-1)*1.15),
          w:segLen,h:.55,d:11.8,c:i%2?'#4f4b46':'#77848a',
          yaw:gy,roll:0,pitch:0,spin:(i%2?1:-1)*(.55+.16*i),pitchSpin:(i<segs/2?.45:-.45),
          delay:.05*(i%4),age:0,fromRat,primary:i===Math.floor(segs/2),spanR:10
        });
      }
      brakeAtGap(gap);
    }
    const fxAt={x:center.x,y:center.y+.5,z:center.z,base:groundY,scope:'street'};
    WRECK3.scatter(fxAt,'stone',52,1.85);
    WRECK3.scatter(fxAt,'glass',32,1.72);
    WRECK3.scatter(fxAt,'metal',28,1.65);
    WRECK3.plume(fxAt,'dust',3.6,3.5);
    blast(center,false);
    return gap;
  }

  // 响应近旁或桥底的剧烈爆炸：可炸塌整跨高架轨道箱梁，或炸碎单侧防撞胸墙与接触网。
  function blastAt(p,r,power,fromRat=false){
    if(r<1.8||power<.85)return 0;
    const base=p.base??p.y??0;
    let hits=0;
    for(const rail of CITY3D.railways){
      if(rail.underground)continue;
      let bestS=-1,bestD2=Infinity,bestPt=null;
      for(const pt of rail.points){
        if(pt.s<(rail.portal||0)+3||pt.s>rail.drawEnd-3||pt.y<2.2)continue;
        const dx=pt.x-p.x,dz=pt.z-p.z,d2=dx*dx+dz*dz;
        if(d2<bestD2){bestD2=d2;bestS=pt.s;bestPt=pt;}
      }
      if(!bestPt||bestD2>(r+6.5)**2)continue;
      // 精细局部寻优里程
      for(const step of [2,.5]){
        for(const dir of [-1,1]){
          const candS=clamp(bestS+dir*step,(rail.portal||0)+3,rail.drawEnd-3);
          const cp=rail.at(candS);
          const d2=(cp.x-p.x)**2+(cp.z-p.z)**2;
          if(d2<bestD2){bestD2=d2;bestS=candS;bestPt=cp;}
        }
      }
      if(onPlatform(rail,bestS)||bestPt.y<2.35)continue;
      const horiz=Math.sqrt(bestD2),dy=Math.abs(base-bestPt.y);
      const underBlast=base<bestPt.y&&bestPt.y-base<4.4&&power>=1.55&&horiz<r*.85+2.2;
      if((dy<2.35&&horiz<r+2.4&&power>=1.2)||underBlast){
        if(collapseSpan(rail,bestS,clamp(3.8+r*.62,4.8,8.4),{fromRat}))hits++;
      }else if(dy<2.6&&horiz<r+3.4&&power>=.95){
        const lat=(p.z-bestPt.z)*bestPt.dx-(p.x-bestPt.x)*bestPt.dz;
        if(breachEdge(rail,lat>=0?1:-1,bestS,clamp(2.4+r*.5,3.2,5.6),fromRat))hits++;
      }
    }
    return hits;
  }
  function landSpan(c,groundY){
    const {x,z}=c;
    if(c.sea){
      const at={x,y:0,z,base:-.42,scope:'street'};
      WRECK3.scatter(at,'water',18,1.35);
      WRECK3.plume(at,'water',1.2,1.5);
      return;
    }
    const at={x,y:groundY+.32,z,base:groundY,scope:'street',fromRat:c.fromRat};
    WRECK3.scatter(at,'stone',c.primary?22:9,c.primary?1.5:1.05);
    WRECK3.plume(at,'dust',c.primary?2.1:1.1,c.primary?2.2:1.15);
    if(!c.primary)return;
    const impactGround=()=>{
      RoadDamage.blast(at,3.8,1.55);
      CITYDAMAGE.area(at,Math.min(4.2,(c.spanR||6)*.65),c.fromRat,{amount:8,facades:3});
    };
    if(Evidence.of(c))Evidence.within(c,impactGround);
    else impactGround();
    if(Math.hypot(x-rat.x/TILE,z-rat.y/TILE)<42){
      G.shake=Math.max(G.shake,.95);G.shakeT=.25;
      sfx.blast({x:x*TILE,y:z*TILE});
    }
  }
  const advanceSpan=fallingPanels({gravity:12.5,water:-.42,sink:0,duration:c=>c.primary?9.5:4.2,
    ground:(x,z)=>RoadDamage.ground(x,z),sea:CITY3D.isSea,land:landSpan});
  function stepFallingSpans(dt){
    if(!dt)return;
    for(let i=fallingSpans.length-1;i>=0;i--){
      if(!advanceSpan(fallingSpans[i],dt))fallingSpans.splice(i,1);
    }
  }
  return {breachEdge,collapseSpan,collapsePier,addStationRuin,collapseStationTrack,blastAt,stepFallingSpans};
}
