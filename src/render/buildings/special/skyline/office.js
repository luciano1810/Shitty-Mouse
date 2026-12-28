// 饰面坐标沿办公岛的长短轴。吊顶独立于墙体，磁板、图线和照片夹归属左隔墙。
function skylineOffice(k,p,m,index){
  const {x,z,c,s,w,d}=m,h=p.ceilY-p.floorY,lab=m.type==='lab';
  const xy=(u,v)=>[x+u*c-v*s,z+u*s+v*c];
  const xyz=(u,y,v)=>[x+u*c-v*s,y,z+u*s+v*c];
  const rail=0x30474a,brass=0xb89358,paper=0xfff6df,ink=0x20494b,ochre=0xf1b963;
  const prior=k.live.owner;
  try{
    k.live.owner=null;
    // Each row has its own acoustic raft. Keep both the return-air grille and the doorway clear.
    const cx=m.door>0?-.465:.465,rows=d>=6.96?[-1.742,1.742]:[d>=4.38?.21:0];
    const width=w-1.78,depth=Math.min(2.36,d-1.49);
    for(const cz of rows){
      const layer=(color,u,v,ww,dd,drop,thick,cut,mat='metal')=>{
        const loop=k.rect(ww,dd,cut,cx+u,cz+v).map(([a,b])=>xy(a,b));
        k.slab(color,loop,h-drop,thick,mat);
      };
      // Flush mounting rail, bronze lip, satin diffuser and a recessed felt liner.
      layer(0x64716e,0,0,width-.19,depth-.19,.052,.051,.094);
      layer(rail,0,0,width,depth,.092,.048,.149);
      layer(brass,0,0,width-.032,depth-.032,.103,.013,.14);
      layer(0xfff0ca,0,0,width-.085,depth-.085,.116,.014,.124,'light');
      layer(0x657672,0,0,width-.232,depth-.232,.124,.01,.092);
      const n=Math.max(2,Math.round((width-.31)/1.06)),pitch=(width-.306)/n;
      for(const side of [-1,1]){
        const v=side*(depth-.306)/4;
        for(let j=0;j<n;j++){
          const u=(j-(n-1)/2)*pitch;
          layer(j%2?0xe3e0d4:0xdcdcd1,u,v,pitch-.017,(depth-.335)/2,.143,.022,.041,'cloth');
          // Perforated ends alternate with plain panels, leaving the centre quiet.
          if(j===0||j===n-1)for(let a=0;a<3;a++)
            layer(0x9aa7a2,u+Math.sign(u)*(pitch*.5-.116-a*.045),v,.013,depth*.206,.145,.003,.005);
        }
        for(const end of [-1,1])
          layer(brass,end*width*.294,side*(depth/2-.079),.026,.082,.121,.029,.003);
      }
    }
    const [wx,wz]=xy(-w/2+.061,0);
    const wall=p.slots.find(o=>o.skyItem===index&&o.kind==='partition'&&
      Math.hypot(o.centerX-p.site.x-wx,o.centerZ-p.site.z-wz)<.025);
    if(!wall||wall.broken)return;
    k.live.owner=wall.roomSlot;
    const {half,height,mid,left}=m.board;
    // Viewed from the workstations, right on the board is local -v.
    const pt=(a,b,t)=>xyz(left+t,mid+b,-a);
    const block=(color,a,b,t,ww,hh,thick,mat='metal')=>{
      const loop=k.rect(thick,ww,0,left+t,-a).map(([u,v])=>xy(u,v));
      k.slab(color,loop,mid+b-hh/2,hh,mat);
    };
    const mark=(color,pts,t,mat='ceramic')=>k.face(color,pts.map(([a,b])=>pt(a,b,t)),mat);
    const strip=(color,a,b,ww,hh,t,mat)=>mark(color,k.rect(ww,hh,0,a,b),t,mat);
    const dot=(color,a,b,r,t,mat)=>mark(color,k.oval(2*r,2*r,12,a,b),t,mat);
    function stroke(color,path,size,t){
      for(let j=1;j<path.length;j++){
        const [a,b]=path[j-1],[u,v]=path[j],r=size/(2*Math.hypot(u-a,v-b));
        const dx=(b-v)*r,dy=(u-a)*r;
        mark(color,[[a-dx,b-dy],[u-dx,v-dy],[u+dx,v+dy],[a+dx,b+dy]],t);
      }
    }
    const top=height/2,split=half*.38,l=-half+.147,r=split-.134;
    const tide=lab?0x244559:0x0e4647,mint=lab?0x96ceda:0x7cddbf;
    block(0x655843,0,0,.018,2*half+.06,height+.068,.034,'wood');
    block(brass,0,0,.037,2*half+.032,height+.036,.023);
    strip(tide,0,0,2*half,height,.051,'plaster');
    strip(0xd3bd95,(half+split)/2,0,half-split,height,.053,'cloth');
    block(rail,split,0,.057,.028,height,.013);
    // Recessed rail with an eraser and two capped dry-erase pens.
    block(rail,(l+r)/2,-top,.061,r-l+.058,.028,.089);
    block(brass,(l+r)/2,-top-.007,.108,r-l+.062,.019,.012);
    block(0x78867c,r-.186,-top+.043,.081,.216,.058,.039,'cloth');
    for(const [a,color] of [[l+.152,0xb3533e],[l+.38,0x287f78]]){
      block(paper,a,-top+.029,.078,.173,.029,.026,'plastic');
      block(color,a+.078,-top+.029,.078,.041,.033,.029,'plastic');
    }
    // Four quarter labels, an evolving twelve-period series and the volume histogram below it.
    const variant=p.level+index,base=-top+.228,ceiling=top-.322;
    const X=t=>l+(r-l)*t,Y=t=>base+(ceiling-base)*t;
    for(let j=0;j<5;j++)strip(j?0x466d6a:0x85a49b,X(.5),Y(j/4),r-l,.009,.054);
    for(let j=0;j<4;j++)strip(0x47706f,X(j/4),Y(.5),.008,ceiling-base,.054);
    const series=[];
    for(let i=0;i<=12;i++){
      const y=.245+.046*i+.116*Math.sin(i*1.36+variant)+.069*Math.cos(i*3.1+variant*.51);
      const a=X(i/12),b=Y(y);
      series.push([a,b]);
      if(i<12){
        const height=.065+.128*(.5+.5*Math.sin(i*2.53+variant));
        strip(i%3===2?0x72af9f:0x508e87,X((i+.5)/12),base+height/2,(r-l)/21,height,.056);
      }
    }
    stroke(mint,series,.025,.06);
    for(let i=0;i<series.length;i+=3){
      const [a,b]=series[i];
      dot(tide,a,b,.046,.062);dot(i===12?ochre:paper,a,b,.029,.064);
    }
    const quarters=[
      [[.1,.72],[.49,1],[.49,0]],[[0,.7],[.14,.96],[.52,1],[.7,.8],[.65,.56],[0,0],[.73,0]],
      [[0,.97],[.68,.97],[.3,.55],[.58,.52],[.71,.32],[.59,.06],[.14,0],[0,.13]],
      [[.57,0],[.57,1],[0,.3],[.78,.3]]
    ];
    function quarter(j,a,b,h,color){
      const pen=path=>stroke(color,path.map(([x,y])=>[a+x*h,b+y*h]),h*.103,.064);
      pen([[.23,0],[.04,.19],[.04,.79],[.24,1],[.57,1],[.74,.8],[.74,.18],[.57,0],[.23,0]]);
      pen([[.45,.31],[.84,-.12]]);
      pen(quarters[j].map(([x,y])=>[x+1.04,y]));
    }
    for(let j=0;j<4;j++)quarter(j,X((j+.5)/4)-.072,-top+.083,.085,0xc3dfd0);
    quarter(variant%4,l,top-.223,.153,paper);
    for(let i=0;i<4;i++){
      const a=l+.428+i*.079,hh=.055+.026*i;
      strip(i===3?ochre:mint,a,top-.22+hh/2,.049,hh,.061);
    }
    for(let j=0;j<4;j++){
      const a=r-j*.182;
      dot(j?mint:ochre,a-.099,top-.154,.023,.062);
      strip(0xb6cfc3,a-.037,top-.154,.068,.013,.061);
    }
    // Pinned schedules. A folded corner and a thin shadow behind each page give the paper depth.
    const pad=half-split;
    function note(x,y,width,hh,turn,t,col,pin,check){
      const a=split+x*pad,b=y*height,ww=width*pad,H=hh*height;
      const point=(u,v)=>[a+u*Math.cos(turn)-v*Math.sin(turn),b+u*Math.sin(turn)+v*Math.cos(turn)];
      const corners=[[-ww/2,-H/2],[ww/2-.059,-H/2],[ww/2,-H/2+.059],[ww/2,H/2],[-ww/2,H/2]];
      mark(0x947c58,corners.map(([u,v])=>point(u+.011,v-.017)),t-.002);
      mark(col,corners.map(([u,v])=>point(u,v)),t);
      mark(0xd1c5a8,[[ww/2-.059,-H/2],[ww/2,-H/2+.059],[ww/2-.059,-H/2+.059]]
        .map(([u,v])=>point(u,v)),t+.002);
      const line=(color,path,size)=>stroke(color,path.map(([u,v])=>point(u*ww,v*H)),size,t+.003);
      line(pin,[[-.38,.25],[.19,.25]],.025);
      for(let j=0;j<3;j++){
        const y=.079-.139*j;
        line(0x818d82,[[check?-.18:-.38,y],[j===2?.091:.327,y]],.011);
        if(check&&j!==2)line(ink,[[-.38,y],[-.33,y-.043],[-.25,y+.054]],.014);
      }
      const [u,v]=point(0,H*.416);
      dot(ink,u+.007,v-.012,.034,t+.004);
      dot(pin,u,v,.031,t+.006);dot(paper,u-.008,v+.009,.008,t+.008);
    }
    note(.335,.177,.423,.431,-.079,.058,paper,0xaf503a,true);
    note(.748,.129,.343,.308,.069,.064,0x98c8bd,ink,false);
    note(.576,-.207,.491,.368,-.033,.071,0xfff4d9,0x367075,true);
    note(.219,-.215,.252,.204,.112,.081,0xf4c669,0x975337,false);
  }finally{k.live.owner=prior;}
}
