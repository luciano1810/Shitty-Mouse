// 清岬桥南。院界沿三块街屋的道路红线退台，外墙和露台用米制圆角轮廓。
const PolicePlan=(()=>{
  const id='qingjia-police',cx=513,cz=734,heights=[.18,5,9.2,13.4],roof=17.6;
  const replaces=['infill-0474','infill-0302','infill-0472'];
  const plot=[[489,722],[538,722],[538,744],[522,744],[522,748],[504,748],[504,753],[489,753]];
  const local=([x,z])=>[x-cx,z-cz];
  const inside=(x,z)=>x>=489&&x<538&&z>=722&&z<(x<504?753:x<522?748:744);
  // 场坪边缘至环海公路北缘。按道路实际采样逐段接坡，保留弯道和公路纵坡。
  const drive={left:491.72,right:502.748,garage:738.633,start:752.966,top:.136,road:'cape-coast',
    span(a,b,y){
      if(a.x>=b.x||a.z<748||a.z>764)return null;
      const l=Math.max(this.left,a.x),r=Math.min(this.right,b.x);
      if(r<=l)return null;
      const end=x=>[x,y,a.z+(b.z-a.z)*(x-a.x)/(b.x-a.x)];
      return [[l,this.top,this.start],end(l),end(r),[r,this.top,this.start]];
    },
    mouth(x,z){return x>=this.left&&x<=this.right&&z>=this.start-.25&&z<757.25;}
  };
  const section=[[-1.5,-1.64,39.3,14.4,2.95],[-1.5,-1.64,40.2,15.2,3.36],
    [-1.5,-1.64,40.2,15.2,3.36],[-4.53,-2.41,30.88,12.75,3.22]];
  const terrace=[-1.5,-1.64,40,15.06,3.29];
  const stairs=[-7.975,-5.025,3.55,5.25],lift=[-4.375,-5.162,3.197,3.36];
  const proposal={name:'清岬警察局',floors:heights,roof,top:24.8};
  const gate=(x,half)=>({id,x:Math.floor(cx+x),z:739,cx:cx+x,cz:cz+5.56,nx:0,nz:1,half});
  const entry={...gate(-1,1.63),main:true},bays=[gate(-17.17,1.80),gate(-13.175,1.78)];
  const fleet=[{number:'031',x:cx-17.15,z:cz+8.582,yaw:.01},{number:'028',x:cx-13.17,z:cz+3.115,yaw:0}];
  function perimeter(w,d,r,n=9){
    const pts=[];
    for(let j=0;j<4;j++){
      const x=j===0||j===3?w/2-r:r-w/2,z=j<2?d/2-r:r-d/2;
      for(let i=0;i<=n;i++){
        const a=(j+i/n)*Math.PI/2;
        pts.push([x+r*Math.cos(a),z+r*Math.sin(a)]);
      }
    }
    return pts;
  }
  function contour(level){
    const [x,z,w,d,r]=section[level];
    return perimeter(w,d,r,8).map(([u,v])=>({x:cx+x+u,z:cz+z+v}));
  }
  function contains(level,x,z,margin=0,room=false){
    const [u,v,w,d,r]=level===3&&!room?terrace:section[level];
    return Math.hypot(Math.max(0,Math.abs(x-cx-u)-w/2+r),Math.max(0,Math.abs(z-cz-v)-d/2+r))<=r-margin;
  }
  // 逐扇划分幕墙。门洞正上方仍有横梁和玻璃。
  function glazing(level,emit,rail=false){
    const [x,z,w,d,r]=rail?terrace:section[level],pts=perimeter(w,d,r,8);
    for(let i=0;i<pts.length;i++){
      const [a,b]=pts[i],[u,v]=pts[(i+1)%pts.length];
      const l=Math.hypot(u-a,v-b),angle=Math.atan2(b-v,u-a),n=l>5?Math.round(l/1.45):1;
      for(let j=0;j<n;j++){
        const X=x+a+(u-a)*(j+.5)/n,Z=z+b+(v-b)*(j+.5)/n;
        if(!level&&Z>z+d/2-.04&&X<3.4)continue;
        const door=!rail&&level===3&&X>x+w/2-.02&&Z>-.97&&Z<.72;
        emit(X,Z,l/n,angle,x+a+(u-a)*j/n,z+b+(v-b)*j/n,n>1&&!(j%2),door);
      }
    }
  }
  const cache=[];
  function panels(level){
    if(cache[level])return cache[level];
    const out=[];
    const add=(u,v,w,yaw,nx,nz,low=0,rail=false,depth=.125)=>{
      const X=cx+u,Z=cz+v;
      let x=Math.floor(X),z=Math.floor(Z);
      if(!contains(level,x+.5,z+.5,0,!rail)){x-=nx;z-=nz;}
      out.push({id,x,z,cx:X,cz:Z,nx,nz,w:w+.009,depth,yaw,lv:level,base:heights[level],low,rail});
    };
    for(const rail of level===3?[false,true]:[false]){
      glazing(level,(X,Z,w,angle,u,v,fin,door)=>{
        const nx=Math.abs(Math.sin(angle))>.707?-Math.sign(Math.sin(angle)):0;
        add(X,Z,w,angle,nx,nx?0:-Math.sign(Math.cos(angle)),door?2.79:0,rail);
      },rail);
    }
    if(!level){
      const line=(a,b,low=0,depth=.16,z=5.56)=>{
        const n=Math.ceil(b-a);
        for(let j=0;j<n;j++)add(a+(b-a)*(j+.5)/n,z,(b-a)/n,0,0,1,low,false,depth);
      };
      for(const x of [-19.18,-15.16,-11.19])line(x-.204,x+.204,0,.64);
      for(const g of bays)line(g.cx-cx-g.half,g.cx-cx+g.half,3.45,.48);
      line(-11.358,-5.582,0,2.48,5.83);
      line(-5.596,-2.63);line(.63,3.97);line(-2.63,.63,3.08);
    }else{
      // 深蓝色徽标柱向大厅内伸入一米，贯穿四层。
      for(let j=0;j<6;j++)add(-10.87+j*.96,5.83,.96,0,0,1,0,false,2.48);
    }
    return cache[level]=out;
  }
  function nearest(level,x,z){
    let best,d=Infinity;
    for(const p of panels(level)){
      if(p.low)continue;
      const delta=(x-p.cx)**2+(z-p.cz)**2;
      if(delta<d){d=delta;best=p;}
    }
    return {...best};
  }
  function definition(makeStyle,registerFloors){
    const b={id,name:proposal.name,kind:'civic',use:'police',district:'cape-village',policeStation:true,
      x0:490,y0:724,x1:530,y1:739,w:41,d:16,floorCount:4,floorHeight:4.2,height:roof,baseY:0,
      liveInterior:true,landmark:true,entrance:{x:512,y:740,dir:'S'},
      shafts:{stairs:[13,2,4,6],elevator:[17,3,3,4]}};
    b.style=makeStyle(b,b.kind,b.district,741);
    b.style.signText=b.name;
    registerFloors(b,'special','policeStation');
    const themes=['接报案大厅 · 失物招领','物证保管 · 影像采集室','指挥调度厅 · 交班简报','海防值班室 · 观海平台'];
    const loose=[[['bucket',-20,-3],['carton',15.9,-5.04]],[['carton',-19.9,-2.72],['can',4.89,-6.75]],
      [['bottle',-19.74,2.4],['carton',-12.57,-6.81]],[['can',8.61,2.7],['bucket',16.4,3.78]]];
    b.floors.forEach((f,i)=>Object.assign(f,{label:(i+1)+'F',program:['lobby','office','office','observatory'][i],
      y:heights[i],height:(heights[i+1]??17.595)-heights[i]-.245,theme:themes[i],tenant:themes[i],
      hours:[0,1440],liftStop:true,work:null,loose:loose[i].map(([kind,x,z])=>({kind,x:cx+x,z:cz+z}))}));
    return b;
  }
  return {id,cx,cz,heights,proposal,replaces,plot,inside,local,drive,section,terrace,stairs,lift,entry,bays,fleet,
    perimeter,contour,contains,glazing,panels,nearest,definition};
})();
if(typeof module!=='undefined')module.exports=PolicePlan;
