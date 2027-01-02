// 楼板常驻外景，室内只装配当前楼层的家具、灯光和门梯。停车楼顶板收在连续檐口内。
function jinghuComplex(city,park,contacts,shell){
  const form=JinghuForm,{link}=JinghuSite,garage=city.getBuilding(JinghuSite.garage);
  const b=park?garage:city.getBuilding(JinghuSite.stadium);
  const colors={glass:'9edade',light:'ffda90',wood:'8e4f37',brass:'c88c46',gold:'d4994a',
    ink:'143946',porcelain:'fff9e9'};
  const kit=landmarkKit(b.name,'镜湖 · '+b.design,colors);
  const {T,box,mesh,sign,layer}=kit;
  const half=Math.PI/2,ink='143946',stone='e8dcc3',jade='205a5c',gold='d4994a';
  const {x0:L,y0:N,x1:xr,y1:zb}=garage,R=xr+1,S=zb+1;
  const garageDeck=.235;
  const rect=(l,t,r,s)=>[[l,t],[r,t],[r,s],[l,s]];
  const holes=building=>[building.core.stairs,building.core.elevator].map(({x,y,w,h})=>[x-w/2,y-h/2,x+w/2,y+h/2]);
  function slab(poly,y,gaps,depth=.245,c='d3d1c4'){
    const points=rows=>rows.map(([x,z])=>new T.Vector2(x-b.cx,b.cy-z));
    const shape=new T.Shape(points(poly));
    for(const g of gaps){
      const hole=new T.Path(points(rect(...g).reverse()));
      hole.closePath();shape.holes.push(hole);
    }
    const geo=new T.ExtrudeGeometry(shape,{bevelEnabled:false,depth}).rotateX(-half);
    mesh(geo,c,b.cx,y+.012-depth,b.cy);
  }
  if(park){
    for(let l=0;l<=4;l++){
      layer('p'+l);
      const y=l*3.2,soffit=3.2+.012-(l+1===link.level?link.deck:garageDeck);
      if(l!==link.level)slab(rect(L,N,R,S),y,l&&l<4?holes(b):[],garageDeck,l===4?ink:'bbbdb4');
      if(l===4)break;
      // 临街可直接望入上层。井道外护板常驻，南侧的梯级、层门及其碰撞仍由公用交通核装配。
      for(const [x,z,u,v] of holes(b)){
        for(const side of [x-.018,u+.018])box(stone,side,y+1.6,(z+v)/2,.036,3.2,v-z);
        box(stone,(x+u)/2,y+1.6,z-.018,u-x,3.2,.036);
        box(jade,(x+u)/2,y+2.825,v+.021,u-x,.75,.042);
      }
      // 三楼北侧是球场接驳口，西侧首层对准原停车楼的门扇。
      function face(x,z,len,yaw,gap=null){
        const c=Math.cos(yaw),s=Math.sin(yaw);
        const bar=(color,u,h,w,t,d)=>box(color,x+u*c,y+h,z-u*s,w,t,d,yaw);
        for(const [a,e] of gap?[[0,gap[0]],[gap[1],len]]:[[0,len]]){
          const m=(a+e)/2,w=e-a,n=Math.ceil(w/2.7);
          const fin=l===3?new T.BoxGeometry(w/n,.107,.11):null;
          if(fin){
            const ids=fin.index.array,kept=[];
            for(let j=0;j<ids.length;j+=3)if(Math.abs(fin.attributes.normal.array[ids[j]*3])<.5)
              kept.push(ids[j],ids[j+1],ids[j+2]);
            fin.setIndex(kept);
          }
          bar(ink,m,.23,w,.44,.22);
          for(const h of [.62,.84,1.06])bar(h>1?gold:jade,m,h,w,.052,.09);
          for(let i=0;i<=n;i++){
            const u=a+i*w/n;
            bar(stone,u,1.59,.154,3.18,.247);
            bar(jade,u,.55,.217,1.1,.29);
            bar(ink,u,1.107,.205,.028,.277);
            bar(stone,u,1.141,.201,.039,.268);
            if(l===3&&i<n){
              // Louver ends are buried inside both piers.
              for(let j=0;j<9;j++)mesh(fin,'578181',x+(u+w/n*.5)*c,y+1.24+j*.16,z-(u+w/n*.5)*s,yaw,0,.32);
            }
            if(l<2){
              bar(ink,u,2.568,.284,.197,.294);
              bar(gold,u,2.458,.289,.035,.303);
              if(i<n){
                const q=w/n;
                // Pair of knee braces between the concrete pier and edge beam.
                for(const side of [-1,1]){
                  const u0=u+q*(side>0?0:1),u1=u0+.474*side;
                  kit.beam(jade,[x+u0*c,y+2.199,z-u0*s],[x+u1*c,y+2.714,z-u1*s],.091);
                }
                if(i%2===0){
                  bar(ink,u+q*.5,2.628,1.089,.095,.204);
                  bar('ffda90',u+q*.5,2.573,.965,.023,.155);
                }
              }
            }
          }
        }
        bar(jade,len/2,2.94,len,.49,.27);
        bar(gold,len/2,2.71,len,.055,.31);
        bar('ffda90',len/2,2.79,len-.16,.038,.303);
      }
      face(L,N,R-L,0,l===link.level?[link.x0-L,link.x1-L]:null);face(L,S,R-L,0);
      face(L,N,S-N,-half,!l?[9,10]:null);face(R,N,S-N,-half);
      if(l<3){
        for(const [z,d] of [[455.5,4.6],[468.85,4.75]])for(let i=0;i<=5;i++){
          if(z<460&&i>4)continue;
          box('fff9e9',641+3*i,y+.022,z+d*.5,.056,.018,d);
        }
        for(const x of [645.5,649.5,653.5]){
          box('ffda90',x,y+soffit-.11,465,.19,.05,3);
          box(stone,x,y+soffit-.044,465,.235,.082,3.09);
        }
        if(l===link.level){
          const x=(link.x0+link.x1)/2;
          box(gold,x,y+.019,link.z+5.5,.12,.012,11);
          for(const z of [457,463])for(const s of [-1,1])
            box(gold,x+s*.29,y+.021,z,.109,.012,.81,s*.77);
        }
      }
    }
    // 西门卷帘盒顶为 2.56，灯头比外墙突出 .377。牌面和下沿均让出门盒。
    box(ink,639.73,2.87,464.5,.266,.51,3.92);
    box(gold,639.728,2.614,464.5,.27,.032,3.95);
    sign('P   镜湖足球场',639.584,2.87,464.5,3.72,.454,-half);
    box(ink,640.16,2.773,464.5,.096,.376,3.92);
    sign('出口   ↑   环湖西路',640.22,2.773,464.5,3.72,.34,half);
    // Keep the one-metre rolling shutter and its travel unobstructed.
    // The dark enamel fascia turns down into a narrow light channel.
    box(jade,639.719,3.174,464.5,.756,.113,4.237);
    box(gold,639.348,3.121,464.5,.052,.048,4.273);
    box('ffda90',639.463,3.114,464.5,.104,.019,3.654);
    for(const side of [-1,1]){
      const z=464.5+side*.616;
      box(ink,639.826,1.27,z,.139,2.514,.196);
      box(gold,639.747,1.676,z,.024,1.643,.052);
      box(jade,639.785,.492,z,.227,.898,.238);
      for(let i=0;i<3;i++)box(gold,639.662,.234+.227*i,z,.024,.094,.221,0,0,side*.279);
      box(ink,639.737,1.524,z,.099,.306,.145);
      box('ffda90',639.68,1.599,z,.022,.07,.089);
      const edge=464.5+1.783*side;
      box(ink,639.799,2.508,edge,.351,.179,.287);
      kit.beam(gold,[639.8,2.487,edge],[639.438,3.14,edge],.066);
    }
    const mx=(link.x0+link.x1)/2,my=b.floors[link.level+1].y-garageDeck-.305;
    box(ink,mx,my,link.z,3.58,.614,.4);
    box(gold,mx,my-.303,link.z,3.58,.035,.416);
    sign('球场东厅   ↑   镜湖站',mx,my,link.z+.21,3.36,.53);
    sign('停车楼入口   P3',mx,my,link.z-.21,3.36,.53,Math.PI);
  }else{
    jinghuStadium(kit);
    jinghuEntryStairs(kit,b);
    for(const level of [0,1,2,3]){
      layer('floor'+level);
      const gaps=level?holes(b):[];
      for(const g of form.expressFlights)if(level>g.lower&&level<=g.upper)gaps.push(g.cut(level));
      if(level===link.stadiumLevel)gaps.push(...holes(garage),[645.34,435.29,648.66,445]);
      slab(level===link.stadiumLevel?form.outline:form.lower,b.floors[level].y,gaps,level===link.stadiumLevel?link.deck:.25,level===2?'b6c4bc':'e2daca');
    }
    // 西门交通核的外护板和顶棚常驻。南向门洞及踏步由共用楼梯、客梯装配。
    layer('westStand');
    const deck=b.floors.at(-1).y,h=form.coreHeight;
    for(const [x,z,r,s] of [form.stairs,form.lift]){
      const w=r-x,d=s-z;
      box(ink,(x+r)/2,deck+h+.055,(z+s)/2,w+.28,.128,d+.26);
      box(gold,(x+r)/2,deck+h-.035,(z+s)/2,w+.29,.057,d+.27);
      box(jade,(x+r)/2,deck+h*.5,z-.01,w,h,.052);
      for(const u of [x-.018,r+.018]){
        box(jade,u,deck+h*.5,(z+s)/2,.049,h,d);
        for(let j=0;j<d*5;j++)
          box(stone,u+(u>r?.04:-.04),deck+h*.55,z+.09+j*.2,.06,h*.78,.08);
      }
      if(x===form.lift[0])box(jade,(x+r)/2,deck+(h+2.46)*.5,s+.045,w,h-2.46,.09);
    }
    const [[west,north],[east],[,south]]=form.hall;
    for(const z of [north,south])contacts.cityPart((west+east)/2,z,east-west,.25,.13,5.74,0,false,shell);
    for(const x of [west,east]){
      let a=north;
      for(const [z,r] of [...form.streetDoors,[south,south]]){
        contacts.cityPart(x,(z+a)*.5,.25,z-a,.13,5.74,0,false,shell);a=r;
      }
    }
    // 比分控制箱在西侧检修位，避开客梯和楼梯的南向出入口。
    const [x,z]=form.world(-28.85,-.76);
    kit.part('control',[x,11.2,z],()=>{
      box(ink,x,11.75,z,.45,1.1,.51,form.angle);
      box('ffda90',x+.232,12.08,z,.026,.18,.34,form.angle);
      for(let i=0;i<3;i++)box(gold,x+.237,11.85,z-.12+i*.12,.066,.055,.055);
    });
  }
  kit.finish();
  return kit;
}
