// 先排大地块，再排其间的条形绿地。分块绘制顺序不参与选型。
function gardenDesigns(lots){
  const spacing=plotSpacing(),designs=new Map();
  const parks=lots.filter(f=>f.kind==='pocketpark'||f.kind==='plaza'&&!f.forecourt&&!f.northWalk)
    .sort((a,b)=>b.area-a.area||a.seed-b.seed);
  for(const f of parks){
    const {x0,y0,w,h,seed}=f,S=Math.min(w,h),L=Math.max(w,h);
    const options=f.kind==='plaza'?
      (S>=6?['compass','avenue','diagonal','islands','square']:['avenue','diagonal','islands']):
      S>=8&&L>=10?['oval','diamond','cross','grove','bow','terrace']:
      S>=4?['grove','bow','terrace','walk']:['walk','bow','grove'];
    designs.set(f,spacing.choose({x0,z0:y0,w,d:h},options,seed>>>5));
  }
  return designs;
}

// 局部坐标沿长边排布。端点正对两端的开口，支路接到市集实测的入口。
function pocketPaths({L,S,f,entry},design){
  const x=L*.5,z=S*.5,flip=f.seed&8?1:-1;
  const width=Math.min(S*.46,design==='walk'?1.25:S>=8?1.72:1.42);
  const offset=flip*Math.min(S*.24,(S-width)*.36);
  const left=[0,z],right=[L,z],paths=[];
  const pad=Math.max(width*.5,Math.min(.08*L,1));
  if(design==='oval'||design==='diamond'){
    const a=[L*.16,z],b=[L*.84,z];
    for(const side of [-1,1]){
      const mid=z+side*S*.285;
      const arc=design==='diamond'?[[x,mid]]:
        Array.from({length:9},(_,i)=>{
          const angle=Math.PI*(i+1)/10;
          return [x-L*.34*Math.cos(angle),z+side*S*.285*Math.sin(angle)];
        });
      paths.push(side<0?[left,a,...arc,b,right]:[a,...arc,b]);
    }
  }else if(design==='cross'){
    const u=x+flip*L*.095;
    paths.push([left,right],[[u,0],[u,S]]);
  }else if(design==='terrace'){
    paths.push([left,[L*.19,z],[L*.19,z+offset],[L*.61,z+offset],[L*.61,z],[L,z]]);
  }else if(design==='walk'){
    paths.push([left,right]);
  }else{
    const points=[left,[pad,z]];
    for(let i=1;i<8;i++){
      const t=i/8;
      points.push([pad+(L-2*pad)*t,z+offset*Math.sin(t*Math.PI*(design==='bow'?1:2))]);
    }
    paths.push([...points,[L-pad,z],right]);
  }
  if(entry){
    const r=width*.5;
    const gate=entry.side?[CityMath.clamp(entry.u,r,L-r),entry.v<0?0:S]:
      [entry.u<0?0:L,CityMath.clamp(entry.v,r,S-r)];
    if(entry.side){
      const loop=design==='oval'||design==='diamond';
      const mid=loop?z+Math.sign(entry.v-z)*S*.285:
        design==='bow'||design==='terrace'?z+offset:z;
      paths.push([gate,[gate[0],mid],[x,mid]]);
    }else{
      const u=entry.u<0?pad:L-pad;
      paths.push([gate,[u,gate[1]],[u,z]]);
    }
  }
  return {paths,width,flip};
}

// 在转折点求两侧石边的交点。相邻石板共用同一截面，窄弯不再用圆片补洞。
function pathSections(points,width){
  const sections=[];
  let prev;
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[u,v]=points[i],length=Math.hypot(u-x,v-z);
    if(length<.001)continue;
    const a=(z-v)/length,b=(u-x)/length;
    if(!prev)sections.push({x,z,dx:a,dz:b});
    else{
      const joint=sections.at(-1),dot=a*joint.dx+b*joint.dz;
      // 市集支路可能比路宽短，限制内角缩进，避免两端截面反向交叉。
      const turn=(joint.dx*b-joint.dz*a)/Math.max(.01,1+dot);
      const limit=Math.min(1,Math.min(prev,length)*.94/width);
      const scale=Math.abs(turn)>limit?limit/Math.abs(turn):1;
      const dx=joint.dx-turn*joint.dz;
      joint.dz=(joint.dz+turn*joint.dx)*scale;
      joint.dx=dx*scale;
    }
    sections.push({x:u,z:v,dx:a,dz:b});
    prev=length;
  }
  return sections;
}

function parkPocketGardens(designs,plan,kit,paving,fixtures,batch,perimeter){
  const {Y_PATH,WX,WZ,freeRect,fits,roomFor}=plan;
  const {C,PAL}=kit;
  const {grassBase,discL}=paving;
  const {treeAt,shrubAt,flowersAt,parkLampAt,benchAt}=fixtures;
  return function specPocketPark(){
    const {L,S,f,entry,shore,noPave}=batch.plot;
    const design=designs.get(f),{paths,width,flip}=pocketPaths(batch.plot,design);
    const x=L*.5,z=S*.5,loop=design==='oval'||design==='diamond';
    const stone=kit.finish(design==='diamond'||design==='terrace'?'#a87d60':
      shore||design==='bow'?'#ac9876':design==='grove'?'#879488':'#a19b8d','stone');
    const edge=kit.finish('#6d6353','stone');
    grassBase(PAL.grassA);
    // 对只有边缘过渡的深色草地补一层明暗变化，不登记为硬铺装。
    if(!batch.plot.arcade&&!f.northQuay&&batch.plot.zone!=='commercial'){
      const tone=C(f.seed&32?PAL.grassA:PAL.grassB);
      const point=(u,v)=>[WX(u,v),WZ(u,v)];
      const alpha=(u,v)=>.18+.34*kit.hash2(WX(u,v),WZ(u,v));
      for(let u=0;u<L;u+=3)for(let v=0;v<S;v+=3){
        const a=Math.min(L,u+3),b=Math.min(S,v+3);
        if(!freeRect(u,v,a,b,noPave||null))continue;
        kit.flatQuad(batch.paint,point(u,v),point(a,v),point(a,b),point(u,b),Y_PATH-.002,tone,
          alpha(u,v),alpha(a,v),alpha(a,b),alpha(u,b));
      }
    }
    // 基层在下，石板之间留出 3 厘米接缝。所有相连支路的面层都高于路缘。
    const inner=width-Math.min(.24,width*.19);
    for(const pts of paths){
      const rows=pathSections(pts,width);
      for(let i=1;i<rows.length;i++){
        const a=rows[i-1],b=rows[i],length=Math.hypot(b.x-a.x,b.z-a.z);
        const n=Math.max(1,Math.round(length/(design==='walk'?.74:1.18)));
        function point(t,r){
          const x=a.x+(b.x-a.x)*t+r*(a.dx+(b.dx-a.dx)*t);
          const z=a.z+(b.z-a.z)*t+r*(a.dz+(b.dz-a.dz)*t);
          const u=CityMath.clamp(x,0,L),v=CityMath.clamp(z,0,S);
          return [WX(u,v),WZ(u,v)];
        }
        function slab(t0,t1,r,y,c){
          kit.flatQuad(batch.detail.mark,point(t0,r),point(t1,r),point(t1,-r),point(t0,-r),y,c);
        }
        slab(0,1,width/2,Y_PATH,edge);
        const seam=Math.min(.1,.015/length);
        for(let k=0;k<n;k++){
          const tone=.92+.14*kit.hash2(f.x0+i,f.y0+k);
          slab(k/n+seam,(k+1)/n-seam,inner/2,Y_PATH+.003,kit.shade(stone,tone));
        }
      }
    }
    if(design==='cross'){
      const u=x+flip*L*.095,r=Math.min(S*.24,3.1);
      discL(u,z,r,Y_PATH+.007,edge,null,24);
      discL(u,z,r*.81,Y_PATH+.009,stone,null,24);
      stoneCourse(plan,kit,batch,u,z,r*.83,r*.98,Y_PATH+.009,C('#cab38f'),24);
      kit.ringFlat(batch.detail.mark,WX(u,z),WZ(u,z),r*.62,r*.65,Y_PATH+.011,kit.shade(stone,.59),24);
    }
    // 按每段路的实际宽度留空。市集支路、环路内侧也参与避让。
    function clear(u,v,r){
      if(!freeRect(u-r,v-r,u+r,v+r,noPave||null))return false;
      if(design==='cross'&&Math.hypot(u-x-flip*L*.095,v-z)<Math.min(S*.24,3.1)+r)return false;
      for(const pts of paths)for(let i=1;i<pts.length;i++){
        const [a,b]=pts[i-1],du=pts[i][0]-a,dv=pts[i][1]-b;
        const t=CityMath.clamp(((u-a)*du+(v-b)*dv)/(du*du+dv*dv||1),0,1);
        if(Math.hypot(u-a-t*du,v-b-t*dv)<width*.5+r)return false;
      }
      return true;
    }
    const fence=!entry&&!f.northQuay&&L>=6&&S>=4&&(design==='grove'||design==='diamond');
    if(fence)perimeter('fence',.8,{side:3,other:1,w:width+.42});
    // 优先排成行的树和面向草坪的长椅，再用地块种子补足空位。
    let trees=0;
    const target=Math.max(1,Math.min(8,Math.round(L*S/37)));
    function tree(u,v,size,kind){
      if(trees>=target||!clear(u,v,.55)||!treeAt(u,v,size,kind))return;
      trees++;
      discL(u,v,.51,Y_PATH+.001,C(PAL.soilC),null,11);
      discL(u,v,.39,Y_PATH+.003,C(PAL.soil),null,11);
    }
    if(loop&&!entry){
      if(design==='diamond')tree(x,z,1.34,1);
      else for(const s of [-1,1])tree(x+s*L*.11,z,1.1,3);
    }
    if(design==='walk'||design==='cross'||design==='terrace'){
      const n=Math.max(1,Math.floor(L/3.5));
      for(let j=0;j<n;j++)for(const s of [-1,1]){
        const u=(j+.5)*L/n;
        if(S<6&&s!==(j%2?flip:-flip))continue;
        tree(u,z+s*(z-.89),.94,design==='terrace'?3:0);
      }
    }
    for(const s of [-1,1]){
      const v=s<0?.97:S-.97;
      const u=x+flip*s*L*.19;
      if(S>=4&&clear(u,v,.96))benchAt(u,v,s<0?0:Math.PI);
      const lamp=s<0?1.12:L-1.12;
      if(clear(lamp,v,.31))parkLampAt(lamp,v);
    }
    if(S<=3&&L>=4){
      for(let i=1;i<L;i+=2){
        const v=paths[0].length===2?z:paths[0][Math.round(i/L*(paths[0].length-1))][1];
        const side=v>z?.25:S-.25;
        if(clear(i,side,.2))flowersAt(i-.25,side-.09,i+.25,side+.09,4);
      }
    }
    const rand=batch.random;
    for(let i=0;i<target*6&&trees<target;i++){
      const u=1+rand()*(L-2),v=1+rand()*(S-2);
      tree(u,v,.86+rand()*.32,design==='grove'?3:rand()<.3?1:0);
    }
    for(let i=0;i<Math.min(12,Math.ceil(L*S/23));i++){
      const u=.76+rand()*(L-1.52),v=.76+rand()*(S-1.52);
      if(!clear(u,v,.65))continue;
      if(i%3===0){
        discL(u,v,.6,Y_PATH+.002,C(PAL.leafC),null,10);
        flowersAt(u-.4,v-.4,u+.4,v+.4,7);
      }else shrubAt(u,v,.78+rand()*.27,i%2?PAL.hedgeB:PAL.leafWarm);
    }
    // 沿两侧草坪错开放置花带。逐丛检查整条步道、灯、树和座椅，不占用地块随机序列。
    if(S>=4&&L>=6){
      const bloom=C(['#e9876e','#aa8bc1','#edb744','#e587a5'][(f.seed>>>9)&3]);
      const count=Math.min(10,Math.floor(L*.55)),span=.43*(count-1);
      for(const side of [-1,1]){
        const start=side*flip>0?.85:L-.85-span;
        for(const v of [side<0?.72:S-.72,side<0?1.72:S-1.72]){
          let run=0,planted=false;
          for(let i=0;i<=count;i++){
            const u=start+.43*i;
            if(i<count&&clear(u,v,.48)&&fits(u,v,.96,.96,.38)&&roomFor(WX(u,v),WZ(u,v),.48)){
              run++;continue;
            }
            if(run>=3){fixtures.flowerDrift(u-run*.43,v,run,f.seed%83+side,bloom);planted=true;}
            run=0;
          }
          if(planted)break;
        }
      }
    }
  };
}

// 径向切分的条石和树篦共用圆心，块间留缝露出底石。
function stoneCourse(plan,kit,batch,u,v,r0,r1,y,col,n){
  const x=plan.WX(u,v),z=plan.WZ(u,v),step=TAU/n;
  const gap=Math.min(.12,.019/r1);
  for(let i=0;i<n;i++){
    kit.ringFlat(batch.detail.mark,x,z,r0,r1,y,kit.shade(col,[.9,1,.96,1.05][i%4]),
      1,i*step+gap,(i+1)*step-gap);
  }
}

// 错缝排石，首尾用半块找齐。透明基层仍由 paintRect 负责登记可行走面。
function plazaPavers(plan,kit,paving,batch,color){
  const {L,S,f,noPave}=batch.plot;
  const {topL}=paving;
  const {freeRect,Y_PATH}=plan;
  const edge=.24,n=Math.max(2,Math.round((L-2*edge)/1.66)),m=Math.max(2,Math.round((S-2*edge)/.95));
  const w=(L-2*edge)/n,d=(S-2*edge)/m;
  const base=kit.finish(color,'stone'),tones=[.92,1.04,1,.97,1.08].map(k=>kit.shade(base,k));
  const y=Y_PATH-.001;
  for(let j=0;j<m;j++){
    const v=edge+j*d;
    for(let i=0;i<n+(j%2);i++){
      const u=edge+(i-(j%2)*.5)*w;
      const a=Math.max(edge,u)+.016,b=Math.min(L-edge,u+w)-.016;
      if(!freeRect(a,v,b,v+d,noPave||null))continue;
      topL(a,v+.016,b,v+d-.016,y,tones[Math.floor(kit.hash2(i+f.x0,j+f.y0)*5)]);
    }
  }
  if(S<3)return;
  function border(a,b,c,d){
    if(freeRect(a,b,c,d,noPave||null))topL(a,b,c,d,y,rim);
  }
  const rim=kit.shade(base,.59);
  for(const a of [.05,S-edge])border(.05,a,L-.05,a+edge-.05);
  for(const a of [.05,L-edge])border(a,edge,a+edge-.05,S-edge);
}

function plazaGrate(u,v,plan,kit,paving,batch){
  const {WX,WZ,Y_PATH}=plan;
  const y=Y_PATH+.013,x=WX(u,v),z=WZ(u,v);
  const rim=kit.C('#c2ad8f'),steel=kit.finish('#647471','metal');
  paving.discL(u,v,.76,y,kit.C('#403c34'),null,16);
  stoneCourse(plan,kit,batch,u,v,.572,.754,y+.003,rim,16);
  kit.ringFlat(batch.detail.mark,x,z,.49,.547,y+.003,steel,16);
  kit.ringFlat(batch.detail.mark,x,z,.24,.279,y+.003,steel,16);
  for(let i=0;i<12;i++){
    const a=i*TAU/12,c=Math.cos(a),s=Math.sin(a);
    paving.lineL(u+c*.26,v+s*.26,u+c*.51,v+s*.51,.039,steel,y+.004);
  }
}

// 硬铺小广场按图案布置树池和座椅。中心留作通行，沿用街具占位和限高检查。
function streetPlaza(design,plan,kit,paving,fixtures,batch){
  const {L,S,f,grove,accent}=batch.plot;
  const {C,PAL,ringFlat}=kit;
  const {Y_PATH,WX,WZ,fits}=plan;
  const {paintRect,discL,lineL,topL}=paving;
  const {treeAt,benchAt,lampAt,kioskAt,binAt}=fixtures;
  const cu=L/2,cv=S/2,side=(f.seed&16)?1:-1;
  const sand=C('#cbb393'),jade=C('#45645f'),clay=C('#995f4d');
  const base=design==='avenue'?'#857a69':design==='diagonal'?'#728080':'#887f72';
  paintRect(0,0,L,S,C('#534f47'),.9);
  plazaPavers(plan,kit,paving,batch,base);
  const pits=[];
  const y=Y_PATH+.003;
  if(design==='compass'){
    const r=S*.36,x=WX(cu,cv),z=WZ(cu,cv);
    discL(cu,cv,r,y,jade,null,32);
    stoneCourse(plan,kit,batch,cu,cv,r*.87,r*.984,y+.002,sand,32);
    ringFlat(batch.detail.mark,x,z,r*.798,r*.817,y+.002,sand,32);
    // 两色石片拼成八向风玫瑰，短针用暖红石。
    if(!plan.apronCircle(x,z,r*.78))for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      const point=(t,k)=>[x+Math.cos(t)*r*k,y+.004,z+Math.sin(t)*r*k];
      const tip=point(a,i%2?.53:.77),center=point(a,0);
      kit.tri(batch.detail.mark,center,point(a+Math.PI/8,.206),tip,i%2?clay:sand);
      kit.tri(batch.detail.mark,center,tip,point(a-Math.PI/8,.206),i%2?sand:C('#a58560'));
    }
    discL(cu,cv,r*.112,y+.006,jade,null,16);
    discL(cu,cv,r*.074,y+.008,sand,null,16);
    for(const s of [-1,1])pits.push([cu+s*(cu-1.55),cv+s*side*(cv-1.55)]);
  }else if(design==='islands'){
    const r=Math.min(L*.19,S*.29);
    for(const s of [-1,1]){
      const u=cu+s*L*.24,v=cv+s*side*S*.13;
      discL(u,v,r,y,s<0?jade:clay,null,24);
      stoneCourse(plan,kit,batch,u,v,r*.825,r*.965,y+.003,sand,24);
      ringFlat(batch.detail.mark,WX(u,v),WZ(u,v),r*.71,r*.742,y+.003,sand,24);
      if(r>1.35)stoneCourse(plan,kit,batch,u,v,.8,r*.67,y+.003,kit.shade(C(base),1.2),16);
      pits.push([u,v]);
    }
  }else if(design==='avenue'){
    for(const s of [-1,1]){
      const v=cv+s*S*.29;
      const band=Math.min(S*.076,.52);
      topL(.24,v-band,L-.24,v+band,y,jade);
      for(const sign of [-1,1]){
        const center=v+sign*band*.77;
        topL(.24,center-.04,L-.24,center+.04,y+.002,sand);
      }
      const blocks=Math.ceil(L/1.12),pitch=(L-.48)/blocks;
      for(let k=0;k<blocks;k++)
        topL(.26+k*pitch,v-band*.58,.22+(k+1)*pitch,v+band*.58,y+.002,k%2?sand:C('#ac9575'));
      const count=Math.max(1,Math.floor(L/4));
      for(let i=0;i<count;i++){
        const u=L*(i+.5)/count;
        if(S>=7||s===side)pits.push([u,v]);
      }
    }
  }else{
    // 平行的斜向石带在两端错开，树和坐凳分别落在两片三角形空地。
    for(const t of [-1,0,1]){
      const offset=t*S*.11;
      lineL(.44,cv+side*S*.27+offset,L-.44,cv-side*S*.27+offset,
        Math.min(.72,S*(t?.025:.11)),t?sand:clay,y);
    }
    for(const s of [-1,1])pits.push([cu+s*L*.28,cv+s*side*S*.25]);
  }
  if(!grove&&L>=10&&S>=6&&kioskAt(L-2.2,S-1.65,Math.PI,2.6,1.6,2.5,
    {col:PAL.hedgeB,a:accent,b:PAL.paveLight}))binAt(L-1.2,S-3.62);
  if(S>=4)for(const [u,v] of pits){
    if(!fits(u,v,1.54,1.54,.14)||!treeAt(u,v,1.04,design==='islands'?1:0))continue;
    plazaGrate(u,v,plan,kit,paving,batch);
  }
  for(const s of [-1,1]){
    if(S>=4&&L>=5)benchAt(cu+s*side*L*.1,cv+s*(cv-.86),s<0?0:Math.PI);
    if(S>=3)lampAt(cu+s*(cu-.78),cv-s*side*(cv-.78),S>=6?4.4:3.4);
  }
}
