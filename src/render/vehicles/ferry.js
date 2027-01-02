// 潮声号 · 双体客轮。船体以米建造，乘客、登船梯和观景甲板共用随船坐标。
const TIDE_FERRY_ART=(()=>{
  'use strict';
  const {Kit,branch,PI}=TIDE_KIT;
  const {deck:d,salons,benches,people}=TIDE_VESSEL;
  const ink=0x133343,sea=0x08676b,turq=0x16a398,mint=0x89cbb8,hull=0xeeeeda,
    snow=0xfaf5df,gold=0xffb42c,orange=0xe76233,red=0xc84229,steel=0x98a8a8,
    tyre=0x182c35,timber=0xae7951,slate=0x36556a,glass=0x659da7,linen=0xffe69e;
  const label=(k,x,y,z,w,h,name,sub,yaw=0,bg='#10434d')=>
    k.sign(x,y,z,w,h,name,sub,yaw,bg,'#fff2cc','#ffb735');
  function rail(k,a,b,h=1.07){
    const [x,y,z]=a,dx=b[0]-x,dy=b[1]-y,dz=b[2]-z,n=Math.ceil(Math.hypot(dx,dz)/1.24);
    for(let i=0;i<=n;i++)
      k.cyl(x+dx*i/n,y+dy*i/n+h/2,z+dz*i/n,.026,h,hull);
    for(const f of [.19,.53,1])k.beam([x,y+h*f,z],[b[0],b[1]+h*f,b[2]],f===1?.037:.017,
      f===1?timber:hull,f===1?'wood':'metal');
  }
  function ring(k,u,y,v){
    const r=.338;
    for(let j=0;j<24;j++){
      const a=j*PI/12,b=(j+1)*PI/12;
      k.beam([u+r*Math.cos(a),y+r*Math.sin(a),v],[u+r*Math.cos(b),y+r*Math.sin(b),v],
        .068,j%6<2?snow:orange,'rubber');
    }
    for(const s of [-1,1])k.box(u+s*.205,y-.244,v,.04,.217,.183,ink);
  }
  function hullShell(k){
    // Swept longitudinals with inset keels, flared stems and a broad
    // rubbing strake. The four ends are tapered instead of flat transoms.
    const stations=[[-13.15,.037],[-12.83,.48],[-12.27,.79],[-11.46,.95],[-9.93,1],
      [9.93,1],[11.46,.95],[12.27,.79],[12.83,.48],[13.15,.037]];
    const sections=[[-1.22,.51,red],[-.11,.94,ink],[.225,1.01,turq],
      [.31,1.02,sea],[.628,1.02,ink],[.76,1.016,hull],[.865,1.01]];
    for(const s of [-1,1]){
      const base=2.69*s;
      const point=(x,shape,y,b,side)=>[x*(1+Math.min(0,y)*.065),y,base+side*shape*b];
      for(const side of [-1,1]){
        for(let i=0;i<stations.length-1;i++){
          const [u,r]=stations[i],[w,q]=stations[i+1];
          for(let j=0;j<sections.length-1;j++){
            const [a,o,c]=sections[j],[b,p]=sections[j+1];
            const quad=[point(u,r,a,o,side),point(w,q,a,o,side),point(w,q,b,p,side),point(u,r,b,p,side)];
            if(side<0)quad.reverse();
            k.panel(quad,[0,0,side],.042,c,'gloss');
          }
        }
      }
      // 沿舷板的同一折线封底。双头船两端向上收窄，侧翻时可见龙骨和水线下防污漆。
      const foot=(u,r,side)=>point(u,r,sections[0][0],sections[0][1],side);
      for(let i=1;i<stations.length;i++){
        const [u,r]=stations[i-1],[w,q]=stations[i];
        k.panel([foot(u,r,-1),foot(w,q,-1),foot(w,q,1),foot(u,r,1)],[0,-1,0],.049,0x9b372a,'matte');
      }
      k.box(0,-1.264,base,22.89,.074,.148,0x722e27,'metal');
      for(const side of [-1,1]){
        const [tip,r]=side<0?stations[0]:stations.at(-1);
        const port=(y,w)=>point(tip,r,y,w,-1);
        const starboard=(y,w)=>point(tip,r,y,w,1);
        for(let j=1;j<sections.length;j++){
          const [lo,a,tint]=sections[j-1],[hi,b]=sections[j];
          const end=[port(lo,a),port(hi,b),starboard(hi,b),starboard(lo,a)];
          k.panel(side>0?end:end.reverse(),[side,0,0],.036,tint,'gloss');
        }
        k.panel([[side*10,.858,base-1.02],[side*10,.858,base+1.02],
          [side*12.38,.858,base+.78],[side*13.15,.858,base],[side*12.38,.858,base-.78]],
          [0,1,0],.086,hull);
      }
      for(const x of [-11.2,-8.6,-5.47,-2.47,2.47,5.47,8.6,11.2]){
        k.cyl(x,.475,s*3.747,.15,.62,tyre,'rubber');
        k.cyl(x,.49,s*3.747,.154,.076,slate);
        k.beam([x,.766,s*3.738],[x,1.34,s*3.48],.015,steel);
      }
    }
    k.box(0,.693,0,24.55,.418,6.79,hull,'gloss');
    k.box(0,d.y-.055,0,24.55,.11,d.hinge*2,0xb7865f,'wood');
    for(let row=-19;row<19;row++){
      const shift=((row+21)%3-1)*1.32;
      for(let i=-2;i<=2;i++)k.box(4.08*i+shift,d.y+.0002,(row+.5)*.178,
        .009,.0016,.173,0x785239,'wood');
    }
    for(let i=-19;i<=19;i++)k.box(0,d.y,i*.178,24.53,.0018,.008,0x805942,'wood');
    for(const s of [-1,1]){
      const edge=3.504*s;
      for(const sign of [-1,1]){
        const start=s>0?1.34:0;
        rail(k,[sign*start,d.y,edge],[sign*12.12,d.y,edge]);
        const mid=sign*(12.22+start)/2;
        k.box(mid,.877,edge,12.22-start,.286,.147,hull,'gloss');
        k.box(mid,1.008,edge,12.22-start,.045,.16,sea);
        k.box(mid,d.y,edge-s*.174,12.22-start,.004,.069,gold,'matte');
        ring(k,sign*6.47,d.y+.66,s*3.522);
        for(const j of [-1,1])k.cyl(sign*11.326+j*.127,1.124,s*3.112,.069,.333,steel);
        k.box(sign*11.326,1.29,s*3.112,.664,.086,.159,slate);
      }
      rail(k,[12.106*s,d.y,-3.503],[12.106*s,d.y,3.503]);
    }
    for(const s of [-1,1]){
      k.box(0,d.y,1.296*s,15.4,.004,.051,0xf5ce70,'matte');
      k.box(1.183*s,d.y,2.362,.061,.004,2.42,gold,'matte');
      for(const j of [0,1])k.box(s*.219,d.y,2.53-j*.874,.574,.004,.09,snow,'matte',s*.594);
    }
  }
  function glassBay(k,l,h,v){
    const s=Math.sign(v),w=h-l,u=(l+h)*.5,y=d.y;
    k.box(u,y+.407,v,w,.814,.115,hull,'gloss');
    k.box(u,y+.149,v,w,.16,.141,sea);
    k.box(u,y+.755,v,w,.081,.202,timber,'wood');
    k.box(u,y+1.531,v,w,1.486,.042,glass,'tint');
    k.box(u,y+2.516,v,w,.515,.137,sea,'gloss');
    k.box(u,y+2.328,v,w,.071,.187,turq);
    for(const a of [.836,2.244])k.box(u,y+a,v,w,.078,.103,ink);
    const count=Math.max(3,Math.ceil(w/1.27));
    for(let i=0;i<=count;i++)k.box(l+w*i/count,y+1.55,v,.076,1.516,.111,i===0||i===count?hull:ink);
    for(const i of [-1,1])k.box(u+i*w*.475,y+1.463,v-s*.055,.073,2.74,.129,snow);
  }
  function lounge(k,l,h,i){
    const y=d.y,u=(l+h)*.5;
    for(const s of [-1,1]){
      glassBay(k,l,h,s*1.915);
      for(const x of [l,h]){
        k.box(x,y+1.36,s*1.48,.109,2.72,.956,hull,'gloss');
        k.box(x,y+.29,s*1.477,.114,.373,.959,turq);
        k.box(x,y+1.508,s*1.453,.122,.921,.697,slate,'gloss');
        k.box(x,y+1.169,s*1.015,.143,2.338,.078,ink);
      }
      k.box(u,y+2.691,s*.921,h-l-.21,.069,.117,linen,'emit');
      LIGHT3.bar(k.root,u,y+2.60,s*.921,h-l-.21,0,.76,null,null,3.02);
    }
    for(const x of [l,h]){
      k.box(x,y+2.548,0,.123,.488,2.07,hull);
      const sign=Math.sign(x-u);
      label(k,x+.069*sign,y+2.529,0,1.986,.412,i?'B   后客舱':'A   前客舱','PASSENGER SALOON',sign*PI/2);
    }
    k.box(u,y,0,h-l,.004,1.832,0x437974,'matte');
    for(const s of [-1,1])k.box(u,y+.001,s*.871,h-l,.004,.027,0xd6d197,'matte');
  }
  function chairBank(k,{u,v,n,w,level}){
    const y=level?d.roof:d.y,s=Math.sign(v);
    k.box(u,y+.271,v,w,.113,.329,ink);
    for(let i=0;i<n;i++){
      const x=u+(i-(n-1)/2)*.828,c=level?0xb27948:i%2?0x246070:0x27747f;
      if(level){
        k.section('sill','x',x,y+.405,v,.79,.129,.568,c,'wood');
        // Slatted drain-through back, carried by the same two steel stiles.
        for(const side of [-1,1])
          k.box(x+.294*side,y+.656,v+s*.306,.043,.745,.053,slate,'metal',0,s*.11);
        for(let j=0;j<4;j++){
          const rise=(j-1.5)*.151;
          k.box(x,y+.736+rise,v+s*(.247+.11*rise),.792,.129,.072,
            j%2?0xb97d4e:0xa7633d,'wood',0,s*.11);
        }
      }else{
        k.pad(x,y+.405,v,.79,.129,.568,c);
        k.pad(x,y+.736,v+s*.258,.792,.593,.119,c,s*.11);
        k.pad(x,y+.94,v+s*.219,.49,.156,.102,0xeee8ce,s*.11);
        for(const side of [-1,1])
          k.box(x+side*.238,y+.684,v+s*.191,.012,.318,.009,mint,'cloth',0,s*.11);
        k.box(x,y+.904,v+s*.16,.427,.014,.009,sea,'cloth',0,s*.11);
      }
      k.box(x-.394,y+.586,v-.014*s,.043,.046,.522,steel);
      k.box(x-.394,y+.611,v-.026*s,.053,.021,.422,level?timber:ink,level?'wood':'rubber');
      k.box(x-.394,y+.503,v+.147*s,.043,.216,.039,steel);
    }
    for(const a of [-1,1])k.box(u+a*w*.364,y+.164,v,.106,.328,.456,slate);
  }
  function promenade(k){
    const {start,end,v,half}=d.climb,h=d.roof-d.y;
    const slab=(l,r,a,b)=>{
      k.box((l+r)/2,d.roof-.103,(a+b)/2,r-l,.206,b-a,0xc8ab80,'wood');
      // Split at the actual ramp opening, leaving the boarding route clear.
      const rows=Math.ceil((b-a)/.224),pitch=(b-a)/rows;
      for(let j=0;j<rows;j++){
        const z=a+(j+.5)*pitch;
        if(j)k.box((l+r)/2,d.roof,z-pitch*.5,r-l,.002,.008,0x956542,'wood');
        for(let x=l+1.14+(j%3)*1.32;x<r-.03;x+=4.38)
          k.box(x,d.roof,z,.008,.002,pitch-.009,0x956542,'wood');
      }
      k.box((l+r)/2,d.roof-.17,(a+b)/2,r-l,.168,b-a,hull,'gloss');
    };
    slab(-7.76,7.81,v+half,3.429);
    slab(-7.76,start,-3.429,v+half);slab(end,7.81,-3.429,v+half);
    // Ramped promenade with low non-slip grooves and continuous handrails.
    k.panel([[start,d.y-.056,v-half],[start,d.y-.056,v+half],[end,d.roof-.056,v+half],
      [end,d.roof-.056,v-half]],[0,1,0],.112,slate,'metal');
    const slope=Math.atan2(h,end-start);
    for(let j=0;j<29;j++){
      const f=(j+.5)/29;
      k.box(start+(end-start)*f,d.y+h*f-.005,v,.065,.012,half*1.88,
        j%7?steel:gold,'metal',0,0,slope);
    }
    for(const s of [-1,1]){
      rail(k,[start,d.y,v+s*half],[end,d.roof,v+s*half]);
      rail(k,[-7.69,d.roof,3.354*s],[7.69,d.roof,3.354*s]);
      rail(k,[s*7.69,d.roof,-3.354],[s*7.69,d.roof,3.354]);
      k.box(.02,d.roof-.149,3.42*s,15.62,.475,.135,sea,'gloss');
      k.box(.02,d.roof+.032,3.422*s,15.62,.059,.145,gold);
      label(k,0,d.roof-.111,3.502*s,5.73,.476,'潮 声 号    ·    T I D E   L I N E','',s>0?0:PI);
      for(const x of [-6.77,7.558])k.cyl(x,d.y+1.447,3.374*s,.059,2.957,sea);
      // Encapsulated life rafts and their cradles on the observation deck.
      const z=s*2.04;
      k.box(-6.88,d.roof+.169,z,1.21,.308,.88,slate);
      k.cyl(-6.88,d.roof+.59,z,.38,1.27,snow,'gloss',0,PI/2);
      for(const j of [-1,1]){
        k.cyl(-6.88+j*.415,d.roof+.59,z,.391,.055,orange,'rubber',0,PI/2);
        k.ellipse(-6.88+j*.628,d.roof+.59,z,.164,.725,.725,hull);
      }
      ring(k,s*4.328,d.roof+.591,3.363);
    }
    rail(k,[start,d.roof,v-half],[start,d.roof,v+half]);
    rail(k,[start,d.roof,v+half],[end,d.roof,v+half]);
    k.box(end,d.y+h/2,v,.082,h,half*2,sea);
    label(k,start-.025,d.roof-.145,v,1.31,.395,'观景甲板 ↑','SUN DECK',-PI/2);
    // Striped canvas over the forward seating bank, separate from the
    // solid deck slab. Its uprights run behind seats rather than in aisles.
    for(const x of [-5.016,-1.854])for(const s of [-1,1])
      k.cyl(x,d.roof+1.226,s*2.474,.044,2.48,hull);
    for(let j=0;j<11;j++)for(const s of [-1,1]){
      const x=-5.42+j*.396;
      k.box(x,d.roof+2.536,s*1.431,.396,.045,2.937,j%2?hull:turq,'cloth',0,.084*s);
      k.box(x,d.roof+2.328,s*2.881,.397,.22,.038,j%2?hull:turq,'cloth');
      k.box(x,d.roof+2.234,s*2.902,.396,.018,.006,j%2?mint:sea,'cloth');
    }
  }

  // 仪表只在面板局部平面铺色。沿用整船的发光批次，屏幕共用一次提交。
  function instrument(k,index){
    const lines=new Map();
    function line(u,v,x,y,width,color){
      let data=lines.get(color);
      if(!data){data={position:[],index:[],sphere:false};lines.set(color,data);}
      const {position:p,index:ix}=data,start=p.length/3;
      const r=width*.5/Math.hypot(x-u,y-v),du=(v-y)*r,dv=(x-u)*r;
      // 局部平面横向为 -Z，正面朝 +X。
      p.push(0,v-dv,-u+du,0,y-dv,-x+du,0,y+dv,-x-du,0,v+dv,-u-du);
      ix.push(start,start+1,start+2,start,start+2,start+3);
    }
    function arc(x,y,r,from,to,n,color){
      for(let j=0;j<n;j++){
        const a=from+(to-from)*j/n,b=from+(to-from)*(j+1)/n;
        line(x+r*Math.cos(a),y+r*Math.sin(a),x+r*Math.cos(b),y+r*Math.sin(b),.008,color);
      }
    }
    if(index===0){
      for(const r of [.054,.096,.14])arc(0,0,r,0,2*PI,24,mint);
      line(0,0,.099,.094,.011,gold);
      for(const x of [-1,1]){
        line(x*.168,0,x*.235,0,.012,snow);
        line(x*.08,-.042,x*.091,-.042,.018,orange);
      }
    }else if(index===1){
      const route=[[-.23,.089],[-.13,.049],[-.074,-.076],[.076,-.033],[.15,.079],[.231,.094]];
      for(let i=1;i<route.length;i++)line(...route[i-1],...route[i],.013,gold);
      for(const [x,y] of route)line(x-.012,y,x+.012,y,.025,snow);
      for(let j=0;j<5;j++)line(.07+j*.033,-.13,.22,-.11+j*.017,.012,mint);
    }else if(index===-1){
      for(let j=-5;j<=5;j++)line(j*.04,.083,j*.04,.083+(j%3?.027:.057),.009,snow);
      line(0,.058,0,.14,.018,orange);
      line(-.192,-.087,.192,-.026,.011,mint);
      line(-.087,-.09,-.023,-.09,.012,gold);
      line(.087,-.09,.023,-.09,.012,gold);
    }else{
      for(const sign of [-1,1]){
        const x=sign*.122,a=1.35+index*sign*.38;
        arc(x,.024,.091,-.37,PI+.37,18,mint);
        line(x,.024,x+.078*Math.cos(a),.024+.078*Math.sin(a),.012,gold);
        for(let i=0;i<5;i++)line(x-.08+i*.034,-.094,x-.056+i*.034,-.094,.024,i===4?orange:mint);
      }
    }
    for(const [color,data] of lines){
      const geo=MeshKit.geometry(data);
      geo.computeVertexNormals();
      k.piece(geo,new THREE.Matrix4(),color,'emit');
    }
  }
  function bridge(g,k){
    const [l,h]=d.cabin,x=(l+h)/2,w=h-l,y=d.y;
    for(const s of [-1,1]){
      glassBay(k,l,h,2.04*s);
      k.box(h,y+1.345,s*1.448,.118,2.69,1.212,hull);
      k.box(h+.068,y+1.18,s*1.448,.023,1.017,.793,ink);
      k.box(h+.084,y+1.18,s*1.448,.021,.938,.711,glass,'gloss');
      k.cyl(h+.084,y+1.02,s*.833,.04,2.098,sea);
      k.box(x,y+2.421,s*2.167,w+.57,.28,.212,sea);
      k.cyl(l+.318,y+2.83,s*1.86,.123,.211,s>0?0xff5333:0x4bfbb6,'emit');
    }
    k.box(h,y+2.392,0,.142,.642,1.753,sea);
    label(k,h+.075,y+2.306,0,1.63,.414,'驾驶室','CREW  ONLY',PI/2,'#913822');
    k.box(l,y+.568,0,.14,1.136,4.135,hull);
    k.box(l-.082,y+.328,0,.05,.284,4.139,sea);
    for(let i=-2;i<=2;i++){
      k.box(l-.124,y+1.769,i*.813,.078,1.342,.746,glass,'tint',0,0,.194);
      k.box(l-.124,y+1.769,i*.813-.39,.089,1.34,.068,ink,'metal',0,0,.194);
      k.beam([l-.134,y+1.185,i*.813-.16],[l-.244,y+1.773,i*.813+.188],.021,ink);
    }
    k.box(x-.055,y+2.557,0,w+.68,.27,4.386,ink);
    k.box(x-.116,y+2.737,0,w+.764,.179,4.52,hull);
    label(k,l-.082,y+.706,0,2.927,.526,'潮 声 号    /    07','TIDE BAY   ·   07',-PI/2);
    // Bridge electronics, brass wheel and navigation lights.
    k.box(-11.059,y+.359,0,1.024,.718,3.839,sea);
    k.box(-11.076,y+.778,0,1.112,.126,3.891,slate);
    for(let j=-2;j<=2;j++){
      k.box(-10.984,y+1.012,j*.687,.151,.416,.588,ink,'matte',0,0,.211);
      k.box(-10.883,y+1.012,j*.687,.058,.33,.528,0x13575e,'gloss',0,0,.211);
      k.at(-10.849,y+1.018,j*.687,0,screen=>instrument(screen,j),0,.211);
      for(let i=-2;i<=2;i++)k.cyl(-10.674,y+.854,j*.687+i*.082,.024,.055,i===2?red:snow);
    }
    // Recessed console doors, ventilation grilles and twin throttle levers.
    for(let j=-2;j<=2;j++){
      const v=j*.736;
      k.box(-10.54,y+.382,v,.032,.566,.701,ink,'metal');
      k.box(-10.518,y+.382,v,.026,.521,.661,0x267c80,'metal');
      k.box(-10.495,y+.581,v,.033,.034,.195,steel,'metal');
      for(let i=0;i<4;i++)k.box(-10.501,y+.189+i*.041,v,.012,.017,.421,ink);
    }
    k.box(-10.497,y+.755,0,.063,.064,3.877,timber,'wood');
    for(const side of [-1,1]){
      const v=side*1.809;
      k.box(-10.736,y+.88,v,.326,.116,.138,ink,'metal');
      k.beam([-10.714,y+.926,v],[-10.631,y+1.127,v],.022,steel);
      k.ellipse(-10.631,y+1.127,v,.099,.072,.079,side>0?orange:tyre,'gloss');
      k.box(x,y+2.393,side*1.114,w-.42,.063,.193,steel,'metal');
      k.box(x,y+2.356,side*1.114,w-.49,.018,.126,0xffedc5,'emit');
      LIGHT3.bar(k.root,x,y+2.34,side*1.114,w-.49,0,.66,null,null,2.67).color=0xffedc5;
      k.box(x,y+.128,side*1.991,w,.101,.055,timber,'wood');
      k.box(x,y+.767,side*1.99,w,.041,.096,steel,'metal');
    }
    const wheel=branch(g,'驾驶室 · 舵轮',d.wheel,y+.861,0),rim=new Kit(wheel,0);
    rim.cyl(-.134,0,0,.073,.361,gold,'metal',0,PI/2);
    rim.cyl(.037,0,0,.104,.058,timber,'wood',0,PI/2);
    rim.cyl(.073,0,0,.049,.022,gold,'metal',0,PI/2);
    for(let j=0;j<6;j++){
      const a=j*PI/3,c=Math.cos(a),s=Math.sin(a);
      const arc=Array.from({length:7},(_,k)=>new THREE.Vector3(0,.303*Math.cos(a+k*PI/18),.303*Math.sin(a+k*PI/18)));
      rim.piece(FORM3.tube(arc,.031,8),new THREE.Matrix4(),timber,'wood');
      rim.beam([0,0,0],[0,c*.35,s*.35],.021,gold);
      rim.cyl(0,c*.305,s*.305,.038,.061,gold,'metal',a);
      rim.ellipse(0,c*.391,s*.391,.068,.133,.068,timber,'wood',0,a);
    }
    rim.finish();
    const mast=y+2.824;
    k.cyl(x,mast+1.445,0,.081,2.89,hull,'metal',0,0,.57);
    for(const s of [-1,1]){
      k.beam([x-.371,mast,s*.78],[x,mast+1.57,0],.036,steel);
      k.box(x+.33,mast+.422,1.148*s,.974,.74,.588,sea,'metal',0,0,.155);
      k.box(x+.28,mast+.718,1.148*s,1.038,.27,.648,ink,'metal',0,0,.155);
      k.cyl(x-.33,mast+.39,.815*s,.209,.63,snow);
      k.ellipse(x-.33,mast+.71,.815*s,.421,.328,.421,hull);
    }
    k.box(x,mast+1.76,0,.089,.079,2.085,hull);
    k.cyl(x,mast+2.898,0,.087,.157,orange,'emit');
    k.cyl(x-.16,mast+1.981,0,.142,.372,steel);
    const radar=branch(g,'旋转雷达',x-.16,mast+2.19,0),a=new Kit(radar,0);
    a.box(0,0,0,1.632,.167,.139,hull);a.box(0,.028,0,.205,.2,.211,sea);a.finish();
    return {wheel,radar};
  }
  function boarding(g){
    const plank=branch(g,'跳板',0,d.y,d.hinge),a=new Kit(plank,0);
    a.box(0,-.036,d.span*.5,d.width,.072,d.span,steel,'metal');
    // Underside of the folded ramp. Keep every stiffener on the moving leaf.
    const half=d.width*.5;
    for(const side of [-1,1]){
      a.box(side*(half-.064),-.106,d.span*.5,.118,.074,d.span,sea,'metal');
      a.box(side*(half-.064),-.146,d.span*.5,.04,.008,d.span-.12,gold,'matte');
      a.box(side*half*.33,-.096,d.span*.5,.071,.052,d.span,slate,'metal');
    }
    for(const t of [.035,.34,.66,.965]){
      a.box(0,-.132,d.span*t,d.width-.246,.038,.089,slate,'metal');
      for(const s of [-1,1]){
        a.box(s*(half-.19),-.157,d.span*t,.135,.019,.14,steel,'metal');
        a.cyl(s*(half-.19),-.174,d.span*t,.027,.019,ink);
      }
    }
    for(let j=0;j<21;j++)a.box(0,-.0045,(j+.5)*d.span/21,d.width-.18,.013,.049,0xdaddce,'metal');
    for(const s of [-1,1]){
      a.box((d.width*.5-.042)*s,-.0145,d.span*.5,.084,.033,d.span,gold,'matte');
      // Fixed posts stay on the ship when the boarding plate folds upright.
      const x=(d.width*.5+.069)*s;
      const k=new Kit(g,0);
      k.box(x,d.y+1.286,d.hinge,.111,2.57,.132,sea);
      k.box(x,d.y+.441,d.hinge,.177,.168,.184,gold);
      k.cyl(x,d.y+2.614,d.hinge,.082,.166,linen,'emit');k.finish();
    }
    a.finish();
    return plank;
  }
  function travelers(g,ferry,inView){
    const guests=people.map((seat,i)=>{
      const n=ferryGuest(ferry,seat,i);
      const body=RIGHUMAN.create(n.look),place=branch(g,'潮声号 · 旅客 '+(i+1),seat.u,
        (seat.level?d.roof:d.y)+.003,seat.v,seat.yaw);
      place.add(body.group);
      const floor=new Kit(place,0);
      floor.ellipse(0,.005,seat.sit?.324:0,.517,.006,.477,ink,'shadow');floor.finish();
      body.update(n,.034);
      return {n,body,seat,place};
    });
    let before=-1;
    return (distance,t,accident,bx,bz,by)=>{
      const dt=Math.max(0,Math.min(.12,t-before));
      if(!accident){
        if(distance>20 && !inView(bx,bz,by+2))return;
        const interval=distance>55?.25:distance>25?.066:0;
        if(interval && t>=before && t-before<interval)return;
      }
      before=t;
      for(const [i,{n,body,seat,place}] of guests.entries()){
        const k=updateFerryGuest(n,i,t,dt,ferry.passenger(),accident);
        if(!seat.sit){
          place.position.x=seat.u+n.yieldU;
          place.position.z=seat.v+n.yieldV;
          place.rotation.y=seat.yaw+Math.sin(k*.42)*.29+
            (n.yieldU*Math.cos(seat.yaw)-n.yieldV*Math.sin(seat.yaw))*4.35;
        }
        // A loss of balance starts at a different point in each person's
        // stride. Keep the feet on deck and lean against the initial heel.
        const heel=accident?ferry.boat().roll||0:0;
        const lean=clamp(-heel*.55+.045*Math.sin(k*3.1),-.39,.28)*clamp(n.t*2.3-i*.053,0,1);
        place.rotation.x=accident?lean*Math.cos(seat.yaw):0;
        place.rotation.z=accident?lean*Math.sin(seat.yaw):0;
        body.update(n,dt);
      }
    };
  }
  function build(root,ferry,incident,inView,paving){
    const g=branch(root,'F · 潮声号'),k=new Kit(g,0);
    hullShell(k);promenade(k);
    const lamps=[-1,1].map(s=>LIGHT3.fixture(g,s*(d.width*.5+.069),d.y+2.44,d.hinge,.66,5.2,false,1.18));
    salons.forEach(([l,h],i)=>lounge(k,l,h,i));
    benches.forEach(q=>chairBank(k,q));
    const {wheel,radar}=bridge(g,k);
    // Overhead wayfinding faces the jetty, well above the boarding opening.
    label(k,0,3.394,2.168,3.1,.475,'←   客 舱    A     /     B    客 舱   →','TIDE BAY  ·  FERRY',0,'#114457');
    for(const s of [-1,1])k.cyl(1.196*s,3.673,2.168,.017,.204,ink);
    d.paving=paving;k.finish(d.paving,d.y-.002,d.y+.012);
    const plank=boarding(g),crew=ShipwreckView.build(root,g,ferry,incident),peopleDraw=travelers(g,ferry,inView);
    return (b,visible,eye,t,water)=>{
      g.visible=visible;crew(b,visible,eye,water);
      if(!visible)return;
      const sinking=incident.active();
      for(const lamp of lamps)lamp.visible=!sinking;
      for(const bar of g.lightBars)bar.disabled=sinking;
      g.position.set(b.x,b.y,b.z);g.rotation.set(b.roll||0,b.yaw,b.pitch||0,'YXZ');
      peopleDraw(Math.hypot(b.x-eye.x,b.z-eye.z),t,sinking,b.x,b.z,b.y);
      wheel.rotation.x=sinking?2*Math.sin(t*7):.086*Math.sin(t*1.14);
      radar.rotation.y=t*1.28;
      plank.rotation.x=ferry.rampAngle();
    };
  }
  return {build};
})();
