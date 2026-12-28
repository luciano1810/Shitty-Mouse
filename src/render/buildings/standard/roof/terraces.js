function facadeTerraces(options,geometry,equipment){
  const {PI}=options;
  const {boxC, capPoly, cylBetween, cylY, ringY}=geometry;
  const {reserveRoof}=equipment;
  const {clamp} = CityMath;
  const {shade} = ColorHex;
  const {polyBBox, edgeList, insetPoly, pointInPoly} = FacadeShape;
  /* 屋顶花园：种植池 + 乔木 + 十字步道 + 周边栏杆 + 长椅 + 庭园灯 */
  function crown(bucket,x,y,z,r,variant,tint){
    const a=leafyCrown(variant).attributes,c=geometry.col3(tint,1);
    for(let i=0;i<a.position.count;i++){
      const p=a.position,n=a.normal,k=a.color.getY(i);
      bucket.idx.push(bucket.n);
      bucket.vert(x+r*p.getX(i),y+r*p.getY(i),z+r*p.getZ(i),n.getX(i),n.getY(i),n.getZ(i),0,0,
        c[0]*k,c[1]*k,c[2]*k);
    }
  }
  // 部分花园用一块或两块砾石庭与花境相间。石组偏离圆心，耙纹随边界收拢。
  function rockBed(b,ex,ez){
    const style=(b.seed>>>11)%6;
    if(!b.generatedRoof||!style)return false;
    if(style>=4)return ex*ez===(style===4?1:-1);
    return ex===(b.seed&8?1:-1)&&ez===(b.seed&64?1:-1);
  }
  function groundCover(bucket,b,top,y,plants,site){
    const bb=polyBBox(top.poly),w=bb.w/2,d=bb.d/2;
    if(Math.min(w,d)<4.5)return;
    const cx=bb.x0+w,cz=bb.z0+d;
    const random=CityMath.lcg(CityMath.hashStr(b.id+'/roof/meadow'));
    const sprays=[0xffae66,0xf1d6ec,0xfde079,0xeb6952];
    for(const ex of [-1,1])for(const ez of [-1,1]){
      // Offset, lobed rain gardens with a narrow gravel margin. Keep all
      // decorative geometry low enough to walk through like turf.
      const rx=(w-2.48)*.43,rz=(d-3.03)*.43;
      const u=1.29+(w-2.48)*(.48+random()*.06),v=1.76+(d-3.03)*(.48+random()*.06);
      const x=cx+u*ex,z=cz+v*ez,phase=2*PI*random();
      const shape=(a,r)=>{
        const k=(.86+.113*Math.cos(3*a+phase)+.029*Math.sin(5*a))*r;
        return [x+rx*k*Math.cos(a),z+rz*k*Math.sin(a)];
      };
      const ring=k=>Array.from({length:20},(_,i)=>shape(i*PI*.1,k));
      const outside=ring(1);
      if(!outside.every(([x,z])=>pointInPoly(x,z,top.poly)))continue;
      if(rockBed(b,ex,ez)&&Math.min(rx,rz)>.98){
        capPoly(bucket,outside,y+.012,0x746756,1);
        capPoly(bucket,ring(.915),y+.027,0xd7c6a3,1);
        if(plants)for(let k=1;k<=7;k++){
          const edge=ring(.109*k+.08),inner=ring(.109*k+.061);
          const p=a=>[a[0],y+.032,a[1]];
          for(let i=0;i<edge.length;i++){
            const j=(i+1)%edge.length;
            bucket.quad(...p(edge[i]),...p(inner[i]),...p(inner[j]),...p(edge[j]),
              0,0,1,1,...geometry.col3(0xae9878,1),0,1,0);
          }
        }
        const scale=Math.min(1.32,rx*.52,rz*.52);
        for(const [u,v,r,h,c] of [[-.22,.09,.52,.67,0x596563],[.12,.24,.36,.32,0x7d8378],[.27,-.28,.27,.24,0x778478]]){
          const px=x+ex*u*rx,pz=z+ez*v*rz,a=r*scale,t=h*scale;
          cylY(bucket,px,y+.012,pz,a,a*.73,t*.76,c,.93,7);
          cylY(bucket,px,y+.012+t*.76,pz,a*.73,a*.42,t*.24,c,1.15,7);
          if(site)RoofPlan.item(site,null,px,pz,a*1.63,a*1.63,y+.012+t);
        }
        continue;
      }
      const moss=random()<.5?0x335924:0x284d30;
      if(plants){
        capPoly(bucket,outside,y+.009,0x846e4c,1);
        capPoly(bucket,ring(1-.095/Math.min(rx,rz)),y+.017,0x473f2a,1);
      }
      capPoly(bucket,ring(.84),y+.024,moss,1);
      const count=Math.min(19,Math.round(5+rx*rz*1.32));
      const flower=sprays[Math.floor(random()*sprays.length)];
      const size=Math.min(rx,rz,.24+Math.sqrt(rx*rz)*.13);
      for(let i=0;i<count;i++){
        const a=i*2.4+phase,r=.8*Math.sqrt((i+.14)/count);
        const [px,pz]=shape(a,r);
        const s=size*(.47+random()*.55),h=.107+.16*random();
        const leaf=[0x4e7730,0x225539,0x637329,0x5a913c][i%4];
        if(!plants)continue;
        if(i%5===0&&rx>1.2&&rz>1.2){
          plants.place(AtelierModels.model('sedum'),px,y+.022,pz,Math.min(1.21,1.8*s),1.24,1.35,a);
          continue;
        }
        // Folded broad leaves and flower heads instead of a solid platform.
        for(let k=0;k<7;k++){
          const q=a+k*2.39,dx=s*Math.cos(q),dz=s*Math.sin(q),v=h*(1.22-.091*k);
          const c=geometry.col3(leaf,.69+k*.104),l=.31;
          bucket.quad(px,y+.022,pz,px+dx*.65-dz*l,y+v*.66,pz+dz*.65+dx*l,
            px+dx,y+v,pz+dz,px+dx*.55+dz*l,y+v*.74,pz+dz*.55-dx*l,
            0,0,1,1,...c,-.48*Math.cos(q),.877,-.48*Math.sin(q));
        }
        if(i%3)for(let k=0;k<3;k++){
          const q=a+k*2.09,dx=s*.39*Math.cos(q),dz=s*.39*Math.sin(q);
          const t=y+h*(.82+k*.18),tx=px+dx,tz=pz+dz;
          cylBetween(bucket,px,y+.028,pz,tx,t,tz,.013,0x416428,1,4);
          cylY(bucket,tx,t,tz,s*.059,s*.161,.057,k===2?0xfff4cb:flower,1,5);
        }
      }
    }
  }
  function addGardenRoof(b, R, top, rng){
    const bb = polyBBox(top.poly);
    const y = top.y1 + 0.04;
    const cx = (bb.x0 + bb.x1) * 0.5, cz = (bb.z0 + bb.z1) * 0.5;
    const lawn=insetPoly(top.poly,.28);
    const set=R.fittings??=new FixtureInstances();
    const pick=CityMath.lcg(CityMath.hashStr(b.id+'/roof/grass'));
    const turf=[0x456839,0x53703a,0x3d6538,0x46673d][Math.floor(pick()*4)];
    capPoly(R.wall,lawn,y,turf,1);
    groundCover(R.wall,b,top,y,set,R.site);
    // 将同高木板、底座与交叉点拆开，保持既有承载高度。横竖步道共一块收口板。
    const path=[0xbb9062,0xc59971,0xb48459,0xcc9f74];
    for(const axis of [0,1])for(const s of [-1,1]){
      const length=(axis?bb.d:bb.w)*.5-.65;
      const n=Math.max(1,Math.round((length-.41)/.244));
      const span=(length-.41)/n;
      for(let i=0;i<n;i++){
        const v=s*(.41+(i+.5)*span),x=cx+(axis?0:v),z=cz+(axis?v:0);
        if(!pointInPoly(x,z,lawn))continue;
        const w=axis?.82:span,d=axis?span:.82;
        boxC(R.wall,x,y+.022,z,w-.001,.044,d-.001,0x5f4939,1);
        boxC(R.wall,x,y+.0545,z,w-.009,.021,d-.009,path[Math.floor(pick()*4)],1);
        if(i%3===1)for(const side of [-1,1]){
          const u=x+(axis?side*.33:0),t=z+(axis?0:side*.33);
          capPoly(R.metal,[[u-.009,t-.009],[u+.009,t-.009],[u+.009,t+.009],[u-.009,t+.009]],y+.068,0x4a4942,1);
        }
      }
    }
    boxC(R.wall,cx,y+.0325,cz,.819,.065,.819,0x997153,1);
    const q=.374;
    capPoly(R.metal,[[cx-q,cz],[cx,cz+q],[cx+q,cz],[cx,cz-q]],y+.068,0xe4bd78,1);
    capPoly(R.wall,[[cx-.305,cz],[cx,cz+.305],[cx+.305,cz],[cx,cz-.305]],y+.071,0x7c4935,1);
    // 沿步道疏密交错的小丛观赏草，不在座椅净空和出口处添加障碍。
    for(let i=0,n=Math.min(86,Math.floor(bb.w*bb.d*.38));i<n;i++){
      const x=bb.x0+.63+pick()*(bb.w-1.26),z=bb.z0+.63+pick()*(bb.d-1.26);
      if(!pointInPoly(x,z,lawn)||Math.min(Math.abs(x-cx),Math.abs(z-cz))<.69||
         Math.abs(z-cz-1.05)<.57&&Math.abs(x-cx)<2.61)continue;
      const size=.046+.065*pick(),h=size*(.83+pick());
      for(let j=0;j<4;j++){
        const a=i*2.4+j*1.57,dx=Math.sin(a)*size,dz=Math.cos(a)*size;
        const tint=shade(turf,1.25+pick()*.62);
        const c=geometry.col3(tint,1),k=.27;
        R.wall.quad(x-dz*k,y,z+dx*k,x+dz*k,y,z-dx*k,
          x+dx+dz*.06,y+h,z+dz-dx*.06,x+dx-dz*.06,y+h,z+dz+dx*.06,
          0,0,1,1,c[0],c[1],c[2],-Math.sin(a)*.6,.8,-Math.cos(a)*.6);
      }
    }
    // Only soft ground cover inside the original grass plots. Keep the
    // circulation and seat footprints clear and leave the layout RNG alone.
    const garden=AtelierModels.model('sedum');
    const spanX=bb.w/2,spanZ=bb.d/2;
    if(spanX>3.65&&spanZ>3.65)for(const dx of [-1,1])for(const dz of [-1,1]){
      const sx=Math.min(1.62,(spanX-1.7)*.42),sz=Math.min(1.45,(spanZ-1.7)*.4);
      const plant=(a,b,scale,yaw)=>{
        const x=cx+a*dx,z=cz+b*dz;
        if(!pointInPoly(x,z,lawn))return;
        set.place(garden,x,y+.007,z,scale*(.87+pick()*.15),.78+pick()*.42,1.03+pick()*.29,yaw+pick()*.144-.072);
      };
      plant(1.11+sx,spanZ-1.17,sx,dz>0?0:Math.PI);
      plant(spanX-.94,1.08+sz,sz,Math.PI*.5*dx);
      if(spanX>5.4&&spanZ>5.4&&!rockBed(b,dx,dz)){
        plant(2.75,2.38,1.32,dx*dz*.63+(dz>0?0:Math.PI));
        plant(1.01,3.38,1.25,Math.PI*.5*dx);
      }
    }
    /* 周边栏杆 */
    ringY(R.metal, top.poly, y + 0.86, 0.07, 0.07, 0x4e5558, 1);
    for (const e of edgeList(top.poly)){
      for(const h of [.34,.61])cylBetween(R.metal,e.x0,y+h,e.z0,e.x1,y+h,e.z1,.017,0x566b66,1,5);
      const n = clamp(Math.floor(e.len / 1.5), 2, 16);
      for (let i = 0; i <= n; i++){
        const t = i / n;
        const px = e.x0 + e.dx * t, pz = e.z0 + e.dz * t;
        boxC(R.metal, px, y + 0.5, pz, 0.055, 1.0, 0.055, 0x4e5558, 1, 0);
      }
    }
    /* 四角/两侧种植池 */
    const spots = [
      [bb.x0 + 1.0, bb.z0 + 1.0], [bb.x1 - 1.0, bb.z0 + 1.0],
      [bb.x0 + 1.0, bb.z1 - 1.0], [bb.x1 - 1.0, bb.z1 - 1.0],
      [cx, bb.z0 + 0.85], [cx, bb.z1 - 0.85]
    ];
    let trees = 0;
    for (let i = 0; i < spots.length; i++){
      if (bb.w < 5.2 || bb.d < 5.2){ if (i >= 4) break; }
      const sx = spots[i][0] + (rng() - 0.5) * 0.3;
      const sz = spots[i][1] + (rng() - 0.5) * 0.3;
      if (Math.abs(sx - cx) < 0.65 && Math.abs(sz - cz) < 0.65) continue;
      RoofPlan.item(R.site,'food',sx,sz,1.12,.96,y+.56);
      if(trees<4)RoofPlan.item(R.site,null,sx,sz,.18,.18,y+3.15);
      boxC(R.wall,sx,y+.261,sz,1.059,.518,.907,0x624634,1,0);
      for(const sign of [-1,1]){
        for(let k=0;k<4;k++){
          const tone=[0x976743,0xaa774d,0x90643d,0xa37452][(k+i)%4];
          boxC(R.wall,sx,y+.096+k*.116,sz+.465*sign,1.101,.106,.025,tone,1);
          boxC(R.wall,sx+.545*sign,y+.096+k*.116,sz,.028,.106,.902,tone,1);
        }
        boxC(R.metal,sx+.542*sign,y+.503,sz,.039,.038,.958,0x384944,1);
        boxC(R.metal,sx,y+.503,sz+.461*sign,1.04,.038,.038,0x384944,1);
      }
      boxC(R.wall, sx, y + 0.48, sz, 0.94, 0.16, 0.78, 0x3d5a33, 1, 0);
      for(const side of [-1,1])set.place(AtelierModels.model('windowGarden'),sx,y+.58,sz+side*.34,1.08,.89,.7,side>0?0:Math.PI);
      if (trees < 4 || i < 4){
        cylBetween(R.wall,sx,y+.52,sz,sx,y+1.26,sz,.077,0x62442f,1,7);
        for(let j=0;j<4;j++){
          const a=j*2.4+i*.97,r=j===3?.67:.52,dx=j===3?0:.41*Math.sin(a),dz=j===3?0:.38*Math.cos(a);
          cylBetween(R.wall,sx,y+1.2,sz,sx+dx,y+(j===3?2.22:1.84),sz+dz,.042,0x573524,1,6);
          crown(R.wall,sx+dx,y+(j===3?2.412:1.78+j*.089),sz+dz,r,j%3,[0x527631,0x85a843,0x457340,0x799939][j]);
        }
        trees++;
      }
    }
    /* 长椅 + 庭园灯 */
    if (bb.w > 5.4 && bb.d > 5.4){
      for (const s of [-1, 1]){
        const bx = cx + s * Math.min(1.7, bb.w * 0.25);
        const bz = cz + 1.05;
        RoofPlan.item(R.site,'rest',bx,bz,1.25,.42,y+.46);
        set.place(AtelierModels.model('parkSeat'),bx,y,bz);
      }
    }
    for (const s of [-1, 1]){
      const lx = cx + s * 0.86, lz = cz - Math.min(1.7, bb.d * 0.26);
      set.place(AtelierModels.model('gardenLight'),lx,y,lz);
      cylY(R.neon,lx,y+.81,lz,.085,.089,.2,0xffd79a,1,10);
    }
  }

  /* 屋顶水箱：钢架 + 交叉斜撑 + 圆桶 + 箍带 + 爬梯 + 出水管 */
  function addWaterTankRoof(R, top, rng,tank){
    const bb = polyBBox(top.poly);
    const y = top.y1 + 0.08;
    const {r,h,x:cx,z:cz,paint}=tank||{
      r:clamp(Math.min(bb.w,bb.d)*.17,.52,1.3),h:1.95+rng()*1.05,
      x:(bb.x0+bb.x1)*.5,z:(bb.z0+bb.z1)*.5,paint:0x6b6e66};
    const frameH = 0.95;
    const lx = r * 0.74, lz = r * 0.74;
    RoofPlan.item(R.site,'tank',cx,cz,r*2,r*2,y+frameH+h+.15+r*.6);
    /* 四条钢腿 */
    for (const s of [[-1, -1], [1, -1], [1, 1], [-1, 1]]){
      cylY(R.metal, cx + s[0] * lx, y, cz + s[1] * lz, 0.095, 0.08, frameH + 0.35, 0x5b6266, 1, 5);
    }
    /* 侧面交叉斜撑 */
    for (let f = 0; f < 4; f++){
      const a = f * PI * 0.5;
      const dx = Math.cos(a), dz = Math.sin(a);
      const nx = -dz, nz = dx;
      const ax = cx + dx * lx + nx * lz, az = cz + dz * lz + nz * lz;
      const bx = cx + dx * lx - nx * lz, bz = cz + dz * lz - nz * lz;
      cylBetween(R.metal, ax, y + 0.06, az, bx, y + frameH, bz, 0.045, 0x4d5358, 1, 4);
      cylBetween(R.metal, bx, y + 0.06, bz, ax, y + frameH, az, 0.045, 0x4d5358, 1, 4);
    }
    /* 平台与圆桶 */
    boxC(R.metal, cx, y + frameH + 0.08, cz, r * 2.25, 0.12, r * 2.25, 0x454b4f, 1, 0);
    cylY(R.metal, cx, y + frameH + 0.15, cz, r, r, h, paint, 1, 12);
    for (let i = 1; i <= 3; i++){
      cylY(R.metal, cx, y + frameH + 0.15 + h * i / 4, cz, r * 1.035, r * 1.035, 0.09, 0x474d50, 1, 12);
    }
    const crown=[1.04,.98,.82,.57,.23,.052];
    for(let j=1;j<crown.length;j++)cylY(R.metal,cx,y+frameH+.15+h+(j-1)*r*.12,cz,
      r*crown[j-1],r*crown[j],r*.12,0x555b55,1,16);
    boxC(R.metal, cx, y + frameH + h + 0.15 + r * 0.58, cz, 0.14, 0.14, 0.14, 0x3d4245, 1, 0);
    /* 出水管 */
    // Keep the riser off the ladder. Twin pipes finish in the service
    // curb beside the feet, within the reserved tank footprint.
    for(const sign of [-1,1]){
      const z=cz+sign*.24,high=y+frameH+.47,low=y+.14;
      const x=cx-r-.261,end=cz+sign*(r+.255);
      const pipe=sign>0?0xba7543:0x507681;
      cylBetween(R.metal,cx-r*.81,high,z,x,high,z,.07,pipe,1,8);
      cylY(R.metal,x,low,z,.069,.069,high-low,pipe,1,8);
      cylBetween(R.metal,x,low,z,x,low,end,.069,pipe,1,8);
      for(const h of [high-.05,low-.05,low+.47])cylY(R.metal,x,h,z,.089,.089,.1,0x293b3f,1,9);
      cylY(R.metal,x,y-.068,end,.071,.071,.236,pipe,1,8);
      boxC(R.metal,x,y-.018,end,.37,.128,.38,0x49504c,1);
      cylBetween(R.metal,x,low+.52,z,x-.14,low+.52,z,.023,0xdbb35b,1,7);
      cylBetween(R.metal,x-.138,low+.52,z,x-.171,low+.52,z,.102,0xae3825,1,9);
    }
    for(const sign of [-1,1])for(const k of [-1,1]){
      const u=cx+sign*lx,v=cz+k*lz;
      boxC(R.metal,u,y-.014,v,.42,.142,.42,0x80847c,1);
      boxC(R.metal,u,y+.065,v,.31,.023,.31,0x393f46,1);
      for(const q of [-1,1])cylY(R.metal,u+q*.11,y+.075,v+.11,.022,.022,.026,0xbfb48f,1,6);
      // Stencilled safety corners, underneath the platform overhang.
      for(const across of [true,false])boxC(R.wall,cx+sign*(r+(across?-.18:.34)),y-.046,
        cz+k*(r+(across?.34:-.18)),across?1.12:.08,.009,across?.08:1.12,0xe8b653,1);
    }
    /* 爬梯：两根立杆 + 横档 */
    const ladX = cx + r + 0.11;
    for (const s of [-1, 1]){
      cylBetween(R.metal, ladX, y + 0.05, cz + s * 0.24,
        ladX, y + frameH + 0.15 + h + 0.15, cz + s * 0.24, 0.032, 0x4e5559, 1, 4);
    }
    const rungs = Math.max(4, Math.floor((frameH + h) / 0.34));
    for (let i = 1; i <= rungs; i++){
      boxC(R.metal, ladX, y + 0.1 + i * 0.32, cz, 0.045, 0.04, 0.5, 0x4e5559, 1, 0);
    }
  }

  /* 屋面通风帽 */
  function addRoofVents(R, bb, y, rng, count, avoid){
    count = clamp(count | 0, 0, 6);
    const s = clamp(Math.min(bb.w, bb.d) / 8, 0.5, 1);
    let placed = 0;
    for (let i = 0; i < count * 4 && placed < count; i++){
      const x = bb.x0 + 0.8 + rng() * Math.max(0.1, bb.w - 1.6);
      const z = bb.z0 + 0.8 + rng() * Math.max(0.1, bb.d - 1.6);
      if (!reserveRoof(bb, avoid, x, z, 0.74 * s, 0.74 * s)) continue;
      RoofPlan.item(R.site,'fan',x,z,.45*s,.45*s,y+.84*s);
      cylY(R.metal, x, y, z, 0.21 * s, 0.17 * s, 0.62 * s, 0x666d71, 1, 7);
      cylY(R.metal, x, y + 0.62 * s, z, 0.36 * s, 0.08 * s, 0.22 * s, 0x3e4448, 1, 7);
      placed++;
    }
    return placed;
  }

  // 核心筒位置优先。退台压缩屋面或仅一层时采用检修盖，不缩小成人门。
  function locateAccess(b,bb,occupied){
    const core = b.raw.core?.stairs;
    const spots = [[bb.x0 + 1.7, bb.z0 + 1.9], [bb.x1 - 1.7, bb.z1 - 1.9],
                   [bb.x0 + 1.7, bb.z1 - 1.9], [bb.x1 - 1.7, bb.z0 + 1.9]];
    if (core) spots.unshift([core.x, core.y]);
    if (core && b.floorCount > 1){
      for (const [cx, cz] of spots){
        const face = cz < (bb.z0 + bb.z1) * 0.5 ? 1 : -1;
        // 预留门前 0.9 m，不在检修门外生成出风口。
        if (!reserveRoof(bb, occupied, cx, cz + face * 0.45, 2.4, 3.75)) continue;
        return {x:cx,z:cz,face};
      }
    }
    for(const [x,z] of spots){
      if(reserveRoof(bb,occupied,x,z,1.14,1.36))return {x,z,face:0};
    }
  }
  function addRoofAccess(b,R,bb,y,occupied){
    const access=b.roofPreview?b.roofPreview.access:locateAccess(b,bb,occupied);
    if(!access)return;
    const {x,z,face}=access;
    if(face){
      const cx=x,cz=z;
      RoofPlan.item(R.site,null,cx,cz,2.18,2.62,y+2.5);
      RoofPlan.item(R.site,'hatch',cx,cz+face*1.83,.65,.32,y);
      // 检修间的内凹门洞和门套独立装配。门槛和原屋面传送点共用朝向。
      const wall=shade(b.style.base,.82),frame=0x667271,door=0x38494b;
      const part=(u,h,d,w,t,l,c)=>boxC(R.metal,cx+u,y+h,cz+face*d,w,t,l,c,1,0);
      boxC(R.wall,cx,y+1.19,cz-face*1.23,2.18,2.38,.16,wall,1);
      for(const s of [-1,1]){
        boxC(R.wall,cx+s*1.01,y+1.19,cz+face*.005,.16,2.38,2.298,wall,1);
        boxC(R.wall,cx+s*.795,y+1.19,cz+face*1.23,.59,2.38,.16,wall,1);
        part(s*.476,1.045,1.236,.05,2.09,.175,frame);
        part(s*.498,1.047,1.329,.075,2.094,.032,0x96a19d);
      }
      boxC(R.wall,cx,y+2.235,cz+face*1.23,1,.29,.16,wall,1);
      boxC(R.metal,cx,y+2.44,cz,2.4,.12,2.85,b.style.trim,.72,0);
      part(0,2.103,1.24,1.07,.068,.208,frame);
      part(0,1.035,1.201,.908,2.07,.052,door);
      part(0,.022,1.306,1.01,.044,.268,frame);
      part(0,.26,1.23,.814,.31,.014,frame);
      part(0,1.657,1.233,.642,.35,.013,0x233134);
      for(let j=0;j<6;j++)part(0,1.505+j*.057,1.253,.62,.019,.037,frame);
      for(const h of [.318,1.712])part(-.444,h,1.258,.036,.119,.042,0x232f33);
      part(.362,1.03,1.254,.075,.204,.052,0xa3956b);
      part(.298,1.073,1.292,.173,.027,.039,0xe9d0a4);
      part(0,2.278,1.361,.48,.099,.113,0x394444);
      boxC(R.neon,cx,y+2.235,cz+face*1.383,.39,.036,.077,0xffde97,1);
      cylBetween(R.metal,cx,y+2.46,cz-face*.72,cx,y+2.94,cz-face*.72,.155,0x666d71,1,10);
      cylY(R.metal, cx, y + 2.91, cz - face * 0.72, 0.31, 0.06, 0.18, 0x3e4448, 1, 7);
    }else{
      RoofPlan.item(R.site,'hatch',x,z,1.12,1.34,y+.24);
      boxC(R.wall, x, y + 0.095, z, 1.03, 0.19, 1.26, b.style.trim, 0.62, 0);
      boxC(R.metal,x,y+.21,z,1.12,.06,1.34,0x505962,1,0);
      for(const side of [-1,1]){
        boxC(R.metal,x+side*.458,y+.247,z,.036,.021,1.26,0x7d8785,1);
        boxC(R.metal,x+side*.32,y+.224,z-.644,.159,.072,.084,0x26383e,1);
        boxC(R.metal,x+side*.102,y+.271,z+.526,.023,.066,.028,0xc3b393,1);
      }
      boxC(R.metal,x,y+.303,z+.526,.225,.022,.028,0xc3b393,1);
    }
  }
  return {crown,groundCover,rockBed,addGardenRoof,addRoofAccess,locateAccess,addRoofVents,addWaterTankRoof};
}
