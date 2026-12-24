function interiorWalls({mixHex,shade,ensureGeo}){
  const {PROGRAMS,hashStr}=FloorPlans;
  // 街屋墙线沿真实地块边缘收口，不再用一整格厚的墙挤占小户型。
  function recordPanel(p,x,z,outer){
    const panel={tx:x,tz:z,outer,ranges:[]};
    p.panels.set(x+','+z,panel);
    return panel;
  }
  function buildThinEnvelope(p,batch,put){
    const {x0,y0,w,h,exit:e}=p;
    const mall=!!p.atrium, oak=mall?0x9c6038:0x805d47,edge=mall?0xb89155:0x605246;
    const pal=PROGRAMS[p.program],wall=mall?0xd9cbb5:mixHex(pal.wall,0xe6d7c3,.43);
    for(const [side,x,z,dx,dz,len] of [
      ['S',x0,y0+h,1,0,w],['N',x0,y0,1,0,w],
      ['W',x0,y0,0,1,h],['E',x0+w,y0,0,1,h]
    ]){
      const inward=(side==='W'||side==='N')?1:-1;
      function pane(u,off,y,l,d,ht,col,mat){
        batch?.box(col,dx?l:d,ht,dx?d:l,x+dx*u+dz*off*inward,y,z+dz*u+dx*off*inward,mat);
      }
      // 玻璃、压条和帘片跟随所在墙板破坏，不扩大窗台或影响通行。
      const yaw=Math.atan2(dz*inward,dx*inward);
      function finish(u,off,y,w,h,col,mat='rough',tilt=0){
        batch.plane(col,w,h,x+dx*u+dz*off*inward,y,z+dz*u+dx*off*inward,0,yaw+tilt,mat);
      }
      const fabric=p.program==='hotel'||p.program==='apartment';
      const opening=e?.side===side?(dx?e.gx:e.gy):-1;
      const inShaft=(tx,tz)=>[p.stairs,p.elevator].some(k=>k &&
        tx>=x0+k.gx && tx<x0+k.gx+k.w && tz>=y0+k.gy && tz<y0+k.gy+k.h);
      const tileAt=i=>[x+dx*i-(side==='E'?1:0),z+dz*i-(side==='S'?1:0)];
      const solidRuns=[];
      let runStart=-1;
      for(let i=0;i<len;i++){
        const u=i+.5;
        if(batch)batch.partition=null;
        const [tx,tz]=tileAt(i);
        const shaft=inShaft(tx,tz);
        if(!shaft){
          if(runStart<0)runStart=i;
        }else if(runStart>=0){
          solidRuns.push([runStart,i]);
          runStart=-1;
        }
        if(!batch)continue;
        if(p.program==='roof' && !shaft){
          if(i && i<len-1){
            if(BuildingDamage.open(p.buildingId,p.level,tx,tz))continue;
            batch.partition=recordPanel(p,tx,tz,true);
          }
          buildParapet(p,batch,tx-x0,tz-y0,x+dx*u,z+dz*u,!!dx);
          continue;
        }
        if(i===opening){
          pane(u,0,2.76,1,.12,.68,wall);
          for(const j of [-1,1])pane(u+j*.47,.052,1.19,.06,.10,2.4,edge,'metal');
          pane(u,.052,2.39,1,.115,.085,edge,'metal');
          pane(u,.084,2.57,.53,.04,.116,0x55be8b,'emit');
          pane(u,.102,2.57,.34,.012,.029,0xf5ffe2,'emit');
          continue;
        }
        if(i && i<len-1){
          if(BuildingDamage.open(p.buildingId,p.level,tx,tz))continue;
          batch.partition=recordPanel(p,tx,tz,true);
        }
        if(shaft){
          // 井道贴外墙时只保留退到围板之外的外墙皮，避免踢脚线、窗台和灯槽穿进楼梯间或电梯井。
          pane(u,-.018,1.56,1,.056,3.12,wall);
          continue;
        }
        // 井道紧贴外墙时留平整的出口，凸窗台会挡住镜头并误触钻桌底的低视角。
        const s=p.stairs;
        const landing=s && tz===y0+s.gy+s.h && tx>=x0+s.gx && tx<x0+s.gx+s.w;
        const win=!mall && !landing && i>0 && i<len-1 && (side==='W'||side==='E'||i%3===1);
        pane(u,.0,1.56,1,.092,3.12,wall);
        pane(u,.052,.071,1,.054,.135,oak,'wood');
        if(mall || fabric){
          const panel=mall?mixHex(wall,0xb99f82,.31):mixHex(oak,wall,.63);
          finish(u,.048,.478,.988,.687,panel,mall?'stone':'wood');
          finish(u,.05,.798,.988,.018,edge,'metal');
          if(mall){
            finish(u,.049,1.821,.989,1.984,mixHex(wall,0xf1e5d5,.12));
            finish(i+.008,.052,1.49,.016,2.692,edge,'metal');
          }
        }
        if(win){
          pane(u,.061,1.58,.92,.066,1.43,edge,'metal');
          // 大气远景与沿街楼顶分层，窗口朝向和楼层决定各栋的相对高度。
          finish(u,.108,1.58,.832,1.33,0x597b90,'emit');
          finish(u,.115,1.289,.831,.742,0x45586a,'emit');
          const seed=hashStr(p.buildingId+side+i);
          for(let j=0;j<4;j++){
            const t=u+(j-1.5)*.205;
            const ht=.19+.062*((seed>>>(j*3))&7)-Math.min(p.level,4)*.031;
            finish(t,.121,.919+ht*.5,.207,ht,0x263847,'emit');
            if(ht>.24)finish(t,.132,.849+ht,.093,.024,0xd9ab78,'emit');
          }
          finish(u,.14,1.58,.833,1.331,0xa8c9cf,'glass');
          pane(u,.163,1.58,.036,.052,1.39,edge);
          pane(u,.127,.87,1,.185,.068,oak,'wood');
          if(fabric){
            const fabricColor=p.program==='hotel'?0xa5896b:0xc1b397;
            for(const side of [-1,1]){
              for(let k=0;k<5;k++)finish(u+side*(.29+k*.038),.183,1.598,.048,1.388,
                shade(fabricColor,k%2?.88:1),'cloth',k%2?.64:-.64);
            }
          }else{
            const n=2+(seed&3);
            for(let j=0;j<n;j++)finish(u,.192,2.218-j*.047,.842,.041,
              j===n-1?0x71695a:0xd4d0bd);
          }
        }
      }
      if(runStart>=0)solidRuns.push([runStart,len]);
      if(batch)batch.partition=null;
      if(p.program==='roof')continue;
      for(const [a,b] of solidRuns){
        let start=a,end=b;
        if(dz){
          const cx=side==='E'?x0+w-1:x0;
          if(start===0 && !inShaft(cx,y0))start+=.184;
          if(end===len && !inShaft(cx,y0+h-1))end-=.184;
        }
        const span=end-start;
        if(span<=.02)continue;
        const mid=(start+end)/2;
        pane(mid,.089,2.95,span,.19,.165,edge,'metal');
        if(span>.12){
          const length=span-.10,off=.18;
          pane(mid,off,2.87,length,.05,.042,0xffe0a6,'emit');
          put?.(x-x0+dx*mid+dz*off*inward,z-y0+dz*mid+dx*off*inward,
            2.83,4.6,.38,null,null,false,dx*length,dz*length);
        }
      }
    }
  }
  function isOuterWall(plan, x, y){
    return x === 0 || y === 0 || x === plan.w - 1 || y === plan.h - 1;
  }

  function entranceWallTile(plan, x, y){
    if (!plan.entrance || !plan.exit) return false;
    const d = plan.entrance.dir;
    if (d === 'S') return y === plan.h - 1 && x === plan.exit.gx;
    if (d === 'N') return y === 0 && x === plan.exit.gx;
    if (d === 'E') return x === plan.w - 1 && y === plan.exit.gy;
    if (d === 'W') return x === 0 && y === plan.exit.gy;
    return false;
  }

  function buildWalls(plan,batch){
    const g = plan.grid, w = plan.w, h = plan.h;
    const pal = PROGRAMS[plan.program];
    const roof = plan.program === 'roof';
    for (let y = 0; y < h; y++){
      for (let x = 0; x < w; x++){
        if (g[y][x] !== '#') continue;
        batch.partition=null;
        const edge=isOuterWall(plan,x,y);
        const outer = edge && !plan.meta.thinWalls;
        const wx = plan.x0 + x + 0.5;
        const wz = plan.y0 + y + 0.5;
        if (outer && entranceWallTile(plan, x, y) && !roof){
          buildEntranceWall(plan, batch, x, y, wx, wz);
          continue;
        }
        if (!outer){
          /* 内墙按邻接方向拉通：直墙 1.0×0.20，丁字口两根薄墙交叉，
             既没有柱缝，也不会变成 1 格厚的碉堡墙。 */
          // 薄外墙与隔断端部同格时共享墙板破坏记录，不能覆盖可从街面穿入的外墙。
          if(edge && BuildingDamage.open(plan.buildingId,plan.level,plan.x0+x,plan.y0+y))continue;
          batch.partition=(edge&&plan.panels.get((plan.x0+x)+','+(plan.y0+y)))||
            recordPanel(plan,plan.x0+x,plan.y0+y,false);
          const col = shade(mixHex(pal.wall,0xe7dfd2,.43), 1.00 + ((x * 7 + y * 3) % 5) * 0.009);
          const lw=g[y][x-1]==='#'||plan.doors.some(d=>d.axis==='h'&&d.gy===y&&d.gx+d.w===x);
          const rw=g[y][x+1]==='#'||plan.doors.some(d=>d.axis==='h'&&d.gy===y&&d.gx===x+1);
          const uw=g[y-1]?.[x]==='#'||plan.doors.some(d=>d.axis==='v'&&d.gx===x&&d.gy+d.h===y);
          const dw=g[y+1]?.[x]==='#'||plan.doors.some(d=>d.axis==='v'&&d.gx===x&&d.gy===y+1);
          const H = 2.95;
          const isolated = !lw && !rw && !uw && !dw;
          if (isolated){
            batch.box(col, 0.28, H, 0.28, wx, H / 2, wz, 'rough');
          } else {
            // Stop the short arm at the plaster face of a T intersection.
            // A door frame or the outer skin still needs the entire half span.
            if(lw||rw){
              const l=lw||x===0 ? .5 : .10,r=rw||x===w-1 ? .5 : .10,px=wx+(r-l)/2;
              batch.box(col,l+r,H,.20,px,H/2,wz,'rough');
              batch.box(shade(col,.70),l+r,.09,.24,px,.045,wz,'rough');
            }
            if(uw||dw){
              const a=uw||y===0 ? .5 : .10,b=dw||y===h-1 ? .5 : .10,pz=wz+(b-a)/2;
              batch.box(col,.20,H,a+b,wx,H/2,pz,'rough');
              batch.box(shade(col,.70),.24,.09,a+b,wx,.045,pz,'rough');
            }
          }
          batch.partition=null;
          continue;
        }
        const cornerPost=(x===0||x===w-1)&&(y===0||y===h-1);
        if(!cornerPost){
          if(BuildingDamage.open(plan.buildingId,plan.level,plan.x0+x,plan.y0+y))continue;
          batch.partition=recordPanel(plan,plan.x0+x,plan.y0+y,true);
        }
        if (roof){
          buildParapet(plan, batch, x, y, wx, wz);
          continue;
        }
        const horizontal = (y === 0 || y === h - 1);
        const corner = (x === 0 || x === w - 1) && (y === 0 || y === h - 1);
        if (corner){
          const col = shade(pal.outer, 0.92);
          batch.box(col, 0.34, 2.95, 0.34, wx, 1.475, wz, 'rough');
          // 角柱到两面外墙各有 .33 格间隙，补齐至墙顶。
          batch.box(col,.34,2.95,.3,wx+(x===0?.33:-.33),1.475,wz,'rough');
          batch.box(col,.3,2.95,.34,wx,1.475,wz+(y===0?.33:-.33),'rough');
          continue;
        }
        /* 外墙：入口面做真正能看穿城市的冲孔窗，其余三面是实墙 +
           内嵌蓝玻璃窗。这样从街上能看到城市，室内又不会出现一圈
           栅栏式的柱子。 */
        const wallCol = shade(pal.outer, 0.92 + ((x + y) % 4) * 0.02);
        const glassCol = 0x9fc4d8;
        const entranceSide = plan.entrance && plan.entrance.dir ? plan.entrance.dir : 'S';
        const side = (y === 0) ? 'N' : (y === h - 1) ? 'S' : (x === 0) ? 'W' : 'E';
        if (side !== entranceSide){
          batch.box(wallCol, horizontal ? 1.0 : 0.30, 2.95, horizontal ? 0.30 : 1.0,
            wx, 1.475, wz, 'rough');
          /* 每 4 格才嵌一扇窗，其余是连续实墙，避免“一圈柱子”的错觉。 */
          if (((horizontal ? x : y) % 4) === 0){
            const ix = (side === 'W') ? 0.17 : (side === 'E') ? -0.17 : 0;
            const iz = (side === 'N') ? 0.17 : (side === 'S') ? -0.17 : 0;
            if (horizontal){
              batch.add(ensureGeo().box, glassCol, 'glass', wx, 1.62, wz + iz,
                0, 0, 0, 0.86, 1.40, 0.03);
              batch.box(shade(wallCol, 0.78), 0.94, 0.06, 0.36, wx, 0.92, wz, 'metal');
              batch.box(shade(wallCol, 0.78), 0.94, 0.05, 0.36, wx, 2.32, wz, 'metal');
            } else {
              batch.add(ensureGeo().box, glassCol, 'glass', wx + ix, 1.62, wz,
                0, 0, 0, 0.03, 1.40, 0.86);
              batch.box(shade(wallCol, 0.78), 0.36, 0.06, 0.94, wx, 0.92, wz, 'metal');
              batch.box(shade(wallCol, 0.78), 0.36, 0.05, 0.94, wx, 2.32, wz, 'metal');
            }
          }
          continue;
        }
        /* 入口面只开一条连续的大窗带（6 格/5 格），不在每格之间
           留柱子；其余位置是连续实墙。 */
        let inBand = false, bandStart = 1, bandEnd = 0;
        if (side === 'S' || side === 'N'){
          const c = plan.exit ? plan.exit.gx : Math.floor(w / 2);
          bandStart = clamp(c - 3, 1, Math.max(1, w - 7));
          bandEnd = Math.min(w - 2, bandStart + 5);
          inBand = x >= bandStart && x <= bandEnd;
        } else {
          const c = plan.exit ? plan.exit.gy : Math.floor(h / 2);
          bandStart = clamp(c - 2, 1, Math.max(1, h - 6));
          bandEnd = Math.min(h - 2, bandStart + 4);
          inBand = y >= bandStart && y <= bandEnd;
        }
        if (!inBand){
          batch.box(wallCol, horizontal ? 1.0 : 0.30, 2.95, horizontal ? 0.30 : 1.0,
            wx, 1.475, wz, 'rough');
          continue;
        }
        if (horizontal){
          batch.box(wallCol, 1.0, 0.72, 0.30, wx, 0.36, wz, 'rough');
          batch.box(wallCol, 1.0, 0.40, 0.30, wx, 2.75, wz, 'rough');
          batch.add(ensureGeo().box, glassCol, 'glass', wx, 1.66, wz, 0, 0, 0, 0.98, 1.70, 0.05);
          batch.box(shade(wallCol, 0.78), 1.0, 0.06, 0.36, wx, 0.76, wz, 'metal');
          batch.box(shade(wallCol, 0.78), 1.0, 0.05, 0.36, wx, 2.56, wz, 'metal');
          if (x === bandStart) batch.box(wallCol, 0.12, 1.72, 0.32, wx - 0.46, 1.66, wz, 'rough');
          if (x === bandEnd) batch.box(wallCol, 0.12, 1.72, 0.32, wx + 0.46, 1.66, wz, 'rough');
        } else {
          batch.box(wallCol, 0.30, 0.72, 1.0, wx, 0.36, wz, 'rough');
          batch.box(wallCol, 0.30, 0.40, 1.0, wx, 2.75, wz, 'rough');
          batch.add(ensureGeo().box, glassCol, 'glass', wx, 1.66, wz, 0, 0, 0, 0.05, 1.70, 0.98);
          batch.box(shade(wallCol, 0.78), 0.36, 0.06, 1.0, wx, 0.76, wz, 'metal');
          batch.box(shade(wallCol, 0.78), 0.36, 0.05, 1.0, wx, 2.56, wz, 'metal');
          if (y === bandStart) batch.box(wallCol, 0.32, 1.72, 0.12, wx, 1.66, wz - 0.46, 'rough');
          if (y === bandEnd) batch.box(wallCol, 0.32, 1.72, 0.12, wx, 1.66, wz + 0.46, 'rough');
        }
      }
    }
  }

  function buildParapet(plan, batch, x, y, wx, wz, horizontal = y===0 || y===plan.h-1){
    const pal = PROGRAMS[plan.program];
    if(batch.partition)batch.partition.parapet=true;
    batch.box(shade(pal.outer, 0.9), horizontal ? 1.0 : 0.28, 0.92, horizontal ? 0.28 : 1.0,
      wx, 0.46, wz, 'rough');
    batch.box(shade(pal.outer, 0.72), horizontal ? 1.02 : 0.34, 0.08, horizontal ? 0.34 : 1.02,
      wx, 0.95, wz, 'rough');
    if ((x + y) % 2 === 0){
      batch.add(ensureGeo().box, 0x8fb4c8, 'glass', wx, 0.5, wz, 0, 0, 0,
        horizontal ? 0.72 : 0.04, 0.62, horizontal ? 0.04 : 0.72);
    }
  }

  function buildEntranceWall(plan, batch, x, y, wx, wz){
    const pal = PROGRAMS[plan.program];
    const horizontal = (y === 0 || y === plan.h - 1);
    const col = shade(pal.outer, 0.9);
    const prog = plan.program || '';
    const isWood = prog === 'apartment' || prog === 'hotel' || prog === 'restaurant' || prog === 'retail';
    const isInd = prog === 'factory' || prog === 'warehouse' || prog === 'parking';
    const jambCol = isInd ? 0x353c42 : isWood ? mixHex(0x6b452a, pal.accent, 0.25) : shade(col, 0.7);
    const jambFin = isWood ? 'rough' : 'metal';
    const headerCol = isInd ? 0xd4aa3a : shade(pal.accent, 1.0);
    if (horizontal){
      batch.box(col, 1.0, 0.55, 0.30, wx, 2.67, wz, 'rough');
      batch.box(jambCol, 0.12, 2.25, 0.34, wx - 0.46, 1.125, wz, jambFin);
      batch.box(jambCol, 0.12, 2.25, 0.34, wx + 0.46, 1.125, wz, jambFin);
      batch.box(headerCol, 1.0, 0.10, 0.40, wx, 2.34, wz, jambFin);
    } else {
      batch.box(col, 0.30, 0.55, 1.0, wx, 2.67, wz, 'rough');
      batch.box(jambCol, 0.34, 2.25, 0.12, wx, 1.125, wz - 0.46, jambFin);
      batch.box(jambCol, 0.34, 2.25, 0.12, wx, 1.125, wz + 0.46, jambFin);
      batch.box(headerCol, 0.40, 0.10, 1.0, wx, 2.34, wz, jambFin);
    }
  }

  // 和轿厢、楼梯共用净口尺寸。楼梯洞口退入围板中线，既避免楼板切面与井壁内侧共面闪烁，也不留边缝。
  function buildDoorFrames(plan,batch){
    const pal = PROGRAMS[plan.program];
    const prog = plan.program || '';
    const isWood = prog === 'apartment' || prog === 'hotel' || prog === 'restaurant';
    const isInd = prog === 'factory' || prog === 'warehouse' || prog === 'parking';
    const isClinic = prog === 'hospital' || prog === 'clinic';
    const isLuxury = prog === 'hotel' || prog === 'lobby' || prog === 'mall' || prog === 'gallery';
    const frame = isWood ? 0x6b462b : isInd ? 0x353c42 : isClinic ? 0x8ea8b0 : shade(pal.wall, 0.68);
    const fin = isWood ? 'rough' : 'metal';
    const headerAccent = isInd ? 0xd4aa3a : isLuxury ? 0xc8a862 : shade(frame, 0.85);
    for (const d of plan.doors){
      const across=d.axis==='h',span=(across?d.w:d.h)||1;
      const trim=(col,t,y,width,height,depth,finish='rough')=>batch.box(col,across?width:depth,
        height,across?depth:width,d.x+(across?t:0),y,d.y+(across?0:t),finish);
      if (isLuxury && span >= 1.5){
        // 高挑玻璃亮窗门楣 + 黄铜细压条
        trim(mixHex(pal.wall,0xe7dfd2,.43),0,2.76,span,.38,.20);
        trim(0x9fc4d8,0,2.39,span-.14,.34,.04,'glass');
        trim(headerAccent,0,2.56,span,.05,.28,'metal');
        trim(headerAccent,0,2.19,span,.07,.28,'metal');
      } else {
        trim(mixHex(pal.wall,0xe7dfd2,.43),0,2.57,span,.76,.20);
        trim(frame,0,2.19,span,.085,.27,fin);
        if (isWood) trim(shade(frame,1.14),0,2.27,span+.08,.055,.30,'rough');
        else if (isInd) trim(headerAccent,0,2.26,span-.08,.05,.29,'metal');
      }
      for(const s of [-1,1]){
        trim(shade(frame,isWood?1.08:1.18),s*(span/2-.034),1.08,.072,2.16,.27,fin);
        if (isWood || isLuxury) trim(headerAccent,s*(span/2-.034),.08,.082,.16,.29,isLuxury?'metal':'rough');
      }
    }
  }
  return {recordPanel,buildThinEnvelope,buildWalls,buildDoorFrames};
}
