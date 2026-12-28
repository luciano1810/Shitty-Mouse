// A sectional model. Low cut walls reveal doorways, equipment and the paired stair flights.
// Individual modules are drawn in desk/room coordinates and rotated onto their true floor bearing.
module.exports=function fittings(k,s,p){
  const {slab,halo,beam,at,box,drum,tree,mix,sub,rect,oval}=k;
  const [accent,wood,fabric]=p.theme,wall=0xede8db,white=0xf4f0e7,edge=0x33484c,steel=0x7e8e8f,
    dark=0x243335,flax=0xd8c6aa,linen=0xe6d9be,clay=0xb16f51,glass=0x94b6b7;
  const hotel=['gate','bay','moon'].includes(s.key);
  // A straight horizontal wall with constant thickness and an explicit vertical extent.
  function strip(c,a,b,y,h,t){
    const [dx,dz]=sub(b,a),size=Math.hypot(dx,dz);
    if(size<.005)return;
    const q=[dz*t/(2*size),-dx*t/(2*size)];
    slab(c,[k.offset(a,q),k.offset(b,q),k.offset(b,q,-1),k.offset(a,q,-1)],y,h);
  }
  if(!k.live){
  for(const loop of p.decks){
    slab(0x96785d,loop,-.39,.35);
    halo(0x515d5b,loop,.76,.077,.065);
    for(const [i,[x,z]] of loop.entries())if(loop.length<28||i%3===0)box(steel,x,.36,z,.064,.8,.064);
  }
  for(const {loop,open,name} of p.parts){
    slab(0x626760,loop,-.51,.36);
    slab(name==='bridge'?flax:hotel?0xe3d6be:0xd7d7ca,loop,-.155,.155);
    // Intersect tile joints with this particular floor polygon, including the curved edges.
    const joint=hotel?0xcbbca7:0xc1c2b8;
    for(const axis of [0,1]){
      const across=1-axis,cell=hotel&&p.floor.program==='hotel'?(axis?.54:3.68):1.52;
      for(let v=-12.84;v<13;v+=cell){
        const intersections=[];
        for(const [i,a] of loop.entries()){
          const b=loop[(i+1)%loop.length];
          if((a[axis]>v)!==(b[axis]>v))intersections.push(mix(a,b,(v-a[axis])/(b[axis]-a[axis])));
        }
        intersections.sort((a,b)=>a[across]-b[across]);
        for(let j=1;j<intersections.length;j+=2)strip(joint,intersections[j-1],intersections[j],.0004,.0014,.017);
      }
    }
    // Cut the glazing only at the actual street entrance and skybridge connections.
    for(const [i,a] of loop.entries()){
      const b=loop[(i+1)%loop.length];
      let segments=[[a,b]];
      if(open.includes(i)){
        if(name==='bridge')continue;
        segments=[[a,[Math.sign(a[0])*5.5,a[1]]],[[Math.sign(b[0])*5.5,b[1]],b]];
      }
      const portal=p.portals.find(t=>t.j===i);
      if(portal){
        const ends=[-1,1].map(q=>[portal.x+q*portal.w/2*portal.c,portal.z+q*portal.w/2*portal.s]);
        segments=[[a,ends[0]],[ends[1],b]];
        strip(wood,ends[0],ends[1],.002,.02,.66);
        for(const [x,z] of ends)box(edge,x,.74,z,.103,1.48,.103);
      }
      if(name!=='bridge'&&Math.abs(a[1]-b[1])<.01){
        for(const suite of p.items.filter(m=>m.balcony)){
          const u=suite.w/2-.765;
          const x=suite.x+suite.c*u,z=suite.z-suite.c*suite.d/2;
          if(Math.abs(z-a[1])>1.12)continue;
          const left=x-.521,right=x+.521;
          segments=segments.flatMap(([a,b])=>{
            const low=Math.min(a[0],b[0]),high=Math.max(a[0],b[0]);
            if(left<=low||right>=high)return [[a,b]];
            const at=a[1];
            strip(wood,[left,at],[right,at],.003,.024,.33);
            for(const v of [left,right])box(edge,v,.621,at,.078,1.24,.078);
            return [[[low,at],[left,at]],[[right,at],[high,at]]];
          });
        }
      }
      const door=p.entry[0];
      if(door){
        const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
        const u=((door.x-a[0])*dx+(door.z-a[1])*dz)/l;
        if(Math.abs((door.x-a[0])*dz-(door.z-a[1])*dx)<.01&&u>1.5&&u<l-1.5){
          segments=[[a,mix(a,b,(u-1.5)/l)],[mix(a,b,(u+1.5)/l),b]];
          strip(accent,segments[0][1],segments[1][0],.007,.018,1.75);
          for(const [x,z] of [segments[0][1],segments[1][0]])box(wood,x,1.03,z,.24,2.06,.24);
        }
      }
      for(const [u,v] of segments){
        strip(edge,u,v,-.09,.31,.13);
        strip(glass,u,v,.21,.31,.082);
        strip(steel,u,v,.52,.055,.086);
        const n=Math.max(1,Math.round(Math.hypot(...sub(v,u))/1.87));
        for(let j=0;j<=n;j++){
          const [x,z]=mix(u,v,j/n);
          box(edge,x,.49,z,.056,.98,.056);
        }
      }
    }
  }
  if(p.decks.length){
    const y=0;
    if(s.key==='moon'){
      if(p.level===3){
        slab(0x529697,rect(10.57,2.37,.29,-4.66,-7.39),-.039,.057,'glass');
        halo(white,rect(10.71,2.51,.28,-4.66,-7.39),.036,.14,.07);
      }
      if(p.level%3===0){
        const d=p.decks[0],n=Math.min(...d.map(v=>v[1])),r=Math.max(...d.map(v=>v[0]));
        k.garden(r-4.56,y-.04,n+1.15,5.48,.87,2.42);
      }
    }else if(s.key==='marine'){
      for(const [x,z,h] of p.gardens){
        drum(0x788b7c,x,-.04,z,.436,.34,.51,'stone',9);
        tree(x,.30,z,h);
      }
    }else if(s.key==='civic'){
      k.garden(-7.38,y,-6.58,6.2,1.5,3.63);k.garden(-9.57,y,2.7,1.24,7.63,3.31);
      for(const z of [-9.28,9.28])box(flax,-11.52,.86,z,1.32,1.72,1.54);
    }else if(s.key==='galaxy'){
      const loop=k.grow(p.decks[0],-1.03);
      for(let i=0;i<48;i+=4)tree(loop[i][0],-.03,loop[i][1],1.98);
    }else if(s.key==='iron'){
      const [[l,n],[r],[,b]]=p.decks[0],x=(l+r)/2,z=(b+n)/2;
      k.garden(x<0?l+1.17:r-1.17,-.04,z,1.32,(b-n)*.74,2.68);
      k.garden(x,-.04,z<0?n+1.18:b-1.18,(r-l)*.71,1.29,2.49);
    }else if(s.key==='bay'&&p.level%3!==1){
      for(const q of [-1,1]){
        const slice=p.decks[0].slice(q<0?1:36,q<0?22:57);
        const [x,z]=slice.reduce((a,b)=>q*a[1]>q*b[1]?a:b);
        k.garden(x*.91,-.04,q*(Math.abs(z)-1.05),2.52,.75,1.87);
      }
    }
  }
  }
  // Slatted benches, side tables and privacy screens follow the actual outline of each terrace.
  function balconySeats(x,z,angle,len,back=true){
    const c=Math.cos(angle),s=Math.sin(angle);
    const local=(u,v)=>[x+c*u-s*v,z+c*v+s*u];
    const plank=(color,u,v,w,d,y,h)=>slab(color,rect(w,d,.021,u,v).map(([i,j])=>local(i,j)),y,h);
    for(const q of [-1,1])plank(edge,q*(len/2-.224),0,.109,.552,-.035,.402);
    for(let j=-2;j<=2;j++)plank(j%2?wood:0xd3b285,0,j*.132,len,.119,.355,.084);
    if(back){
      plank(edge,0,-.302,len,.086,.412,.418);
      plank(fabric,0,-.236,len-.092,.128,.455,.405);
      plank(white,0,.054,len-.103,.476,.443,.081);
    }
  }
  function terraceTable(x,z){
    drum(edge,x,-.035,z,.161,.547,.091);
    drum(wood,x,.512,z,.393,.058,.392,'stone',18);
    drum(white,x,.57,z,.347,.027,.347,'stone',18);
    drum(accent,x+.117,.597,z,.079,.125,.08);
  }
  function planter(x,z,w,d){
    box(0x737c71,x,.218,z,w,.51,d);
    box(0x58725a,x,.498,z,w-.091,.115,d-.084);
    for(let i=0;i<3;i++)tree(x+(i-1)*w*.283,.556,z+(i-1)*d*.285,.81+(i%2)*.46);
  }
  function gallery(){
    const loop=p.decks[0];
    if(s.key==='bay'){
      // Furniture on the two broad side arcs stays out of the north/south balcony doorways.
      for(const q of [-1,1]){
        const x=q*11.395;
        for(const side of [-1,1]){
          balconySeats(x,side*3.42,q*Math.PI/2,2.88);
          terraceTable(x-q*.672,side*1.78);
          planter(x,side*.689,.721,1.06);
        }
      }
      if(p.floor.program==='hotel'){
        for(const q of [-1,1]){
          const suite=p.items.filter(m=>m.type==='suite'&&Math.sign(m.z)===q);
          const edge=loop.slice(q<0?0:35,q<0?23:58);
          const height=x=>Math.min(...edge.filter(t=>Math.abs(t[0]-x)<1.31).map(t=>Math.abs(t[1])));
          const crest=edge.reduce((a,b)=>q*a[1]>q*b[1]?a:b);
          for(const m of suite){
            const x=m.x+m.c*(-m.w*.17);
            if(height(x)>8.39&&(p.level%3===1||Math.abs(crest[0]*.91-x)>2.52)){
              balconySeats(x,q*7.762,q<0?Math.PI:0,1.69,false);
            }
          }
        }
      }
    }
    if(s.key==='moon'&&p.level%3===0){
      const z=Math.min(...p.parts[0].loop.map(t=>t[1]))-1.133;
      if(p.level===3){
        for(const x of [2.16,4.68,7.2])balconySeats(x,z-.472,Math.PI,2.03);
        for(const x of [3.39,5.91])terraceTable(x,z-.995);
        for(let i=0;i<4;i++)box(0x76aeaa,-8.52+i*2.32,.023,-7.47,.987,.018,.052);
      }else{
        const x=Math.min(...p.parts[0].loop.map(t=>t[0]))-1.32;
        balconySeats(x,1.59,-Math.PI/2,2.73);
        terraceTable(x+.677,-.064);
        balconySeats(.12,z,Math.PI,3.13);terraceTable(2.16,z-.128);
      }
    }
    if(s.key==='iron'){
      const [[l,n],[r],[,b]]=loop,q=l+r<0?-1:1,t=n+b<0?-1:1;
      const x=q*8.671,z=t*8.554;
      for(const s of [-1,1]){
        balconySeats(x,s*4.394-.023,q*Math.PI/2,2.923);
        terraceTable(x-q*.693,s*5.533);
        balconySeats(s*3.49,z,t>0?Math.PI:0,3.12);
      }
      planter(x,z,1.239,1.161);
      for(let j=-3;j<=3;j++)box(0xb79870,x,.002,j*.78,.934,.052,.73);
    }
  }
  if(k.live){
    balconySeats=k.live.wrap('bench',balconySeats);
    terraceTable=k.live.wrap('table',terraceTable);
    planter=k.live.wrap('plant',planter);
  }
  if(p.decks.length)gallery();
  if(p.story&&s.key==='bay'){
    slab(0xbd8165,rect(2.18,3.77,.05,0,-2.56),.018,.018);
    halo(flax,rect(2.08,3.66,.05,0,-2.56),.039,.041,.004);
    halo(0xe5b988,rect(1.925,3.522,.109,0,-2.56),.04,.016,.005);
    for(const x of [-1.43,1.43])for(const z of [-3.9,-1.26]){
      const brass=0xc99a5f;
      drum(0x775340,x,.011,z,.137,.046,.137,'wood',16);
      drum(brass,x,.057,z,.136,.069,.068,'metal',16);
      drum(white,x,.126,z,.069,.445,.041,'ceramic',12);
      drum(brass,x,.571,z,.052,.153,.026,'metal',12);
      drum(brass,x,.724,z,.037,.026,.114,'metal',16);
      drum(brass,x,.746,z,.176,.019,.176,'metal',24);
      drum(0xffdfaa,x,.765,z,.165,.165,.115,'light',24,.8);
      for(let i=0;i<12;i++){
        const a=i*k.tau/12,u=Math.cos(a),v=Math.sin(a);
        beam(0xdcad79,[x+u*.166,.763,z+v*.166],[x+u*.115,.93,z+v*.115],.009);
      }
      drum(brass,x,.929,z,.122,.017,.122,'metal',24);
      drum(brass,x,.946,z,.038,.026,.019,'metal',12);
    }
  }
  if(s.key==='civic'&&p.decks.length){
    for(const z of [-3.82,3.91]){
      box(edge,-5.96,.219,z,3.96,.438,.6);
      box(wood,-5.96,.46,z,4.08,.112,.715);
    }
    for(const x of [-10.3,-8.83,-7.36,-5.89,-4.42,-2.95])box(0xcbbc9e,x,-.011,-2.42,1.38,.058,1.14);
  }
  if(s.key==='gate'&&p.parts.some(t=>t.name==='bridge')){
    slab(0x9cafa9,rect(1.812,5.41,.106),.005,.013);
    for(const q of [-1,1]){
      box(wood,q*.813,.028,0,.039,.017,5.278);

    }
  }
  const furnish=typeof joinery==='function'?joinery:require('./joinery.cjs');
  for(const m of p.items){
    const {w,d,type}=m;
    if(k.live&&type==='core')continue;
    k.live?.begin(m);
    const point=(u,v)=>[m.x+m.c*u-m.s*v,m.z+m.s*u+m.c*v];
    const xyz=(u,y,v)=>{const [x,z]=point(u,v);return [x,y,z];};
    const loop=poly=>poly.map(([x,z])=>point(x,z));
    const block=(c,x,z,width,depth,y,h,r=0,mat='stone')=>slab(c,loop(rect(width,depth,r,x,z)),y,h,mat);
    const cyl=(c,x,z,r,y,h,r2=r,n=16)=>drum(c,...xyz(x,y,z),r,h,r2,'stone',n);
    const rod=(c,a,b,t)=>beam(c,xyz(...a),xyz(...b),t);
    // Inlaid trim, markings and controls share the parent solid and material batch.
    const badge=(c,x,z,y,ww,hh)=>k.face(c,[
      xyz(x-ww/2,y,z),xyz(x+ww/2,y,z),xyz(x+ww/2,y+hh,z),xyz(x-ww/2,y+hh,z)]);
    const inlay=(c,poly,y)=>k.face(c,at(loop(poly),y).reverse());
    function rug(c,x,z,ww,dd){
      block(c,x,z,ww,dd,.004,.009,.084);
      halo(linen,loop(rect(ww-.13,dd-.13,.058,x,z)),.017,.028,.004);
    }
    // Upholstery is lofted between rounded rectangular profiles. The contact pass
    // uses one envelope for the whole cushion, including its piping and rake.
    function cushion(c,x,z,y,width,depth,height,rake=0,tilt=0,piping=linen){
      if(k.live?.contactOnly){
        block(c,x,z,width,depth+Math.abs(rake),y,height);
        return;
      }
      const pillow=Math.abs(tilt)>.06,trim=Math.min(pillow?.161:.107,width*.41,depth*.58,height*.6);
      const ring=(t,pad)=>at(loop(oval(width-pad,depth-pad,24,0,0,0,pillow?.61:.39).map(([u,v])=>
        [x+u+(t-.5)*tilt,z+v+(t-.5)*rake])),y+height*t);
      const levels=[[0,1],[.075,.37],[.24,.056],[.49,0],[.704,0],
        [.704+Math.min(.067,.008/height),-.036],[.836,.118],[.957,.502],[1,1]];
      let prev=null;
      for(const [j,[t,pad]] of levels.entries()){
        const row=ring(t,pad*trim);
        if(prev)k.sides(j===5?piping:c,prev,row,'cloth');
        else k.face(c,row,'cloth');
        prev=row;
      }
      k.face(c,prev.reverse(),'cloth');
    }
    function mug(x,z,y,c=white){
      const rim=.078,coffee=0x543326;
      cyl(c,x,z,.057,y,.119,rim);
      halo(c,loop(oval(.156,.156,16,x,z)),y+.123,.009,.015);
      cyl(coffee,x,z,.069,y+.119,.004,.069,16);
      const handle=[[.068,.104],[.107,.108],[.129,.092],[.13,.061],[.106,.036],[.061,.033]];
      k.line(c,handle.map(([u,h])=>xyz(x+u,y+h,z)),.017,.018,'stone');
      // A broken ring of crema, leaving the dark centre visible from above.
      const arc=(j,r)=>xyz(x+r*Math.cos(j*.29),y+.125,z+r*Math.sin(j*.29));
      for(let j=0;j<14;j++)k.face(0xc89b69,[arc(j,.058),arc(j,.048),arc(j+1,.048),arc(j+1,.058)]);
    }
    function coffeeTable(x,z,r,h,c=white){
      const bronze=0xb58b54;
      cyl(edge,x,z,r*.68,.018,.025,r*.68,24);
      cyl(bronze,x,z,r*.68,.043,.03,r*.61,24);
      // Flute the column itself rather than attaching overlapping collision rods.
      if(k.live?.contactOnly)cyl(wood,x,z,r*.57,.073,h-.156,r*.44,24);
      else{
        const flute=(j,t)=>{
          const a=k.tau*j/48,b=r*(t?.44:.57)-(j%2?.013:0);
          return xyz(x+b*Math.cos(a),t?h-.083:.073,z+b*Math.sin(a));
        };
        for(let j=0;j<48;j++)k.face(j%2?wood:0x906846,[flute(j,0),flute(j,1),flute(j+1,1),flute(j+1,0)]);
      }
      cyl(bronze,x,z,r*.52,h-.088,.023,r*.79,24);
      cyl(wood,x,z,r*.91,h-.067,.019,r*.977,32);
      const inset=type==='endTable';
      if(inset){
        cyl(wood,x,z,r,h-.048,.026,r-.004,32);
        cyl(bronze,x,z,r-.028,h-.022,.01,r-.034,32);
      }else cyl(c,x,z,r,h-.048,.036,r,32);
      const rim=inset?r-.046:r;
      cyl(c,x,z,rim,h-.012,.012,rim-.014,32);
      if(type==='suite'||type==='lounge'||inset){
        const page=(color,u,v,w,d,y,t)=>slab(color,loop(rect(w,d,0,u,v).map(([a,b])=>
          [x-r*(inset?.32:.47)+.959*a+.282*b,z+.018-.282*a+.959*b])),h+y,t);
        page(white,0,0,.205,.275,0,.016);
        page(accent,0,0,.209,.278,.016,.006);
        page(0x79b3b3,.011,.027,.155,.143,.022,.003);
        page(linen,-.018,-.091,.131,.028,.022,.003);
        page(clay,.046,.077,.084,.042,.025,.003);
        page(flax,-.054,.116,.068,.009,.022,.003);
      }
    }
    function banquetPlinth(radius,low,high,large){
      // One circular support, with a fluted drum between a stepped foot and rolled rim.
      if(k.live?.contactOnly){
        cyl(large?accent:wood,0,0,radius,low,high-low);
        return;
      }
      const n=large?64:32,brass=0xc9a467;
      const ring=(scale,y,fold=0)=>at(loop(oval(radius*2,radius*2,n).map(([x,z],i)=>{
        const r=scale-(i%2?fold:0);
        return [x*r,z*r];
      })),y);
      const base=ring(.96,low),toe=ring(1,low+.049),heel=ring(.96,low+.073);
      const bottom=ring(.929,low+.095,.032),top=ring(.912,high-.103,.032);
      const roll=ring(.978,high-.076),neck=ring(.98,high-.036),rim=ring(1,high);
      k.face(edge,base);k.sides(0x785339,base,toe,'wood');k.sides(brass,toe,heel,'metal');
      k.sides(edge,heel,bottom);
      for(let i=0;i<n;i++){
        const j=(i+1)%n;
        k.face(large?accent:wood,[bottom[i],top[i],top[j],bottom[j]],large?'cloth':'wood',0,i%2?.78:1.11);
      }
      k.sides(brass,top,roll,'metal');k.sides(0x674738,roll,neck,'wood');k.sides(brass,neck,rim,'metal');
    }
    function seat(x,z,a=0,c=accent){
      const dx=Math.sin(a),dz=Math.cos(a);
      const local=(u,y,v)=>[x+dx*v+dz*u,y,z+dz*v-dx*u];
      const bar=(color,a,b,w,d)=>beam(color,xyz(...local(...a)),xyz(...local(...b)),w,d);
      const guest=['dine','lounge','salon','booth','suite','seats'].includes(type)||
        (type==='watch'||type==='chief')&&c===fabric;
      if(guest){
        const brass=0xd8b477,walnut=0x80533a,velvet=c===wood?linen:c;
        const pos=(...v)=>xyz(...local(...v));
        // The four feet and the rolled edge of the seat remain inside the old 51 cm square.
        for(const q of [-1,1]){
          for(const t of [-1,1]){
            const foot=[q*.151,.064,t*.149];
            bar(brass,[q*.155,.014,t*.151],foot,.036,.036);
            bar(walnut,foot,[q*.134,.39,t*.129],.044,.044);
          }
          bar(walnut,[q*.134,.374,.129],[q*.141,.686,.166],.038,.042);
        }
        if(k.live?.contactOnly){
          block(c,x,z,.51,.51,.368,.135,.075);
          block(c,x+dx*.193,z+dz*.193,.48-.37*Math.abs(dx),.48-.37*Math.abs(dz),.542,.367,.032);
          return;
        }
        const edge=(radius,y)=>oval(radius*2,radius*1.96,14).map(([u,v])=>pos(u,y,v));
        const base=edge(.206,.361),roll=edge(.228,.402),lip=edge(.245,.416),
          seam=edge(.254,.451),crown=edge(.232,.503);
        k.face(walnut,base,'wood');k.sides(walnut,base,roll,'wood');
        k.sides(brass,roll,lip,'metal');k.sides(velvet,lip,seam,'cloth');
        k.sides(velvet,seam,crown,'cloth');k.face(velvet,crown.reverse(),'cloth');
        // A continuous curved oval frame surrounds an upholstered insert on both faces.
        const back=(u,v,t)=>pos(u,.725+v,.186+v*.12-1.75*u*u+t);
        const profile=(scale,t)=>oval(.428*scale,.368*scale,16,0,0,0,.83).map(([u,v])=>back(u,v,t));
        const front=profile(1,-.021),rear=profile(1,.021);
        k.sides(walnut,rear,front,'wood');
        for(const q of [-1,1]){
          const rim=profile(.889,.028*q),pad=profile(.826,.031*q),mid=back(0,0,.04*q);
          const [a,b,f]=q<0?[front,rim,pad]:[rear.slice().reverse(),rim.reverse(),pad.reverse()];
          k.sides(walnut,a,b,'wood');k.sides(brass,b,f,'metal');
          for(let i=0;i<f.length;i++)k.face(velvet,[mid,f[(i+1)%f.length],f[i]],'cloth');
        }
        return;
      }
      // The task chair is one movable fixture. Keep its tested seat, arms and
      // running gear as collision volumes, independent of the upholstery seams.
      const contact=k.live?.contactOnly,graphite=0x28363b,silver=0xb4c4c5,rubber=0x1c262e;
      const pos=(...v)=>xyz(...local(...v));
      for(let j=0;j<5;j++){
        const t=k.tau*j/5,s=Math.sin(t),c=Math.cos(t),u=s*.219,v=c*.219;
        bar(steel,[0,.136,0],[u,.081,v],.036,.026);
        if(contact){
          bar(dark,[u-.025,.052,v],[u+.025,.052,v],.061,.059);
          continue;
        }
        // A fork and two rollers, with their shared axle tangent to the star base.
        const wheel=(off,r)=>oval(2*r,2*r,8).map(([b,y])=>pos(u+c*off+s*b,.047+y,v-s*off+c*b));
        bar(silver,[s*.046,.139,c*.046],[s*.205,.1,c*.205],.014,.014);
        bar(graphite,[u,.045,v],[u,.089,v],.028,.029);
        for(const q of [-1,1]){
          const inner=wheel(q*.009,.032),outer=wheel(q*.028,.032),hub=wheel(q*.029,.013);
          k.sides(rubber,q>0?inner:outer,q>0?outer:inner,'rubber');
          k.face(rubber,q>0?inner:inner.reverse(),'rubber');
          k.face(rubber,q>0?outer.reverse():outer,'rubber');
          k.face(steel,q>0?hub.reverse():hub,'metal');
        }
      }
      cyl(edge,x,z,.055,.084,.185,.05,8);cyl(silver,x,z,.033,.269,.127,.033,8);
      if(contact){
        block(edge,x,z,.323,.318,.368,.05,.045);
        block(c,x,z,.51,.51,.413,.09,.075);
        block(c,x+dx*.193,z+dz*.193,.48-.37*Math.abs(dx),.48-.37*Math.abs(dz),.49,.42,.032);
        for(const q of [-1,1]){
          bar(edge,[q*.222,.471,.046],[q*.222,.634,.046],.029,.038);
          bar(dark,[q*.222,.634,-.137],[q*.222,.634,.116],.049,.034);
        }
        bar(edge,[0,.39,.167],[0,.693,.217],.085,.033);
        return;
      }
      cyl(graphite,x,z,.078,.108,.039,.062,10);
      cyl(steel,x,z,.052,.254,.021,.051,10);
      bar(graphite,[0,.353,-.087],[0,.353,.118],.049,.143);
      bar(silver,[.049,.353,.012],[.183,.337,-.046],.013,.013);
      bar(graphite,[.159,.34,-.036],[.213,.329,-.058],.029,.05);
      // Waterfall front and a softer rolled edge around the shallow seat pan.
      const pad=(w,d,y)=>oval(w,d,12,0,0,0,.43).map(([u,v])=>
        pos(u*(1-.12*v),y-(v<-.179?.016:0),v-.003));
      const pan=pad(.347,.341,.368),lip=pad(.476,.461,.407),cord=pad(.494,.49,.42),
        full=pad(.498,.494,.462),top=pad(.449,.435,.503);
      k.face(graphite,pan,'plastic');k.sides(graphite,pan,lip,'plastic');
      k.sides(steel,lip,cord,'metal');k.sides(c,cord,full,'cloth');k.sides(c,full,top,'cloth');
      const centre=pos(0,.503,0);
      for(let i=0;i<top.length;i++)k.face(c,[top[i],centre,top[(i+1)%top.length]],'cloth');
      // The back bows around the shoulders and reclines towards its crest.
      // All woven strips terminate inside the rim, so the space between them is real.
      const back=(u,t,offset=0)=>pos(u,.546+.326*t,.17+.046*t*t-.78*u*u+offset);
      const half=t=>.166+.044*t-.024*t*t;
      const outline=[[0,0],[.84,0],[1,.096],[1,.53],[1,.91],[.89,.987],[0,1],
        [-.89,.987],[-1,.91],[-1,.53],[-1,.096],[-.84,0]];
      const ring=(expand,offset)=>outline.map(([u,t])=>back(u*(half(t)+expand),t+(t-.44)*expand*5.19,offset));
      const front=ring(.039,-.014),rear=ring(.039,.018),inside=ring(0,-.011),outside=ring(0,.014),trim=ring(.008,.019);
      k.sides(graphite,rear,front,'plastic');k.sides(graphite,front,inside,'plastic');
      k.sides(graphite,inside,outside,'plastic');k.sides(steel,outside,trim,'metal');
      k.sides(graphite,trim,rear,'plastic');
      for(let j=0;j<16;j++){
        const t=(j+.07)/16,b=t+.044;
        const knit=(u,v)=>back(u*(half(v)+.006),v);
        for(let i=-2;i<2;i++){
          const l=i/2,r=l+.5;
          k.face(c,[knit(l,t),knit(r,t),knit(r,b),knit(l,b)],'cloth',0,j%2?1.24:.96);
        }
      }
      for(let i=-3;i<=3;i++)for(let j=0;j<3;j++){
        const u=i*.046,t=j/3,b=(j+1)/3;
        k.face(edge,[back(u-.004,t,.004),back(u+.004,t,.004),back(u+.004,b,.004),back(u-.004,b,.004)],'cloth');
      }
      // Suspended lumbar rail and twin aluminium stays, seen from the aisle.
      bar(graphite,[0,.39,.167],[0,.501,.218],.067,.039);
      for(const q of [-1,1]){
        bar(silver,[q*.01,.477,.221],[q*.137,.653,.2],.028,.029);
        bar(graphite,[0,.65,.215],[q*.197,.65,.172],.052,.029);
        const pivot=(v,r)=>oval(2*r,2*r,8,q*.168,.649).map(([u,y])=>pos(u,y,v));
        const capBolt=pivot(.205,.022);
        k.sides(steel,capBolt,pivot(.164,.022),'metal');k.face(silver,capBolt,'metal');
        k.face(graphite,pivot(.207,.009),'plastic');
        bar(graphite,[q*.149,.391,.061],[q*.222,.451,.046],.036,.041);
        bar(steel,[q*.222,.451,.046],[q*.222,.623,.046],.025,.03);
        bar(graphite,[q*.222,.523,.046],[q*.222,.62,.046],.034,.042);
        const rest=(w,d,y)=>rect(w,d,.017,q*.222,-.011).map(([u,v])=>pos(u,y,v));
        const foot=rest(.043,.206,.608),rim=rest(.061,.255,.626),cap=rest(.054,.244,.651);
        k.sides(steel,foot,rim,'metal');k.sides(rubber,rim,cap,'rubber');k.face(rubber,cap.reverse(),'rubber');
      }
    }
    function table(x,z,ww,dd,h=.78,c=wood){
      block(edge,x,z,ww-.091,dd-.086,h-.095,.033,.044);
      block(c,x,z,ww,dd,h-.062,.062,.071);
      for(const q of [-1,1]){
        const u=x+q*(ww/2-.16);
        block(edge,u,z,.083,dd*.79,.012,.043);
        for(const side of [-1,1])block(edge,u,z+side*(dd*.395-.046),.083,.092,.055,h-.149);
      }
      block(edge,x,z,ww-.26,.124,h-.174,.079);
    }
    let seq=0;
    function screen(x,z,q,h=.78){
      const gunmetal=0x263239,aluminium=0x91a0a1,graphite=0x1c262d;
      const pos=(u,v,t)=>xyz(x+q*u,h+v,z+q*t);
      const plate=(c,u,v,t,ww,dd,hh,corner,mat='metal')=>
        block(c,x+u*q,z+t*q,ww,dd,h+v,hh,corner,mat);
      // Die-cast foot, adjustable spine, pivot and the wire exit behind the screen.
      plate(graphite,0,0,0,.341,.209,.013,.036);
      plate(aluminium,0,.013,0,.335,.203,.009,.033);
      plate(gunmetal,0,.022,-.014,.076,.075,.262,.012);
      plate(aluminium,0,.076,-.023,.061,.077,.311,.011);
      plate(graphite,0,.265,-.027,.144,.093,.151,.024);
      plate(graphite,0,.168,0,.749,.063,.46,.014);
      if(!k.live?.contactOnly){
        // Tapered back, vent slots and a recessed display surrounded by a machined lip.
        const plane=(u,v,t)=>pos(u,v,t-.045*(v-.398));
        const loopAt=(ww,hh,t,r)=>rect(ww,hh,r).map(([u,v])=>plane(u,v+.398,t));
        const screen=(c,u,v,ww,hh,t,mat='metal')=>k.face(c,[[u,v],[u+ww,v],[u+ww,v+hh],[u,v+hh]]
          .map(([a,b])=>plane(a,b,t)),mat);
        const outer=loopAt(.754,.469,.039,.012),rim=loopAt(.746,.461,.044,.01);
        const rear=loopAt(.727,.434,-.048,.022),back=loopAt(.482,.298,-.063,.028);
        k.sides(steel,rear,outer,'metal');k.sides(aluminium,outer,rim,'metal');
        k.sides(gunmetal,back,rear,'metal');k.face(gunmetal,back.reverse(),'metal');
        k.face(graphite,rim,'metal');
        for(let i=0;i<22;i++)screen(0x0e161a,-.205+.019*i,.503,.009,.029,-.064);
        screen(steel,-.043,.19,.086,.006,.046);
        screen(0x78ecbb,.323,.184,.017,.006,.047,'light');
        const panel=(u,v)=>plane(u,v,.0465);
        const quad=[panel(-.357,.215),panel(.357,.215),panel(.357,.612),panel(-.357,.612)];
        if(k.live?.displays)k.live.displays.push({owner:k.live.owner,quad});
        else{
          // Small vector versions remain legible in the portable cutaway and GLB exports.
          const page=(seq+p.level)%3;
          screen(0x244152,-.357,.215,.714,.397,.0465);
          screen(0xc1e9de,-.333,.579,.148,.012,.048);
          screen(0xeaf0eb,-.198,.241,.529,.311,.048);
          for(let j=0;j<5;j++){
            screen(j===page?0xe7c078:0x78abaf,-.327,.494-j*.05,.091,.017,.049);
            if(!page)screen(j===3?clay:accent,-.162+j*.095,.273,.066,.079+.031*((j*3+p.level)%5),.05);
            else if(page===1){
              screen(0xbfd1cf,-.167,.266+j*.042,.462,.032,.05);
              for(let i=0;i<3;i++)screen(j===2&&i===2?clay:accent,-.151+i*.15,.276+j*.042,i?.06:.111,.011,.052);
            }else screen(steel,-.156,.27+j*.043,.214+.068*(j%3),.013,.05);
          }
          screen(steel,-.161,.496,.215,.026,.05);
        }
        const cable=(c,pts,r)=>k.line(c,pts.map(t=>pos(...t)),r,r,'rubber');
        cable(graphite,[[-.077,.264,-.061],[-.095,.172,-.082],[-.152,.073,-.093],[-.202,.009,-.094]],.009);
        cyl(steel,x-q*.204,z-q*.094,.034,h+.001,.006,.032);
        cyl(graphite,x-q*.204,z-q*.094,.024,h+.007,.004);
        cable(dark,[[.102,.019,.225],[.167,.014,.175],[.178,.012,.115],[.109,.011,.117],
          [-.157,.009,.121],[-.212,.01,.057],[-.204,.01,-.094]],.006);
      }
      // One rigid keyboard contact. The individual key wells, raised keycaps and mouse sit on a felt pad.
      const tone=seq++%3;
      plate([0x425856,0x77736d,0x465c6b][tone],.061,.001,.317,.697,.273,.006,.019,'cloth');
      plate(gunmetal,0,.007,.309,.45,.169,.018,.009);
      plate(aluminium,0,.025,.309,.445,.165,.004,.008);
      plate(graphite,0,.029,.309,.437,.157,.003,.008);
      const mouse=(scale,y,shift)=>at(loop(oval(.078*scale,.123*scale,12,x+.313*q,z+q*(.305+shift),0,.8)),h+y);
      if(k.live?.contactOnly){
        plate(wall,.313,.007,.305,.078,.123,.044,.019);
        return;
      }
      const m0=mouse(.95,.007,0),m1=mouse(1,.022,0),m2=mouse(.83,.042,.008),m3=mouse(.55,.051,.018);
      k.sides(edge,m0,m1,'rubber');k.sides(wall,m1,m2,'plastic');k.sides(wall,m2,m3,'plastic');
      k.face(wall,m3.reverse(),'plastic');plate(graphite,.313,.042,.281,.013,.034,.012,.005,'rubber');
      const key=(u,v,n,cap)=>{
        const ww=n*.032-.003,xx=x+q*u,zz=z+q*v;
        const low=at(loop(rect(ww,.026,0,xx,zz)),h+.032),high=at(loop(rect(ww-.005,.021,0,xx,zz)),h+.041);
        k.sides(0x516265,low,high,'plastic');k.face(cap,high.reverse(),'plastic');
      };
      const keys=[Array(13).fill(1),[1.3,...Array(10).fill(1),1.7],[1.64,...Array(10).fill(1),1.36],
        [2,...Array(9).fill(1),2],[1.4,1.2,1.1,5.7,1.2,1.2,1.2]];
      for(const [i,row] of keys.entries()){
        let left=-.208;
        for(const [j,n] of row.entries()){
          key(left+n*.016,.249+i*.03,n,i===0&&!j?clay:i===2&&j===11?0x70a59c:n>1&&n<3?0x6e8385:tone===1?0xd4d5cd:0xa1b2b0);
          left+=n*.032;
        }
      }
    }
    function plant(x,z,h=1.39,y=0){
      cyl(wood,x,z,.177,y,.049,.181);
      cyl(0xe0d7c5,x,z,.181,y+.049,.311,.239);
      cyl(0xbfa780,x,z,.247,y+.36,.035,.246);
      cyl(0x605041,x,z,.216,y+.395,.009);
      for(let i=0;i<13;i++){
        const a=i*2.4,dx=Math.cos(a),dz=Math.sin(a),reach=h*(.276-.012*i);
        const stem=(t,v,side=0)=>xyz(x+reach*t*dx-side*dz,y+.394+h*v,z+reach*t*dz+side*dx);
        const v=.25+.038*i,u=stem(.27,v),tip=stem(1,v+.071+i*.013);
        beam(0x526b48,stem(.04,0),u,.018);
        const spine=stem(.572,v+.153+i*.009);
        for(const q of [-1,1]){
          const rim=stem(.614,v+.112+i*.009,q*.068*h);
          const shape=q>0?[u,rim,tip,spine]:[u,spine,tip,rim];
          k.face(q>0?0x548062:0x80a268,shape,'leaf');
          k.face(0x456b52,shape.reverse(),'leaf');
        }
      }
    }
    function panel(x,z,ww,dd,h=1.14){
      if(k.live&&h>=1.14)h=k.live.height-.056;
      block(wall,x,z,ww,dd,0,h);block(edge,x,z,ww+.018,dd+.018,h,.052);
      block(wood,x,z,ww+.017,dd+.017,0,.094);
      if(k.live?.contactOnly&&m.board&&Math.abs(x+w/2-.061)<.01&&dd>ww){
        // The whiteboard and pen rail are mounted on this partition's live fragment.
        const {half,height,mid,left}=m.board;
        block(edge,left+.027,0,.054,2*half+.06,mid-height/2-.034,height+.068);
        block(edge,left+.061,.31*half,.109,1.38*half-.22,mid-height/2-.019,.061);
      }
      if(h<1.9||k.live?.contactOnly)return;
      // Veneer and brass inlays sit within the width of the existing wall cap.
      const horizontal=ww>dd,span=horizontal?ww:dd,thin=horizontal?dd:ww;
      if(span<.25)return;
      for(const side of [-1,1]){
        function surface(col,coords,offset,mat='stone'){
          const shift=side*(thin/2+offset);
          const poly=coords.map(([t,y])=>xyz(x+(horizontal?t:shift),y,z+(horizontal?shift:t)));
          k.face(col,(horizontal?side:-side)>0?poly:poly.reverse(),mat);
        }
        const strip=(col,u,y,w,h,offset,mat)=>surface(col,
          [[u-w/2,y],[u+w/2,y],[u+w/2,y+h],[u-w/2,y+h]],offset,mat);
        const width=span-.026,datum=hotel?.713:.422,bronze=0xb59261,div=Math.max(1,Math.round(width/1.09));
        strip(hotel?wood:0x9faea8,0,.094,width,datum-.094,.002,hotel?'wood':'plaster');
        strip(hotel?bronze:steel,0,datum,width,.025,.006,'metal');
        strip(hotel?wood:steel,0,h-.117,width,.108,.004,hotel?'wood':'metal');
        strip(hotel?bronze:wall,0,h-.144,width,.02,.006,'metal');
        for(let i=1;i<div;i++){
          const u=width*(i/div-.5);
          strip(hotel?0x795339:0x708887,u,.097,.013,datum-.099,.005);
          strip(hotel?0xd4c5ae:0xc8c5bb,u,datum+.026,.011,h-.174-datum,.003);
        }
        // Original horizon prints on outward-facing hotel walls, with a linen mat.
        if(type!=='suite'||horizontal||span<3.12)continue;
        if(side*x<0&&x>0)continue; // Bathroom has its own mirror.
        const y=1.565,sign=side*Math.sign(m.s||1);
        strip(0x795842,0,y-.524,1.898,1.048,.007,'wood');
        strip(0xd5b481,0,y-.495,1.841,.99,.009,'metal');
        strip(0xf5eddb,0,y-.471,1.799,.942,.011,'cloth');
        strip(sign>0?0xa7c9ca:0xe6c19e,0,y-.366,1.588,.732,.013);
        const print=(col,pts,z)=>surface(col,pts.map(([a,b])=>[a*sign,b+y]),z);
        const sun=a=>[.363+.135*Math.cos(a),.15+.135*Math.sin(a)];
        print(sign>0?0xf2c98f:0xcc6d4e,Array.from({length:20},(_,j)=>sun(j*k.tau/20)),.015);
        print(0x789596,[[-.794,-.09],[-.37,.238],[.157,-.09]],.017);
        print(0x486c78,[[-.794,-.155],[-.794,.118],[-.18,-.155]],.019);
        print(0x597e85,[[.08,-.16],[.794,.097],[.794,-.16]],.018);
        strip(accent,0,y-.366,1.588,.296,.021);
        for(let j=0;j<5;j++)strip(j%2?linen:0x9db6aa,sign*(.297+.052*Math.sin(j)),y-.124-j*.042,.47-j*.043,.012,.023);
        print(0xffedce,[[-.17,-.14],[-.17,.141],[-.326,-.14]],.025);
        print(0xd39365,[[-.143,-.14],[-.143,.068],[-.043,-.14]],.025);
        print(edge,[[-.352,-.161],[-.02,-.161],[-.095,-.204],[-.309,-.204]],.025);
      }
    }
    function sofa(x,z,l,c=fabric){
      block(wood,x,z,l-.099,.834,.138,.073,.043);
      block(c,x,z,l,.886,.209,.09,.052);
      const count=Math.max(1,Math.round((l-.36)/.808)),pitch=(l-.366)/count;
      for(let j=0;j<count;j++){
        const u=x+(j-(count-1)/2)*pitch;
        cushion(c,u,z+.079,.294,pitch-.016,.731,.189);
        cushion(c,u,z-.304,.353,pitch-.014,.224,.516,-.117);
      }
      for(const side of [-1,1]){
        const end=x+side*(l/2-.097);
        for(const q of [-1,1]){
          cyl(wood,end-side*.043,z+q*.323,.038,.015,.126,.056,8);
          cyl(0xc29968,end-side*.043,z+q*.323,.041,.015,.034,.041,8);
        }
        cushion(c,end,z-.009,.285,.187,.858,.395,-.017);
        if(l>1.51){
          const u=x+side*(l/2-.459),tone=side<0?accent:linen;
          cushion(tone,u,z-.082,.471,.411,.21,.365,-.097,side*.092,side<0?flax:wood);
          // Contrasting woven band follows the inclined face of the throw.
          const corner=(a,b)=>xyz(u+side*(a+.092*b),.653+.365*b,z+.025-.097*b);
          for(const a of [.071,.111]){
            const stripe=[corner(a,-.23),corner(a+.018,-.23),corner(a+.018,.212),corner(a,.212)];
            k.face(side<0?linen:accent,side<0?stripe.reverse():stripe);
          }
        }
      }
    }
    if(k.live){
      // Scope nested parts independently, preserving the geometric order of the original drawing.
      seat=k.live.wrap('chair',seat);sofa=k.live.wrap('sofa',sofa);
      plant=k.live.wrap('plant',plant);table=k.live.wrap('desk',table);
      screen=k.live.wrap('monitor',screen);panel=k.live.wrap('partition',panel);
    }
    if(m.enclosed||['suite','credenza','sill','switchgear'].includes(type)){
      furnish(m,p,{live:k.live,block,cyl,rod,table,seat,rug,plant,screen,sofa,panel,mug,coffeeTable,cushion,
        face:(c,pts,mat='cloth')=>k.face(c,pts.map(v=>xyz(...v)),mat)});
      continue;
    }
    switch(type){
      case 'core':{
        // Stone setts in front of both landings. Flush joints leave the aisle clear.
        block(0xadbbb6,0,1.641,4.934,1.136,.003,.008,.027);
        for(const q of [-1,1])block(accent,0,1.636+q*.478,4.827,.029,.011,.005);
        for(let i=-2;i<=2;i++)block(0xdedacc,i*.964,1.64,.018,.942,.011,.003);
        // The two stair runs fit the same footprint from level to level. Upper half cut for visibility.
        const north=-d/2;
        panel(0,north+.06,w,.12,1.77);panel(-w/2+.06,0,.12,d,1.72);
        panel(w/2-.06,0,.12,d,1.07);panel(-.56,0,.12,d,1.53);
        block(accent,-1.52,0,1.74,1.98,.011,1.72);
        for(const sign of [-1,1]){
          block(steel,-1.52+sign*.342,1.006,.659,.079,0,1.56);
          block(0x9ca9a5,-1.52+sign*.342,1.049,.028,.012,.017,1.5);
        }
        block(0xfade99,-1.52,1.044,.51,.031,1.609,.071);
        block(wood,-1.51,1.21,1.57,.31,.021,.018);
        for(let j=0;j<8;j++){
          const x=1.687-j*.257;
          block(0x9b9587,x,.492,.259,.886,0,.171*(j+1));
          block(white,x,.492,.258,.883,.171*(j+1),.036);
          block(steel,x,-.445,.261,.87,0,.093);
          block(flax,x,-.445,.031,.87,.093,.019);
        }
        block(white,-.279,.006,.425,1.86,.01,1.396);
        rod(wood,[1.85,.79,.021],[-.24,2.09,.021],.057);
        for(const j of [0,3,7])block(steel,1.69-j*.257,.016,.041,.041,0,.85+j*.159);
        break;
      }
      case 'bridgeDesk':{
        rug(fabric,0,0,w-.05,d-.04);
        table(0,.465,w-.11,1.01,.81,wood);
        block(accent,0,.888,w-.16,.135,.805,.175);
        for(const sign of [-1,1]){
          const x=sign*.773;
          seat(x,-.543,Math.PI);
          screen(x,.47,-1,.81);
          block(edge,x+.53,.37,.243,.46,.823,.056,.02);
          cyl(0x80c9c2,x+.53,.39,.071,.884,.022);
        }
        break;
      }
      case 'work':case 'console':{
        const n=Math.max(2,Math.floor(w/1.51)),long=type==='console';
        rug(long?fabric:0xc4c6ba,0,0,w,d);
        table(0,0,w-.26,1.52,.78,hotel?wood:0xc8ae89);
        block(accent,0,0,w-.36,.047,.78,.24);
        for(let i=0;i<n;i++)for(const q of [-1,1]){
          const x=(i-(n-1)/2)*(w-.25)/n;
          screen(x,q*.228,q);
          seat(x,q*1.039,q===1?0:Math.PI);
          if(long)block(0x79bcb5,x+.469,q*.49,.186,.24,.78,.038);
        }
        break;
      }
      case 'counter':case 'bar':{
        const cafe=type==='bar';
        block(accent,0,.28,w-.23,.87,.03,.976,.14);
        block(wood,0,.28,w-.04,.995,.99,.096,.11);
        block(flax,0,.732,w-.53,.028,.24,.073);
        for(let i=0;i<Math.floor(w/.17);i++)block(wood,-w/2+.187+i*.161,.738,.046,.045,.28,.655);
        block(0xbd955e,0,.759,w-.452,.017,.923,.029);
        if(cafe){
          const u=-w*.23;
          block(edge,u,.28,.67,.51,1.09,.595,.063);
          block(steel,u,.536,.573,.025,1.47,.168,.012);
          block(dark,u,.559,.443,.023,1.226,.206);
          for(const q of [-1,1]){
            cyl(steel,u+q*.112,.592,.028,1.361,.113,.036,8);
            block(q<0?0xeaae66:0x83cdc1,u+q*.103,.552,.092,.014,1.54,.034);
          }
          for(let j=0;j<4;j++)mug(w*.207+(j-1.5)*.235,.24,1.088,j%2?white:steel);
        }else{
          for(const q of [-1,1])screen(q*w*.24,.214,-1,1.087);
          // Brass service bell and an open check-in register on the visitor side.
          cyl(edge,0,.55,.102,1.087,.03,.102,12);
          cyl(0xc29c61,0,.55,.09,1.117,.064,.051,16);
          cyl(wood,0,.55,.015,1.181,.032,.015,8);
          cyl(0xd1ad76,0,.55,.032,1.213,.014,.026,8);
          block(accent,.415,.526,.406,.265,1.087,.024,.021);
          for(const q of [-1,1])block(white,.415+q*.095,.526,.177,.234,1.111,.009);
          seat(.11,-.528,Math.PI);
        }
        break;
      }
      case 'lounge':case 'bench':{
        if(type==='bench'){sofa(0,0,w-.16);break;}
        rug(0xb4b4a5,0,0,w-.11,d-.11);
        sofa(-.24,-.727,2.67);
        coffeeTable(-.24,.39,.559,.445);mug(-.165,.39,.445);
        seat(1.08,.63,Math.PI*.38);plant(1.46,-.813,1.19);
        break;
      }
      case 'dine':{
        banquetPlinth(.3,0,.71,false);
        cyl(0xa1764f,0,0,.822,.71,.039,.875,32);
        cyl(white,0,0,.88,.749,.077,.88,32);
        halo(0xc4a06e,loop(oval(1.736,1.736,32)),.826,.015,.008);
        cyl(accent,0,0,.28,.826,.033);
        cyl(white,0,0,.106,.859,.148,.073,10);
        for(let i=0;i<7;i++){
          const a=i*2.4,u=.094*Math.sin(a),v=.094*Math.cos(a);
          rod(0x56816b,[0,.999,0],[u,1.089+i*.017,v],.015);
          cyl(i%2?clay:flax,u,v,.027,1.074+i*.017,.061,.053,6);
        }
        for(let j=0;j<6;j++){
          const a=j*Math.PI/3,x=Math.sin(a),z=Math.cos(a);
          seat(x*1.11,z*1.11,a,j%2?wood:accent);
          const pos=(u,v)=>[x*v+z*u,z*v-x*u];
          cyl(0xc4a06e,x*.609,z*.609,.122,.826,.026,.154);
          cyl(white,x*.609,z*.609,.107,.852,.028,.14);
          inlay(0xe3dbc8,oval(.211,.211,16,x*.609,z*.609),.883);
          const fold=(u,v,y)=>{const [a,b]=pos(u,v);return xyz(a,y,b);};
          const peak=fold(0,.531,.913),tie=fold(0,.694,.902);
          k.face(j%2?accent:fabric,[peak,fold(-.061,.683,.884),tie],'cloth');
          k.face(j%2?fabric:accent,[tie,fold(.061,.683,.884),peak],'cloth');
          for(const u of [.177,.203])inlay(steel,rect(.014,.213,0,u,.611).map(t=>pos(...t)),.831);
          const [u,v]=pos(-.181,.454);
          cyl(glass,u,v,.046,.826,.109,.057,8);
          inlay(0x587f86,oval(.089,.089,8,u,v),.938);
        }
        break;
      }
      case 'board':{
        rug(fabric,0,0,w-.107,d-.106);
        const deep=d>w,span=Math.max(w,d),t=Math.min(1.68,Math.min(w,d)-1.5);
        table(0,0,deep?t:span-.66,deep?span-.66:t,.799,wood);
        const n=Math.floor((span-.52)/1.06);
        for(let i=0;i<n;i++)for(const q of [-1,1]){
          const u=(i-(n-1)/2)*(span-.76)/n,v=q*(t/2+.399);
          if(deep)seat(v,u,q*Math.PI/2);else seat(u,v,q>0?0:Math.PI);
          block(white,deep?q*.4:u,deep?u:q*.4,.32,.24,.802,.017);
        }
        break;
      }
      case 'screen':{
        for(let i=0;i<Math.floor(w/.224);i++)block(wood,-w*.5+.11+i*.224,0,.093,.149,.016,1.39);
        block(edge,0,0,w,.158,.012,.106);block(edge,0,0,w,.149,1.399,.088);
        break;
      }
      case 'seats':for(let j=0;j<Math.floor(w/.76);j++)seat(-w/2+.44+j*.762,0,0);break;
      case 'files':case 'server':case 'hvac':{
        const n=Math.max(1,Math.floor(w/(type==='hvac'?1.45:.76)));
        if(type!=='files'){
          block(steel,0,0,w,d,.005,.049,.031);
          block(0xe1ab5a,0,d*.467,w-.108,.057,.054,.007);
          for(const q of [-1,1])block(q<0?0xaa6041:0x447d93,0,-d*.44+q*.038,w-.097,.064,1.19,.078,.013);
        }
        for(let i=0;i<n;i++){
          const a=w/n,x=-w/2+a*(i+.5);
          if(type==='hvac'){
            block(steel,x,0,a-.057,1.29,0,1.022,.027);
            cyl(dark,x,0,.468,1.022,.116,.468,24);
            for(let j=0;j<7;j++){
              const t=j*k.tau/7;
              const fan=(r,v)=>[x+r*Math.cos(t+v),r*Math.sin(t+v)];
              inlay(steel,[fan(.081,0),fan(.418,.217),fan(.393,.688),fan(.103,.505)],1.143);
            }
            for(const r of [.453,.326,.212])halo(0xabb9b5,loop(oval(2*r,2*r,24,x)),1.168,.018,.022);
            for(const q of [-1,1])rod(edge,[x-.316,1.17,-q*.316],[x+.316,1.17,q*.316],.03);
            cyl(steel,x,0,.12,1.142,.074,.093,12);
            badge(edge,x-a*.102,.648,.178,a*.602,.643);
            for(let j=0;j<9;j++)badge(steel,x-a*.102,.654,.224+j*.066,a*.56,.023);
            badge(linen,x+a*.301,.649,.286,a*.142,.479);
            badge(dark,x+a*.301,.654,.563,a*.106,.126);
            badge(0x8de4d7,x+a*.301,.658,.598,a*.065,.024);
          }else{
            const server=type==='server';
            block(server?edge:wood,x,0,a-.039,d-.194,0,1.429,.021);
            for(let l=0;l<(server?10:4);l++){
              block(server?dark:flax,x,(d-.189)*.5,a-.118,.051,.116+(server?.126:.317)*l,server?.098:.294);
              const y=.116+(server?.126:.317)*l,z=d*.5-.064;
              if(server){
                for(let j=0;j<4;j++)badge(steel,x+a*(.124*j-.298),z,y+.021,a*.076,.056);
                badge((l+i)%5?0x63e7dc:0xe7ae56,x+a*.292,z,y+.039,.067,.026);
                badge(0x72b8d0,x+a*.183,z,y+.039,.031,.026);
              }else{
                block(steel,x,z,.216,.041,y+.17,.033);
                badge(white,x,z,y+.041,.261,.081);
                badge(edge,x-.021,z+.004,y+.069,.151,.019);
                badge([clay,accent,wood][(l+i)%3],x-a*.313,z,y+.049,.037,.183);
              }
            }
          }
        }
        break;
      }
      case 'stage':{
        block(wood,0,0,w-.28,d-.31,.015,.27,.072);
        for(let i=-7;i<=7;i++)inlay(0x85654b,rect(.012,d-.416,0,i*.631,0),.288);
        block(edge,0,-1.58,w-.76,.231,.29,2.168);
        block(0x366679,0,-1.439,w-1.14,.062,.507,1.733);
        for(let i=0;i<5;i++)badge(0x648b98,0,-1.404,.566+i*.365,7.71,.013);
        badge(linen,-3.09,-1.4,2.032,1.62,.067);
        for(const q of [-1,1]){
          const x=q*4.217;
          block(dark,x,-1.348,.58,.317,.309,1.901,.046);
          for(const h of [.686,1.218,1.767]){
            const ring=(r,z)=>oval(r,r,12,x,h).map(([u,v])=>xyz(u,v,z));
            k.sides(steel,ring(.393,-1.154),ring(.441,-1.186));
            k.face(edge,ring(.394,-1.153));k.face(dark,ring(.196,-1.149));
          }
        }
        for(let j=0;j<15;j++){
          const h=.41+.063*j+.29*Math.sin(j*1.45);
          block(j%3?0x8ac1b0:clay,-3.52+j*.496,-1.394,.28,.048,.581,h);
        }
        block(wood,-.12,.39,1.37,.846,.29,1.06);
        block(white,-.12,.39,1.479,.87,1.35,.077);
        badge(accent,-.12,.818,.649,.725,.468);
        badge(flax,-.12,.823,.841,.482,.052);
        for(const q of [-1,1]){
          const x=-.12+q*.452;
          cyl(edge,x,.493,.078,1.427,.037,.065,8);
          rod(edge,[x,1.464,.493],[x,1.701,.447],.023);
          rod(dark,[x,1.701,.447],[x-q*.096,1.75,.28],.043);
        }
        block(white,-.12,.306,.313,.42,1.427,.023);
        for(let i=0;i<6;i++)inlay(steel,rect(i===5?.118:.224,.012,0,-.12,.168+i*.046),1.454);
        plant(-4,.217,1.56,.29);plant(4,.217,1.56,.29);
        break;
      }
      case 'seal':{
        block(accent,0,0,1.25,1.22,0,.871,.095);
        block(wood,0,0,1.258,1.228,.776,.066,.083);
        badge(flax,0,.614,.313,.806,.257);badge(accent,0,.619,.412,.614,.041);
        block(0xe6af41,0,0,.838,.838,.871,.357,.045);
        block(0x9e5e3e,0,0,.844,.844,.902,.057,.045);
        cyl(0xffd176,0,0,.302,1.228,.067,.231);
        cyl(0xf3c65f,0,0,.216,1.228,.23,.141);
        cyl(0xeeb944,0,0,.29,1.459,.319,.155);
        break;
      }
      case 'copier':{
        block(wall,0,0,1.12,1.08,0,1.23,.05);
        block(dark,0,0,1.156,1.09,.791,.209);
        block(steel,0,-.19,1.04,.61,1.23,.182);
        block(wall,0,-.19,.997,.576,1.412,.022,.032);
        block(white,.297,.291,.49,.374,1.23,.077);
        block(steel,-.248,.319,.423,.302,1.23,.078,.026);
        inlay(dark,rect(.253,.197,0,-.293,.302),1.312);
        inlay(0x77c1c2,rect(.222,.16,0,-.293,.302),1.316);
        for(let j=0;j<3;j++){
          inlay([edge,clay,accent][j],rect(.047,.042,0,-.104,.253+.061*j),1.312);
          badge(steel,0,.543,.061+.237*j,.994,.212);
          badge(wall,0,.547,.074+.237*j,.96,.184);
          badge(dark,0,.552,.181+.237*j,.314,.049);
        }
        badge(white,.087,.55,.802,.632,.032);
        badge(0x96d8ba,-.347,.545,1.083,.146,.033);
        break;
      }
      case 'glasses':case 'cake':{
        const cake=type==='cake';
        banquetPlinth(.704,.017,.749,true);
        cyl(0xa16e47,0,0,.775,.749,.036,.901,36);
        cyl(white,0,0,.907,.785,.069,.887,36);
        halo(0xc4a06e,loop(oval(1.819,1.819,36)),.8,.018,.022);
        halo(0xc4a06e,loop(oval(1.726,1.726,36)),.855,.019,.007);
        for(let j=0;j<3;j++){
          const r=.59-.151*j,h=.854+.398*j;
          if(cake){
            cyl(white,0,0,r,h,.281,r,28);cyl(0xdaa78f,0,0,r+.012,h+.272,.061,r+.012,28);
            cyl(white,0,0,r+.014,h+.328,.07,r-.005,28);
            halo(0xc29b62,loop(oval(2*r+.012,2*r+.012,28)),h+.038,.014,.028);
            for(let i=0;i<12-j*2;i++){
              const a=i*k.tau/(12-j*2)+j*.517;
              const u=r*Math.cos(a),v=r*Math.sin(a);
              cyl(i%2?flax:0xf4cfbc,u,v,.026,h+.237,.07,.048,6);
            }
          }else for(let i=0;i<9-3*j;i++){
            const a=i*k.tau/(9-3*j);
            const u=r*Math.sin(a),v=r*Math.cos(a);
            cyl(0xb8caca,u,v,.103,h,.021,.084,8);
            cyl(white,u,v,.019,h+.021,.162,.022,6);
            cyl(0xf2d399,u,v,.038,h+.177,.095,.122,12);
            cyl(0xe5b65e,u,v,.122,h+.272,.081,.161,12);
            cyl(glass,u,v,.161,h+.353,.021,.168,12);
            inlay(0xf5cb76,oval(.303,.303,10,u,v),h+.377);
          }
          if(!cake&&j<2){
            cyl(0xc9d6d5,0,0,r+.047,h+.375,.023,r+.047,24);
            halo(0xc4a06e,loop(oval(2*r+.106,2*r+.106,24)),h+.386,.017,.019);
          }
        }
        if(cake&&k.live?.contactOnly)cyl(clay,0,0,.117,2.044,.191);
        else if(cake){
          cyl(0xe5c393,0,0,.117,2.044,.026,.102);
          for(const q of [-1,1]){
            const ring=oval(.16,.154,14,q*.035,2.142).map(([u,v])=>xyz(u,v,q*.012));
            k.line(0xd0a25f,[...ring,ring[0]],.017,.018,'metal');
          }
        }
        break;
      }
      case 'arch':{
        for(const x of [-3.5,3.5]){
          block(wood,x,0,.192,.31,0,2.53);
          cyl(0x9c744c,x,0,.26,0,.123,.246);
          cyl(0xd7ae71,x,0,.247,.123,.036,.222);
          // Tie back a gathered linen curtain on each of the two walnut uprights.
          const pleats=(y,r)=>at(loop(oval(2*r,2*r,24,x,0,0,.62).map(([u,v],i)=>
            [x+(u-x)*(i%2?.84:1),v*(i%2?.91:1)])),y);
          if(k.live?.contactOnly)cyl(linen,x,0,.248,.16,2.364);
          else{
            const knot=pleats(1.091,.187);
            k.sides(linen,pleats(.156,.245),knot,'cloth');
            k.sides(linen,knot,pleats(2.526,.246),'cloth');
          }
          cyl(0xd0a25f,x,0,.219,1.041,.099,.214,16);
          for(let i=-1;i<=1;i++)cyl(i?0xdba18a:white,x+i*.094,.174,.055,1.061,.092,.066,7);
        }
        block(wood,0,0,7.23,.38,2.52,.181);
        badge(0xdab579,0,.194,2.556,7.15,.028);
        for(const q of [-1,1]){
          const fall=(i,n)=>xyz(q*1.75+(i/12-.5)*3.5,2.624-.229*Math.sin(i*Math.PI/12)-n*.128,.204+.021*n);
          for(let i=0;i<12;i++){
            k.face(linen,[fall(i,1),fall(i+1,1),fall(i+1,0),fall(i,0)],'cloth');
            k.face(0xd0a25f,[fall(i,1.16),fall(i+1,1.16),fall(i+1,1),fall(i,1)],'metal');
          }
        }
        break;
      }
      case 'gym':case 'yoga':case 'climb':{
        if(type==='climb'){
          block(wood,0,-.58,w-.26,.44,0,2.54);
          for(let i=0;i<29;i++){
            const x=Math.sin(i*3.36)*w*.387,y=.184+i*.074;
            block(i%2?accent:clay,x,-.293,.213,.173,y,.134,.052);
            badge(edge,x,-.203,y+.055,.027,.027);
          }
          block(fabric,0,.4,w-.099,1.48,0,.147);
          for(const q of [-1,0,1])inlay(accent,rect(.019,1.432,0,q*w*.243,.4),.151);
        }else for(let i=0;i<4;i++){
          const x=(i-1.5)*1.453;
          block(i%2?accent:fabric,x,0,.991,2.43,.011,type==='gym'?.177:.044,.098);
          if(type==='gym'){
            block(dark,x,0,.714,2.368,.188,.018,.039);
            for(let j=0;j<17;j++)inlay(edge,rect(.684,.019,0,x,-1.116+j*.139),.209);
            for(const q of [-1,1]){
              block(edge,x+q*.389,-.912,.079,.172,.095,1.09);
              rod(steel,[x+q*.389,1.039,-.91],[x+q*.389,1.001,-.321],.056);
              rod(edge,[x+q*.389,1.014,-.521],[x+q*.389,.989,-.172],.066);
            }
            block(dark,x,-.901,.96,.428,1.182,.117);
            inlay(0x6aa6b0,rect(.482,.221,.023,x,-.941),1.303);
            for(let j=0;j<5;j++)inlay(linen,rect(.049,.056+j*.019,0,x-.152+j*.079,-.937),1.307);
            for(const q of [-1,1])inlay(q>0?clay:fabric,oval(.101,.101,8,x+q*.344,-.875),1.303);
          }else{
            halo(linen,loop(rect(.914,2.351,.046,x,0)),.057,.019,.005);
            block(wood,x-.291,-.994,.213,.321,.055,.113,.018);
            block(linen,x+.134,-.992,.423,.313,.055,.065,.033);
          }
        }
        break;
      }
      case 'chart':{
        table(0,0,w-.17,d-.18,.764,dark);
        block(0x517e88,0,0,w-.26,d-.28,.768,.064,.094);
        for(let j=-3;j<=3;j++)block(0x749b9f,j*w/8,0,.016,d-.34,.832,.006);
        for(let j=-2;j<=2;j++)block(0x749b9f,0,j*d/6,w-.33,.016,.832,.006);
        const coast=s.coast;
        const xx=coast.map(t=>t[0]),zz=coast.map(t=>t[1]);
        const left=Math.min(...xx),top=Math.min(...zz),width=Math.max(...xx)-left,depth=Math.max(...zz)-top;
        const scale=Math.min((w-.59)/depth,(d-.53)/width);
        const map=([x,z])=>[(z-top-depth/2)*scale,(left+width/2-x)*scale];
        slab(flax,loop(coast.map(map)),.839,.046);
        // This relief uses the same island, road centre lines and assigned lots as the city.
        // Thin engraving stays part of the chart; raised models use the table's fixture slot.
        if(!k.live?.contactOnly){
          const shore=coast.map(map);
          halo(0xd2ae72,loop(shore),.884,.022,.009);
          for(const [x,z,a,b,width] of s.chart.streets){
            const [u,v]=map([x,z]),[i,j]=map([a,b]);
            const t=Math.max(.004,width*scale*.51)/Math.hypot(u-i,v-j);
            const dx=(j-v)*t,dz=(u-i)*t;
            inlay(0x827469,[[u+dx,v+dz],[u-dx,v-dz],[i-dx,j-dz],[i+dx,j+dz]],.889);
          }
        }
        for(const [x,z,W,D,H,port] of s.chart.plots){
          const [u,v]=map([x,z]);
          if(port)continue;
          const h=.011+H*scale*.69;
          if(k.live?.contactOnly&&h<.048)continue;
          block(H>25?accent:H>12?wood:wall,u,v,D*scale,W*scale,.886,h);
        }
        // A chart border and a north arrow in the map's rotated axes.
        halo(wood,loop(rect(w-.271,d-.294,.092)),.841,.032,.014);
        const cx=w*.5-.435,cz=d*.5-.422;
        cyl(edge,cx,cz,.181,.832,.063,.177,20);
        halo(linen,loop(oval(.342,.342,20,cx,cz)),.893,.017,.009);
        inlay(clay,[[cx-.216,cz],[cx,cz-.059],[cx,cz+.059]],.9);
        inlay(white,[[cx,cz-.059],[cx+.216,cz],[cx,cz+.059]],.9);
        const [u,v]=map([s.x,s.z]);
        halo(clay,loop(oval(.265,.265,24,u,v)),.901,.014,.009);
        cyl(edge,u,v,.046,.882,.067,.039,16);
        cyl(clay,u,v,.032,.949,.208,.019,12);
        cyl(0xf3c789,u,v,.053,1.157,.059,.042,12);
        cyl(white,u,v,.031,1.216,.013,.027,12);
        break;
      }
      case 'model':{
        table(0,0,w-.17,d-.18,.764,dark);
        block(0x678688,0,0,w-.26,d-.28,.768,.064,.094);
        halo(wood,loop(rect(w-.264,d-.283,.092)),.834,.064,.029);
        // An actual neighbourhood in relief. Highlight this parcel and nearby landmarks.
        const scale=Math.min(.0125,(w-.42)/196,(d-.42)/196);
        for(const [dx,dz,W,D,H,rank] of s.neighbours){
          const x=dx*scale,z=dz*scale,width=W*scale,depth=D*scale;
          if(Math.abs(x)+width/2>w/2-.223||Math.abs(z)+depth/2>d/2-.223)continue;
          const height=H*scale*.72,c=rank===2?0xc5854c:rank?accent:white;
          block(0xcbb792,x,z,width+.027,depth+.027,.832,.02,.009);
          block(c,x,z,width,depth,.852,height,.009);
          if(rank||height>.293){
            for(let n=1;n<height/.056;n++){
              const y=.845+n*.056;
              for(const q of [-1,1])badge(rank?linen:glass,x,z+q*(depth/2+.001),y,width*.81,.013);
            }
            block(steel,x,z,width*.49,depth*.54,.852+height,.024);
          }
        }
        break;
      }
      case 'scope':{
        cyl(steel,0,0,.361,.01,.076,.246);cyl(edge,0,0,.093,.086,1.066);
        cyl(wood,0,0,.205,1.132,.132);block(edge,0,0,.519,.656,1.231,.259,.063);
        for(const q of [-1,1]){
          const lens=(z,r)=>oval(r*2,r*2,12,q*.148,1.364).map(([u,v])=>xyz(u,v,z));
          if(k.live?.contactOnly)rod(steel,[q*.148,1.364,-.388],[q*.148,1.364,.488],.166);
          k.sides(steel,lens(.414,.096),lens(-.388,.112));
          k.sides(dark,lens(.488,.089),lens(.412,.101));
          k.face(0x264551,lens(.488,.089));
          k.face(0x5996a1,lens(.491,.063));k.face(0x387285,lens(-.388,.108).reverse());
          badge(0xc3e0dc,q*.148-.025,.494,1.385,.033,.014);
        }
        break;
      }
      case 'endTable':
        coffeeTable(0,0,.393,.597);
        cyl(white,.117,0,.104,.597,.017,.132,24);
        halo(0xc99856,loop(oval(.263,.263,24,.117,0)),.615,.012,.007);
        mug(.117,0,.615,accent);
        halo(flax,loop(oval(.15,.15,24,.117,0)),.716,.007,.009);
        for(const q of [-1,1]){
          for(let t=0;t<3;t++)
            inlay(linen,oval(.032-.004*t,.01,10,.117+q*(.015-.002*t),-.016+t*.015,q*.46),.741);
        }
        inlay(steel,rect(.016,.157,.005,.255,.047),.601);
        inlay(steel,oval(.037,.058,16,.255,-.048),.601);
        break;
      case 'plant':plant(0,0,1.36);break;
    }
  }
  return k.batches;
};
