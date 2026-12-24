// Window displays are part of their shop's real breakable panels. The three
// galleries have different products and signs but share the same shop grid.
const TIDE_MARINA_MARKET=(()=>{
  'use strict';
  const navy=0x173b45,teal=0x23665b,bronze=0xbd8350,gold=0xe2b375,
    timber=0x895937,ivory=0xeee4cc,warm=0xffe7b0,cream=0xf0d7aa;
  const colors=[0xc9663f,0x315f6d,0xf7d792,0xdc9550,0xb34332,0x587565,0x703b40,0xd6bea0];
  const cos=Math.cos,sin=Math.sin,pi=Math.PI;
  function partition(p,b,box,v,axis,u,w,isShop){
    if(!p.atrium||w<.91)return;
    const l=p.level;
    if(v&&u<8&&(axis===33.5||axis===41.5)){
      // The service core and the rail-side gable form the two walls of
      // the double-height entrance. Continue the transit colours into it.
      const s=axis===33.5?1:-1;
      const skin=(c,dy,y,off,wide,h,t,fin)=>box(c,axis+s*off,y,u+dy,t,h,wide,fin);
      skin(navy,0,1.48,.074,w-.015,2.841,.043,'metal');
      for(let i=0;i<6;i++){
        const d=(i-2.5)*.164,z=u+d;
        const h=1.31+.29*cos(.994*z+l)+.16*sin(z*1.917+l*.522);
        skin(i%3===1?bronze:timber,d,.502+h*.5,.122,.085,h,.066,'wood');
        skin(cream,d,.588+h,.123,.087,.035,.06,'metal');
      }
      for(const [y,c] of [[.245,0x9b352e],[.307,0x8255b0],[.369,0x298679],[2.56,warm]]){
        skin(c,0,y,.139,w,.038,.034,y>2?'emit':'metal');
      }
      return;
    }
    if(!isShop||v)return;
    const gate=p.gates.find(g=>g.front+.5===axis&&u>=g.left&&u<g.right);
    if(!gate)return;
    const k=p.gates.indexOf(gate),s=gate.face,style=(k+l*3)%colors.length;
    const center=gate.cx+.5,reach=Math.abs(u-center)-gate.door*.5;
    const face=(c,x,h,d,width,height,depth,fin,roll=0)=>
      box(c,u+x,h,axis+s*d,width,height,depth,fin,0,0,roll);
    if(reach<.51){
      // Fluted jambs are entirely outside the 3/5 m clear opening.
      const side=Math.sign(u-center);
      face(gate.ink,-.322*side,1.136,.054,.29,2.196,.143,'gloss');
      for(let i=0;i<3;i++)face(i===1?warm:bronze,side*(-.404+.08*i),1.107,
        .135,.029,2.128,.031,i===1?'emit':'metal');
    }
    if(reach<.99||reach>1.97)return;
    // One inset vitrine on either side of the entrance. The shelf and its
    // shallow display share the glass bay, leaving the existing aisle clear.
    face(gate.ink,0,.994,-.183,.948,1.722,.039,'gloss');
    face(bronze,0,.171,.039,.96,.108,.037,'metal');
    face(gold,0,1.891,-.097,.96,.074,.227,'metal');
    if(!Tide.prefs.classicModels){
      b.model('glider',p.x0+u-.347*Math.sign(u-center),.858,p.y0+axis,1,1,1,s===1?0:pi);
    }
    for(const side of [-1,1])face(bronze,.455*side,1.037,-.106,.042,1.653,.158,'metal');
    const shell=b.shellPlan;
    b.shellPlan=null;
    try{
      const label=p.shops[k];
      const n=l===2||/书|药|茶|香|杂/.test(label)?3:2;
      for(let row=0;row<n;row++){
        const y=.358+1.42*row/n;
        face(cream,0,y,-.087,.91,.042,.148,'wood');
        face(warm,0,y+1.422/n-.037,-.065,.78,.019,.041,'emit');
        if(l===2||/鲜市|烘焙|茶/.test(label)){
          for(let i=-1;i<2;i++){
            const d=i*.259,t=(style+row*3+i+2)%8;
            face(ivory,d,y+.059,-.089,.233,.057,.11,'stone');
            face(colors[t],d,y+.137,-.095,.182,.093,.114,'gloss');
            face(gold,d,y+.198,-.105,.122,.031,.109,'metal');
            face(t%2?teal:ivory,d-.039,y+.247,-.106,.041,.066,.044,'matte',.417);
          }
        }else if(/书|药|香|杂|数码/.test(label)){
          for(let i=-3;i<=3;i++){
            const d=.111*i,h=.191+.074*cos(i*4.632+k*3+row*.431);
            face(colors[(i+8+style+row)%8],d,y+.023+h/2,-.095,.096,h,.118,'gloss');
            face(ivory,d,y+.063,-.032,.069,.022,.012,'matte');
          }
        }else{
          for(const i of [-1,1]){
            const u=i*.213,t=(i+8+style+row)%8;
            face(colors[t],u,y+.235,-.102,.344,.397,.105,'matte');
            face(gold,u,y+.286,-.04,.355,.045,.018,'metal');
            face(ivory,u,y+.466,-.113,.173,.041,.045,'metal');
            for(const d of [-.08,.08])face(bronze,u+d,y+.433,-.114,.019,.079,.044,'metal');
          }
        }
      }
    }finally{b.shellPlan=shell;}
  }

  function frontage(box,level,n,left,right,z,s,y,ink,distant){
    const w=right-left,c=(left+right)/2;
    const tone=level===2?[0xab4c32,0x76603f,0x265655][n%3]:ink;
    // Inset warm signs each occupy their own wood or porcelain surround.
    box(0x453930,c,y+2.921,z+s*.289,w,.094,.622,'wood');
    for(const sign of [-1,1]){
      const x=c+sign*(w*.5-.298);
      box(tone,x,y+1.142,z+s*.114,.441,2.211,.267,'matte');
      box(bronze,x+sign*.173,y+1.122,z+s*.267,.049,2.164,.068,'metal');
      box(ivory,x,y+.193,z+s*.145,.49,.287,.317,'stone');
    }
    if(distant){
      box(gold,c,y+2.183,z+s*.269,w,.051,.331,'metal');
      return;
    }
    const parts=Math.ceil(w/.536);
    for(let i=0;i<parts;i++){
      const t=(i+.5)/parts;
      const x=left+t*w;
      const radius=level===2?.473+.123*sin(pi*t):.352+.097*cos(2*pi*t+n);
      const hue=i%2===1?ivory:tone;
      box(level===2?hue:timber,x,y+2.883,z+s*radius,w/parts-.007,.08,radius*1.58,'wood',0,s*.146);
      box(level===2?hue:bronze,x,y+2.748,z+s*(radius*1.75),w/parts+.001,.164,.056,'metal');
      if(i%4===1)box(warm,x,y+2.787,z+s*radius,.076,.043,.195,'emit');
    }
  }

  function gallery(p,b,box){
    // Laminated wood reveals and curling lines of light draw the eye
    // around the three-storey opening without occupying the transfer lane.
    const cy=p.storey*3-p.floorY-.23,cx=49.5,cz=19.5;
    const ring=(rx,rz,h,col,thick,tall,kind)=>{
      const count=52;
      for(let i=0;i<count;i++){
        const angle=2*pi*(i+.5)/count,d=pi/count;
        const x=rx*cos(angle-d),z=rz*sin(angle-d),u=rx*cos(angle+d),v=rz*sin(angle+d);
        box(col,cx+(x+u)/2,h,cz+(z+v)/2,Math.hypot(u-x,v-z)+.014,tall,thick,kind,Math.atan2(z-v,u-x));
      }
    };
    for(let j=0;j<3;j++){
      const t=j*.241,h=cy-.323+.07*j;
      ring(5.84-t,4.812-t,h,j===1?bronze:timber,.137,.198,'wood');
      ring(5.84-t,4.812-t,h-.097,j===1?0xffc87b:warm,.057,.028,'emit');
    }
    for(let i=0;i<48;i++){
      const a=2*pi*i/48,x=49.5+5.607*cos(a),z=19.5+4.572*sin(a);
      const ceiling=cy-.496,h=.38+.53*(1+cos(a*3.0+1.94));
      // All pendants hang inside the void, away from the upper balustrade.
      box(bronze,x,ceiling-.5*h,z,.017,h,.017,'metal');
      b.cyl(i%3===1?gold:navy,.074,.145,p.x0+x,ceiling-h,p.y0+z,'metal',6);
      b.cyl(i%3===0?0xffd085:0xfff2c6,.057,.341,p.x0+x,ceiling-h-.231,p.y0+z,'emit',6);
    }
    // The north threshold is a real opening in 2F. A higher ribbed reveal
    // visually continues the public hall on the other side of the joint.
    const height=p.storey*2-p.floorY-.23;
    for(let i=-8;i<=8;i++){
      const x=37.5+i*.278,h=.126+.128*cos(i*.279);
      box(timber,x,height-h*.5,3.506,.087,h,6.98,'wood');
      if(i%4===0)box(warm,x,height-h-.012,3.506,.048,.024,6.953,'emit');
    }
  }
  return {partition,frontage,gallery};
})();
