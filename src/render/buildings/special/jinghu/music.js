// 三片折帆共用高侧窗。主楼、售票厅和座席都走现有合批和损毁登记。
const MusicHall=(()=>{
  const C=773,M=402,pi=Math.PI,sides=[-1,1];
  const stone=0xebdfc7,ash=0xcec2ab,ivory=0xfffae8,black=0x252334,pine=0x123e44,
    blue=0x265b61,deep=0x112f38,glass=0x7daeb2,glow=0xffe0a8,brass=0xedb65f,
    bronze=0x95582f,copper=0xcf8641,walnut=0x72412e,oak=0xcb8e56,honey=0xe6b475,
    rose=0x9e3543,velvet=0x662636,rug=0x862b39;

  // 同一个开口表用于首层街面、室内连续碰撞和门框，北门扇由公共入口控制。
  const faces=[
    {x:773,z:392,yaw:pi,length:30,gap:[-1,0],title:'城市音乐厅',exit:'北门出口  ↑  街面'},
    {x:773,z:412,yaw:0,length:30,gap:[-1,1],title:'湖景休息厅',exit:'南门出口  ↑  湖滨步道'},
    {x:758,z:402,yaw:-pi/2,length:20,gap:[-1,1],title:'城市音乐厅 · 西厅',exit:'西门出口  ↑  镜湖站 B04'},
    {x:788,z:402,yaw:pi/2,length:20,gap:[-1,1],title:'城市音乐厅 · 东厅',exit:'东门出口  ↑  口袋公园'}
  ];
  // 从地契边线向内量，外玻璃、内窗与吸声窗裙都在 19 厘米的实体墙带内。
  const wallAxis=.096,wallDepth=.188,skin=.044;
  const halfW=faces[0].length/2-skin,halfD=faces[2].length/2-skin;
  function frontage(f,level,draw){
    const {x,z,yaw,length,gap}=f,ux=Math.round(Math.cos(yaw)),uz=-Math.round(Math.sin(yaw));
    for(let i=-length/2;i<length/2;i++){
      let a=i,b=i+1;
      if(!level&&i<gap[1]&&i+1>gap[0]){
        if(i<gap[0])b=gap[0];else if(i+1>gap[1])a=gap[1];else continue;
      }
      const u=(a+b)/2;
      draw(x+u*ux+uz*wallAxis,z+u*uz-ux*wallAxis,b-a,u);
    }
  }
  // 门楣跨过玻璃、窗框和门套。内外牌各自朝向来人，中间用实体背板隔开。
  function lintel(k,{gap,title,exit}){
    const u=(gap[0]+gap[1])/2,w=3.56;
    k.box(u,2.62,-.125,w,.59,.45,pine);
    k.box(u,2.32,-.125,w+.05,.047,.47,brass,'metal');
    k.box(u,2.293,-.174,w-.29,.019,.18,glow,'emit');
    // Brass return under the enamel lintel, with a recessed light channel.
    for(const edge of [-.28,-.068])k.box(u,2.289,edge,w-.18,.031,.031,bronze,'metal');
    for(const s of sides)k.box(u+s*(w*.5-.101),2.304,-.174,.082,.085,.24,brass,'metal');
    for(const s of sides)k.box(u+s*(w/2-.079),2.62,-.125,.037,.55,.461,brass,'metal');
    k.sign(u,2.62,.112,w-.265,.528,title,'',0,'#123846','#fff0c8',null);
    k.sign(u,2.62,-.362,w-.265,.528,exit,'',pi,'#125144','#f7ffef',null);
  }
  function sail(m,u,t){
    const sw=Math.sin(pi*t);
    const edges=[C-halfW,767.69-2.71*t+.51*sw,780.43-2.74*t+.36*sw,C+halfW];
    // 两侧低檐及灯槽位于楼座顶板之上，保留中央折帆原有高度。
    const low=[10.7-.34*t,10.22+.31*Math.cos(2*pi*t),10.52-.08*t][m];
    const high=[10.91+1.38*t,13.07+1.29*t,10.59+.49*t][m];
    const y=low+(high-low)*u**1.72+.87*sw*(1-.60*u)-.35*Math.sin(pi*u);
    return [edges[m]+(edges[m+1]-edges[m])*u,y,M+(2*t-1)*halfD];
  }
  // All clerestory panels are sealed by the standing seams and the fascia.
  // Preserve their original trapezoids with one two-sided pane per bay.
  function highPane(k,points,color){
    const pane=MeshKit.geometry({position:points.flat(),index:[0,1,2,0,2,3],sphere:false});
    pane.computeVertexNormals();
    k.piece(pane,new THREE.Matrix4(),color,'tint');
  }
  function roof(k){
    const shade=[[0xc17b40,0xc98647,0xd48e4e],[0xd69850,0xdf9f57,0xe5a65d],[0xb9703a,0xc37b43,0xc98749]];
    for(let m=0;m<3;m++){
      const columns=[8,13,10][m],rows=10;
      for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
        const at=(dx,dz)=>sail(m,(i+dx)/columns,(j+dz)/rows);
        const a=at(0,0),b=at(0,1),c=at(1,1),d=at(1,0);
        // Adjacent tiles of one sail share the exact top and bottom edge.
        // Keep the complete perimeter, including both clerestory returns.
        const rim=(i===0?1:0)|(j===rows-1?2:0)|(i===columns-1?4:0)|(j===0?8:0);
        k.panel([a,b,c,d],[0,1,0],.21,shade[m][(i+Math.floor(j/5))%3],'metal',rim);
        if(!j||j===rows-1){
          const [l,r]=j?[b,c]:[a,d];
          k.beam(l,r,.136,bronze,'metal',true);
          k.beam([l[0],l[1]-.132,l[2]],[r[0],r[1]-.132,r[2]],.032,glow,'emit');
        }
        if(i===columns-1&&m<2){
          const base=sail(m+1,0,j/rows),end=sail(m+1,0,(j+1)/rows);
          highPane(k,[base,end,c,d],deep);
          k.beam(d,c,.11,brass);k.beam(base,d,.045,copper);
        }
      }
      for(const s of sides){
        const t=s>0?1:0,z=M+s*halfD,n=[11,17,12][m];
        for(let j=0;j<n;j++){
          const a=sail(m,j/n,t),b=sail(m,(j+1)/n,t);
          const x=(a[0]+b[0])/2,top=(a[1]+b[1])*.5-.12;
          const center=Math.abs(x-C)<5.1,base=center?6.67:3.26;
          const fin=.24+.10*Math.sin((x-C)*.51);
          highPane(k,[[a[0],3.2,z],[b[0],3.2,z],[b[0],b[1],z],[a[0],a[1],z]],
            center?deep:j%3===1?pine:blue);
          k.box(x,(base+top)/2,z+s*fin/2,.13,top-base,fin,j%4===0?bronze:copper,'metal',(x-C)*.026);
          k.box(x+.034,(base+top)/2,z+s*fin,.043,top-base,.056,brass,'metal');
        }
      }
    }
    for(const s of sides){
      const front=M+(halfD+.124)*s;
      k.box(C,5.58,front,9.84,1.91,.18,deep);
      for(const h of [4.67,6.5])k.box(C,h,front+s*.102,9.92,.075,.064,brass,'metal');
      k.sign(C,5.59,front+s*.105,9.61,1.73,'城 市 音 乐 厅','',s<0?pi:0,'#112f38','#fff1cc',null);
      for(const j of sides)k.box(C+j*4.83,4,front,.14,1.61,.154,bronze,'metal');
      const x=C+s*halfW;
      for(let j=0;j<24;j++){
        const z0=M-halfD+j*halfD/12,z1=z0+halfD/12,a=s<0?0:2;
        const height=v=>sail(a,s<0?0:1,(v-M+halfD)/(2*halfD))[1]-.06;
        const low=height(z0),high=height(z1),z=(z0+z1)*.5,h=(low+high)*.5-3.2;
        const end=j<6||j>20;
        const corners=[[x,3.2,z0],[x,3.2,z1],[x,high,z1],[x,low,z0]];
        if(end)k.panel(corners,[-1,0,0],.065,ash,'stone');
        else highPane(k,corners,j%3?pine:blue);
        if(end)k.box(x+s*.098,3.2+h/2,z,.16,h-.07,z1-z0-.022,stone);
        else k.box(x+s*.20,3.2+h/2,z,.37,h,.118,oak,'wood',s*.24);
      }
    }
  }
  // Fold the section of each stream along the tangent of its trajectory.
  // The upper lip catches light, while the thin tail meets its own ripple.
  function cascade(k,x,z,dir,reach,rise){
    const c=Math.cos(dir),s=Math.sin(dir),xyz=[],idx=[],rgb=[],uv=[];
    for(let i=0;i<=10;i++){
      const t=i*.1,r=.044+reach*t,y=.548-.202*t+4*rise*t*(1-t);
      const dy=4*rise*(1-2*t)-.202,len=Math.hypot(reach,dy),width=.028-.015*t;
      for(let j=0;j<5;j++){
        const a=j*pi*.4,d=Math.sin(a)*width/len,h=Math.cos(a)*width;
        xyz.push((r-d*dy)*c-h*s,y+d*reach,(r-d*dy)*s+h*c);
        uv.push(t,-12-(dir*.37%1));
        const q=1-.32*t;
        rgb.push(j===1?.92:.32*q,j===1?1:.83*q,.99*q);
        if(i){
          const b=(i-1)*5+j,e=(i-1)*5+(j+1)%5;
          idx.push(b,b+5,e,e,b+5,e+5);
        }
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    g.setIndex(idx);g.computeVertexNormals();
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.userData.effectUV=true;
    k.piece(g,TIDE_KIT.frame(x,0,z),0xffffff,'glass');
    const end=reach+.044;
    // Three staggered ballistic droplets per impact, driven by game time.
    for(let i=0;i<3;i++){
      const seed=(dir*.317+i*.381)%1,size=.009+.006*seed;
      const bead=new THREE.OctahedronGeometry(size).scale(1,1.44,1);
      bead.userData.effectUV=true;
      const coords=bead.attributes.uv;
      for(let j=0;j<coords.count;j++)coords.setXY(j,dir+i*2.4,-14-seed);
      k.piece(bead,TIDE_KIT.frame(x+end*c,.344,z+end*s),0xd4fbff,'glass');
    }
    for(let j=0;j<2;j++){
      const ring=new THREE.RingGeometry(.125,.138,13,1,dir+j,4.65).rotateX(-pi/2);
      const {position,uv}=ring.attributes;
      ring.userData.effectUV=true;
      for(let n=0;n<position.count;n++)
        uv.setXY(n,Math.atan2(position.getZ(n),position.getX(n)),-16-(dir*.314+j*.5)%1);
      k.piece(ring,TIDE_KIT.frame(x+end*c,.351+j*.002,z+end*s),0xd1f7e8,'glass');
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
        for(const side of sides){
          const end=x+side*(w*.5-.033);
          k.box(end,y-.076,z,.067,.133,1.12,walnut,'wood');
          for(const off of [-.37,.37])k.cyl(end,y-.004,z+off,.019,.014,brass);
        }
        const offset=y>.85?.22:y>.6?-.18:.06;
        for(let j=0;j<5;j++){
          const u=x+offset+(j%2?.47:-.48);
          k.box(u,y-.031,z-.44+j*.22,.013,.065,.205,walnut,'wood');
        }
        for(const u of [-1,0,1]){
          k.box(x+u*w*.365,y-.192,z+.579,.409,.086,.041,deep,'metal');
          k.box(x+u*w*.365,y-.198,z+.601,.34,.026,.009,glow,'emit');
        }
        // 仅拦座阶外侧。中间六级窄踏步不加整块阻挡。
        contact(x+Math.sign(x-763.69)*(w-.06)/2,z,.06,d,base,y-base);
        contact(x,z+d/2-.025,w,.05,base,y-base);
      }
    }
    for(const x of [758.74,761.18,762.89,764.49,766.2,768.64])k.cyl(x,.855,415.59,.038,1.58,pine);
    for(const s of sides){
      const x=763.69+s*2.86;
      for(const y of [1.29,1.63])k.box(x,y,415.59,4.24,.052,.054,pine,'metal');
      k.box(x,1.689,415.59,4.298,.066,.103,oak,'wood');
      for(const dx of [-1.95,-.83,.83,1.95])k.box(x+dx,1.46,415.59,.026,.32,.041,brass,'metal');
      contact(x,415.59,4.24,.09,base,1.58);
    }
    // 同一圆角折线同时生成浅池石沿和各段碰撞，不把弧角补成实心方块。
    const {x,z,w,d,r,rim}=pool;
    const edge=[];
    for(let j=0;j<4;j++)for(let i=0;i<=6;i++){
      const ang=(j+i/6)*pi/2;
      const u=(j===0||j===3?1:-1)*(w/2-r),v=(j<2?1:-1)*(d/2-r);
      const px=u+Math.cos(ang)*(r-rim/2),pz=v+Math.sin(ang)*(r-rim/2);
      edge.push([px+x,pz+z]);
    }
    // A shallow enamel basin. Vertex colours deepen through the centre;
    // the continuous coping encloses the perimeter of the water surface.
    const pos=[0,0,0],rgb=[.049,.343,.391],idx=[],n=edge.length;
    for(let ring=0;ring<2;ring++)for(const [u,v] of edge){
      const scale=ring?1:.788;
      pos.push((u-x)*scale,0,(v-z)*scale);
      if(ring)rgb.push(.321,.749,.648);
      else rgb.push(.066,.508,.538);
    }
    for(let i=0;i<n;i++){
      const a=i+1,b=(i+1)%n+1;
      idx.push(0,b,a,a,b,b+n,a,b+n,a+n);
    }
    const basin=new THREE.BufferGeometry();
    basin.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    basin.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    basin.setIndex(idx);basin.computeVertexNormals();
    // Dedicated gloss batch keeps local metre coordinates for the ripple field.
    const surface=new THREE.Mesh(basin,new THREE.MeshStandardMaterial({
      vertexColors:true,roughness:.17,metalness:0
    }));
    surface.material.tideSurface={kind:'gloss',poolSurface:true};
    surface.position.set(x,.344,z);
    surface.receiveShadow=true;
    k.root.add(surface);
    for(let i=0;i<edge.length;i++){
      const [a,b]=edge[i],[e,f]=edge[(i+1)%edge.length];
      const u=(a+e)/2,v=(b+f)/2,l=Math.hypot(a-e,b-f)+.034,angle=Math.atan2(b-f,e-a);
      k.box(u,.185,v,l,.25,rim,ash,'stone',angle);
      k.box(u,.304,v,l,.111,rim+.012,pine,'metal',angle);
      k.box(u,.364,v,l,.022,rim+.019,brass,'metal',angle);
      const cuts=Math.ceil((l-.034)/1.16);
      for(let j=0;j<cuts;j++){
        const offset=(j+.5)/cuts-.5;
        k.box(u+offset*(e-a),.395,v+offset*(f-b),(l-.034)/cuts+(cuts===1?.034:-.012),
          .05,rim+.041,ivory,'stone',angle);
      }
      contact(u,v,l,rim,base,.42-base,angle);
    }
    for(let i=0;i<5;i++){
      const u=779.17+i*1.55,v=416.39+.33*Math.cos(i*1.7),h=.28+.175*(2-Math.abs(i-2));
      k.cyl(u,.361,v,.275,.039,deep);
      k.cyl(u,.401,v,.231,.049,brass,'metal',0,0,.72);
      k.cyl(u,.462,v,.111,.098,blue);
      k.cyl(u,.528,v,.131,.045,brass);
      const count=i===2?6:4;
      for(let j=0;j<count;j++){
        const a=2*pi*j/count+.243*i;
        cascade(k,u,v,a,.493+.12*h+.062*Math.cos(j*3.5+i),h*.815);
      }
      k.cyl(u,.545+h*.57,v,.033,h*1.14,0xb7e6e4,'gloss',0,0,.435);
      k.ellipse(u,.565+h*1.14,v,.054,.085,.054,0xe0f9eb,'gloss');
    }
  }
  function build(scene,city,contacts,shell,registerPier){
    const root=new THREE.Group(),k=new TIDE_KIT.Kit(root,0,true);
    k.readableBack=true;
    root.name='镜湖 · 城市音乐厅';
    lakeside(k,contacts,shell);
    roof(k);
    k.readableBack=false;
    for(const f of faces){
      const {x,z,yaw,length}=f;
      k.at(x,0,z,yaw,()=>{
        k.box(0,3.095,-.19,length,.306,.34,pine);
        k.box(0,3.194,-.017,length,.066,.03,brass,'metal');
        k.box(0,2.97,-.021,length,.037,.036,glow,'emit');
        lintel(k,f);
        if(f.z===412){
          // Brass-edged walnut canopy on paired cantilever brackets.
          k.box(0,3.081,.617,5.76,.134,1.341,deep,'metal');
          k.box(0,3.156,1.279,5.797,.089,.082,brass,'metal');
          for(let j=0;j<9;j++)k.box(0,2.994,.075+j*.135,5.521,.054,.109,j%3?walnut:oak,'wood');
          for(const side of sides){
            const u=side*2.446;
            k.beam([u,2.362,.073],[u,2.967,1.128],.043,bronze,'metal',true);
            k.box(u,1.563,.095,.141,2.871,.171,pine,'metal');
            k.box(u,.31,.1,.235,.496,.235,brass,'metal');
            k.box(side*1.042,2.958,.935,1.674,.028,.052,glow,'emit');
          }
        }
      });
      frontage(f,0,(u,v,w,t)=>{
        const x=Math.floor(u),z=Math.floor(v);
        const panel={get broken(){return shell.broken||BuildingDamage.open(JinghuSite.music,0,x,z);}};
        contacts.cityPart(u,v,w,wallDepth,0,2.97,yaw,false,panel);
        k.at(u,0,v,yaw,()=>{
          const pier=Math.abs(t)>length/2-1||Math.abs(t)>3&&Math.floor(t)%4===0;
          if(pier){
            k.box(0,1.494,0,w,2.988,.186,stone);
            const side=Math.abs(Math.sin(yaw))>.5;
            registerPier?.(panel,u,v,side?.186:w,side?w:.186);
          }
          else{
            k.box(0,.19,0,w,.38,.168,blue);
            k.glass(0,1.661,0,w,2.57,glass);
            k.box(w/2-.035,1.59,0,.068,2.81,.15,pine,'metal');
            k.box(0,2.55,0,w,.083,.11,brass,'metal');
          }
        });
      });
    }
    k.finish();
    root.traverse(o=>{
      if(o.isMesh)o.userData.buildingShell=true;
      if(o.material?.name==='T1 tint'){
        const m=o.material;
        o.material=m.clone();
        o.material.tideSurface=m.tideSurface;
        o.material.opacity=1-(1-m.opacity)**2;
        o._facadePane=true;
      }
    });
    return root;
  }

  function envelope(p,k,contacts){
    const high=p.ceilY-p.floorY;
    for(const f of faces)frontage(f,p.level,(x,z,w,t)=>{
      const panel=PartIndex.recordPanel(p,Math.floor(x),Math.floor(z),true);
      contacts.wall(p,x,high/2,z,w,high,wallDepth,f.yaw,panel);
      // 首层外部已有玻璃幕墙，只补内窗台。上层沿厅檐布置吸声窗裙。
      k.object(panel,()=>k.at(x,0,z,f.yaw,()=>{
        const pier=Math.abs(t)>f.length/2-1||Math.abs(t)>3&&Math.floor(t)%4===0;
        k.box(0,.168,0,w,.336,wallDepth-.008,pine);
        k.box(0,.342,0,w,.036,wallDepth,brass,'metal');
        if(!p.level)return;
        if(pier)k.box(0,high/2,0,w,high,wallDepth-.018,stone);
        else{
          k.glass(0,high/2,0,w,high,glass);
          k.box(w/2-.035,high/2,0,.069,high,.171,bronze,'metal');
        }
      }));
    });
  }

  function floors(p,k,contacts,cameraPlan){
    const holes=verticalOpenings(p,p.level>0);
    if(p.court)holes.push(p.court);
    // 两层同时可见。按实际板块登记绝对标高，楼座板底也就是池座的侧廊顶棚。
    const top=p.floorY+p.surfaceY;
    slabPanels3(p.x0,p.y0,p.x1+1,p.y1+1,holes,(l,t,r,b)=>{
      k.box((l+r)/2,p.surfaceY-p.deckDepth/2,(t+b)/2,r-l,p.deckDepth,b-t,p.level?honey:stone);
      cameraPlan.slabs.push(slabBox3(l,t,r,b,top-p.deckDepth,top));
    });
    if(p.level!==1){
      const ceiling=verticalOpenings(p,p.level<p.storeys-1);
      slabPanels3(p.x0,p.y0,p.x1+1,p.y1+1,ceiling,(l,t,r,b)=>{
        cameraPlan.slabs.push(slabBox3(l,t,r,b,p.ceilY,p.ceilY+.196));
        k.box((l+r)/2,p.ceilY-p.floorY+.098,(t+b)/2,r-l,.196,b-t,p.level?oak:stone);
      });
    }
    for(const {x0,x1,z0,z1,y,type,runs} of p.musicSteps){
      const x=(x0+x1)/2,z=(z0+z1)/2,w=x1-x0,d=z1-z0;
      const isRow=type==='row',isStage=type==='stage';
      k.box(x,y/2,z,w,y,d,isStage?honey:isRow?walnut:rug,'wood');
      if(isRow){
        k.box(x,y+.002,z,2.48,.004,d,rug,'cloth');
        for(const s of sides){
          k.box(x+s*8.31,y+.002,z,1.38,.004,d,rug,'cloth');
          for(const off of [1.2,7.67])k.box(x+s*off,y+.007,z0+.082,.038,.01,.118,glow,'emit');
        }
      }
      if(isStage||type==='tread')k.box(x,y-.024,z1,w,.028,.014,brass,'metal');
      if(isStage){
        k.box(x,.059,z1,w,.087,.046,walnut,'wood');
        for(let j=-11;j<=11;j++)k.box(x+j*.75,y*.5,z1,.02,y-.12,.033,walnut,'wood');
      }
      if(!contacts)continue;
      // 承载层用相对标高，镜头沿同一块实心踏面以世界标高做射线相交。
      contacts.room(p).cover(ContactMath.shape(p,x,z,w,d,0,y,0,false));
      p.slabs.push(slabBox3(x0,z0,x1,z1,p.floorY,p.floorY+y));
      // 仅挡住高差大于一级的侧面。踏步前缘保持连通，不会卡住上楼时前探的鼻尖。
      if(y>p.surfaceY+p.stepLimit){
        for(const s of sides)contacts.bayFixture(p,x+s*(w/2-.026),z,.052,d,0,y,0,false);
      }
      if(isStage){
        contacts.bayFixture(p,x,z0+.026,w,.052,0,y,0,false);
        let left=x0;
        for(const [l,r] of [...runs,[x1,x1]]){
          if(l>left)contacts.bayFixture(p,(l+left)/2,z1-.026,l-left,.052,0,y,0,false);
          left=r;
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
            k.box(0,.036,.03,.423,.072,.368,black,'metal');
            k.box(0,.19,.03,.28,.285,.243,black,'metal');
            k.box(0,.298,0,.538,.06,.47,walnut,'wood');
            k.pad(0,.379,-.038,.516,.14,.46,rose);
            k.box(0,.649,.219,.556,.736,.13,velvet,'cloth');
            k.pad(0,.765,.13,.467,.404,.099,rose);
            k.box(0,.942,.289,.207,.032,.014,brass,'metal');
            for(const s of sides){
              k.box(s*.267,.443,.063,.042,.254,.212,walnut,'wood');
              k.box(s*.273,.601,-.021,.053,.079,.478,walnut,'wood');
            }
          });
          if(contacts)contacts.wall(p,x,rise+.51,z,.594,1.02,.551,yaw,row);
        }
      });
      if(contacts)row.roomBounds=contacts.bounds(row);
    }
  }

  // 台上与门厅展柜采用同一把大提琴，琴凳和谱架只在演奏席装配。
  function cello(k){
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
  }
  function instrument(k,x,y,z,p,contacts,owner){
    const a=x<C?.57:-.57;
    if(contacts){
      const c=Math.cos(a),s=Math.sin(a);
      const piece=(u,v,w,d,low,top,round=false)=>contacts.bayFixture(p,
        x+c*u+s*v,z-s*u+c*v,w,d,y+low,y+top,a,round,owner);
      piece(0,0,.692,.257,.13,1.11);
      piece(0,0,.066,.066,0,.27,true);
      piece(0,.04,.158,.169,1.08,1.70);
      piece(0,-.365,.474,.474,.42,.53,true);
      piece(0,-.365,.09,.09,0,.44,true);
      piece(.473,.23,.072,.072,0,.95,true);
      piece(.473,.245,.415,.056,.84,1.16);
    }
    k.at(x,y,z,a,()=>{
      cello(k);
      k.cyl(0,.475,-.365,.237,.11,black,'cloth');
      k.cyl(0,.236,-.365,.04,.47,black);
      k.cyl(.473,.473,.23,.031,.94,black);
      k.box(.473,1,.25,.415,.318,.034,black,'metal');
      k.box(.473,1,.227,.382,.269,.012,ivory);
    });
  }
  function belt(k,p,contacts,a){
    const {x,z,d,w,low,h}=a;
    for(const s of sides){
      const v=z+s*(d/2-.028);
      function piece(y,r,height,color){
        k.cyl(x,y,v,r,height,color);
        if(contacts)contacts.bayFixture(p,x,v,r*2,r*2,y-height/2,y+height/2,0,true,a);
      }
      piece(.043,.14,.054,pine);
      piece(.078,.116,.026,bronze);
      piece(.477,.025,.79,brass);
      piece(.893,.055,.116,pine);
      piece(.955,.052,.012,brass);
    }
    // 拉带只挡住与它同高的物体，鼠身和低机位可从下方通过。
    k.box(x,low+h/2,z,w,h,d-.07,velvet,'cloth');
    k.box(x,low+h-.01,z,w+.002,.008,d-.07,brass,'metal');
    if(contacts)contacts.bayFixture(p,x,z,w,d-.07,low,low+h,0,false,a);
  }
  function serviceCabinet(k,w,h,d,archive){
    k.box(0,h/2,-d/2+.038,w,h,.076,pine);
    for(const s of sides)k.box(s*(w/2-.032),h/2,0,.064,h,d,walnut,'wood');
    for(const y of [.217,h-.033])k.box(0,y,0,w,.066,d,oak,'wood');
    k.box(0,h-.075,.194,w-.18,.017,.065,glow,'emit');
    if(archive){
      // 分格票据抽屉，上层收存按场次装订的节目册。
      k.box(0,1.244,0,w,.061,d,oak,'wood');
      for(let i=-2;i<=2;i++)for(let j=0;j<4;j++){
        const u=i*.554,y=.365+j*.242;
        k.box(u,y,0,.546,.231,d-.035,walnut,'wood');
        k.box(u,y+.026,d/2,.213,.084,.025,brass,'metal');
        k.box(u,y+.026,d/2+.014,.186,.06,.007,ivory);
        k.box(u,y-.053,d/2+.016,.147,.021,.046,bronze,'metal');
      }
      for(let i=-11;i<=11;i++){
        const height=.461+(i*i%3)*.055,x=i*.118;
        k.box(x,1.275+height/2,.027,.109,height,.383,[pine,rose,blue,oak][(i+11)%4],'cloth');
        k.box(x,1.395,.222,.08,.119,.01,ivory);
        k.box(x,1.46,.223,.08,.012,.012,brass,'metal');
      }
    }else{
      // 挂衣杆、号签、空衣架与暂存的外套。
      k.beam([-w/2,1.88,0],[w/2,1.88,0],.029,brass);
      for(let j=-4;j<=4;j++){
        const u=j*.294;
        k.beam([u,1.897,0],[u,1.742,0],.012,bronze);
        for(const s of sides)k.beam([u,1.75,0],[u,1.605,s*.25],.019,oak,'wood');
        if(j===-2||j===3)continue;
        const c=[velvet,blue,deep,honey][(j+4)%4],drop=j%2?.87:1.046;
        k.pad(u,1.67-drop/2,0,.19,drop,.467,c);
        k.pad(u+.007,1.298,.212,.164,.643,.099,c,-.14);
        k.box(u,1.555,.265,.133,.102,.019,ivory);
        k.box(u,1.555,.277,.074,.014,.006,bronze);
      }
    }
  }
  function foyerExhibit(k,w,h,d,strings){
    k.box(0,.247,0,w,.206,d,walnut,'wood');
    k.box(0,.358,0,w,.024,d,brass,'metal');
    k.box(0,h-.032,0,w,.064,d,walnut,'wood');
    k.box(0,h-.077,0,w-.11,.025,.081,glow,'emit');
    k.box(0,(h+.32)/2,-d/2+.015,w,h-.36,.03,strings?pine:velvet);
    for(const s of sides){
      k.box(s*(w/2-.025),(h+.32)/2,d/2-.026,.05,h-.36,.05,brass,'metal');
      k.glass(s*(w/2-.025),(h+.32)/2,0,d,h-.36,glass,s*pi/2);
    }
    k.glass(0,(h+.32)/2,d/2,w-.06,h-.36,glass);
    if(strings)k.at(0,.371,0,0,()=>cello(k));
    else{
      for(const side of sides)k.at(side*.359,1.263,0,side*.09,()=>{
        k.box(0,0,-.031,.71,1.02,.073,walnut,'wood');
        k.box(0,0,.012,.67,.973,.021,ivory);
        // 手稿展出纸张、五线谱底格与题签。
        k.box(0,.361,.025,.391,.027,.008,bronze);
        for(let j=0;j<6;j++)for(let i=0;i<5;i++)
          k.box(0,.26-j*.116-i*.014,.025,.558,.004,.006,ash);
      });
    }
    k.sign(0,.235,d/2+.005,1.38,.166,strings?'乐团馆藏  ·  大提琴':'乐团档案  ·  总谱手稿','',0,'#153738','#f5dea6',null);
  }
  // 台面、节目单及候场坐墩都跟随各自家具的碰撞和损毁记录。
  function lobbyFurniture(p,k,contacts){
    for(const o of p.objs){
      if(!o.foyer||o.broken||o._hidden)continue;
      const x=o.x+o.w/2,z=o.y+.5,w=o.w-.1;
      const stand=o.foyer==='programme',bench=o.foyer==='wait',host=o.foyer==='welcome';
      const cabinet=o.foyer==='archive'||o.foyer==='cloakRail';
      const exhibit=o.foyer==='celloCase'||o.foyer==='folioCase';
      const d=cabinet?.634:exhibit?.73:bench?.78:stand?.56:.86;
      const h=cabinet?2.074:exhibit?2.222:bench?.455:stand?1.47:1.018;
      contacts.wall(p,x,h/2,z,w,h,d,0,o);
      o.roomBounds=contacts.bounds(o);
      k.object(o,()=>k.at(x,0,z,0,()=>{
        k.box(0,.096,0,w-.19,.15,d-.16,deep);
        k.box(0,.165,0,w-.09,.033,d-.06,brass,'metal');
        if(cabinet)return serviceCabinet(k,w,h,d,o.foyer==='archive');
        if(exhibit)return k.at(0,0,0,pi,()=>foyerExhibit(k,w,h,d,o.foyer==='celloCase'));
        if(bench){
          k.box(0,.24,0,w,.126,d,walnut,'wood');
          for(const s of [-1,0,1])k.pad(s*w/3,.376,0,w/3-.014,.161,d,s?pine:blue);
          return;
        }
        if(stand){
          k.box(0,.825,.098,w-.07,1.31,.14,pine);
          k.sign(0,1.31,.012,w-.105,.236,'节目单','',pi,'#193f42','#f2daa6',null);
          for(let i=0;i<3;i++){
            const y=.38+i*.297;
            for(const s of sides){
              k.box(s*.175,y+.11,-.046,.31,.335,.049,[[ivory,rose],[honey,pine],[blue,stone]][i][s<0?0:1],'matte',0,.27);
              k.box(s*.175,y+.144,-.091,.208,.016,.018,brass,'metal',0,.27);
            }
            k.box(0,y-.043,-.093,w-.035,.042,.339,walnut,'wood');
            k.box(0,y+.018,-.235,w-.032,.109,.036,brass,'metal');
          }
          return;
        }
        k.box(0,.556,0,w-.05,.76,d-.083,host?pine:walnut,'wood');
        const count=Math.round(w/.13);
        for(let i=0;i<count;i++)k.box((i+.5-count/2)*w/count,.551,-.394,.052,.734,.043,
          host?blue:i%3?oak:honey,'wood');
        k.box(0,.928,0,w-.028,.049,d-.028,brass,'metal');
        k.box(0,.984,0,w,.068,d,ivory);
        k.box(0,.886,-.408,w-.11,.016,.017,glow,'emit');
        if(host){
          k.sign(0,.565,-.433,1.27,.372,'问  询','INFORMATION',pi,'#123846','#fff3cf',null);
        }
        // 面向工作人员的小终端和朝向观众的验票读头。
        for(const a of host?[.32]:[-.91,.93]){
          k.box(a,1.044,.144,.28,.044,.21,black);
          k.box(a,1.138,.144,.044,.21,.055,bronze);
          k.box(a,1.273,.144,.426,.259,.043,deep,'metal',0,-.15);
          k.box(a,1.274,.17,.394,.226,.008,blue,'gloss',0,-.15);
          k.box(a-.29,1.068,-.216,.136,.10,.207,pine,'metal',0,.28);
          k.box(a-.29,1.121,-.196,.115,.008,.127,0x8fd0c0,'emit',0,.28);
        }
        for(let i=0;i<3;i++)k.box(host?-.54:.02,1.031+i*.019,-.045,.257,.018,.334,
          [rose,stone,blue][i],'matte',i*.08);
      }));
    }
  }
  function foyer(p,k,contacts){
    k.readableBack=false;
    lobbyFurniture(p,k,contacts);
    // 门内的吸尘地垫咬进石材，地坪只留两道窄铜线。
    k.box(773.5,.021,393.32,2.86,.009,1.73,pine,'cloth');
    for(let i=-9;i<=9;i++)k.box(773.5,.027,393.32+i*.083,2.72,.004,.014,blue);
    for(const s of sides){
      const x=C+7*s,west=s<0;
      k.box(C+2.36*s,.023,M,.036,.009,19.87,brass,'metal');
      // 服务窗口的背墙与遮光檐。员工通道位于柜后，两端都可出入。
      k.box(x,1.47,397.824,5.86,2.9,.049,pine);
      for(const j of sides)for(let i=0;i<8;i++)
        k.box(x+j*(1.8+i*.144),1.46,397.78,.061,2.89,.063,i%3?oak:honey,'wood');
      k.sign(x,2.329,397.767,3.36,.684,west?'票  务':'寄  存',west?'BOX OFFICE':'CLOAKROOM',pi,
        '#123e44','#fff1cc',null);
      k.box(x,2.872,396.93,4.39,.13,1.77,walnut,'wood');
      k.box(x,2.795,396.118,4.39,.044,.144,brass,'metal');
      k.box(x,2.794,396.6,3.92,.029,.094,glow,'emit');
      // 开演时间与观众入场的城市时钟一致。两幅对开节目海报面向东西横廊。
      const u=x-.75*s;
      k.box(u,1.503,400.775,4.53,1.899,.086,brass,'metal');
      k.box(u,1.503,400.829,4.466,1.84,.055,west?deep:velvet);
      const sun=west?honey:brass;
      k.cyl(u-1.25,1.58,400.867,.604,.019,sun,'metal',pi/2);
      for(let i=0;i<11;i++){
        const h=.45+.65*Math.pow(Math.cos(.34*i),2);
        k.box(u-1.935+.135*i,.766+h*.5,400.886,.079,h,.021,i%2?walnut:bronze,'wood');
      }
      const bg=west?'#112f38':'#662636';
      k.sign(u+.8,1.727,400.872,2.41,.733,west?'镜湖弦乐午场':'城市交响夜场',
        west?'14:00   ·   二层交响乐厅':'19:00   ·   二层交响乐厅',0,bg,'#fff4d4',null);
      k.box(u+.8,1.17,400.871,2.28,.021,.022,brass);
      k.box(u,2.505,400.819,4.6,.052,.241,walnut,'wood');
      k.box(u,2.47,400.902,4.47,.021,.04,glow,'emit');
      // 进门沿南北通道即能辨认西侧电梯和东侧楼梯。
      const v=west?769.36:776.64;
      k.at(v,0,399.31,-s*pi/2,()=>{
        k.box(0,1.58,0,2.08,1.18,.106,pine);
        k.sign(0,1.58,.063,1.99,1.10,west?'客梯  2F / 3F':'楼梯  2F / 3F',
          west?'西厅  ·  票务旁':'东厅  ·  寄存旁',0,'#143c40','#fff3d2',null);
      });
    }
  }
  function fittings(p,k,contacts,cameraPlan){
    for(const a of p.musicFittings){
      const {type,x,z,w,d,h,low}=a,y=low+h/2;
      if(type==='cello'){instrument(k,x,low,z,p,contacts,a);continue;}
      if(type==='belt'){belt(k,p,contacts,a);continue;}
      if(contacts)contacts.bayFixture(p,x,z,w,d,low,low+h,0,type==='column',a);
      else if(p.floorY+low+h>cameraPlan.floorY&&p.floorY+low<cameraPlan.ceilY){
        // 管风琴上部穿过中庭，楼座回望时仍需要挡住镜头。
        cameraPlan.slabs.push(slabBox3(x-w/2,z-d/2,x+w/2,z+d/2,p.floorY+low,p.floorY+low+h));
      }
      if(type==='column'){
        k.cyl(x,y,z,w*.5,h,stone,'stone');
        k.cyl(x,.19,z,w*.53,.38,brass);
      }else if(type==='rail'||type==='divider'){
        k.box(x,y,z,w,h,d,walnut,'wood');
        k.box(x,low+h,z,w+.03,.059,d+.029,brass,'metal');
      }else if(type==='sound'||type==='partition'){
        k.box(x,y,z,type==='sound'?w-.2:w,h,d,type==='sound'?walnut:stone);
        if(type==='sound'){
          // 斜木条的外沿收在吸声墙的实际碰撞宽度内。
          for(let i=0;i<9;i++)k.box(x,y,z+(.5-(i+.5)/9)*d,w-.12,h-.073,d/9-.08,i%2?oak:honey,'wood',.18);
        }
      }else if(type==='organ'){
        k.box(x,y,z-.21,w,h,d*.44,walnut,'wood');
        for(let i=-27;i<=27;i++){
          const u=x+i*(w-.48)/54,H=3.22+.46*Math.cos(i*.31);
          k.box(u,low+H/2,z,.235,H,.29,i%2?copper:oak,'wood',i*.013);
          if(Math.abs(i)>15)continue;
          const length=1.88+1.45*Math.abs(Math.sin((i+15)*pi/10))+.48*Math.cos(i*pi/16);
          k.cyl(u,low+.3+length/2,z+.254,.118,length,brass);
          k.cyl(u,low+.31+length,z+.254,.126,.055,bronze);
          k.box(u,low+.66,z+.376,.142,.13,.029,walnut);
        }
      }else if(type==='curtain'){
        for(let j=0;j<9;j++)k.box(x+(j-4)*.176,y,z,.19,h,.312+.119*Math.sin(j),j%2?rose:velvet,'cloth');
      }
    }
    if(!p.level)foyer(p,k,contacts);
    if(p.level===2){
      for(const v of [395.27,397.27,399.27])for(let i=-2;i<=2;i++){
        const x=C+i*3.13,h=1.91+(v-395.27)*.219-.18*i*i;
        const pitch=-.14,roll=-i*.127;
        k.box(x,h,v,3.04,.134,1.56,honey,'wood',0,pitch,roll);
        ContactMath.inclinedBox(cameraPlan.slabs,cameraPlan.slabs.length,
          {x,y:p.floorY+h,z:v},3.04,.134,1.56,0,pitch,roll);
        for(const s of sides)k.cyl(x+s*.77,(h+3.38)/2,v,.019,3.38-h,bronze);
        k.box(x,h-.08,v+.18,1.63,.024,.083,glow,'emit');
      }
    }
  }

  function interior(plan,group,contacts,owned,peer){
    const root=TIDE_KIT.branch(group,'镜湖 · '+plan.programLabel);
    const far=peer?TIDE_KIT.branch(root,'音乐厅 · 挑空对层'):null;
    if(far)group.userData.musicPeer=far;
    for(const p of [plan,peer]){
      if(!p)continue;
      const layer=p===plan?root:far,k=new TIDE_KIT.Kit(layer,0);
      k.readableBack=true;
      const physics=p===plan?contacts:null;
      if(physics)envelope(plan,k,contacts);
      k.at(0,p.floorY-plan.floorY,0,0,()=>{
        floors(p,k,physics,plan);
        seats(p,k,physics);
        fittings(p,k,physics,plan);
      });
      k.finish();
      for(const child of layer.children)if(child._kitBaked)owned.geos.push(child.geometry);
    }
    // 非剧情时和三层俯看时也能看到同一座指挥台。第四章演出时由场景道具接管。
    const stage=plan.stageCenter?plan:peer?.stageCenter?peer:null;
    if(stage){
      const {x,z,rise}=stage.stageCenter;
      const instrument=plan.musicStand=StoryExhibits.build('concert');
      instrument.position.set(x,stage.floorY-plan.floorY+rise,z);
      (stage===plan?root:far).add(instrument);
      instrument.traverse(o=>{
        if(o.geometry?.lods)for(const level of o.geometry.lods)owned.geos.push(level.geometry);
      });
      if(stage===plan){
        const owner={pivot:instrument};
        for(const part of StoryExhibits.concertBodies){
          const low=rise+part.low;
          contacts.bayFixture(plan,x+part.x,z+part.z,part.w,part.d,low,low+part.h,0,!!part.round,owner);
        }
      }
    }
  }
  return {build,interior};
})();
