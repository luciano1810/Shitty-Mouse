// Shop coordinates are measured from the centre of the tenancy. +v faces
// the atrium. The same transform places the equipment, fittings and solids.
const BAY_INTERIORS=(()=>{
  const {x:ox,z:oz}=newBayFrame,pi=Math.PI;
  const {store,bays}=newBayShops;
  const oak=0x8b5c3f,ash=0xcca87b,milk=0xefe8d9,brass=0xc49b60,metal=0x293c3b,lamp=0xffe3b8;
  function plant(k,x,y,z,size=1){
    k.cyl(x,y+.225*size,z,.23*size,.45*size,milk,'stone',0,0,1.22);
    k.cyl(x,y+.451*size,z,.251*size,.021,0x534338);
    for(let j=0;j<6;j++){
      const a=j*1.047;
      k.ellipse(x+.14*size*Math.sin(a),y+(.7+.07*(j%3))*size,z+.14*size*Math.cos(a),
        .23*size,.65*size,.16*size,[0x57815b,0x82a55a,0x326757][j%3],'stone',a,.42);
    }
  }
  function racks(k,u,y,v,w,seed,type){
    const colors=[0xe6b755,0x9f4133,0xe7e0b9,0x538974,0x52748a,0xde8153];
    const n=type==='cover'?4:7;
    for(let j=0;j<3;j++){
      const h=y+.37*j;
      k.section('sill','x',u,h,v,w,.044,.33,ash,'wood');
      k.box(u,h,v+.158,w,.048,.025,brass);
      for(let a=0;a<n;a++){
        const x=u+w*((a+.5)/n-.5),idx=(a+j*3+seed)%6;
        const c=colors[idx],d=w/n*.83;
        if(type==='cover'){
          k.box(x,h+.164,v,d,.282,.063,c);
          k.box(x,h+.202,v+.034,d*.73,.028,.012,milk);
          k.cyl(x,h+.122,v+.04,.048,.012,metal,'stone',pi/2);
        }else if(type==='bakery'){
          k.ellipse(x,h+.108,v,d,.16,.193,idx%2?0xdfac61:0xb96f36);
        }else{
          const height=.211+.025*(idx%4);
          k.box(x,h+.025+height/2,v,d,height,.172,c);
          k.box(x,h+.15,v+.087,d*.81,.081,.009,milk);
          if(j===1)k.box(x,h+.038+height,v,d*.53,.03,.095,metal);
        }
      }
    }
  }
  // Sample dishes sit on two shallow illuminated trays in the restaurant
  // windows. The taller bottles and steamers get a full shelf to themselves.
  function menu(k,u,i,side,c){
    k.at(u,.627,4.34,0,()=>{
      const tray=(x,y,r,color=milk)=>k.cyl(x,y+.019,0,r,.038,color,'ceramic');
      const fruit=(x,y,r,color)=>k.ellipse(x,y,0,r,r*.86,r,color,'matte');
      for(const j of [0,1]){
        const y=.047+j*.529;
        k.box(0,y-.024,0,1.625,.048,.457,oak,'wood');
        k.box(0,y-.019,.236,1.61,.043,.024,brass,'metal');
        if(j)k.box(0,y-.061,.173,1.54,.017,.052,lamp,'emit');
        for(let a=-1;a<=1;a++){
          const x=.497*a,n=(a+3+j+(side>0?1:0))%3;
          if(i===0){
            tray(x,y,.192);
            const color=[0xc76761,0x754535,0x86a778][n];
            for(let t=0;t<4;t++)k.cyl(x,y+.061+t*.044,0,.137,.044,t%2?milk:color,'matte');
            fruit(x,y+.259,.107,0xb74238);
          }else if(i===1){
            if(a)BAY_CONCOURSE.cup(k,x,y,0);
            else{
              k.ellipse(0,y+.157,0,.336,.299,.29,j?milk:c,'ceramic');
              k.cyl(0,y+.287,0,.105,.039,brass,'metal');
              k.cyl(0,y+.329,0,.037,.061,c,'gloss');
              k.beam([.098,y+.121,0],[.248,y+.246,0],.043,j?milk:c,'ceramic');
              k.piece(new THREE.TorusGeometry(.097,.018,5,12),TIDE_KIT.frame(-.154,y+.18,0),brass,'metal');
            }
          }else if(i===2){
            tray(x,y,.207);
            if(j){
              k.cyl(x,y+.115,0,.115,.155,n===1?milk:c,'ceramic',0,0,1.53);
              k.cyl(x,y+.197,0,.158,.029,0xe3a64d,'gloss');
            }else{
              k.ellipse(x,y+.114,0,.284,.169,.216,0xffedc4,'matte');
              k.ellipse(x-.045,y+.161,.042,.202,.095,.187,0xbb6334,'matte');
            }
            for(let t=-1;t<=1;t++)k.ellipse(x+.064*t,y+.214,.04,.078,.082,.128,
              [0x538343,0xc04f36,0x91a556][t+1],'matte',t*.6);
          }else if(i===3){
            k.cyl(x,y+.113,0,.119,.205,n?metal:milk,'ceramic',0,0,1.6);
            k.cyl(x,y+.218,0,.192,.021,brass,'metal');
            k.cyl(x,y+.23,0,.169,.014,0xcc8535,'gloss');
            k.ellipse(x,y+.245,0,.122,.032,.099,milk,'ceramic');
            for(const s of [-1,1])k.beam([x-.112,y+.237,.034*s],[x+.153,y+.392,.034*s],.012,ash,'wood');
          }else if(i===4){
            for(let t=0;t<2;t++){
              k.cyl(x,y+.057+t*.101,0,.181,.097,ash,'wood');
              k.cyl(x,y+.096+t*.101,0,.186,.021,oak,'wood');
            }
            for(let t=-1;t<=1;t++)k.ellipse(x+t*.096,y+.253,t?.02:-.066,.128,.143,.114,n?milk:0xdba34a,'matte');
          }else{
            for(const s of [-1,1]){
              const v=x+.091*s;
              k.cyl(v,y+.154,0,.071,.306,[0xe29436,0xb84c44,0x82ac5e][(n+s+1)%3],'gloss',0,0,1.1);
              k.cyl(v,y+.313,0,.079,.026,milk,'matte');
              k.cyl(v,y+.362,0,.012,.106,c,'matte',0,s*.17);
              k.cyl(v,y+.16,.074,.041,.016,milk,'matte',pi/2);
            }
          }
        }
      }
      k.sign(0,1.148,-.171,1.36,.197,store(2,i).style[1],'',0,'#293c3b','#ffe8ba',null);
    });
  }
  // Two recessed tracks per shop. The market uses four modular fittings
  // per track, with the same centre and a slightly deeper housing.
  function shopTracks(high,draw){
    for(const side of [-1,1])draw(side*1.94,high-.12,.2,7.38);
  }
  function fitShop(k,l,i,c,style,high,contact){
    k.box(0,.007,0,6.43,.014,8.93,l===1?0x81766c:0xb39170,'wood');
    for(const x of [-2.95,2.95])k.box(x,.016,0,.037,.006,8.8,brass,'metal');
    k.box(0,high/2,-4.45,6.6,high,.16,metal);
    k.box(0,high-.052,0,6.65,.1,9,milk);
    shopTracks(high,(x,y,z,d)=>k.box(x,y,z,.1,.036,d,lamp,'emit'));
    for(const side of [-1,1]){
      k.box(side*3.23,high/2,0,.14,high,9,0xe0d8c9,'matte');
      if(l===2){
        k.box(side*3.146,.486,0,.037,.97,8.91,oak,'wood');
        k.box(side*3.117,.976,0,.048,.032,8.91,brass,'metal');
        for(const v of [-2.81,-.54,1.73]){
          k.box(side*3.13,1.657,v,.056,1.109,1.517,brass,'metal');
          k.box(side*3.091,1.657,v,.038,1.04,1.451,c,'matte');
          k.cyl(side*3.058,1.687,v,.323,.042,ash,'metal',0,pi/2);
          for(let n=-2;n<=2;n++)k.box(side*3.028,1.63+n*.089,v+.029*n,.036,.026,.962-Math.abs(n)*.13,milk,'matte');
          k.box(side*3.072,2.216,v,.195,.055,1.625,oak,'wood');
          k.box(side*3.012,2.183,v,.039,.018,1.351,lamp,'emit');
        }
      }
      // Recessed retail displays flank the opening. Leave the centre clear
      // from the gallery to the usable machine near the rear counter.
      const u=side*2.29;
      k.box(u,1.05,4.04,1.75,2.1,.086,metal,'matte');
      k.box(u,.31,4.32,1.75,.61,.57,c,'matte');
      for(let q=-6;q<=6;q++)k.box(u+.123*q,.343,4.614,.055,.433,.035,oak,'wood');
      k.box(u,.592,4.34,1.72,.061,.64,brass,'metal');
      k.box(u,.1,4.613,1.75,.083,.036,metal);
      k.section('sill','x',u,1.989,4.35,1.75,.068,.49,oak,'wood');
      k.box(u,1.94,4.37,1.56,.026,.18,lamp,'emit');
      k.glass(u,1.28,4.59,1.61,1.304,0xb9d9d6);
      for(const a of [-.84,.84])k.box(u+a,1.11,4.34,.059,2.22,.59,oak);
      if(l===2)menu(k,u,i,side,c);
      else if(!l&&i===0){
        for(const a of [-.48,0,.48])plant(k,u+a,.61,4.32,.84);
      }else racks(k,u,.677,4.34,1.61,i+(side+1),style);
      if(l<2){
        k.box(side*1.48,.433,1,.86,.85,3.25,c);
        k.box(side*1.48,.89,1,.92,.068,3.3,ash);
        for(let a=-3;a<=3;a++){
          const f=(a+3+i)%3;
          const x=side*1.48,z=1+a*.396;
          if(!l&&i===0)plant(k,x,.929,z,.59+.102*f);
          else if(l===1||i===2){
            const h=.23+.051*f;
            k.box(x,.928+h/2,z,.365,h,.08,[milk,brass,c][f],'cloth');
            if(i<2&&l===1){
              k.cyl(x,1.052,z+.047,.107,.017,0x202123,'gloss',pi/2);
              k.cyl(x,1.052,z+.061,.035,.017,brass,'metal',pi/2);
            }else k.box(x,1.094,z+.047,.247,.027,.019,metal,'metal');
          }else if(i===1)BAY_CONCOURSE.cup(k,x,.935,z);
          else if(i===3){
            k.box(x,.952,z,.56,.046,.311,oak,'wood');
            for(const q of [-1,0,1])k.ellipse(x+.166*q,1.041,z,.145,.131,.247,f?0xd29a59:0xbc713e,'matte');
          }else{
            k.box(x,1.081,z,.46,.31,.28,[milk,brass,metal][f],'matte');
            k.box(x,1.167,z+.146,.33,.056,.016,c,'matte');
          }
        }
      }else{
        BAY_CONCOURSE.chair(k,side*1.12,1,-side*pi/2,c,contact);
      }
    }
    if(l===2){
      k.cyl(0,.42,1,.12,.84,metal);
      k.cyl(0,.066,1,.29,.081,brass,'metal');
      k.cyl(0,.837,1,.751,.036,brass,'metal');
      k.cyl(0,.879,1,.75,.062,ash,'wood');
      for(const a of [-.38,.38])BAY_CONCOURSE.cup(k,a,.91,1);
      contact(0,.42,1,.24,.84,.24,0,true);
      contact(0,.87,1,1.5,.095,1.5,0,true);
    }
    k.box(0,.53,-2.68,4.23,1.03,1.16,c);
    k.box(0,1.076,-2.68,4.31,.076,1.23,ash);
    for(const side of [-1,1]){
      racks(k,side*1.67,1.13,-3.93,1.91,i,style);
      k.box(side*1.6,1.29,-2.46,.59,.35,.071,metal);
      k.box(side*1.6,1.304,-2.417,.49,.23,.025,0x74c9b7,'emit');
    }
    for(const side of [-1,1])k.box(side*1.4,1.067,4.625,.043,2.13,.044,lamp,'emit');
    k.box(0,.012,4.16,2.65,.018,.6,metal);
    k.box(0,.025,4.411,2.62,.012,.043,brass);
  }

  // 湾角便利的橱窗、岛台和收银区沿原商铺坐标陈列。所有商品共用一批模型。
  function fitMarket(k,high){
    const set=new FixtureInstances();
    const place=(id,u,y,v,w=1,h=1,d=1,yaw=0)=>set.place(MarketModels.model(id),u,y,v,w,h,d,yaw,k.matrix);
    const rack=(u,y,v,length,depth,scale,seed)=>{
      stockRack((id,x,h,z,sx=1,sy=1,sz=1)=>place(id,u+x,y+h*scale,v+z,sx,sy*scale,sz),
        length,depth,1,seed,false);
    };
    for(let i=-1;i<=1;i++)for(let j=-1.5;j<2;j++){
      place('tile',i*6.43/3,0,j*8.93/4,6.43/6,1,8.93/8);
    }
    place('ceramic',0,0,-4.45);
    k.box(0,high-.052,0,6.65,.1,9,milk);
    shopTracks(high,(x,y,z)=>{
      for(let j=-1.5;j<2;j++)place('fixture',x,y-.02,z+j*1.85,1,1,1,-Math.sign(x)*pi*.5);
    });
    for(const s of [-1,1]){
      const turn=-s*pi*.5;
      place('ceramic',s*3.23,0,0,9/6.6,1,.875,turn);
      place('offer',s*3.135,1.69,1,1.28,1.28,1,turn);
      // 橱窗第一层货板仍在 0.677 m，玻璃和柱脚全部留在原来的壁龛内。
      const u=2.29*s;
      k.box(u,1.05,4.04,1.75,2.1,.086,0x156451);
      k.box(u,.237,4.32,1.75,.456,.57,0x156451);
      rack(u,.464,4.34,1.61,.494,.71,s+1);
      k.glass(u,1.053,4.599,1.72,2.09,0xb8d8df);
      for(const dx of [-.84,.84])k.box(u+dx,1.11,4.34,.059,2.22,.59,oak);
      for(const j of [-1,1])place('island',s*1.48,.014,1+j*.825,1,1,1,turn);
      const goods=['juice','soda','milk','peach','oats','sardine'];
      for(let a=-3;a<=3;a++)for(let b=-1;b<=1;b++){
        const id=goods[(a+2*b+s+6)%6];
        place(id,1.48*s+.21*b,.934,1+a*.396,1.22,1.22,1.22,turn);
      }
      rack(1.67*s,.014,-3.93,1.91,.36,1.32,s+3);
      place('till',1.6*s,1.115,-2.46,1.24,1,1);
    }
    place('checkout',0,.014,-2.68,4.31/2.88,1.115,1.23/.83);
    place('shopDoor',0,.014,4.55);
    place('welcome',0,.014,4.11);
    set.finish(k.root);
  }

  const shopHeight=l=>l===2?2.54:3.16;
  function shop(k,l,i,solid,tenant=store(l,i)){
    const {x,z,s,style:[name,en,c],market}=tenant,y=newBayFrame.heights[l+2]+(l?0:.038);
    const high=shopHeight(l);
    const style=l===1||!l&&i===2?'cover':!l&&i===3?'bakery':'box';
    const block=(u,v,w,d,h)=>solid(ox-x-s*v,y+h/2,oz-z+s*u,d,h,w);
    k.at(x,y,z,s*pi/2,()=>{
      if(market)fitMarket(k,high);
      else fitShop(k,l,i,c,style,high,(u,h,v,w,t,d,yaw,disc)=>
        solid(ox-x-s*v,y+h,oz-z+s*u,w,t,d,yaw+s*pi/2,disc));
      block(0,-4.45,6.6,.16,high);
      for(const side of [-1,1]){
        block(side*3.23,0,.14,9,high);
        block(side*2.29,4.325,1.76,.61,2.21);
        if(l<2)block(side*1.48,1,.92,3.3,1.24);
      }
      block(0,-2.68,4.31,1.23,1.12);
      const wood=l===1?0x5f4137:0x855434;
      const bg='#'+c.toString(16).padStart(6,'0');
      k.box(0,(high+2.1)/2,4.38,6.64,high-2.1,.54,c,'matte');
      k.section('sill','x',0,2.124,4.645,6.67,.071,.282,brass,'metal');
      k.box(0,2.079,4.717,6.41,.026,.059,lamp,'emit');
      k.box(0,high-.028,4.662,6.68,.061,.231,wood,'wood');
      const top=l===2?2.324:2.616;
      k.sign(0,top,4.662,3.13,l===2?.315:.66,name,l===2?'':en,0,bg,'#fff2d9',null);
      for(const side of [-1,1]){
        for(let j=0;j<10;j++)k.box(side*(1.718+j*.148),top,4.673,.067,high-2.264,.079,wood,'wood');
        for(const u of [1.413,3.146]){
          k.box(side*u,1.07,4.613,.079,2.128,.074,wood,'wood');
          k.box(side*u,1.07,4.655,.017,2.078,.012,brass,'metal');
        }
        k.box(side*2.291,.109,4.63,1.69,.035,.038,lamp,'emit');
      }
    });
    rear(k,l,i,solid);
    if(i%3!==1)return;
    // Both blank party walls on the approach to the middle shop are lined
    // with seats and backlit display cases. End before the stair handrails.
    for(const side of [-1,1]){
      const a=ox-s*19,b=oz-side*4.7;
      k.at(a,y,b,side===1?0:pi,()=>{
        k.box(0,1.21,.047,8.48,2.42,.091,0x966b4a);
        k.box(0,1.37,.107,8.46,1.96,.045,0x374f52);
        for(let n=-3;n<=3;n++){
          k.box(n*1.15,1.37,.155,1.08,1.75,.088,oak);
          const poster=(n+3)%3;
          if(poster===1){
            k.box(n*1.15,1.37,.21,1,1.66,.035,0xe7c986);
            k.cyl(n*1.15,1.576,.235,.351,.029,c,'stone',pi/2);
            for(let j=0;j<3;j++)k.box(n*1.15,1.02-j*.101,.24,.7-j*.12,.045,.018,metal);
          }else racks(k,n*1.15,.93,.302,1.04,n+4,l===1?'cover':style);
        }
        k.box(0,2.38,.26,8.56,.084,.51,ash);
        k.box(0,2.325,.441,8.36,.026,.067,lamp,'emit');
        k.box(0,.32,.24,8.51,.61,.51,c);
        k.box(0,.234,.604,4.7,.39,.38,oak);
        k.box(0,.47,.63,4.81,.088,.5,ash);
        for(const u of [-3.3,3.3])plant(k,u,.621,.29);
      });
      solid(ox-a,y+1.21,oz-b-side*.245,8.5,2.42,.49);
      solid(ox-a,y+.25,oz-b-side*.667,4.81,.5,.435);
    }
  }
  // Fixtures are freestanding on the tenancy side of the rear loop.
  // The opposite side stays clear for walking past the structural columns.
  function rear(k,l,i,solid){
    const {s,x,z,style:[name,,c]}=store(l,i);
    const px=x-s*4.63,y=newBayFrame.heights[l+2]+(l?0:.038);
    const middle=i%3===1;
    k.at(px,y,z,-s*pi/2,()=>{
      k.box(0,.012,.58,5.85,.021,1.31,0xb7a790);
      k.box(0,2.32,.32,5.65,.105,.84,oak);
      k.box(0,2.25,.56,5.25,.024,.086,lamp,'emit');
      if(middle){
        // Slim return lockers leave room to pass behind the centre shop.
        k.box(0,1.05,.115,4.82,2.1,.39,metal);
        for(let j=-3;j<=3;j++)for(let row=0;row<3;row++){
          const u=j*.662,h=.407+row*.648;
          k.box(u,h,.322,.641,.629,.055,row===1?ash:c);
          k.box(u+.21,h,.363,.078,.11,.033,brass);
        }
        solid(ox-px+s*.16,y+1.06,oz-z,.47,2.12,4.82);
      }else{
        const label=['自提柜','试听区','餐具回收'][l];
        k.box(0,.448,.285,4.94,.88,.74,c);
        k.box(0,.913,.285,5.02,.072,.81,ash);
        k.box(0,1.58,.035,4.94,1.29,.16,metal);
        k.sign(0,1.902,.146,3.26,.374,name+'  ·  '+label,'',0,'#203f43');
        for(const a of [-1.42,0,1.42]){
          if(l===2){
            for(let n=0;n<5;n++)k.box(a,.987+n*.043,.343,.87,.036,.456,oak);
            for(let j=-1;j<=1;j++)k.cyl(a+.244*j,1.297,.334,.095,.166,milk);
          }else if(l===1){
            k.box(a,1.31,.22,.843,.57,.115,0x25454f);
            k.box(a,1.32,.286,.74,.48,.022,0x88c4bf,'emit');
            k.cyl(a,1.32,.312,.18,.029,metal,'metal',pi/2);
            k.cyl(a,1.32,.335,.065,.03,brass,'metal',pi/2);
          }else{
            for(let j=-1;j<=1;j++){
              k.box(a+.367*j,1.274,.283,.339,.61,.376,j?ash:oak);
              k.box(a+.367*j,1.31,.482,.158,.075,.018,milk);
            }
          }
        }
        solid(ox-px+s*.29,y+.94,oz-z,.82,1.88,5.02);
        for(const a of [-1,1]){
          plant(k,a*2.83,.015,.438,1.11);
          solid(ox-px+s*.438,y+.46,oz-z-s*a*2.83,.56,.92,.56,0,true);
        }
      }
    });
  }
  function counter(k,u,y,label,food,j,solid){
    const c=(food?[0x9c502f,0x416254,0x2d5867,0x7a562d]:[0x8f4539,0x325a60,0x675b45,0x324365])[j];
    solid(u,y+.535,3.4,4.52,1.07,1.04);
    solid(u,y+1.06,6.69,4.84,2.12,.63);
    k.at(ox-u,y,oz-3.4,0,()=>{
      k.box(0,.5,0,4.46,.98,.96,c);
      k.box(0,1.022,0,4.52,.088,1.04,ash);
      for(let i=-9;i<=9;i++)k.box(i*.226,.536,.49,.086,.79,.04,oak);
      k.box(0,.946,.5,4.4,.045,.046,lamp,'emit');
      k.box(-1.65,1.25,0,.73,.38,.22,metal);
      k.box(-1.65,1.3,.126,.59,.167,.026,0x98d3c4,'emit');
      for(const side of [-1,1])racks(k,side*1.27,.85,-3.29,2.24,j,food?'box':'cover');
      for(let i=0;i<6;i++){
        const x=-.82+.479*i;
        if(food){
          k.cyl(x,1.127,.12,.18,.104,milk);
          k.ellipse(x,1.217,.12,.296,.148,.26,i%2?0xe79b43:0x9aad51);
        }else k.box(x,1.205,.08,.36,.27,.27,[milk,brass,metal][i%3]);
      }
      k.box(0,2.803,-1.47,5.55,.177,4.26,ash);
      k.box(0,2.656,.644,5.48,.511,.122,c);
      k.sign(0,2.65,.722,2.64,.44,label,'',0,food?'#633926':'#26414a');
      k.box(0,2.38,.654,5.48,.03,.117,lamp,'emit');
      for(const x of [-1.77,0,1.77]){
        k.cyl(x,2.52,-.68,.016,.394,metal);
        k.cyl(x,2.269,-.68,.205,.166,brass,'metal',0,0,.45);
        k.cyl(x,2.179,-.68,.171,.024,lamp,'emit');
      }
    });
  }
  function wallBays(k,level){
    for(const b of bays)if(b.level===level)k.at(b.x,0,b.z,pi,()=>{
      const books=!!b.pages,base=books?0x803e32:0x24565d;
      k.box(0,1.21,.165,4.8,2.42,.16,base);
      k.box(0,2.445,.39,4.94,.092,.61,oak);
      k.box(0,2.389,.603,4.72,.028,.083,lamp,'emit');
      for(const s of [-1,1]){
        k.box(s*2.353,1.21,.348,.094,2.42,.51,ash);
        k.box(s*1.409,1.21,.33,.075,2.42,.48,oak);
        k.box(s*1.88,.33,.4,.86,.66,.42,oak);
        k.box(s*1.88,.66,.418,.89,.053,.46,ash);
        if(books)racks(k,s*1.88,.697,.43,.84,s+1,'spines');
        else plant(k,s*1.88,.69,.419,.86);
        k.box(s*1.88,1.926,.39,.86,.058,.44,ash);
      }
      k.box(0,.21,.519,2.73,.42,.59,oak);
      k.box(0,.442,.532,2.79,.114,.62,books?0x426563:0x67938a);
      if(books){
        racks(k,0,.924,.403,2.65,b.x%6,'cover');
        k.sign(0,2.153,.284,2.58,.337,b.title,'',0,'#803e32','#fff1ce',null);
      }else{
        for(let j=-9;j<=9;j++)k.box(j*.14,1.514,.28,.099,1.73,.089,oak);
        for(const s of [-1,0,1])k.box(s*.898,.814,.353,.861,.591,.142,0x416867);
        for(const s of [-1,1])k.box(s*1.297,.663,.563,.086,.34,.507,ash);
        k.sign(0,1.814,.346,2.17,.48,b.x<620?'观车咖啡':'共享办公','4F    NEW BAY CITY',0,'#24565d');
      }
    });
    if(level===5){
      // Illustrated harbour frieze opposite the lift. Mirror local X with
      // the wall so that the stair on the east side points left on arrival.
      k.at(618.25,0,236.45,pi,()=>{
        k.box(0,1.677,.135,8.97,2.26,.091,metal);
        k.box(0,1.677,.19,8.8,2.1,.036,0xeacb96);
        k.cyl(-1.916,2.031,.226,.503,.024,0xe28254,'stone',pi/2);
        for(let i=0;i<24;i++){
          const h=.21+.93*Math.pow(Math.cos(i*1.723),4);
          k.box(-4.14+i*.36,1.063+h/2,.253,.348,h,.026,0x709b98);
        }
        k.box(0,.874,.282,8.8,.494,.033,0x337879);
        for(const s of [-1,1]){
          const u=s*2.64;
          k.box(u,1.687,.307,.095,1.57,.03,metal);
          for(const dir of [-1,1])for(let i=1;i<=4;i++)
            k.beam([u,2.39,.312],[u+dir*i*.42,1.283,.312],.014,metal,'stone',true);
        }
        k.box(0,1.24,.32,8.8,.12,.04,metal);
        for(let i=0;i<13;i++)k.box(i*.63-3.78,.818+.05*(i%3),.331,.36,.031,.017,ash);
        k.box(0,2.88,.308,9.1,.112,.42,oak);
        k.box(0,2.816,.445,8.85,.023,.085,lamp,'emit');
      });
      k.at(623.97,0,236.45,pi,()=>{
        k.box(0,1.67,.161,2.15,2.26,.133,metal);
        k.sign(0,2.252,.241,2.03,.925,'4F','共享办公   /   观车咖啡',0,'#24565d');
        k.sign(0,1.477,.241,2.03,.47,'←  楼梯至 5F 站厅','',0,'#24565d','#fff2cb',null);
        k.sign(0,.928,.241,2.03,.47,'乘客梯至 B2 转中央线','',0,'#24565d','#fff2cb',null);
      });
    }
    if(level===6)k.at(642,0,228.87,-pi/2,()=>{
      // End wall above the dispatch desks, with the actual stop sequence.
      k.box(0,1.61,.148,6.39,2.16,.108,metal);
      k.sign(0,2.399,.218,6.17,.423,'海湾中央站    /    线路总览','',0,'#18373b');
      for(const [id,y,color] of [['red',1.9,0xe58661],['blue',1.19,0x69b9cf]]){
        const line=CITY3D.railways.find(l=>l.id===id);
        const step=5.08/(line.stations.length-1);
        k.box(.19,y,.231,5.1,.038,.036,color);
        k.sign(-2.821,y,.257,.321,.33,line.code,'',0,'#18373b','#fff3ce',null);
        line.stations.forEach((st,i)=>{
          const x=-2.35+i*step,here=st.id==='central'||st.id==='central-b';
          k.cyl(x,y,.266,here?.107:.065,.04,here?brass:milk,'metal',pi/2);
          k.sign(x,y-.266,.242,step*.979,.193,st.name,'',0,'#18373b',here?'#ffbc54':'#fff3ce',null);
        });
      }
    });
  }
  // The permanent shell and the active room use the same surveyed fixtures.
  // The shell is built in world space. Only lighting() converts to floor space.
  function ceiling(level,k,emit,spot){
    BAY_CONCOURSE.fixtures(level,k,spot);
    const y=newBayFrame.heights[level]+(level===2?.038:0);
    function strip(x,h,z,w,t,d,power,yaw=0){
      k?.box(x,h,z,w,t,d,level<2?0xfff0c7:lamp,'emit',yaw);
      const dx=w>d?w*Math.cos(yaw):0,dz=w>d?-w*Math.sin(yaw):d;
      emit?.(x,h-t/2-.045,z,dx,dz,power);
    }
    if(level<2){
      // Recessed rafts follow the shelves. Keep the lift and the B2 stair open.
      for(const [left,right] of (level?[[594.6,620.3],[621.77,644.1]]:[[594.6,620.3],[621.77,632.45],[636.5,644.1]])){
        const x=(left+right)/2,w=right-left;
        for(const z of [220.49,223.51]){
          k?.box(x,y+3.107,z,w,.162,.93,level?oak:metal,'wood');
          for(const side of [-1,1]){
            k?.box(x,y+3.018,z+side*.347,w-.08,.059,.087,brass,'metal');
            strip(x,y+3.006,z+side*.241,w-.16,.035,.066,.54);
          }
        }
      }
      for(const x of [597,603,609,615,621,627,633,639,643]){
        k?.box(x,y+3.1,229.06,.251,.157,4.71,metal,'metal');
        if(x!==627)strip(x,y+3.017,229.06,.094,.049,4.59,.69);
      }
      for(const x of [608,633.5])strip(x,y+3.12,231,20.3,.085,.11,.81);
      if(!level)for(const z of [233.15,236.65])strip(619,y+3.118,z,48,.1,.15,1.02);
      return;
    }
    if(level<=4){
      // Recessed rails over the outer loop. The narrower top floor stops
      // at the soffit of the elevated line, below the track slab.
      const top=level===4?9.917:newBayFrame.heights[level+1]-.3;
      const entry=newBayEntry();
      for(const z of [207.8,234.5]){
        const track=(l,r)=>{
          if(r-l<.6)return;
          const x=(l+r)/2;
          k?.box(x,top-.036,z,r-l,.079,.22,metal);
          strip(x,top-.091,z,r-l-.14,.029,.14,1.08);
        };
        track(ox-27.25,ox-11.75);
        track(ox+11.75,ox+27.25);
        const half=level===2&&z>oz?6.5:11.25;
        const l=ox-half,r=ox+half;
        if(Math.abs(z-entry.z)<entry.d/2+.25){
          track(l,Math.min(r,entry.x-entry.w/2-.25));
          track(Math.max(l,entry.x+entry.w/2+.25),r);
        }else track(l,r);
      }
    }
    if(level===2||level===3){
      for(const s of [-1,1]){
        const edge=newBayGallery.offset+newBayGallery.half+.17;
        const width=22.7-edge,x=ox+s*(edge+width/2);
        k?.box(x,y+3.12,oz,width,.175,7.91,ash);
        for(let j=-4;j<=4;j++){
          k?.box(x,y+3.002,oz+j*.82,width,.11,.129,oak);
          if(j%2===0)strip(x,y+2.937,oz+j*.82,width-.45,.024,.054,.52);
        }
        for(const side of [-1,1]){
          k?.box(x,y+.011,oz+side*3.42,width,.013,.134,0x8c7858);
          k?.box(x,y+.012,oz+side*3.24,width,.014,.038,0x336961);
        }
      }
      // Integrate longer arcs for lighting so a tessellated ring does not
      // occupy every nearby slot. Keep the same tangent and flux per metre.
      const n=k?52:16,step=2*pi/n;
      for(let i=0;i<n;i++){
        const a=(i+.5)*step,dx=10.14*Math.cos(a),dz=6.16*Math.sin(a);
        const yaw=Math.atan2(-6.16*Math.cos(a),-10.14*Math.sin(a));
        const length=Math.hypot(10.14*Math.sin(a),6.16*Math.cos(a))*step;
        k?.box(ox+dx,y+3.199,oz+dz,length+.038,.174,.384,oak,'wood',yaw);
        strip(ox+dx,y+3.098,oz+dz,length+.012,.028,.104,.88,yaw);
      }
      if(level===2)for(const x of [610.8,628.2]){
        k?.box(x,.047,234.5,.112,.012,6.67,brass);
        for(const dx of [-.46,.46])strip(x+dx,3.134,234.5,.095,.06,6.49,.61);
      }
    }else if(level===4){
      // Baffle ceiling below the elevated structure and the service shaft.
      if(k)slabPanels3(ox-23.825,209.88,ox+23.825,223.12,[[627.91,215.26,630.39,217.74]],
        (l,t,r,b)=>k.box((l+r)/2,9.846,(t+b)/2,r-l,.064,b-t,0xe0d1b7));
      for(const z of [214.75,218.25,222.34]){
        // End the channels at the shop soffits. Each tenancy has its own pair.
        const width=2*(store(2,z<oz-4?0:1).x-ox-4.66);
        k?.box(ox,9.766,z,width,.1,.235,oak);
        strip(ox,9.71,z,width-.29,.019,.12,.71);
      }
    }else{
      const top=level===5?15.46:19.12;
      for(const x of [605,635]){
        // The west end of the top storey is cut back over the coffee bar.
        const west=level===6&&x===605,center=west?606:x,width=west?8.7:10.7;
        k?.box(x>630?635.4:center,y+.013,230.78,x>630?10.6:west?8.7:11.4,.021,3.51,level===5?0x776a59:0x536562,'cloth');
        for(const offset of [-.29,.29]){
          k?.box(center,top-.032,230.6+offset,width+.16,.073,.149,metal);
          strip(center,top-.075,230.6+offset,width,.024,.084,level===5?.87:.63);
        }
        for(const s of [-1,0,1])k?.box(center+s*(width/2-.52),top+.244,230.6,.03,.57,.64,metal);
      }
      if(level===5)for(const x of [610.8,619.4,628]){
        k?.box(x,y+4.05,234.16,8.44,.129,.34,metal);
        strip(x,y+3.973,234.16,8.28,.027,.192,1.31);
      }
    }
  }
  function lighting(p,put){
    const emit=(x,y,z,dx,dz,power,color=p.level===6?0xfff2db:0xffdaaa)=>{
      const bar=put(x-p.x0,z-p.y0,y-p.floorY,5.6,power,null,null,false,dx,dz);
      bar.color=color;
      return bar;
    };
    const spot=(x,y,z,downBeam,strength,color,target)=>{
      const h=y-p.floorY;
      const light=put(x-p.x0,z-p.y0,h,h+2.32,LIGHT3.downlight(h-target,strength));
      Object.assign(light,{color,downBeam,castPoolShadow:true});
    };
    ceiling(p.level,null,emit,spot);
    for(const b of newBayShops.south[p.level]){
      const h=p.floorY+p.surfaceY+b.height-.21;
      emit(b.x,h,b.z-.899,b.w-.14,0,.82,0xffd59d);
      if(b.kind==='vinyl'||b.kind==='tea')for(const s of [-1,1])
        spot(b.x+s*1.64,h-.05,b.z-.754,.69,.84,0xffdda8,.87);
    }
    if(p.level===1)newBayGarageLights((x,y,z,w,power)=>{
      emit(x,y-.105,z,w,0,power).road=true;
    });
    if(p.level>=2&&p.level<=4){
      const l=p.level-2,floor=p.floorY+(l?0:.038);
      for(let i=0;i<6;i++){
        const {x,z,s,market}=store(l,i);
        shopTracks(shopHeight(l),(u,h,v,length)=>
          emit(x+s*v,floor+h-(market?.105:.065),z-s*u,length,0,.65,market?0xfff5dd:0xffe5bb));
        for(const side of [-1,1])
          spot(x+s*4.48,floor+1.87,z-s*side*2.29,.82,.96,0xffd491,.78);
        emit(x+s*4.71,floor+2.04,z,0,5.95,.44);
        emit(x-s*5.19,floor+2.19,z,0,5.25,.62);
      }
    }
    for(const a of p.bayPoints){
      const src=put(a.gx,a.gz+a.front*.19,p.level===4?2.15:2.235,4.21,1.82);
      Object.assign(src,{downBeam:.8,color:0xffe6bb,castPoolShadow:true,owner:p.objs[a.slot]});
    }
    if(p.level===6)for(const j of [3,13])emit(ox,p.floorY+2.78,224.33+j*.15,10.61,0,.58);
    for(const b of bays)if(b.level===p.level)emit(b.x,p.floorY+2.33,b.z-.603,4.72,0,.59);
  }
  return {shop,counter,ceiling,wallBays,lighting,racks,plant};
})();
