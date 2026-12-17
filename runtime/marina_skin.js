// 帆影汇外立面。局部原点和每层的室内平面一致，南边朝向客运码头。
// 每跨真玻璃、窗框和遮阳片共享一份破坏记录，内外看见同一片幕墙。
const TIDE_MARINA_SKIN=(()=>{
  'use strict';
  const m=TIDE_MARINA_FORM,{Kit,branch,PI}=TIDE_KIT;
  const porcelain=0xf4edda,stone=0xd9d1b9,brass=0xc2874e,champagne=0xe8ba7e,
    spruce=0x183948,deep=0x0c2b39,cyan=0x82ced5,light=0xffe7b5,white=0xfffdf2,cedar=0x985933;
  const up=[0,1,0],down=[0,-1,0],sin=Math.sin,cos=Math.cos;
  function edges(level,each){
    const contour=m.contour(level);
    for(let i=0;i<contour.length;i++){
      const [ax,az]=contour[i],[bx,bz]=contour[(i+1)%contour.length];
      const len=Math.hypot(bx-ax,bz-az),dx=(bx-ax)/len,dz=(bz-az)/len;
      const yaw=Math.atan2(-dz,dx),nx=dz,nz=-dx;
      each({ax,az,bx,bz,len,dx,dz,nx,nz,yaw});
    }
  }
  // Divide the straight portions at the exact sides of the entrance jambs.
  function spans(level,each){
    let n=0;
    edges(level,e=>{
      const {ax,az,dx,dz,nx,nz,yaw,len}=e;
      const cuts=[0,len];
      for(const g of m.gates){
        if(g.level!==level)continue;
        const u=g.x-ax,v=g.z-az,t=u*dx+v*dz;
        if(Math.abs(u*nx+v*nz)<.001&&t>0&&t<len)cuts.push(t-g.width/2,t+g.width/2);
      }
      cuts.sort((a,b)=>a-b);
      for(let i=1;i<cuts.length;i+=2){
        const length=cuts[i]-cuts[i-1],count=Math.max(1,Math.round(length/(level<3?1.8:1.54)));
        for(let j=0;j<count;j++){
          const width=length/count,t=cuts[i-1]+width*(j+.5);
          each({x:ax+t*dx,z:az+t*dz,nx,nz,dx,dz,width,yaw,level,n:n++});
        }
      }
    });
  }
  const litFloors=[];
  function update(){
    const on=(DAY3.view?.lamps||0)>.14;
    for(const g of litFloors)g.visible=on;
  }
  function storey(parent,level,addPane){
    const y=level*m.storey,office=level>=3;
    const facade=branch(parent,(level+1)+'F · 玻璃幕墙',0,y,0);
    const lining=branch(facade,'内衬与展窗'),k=new Kit(facade,0),b=new Kit(lining,0);
    const afterDark=branch(lining,'夜间橱窗'),nights=new Kit(afterDark,0);
    litFloors.push(afterDark);
    spans(level,p=>{
      const {x,z,yaw,width:w,n}=p,o=addPane(p);
      const joint=!office&&z<.01&&x>24.25&&x<63;
      const entry=!office&&Math.abs(x-37.5)<4.4&&(z<.1||z>38.9);
      const shade=office?[0x326571,0x3b6a73,0x29545e,0x315e69]:
        [0x1d4658,0x235467,0x194754,0x204757];
      k.object(o,()=>k.at(x,0,z,yaw,()=>{
        k.box(0,1.547,0,w-.027,3.033,.032,office?0x7baab1:0x70a2b3,entry||office||n%9!==1?'glass':'tint');
        k.box(-w/2,1.59,0,.054,3.18,.127,spruce,'metal');
        k.box(0,.068,0,w,.115,.093,deep,'metal');
        if(!entry&&!joint){
          // Fins fold gradually toward the water. Slender at the base,
          // deeper close to the upper edge of the windows.
          const reach=office?.28:.37+.21*cos(.19*x+.177*z+level*.65);
          const slant=office?.048:.24*cos(x*.113+z*.133+level*.78);
          const l=-w*.49;
          const coords=[[l,.085,-.064],[l,.085,-.083],[l+slant,2.994,-reach],[l+slant,2.994,-.055]];
          k.panel(coords,[1,0,0],office?.038:.057,n%3===0?champagne:brass,'metal');
          if(n%3===0||!office&&n%2===0)k.beam(coords[1],coords[2],.023,champagne,'metal',true);
          k.box(0,office?2.28:2.54,0,w,.054,.081,brass,'metal');
        }
        if(!office&&level===0&&n%5===0&&!entry){
          k.box(0,.269,.068,w,.39,.13,stone,'stone');
          k.box(0,.485,.025,w,.042,.147,brass,'metal');
        }
      }));
      const key=Math.floor(n/3)+2*level,mask=(key*13+n*11)%19;
      if(!entry&&!joint&&mask>(office?4:1)){
        // Separate tenants switch their lights in groups of three. These
        // are distant silhouettes only. Inside the real room takes over.
        const warm=key%3!==1||!office;
        nights.object(o,()=>nights.at(x,0,z,yaw,()=>{
          const color=warm?[0xefaf72,0xffd9a2,0xf4bd79,0xdea679][key%4]:
            [0x79adb5,0x73b0b3,0x91bbbe][key%3];
          const h=office?2.132:2.43;
          nights.box(0,1.51,.233,w-.124,h,.018,color,'emit');
          nights.box(0,2.62,.184,w-.115,.079,.043,warm?light:0xacdce3,'emit');
          if(key%7===1)for(let j=0;j<4;j++)
            nights.box(0,2.296-.168*j,.134,w*.92,.066,.022,0x705c49,'metal');
          if(n%4===2)nights.box(.21*w,1.285,.092,.066,2.411,.045,spruce,'metal');
          if(w>.75&&n%3!==1){
            const count=2+mask%3;
            for(let i=0;i<count;i++){
              const ht=.173+((11*i+mask)%7)*.054;
              nights.box(w*((i+.5)/count-.5),.83+ht/2,.104,w*.57/count,ht,.033,
                office?deep:i%2===0?0x463726:0x283c47,'matte');
            }
          }
        }));
      }
      b.object(o,()=>b.at(x,0,z,yaw,()=>{
        b.box(0,1.494,.275,w+.1,3.018,.033,shade[(n*7+level*13)%4],'pane');
        // Recessed lit ceiling strips and shop-window silhouettes remain
        // behind the glass until we load the actual interior at the door.
        if(!entry&&!joint&&(n%3!==1||!office)){
          b.box(0,2.39,.211,w*.88,.056,.048,n%5===0?cyan:light,'emit');
          const d=office?.19:.64;
          b.box(0,.56,.195,w*.84,d,.082,office?0x487077:n%4===0?0xb4764a:0x47626a,'matte');
          if(n%4===0)b.box(-w*.22,1.335,.164,.071,2.09,.053,stone,'metal');
        }
      }));
    });
    k.finish();b.finish();nights.finish();afterDark.visible=false;
    return lining;
  }

  // Offset the edge from the mean of its two face normals. Continuous
  // endpoints keep the swept soffit watertight down to the rounded bows.
  function rim(level,spacing=1.7){
    const line=[];
    edges(level,e=>{
      const n=Math.ceil(e.len/spacing);
      for(let i=0;i<n;i++)line.push({x:e.ax+e.dx*e.len*i/n,z:e.az+e.dz*e.len*i/n,nx:e.nx,nz:e.nz});
    });
    return line.map((p,i)=>{
      const q=line[(i+line.length-1)%line.length],s=1+q.nx*p.nx+q.nz*p.nz;
      const a=(q.nx+p.nx)/s,b=(q.nz+p.nz)/s;
      return {x:p.x,z:p.z,at:(d,y)=>[p.x+a*d,y,p.z+b*d]};
    });
  }
  function cornice(k,l){
    const top=(l+1)*m.storey,office=l>=3;
    const ring=rim(l).map(p=>{
      const {x,z}=p;
      const water=z/39,entry=Math.exp(-(((x-37.5)/5.1)**2));
      // The shoulders rise at opposite corners on the two main terraces.
      const wave=sin(x*.135+z*.102+l*1.72),near=x<28&&z<1;
      const shade=office?.51+.19*wave:
        (l===2?1.41:1.05)+.42*wave+.42*water+.32*sin(x*.049+z*.2+l);
      const span=near?Math.min(.6,shade):Math.max(.32,shade)*(z<1?1-.89*entry:1-.57*entry);
      const flare=office?.17*wave:((l===2?.42:.6)*wave+.27*cos(z*.3-x*.092))*(1-.91*entry);
      const lip=top+flare-.06,depth=office?.236:.396+.103*cos(x*.24+z*.214+l*.9);
      return {a:p.at(-.085,top-.076),b:p.at(span,lip),c:p.at(span-.083,lip-depth),
        d:p.at(-.073,top-.266),track:p.at(span+.015,lip-.045),trim:p.at(span-.067,lip-depth+.075),
        pinch:x>=24.25&&x<=63&&z<.1};
    });
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length];
      if(l<=2&&(a.pinch||b.pinch))continue;
      k.panel([a.a,b.a,b.b,a.b],up,.055,stone,'metal');
      k.panel([a.b,b.b,b.c,a.c],up,.023,porcelain,'metal');
      k.panel([a.d,a.c,b.c,b.d],down,.024,office?stone:cedar,'wood');
      k.beam(a.track,b.track,.029,champagne,'metal',true);
      k.beam(a.trim,b.trim,.021,light,'emit',true);
    }
  }

  function terrace(k,collider){
    const deck=m.storey*3,pts=rim(2,2.35);
    const [a,b]=m.gardenGate.map(x=>x-m.x0);
    const upright=(v,dy)=>[v[0],v[1]+dy,v[2]];
    function segment(v,w){
      const len=Math.hypot(w[0]-v[0],w[2]-v[2]);
      if(len<.012)return;
      const axis=Math.atan2(v[2]-w[2],w[0]-v[0]);
      k.panel([v,w,upright(w,.97),upright(v,.97)],[Math.sin(axis),0,Math.cos(axis)],.012,cyan,'glass');
      k.beam(v,w,.066,spruce,'metal',true);
      k.beam(upright(v,.99),upright(w,.99),.038,champagne,'metal',true);
      k.beam(v,upright(v,.99),.027,spruce,'metal',true);
      collider((v[0]+w[0])/2,(v[2]+w[2])/2,len+.025,axis);
    }
    for(let i=0;i<pts.length;i++){
      const p=pts[i],q=pts[(i+1)%pts.length];
      const v=p.at(-.14,deck+.11),w=q.at(-.14,deck+.11);
      // The station conservatory and terrace share one floor and a seven
      // metre opening. Trim both mesh and contacts to the actual jambs.
      if(!p.z&&!q.z&&v[0]<b&&w[0]>a){
        if(v[0]<a)segment(v,[a,v[1],v[2]]);
        if(w[0]>b)segment([b,w[1],w[2]],w);
      }else segment(v,w);
    }
  }

  // Two unequal, tensioned leaves. Their curved ridges peel away from a
  // narrow rooflight. All coordinates are physical, including the folded lip.
  function roof(k){
    k.panel(m.contour(4).map(([x,z])=>[x,15.917,z]),up,.166,0x5c8382,'metal');
    const middle=t=>17.4+3.8*sin(t*PI-.55);
    const shoulder=(s,t,u)=>{
      const e=Math.pow(Math.max(0,sin(t*PI)),.42);
      const x=6.8+56*t-4.6*u*sin(PI*t)*s;
      const w=s>0?15.1:14.6;
      const z=middle(t)+s*(.93+u*(w*(.23+.77*e)));
      const y=16.2+(s>0?2.75:1.85)*e*(1-u*.34)*(.71+.29*sin(PI*(t*1.8+s*.42)))+
        (.56*u*u+.11)*e+.23*sin(t*PI*2+s)*u;
      return [x,Math.max(16.22,y),z];
    };
    const shifted=(p,y)=>[p[0],p[1]+y,p[2]];
    for(let i=0;i<34;i++){
      const t=i/34,T=(i+1)/34;
      for(const s of [-1,1]){
        const f=(a,u)=>shoulder(s,a,u);
        for(let j=0;j<4;j++){
          const a=j/4,b=(j+1)/4,pts=[f(t,a),f(T,a),f(T,b),f(t,b)];
          const metal=j>0;
          k.panel(pts,up,.086,metal?(i%4?porcelain:0xe8e4d8):0x4c929d,metal?'metal':'tint');
          k.beam(pts[0],pts[3],.035,metal?white:champagne,'metal',true);
          if(!j||j===1)k.beam(pts[0],pts[1],.085,white,'metal',true);
        }
        const a=f(t,1),b=f(T,1);
        k.panel([a,b,shifted(b,-.297),shifted(a,-.297)],up,.025,porcelain,'metal');
        k.beam(shifted(a,-.26),shifted(b,-.26),.039,brass,'metal',true);
        if(i%2===0){
          const q=f(t,.89);
          k.beam([Math.min(58,Math.max(q[0],11)),16,Math.min(30,Math.max(q[2],8))],q,.092,white,'metal',true);
        }
      }
      const a=shoulder(-1,t,0),b=shoulder(-1,T,0),c=shoulder(1,T,0),d=shoulder(1,t,0);
      k.panel([a,b,c,d],up,.032,0x488099,'tint');
      k.beam(a,d,.058,champagne,'metal',true);
    }
    // Screened mechanical wells at the two shallow ends of the roof.
    for(const x of [14,52])for(const z of [10,28]){
      k.box(x,16.22,z,4.66,.49,2.92,0x42626b,'metal');
      for(let i=0;i<8;i++)k.box(x,16.48,z-1.29+.36*i,4.6,.16,.147,stone,'metal',0,.34);
    }
  }
  function motif(k,x,y,z,side){
    const o=[0,0,1];
    k.at(x,y,z,side===1?0:PI,()=>{
      k.panel([[-.07,.88,0],[-.07,-.45,0],[-.82,-.45,0]],o,.082,champagne,'metal');
      k.panel([[.057,.605,0],[.716,-.36,0],[.057,-.36,0]],o,.082,porcelain,'metal');
      k.beam([-.79,-.569,0],[-.322,-.724,0],.055,light,'emit',true);
      k.beam([-.322,-.724,0],[.783,-.572,0],.055,light,'emit',true);
    });
  }
  function portals(k){
    const brand=(x,y,z,s)=>{
      k.box(x,y,z,10.1,2.05,.189,spruce,'metal');
      for(const i of [-1,1])k.box(x,y+i*.985,z+s*.098,10.11,.074,.044,brass,'metal');
      motif(k,x-3.87*s,y,z+.144*s,s);
      k.sign(x+.87*s,y,z+.103*s,7.55,1.893,'帆 影 汇','FAN  YING    ·    HARBOUR  PLAZA',
        s===1?0:PI,'#143749','#fff1c8','');
    };
    brand(37.5,7.782,39.3,1);
    // The north wall now joins the indoor station. Only the waterside
    // has an exterior canopy and independent branching abutments.
    for(const s of [1]){
      const Z=s===1?39:0;
      for(const sign of [-1,1]){
        const x=37.5+sign*4.12;
        k.beam([x,.036,Z+s*.187],[x+sign*1.69,5.864,Z+s*.64],.176,porcelain);
        k.beam([x,.329,Z+s*.235],[x-sign*.75,5.844,Z+s*.47],.101,brass);
        k.cyl(x,.156,Z+s*.193,.257,.31,stone,'stone');
      }
      const v=(t,u)=>[37.5+(t-.5)*15.86,
        3.37+.497*sin(PI*t)+.359*(1-cos(2*PI*t))*u,
        Z+s*(.12+u*(.73+(s>0?1.04:3.4)*sin(PI*t)))];
      for(let i=0;i<30;i++){
        const t=i/30,T=(i+1)/30;
        const a=v(t,0),b=v(T,0),c=v(T,1),d=v(t,1);
        k.panel([a,b,c,d],up,.112,i>9&&i<20?cyan:porcelain,i>9&&i<20?'tint':'metal');
        k.beam(a,d,.048,brass,'metal',true);
        k.beam(d,c,.093,porcelain,'metal',true);
        const under=p=>[p[0],p[1]-.107,p[2]];
        k.beam(under(c),under(d),.022,light,'emit',true);
      }
    }
    // Fan of uprights to either side of the double-height indoor station.
    for(const side of [-1,1])for(let i=0;i<5;i++){
      const x=37.5+side*(3.18+i*.23);
      k.beam([x,4.85,-.17],[x+side*(.83+i*.92),9.45,-.52],.073,i%2?brass:porcelain,'metal',true);
    }
  }
  function clipHalf(pts,nx,nz,k){
    const out=[];
    let a=pts.at(-1),da=nx*a[0]+nz*a[1]-k;
    for(const b of pts){
      const db=nx*b[0]+nz*b[1]-k;
      if((da<0)!==(db<0)){
        const f=da/(da-db);
        out.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]);
      }
      if(db>=0)out.push(b);
      a=b;da=db;
    }
    return out;
  }
  function terraceDeck(k){
    // Cut out the elevator [22..25, 10..13] and stair [28..31, 8..13] shafts
    // so the 3F/4F exterior terrace slab never seals the vertical openings.
    const base=m.contour(2),band=clipHalf(clipHalf(base,0,1,8),0,-1,-13);
    const pieces=[
      clipHalf(base,0,-1,-8),
      clipHalf(base,0,1,13),
      clipHalf(band,-1,0,-22),
      [[22,8],[25,8],[25,10],[22,10]],
      [[25,8],[28,8],[28,13],[25,13]],
      clipHalf(band,1,0,31)
    ];
    for(const poly of pieces){
      if(poly.length>=3)k.panel(poly.slice().reverse().map(([x,z])=>[x,9.486,z]),up,.166,0xc6baa1,'stone');
    }
  }
  function build(parent,register,rail){
    const k=new Kit(parent,0),linings=[];
    for(let l=0;l<m.floors;l++){
      linings.push(storey(parent,l,register));
      cornice(k,l);
    }
    // Leave the central light well and core shafts free. The terrace extends to
    // the edge of the third storey while the workplace uses the smaller footprint.
    terraceDeck(k);
    terrace(k,rail);
    roof(k);
    portals(k);k.finish();
    return linings;
  }
  return {build,update};
})();
