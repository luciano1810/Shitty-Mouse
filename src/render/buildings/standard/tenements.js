function streetTenements(city,kit,shells,roads,fixtures,doorSpec){
  const {pt,box,segment,solid,panel,finishSheet,mode}=kit;
  const addressPlates=[];
  const paint=['#cfb695','#bfa28b','#caa78d','#9eadac','#abc2b8','#c7b893','#d4c7af','#b29e90'];
  const marketCovers=[];
  const streetShop=b=>b?.district==='commercial' ? b.infill||b.marketShop : b?.fringe&&b.marketShop;
  // u 沿店面，v 从地块线向街道。挑檐按开间收放，转角两面的檐口不能互穿。
  function marketFront(b,x,z,ns,sign,w,d,door,face,lit){
    const front=d*.5+.05, half=w*.5+.05, limit=Math.min(2.7,b.path??2);
    const at=(u,v,y=0)=>ns?pt(x+u,y,z+sign*(front+v)):pt(x+sign*(front+v),y,z+u);
    const reach=half+front+4;
    const nearby=marketCovers.filter(q=>Math.abs(x-q.x)<reach+q.rx && Math.abs(z-q.z)<reach+q.rz);
    const stations=city.stations.filter(s=>s.shaft && Math.hypot(x-s.shaft.x,z-s.shaft.z)<reach+11);
    function blocked(u,v){
      const p=at(u,v,0), X=p.x,Z=p.z;
      const tile=X<0||Z<0?city.fringe.cell(X,Z):city._ground[Math.floor(Z)]?.[Math.floor(X)];
      if(roads.carriageAt(X,Z) || tile==='=' ||
         city.buildingAt(X,Z) || city.fillAt(X,Z) || city.stationApproachAt(X,Z) ||
         city.railBedAt(X,Z) || roads.overheadBlocked(X,Z,2.18,.94,.32) ||
         fixtures.roomFor(X,Z,.32)===false)return true;
      for(const s of stations){
        const q=city.entryLocal(s,X,Z);
        if(Math.abs(q.a)<2.02 && q.b> -1.85 && q.b<8.65)return true;
      }
      return false;
    }
    // 只有同向、齐平的相邻街铺才各自伸到缝中。超过两米的巷子保持露天。
    function seam(side){
      for(let gap=0;gap<=2;gap++){
        const p=at(side*(half+gap+.5),-.5), q=city.buildingAt(p.x,p.z);
        if(!q)continue;
        if(streetShop(q) && q.dir===b.dir && (ns?q.entrance.y===b.entrance.y:q.entrance.x===b.entrance.x))
          return gap*.5+.025;
        break;
      }
      return 0;
    }
    const left=seam(-1),right=seam(1);
    const seed=Math.abs(b.x0*13+b.y0*7);
    const trim=b.use==='restaurant'?'#a45240':['#367c72','#b56c4c','#517986','#b5894b','#52795e'][seed%5];
    const stone=['#e6d5b2','#d1dfd3','#efdbc5'][seed%3], iron='#374947';
    function cover(a,c){
      if(limit<.5)return;
      const u=(a+c)/2,l=c-a,cols=Math.ceil(l/.48),rows=Math.ceil(limit/.36);
      let depth=0;
      // 门前 path 只描述入口中线。按实际弯道、站口和街具逐排核对整个檐面。
      scan:for(let j=0;j<=rows;j++){
        const v=limit*j/rows;
        // 同排檐口允许共边，垂直或相向的挑檐则按实际矩形截短。
        const p=at(u,v/2),rx=(ns?l:v)/2,rz=(ns?v:l)/2;
        for(const q of nearby)if(Math.abs(p.x-q.x)<q.rx+rx-.001 && Math.abs(p.z-q.z)<q.rz+rz-.001)break scan;
        for(let k=0;k<=cols;k++)if(blocked(a+l*k/cols,.16+v))break scan;
        depth=v;
      }
      if(depth<.5)return;
      const p=at(u,depth/2);
      marketCovers.push({x:p.x,z:p.z,rx:(ns?l:depth)/2,rz:(ns?depth:l)/2});
      const lip=front+depth;
      face(u,front+depth/2-.045,2.95,l,depth+.09,.16,stone);
      face(u,lip-.077,2.796,l,.152,.235,trim);
      face(u,lip-.032,2.95,l,.089,.065,stone,false,true);
      face(u,lip-.086,2.658,l,.157,.044,iron,false,true);
      // 回挑托架只接墙与檐底，最低点高于门楣。街面没有另加柱脚或碰撞。
      for(const side of [-1,1]){
        const k=Math.max(-half+.2,Math.min(half-.2,u+side*(l*.5-.17)));
        segment(at(k,-.045,2.53),at(k,Math.min(.78,depth-.16),2.88),.105,.098,iron,false,true);
      }
    }
    const opening=1.55, edge=half-.025;
    cover(door-opening,door+opening);
    for(const side of [-1,1]){
      const start=door+side*opening, span=edge-side*start;
      if(span<.45)continue;
      const count=Math.max(1,Math.round(span/3.05)),step=span/count;
      for(let j=0;j<count;j++){
        const a=start+side*j*step, end=a+side*step;
        const c=end+(j===count-1?side*(side<0?left:right):0);
        cover(Math.min(a,c),Math.max(a,c));
        // 侧窗、横楣与卷闸导轨全部贴墙，三米入口保留到原有门洞。
        const u=(a+end)/2, pane=step-.24;
        face(u,front-.012,1.398,pane,.074,1.89,lit?'#68574a':'#253f47');
        face(u,front+.036,2.136,pane-.06,.035,.28,lit?'#d0ad77':'#608485',false,true);
        face(u,front+.044,1.401,.052,.056,1.86,stone,false,true);
        face(u,front+.049,1.957,pane,.044,.073,iron,false,true);
        for(const s of [-1,1])face(u+s*(pane/2+.043),front+.008,1.42,.086,.119,2.05,iron,false,true);
        face(u,front+.04,2.394,step-.08,.157,.172,trim,false,true);
        face(u,front+.032,.475,step-.09,.178,.097,stone,false,true);
      }
    }
    face(0,front,2.567,w,.15,.11,stone,false,true);
    if(b.floorCount>1)face(0,front,b.height-.31,w,.157,.112,stone,false,true);
    addStaticDoor(b,door,front-.01,face,true);
  }
  function addStaticDoor(b,door,v,face,isMarket){
    const ds=doorSpec(b);
    const fCol=ds.frame;
    const lCol=ds.leaf;
    const aCol=ds.accent;
    const gCol=ds.glass;
    const lamp=ds.lamp;
    const style=ds.style;
    // 门框侧柱与顶灯留在 CITYBREACH 门洞裁切区外；门扇细节留在中央洞口内。
    for(const s of [-1,1])face(door+s*(isMarket?.919:.87),v+(isMarket?-.022:.04),1.22,isMarket?.098:.088,isMarket?.057:.15,2.44,fCol,false,true);
    face(door,v+(isMarket?.09:.11),2.48,1.76,.25,.063,lamp,true,true);
    if(style==='shutter_roll'){
      face(door,v+.05,2.46,1.66,.18,.20,fCol,false,true);
      face(door,v-.01,1.16,1.44,.04,2.24,lCol,false,true);
      for(let sy=.24;sy<2.18;sy+=.24)face(door,v+.015,sy,1.40,.025,.05,fCol,false,true);
      face(door,v+.02,0.10,1.44,.05,.10,aCol,false,true);
    }else if(style==='industrial_steel'){
      face(door,v-.01,1.16,1.38,.05,2.24,lCol,false,true);
      face(door,v+.02,1.68,.38,.03,.34,gCol,true,true);
      face(door,v+.02,.24,1.28,.03,.13,aCol,false,true);
      face(door,v+.03,1.02,.88,.04,.05,'#cfd6dc',false,true);
    }else if(style==='wood_home'){
      face(door,v-.01,1.16,1.38,.05,2.24,lCol,false,true);
      face(door,v+.018,.58,.86,.03,.70,fCol,false,true);
      face(door,v+.02,1.70,.48,.03,.40,gCol,true,true);
      face(door,v+.03,1.02,.08,.06,.08,aCol,false,true);
    }else if(style==='apt_security'){
      face(door,v-.01,1.16,1.42,.05,2.24,lCol,false,true);
      face(door,v+.018,1.32,.52,.03,1.48,gCol,true,true);
      face(door,v+.025,1.08,.045,.05,.52,aCol,false,true);
      face(door,v+.02,.18,1.34,.03,.22,aCol,false,true);
    }else if(style==='qilou_lattice'){
      face(door,v-.01,1.16,1.48,.05,2.24,lCol,false,true);
      face(door,v+.015,1.52,1.26,.03,1.30,gCol,true,true);
      for(const u of [-.42,0,.42])face(door+u,v+.028,1.52,.04,.03,1.34,fCol,false,true);
      for(const y of [.92,1.32,1.72,2.12])face(door,v+.028,y,1.36,.03,.04,fCol,false,true);
      for(const s of [-1,1])face(door+s*.10,v+.03,1.04,.05,.04,.22,aCol,false,true);
    }else if(style==='cafe_french'||style==='hotel_brass'){
      face(door,v-.01,1.42,1.44,.04,1.62,gCol,true,true);
      face(door,v+.005,.38,1.48,.05,.68,lCol,false,true);
      face(door,v+.02,1.16,.05,.04,2.24,fCol,false,true);
      for(const y of [.74,1.38,1.98])face(door,v+.02,y,1.44,.04,.045,lCol,false,true);
      for(const s of [-1,1])face(door+s*.10,v+.03,1.06,.04,.05,.46,aCol,false,true);
    }else{
      face(door,v-.01,1.16,1.48,.04,2.24,gCol,true,true);
      face(door,v+.02,1.16,.05,.04,2.24,fCol,false,true);
      for(const s of [-1,1])face(door+s*.10,v+.03,1.08,.04,.05,.52,aCol,false,true);
    }
  }
  function tenement(b,i){
    const shell=mode.shell=[];
    shells.register(b.id,shell);
    const h=b.height, x=(b.x0+b.x1+1)/2,z=(b.y0+b.y1+1)/2;
    const glass=b.district==='downtown'||b.district==='sail-city';
    const dock=b.kind==='warehouse',oldRim=Math.hypot(Math.max(0,b.x0-99),Math.max(0,b.y0-94))<27;
    const red=b.district==='cape-village'||(b.district==='oldtown'||oldRim)&&i%4!==1;
    const ns=b.dir==='N'||b.dir==='S',sign=b.dir==='N'||b.dir==='W'?-1:1;
    const w=(ns?b.w:b.d)-.10,d=(ns?b.d:b.w)-.10;
    const face=(u,v,y,l,t,height,c,lit=false,near=false)=>{
      if(ns)box(x+u,y,z+v*sign,l,height,t,c,lit,near);
      else box(x+v*sign,y,z+u,t,height,l,c,lit,near);
    };
    const wall=glass?['#728899','#647e90','#8c949a','#839897'][i%4]:dock?'#809098':paint[Math.abs(i*7+Math.floor(x))%paint.length];
    const roof=red?'#a25940':glass?'#536671':dock?'#657987':'#918d80';
    // 入户凹廊按真实门洞对齐。整栋的镜头遮挡体从门楣起算，底层两翼由街面网格挡住。
    const door=(ns?b.entrance.x+.5-x:b.entrance.y+.5-z), jamb=.87;
    solid(x,z,b.w,h-2.44,b.d,2.44);
    face(0,0,(h+2.44)/2,w,d,h-2.44,wall);
    face(0,-.49,1.22,w,d-.98,2.44,wall);
    face(door,d*.5-.966,1.21,1.76,.04,2.42,'#192d34');
    face(door,d*.5-.50,.035,1.74,1.01,.07,'#867862');
    const wings=[[-w/2,door-jamb],[door+jamb,w/2]];
    for(const [a,b] of wings){
      const u=(a+b)/2;
      face(u,d*.5-.49,1.22,b-a,.98,2.44,wall);
      face(u,d*.5,.24,b-a,.12,.4,'#4d5559');
    }
    face(0,0,h-.12,w+.13,d+.15,.21,'#616570');
    face(0,0,h+.14,w+.08,d+.08,.28,roof);
    face(0,0,h+.23,w-.35,d-.35,.18,red?'#bd7756':'#626969');
    if(red){
      // 双坡瓦顶
      const roofSide=(a,b)=>segment(a,b,w+.10,.19,'#af6045');
      const at=(v,y)=>ns?pt(x,y,z+v):pt(x+v,y,z);
      for(const k of [-1,1]) roofSide(at(k*(d/2+.10),h+.24),at(0,h+1.08));
      face(0,0,h+1.17,w+.22,.25,.19,'#813b2f');
    }
    RoofFixtures.house(b,red,dock,ns,sign,w,d,(x,y,z,l,h,t,c)=>box(x,y,z,l,h,t,c,false,true));
    for(const side of [-1,1]){
      const v=side*(d*.5+.075);
      for(let j=0;j<b.floorCount;j++){
        const y=j*3.2+1.74;
        const lit=((i*13+j*5+(side+1)*2)%11)<4;
        if(j===0 && side===1) {
          if(b.address){
            const y=streetShop(b)?2.69:2.86;
            const p=ns?pt(x+door,y,z+sign*(v+.1)):pt(x+sign*(v+.1),y,z+door);
            addressPlates.push({text:b.address,p,dx:ns?0:sign,dz:ns?sign:0,shell});
          }
          if(streetShop(b)){
            marketFront(b,x,z,ns,sign,w,d,door,face,lit);
            continue;
          }
          const stripe=dock?'#d9aa50':glass?['#e8af6a','#39afaa','#c8504e','#b19ad6'][i%4]:
            ['#cb674d','#488e83','#dfb673','#d47d5f'][i%4];
          for(const [a,b] of wings){
            const u=(a+b)/2;
            face(u,v,1.42,(b-a)*.89,.095,1.89,dock?'#46515a':glass?'#466476':'#243c48');
            if(glass || lit){
              face(u,v+.06,2.08,(b-a)*.81,.038,.105,'#ffe2ab',true,true);
              face(u,v+.062,1.17,(b-a)*.78,.044,.51,glass?'#dfa070':'#c08e66',true,true);
              face(u,v+.101,1.42,.067,.053,1.89,'#313d43',false,true);
            }
          }
          face(0,v,2.76,w*.99,.8,.21,stripe);
          face(0,v+.38,2.63,w*.99,.10,.115,stripe,glass,true);
          addStaticDoor(b,door,v-.04,face,false);
        }else{
          const panes=w>=6?3:2, spacing=w*.87/panes;
          for(let k=0;k<panes;k++){
            const bright=(lit && (i+j+k)%4!==0) || (i*7+j+3*k)%13===1;
            const x=(k-(panes-1)/2)*spacing;
            face(x,v,y,spacing*(glass ? .94 : .78),.09,glass?1.94:1.36,bright?(glass?'#89b8d2':'#ddaa70'):'#172939',bright);
            if(bright)face(x,v+side*.062,y+.36,spacing*.78,.043,.16,'#3d3934',false,true);
          }
          face(0,v,y-.9,w*.93,.26,.13,wall,false,true);
          face(0,v+side*.064,y,.14,.08,2.08,wall,false,true);
          if(w>4.2) for(const f of [-1,1])face(f*w*.24,v+side*.064,y,.11,.08,2.08,wall,false,true);
        }
      }
    }
    for(const k of [-1,1])for(let j=1;j<b.floorCount;j++){
      for(const row of [-1,1]){
        const lit=(i+j*7+k+row)%5===1;
        face(k*(w*.5+.065),d*.207*row,1.69+j*3.2,.085,d*.254,1.38,lit?'#ce9559':'#223342',lit);
      }
    }
    mode.shell=null;
  }
  city.fringe.lots.forEach(tenement);
  city.infill.forEach(tenement);
  // 住宅单独紧排到一张图集，单面朝街，背面从室内不可见。
  finishSheet();
  for(const a of addressPlates)panel(a.text,'',a.p,a.dx,a.dz,1.04,.29,'#184947','#fff7de',a.shell);
  finishSheet();
}
