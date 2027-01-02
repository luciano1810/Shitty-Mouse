function roadStreets(city,plan,stats,decks,palette,batches,strips,paths){
  const {GLOW, Y_BASE, Y_WALK, classColor, hexRGB}=palette;
  const {addLamp, addChunkQuad, addOrientedRect}=batches;
  const {addPolyLine, addPolyStrip}=strips;
  const {arrivalsKerb, buildBridgeEnds, finishQuayEdge, joinOldStreet}=paths;
  const {clamp, lerp, smooth01:smoothstep}=CityMath;
  const {DECK_T, KIND_STYLE, NEW_X, NEW_Y, PAINT_LIFT}=RoadDesign;
  const {CAR, WALK, carriageAt}=RoadSurface;
  function addGroundLamp(x, z, angle, baseY, side){
    const poleCol = hexRGB(0x1c1e22);
    const armAng = angle + Math.PI / 2;
    const lx = x - Math.cos(armAng) * side * 1.42;
    const lz = z - Math.sin(armAng) * side * 1.42;
    const ceiling=baseY+4.4+DECK_T;
    if(plan.overheadBlocked(x,z,baseY,4.4,1.42)||
       (decks.below(x,z,ceiling)||decks.below(lx,lz,ceiling)))return;
    addOrientedRect('paint', x, z, 0.16, 0.16, baseY, baseY + 4.4, angle, poleCol, 2);
    // The mounting plate and socket follow the pole's damage owner.
    addOrientedRect('paint',x,z,.29,.29,baseY,baseY+.057,angle,hexRGB(0x252b30),2);
    addOrientedRect('paint',x,z,.205,.205,baseY+.057,baseY+.34,angle,hexRGB(0x424b50),2);
    addOrientedRect('paint',x,z,.214,.214,baseY+.313,baseY+.352,angle,hexRGB(0x697378),2);
    const ax = x - Math.cos(angle + Math.PI / 2) * side * 0.7;
    const az = z - Math.sin(angle + Math.PI / 2) * side * 0.7;
    addOrientedRect('paint', ax, az, 1.5, 0.12, baseY + 4.28, baseY + 4.4, angle + Math.PI / 2, poleCol, 2);
    addOrientedRect('paint', lx, lz, 0.64, 0.40, baseY + 4.18, baseY + 4.34, armAng, [0.16, 0.17, 0.19], 2);
    addLamp(lx,lz,baseY,armAng,.38,.22,4.16,4.19,GLOW);
  }

  function addPolyDrain(x, z, angle, y){
    // 箅子嵌在沥青里。仅绘制可见的金属面和缝隙，不叠放四个凸盒。
    const tx=Math.cos(angle),tz=Math.sin(angle);
    const at=d=>({x:x+d*tx,z:z+d*tz,nx:-tz,nz:tx,d});
    addPolyStrip('paint',at(-.46),at(.46),-.22,.22,y+.0015,[.075,.082,.09],2);
    const a=at(-.32),b=at(.32);
    for(let k=-1;k<=1;k++)addPolyStrip('paint',a,b,k*.133-.0275,k*.133+.0275,
      y+PAINT_LIFT,[.012,.014,.016],2);
    for(const s of [-1,1]){
      addPolyStrip('paint',at(s*.35-.014),at(s*.35+.014),-.19,.19,
        y+PAINT_LIFT+.002,[.152,.158,.155],2);
    }
    // 两道横撑盖过槽口。迎街边的铸铁唇与背边锈色沿排水口转向。
    for(const s of [-1,1]){
      addPolyStrip('paint',at(s*.116-.013),at(s*.116+.013),-.174,.174,
        y+PAINT_LIFT+.0015,[.113,.124,.127],2);
      addPolyStrip('paint',at(-.451),at(.451),s*.204-.009,s*.204+.009,
        y+PAINT_LIFT,s>0?[.205,.202,.178]:[.145,.083,.049],2);
    }
    stats.drains++;
  }

  // 街尾下沉成与岸边步道相接的平坡。只封住原有铺面的薄侧边，中央不加横坎。
  function buildPolyGround(road){
    const st = KIND_STYLE[road.district] || KIND_STYLE.downtown;
    const cls = road.class;
    const half = road.width / 2;
    const SY = road.surfaceY;
    const drive=road.id===PolicePlan.drive.road&&city.getBuilding(PolicePlan.id)?PolicePlan.drive:null;
    const opening=drive&&RoadSurface.rectFace(drive.left,drive.start-.25,drive.right,757.25);
    let apronOrigin;
    const MY = SY + PAINT_LIFT;
    const rawAsphalt = hexRGB(st.asphalt);
    const baseCol = classColor(cls, [Math.min(1, rawAsphalt[0] * 1.24), Math.min(1, rawAsphalt[1] * 1.24), Math.min(1, rawAsphalt[2] * 1.24)]);
    // 同一批沥青一直铺到车库，雨天积水、粗糙度和路面色随环海公路一起变化。
    if(drive){
      const {left,right,top,garage,start}=drive;
      addChunkQuad('asphalt',[left,top,garage],[left,top,start],[right,top,start],[right,top,garage],
        [0,1,0],[0,(garage-start)/6,0,0,1,0,1,(garage-start)/6],baseCol,(left+right)/2,(garage+start)/2);
    }
    if(road.bends)for(const {points,face} of road.bends){
      const {x,z}=points[0];
      addChunkQuad('asphalt',...points.map(p=>[p.x,SY,p.z]),[0,1,0],
        points.flatMap(p=>[.5,((p.x-x)+(p.z-z))/6]),baseCol,x,z,true,plan.surfaceCuts(face,face.owner,CAR));
    }
    const walkCol = hexRGB(st.walk).map(v => Math.min(1, v * 1.10));
    const curbCol = hexRGB(st.curb);
    const grassCol = [0.028, 0.050, 0.028];
    const edgePoint=plan.taperFor(road);
    const centerDouble = road.width>=6.75;
    // 共用里程参数计算下沉路缘，避免把路口背面的步行带整段削平。
    for(const pt of road.samples){
      let h=Y_WALK;
      if(road.quay)h=lerp(SY+.012,Y_WALK,smoothstep((road.length-pt.d-.4)/2.1));
      if(road.seamStart!=null){
        const d=Math.abs(pt.d-road.seamStart);
        h=.042+(Y_WALK-.042)*smoothstep((d-.62)/2.43);
      }
      for(const u of road.zebras||[]){
        const gap=Math.abs(pt.d-u);
        const d=road.closed?Math.min(gap,road.length-gap):gap;
        if(d<2.5)h=Math.min(h,SY+.017+(Y_WALK-SY-.017)*clamp((d-1)/1.5,0,1));
      }
      if(road.id==='air-curb'&&city.site){
        const [u,v]=city.site.local(pt.x,pt.z);
        if(Math.abs(u-TIDE_INTERCHANGE.berth.lane)<.02&&v>=-1.5&&v<=41.5){
          const raised=smoothstep((Math.abs(v-20.63)-2.18)/1.52);
          pt.berthY=lerp(SY+PAINT_LIFT,.1125,raised);
          h=Math.min(h,lerp(SY+.012,Y_WALK,raised));
        }
      }
      if(road.marinaCross!=null){
        const gap=Math.abs(pt.d-road.marinaCross);
        h=Math.min(h,lerp(.065,Y_WALK,smoothstep((gap-3.17)/1.85)));
      }
      pt.walkY=h;
    }
    if(road.seamStart!=null && city.fringe)joinOldStreet(road,baseCol.map(v=>v*.35),walkCol);
    let lampAcc=0,drainAcc=0,lampSide=1;

    for (let i = 0; i < road.samples.length - 1; i++){
      const a = road.samples[i], b = road.samples[i + 1];
      const midX = (a.x + b.x) / 2, midZ = (a.z + b.z) / 2;
      if (plan.inOldCity(midX, midZ)) continue;
      const len = Math.max(0.01, Math.hypot(b.x - a.x, b.z - a.z));
      const angle = Math.atan2(b.z - a.z, b.x - a.x);
      const pid = road.index;
      const oldDist=Math.hypot(Math.max(-midX,0,midX-NEW_X),Math.max(-midZ,0,midZ-NEW_Y));
      const ease=smoothstep(oldDist/19);
      const paving=road.seam || oldDist<19 ? baseCol.map(v=>v*(.35+.65*ease)) : baseCol;
      const along=(a.d+b.d)*.5;
      let nearIx = false;
      for (const ix of road.junctions){
        const gap=Math.abs(along-ix.d),d=road.closed?Math.min(gap,road.length-gap):gap;
        if(d<ix.clearR+len*.5){nearIx=true;break;}
      }
      const onZebra=road.zebras?.some(u=>{
        const d=Math.abs(along-u);
        return (road.closed?Math.min(d,road.length-d):d)<(u===road.marinaCross?4.4:1.58)+len*.5;
      });
      const curb=road.id==='air-curb'&&city.site?.local(midX,midZ);
      const forecourt=curb&&Math.abs(curb[0]-TIDE_INTERCHANGE.berth.lane)<4&&
        curb[1]>-3&&curb[1]<TIDE_INTERCHANGE.berth.start;
      const quayEnd=road.quay&&road.length-b.d<road.quay.room;
      const cross = nearIx || onZebra || forecourt || quayEnd || carriageAt(midX,midZ,pid,.15);

      const La=a.left||edgePoint(a,half),Ra=a.right||edgePoint(a,-half);
      const Lb=b.left||edgePoint(b,half),Rb=b.right||edgePoint(b,-half);
      addChunkQuad('asphalt',
        [Ra.x, SY, Ra.z], [La.x, SY, La.z], [Lb.x, SY, Lb.z], [Rb.x, SY, Rb.z],
        [0, 1, 0],
        // 横向 0..1 对应两侧真实路缘。纵向保留路线里程，过弯和分块时排水纹路不断开。
        [0, a.d/6, 1, a.d/6, 1, b.d/6, 0, b.d/6],
        paving,midX,midZ,true,a.carriage?plan.surfaceCuts(a.carriage,pid,CAR):null);

      const retired=city.site&&newBayRoads.replaced(road.id,midX,midZ);
      if (!cross&&!retired){
        // 窄巷留白，普通街只刷一根短虚线。双黄、边线和分道线只用于干道。
        // 按里程裁切每一段，过弯或曲线采样加密时也保持相同节距。
        function dash(off,width,color,period,painted){
          const point=d=>{
            const t=(d-a.d)/(b.d-a.d);
            return {x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z),nx:a.nx+t*(b.nx-a.nx),nz:a.nz+t*(b.nz-a.nz)};
          };
          for(let s=Math.floor(a.d/period)*period;s<b.d;s+=period){
            const f=Math.max(s,a.d),t=Math.min(s+painted,b.d);
            if(t-f>.01)addPolyLine(road,point(f),point(t),off,width,color,MY);
          }
        }
        if(centerDouble){
          addPolyLine(road,a,b, half-.21,.071,[.56,.56,.54],MY);
          addPolyLine(road,a,b,-half+.21,.071,[.56,.56,.54],MY);
          for(const side of [-1,1])addPolyLine(road,a,b,side*.115,.081,[.86,.64,.23],MY);
        }else if(cls!=='local' && road.width>=4.1){
          dash(0,.070,[.55,.49,.34],3.6,1.52);
        }
        if(road.lanes>=4)for(let k=1;k<road.lanes;k++){
          const off=-half+road.width*k/road.lanes;
          if(Math.abs(off)>.38)dash(off,.07,[.63,.63,.59],4.3,1.91);
        }
      }
      {
        // 横街只切去真实相交的部分，锐角处余下的三角地仍有铺装。
        if (road.walk > 0.04 || road.verge > 0.04){
          const from=a,to=b;
          for (const side of [-1, 1]){
            const a=plan.quayShoulder(from,side),b=plan.quayShoulder(to,side);
            let nx=a.nx,nz=a.nz;
            if(a.quayInset||b.quayInset){
              const run=Math.hypot(b.x-a.x,b.z-a.z)||1;
              nx=(a.z-b.z)/run;nz=(b.x-a.x)/run;
            }
            const outer=half+.2+road.walk+road.verge;
            const q0=plan.shorePoint(a,side*half),q1=plan.shorePoint(a,side*outer);
            const q2=plan.shorePoint(b,side*outer),q3=plan.shorePoint(b,side*half);
            const bounds={x0:Math.min(q0.x,q1.x,q2.x,q3.x),x1:Math.max(q0.x,q1.x,q2.x,q3.x),
              z0:Math.min(q0.z,q1.z,q2.z,q3.z),z1:Math.max(q0.z,q1.z,q2.z,q3.z)};
            let cuts=plan.surfaceCuts(bounds,pid,WALK);
            if(drive&&side<0&&bounds.x1>drive.left&&bounds.x0<drive.right&&bounds.z1>opening.z0&&bounds.z0<opening.z1){
              // 只截去出口下的路缘、盲道和步道，不在公路上叠一块矩形路面。
              (cuts??=new Set()).add(opening);
              const ramp=drive.span(Ra,Rb,SY);
              if(ramp){
                const u=x=>(x-drive.left)/(drive.right-drive.left);
                const v=x=>lerp(from.d,to.d,(x-Ra.x)/(Rb.x-Ra.x))/6;
                const l=ramp[0][0],r=ramp[3][0];
                // 接缝两端分别接场坪横坐标和公路里程，去掉整圈纹理重复。
                apronOrigin??=Math.floor(v(l));
                addChunkQuad('asphalt',...ramp,[0,1,0],[u(l),0,0,v(l)-apronOrigin,0,v(r)-apronOrigin,u(r),0],paving,midX,midZ);
              }
            }
            if(side>0 && a.berthY!=null && b.berthY!=null){
              arrivalsKerb(a,b,half,curbCol,walkCol,cuts);
              continue;
            }
            if (road.walk > 0.04){
              const o0 = side * (half + 0.20);
              const o1 = side * (half + 0.20 + road.walk);
              addPolyStrip('walk', a, b, Math.min(o0, o1), Math.max(o0, o1), a.walkY, walkCol, 2.25,b.walkY,cuts);
              if(Math.max(a.walkY,b.walkY)<.105){
                const s=side*(half+.55);
                // 盲道凸起在接坡端收平。
                const ya=a.walkY+(a.d===road.seamStart?0:.003);
                const yb=b.walkY+(b.d===road.seamStart?0:.003);
                addPolyStrip('paint',a,b,s-.17,s+.17,ya,[.58,.41,.164],1.2,yb,cuts);
              }
            }
            if (road.verge > 0.04){
              const o0 = side * (half + 0.20 + road.walk);
              const o1 = side * (half + 0.20 + road.walk + road.verge);
              addPolyStrip('leaf', a, b, Math.min(o0, o1), Math.max(o0, o1), a.walkY-.006, grassCol, 2,b.walkY-.006,cuts);
            }
            // 背街一侧也有落到地面的收边。低机位从店门出来不会看见悬空的路面。
            const e0=side>0?q1:q2,e1=side>0?q2:q1;
            const stepDown=road.verge>.04 ? .006 : 0;
            const y0=(side>0?a:b).walkY-stepDown,y1=(side>0?b:a).walkY-stepDown;
            addChunkQuad('walk',[e0.x,Y_BASE,e0.z],[e1.x,Y_BASE,e1.z],[e1.x,y1,e1.z],[e0.x,y0,e0.z],
              [side*nx,0,side*nz],[0,0,len,0,len,.12,0,.12],curbCol,midX,midZ,true,cuts);
            const o=side*(half+.1);
            addPolyStrip('paint',a,b,o-road.curb/2,o+road.curb/2,a.walkY-.009,curbCol,2,b.walkY-.009,cuts);
            for(const f of [-1,1]){
              const d=o+f*road.curb/2;
              const p=plan.shorePoint(a,d),q=plan.shorePoint(b,d);
              const left=f>0?p:q,right=f>0?q:p;
              const h0=(f>0?a:b).walkY-.009,h1=(f>0?b:a).walkY-.009;
              addChunkQuad('paint',[left.x,0,left.z],[right.x,0,right.z],[right.x,h1,right.z],[left.x,h0,left.z],
                [f*nx,0,f*nz],[0,0,len,0,len,h1,0,h0],curbCol,midX,midZ,true,cuts);
            }
          }
        }

        if(cross||retired)continue;
        // 路灯：按 class 密度
        if (road.lamps > 0){
          lampAcc += len;
          while (lampAcc >= road.lamps){
            lampAcc -= road.lamps;
            const off = half + Math.max(0.35, road.walk + 0.28);
            const lx = midX + a.nx * lampSide * off;
            const lz = midZ + a.nz * lampSide * off;
            if(!drive?.mouth(lx,lz)&&!(lx>578&&lx<658&&lz>187&&lz<248)&&!plan.inOldCity(lx,lz)&&!city.buildingAt(lx,lz)&&!carriageAt(lx,lz,pid,.18))
              addGroundLamp(lx,lz,angle,(a.walkY+b.walkY)*.5,lampSide);
            lampSide = -lampSide;
          }
        }
        // 排水口
        const ds = cls === 'highway' || cls === 'expressway' ? 30 : (cls === 'arterial' ? 34 : (cls === 'street' ? 42 : 52));
        drainAcc += len;
        while (drainAcc >= ds){
          drainAcc -= ds;
          const off = half - 0.35;
          addPolyDrain(midX + a.nx * off, midZ + a.nz * off, angle, SY);
        }
      }
    }
    if(road.quay)finishQuayEdge(road,curbCol);
    stats.polyGround++;
  }

  function buildStreets(){
    for(const road of plan.streets){
      if(road.crossing)buildBridgeEnds(road);
      else buildPolyGround(road);
    }
  }
  addGroundLamp=CITYPARTS.wrap('road','lamp',addGroundLamp);
  return {buildStreets};
}
