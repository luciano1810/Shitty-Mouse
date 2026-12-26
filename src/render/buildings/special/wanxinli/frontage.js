// 油坊街的五开间骑楼。网页和实机共用外廊、栏杆和檐口。
// 橱窗后方的店堂、门扇和开档陈设由各自的室内装配器布置。
function wanxinliFrontage({T,p,box,mesh,live},lot,index,y,high,fill,east=lot.x0+lot.w){
  const {ivory,pine,brass,gold}=p;
  const {x0:left,y0:north,w}=lot;
  const rise=.825,height=high-y,span=(w-.42)/5;
  const arch=(u,width)=>{
    const s=new T.Shape(),r=(width-.29)/2;
    s.moveTo(-width/2,rise+.18);s.lineTo(-width/2,0);s.lineTo(-r,0);
    s.bezierCurveTo(-r,1.26*rise,r,1.26*rise,r,0);
    s.lineTo(width/2,0);s.lineTo(width/2,rise+.18);s.closePath();
    const g=new T.ExtrudeGeometry(s,{depth:.39,curveSegments:16,bevelEnabled:false});
    mesh(g.translate(0,0,-.195),ivory,u,high-1.02,north+.22);
    box(brass,u,high-.298,north-.02,.23,.435,.17);
  };
  function railing(u,len){
    // 实机窗扇沿可破坏的外墙安装，栏杆固定在外侧窗台上。
    const z=north+(live?.046:.25),steps=Math.ceil(len/.34);
    for(const [h,c] of [[.18,pine],[.87,pine],[.98,brass]])box(c,u,y+h,z,len,.071,.092);
    for(let i=0;i<=steps;i++)box(pine,u+len*(i/steps-.5),y+.48,z,.053,.96,.054);
  }
  const pier=x=>{
    box(ivory,x,y+height/2,north+.22,.286,height,.46);
    box(pine,x,y+.244,north+.22,.41,.477,.55);
    box(gold,x,y+.513,north+.22,.403,.077,.553);
    box(ivory,x,high-.963,north+.22,.43,.215,.557);
  };
  function row(x0,width,count,start){
    const bay=width/count;
    for(let i=0;i<count;i++){
      const x=x0+i*bay,u=x+bay/2;
      if(!start||i)pier(x);
      arch(u,bay);
      if(index)railing(u,bay-.26);
      fill(i+start,x,u,bay);
    }
    pier(x0+width);
  }
  row(left+.21,span*5,5,0);
  // 三楼餐室延至车洞上方，后续开间只延续拱廊和窗格。
  if(east>left+w)row(left+w-.21,east-left-w+.06,3,5);
  const center=(left+east)/2;
  box(pine,center,high-.148,north+.01,east-left+.24,.208,.67);
  box(gold,center,high-.039,north-.262,east-left+.33,.069,.172);
}
if(typeof module!=='undefined')module.exports=wanxinliFrontage;
