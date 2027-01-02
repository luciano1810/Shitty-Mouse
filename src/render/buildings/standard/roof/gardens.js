// 花园的长轴、步道和主要植株在三档视距下保持一致。检修盖仍由 RoofFixtures 选址。
function roofGardens(geometry,terraces){
  const {boxC,cylY,cylBetween,capPoly,col3,ringY}=geometry;
  const iron=0x36514e,wood=0xab6334,stone=0xe0c797,tau=Math.PI*2;
  return function draw(b,top,R,place){
    const bb=FacadeShape.polyBBox(top.poly),y=top.y1,near=!!R?.site,far=!R;
    const q=(bb.w<bb.d?1:0)+(b.seed&8?2:0),yaw=q*Math.PI*.5;
    const w=q%2?bb.d:bb.w,d=q%2?bb.w:bb.d,c=Math.cos(yaw),s=Math.sin(yaw);
    const X=(u,v)=>bb.x0+bb.w*.5+c*u+s*v,Z=(u,v)=>bb.z0+bb.d*.5-s*u+c*v;
    const P=(u,h,v)=>[X(u,v),y+h,Z(u,v)];
    function box(u,h,v,a,t,l,color,rot=0){
      if(far)place('block','wall',X(u,v),y+h,Z(u,v),a,t,l,color,yaw+rot);
      else boxC(R.wall,X(u,v),y+h,Z(u,v),a,t,l,color,near?.91:.66,yaw+rot);
    }
    function item(kind,u,v,a,l,h){
      if(near)RoofPlan.item(R.site,kind,X(u,v),Z(u,v),q%2?l:a,q%2?a:l,y+h);
    }
    function round(u,h,v,r0,r1,t,color,n=8){
      cylY(R.wall,X(u,v),y+h,Z(u,v),r0,r1,t,color,near?.95:.71,n);
    }
    function rod(u,h,v,a,t,l,r,color){
      cylBetween(R.metal,...P(u,h,v),...P(a,t,l),r,color,near?1:.71,near?6:4);
    }
    function surface(poly,h,color,base){
      const outline=poly.map(([u,v])=>[X(u,v),Z(u,v)]);
      if(near&&base!=null)geometry.prism(R.wall,outline,y+base,y+h,color,.74,color,.93);
      else capPoly(R.wall,outline,y+h,color,near?.93:.68);
    }
    const fittings=near?(R.fittings??=new FixtureInstances()):null;
    function plant(u,h,v,k,rot){
      fittings.place(AtelierModels.model('sedum'),X(u,v),y+h,Z(u,v),k,k,k,yaw+rot);
    }
    function seat(u,v,h,face){
      if(near){
        fittings.place(AtelierModels.model('parkSeat'),X(u,v),y+h,Z(u,v),1,1,1,yaw+(face<0?Math.PI:0));
        item('rest',u,v,1.25,.42,h+.42);
      }else{
        box(u,h+.217,v,1.26,.434,.47,wood);
        if(!far)box(u,h+.58,v-face*.21,1.26,.35,.085,0xc68950);
      }
    }
    function tree(u,v,k,i){
      if(far){place('tree','wall',X(u,v),y,Z(u,v),k,k,k,0xffffff);return;}
      const color=[0x286242,0x649031,0x387339,0x86a035,0x3b6653][i%5];
      round(u,.04,v,k*.14,k*.076,k*1.8,0x593c24,6);
      if(near){
        item('food',u,v,.76,.76,.09);
        item(null,u,v,.21*k,.21*k,2.95*k);
        round(u,.04,v,.48,.43,.05,0x5c4c2d);
        for(const side of [-1,1]){
          const dx=Math.sin(i+1)*side*k*.471,dz=Math.cos(i+1)*side*k*.471;
          rod(u,k*.94,v,u+dx,k*1.77,v+dz,.057*k,0x6f4627);
          terraces.crown(R.wall,X(u+dx,v+dz),y+(1.77+side*.09)*k,Z(u+dx,v+dz),k*.66,i%3,color);
        }
        terraces.crown(R.wall,X(u,v),y+2.275*k,Z(u,v),.79*k,(i+1)%3,ColorHex.shade(color,1.24));
        plant(u+.14,.09,v,.82,i);
      }else{
        round(u,k*1.09,v,k*.4,k,k*.78,color,6);
        round(u,k*1.87,v,k,k*.31,k*1.08,ColorHex.shade(color,1.22),6);
      }
    }
    if(near){
      ringY(R.metal,top.poly,y+.895,.065,.07,iron,1);
      for(const e of FacadeShape.edgeList(top.poly)){
        const n=Math.ceil(e.len/1.64);
        cylBetween(R.metal,e.x0,y+.733,e.z0,e.x1,y+.733,e.z1,.016,iron,1,5);
        for(let i=0;i<n;i++)boxC(R.metal,e.x0+e.dx*i/n,y+.741,e.z0+e.dz*i/n,.051,.446,.051,iron,1);
      }
    }
    const style=b.gardenDesign;
    const turf=style==='allotment'?0x968058:style==='grove'?0x456e42:0x598042;
    if(far)box(0,.042,0,w-.65,.052,d-.65,turf);
    else capPoly(R.wall,FacadeShape.insetPoly(top.poly,.29),y+(near?.04:.06),turf,near?.93:.66);
    if(style==='circle'){
      // 浅石环路以铜日晷为圆心。两边树冠围合，南北留出长椅与入口。
      const r=d*.31,span=Math.min(1.61,d*.104),bed=d*.121;
      const ring=(a,l)=>[Math.cos(a)*l,Math.sin(a)*l];
      if(far){
        for(let i=0;i<12;i++){
          const a=i*tau/12;
          box(Math.cos(a)*r,.082,Math.sin(a)*r,(r+span*.5)*.536,.04,span,stone,Math.PI*.5-a);
        }
        box(0,.29,0,bed*1.67,.48,bed*1.67,0xb75a34,Math.PI*.25);
        box(0,.754,0,bed,.45,bed,0xf0b952);
      }else{
        const n=near?48:24;
        const at=(a,l,h)=>P(Math.cos(a)*l,h,Math.sin(a)*l);
        for(let i=0;i<n;i++){
          const a=i*tau/n,end=(i+1)*tau/n;
          const strip=(inner,outer,h,color)=>R.wall.quad(...at(a,inner,h),...at(end,inner,h),
            ...at(end,outer,h),...at(a,outer,h),0,0,1,1,...col3(color,near?.93:.68),0,1,0);
          strip(r-span*.5,r+span*.5,.092,near&&i%3===0?0xcdb389:stone);
          if(near)for(const sign of [-1,1]){
            const rad=r+sign*span*.5,t=(a+end)*.5-yaw;
            strip(rad-.051,rad+.051,.098,0x97603a);
            const side=rad+sign*.051;
            const vertices=[at(a,side,.04),at(a,side,.098),at(end,side,.098),at(end,side,.04)];
            if(sign<0)vertices.reverse();
            R.wall.quad(...vertices.flat(),0,0,1,1,...col3(0x97603a,.68),sign*Math.cos(t),0,sign*Math.sin(t));
          }
        }
        round(0,.04,0,bed*.94,bed,.363,0xb55c35,n);
        round(0,.398,0,bed,bed,.088,0xe19759,n);
        round(0,.48,0,bed*.92,bed*.92,.036,0x405622,n);
        item('food',0,0,bed*1.74,bed*1.74,.516);
        const face=bed*.434;
        round(0,.51,0,face*.82,face*.58,.56,0xce9b63,12);
        round(0,1.06,0,face,face,.113,0xf3c265,16);
        item(null,0,0,face*1.75,face*1.75,1.173);
        rod(0,1.17,0,0,1.97,-face*.67,.052,iron);
        rod(0,1.97,-face*.67,0,1.17,-face*.67,.036,iron);
        item(null,0,-face*.34,.105,face*.72,1.98);
        for(let i=0;i<12;i++){
          const a=i*tau/12,[u,v]=ring(a,bed*.707);
          const tone=i%2?0xffb824:0xdf513c;
          if(near){
            plant(u,.513,v,Math.min(1.22,bed*.58),-a);
            const [x,z]=ring(a,face*.757);
            box(x,1.18,z,face*(i%3?.177:.353),.014,.038,iron,-a);
            for(const j of [-1,0,1]){
              const [x,z]=ring(a+j*.139,bed*(j?.726:.648)),h=.87+.084*Math.cos(i+j);
              rod(x,.51,z,x,h,z,.012,0x70912c);
              round(x,h,z,.047,.12,.067,tone,6);
            }
          }else round(u,.51,v,bed*.164,bed*.151,.29,tone,6);
        }
      }
      for(const sign of [-1,1]){
        seat(0,sign*d*.409,.04,-sign);
        for(let i=-1;i<=1;i++)tree(sign*w*(i?.376:.399),d*(i*.196+sign*.066),i?.87:1.155,i+2+sign);
      }
    }else if(style==='grove'){
      // 林缘沿屋面一侧展开。卵石小径绕过树根向右折，尽头是架空木平台。
      const path=[[-.087,-.394],[.053,-.321],[.105,-.235],[.07,-.142],[-.047,-.043],
        [-.082,.061],[-.017,.15],[.11,.206],[.23,.223]].map(([u,v])=>[u*w,v*d]);
      if(far){
        for(let i=1;i<path.length;i++){
          const [a,b]=path[i-1],[u,v]=path[i];
          box((u+a)*.5,.081,(v+b)*.5,Math.hypot(u-a,v-b)+.53,.044,1.349,stone,-Math.atan2(v-b,u-a));
        }
      }else{
        surface([[-.449,-.424],[-.169,-.389],[-.049,-.259],[-.072,-.151],[-.189,-.017],
          [-.154,.167],[.004,.308],[-.09,.415],[-.42,.364]].map(([u,v])=>[u*w,v*d]),.071,0x294f32,.04);
        // Plant low drifts in the meadow, clear of the walkway, stones and
        // access hatch. Reuse the roof batch and its existing near/far switch.
        const seed=CityMath.lcg(CityMath.hashStr(b.id+'/garden/borders'));
        const tones=[0x367957,0x548445,0x7ea440,0x305e4f];
        for(const [i,[u,v,ru,rv]] of [
          [.282,-.215,.139,.122],[.338,-.032,.081,.089],[.165,.032,.098,.061],
          [-.318,-.21,.092,.164],[-.297,.103,.106,.137],[-.129,.348,.119,.051]
        ].entries()){
          const a=ru*w,t=rv*d,base=i<3?.071:.079;
          const oval=(j,r)=>{
            const phase=j*tau/18,k=r*(.91+.087*Math.sin(phase*3+i)+.048*Math.cos(phase*5-i));
            return [w*u+a*Math.cos(phase)*k,d*v+t*Math.sin(phase)*k];
          };
          const border=Array.from({length:18},(_,j)=>oval(j,1));
          if(!border.every(([m,n])=>FacadeShape.pointInPoly(X(m,n),Z(m,n),top.poly)))continue;
          surface(border,base,0x345538);
          surface(Array.from({length:18},(_,j)=>oval(j,.84)),base+.009,i%2?0x547136:0x447444);
          if(!near)continue;
          for(let j=0;j<14;j++){
            const [m,n]=oval(2.39996*j*18/tau,.85*Math.sqrt((j+.5)/14));
            const r=Math.min(.414,a*.22,t*.34)*(.56+.48*seed()),h=.058+.091*seed();
            round(m,base+.012,n,r,r*.59,h,tones[(i+j)%4],6);
            if(j%3===0)plant(m,base+h,n,.65+.22*seed(),j);
            else for(const side of [-1,1]){
              const px=m+side*r*.32,pz=n+.17*r*side,head=base+h+.063*seed();
              round(px,base+h,pz,.018,.077,head-base-h+.066,
                [0xffb43a,0xf3e6cb,0xe67153][i%3],5);
            }
          }
        }
        const edge=(i,r)=>{
          const [a,b]=path[Math.max(0,i-1)],[e,f]=path[Math.min(i+1,path.length-1)];
          const k=r/Math.hypot(e-a,f-b);
          return [path[i][0]+(f-b)*k,path[i][1]-(e-a)*k];
        };
        for(const m of [.816,.692])surface([...path.map((_,i)=>edge(i,m)),...path.map((_,i)=>edge(i,-m)).reverse()],
          m>.7?.085:.094,m>.7?0x835632:stone,m>.7?.04:.085);
        if(near)for(let i=1;i<path.length;i++){
          const [a,b]=path[i-1],[u,v]=path[i],n=Math.ceil(Math.hypot(u-a,v-b)/.51);
          for(let j=0;j<n;j++){
            const t=(j+.5)/n;
            const x=a+(u-a)*t,z=b+(v-b)*t;
            round(x,.094,z,.233,.222,.022,j%2?0xc0a482:0xae906e,7);
            const len=Math.hypot(u-a,v-b);
            for(const side of [-1,1]){
              const q=.583*side/len;
              round(x+(v-b)*q,.094,z-(u-a)*q,.079,.069,.014,j%3?0x947249:0xa89471,6);
            }
          }
        }
      }
      for(const [i,[u,v,k]] of [[-.357,-.338,.93],[-.19,-.254,1.19],[-.347,-.12,1.46],
        [-.244,.014,.91],[-.365,.161,1.09],[-.216,.269,1.37],[-.081,.327,.74]].entries())
        tree(u*w,v*d,k,i);
      const u=w*.272,v=d*.259,a=w*.314,l=d*.281;
      box(u,.073,v,a,.068,l,wood);
      item(null,u,v,a,l,.119);
      if(near){
        const n=Math.ceil(l/.274);
        for(let i=0;i<n;i++)box(u,.113,v+l*((i+.5)/n-.5),a-.09,.012,l/n-.012,
          [0xbd8147,0xcd9159,0xaa6f3a][i%3]);
      }
      for(const sign of [-1,1])seat(u,v+sign*l*.32,.119,-sign);
      const x=.265*w,z=-.21*d;
      for(const [i,[dx,dz,k]] of [[0,0,.69],[.75,.32,.43],[-.39,.64,.329]].entries()){
        if(far)continue;
        round(x+dx,.04,z+dz,k,k*.63,k,[0x596669,0x8b8876,0x9b927d][i],6);
        item(null,x+dx,z+dz,k*1.47,k*1.47,.04+k);
        if(near)plant(x+dx-.56,.04,z+dz-.48,.87,i);
      }
    }else if(style==='allotment'){
      // 双列梯田在中间留出工作通道。按行混种，另一侧是带玻璃双坡顶的育苗房。
      const rows=d>=16?4:3,pitch=d*.77/rows;
      const palette=[0x6b9c26,0x366322,0x994555,0x699844,0x38733a];
      for(let i=0;i<rows;i++)for(const side of [0,1]){
        const a=w*(side?.239:.31),l=Math.min(1.59,pitch*.595);
        const u=w*(side?.073:-.256),v=pitch*(i+.5-rows*.5);
        const tint=palette[(i+2*side+(b.seed>>>4))%palette.length];
        box(u,.216,v,a,.35,l,0x8c4c2c);
        item('food',u,v,a,l,.46);
        if(!near){
          box(u,.505,v,a-.158,.29,l-.16,tint);
          if(!far)box(u,.653,v,a-.253,.056,l*.169,ColorHex.shade(tint,.54));
          continue;
        }
        box(u,.395,v,a-.114,.038,l-.127,0x473125);
        for(const k of [-1,1]){
          box(u,.436,v+k*(l-.076)*.5,a,.089,.076,0xd19253);
          box(u+k*(a-.076)*.5,.436,v,.076,.089,l-.152,0xc68649);
          const n=Math.max(3,Math.floor(a/.519));
          for(let j=0;j<n;j++){
            const x=u+a*((j+.5)/n-.5),z=v+k*l*.226;
            const h=.63+.06*Math.cos(j*2+i);
            round(x,.414,z,.102,.252,h-.414,tint,6);
            round(x,h,z,.252,.104,.126,ColorHex.shade(tint,1.33),6);
            if((i+j+side)%3===0)round(x+.114,h+.065,z,.081,.061,.103,i%2?0xffc929:0xec5534,6);
          }
        }
      }
      const u=w*.319,v=-d*.164,a=w*.179,l=d*.424,r=a*.5;
      box(u,.236,v,a,.39,l,iron);
      box(u,1.019,v,a-.042,1.18,l-.042,0x629da0);
      if(far){
        box(u,1.77,v,a,.37,l,0x96d6ce);
        box(u,2.035,v,a*.42,.18,l,0xbcded2);
      }else{
        const peak=2.16,eave=1.603,frame=0xe6d8ad,steps=near?6:3;
        // 从檐口到屋脊分段登记，保留棚外工作通道和坡顶落脚高度。
        if(near)for(let i=0;i<steps;i++)item(null,u,v,a*(1-i/steps),l,
          eave+.04+(peak-eave)*(i+.5)/steps);
        item(null,u,v,.123,l,peak+.053);
        for(const side of [-1,1]){
          const z=v+side*l*.5,x=u+side*r;
          const end=[P(u-r,eave,z),P(u+r,eave,z),P(u,peak,z)];
          if(side<0)end.reverse();
          R.wall.tri(...end,...col3(0x6ca5a0,.8),s*side,0,c*side);
          const slope=[P(u,peak,v-l*.5),P(u,peak,v+l*.5),P(x,eave,v+l*.5),P(x,eave,v-l*.5)];
          if(side<0)slope.reverse();
          const k=(peak-eave)/Math.hypot(peak-eave,r);
          R.wall.quad(...slope.flat(),0,0,1,1,...col3(side<0?0x94ded5:0x57989f,near?.94:.73),
            side*c*k,Math.sqrt(1-k*k),-side*s*k);
          box(x,eave,v,.083,.108,l,frame);
          for(let j=0;j<=steps;j++){
            const f=v+l*(j/steps-.5);
            box(x,.999,f,.071,1.232,.074,frame);
            rod(x,eave,f,u,peak,f,.042,frame);
          }
          if(near){
            box(u,1.008,z,.885,1.17,.082,iron);
            box(u,1.146,z+side*.049,.724,.77,.038,0x7dbab8);
            box(u-.326,.927,z+side*.079,.057,.137,.076,0xeac565);
          }
        }
        box(u,peak,v,.123,.106,l+.094,frame);
      }
      seat(u,d*.324,.04,-1);
      tree(w*.335,d*.158,.78,2);
    }
  };
}
