function marinaInterior({contacts,destroyed,ferry,garden,market}){
  const {avenue, basin, clipRect, edges, entryWell, form, hearth, inOffice, inside, levels, metal, palette, setback, shopBays, span} = TIDE_MARINA_LAYOUT;
  const blue=0xb2dce9;
  const warm=0xffe4b4;
  const timber=0x815b43;
  const brass=0xc69b66;
  function floorColor(p,x,z,finish){
    if(p.level>=levels&&!inOffice(p.level,x+.5,z+.5))return finish==='.'?0xb78f68:0xb4b3a9;
    if(finish==='r')return (x+z)%2?0x667781:0x63757d;
    if(finish==='.')return (x+z)%2?0xc89b6c:0xc1976e;
    if(Math.abs(x-avenue)<=2)return 0xe3d9c3;
    return (x+z)%2?0xcfc8b9:0xd2cbbb;
  }
  function face(p,dst,poly,y,color,up,surface){
    const col=new THREE.Color(color).convertSRGBToLinear();
    function vertex(v){
      dst.pos.push(p.x0+v[0],y,p.y0+v[1]);
      dst.nor.push(0,up?1:-1,0);
      dst.col.push(col.r,col.g,col.b);
      dst.uv.push(surface||0,0);
    }
    for(let i=2;i<poly.length;i++){
      vertex(poly[0]);vertex(poly[up?i:i-1]);vertex(poly[up?i-1:i]);
    }
  }
  function sideFaces(p,dst,poly,low,high,color,surface){
    const col=new THREE.Color(color).convertSRGBToLinear();
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length];
      const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
      if(len<1e-6)continue;
      const nx=dz/len,nz=-dx/len;
      function vertex(pt,y){
        dst.pos.push(p.x0+pt[0],y,p.y0+pt[1]);
        dst.nor.push(nx,0,nz);
        dst.col.push(col.r,col.g,col.b);
        dst.uv.push(surface||0,0);
      }
      vertex(a,low);vertex(a,high);vertex(b,low);
      vertex(b,low);vertex(a,high);vertex(b,high);
    }
  }
  function trimTile(p,b,x,z,color){
    const cut=clipRect(edges(form(p.level),setback(p.level)),x,z,x+1,z+1);
    if(!cut)return false;
    if(cut.length){
      face(p,b.b.floor,cut,p.surfaceY,color,true);
      b.tris+=cut.length-2;
    }
    return true;
  }

  function local(p,batch){
    return (c,x,y,z,w,h,d,fin,ry,rx,rz)=>
      batch.box(c,w,h,d,p.x0+x,y,p.y0+z,fin,ry,rx,rz);
  }
  // 同一组碰撞与破坏记录拥有整件设施，包括表面的小屏、读卡器和金属支架。
  // 用本次入场复制的房间对象，避免把已拆除的设备从模板重新画回去。
  function transitFixtures(p,batch){
    const box=local(p,batch),navy=0x213f51,teal=0x185356,shell=0xe8decb;
    for(const o of p.objs){
      if(!o.fixture||!o.marinaService||o.broken)continue;
      const x=o.x-p.x0+o.w/2,z=o.y-p.y0+o.h/2;
      const part=(c,u,y,v,w,h,d,mat,rx)=>box(c,x+u,p.surfaceY+y,z+v,w,h,d,mat,0,rx);
      const trim=(c,u,y,v,w,h,d,mat,rx=0)=>batch.add(FORM3.bevel(w,h,d,.007),c,mat,
        p.x0+x+u,p.surfaceY+y,p.y0+z+v,rx,0,0,1,1,1,true);
      o.fragments=[];
      batch.collider=o;
      contacts.resetParts(o);
      try{
        if(o.marinaService==='wait'){
          // 联排座沿整根横梁固定，中央一席用黄铜扶手标出优先座。
          part(metal,0,.303,.05,3.78,.095,.115,'metal');
          for(const u of [-1.48,1.48]){
            part(metal,u,.16,.05,.105,.312,.115,'metal');
            part(metal,u,.032,.025,.194,.061,.68,'metal');
          }
          for(let i=0;i<o.seats;i++){
            const u=(i-2)*.756,c=i===2?0x96683a:i%2?navy:teal;
            part(c,u,.419,-.038,.697,.123,.522,'cloth');
            part(c,u,.683,.239,.697,.518,.119,'cloth',.164);
            const piping=i===2?0xffcc85:0x82b4a9;
            trim(piping,u,.424,-.297,.579,.012,.014,'cloth');
            trim(c,u,.219,.051,.097,.193,.082,'metal');
            for(const s of [-1,1]){
              trim(piping,u+s*.24,.694,.181,.011,.365,.012,'cloth',.164);
              trim(metal,u+s*.248,.483,.202,.039,.202,.062,'metal',.164);
            }
            if(i===2){
              trim(shell,u,.767,.188,.165,.15,.022,'plastic',.164);
              trim(navy,u,.768,.175,.11,.033,.014,'plastic',.164);
              trim(navy,u,.768,.174,.033,.11,.015,'plastic',.164);
            }
            part(i===2?brass:0x789594,u,.919,.278,.668,.047,.12,'metal',.164);
          }
          for(const u of [-1.89,-.378,.378,1.89]){
            part(metal,u,.478,.114,.041,.319,.055,'metal');
            part(Math.abs(u)<1?brass:metal,u,.635,-.035,.065,.055,.394,'metal');
          }
        }else if(o.stationKiosk){
          const line=o.railCode==='A'?0x7056a6:0xa24039;
          part(metal,0,.081,0,.869,.162,.673,'metal');
          part(navy,0,.891,0,.844,1.49,.571,'gloss');
          part(shell,0,1.422,.265,.786,.824,.099,'gloss');
          part(0x14242c,0,1.473,.321,.665,.501,.042,'gloss');
          part(0x8ac3cc,0,1.471,.347,.603,.437,.014,'emit');
          part(line,0,1.589,.357,.602,.034,.011,'gloss');
          for(let i=0;i<3;i++)part(0x1b4956,-.164+i*.157,1.363,.356,.107,.084,.012,'gloss');
          part(line,0,1.854,0,.844,.108,.571,'gloss');
          part(metal,0,1.017,.324,.811,.088,.24,'metal');
          part(0x14242c,.225,1.091,.338,.196,.113,.153,'gloss');
          part(0x8ae1af,.225,1.1,.417,.147,.023,.011,'emit');
          part(0x0c242b,-.095,.793,.288,.461,.126,.052,'gloss');
          part(brass,-.095,.724,.342,.48,.033,.145,'metal');
          trim(shell,-.095,.771,.348,.268,.009,.102,'matte',-.086);
          for(let i=0;i<5;i++)trim(line,-.19+i*.031,.778,.366,.016,.007,.025,'matte',-.086);
          for(let i=0;i<3;i++)trim(navy,-.236,1.514-i*.029,.359,.074+i*.059,.011,.012,'plastic');
        }else{
          const tint=o.marinaService==='ticket'?teal:navy;
          part(metal,0,.084,0,2.75,.168,.683,'metal');
          part(tint,0,.505,0,2.894,.817,.74,'gloss');
          part(brass,0,.816,-.388,2.914,.064,.047,'metal');
          part(shell,0,.954,0,2.984,.097,.93,'stone');
          for(let i=0;i<7;i++)part(timber,-1.34+i*.109,.466,-.382,.071,.56,.052,'wood');
          // 值机屏朝向柜员，面向旅客的是验票提示和读卡器。
          part(metal,.67,1.132,.069,.081,.281,.105,'metal');
          part(metal,.67,1.381,.037,.724,.418,.067,'metal');
          part(0x92c5ce,.67,1.38,.076,.653,.349,.017,'emit');
          part(0x152f34,.67,1.38,-.005,.582,.232,.022,'gloss');
          part(0xacdeb9,.67,1.38,-.022,.414,.056,.015,'emit');
          part(metal,-.392,1.076,-.215,.295,.147,.281,'metal');
          part(0xb6e5ce,-.392,1.152,-.215,.225,.012,.194,'emit');
          part(shell,-1.038,1.115,.112,.407,.224,.342,'gloss');
          part(metal,-1.038,1.23,.112,.269,.021,.055,'metal');
        }
      }finally{batch.collider=null;}
      contacts.room(p).object(o);
    }
  }
  function rail(p,batch,well,y){
    const {x,y:z,w,h}=well,box=local(p,batch);
    for(const side of [-1,1])for(const vertical of [false,true]){
      if(!vertical&&side===-1&&well===entryWell)continue;
      const n=vertical?h:w,cx=x+w/2+(vertical?side*w/2:0),cz=z+h/2+(vertical?0:side*h/2);
      function bar(c,u,v,len,dh,d,mat){
        box(c,cx+(vertical?0:u),y+v,cz+(vertical?u:0),vertical?d:len,dh,vertical?len:d,mat);
      }
      bar(blue,0,.555,n,1.01,.052,'glass');
      bar(metal,0,.065,n,.105,.125,'metal');
      bar(brass,0,1.085,n,.069,.101,'metal');
      const count=Math.ceil(n/2);
      for(let i=0;i<count;i++)bar(metal,n*(i/count-.5),.561,.032,1.03,.08,'metal');
      bar(timber,0,-.117,n,.25,.095,'wood');
      bar(warm,0,-.205,n,.034,.109,'emit');
    }
  }
  function shell(p,batch){
    const bounds=edges(p.level,.025),verticalTrim=.065,detail=local(p,batch);
    const ceiling=p.storey-.23;
    for(const line of p.partitions){
      const {x,z,n,vertical:v,material,openings}=line;
      const axis=(v?x:z)+.5,base=v?z:x;
      const limit=span(bounds,v,axis,base,base+n,verticalTrim);
      if(!limit)continue;
      const box=(c,u,y,len,h,d,fin)=>batch.box(c,v?d:len,h,v?len:d,
        p.x0+(v?axis:u),y,p.y0+(v?u:axis),fin);
      for(let i=0;i<n;i++){
        const a=Math.max(base+i,limit[0]),b=Math.min(base+i+1,limit[1]);
        if(b-a<.004||openings.some(([s,w])=>i>=s&&i<s+w))continue;
        const tx=p.x0+x+(v?0:i),tz=p.y0+z+(v?i:0),u=(a+b)/2,w=b-a;
        if(p.grid[tz-p.y0][tx-p.x0]!=='#')continue;
        batch.partition=PartIndex.recordPanel(p,tx,tz,false);
        if(material==='stone'){
          box(p.work?0xccc8bd:0xe1d6c3,u,ceiling/2,w,ceiling,.118,'plaster');
          box(0x6a6159,u,.078,w,.14,.131,'stone');
        }else{
          const top=material==='shop'?2.23:2.4;
          batch.glass(p.x0+(v?axis:u),(top+.111)/2,p.y0+(v?u:axis),w,top-.111,.048,blue,v);
          box(metal,u,.065,w,.126,.123,'metal');
          box(p.work?0x4d656e:0x473c35,u,(top+ceiling)/2,w,ceiling-top,.118,'metal');
          if(i%2===0||i===n-1)box(metal,a+.019,top/2,.038,top,.088,'metal');
          if(p.work)box(0xcddeeb,u,1.14,w,.024,.061,'glass');
          else batch.fitting('paneRail',p.x0+(v?axis:u),1.14,p.y0+(v?u:axis),w,v?Math.PI*.5:0);
        }
        market.partition(p,batch,detail,v,axis,u,w,material==='shop');
        batch.partition=null;
      }
      // 留足门净宽。门楣只占上方，侧收边在洞口之外。
      for(const [i,w] of openings){
        const a=base+i,b=a+w,top=material==='shop'?2.23:2.34;
        box(material==='stone'?0xe1d6c3:metal,(a+b)*.5,(top+ceiling)/2,
          w,ceiling-top,.134,material==='stone'?'plaster':'metal');
        for(const u of [a-.031,b+.031])box(brass,u,top/2,.061,top,.142,'metal');
      }
    }
    if(p.level===1||p.level===2)rail(p,batch,hearth,0);
    if(p.level===1)rail(p,batch,entryWell,0);
  }

  // 双层门厅与中庭开洞贯穿板厚。真实天花的相机遮挡也沿弧边裁切，
  // 这样走到退台角部看海，不会被矩形包围盒提前推回室内。
  function slab(p,batch,level,verticalOpenings){
    const y=(level-p.level)*p.storey,active=level===p.level+1;
    const low=y-.23,high=y+(level?.008:.015),h=high-low;
    const {x0,y0}=p,bounds=edges(form(Math.min(level,4)),setback(level));
    const holes=level?verticalOpenings(p,level<p.storeys):[];
    const cut=({x,y,w,h})=>holes.push([x0+x,y0+y,x0+x+w,y0+y+h]);
    if(level===1)cut(entryWell);
    if(level===1||level===2)cut(hearth);
    const tone=p.work?0xd8dcdb:0xddd6c5;
    slabPanels3(x0,y0,x0+p.w,y0+p.h,holes,(left,top,right,bottom)=>{
      const l=left-x0,t=top-y0,r=right-x0,b=bottom-y0;
      const poly=clipRect(bounds,l,t,r,b);
      if(!poly){
        batch.box(tone,r-l,h,b-t,x0+(r+l)/2,(high+low)/2,y0+(b+t)/2,'plaster');
        if(active)p.slabs.push(slabBox3(left,top,right,bottom,p.floorY+low,p.floorY+high));
        return;
      }
      if(!poly.length)return;
      const surface=SURFACE3.codes.plaster;
      face(p,batch.b.rough,poly,low,tone,false,surface);
      face(p,batch.b.rough,poly,high,tone,true,surface);
      sideFaces(p,batch.b.rough,poly,low,high,tone,surface);
      batch.tris+=2*(poly.length-2)+2*poly.length;
      if(active)for(let a=t;a<b;a+=1){
        const end=Math.min(a+1,b),u=span(bounds,false,(a+end)/2,l,r);
        if(u)p.slabs.push(slabBox3(x0+u[0],y0+a,x0+u[1],y0+end,p.floorY+low,p.floorY+high));
      }
    });
  }
  function shopTrims(p,b,l,y,distant){
    const box=local(p,b);
    let n=0;
    for(const [side,units] of shopBays(l).entries()){
      const sign=side?-1:1,z=side?29.5:9.5;
      for(const [left,right] of units){
        const w=right-left,cx=left+w/2,ink=palette[(n+l*2)%palette.length];
        n++;
        market.frontage(box,l,n-1,left,right,z,sign,y,ink,distant);
        // 隔层仍沿原铺位分隔，只保留从中庭可见的门楣、橱窗和台面。
        box(ink,cx,y+2.568,z+sign*.128,w,.637,.218,'gloss');
        box(brass,cx,y+2.847,z+sign*.222,w,.043,.074,'metal');
        box(warm,cx,y+2.231,z+sign*.203,w,.036,.1,'emit');
        if(distant){
          const door=w>=14?5:3,span=(w-door)*.5;
          for(const k of [-1,1]){
            const x=cx+k*(door+span)/2;
            box(blue,x,y+1.153,z,span,2.125,.045,'glass');
            box(metal,x,y+.434,z-sign*.982,span-.3,.802,.61,'gloss');
            box(k===1?0x967250:ink,x,y+1.066,z-sign*.99,span*.65,.43,.45);
          }
          box(warm,cx,y+2.539,z+sign*.24,2.49,.093,.012,'emit');
        }else{
          for(const k of [-1,1]){
            const x=cx+k*(w-.72)/2;
            for(let i=0;i<4;i++)box(timber,x-k*.123*i,y+2.568,z+sign*.252,
              .073,.582,.06,'wood');
          }
        }
      }
    }
  }
  // 船帆群用成对曲线分片，避免把大块不透明吊顶挡在挑空中央。
  // 所有吊索和灯面合入同一批。最低点仍在首层公共空间之上。
  function sails(p,b,y){
    const top=y-.246,box=local(p,b);
    const strips=18;
    for(let i=0;i<5;i++){
      const t=(i-2)*.43,cx=49.5+Math.sin(t)*4.15,cz=19.5+Math.cos(t*2.2)*1.55;
      const mid=top-1.87-i*.75;
      function at(k){
        const u=k/strips,v=u-.5;
        return [cx+v*1.52,mid+1.1*v+.63*(.25-v*v)*2.6,cz+v*3.05];
      }
      for(let j=0;j<strips;j++){
        const [x,h,z]=at(j),[x1,h1,z1]=at(j+1);
        const w=.105+1.17*Math.sin(Math.PI*(j+.5)/strips);
        const edge=Math.hypot(x1-x,z1-z),length=Math.hypot(edge,h1-h);
        const yaw=Math.atan2(x1-x,z1-z),pitch=-Math.atan2(h1-h,edge);
        const nx=(z1-z)/edge,nz=-(x1-x)/edge;
        const ox=(x+x1)/2,oy=(h+h1)/2,oz=(z+z1)/2;
        box(i%2?0xffe3ad:0xb8dfdd,ox,oy,oz,w,.026,length+.009,'emit',yaw,pitch);
        for(const k of [-1,1])box(brass,ox+k*nx*w*.5,oy,oz+k*nz*w*.5,
          .051,.052,length+.043,'metal',yaw,pitch);
      }
      for(const j of [0,strips]){
        const [x,h,z]=at(j);
        b.cyl(brass,.015,top-h,p.x0+x,(top+h)/2,p.y0+z,'metal',6);
      }
    }
    for(let i=0;i<7;i++){
      box(timber,49.5,top-.023,15.04+i*1.48,12.96,.074,.118,'wood');
      box(warm,49.5,top-.067,15.04+i*1.48,12.55,.018,.054,'emit');
    }
  }
  function* atrium(p,group,owned,{Batch,finishBatch,mallFountain,verticalOpenings}){
    const g=new THREE.Group(),layers=[],slabs=[];
    g.name='ci3:marina-gallery';
    group.add(g);
    group.userData.gallery={group:g,levels:layers,slabs:slabs};
    for(let l=0;l<=levels;l++){
      if(l===p.level)continue;
      if(l!==p.level+1){
        const sb=new Batch();
        slab(p,sb,l,verticalOpenings);
        slabs[l]=finishBatch(sb,'ci3:marina-slab-'+l,owned);
        g.add(slabs[l]);
      }
      if(l<levels){
        const b=new Batch(),y=(l-p.level)*p.storey;
        shopTrims(p,b,l,y,true);
        if(l)rail(p,b,hearth,y);
        if(l===1)rail(p,b,entryWell,y);
        layers[l]=finishBatch(b,'ci3:marina-near-'+l,owned);
        g.add(layers[l]);
      }
      yield;
    }
    const b=new Batch();
    if(!destroyed(p.buildingId+':pool')){
      const pool=p.objs.find(o=>o.fixture&&o.kind==='fountain');
      if(pool){
        pool.fragments=[];b.collider=pool;
        contacts.resetParts(pool);
      }
      mallFountain({atrium:{w:basin.w+2,h:basin.h}},p.x0+basin.x+basin.w/2,
        p.y0+basin.y+basin.h/2,-p.floorY,g,b,owned);
      if(pool){
        b.collider=null;
        contacts.room(p).object(pool);
      }
    }
    sails(p,b,(levels-p.level)*p.storey);
    yield;
    market.gallery(p,b,local(p,b));
    g.add(finishBatch(b,'ci3:marina-sails',owned));
    yield;
  }

  function ceiling(p,b,emit){
    const draw=b&&local(p,b);
    function box(c,x,y,z,w,h,d,finish){
      if(draw)draw(c,x,y,z,w,h,d,finish);
      if(emit&&finish==='emit')emit(x,y-h/2,z,w,d,d===.049?.48:.92);
    }
    const top=p.storey-.23,officeFloor=!!p.work;
    const core=(x,z)=>x>21&&x<32&&z>=7&&z<=13.5;
    function panel(x,z,w,d,c){
      if(emit)return emit(x,top-.022,z,w,d,w>d?1.32:.79);
      b.plane(metal,w+.09,d+.095,p.x0+x,top-.01,p.y0+z,Math.PI/2,0,'metal');
      b.plane(c,w,d,p.x0+x,top-.022,p.y0+z,Math.PI/2,0,'emit');
    }
    if(officeFloor){
      // 会议室与工区使用条形吊顶，连廊留出单独的灯槽。
      for(const z of [7.7,11.6,14.05,22.4,26.1,29.7]){
        for(let x=11.5;x<59;x+=4.3){
          if(core(x,z)||!inOffice(p.level,x-1.2,z,.42)||!inOffice(p.level,x+1.2,z,.42))continue;
          panel(x,z,2.18,.324,0xf6f5eb);
        }
      }
      for(const z of [16.28,19.71]){
        box(timber,34.5,top-.061,z,51.65,.115,.204,'wood');
        box(warm,34.5,top-.124,z,51.55,.015,.08,'emit');
      }
      // 局部木格栅强调接待厅，立面方向朝电梯厅。
      for(let x=32.08;x<34.9;x+=.245)
        box(timber,x,top-.089,10.5,.117,.168,5.1,'wood');
      return;
    }
    for(const g of p.gates){
      const v=g.face===1?1:-1,width=g.right-g.left,cx=g.left+width/2;
      for(const offset of [-.27,.27]){
        const x=cx+width*offset;
        panel(x,g.front+.5-v*2.29,1.44,.153,warm);
        const z=g.front+.5-v*5.89;
        if(inside(p.level,x-1,z,.32)&&inside(p.level,x+1,z,.32))
          panel(x,z,1.44,.153,0xffefd1);
      }
    }
    for(const z of [11.36,27.6]){
      for(const [a,c] of [[.38,21.5],[31.55,41.9],[42.1,74.62]]){
        const length=c-a;
        box(timber,(a+c)/2,top-.044,z,length,.082,.51,'wood');
        for(const side of [-1,1])
          box(warm,(a+c)/2,top-.093,z+side*.154,length,.014,.049,'emit');
      }
      if(z>20)panel(26.4,z,8.72,.15,warm);
    }
    for(const x of [3.5,9.6,15.5,20.3,26.8,32.2,37.5,59.4,65.5,71.7]){
      for(const z of [15.22,19.5,23.74])panel(x,z,2.23,.247,0xffe6bf);
    }
    for(const x of [24,29.6])panel(x,4.5,2.51,.412,0xf7f5ec);
    // 北门的二层通高处没有一楼吊顶，灯带放在上方整块的板底。
    for(const x of [34.66,40.34]){
      for(const z of [4.97,34.02])box(warm,x,top-.025,z,.074,.048,9.78,'emit');
    }
    for(const x of [35.92,37.5,39.08]){
      if(p.level)panel(x,4.81,.18,8.36,0xffecd0);
      panel(x,34.18,.18,8.36,0xffecd0);
    }
    if(!p.level){
      // 横向木肋随临海弧窗缩短，灯带照亮排椅与寄存通道。给船期屏单留一跨。
      for(const [z,end] of [[29.45,72.8],[31.94,72.8],[34.88,70],[37.42,60.5]]){
        const span=end-41.6,cx=(41.6+end)/2;
        for(const s of [-1,1])box(timber,cx,top-.073,z+s*.158,span,.137,.116,'wood');
        box(warm,cx,top-.047,z,span-.08,.075,.062,'emit');
      }
    }else if(p.level===2){
      for(const x of [41.8,43.36,44.92])panel(x,5.02,.164,8.24,0xe5f8ff);
    }
  }

  function paving(p,b){
    const y=p.surfaceY+.0025,box=local(p,b);
    function strip(c,x,z,w,d,h=y,finish='metal'){
      b.plane(c,w,d,p.x0+x,h,p.y0+z,-Math.PI/2,0,finish);
    }
    if(p.atrium){
      for(const a of [-1,1]){
        // 通往站厅与码头的铜线沿门厅两侧贯通，中间不布置家具。
        for(const k of [2.67,2.8])strip(brass,37.5+a*k,19.5,.033,38.86);
        strip(brass,49.5,19.5+a*5.92,13.86,.053);
        strip(brass,49.5+a*6.9,19.5,.053,11.79);
      }
      for(const g of p.gates){
        const cx=g.cx+.5,z=g.front+.5+g.face*.183;
        strip(metal,cx,z,g.door-.057,.28);
        strip(brass,cx,z,g.door-.059,.049,y+.002);
      }
      for(const e of p.entrances){
        if(e.inside)continue;
        const sign=e.side==='N'?1:-1,cz=sign===1?1.065:p.h-1.065;
        strip(0x435558,37.5,cz,4.05,1.63,y,'rubber');
        for(let i=-5;i<=5;i++)strip(0x687478,37.5,cz+i*.135,4.01,.023,y+.002);
        for(const k of [-1,1])strip(brass,37.5+k*2.02,cz,.025,1.61,y+.002);
      }
      const z0=15.24;
      strip(0x876840,28.9,z0,11.45,.092);
      for(const x of [23.5,29.5]){
        strip(0x876840,x,14.48,.088,1.43,y+.001);
        for(const k of [-1,1])box(brass,x+k*.15,y+.003,13.85,.436,.002,.07,'metal',-k*.74);
      }
      if(p.level===0||p.level===2){
        // 北翼的四条嵌线在相同的横坐标续接，轨道标色导向电梯，绿色指向登船口。
        // 全部是贴地饰面，避免在主通道生成额外踏面或碰撞。
        const red=0xa24039,violet=0x7056a6,green=0x208472;
        const run=p.level===2?15.24:37.08;
        strip(0xb98650,37.5,run/2,.118,run,y+.001);
        for(const [dx,c] of [[-.32,red],[-.19,violet],[.22,green]]){
          const end=c===green&&!p.level?run:15.24+dx;
          strip(c,37.5+dx,end/2,.048,end,y+.002);
          if(c!==green||p.level===2){
            const length=37.5+dx-23.5;
            strip(c,23.5+length/2,15.24+dx,length,.048,y+.0023);
          }
        }
        for(const z of p.level===2?[1.7,6.5,11.3]:[1.7,6.5,11.3,19.2,24,28.8,33.6]){
          for(const d of [-1,1]){
            box(metal,38.26+d*.11,y+.003,z-.115,.074,.002,.318,'metal',-d*.763);
            box(metal,36.66+d*.11,y+.003,z+.115,.074,.002,.318,'metal',d*.763);
          }
        }
        if(!p.level){
          strip(green,44.91,27.72,14.38,.073,y+.002);
          for(const x of [44.5,49.5]){
            strip(green,x,28.64,.073,1.84,y+.002);
            strip(0xbe8b42,x,29.61,2.58,.089,y+.003);
          }
        }
      }
    }else{
      for(const z of [16.34,19.69])strip(brass,34.53,z,51.43,.042);
      if(p.terrace){
        for(const x of [8.09,60.91])strip(brass,x,18.5,.125,2.957);
        for(const z of [5.09,32.91])strip(brass,37.5,z,2.957,.125);
        for(const z of [15.7,21.34])strip(0x62594e,67.9,z,13.47,.046);
        for(const x of [34.63,40.37])strip(0x62594e,x,35.96,.05,5.74);
      }
    }
  }

  const dirTexCache=new Map();
  // 每层只生成一张中文字牌贴图。面板和悬杆进入普通材质合批，文字共用一个网格。
  function directory(p,group,batch,owned,makeCanvas){
    const list=p.directory.concat([
      {x:33.79,z:14.79,nx:1,nz:0,title:'电梯　·　楼梯　↑',sub:'LIFTS   /   STAIRS',
        color:0x25475b,width:2.865,y:2.445},
      {x:23.5,z:13.103,nx:0,nz:1,title:(p.level+1)+'F　帆影汇',sub:'MARINA   /   LIFTS',
        color:0x21494a,width:2.41,y:2.684,height:.429}
    ]);
    const box=local(p,batch),slotW=1024,slotH=128,effW=1018,effH=124;
    const width=slotW*2,height=Math.ceil(list.length/2)*slotH;
    const positions=[],uv=[],index=[];
    let map=dirTexCache.get(p.level);
    let g=null;
    if(!map){
      const canvas=makeCanvas(width,height);
      g=canvas.getContext('2d');
      if(!g)return;
      g.textAlign='center';g.textBaseline='middle';
      map=new THREE.CanvasTexture(canvas);
      map.encoding=THREE.sRGBEncoding;map.anisotropy=4;
      dirTexCache.set(p.level,map);
    }
    for(const [i,item] of list.entries()){
      const {x,z,nx,nz,title,sub,color,width:w,y,height:h=.575}=item;
      const u=i%2*slotW,v=Math.floor(i/2)*slotH;
      if(g){
        // 按实际牌面宽高比预缩放横轴，避免不同宽度的路牌共用定宽贴图时字体被拉扁。
        const ratio=w/h,sx=(effW/effH)/ratio,halfW=ratio*effH*.5;
        const textMax=Math.max(120,halfW*2-56);
        g.save();
        g.beginPath();g.rect(u,v,slotW,slotH);g.clip();
        g.fillStyle='#'+color.toString(16).padStart(6,'0');
        g.fillRect(u,v,slotW,slotH);
        g.translate(u+slotW*.5,v+slotH*.5);
        g.scale(sx,1);
        g.fillStyle='#e1b97b';
        g.fillRect(-halfW+14,-53,4,106);g.fillRect(halfW-18,-53,4,106);
        g.fillStyle='#fff3d3';
        g.font='bold 51px "PingFang SC","Microsoft YaHei",sans-serif';
        g.fillText(title,0,-20,textMax);
        g.fillStyle='#f2d2a0';
        g.font='500 25px "PingFang SC",sans-serif';
        g.fillText(sub,0,32,textMax);
        g.restore();
      }
      const start=positions.length/3;
      for(const b of [-1,1])for(const a of [-1,1]){
        positions.push(p.x0+x+a*nz*w*.5,y+b*h*.5,p.y0+z-a*nx*w*.5);
        uv.push((u+slotW*.5+a*effW*.5)/width,1-(v+slotH*.5-b*effH*.5)/height);
      }
      index.push(start,start+1,start+2,start+1,start+3,start+2);
      const bx=x-nx*.038,bz=z-nz*.038;
      box(metal,bx,y,bz,nx?.066:w+.05,h+.038,nx?w+.05:.066,'metal');
      const top=p.storey-.23,length=top-(y+h/2);
      for(const k of [-1,1])box(brass,bx+nz*k*w*.32,top-length*.5,bz-nx*k*w*.32,
        .026,length,.026,'metal');
    }
    const mat=new THREE.MeshBasicMaterial({map,toneMapped:false}),geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(index);
    const mesh=new THREE.Mesh(geo,mat);
    mesh.name='ci3:marina-directory';group.add(mesh);
    owned.mats.push(mat);owned.geos.push(geo);
  }

  function* fitOut(p,group,batch,owned,helpers){
    // 本层天花板统一并入本层主体网格，爬梯切换目标层简模时不会透视消失。
    slab(p,batch,p.level+1,helpers.verticalOpenings);
    if(p.atrium){
      yield* atrium(p,group,owned,helpers);
      shopTrims(p,batch,p.level,0,false);
      yield;
    }
    ceiling(p,batch);
    paving(p,batch);
    if(p.level===0||p.level===2){
      transitFixtures(p,batch);
      ferry.attach(group,p);
    }
    if(p.level===3)garden.attach(p);
    yield;
    directory(p,group,batch,owned,helpers.makeCanvas);
  }
  // Group adjacent panels and linear strips. Upper offices are set back
  // from the terrace, and the north light well spans two storeys.
  function lighting(p,put){
    ceiling(p,null,(x,y,z,w,d,power)=>{
      put(x,z,y-.055,5.6,power,null,null,false,w>=d?w:0,d>w?d:0);
    });
    if(p.work){
      if(p.terrace)for(const o of p.objs){
        // Garden posts, cafe parasols and planters carry their own luminaires.
        const h={light:2.37,cafe:2.70,bar:2.02,tree:.42,seat:.42}[o.gardenRole];
        if(!h)continue;
        const x=o.x-p.x0+o.w/2,z=o.y-p.y0+o.h/2;
        if(h<1&&(x<8||x>60||z<33))continue;
        if(o.gardenRole==='bar'){
          for(const offset of [-1.884,0,1.884])put(x+offset,z+.392,h,4.2,.38,null,o,true);
        }else put(x,z+(o.gardenRole==='seat'?.25:0),h,h<1?3.2:5.6,h<1?.18:.62,null,o,true);
      }
    }
  }
  return {shell,fitOut,floorColor,trimTile,lighting};
}
