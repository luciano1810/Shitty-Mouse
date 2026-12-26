// 三片折帆共用高侧窗。主楼、售票厅和座席都走现有合批和损毁登记。
const MusicHall=(()=>{
  const C=773,M=402,pi=Math.PI,sides=[-1,1];
  const stone=0xebdfc7,ash=0xcec2ab,ivory=0xfffae8,black=0x252334,pine=0x123e44,
    blue=0x265b61,deep=0x112f38,glass=0x7daeb2,glow=0xffe0a8,brass=0xedb65f,
    bronze=0x95582f,copper=0xcf8641,walnut=0x72412e,oak=0xcb8e56,honey=0xe6b475,
    rose=0x9e3543,velvet=0x662636,rug=0x862b39;

  // 同一个开口表用于首层街面、室内连续碰撞和门框，北门扇由公共入口控制。
  const faces=[
    {x:773,z:392,yaw:pi,length:30,gap:[-1,0]},
    {x:773,z:412,yaw:0,length:30,gap:[-1,1]},
    {x:758,z:402,yaw:-pi/2,length:20,gap:[-1,1]},
    {x:788,z:402,yaw:pi/2,length:20,gap:[-1,1]}
  ];
  function frontage(f,level,draw){
    const {x,z,yaw,length,gap}=f,ux=Math.round(Math.cos(yaw)),uz=-Math.round(Math.sin(yaw));
    for(let i=-length/2;i<length/2;i++){
      let a=i,b=i+1;
      if(!level&&i<gap[1]&&i+1>gap[0]){
        if(i<gap[0])b=gap[0];else if(i+1>gap[1])a=gap[1];else continue;
      }
      const u=(a+b)/2;
      draw(x+u*ux+uz*.096,z+u*uz-ux*.096,b-a,u);
    }
  }
  function sail(m,u,t){
    const sw=Math.sin(pi*t);
    const edges=[758.09,767.69-2.71*t+.51*sw,780.43-2.74*t+.36*sw,787.91];
    const low=[9.69-.74*t,10.22+.31*Math.cos(2*pi*t),10.27-.43*t][m];
    const high=[10.91+1.38*t,13.07+1.29*t,10.32+.76*t][m];
    const y=low+(high-low)*u**1.72+.87*sw*(1-.60*u)-.35*Math.sin(pi*u);
    return [edges[m]+(edges[m+1]-edges[m])*u,y,392.09+t*19.82];
  }
  function roof(k){
    const shade=[[0xc17b40,0xc98647,0xd48e4e],[0xd69850,0xdf9f57,0xe5a65d],[0xb9703a,0xc37b43,0xc98749]];
    for(let m=0;m<3;m++){
      const columns=[8,13,10][m],rows=10;
      for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
        const at=(dx,dz)=>sail(m,(i+dx)/columns,(j+dz)/rows);
        const a=at(0,0),b=at(0,1),c=at(1,1),d=at(1,0);
        k.panel([a,b,c,d],[0,1,0],.21,shade[m][(i+Math.floor(j/5))%3],'metal');
        if(!j||j===rows-1){
          const [l,r]=j?[b,c]:[a,d];
          k.beam(l,r,.136,bronze,'metal',true);
          k.beam([l[0],l[1]-.132,l[2]],[r[0],r[1]-.132,r[2]],.032,glow,'emit');
        }
        if(i===columns-1&&m<2){
          const base=sail(m+1,0,j/rows),end=sail(m+1,0,(j+1)/rows);
          k.panel([base,end,c,d],[1,0,0],.09,deep,'tint');
          k.beam(d,c,.11,brass);k.beam(base,d,.045,copper);
        }
      }
      for(const s of sides){
        const t=s>0?.982:.018,z=M+s*9.55,n=[11,17,12][m];
        for(let j=0;j<n;j++){
          const a=sail(m,j/n,t),b=sail(m,(j+1)/n,t);
          const x=(a[0]+b[0])/2,top=(a[1]+b[1])*.5-.12;
          const center=Math.abs(x-C)<4.75,base=center?6.67:3.26;
          const fin=.24+.10*Math.sin((x-C)*.51);
          k.panel([[a[0],3.2,z],[b[0],3.2,z],[b[0],b[1],z],[a[0],a[1],z]],[0,0,1],.065,
            center?deep:j%3===1?pine:blue,'tint');
          k.box(x,(base+top)/2,z+s*fin/2,.13,top-base,fin,j%4===0?bronze:copper,'metal',(x-C)*.026);
          k.box(x+.034,(base+top)/2,z+s*fin,.043,top-base,.056,brass,'metal');
        }
      }
    }
    for(const s of sides){
      const front=M+9.74*s;
      k.box(C,5.58,front,9.84,1.91,.18,deep);
      for(const h of [4.67,6.5])k.box(C,h,front+s*.102,9.92,.075,.064,brass,'metal');
      k.sign(C,5.59,front+s*.105,9.61,1.73,'城 市 音 乐 厅','',s<0?pi:0,'#112f38','#fff1cc',null);
      for(const j of sides)k.box(C+j*4.83,4,front,.14,1.61,.154,bronze,'metal');
      const x=C+s*14.51;
      for(let j=0;j<24;j++){
        const z0=M-9.64+j*19.28/24,z1=z0+19.28/24,a=s<0?0:2;
        const height=v=>sail(a,s<0?.05:.95,(v-392.09)/19.82)[1]-.06;
        const low=height(z0),high=height(z1),z=(z0+z1)*.5,h=(low+high)*.5-3.2;
        const end=j<6||j>20;
        k.panel([[x,3.2,z0],[x,3.2,z1],[x,high,z1],[x,low,z0]],[-1,0,0],.1,
          end?ash:j%3?pine:blue,end?'stone':'tint');
        if(end)k.box(x+s*.098,3.2+h/2,z,.16,h-.07,z1-z0-.022,stone);
        else k.box(x+s*.20,3.2+h/2,z,.37,h,.118,oak,'wood',s*.24);
      }
    }
  }
  function lakeside(k,contacts,shell){
    const {base,parts,pool}=musicHallDefinition.terrace;
    const contact=(x,z,w,d,y,h,yaw=0)=>contacts.cityPart(x,z,w,d,y,h,yaw,false,shell);
    k.box(772.5,base/2,416.5,31,base,9,stone);
    k.box(C,base+.003,416.5,6,.006,9,ivory);
    for(let i=0;i<5;i++){
      const len=4.28-i*.66;
      for(const s of sides)k.box(C+s*(2.58-.38*i),base+.008,416.5+s*(4.45-len/2),.048,.007,len,ash);
    }
    k.piece(new THREE.RingGeometry(1.368,1.46,48).rotateX(-pi/2),
      TIDE_KIT.frame(C,base+.012,417.15),brass,'metal');
    for(const {x,z,w,d,y,bench} of parts){
      const top=bench?y-.069:y;
      k.box(x,(base+top)/2,z,w,top-base,d,bench?ash:stone);
      if(bench){
        for(let i=0;i<5;i++)k.box(x,y-.035,z-.44+i*.22,w,.07,.204,i===4?oak:0xc19463,'wood');
        k.box(x,y-.13,z+.57,w,.051,.024,brass,'metal');
        // 仅拦座阶外侧。中间六级窄踏步不加整块阻挡。
        contact(x+Math.sign(x-763.69)*(w-.06)/2,z,.06,d,base,y-base);
        contact(x,z+d/2-.025,w,.05,base,y-base);
      }
    }
    for(const x of [758.74,761.18,762.89,764.49,766.2,768.64])k.cyl(x,.855,415.59,.038,1.58,pine);
    for(const s of sides){
      const x=763.69+s*2.86;
      for(const y of [1.29,1.63])k.box(x,y,415.59,4.24,.052,.054,pine);
      contact(x,415.59,4.24,.09,base,1.58);
    }
    // 同一圆角折线同时生成浅池石沿和各段碰撞，不把弧角补成实心方块。
    const {x,z,w,d,r,rim}=pool;
    const path=new THREE.Shape();
    const edge=[];
    for(let j=0;j<4;j++)for(let i=0;i<=6;i++){
      const ang=(j+i/6)*pi/2;
      const u=(j===0||j===3?1:-1)*(w/2-r),v=(j<2?1:-1)*(d/2-r);
      const px=u+Math.cos(ang)*(r-rim/2),pz=v+Math.sin(ang)*(r-rim/2);
      if(edge.length)path.lineTo(px,-pz);else path.moveTo(px,-pz);
      edge.push([px+x,pz+z]);
    }
    path.closePath();
    k.piece(new THREE.ExtrudeGeometry(path,{depth:.344-base,bevelEnabled:false}).rotateX(-pi/2),
      TIDE_KIT.frame(x,base,z),0x68b5b2,'gloss');
    for(let i=0;i<edge.length;i++){
      const [a,b]=edge[i],[e,f]=edge[(i+1)%edge.length];
      const u=(a+e)/2,v=(b+f)/2,l=Math.hypot(a-e,b-f)+.034,angle=Math.atan2(b-f,e-a);
      k.box(u,.185,v,l,.25,rim,ash,'stone',angle);
      k.box(u,.343,v,l,.154,rim,ivory,'stone',angle);
      contact(u,v,l,rim,base,.42-base,angle);
    }
    for(let i=0;i<5;i++){
      const u=779.17+i*1.55,v=416.39+.33*Math.cos(i*1.7),h=.28+.175*(2-Math.abs(i-2));
      k.cyl(u,.356,v,.425,.026,0x5f9995);
      k.cyl(u,.378,v,.311,.026,0xabe1cf);
      k.cyl(u,.404,v,.112,.03,ivory);
      k.cyl(u,.416+h/2,v,.047,h,0xd6ece5,'glass',0,0,.42);
      k.ellipse(u,.403+h,v,.113,.153,.11,0xb4e9e9,'glass');
    }
  }
  function build(scene,city,contacts,shell){
    const root=new THREE.Group(),k=new TIDE_KIT.Kit(root,0,true);
    k.readableBack=true;
    root.name='镜湖 · 城市音乐厅';
    lakeside(k,contacts,shell);
    roof(k);
    for(const f of faces){
      const {x,z,yaw,length}=f;
      k.at(x,0,z,yaw,()=>{
        k.box(0,3.095,-.19,length,.306,.34,pine);
        k.box(0,3.194,-.017,length,.066,.03,brass,'metal');
        k.box(0,2.97,-.021,length,.037,.036,glow,'emit');
      });
      frontage(f,0,(u,v,w,t)=>{
        const x=Math.floor(u),z=Math.floor(v);
        const panel={get broken(){return shell.broken||BuildingDamage.open(JinghuSite.music,0,x,z);}};
        contacts.cityPart(u,v,w,.188,0,2.97,yaw,false,panel);
        k.at(u,0,v,yaw,()=>{
          const pier=Math.abs(t)>length/2-1||Math.abs(t)>3&&Math.floor(t)%4===0;
          if(pier)k.box(0,1.494,0,w,2.988,.186,stone);
          else{
            k.box(0,.19,0,w,.38,.168,blue);
            k.glass(0,1.661,0,w,2.57,glass);
            k.box(w/2-.035,1.59,0,.068,2.81,.15,pine,'metal');
            k.box(0,2.55,0,w,.083,.11,brass,'metal');
          }
        });
      });
    }
    for(const s of sides){
      k.sign(C,2.74,M+s*9.96,4.08,.434,s>0?'湖景休息厅':'城市音乐厅','',s<0?pi:0);
      k.sign(C+s*14.96,2.69,M,2.12,.41,s<0?'镜湖站 · 西厅':'东侧门','',s*pi/2);
    }
    k.finish();
    root.traverse(o=>{if(o.isMesh)o.userData.buildingShell=true;});
    return root;
  }

  function envelope(p,k,contacts){
    const high=p.ceilY-p.floorY;
    for(const f of faces)frontage(f,p.level,(x,z,w,t)=>{
      const panel=PartIndex.recordPanel(p,Math.floor(x),Math.floor(z),true);
      contacts.wall(p,x,high/2,z,w,high,.188,f.yaw,panel);
      // 首层外部已有玻璃幕墙，只补内窗台。上层沿厅檐布置吸声窗裙。
      k.object(panel,()=>k.at(x,0,z,f.yaw,()=>{
        const pier=Math.abs(t)>f.length/2-1||Math.abs(t)>3&&Math.floor(t)%4===0;
        k.box(0,.168,-.039,w,.336,.23,pine);
        k.box(0,.342,-.067,w,.036,.29,brass,'metal');
        if(!p.level)return;
        if(pier)k.box(0,high/2,0,w,high,.19,stone);
        else{
          k.glass(0,high/2,0,w,high,glass);
          k.box(w/2-.035,high/2,0,.069,high,.171,bronze,'metal');
        }
      }));
    });
  }

  function floors(p,k,contacts){
    const holes=verticalOpenings(p,p.level>0);
    if(p.court)holes.push(p.court);
    slabPanels3(p.x0,p.y0,p.x1+1,p.y1+1,holes,(l,t,r,b)=>{
      k.box((l+r)/2,p.surfaceY-.103,(t+b)/2,r-l,.206,b-t,p.level?honey:stone);
    });
    const upper=p.level===1;
    const ceiling=verticalOpenings(p,p.level<p.storeys-1);
    if(upper)ceiling.push([765,392,781,409]);
    slabPanels3(p.x0,p.y0,p.x1+1,p.y1+1,ceiling,(l,t,r,b)=>{
      if(contacts)p.slabs.push(slabBox3(l,t,r,b,p.ceilY,p.ceilY+.19));
      if(!upper)k.box((l+r)/2,p.ceilY-p.floorY+.098,(t+b)/2,r-l,.196,b-t,p.level?oak:stone);
    });
    if(upper&&contacts)p.slabs.push(slabBox3(765,392,781,409,9.78,9.98));
    for(const {x0,x1,z0,z1,y,type} of p.musicSteps){
      const x=(x0+x1)/2,z=(z0+z1)/2,w=x1-x0,d=z1-z0;
      const isRow=type==='row',isStage=type==='stage';
      k.box(x,y/2,z,w,y,d,isStage?honey:isRow?walnut:rug,'wood');
      if(isRow){
        k.box(x,y+.004,z,1.80,.008,d,rug,'cloth');
        for(const s of sides)k.box(x+s*.867,y+.009,z0+.1,.038,.016,.118,glow,'emit');
      }
      if(isStage||type==='tread')k.box(x,y-.024,z1,w,.036,.014,brass,'metal');
      if(!contacts)continue;
      // 路面采样保留半级平台和阶梯走势；台口侧边仍有实体挡板。
      const support=ContactMath.shape(p,x,z,w,d,0,y,0,false);
      contacts.room(p).cover(support);
      if(isStage){
        for(const s of sides){
          contacts.bayFixture(p,x+s*8.965,z,.066,d,0,y,0,false);
          contacts.bayFixture(p,x+s*4.3,z1-.026,5.9,.052,0,y,0,false);
        }
      }
    }
  }

  function seats(p,k,contacts){
    for(const row of p.objs){
      if(!row.seats||row.broken)continue;
      k.object(row,()=>{
        for(const {x,z,ang,rise} of row.seats){
          const yaw=-ang-pi/2;
          k.at(x,rise,z,yaw,()=>{
            k.box(0,.209,.03,.31,.418,.27,black,'metal');
            k.pad(0,.372,-.038,.505,.154,.46,rose);
            k.box(0,.64,.219,.556,.75,.13,velvet,'cloth');
            k.pad(0,.765,.13,.467,.404,.099,rose);
            k.box(0,.942,.289,.207,.032,.014,brass,'metal');
            for(const s of sides)k.box(s*.273,.601,-.021,.053,.079,.478,walnut,'wood');
          });
          if(contacts)contacts.wall(p,x,rise+.51,z,.594,1.02,.551,yaw,row);
        }
      });
      if(contacts)row.roomBounds=contacts.bounds(row);
    }
  }

  function instrument(k,x,y,z){
    const a=x<C?.57:-.57;
    k.at(x,y,z,a,()=>{
      k.cyl(0,.134,0,.021,.266,black);
      k.ellipse(0,.405,0,.692,.55,.247,bronze,'wood');
      k.ellipse(0,.869,0,.552,.478,.207,copper,'wood');
      k.box(0,.62,0,.348,.467,.172,bronze,'wood');
      k.box(0,1.17,0,.108,.89,.09,walnut,'wood');
      k.cyl(0,1.618,.05,.078,.15,oak,'wood',pi/2);
      for(const s of sides){
        k.beam([s*.031,.29,.166],[s*.031,1.55,.149],.008,ivory);
        k.beam([s*.121,.43,.122],[s*.152,.584,.10],.016,black);
      }
      k.beam([-.454,.396,.20],[.53,.958,.20],.021,ivory);
      k.cyl(0,.475,-.365,.237,.11,black,'cloth');
      k.cyl(0,.236,-.365,.04,.47,black);
      k.cyl(.473,.473,.23,.031,.94,black);
      k.box(.473,1,.25,.415,.318,.034,black,'metal');
      k.box(.473,1,.227,.382,.269,.012,ivory);
    });
  }
  function fittings(p,k,contacts){
    for(const a of p.musicFittings){
      const {type,x,z,w,d,h,low}=a,y=low+h/2;
      if(contacts)contacts.bayFixture(p,x,z,w,d,low,low+h,0,type==='column',a);
      if(type==='column'){
        k.cyl(x,y,z,w*.5,h,stone,'stone');
        k.cyl(x,.19,z,w*.53,.38,brass);
      }else if(type==='rail'||type==='divider'){
        k.box(x,y,z,w,h,d,walnut,'wood');
        k.box(x,low+h,z,w+.03,.059,d+.029,brass,'metal');
      }else if(type==='sound'||type==='partition'){
        k.box(x,y,z,w,h,d,type==='sound'?walnut:stone);
        if(type==='sound'){
          for(let i=0;i<9;i++)k.box(x,y,z+(.5-(i+.5)/9)*d,w+.082,h-.073,d/9-.04,i%2?oak:honey,'wood',.18);
        }
      }else if(type==='organ'){
        k.box(x,y,z-.21,w,h,d*.44,walnut,'wood');
        for(let i=-27;i<=27;i++){
          const u=x+i*.315,H=3.22+.46*Math.cos(i*.31);
          k.box(u,low+H/2,z,.235,H,.29,i%2?copper:oak,'wood',i*.013);
          if(Math.abs(i)>15)continue;
          const length=1.88+1.45*Math.abs(Math.sin((i+15)*pi/10))+.48*Math.cos(i*pi/16);
          k.cyl(u,low+.3+length/2,z+.254,.118,length,brass);
          k.cyl(u,low+.31+length,z+.254,.126,.055,bronze);
          k.box(u,low+.66,z+.376,.142,.13,.029,walnut);
        }
      }else if(type==='curtain'){
        for(let j=0;j<9;j++)k.box(x+(j-4)*.176,y,z,.19,h,.312+.119*Math.sin(j),j%2?rose:velvet,'cloth');
      }else if(type==='cello')instrument(k,x,low,z);
    }
    if(!p.level){
      for(const s of sides){
        const x=C+7*s;
        k.sign(x,2.36,397.76,3.27,.596,s<0?'票务':'寄存','',pi);
        k.box(C+2.36*s,.026,M,.047,.014,19.87,brass,'metal');
      }
      k.sign(C,2.53,411.77,4.33,.56,'湖景休息厅','',pi);
      k.sign(758.23,2.56,M,2.26,.448,'镜湖站 · 西门','',pi/2);
      k.sign(787.77,2.56,M,2.26,.448,'东门','',-pi/2);
    }
    if(p.level===2){
      for(const v of [395.27,397.27,399.27])for(let i=-2;i<=2;i++){
        const x=C+i*3.13,h=1.91+(v-395.27)*.219-.18*i*i;
        k.box(x,h,v,3.04,.134,1.56,honey,'wood',0,-.14,-i*.127);
        for(const s of sides)k.cyl(x+s*.77,(h+3.38)/2,v,.019,3.38-h,bronze);
        k.box(x,h-.08,v+.18,1.63,.024,.083,glow,'emit');
      }
    }
  }

  function interior(plan,group,contacts,owned,peer){
    const root=TIDE_KIT.branch(group,'镜湖 · '+plan.programLabel);
    const k=new TIDE_KIT.Kit(root,0);
    k.readableBack=true;
    envelope(plan,k,contacts);
    for(const p of [plan,peer]){
      if(!p)continue;
      const physics=p===plan?contacts:null;
      k.at(0,p.floorY-plan.floorY,0,0,()=>{
        floors(p,k,physics);
        seats(p,k,physics);
        fittings(p,k,physics);
      });
    }
    k.finish();
    for(const child of root.children)if(child._kitBaked)owned.geos.push(child.geometry);
    // 非剧情时和三层俯看时也能看到同一座指挥台。第四章演出时由场景道具接管。
    const stage=plan.stageCenter?plan:peer?.stageCenter?peer:null;
    if(stage){
      const {x,z,rise}=stage.stageCenter;
      const instrument=plan.musicStand=StoryExhibits.build('concert');
      instrument.position.set(x,stage.floorY-plan.floorY+rise,z);
      root.add(instrument);
      instrument.traverse(o=>{
        if(o.geometry?.lods)for(const level of o.geometry.lods)owned.geos.push(level.geometry);
      });
      if(stage===plan)contacts.bayFixture(plan,x,z-.7,2.4,1.4,rise,rise+.54,0,false,{pivot:instrument});
    }
  }
  return {build,interior};
})();
