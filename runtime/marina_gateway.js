// A pair of working tracks passes through the north elevation of the mall.
// The horizontal datum is the shared concourse, not the two rail heights.
// a crosses both tracks. b runs toward the sea. Every dimension is a metre.
const TIDE_MARINA_GATEWAY=(()=>{
  'use strict';
  const {Kit,branch,PI}=TIDE_KIT,F=TIDE_MARINA_FORM;
  const navy=0x112b3a,deep=0x0b222d,ivory=0xf4ebd9,day=0xe6dfcc,cedar=0xaa794f,copper=0xa86a38,
    gold=0xd79b53,lamp=0xffcf87,green=0x418698,steel=0x476876,glass=0x69acb4;
  const up=[0,1,0],f=F.facing;
  const a0=-19.284,a1=19.48,lip=19.31,origin=F.shaft;
  const transform=-Math.atan2(f.z,f.x);
  const profile=F.roofLine;
  // The 4F public terrace passes below the southeast corner of the higher
  // platform. Carry that corner as a bridge, leaving 3.0 m over the walk.
  const datum=9.113,liftCut=12.56,soffit=12.682,stepA=2.11;
  let ribbon,night;
  function crown(a){
    for(let i=1;i<profile.length;i++){
      const [u,y]=profile[i-1],[v,h]=profile[i];
      if(a<=v)return y+(h-y)*(a-u)/(v-u);
    }
    return profile.at(-1)[1];
  }
  function root(parent,title){
    return branch(parent,title,origin.x-F.x0,0,origin.z-F.y0,transform);
  }
  function build(parent,owners){
    ribbon=root(parent,'双线列车门廊  ·  帆影汇北立面');
    night=root(parent,'灯光  ·  帆影汇北立面');
    const k=new Kit(ribbon,0),l=new Kit(night,0);
    const structural=(type,a,b,w,d,y,h,draw)=>{
      const [x,z]=F.trackWorld(a,b);
      const o=CITYPARTS.asset(type,'station');
      CITYPARTS.bounds(o,x,y,z,f.x*w+f.z*d,h,f.z*w+f.x*d);
      owners.push(o);k.object(o,()=>{l.object(o,draw);});
    };
    // The high street is sheltered by a real cantilever supported by the
    // two rail bents. Its full-depth edge is flush with the 3F floor. Stop
    // at the existing street curtain wall, well clear of the walking floor.
    const plan=[[a0,-lip],[a1,-lip],[a1,lip],[a0,lip]];
    function clip(points,dist){
      let a=points.at(-1),A=dist(a);const clipped=[];
      for(const b of points){
        const B=dist(b);
        if((A>0)!==(B>0))clipped.push(a.map((v,i)=>v+(b[i]-v)*A/(A-B)));
        if(B>0)clipped.push(b);
        A=B;a=b;
      }
      return clipped;
    }
    // The diagonal stair and elevator shaft are the only penetration in
    // this plinth. Never span the void with roof glass or a false floor.
    function slab(left,right,near,far,lo,hi,tone){
      if(right<=left||far<=near)return;
      k.box((left+right)*.5,(lo+hi)*.5,(near+far)*.5,right-left,hi-lo,far-near,tone,'metal');
    }
    const slabAt=(a,c,b,d)=>slab(a,c,b,d,9.041,9.242,steel);
    slabAt(a0,-1.654,-lip,lip);
    slabAt(-1.654,1.654,-lip,-1.45);
    slabAt(-1.654,1.654,8.301,lip);
    slabAt(1.654,stepA,-lip,lip);
    slabAt(stepA,a1,-lip,liftCut);
    // A light-grey folded soffit and acoustic baffles carry the raised A deck.
    slab(stepA,a1,-lip,lip,soffit,13.053,day);
    slab(stepA,a1,liftCut-.096,liftCut,datum,soffit,steel);
    slab(stepA-.087,stepA,liftCut,lip,datum,soffit,navy);
    for(let c=stepA+.24;c<a1;c+=.61){
      const lit=(Math.round((c-stepA-.24)/.61)%5===2);
      k.box(c,soffit-.044,(liftCut+lip)/2,lit?.121:.079,.08,lip-liftCut,lit?lamp:cedar,lit?'emit':'wood');
    }
    const zone=(p,axis)=>F.trackWorld(...p)[axis];
    const terrace=clip(plan,p=>609.5-zone(p,1));
    const west=clip(clip(plan,p=>zone(p,1)-609.5),p=>1276.18-zone(p,0));
    for(const poly of [terrace,west]){
      for(const [h,t,c] of [[6.216,.322,day],[8.926,.279,navy]])
        k.panel(poly.slice().reverse().map(([a,b])=>[a,h,b]),up,t,c,'metal');
      for(let i=0;i<poly.length;i++){
        const [a,b]=poly[i],[c,d]=poly[(i+1)%poly.length];
        const D=Math.hypot(a-c,b-d),n=Math.ceil(D/2.33);
        if(D<.01)continue;
        const side=Math.abs(a-c)<.02||Math.abs(b-d)<.02;
        if(!side)continue;
        const yaw=Math.atan2(b-d,c-a);
        k.at(a,0,b,yaw,()=>{
          for(let j=0;j<n;j++){
            const w=D/n,x=(j+.5)*w;
            k.box(x,7.614,0,w-.025,2.504,.052,green,'tint');
            k.box(x,7.608,.154,w,2.521,.047,j%3===1?0x294450:0x174052,'pane');
            k.box(x-w/2,7.645,-.031,.105,2.61,.256,navy,'metal');
            k.box(x,7.257,-.021,w,.042,.074,ivory,'metal');
            k.box(x,6.727,-.038,w,.327,.136,steel,'metal');
            k.box(x,8.497,-.026,w,.113,.109,bronze(j),'metal');
            if(j%5!==1)l.box(x,8.26,-.088,w*.826,.119,.032,lamp,'emit');
            if(j%4<2)l.box(x,7.63,-.034,w*.87,.779,.012,j%2?0x976a47:0x557d84,'emit');
          }
          k.box(D/2,6.262,-.117,D+.06,.464,.55,day,'metal');
          k.box(D/2,6.488,-.36,D+.06,.079,.082,gold,'metal');
          l.box(D/2,6.136,-.402,D+.06,.036,.04,lamp,'emit');
        });
      }
    }
    function bronze(i){return i%2?copper:gold;}
    const bay=[{c:-F.trackOffset,y:9.55,accent:0xb23d30,light:0xff6148,code:'R   海湾线',sub:'BAY  LINE   ·   R07'},
               {c:F.trackOffset,y:13.35,accent:0x60449b,light:0xb396ff,code:'A   机场快线',sub:'AIRPORT EXPRESS   ·   A01'}];
    // The A platform sits 3.8 m higher. A continuous glazed spandrel
    // encloses the transfer volume beneath it, instead of a floating deck.
    for(const e of bay){
      const {c,y}=e;
      for(const u of [-7.93,7.93]){
        k.box(c+u,y-.309,0,.292,.81,2*lip,navy,'metal');
        k.box(c+u,y-.247,0,.414,.449,2*lip,ivory,'metal');
        l.box(c+u,y-.386,0,.452,.046,2*lip,e.light,'emit');
      }
      for(const b of [-18.44,-13,-7,7,13,18.44]){
        k.box(c,y-.674,b,15.88,.525,.478,steel,'metal');
        if(c>0 && b<liftCut){
          for(const sign of [-1,1]){
            const x=c+sign*5.756;
            k.beam([x,9.032,b],[x,12.69,b],.176,ivory,'metal',true);
            k.beam([x,9.44,b],[x+sign*2.018,12.633,b],.111,gold,'metal',true);
          }
        }
      }
    }
    // The tracks are kept clear a full 6.9 m across. Each opening has a
    // folded ceramic reveal, its own line colour and backlit identity.
    for(const side of [-1,1]){
      const B=side*lip,at=(x,h,d)=>[x,h,B+side*d],yaw=side>0?0:PI;
      const box=(x,h,d,w,t,b,c,finish='metal')=>k.box(x,h,B+side*d,w,t,b,c,finish);
      const line=(a,b,r,c,lit=false)=>(lit?l:k).beam(a,b,r,c,lit?'emit':'metal',true);
      const pane=(left,right,base,clad=false)=>{
        const w=right-left,n=Math.max(1,Math.ceil(w/1.48));
        for(let j=0;j<n;j++){
          const a=left+w*j/n,b=left+w*(j+1)/n,x=(a+b)/2;
          const lo=crown(a)-.042,hi=crown(b)-.042;
          if(Math.min(lo,hi)<base+.012)continue;
          const h=(lo+hi)/2;
          structural('glass',x,B,b-a,.112,base,Math.max(lo,hi)-base,()=>{
            k.panel([at(a,base,0),at(b,base,0),at(b,hi,0),at(a,lo,0)],
              [0,0,1],.034,clad?0x4b7985:glass,'tint');
            line(at(a,base,.042),at(a,lo,.042),.047,navy);
            line(at(a,lo,.083),at(b,hi,.083),.11,day);
            for(let v=base+1.51;v<Math.min(lo,hi)-.21;v+=1.51)
              box(x,v,.06,b-a,.052,.068,steel);
            if(clad||j%2===0){
              const d=clad?.361:.233;
              const p=[at(a,base,.044),at(a,base,.211),at(a,lo,d+.256),at(a,lo,.039)];
              k.panel(p,[1,0,0],clad?.113:.078,bronze(j),'metal');
              line(p[1],p[2],.02,lamp,true);
            }
            if(clad){
              box(x,base+.209,.013,b-a,.44,.129,navy);
              box(x,h-.834,.026,b-a,.15,.104,ivory);
            }
          });
        }
      };
      // Close the hall over the public entrance. At the southern edge it
      // sits above the terrace and never reaches the walking surface.
      const lower=side>0?soffit:datum;
      pane(a0,-13.73,datum,true);
      pane(-6.67,stepA,datum);
      pane(stepA,6.67,lower);
      pane(13.73,a1,lower,true);
      // No slit underneath the rail beds. The portals remain open from
      // railhead upward. Exterior wall panels finish flush with the deck.
      for(const e of bay)box(e.c,e.y-.36,.026,7.08,.48,.219,steel);
      for(const e of bay){
        const {c,y}=e;
        const rim=3.53;
        const head=u=>y+4.74+.625*(1-u*u/(rim*rim));
        for(let i=0;i<12;i++){
          const u=-rim+2*rim*i/12,v=-rim+2*rim*(i+1)/12;
          const a=at(c+u,head(u),.046),b=at(c+v,head(v),.046);
          const c0=at(c+u,head(u),-.778),c1=at(c+v,head(v),-.778);
          k.panel([a,b,c1,c0],up,.117,navy,'metal');
          k.panel([a,b,at(c+v,y+5.914,.046),at(c+u,y+5.914,.046)],[0,0,1],.143,ivory,'metal');
          line(a,b,.136,ivory);
          line(at(c+u,head(u)+.081,.199),at(c+v,head(v)+.081,.199),.039,e.light,true);
        }
        pane(c-rim,c+rim,y+5.887);
        for(const d of [-1,1]){
          const x=c+d*rim;
          box(x,y+2.31,.045,.318,4.809,.366,navy);
          box(x,y+2.327,.15,.211,4.851,.148,ivory);
          l.box(x,y+2.376,B+side*.236,.064,4.854,.041,e.light,'emit');
        }
        box(c,y+5.868,.193,7.88,.772,.24,navy);
        box(c,y+5.868,.331,7.263,.67,.031,e.accent);
        k.sign(c,y+5.868,B+side*.355,6.93,.682,e.code,e.sub,yaw,
          c<0?'#a43d33':'#594787','#fff9ea','');
        for(const d of [-1,1]){
          const x=c+5.94*d;
          box(x,y-.426,.128,4.85,.693,.423,ivory);
          line(at(x-2.408,y-.674,.35),at(x+2.408,y-.674,.35),.043,gold);
          line(at(x-2.408,y-.234,.351),at(x+2.408,y-.234,.351),.047,e.light,true);
        }
        if(c>0 && side<0){
          box(c,y-2.174,-.014,7.07,3.59,.162,green,'tint');
          for(let j=-3;j<=3;j++)box(c+j,y-2.206,.083,.076,3.647,.166,gold,'metal');
          box(c,y-.581,.066,7.24,.511,.57,ivory);
        }
      }
      // A common monogram and bilingual name mark the building, rather
      // than two unrelated stations above two unrelated shopfronts.
      const frame=(X,Y,x,y,r,c)=>line(at(X,Y,.51),at(x,y,.51),r,c);
      box(0,17.255,.269,12.609,2.812,.411,navy);
      for(const h of [15.908,18.606])box(0,h,.484,12.737,.097,.093,gold);
      frame(-5.28*side,16.64,-4.66*side,17.94,.075,gold);
      frame(-4.66*side,17.94,-4.66*side,16.64,.074,gold);
      frame(-4.355*side,16.64,-4.355*side,17.69,.06,ivory);
      frame(-4.355*side,17.69,-3.594*side,16.64,.06,ivory);
      k.sign(.98*side,17.258,B+.5*side,8.655,2.203,'帆 影 汇','FAN  YING    /    HARBOUR   PLAZA',yaw,
        '#112b3a','#fff3d4','');
      const subX=side>0?-2.05:0;
      box(subX,11.43,.249,7.596,1.143,.398,deep);
      k.sign(subX,11.43,B+.46*side,7.35,1.055,'帆影码头站　 ·　 客轮','R     /     A     /     F',yaw,'#162c34','#f2d59b','');
      for(let i=0;i<profile.length-1;i++){
        const u=profile[i][0],v=profile[i+1][0];
        const spot=(a,dy,d)=>[a,crown(a)+dy,side*(F.eave(a)+d)];
        for(const [t,c] of [[-.37,ivory],[-.53,copper]]){
          const a=spot(u,t,0),b=spot(v,t,0);
          line(a,b,t===-.37?.116:.044,c);
        }
        line(spot(u,-.483,.046),spot(v,-.483,.046),.033,lamp,true);
        k.panel([at(u,crown(u)-.408,.065),at(v,crown(v)-.408,.065),spot(v,-.411,-.11),spot(u,-.411,-.11)],
          up,.037,cedar,'wood');
        line(at(u,crown(u)-.432,.097),spot(u,-.432,-.11),.063,day);
      }
    }
    for(const X of [a0,a1]){
      const out=Math.sign(X),h=crown(X)-.029;
      const a=X;
      const y=out<0?9.22:13.022;
      const count=18;
      const breaks=Array.from({length:count+1},(_,i)=>-lip+i*2*lip/count);
      if(out>0)breaks[15]=liftCut;
      for(let i=0;i<count;i++){
        const w=breaks[i+1]-breaks[i],b=(breaks[i+1]+breaks[i])*.5;
        const lower=out<0||b<liftCut?datum:soffit;
        structural('glass',a,b,.13,w,lower,h-lower,()=>{
          k.box(a,(lower+h)/2,b,.036,h-lower,w+.001,glass,'glass');
          k.box(a,(lower+h)/2,b-w/2,.212,h-lower,.097,navy,'metal');
          k.box(a+out*.127,(lower+h)/2,b-w/2,.079,h-lower,.074,gold,'metal');
          for(const level of [y+.129,y+2.849,y+5.913,h-.41])
            k.box(a+out*.057,level,b,.108,.141,w,steel,'metal');
          k.box(a,y,b,.4,.476,w+.018,ivory,'metal');
          if(i%2===1){
            k.beam([a+out*.21,y+.286,b-w/2],[a+out*.547,h-.277,b+w/2],.07,ivory,'metal',true);
          }
          l.box(a+out*.228,y-.151,b,.042,.049,w,lamp,'emit');
        });
      }
    }
    // The express terminates here. Close the short overrun beyond the
    // south platform with a glazed buffer hall, sharing the office eave.
    // The north approach and both through tracks on R remain unobstructed.
    const express=CITY3D.railways.find(r=>r.code==='A');
    const first=express?.stations.find(v=>v.hubId==='marina');
    if(first&&first.s>lip){
      const {c,y}=bay[1],b=first.s+.184,d=b-lip,u=(b+lip)/2;
      k.box(c,y-.474,u,7.57,.429,d,navy,'metal');
      k.box(c,y+5.336,u,7.63,.225,d,ivory,'metal');
      k.box(c,y+5.185,u,7.63,.081,d,copper,'metal');
      for(const sign of [-1,1]){
        const a=c+sign*3.7;
        for(let i=0;i<4;i++){
          const t=lip+(i+.5)*d/4;
          structural('glass',a,t,.134,d/4,y-.276,5.471,()=>{
            k.box(a,y+2.461,t,.047,5.467,d/4+.002,glass,'tint');
            k.box(a,y+2.461,t+d/8,.221,5.51,.109,navy,'metal');
            k.box(a+sign*.133,y+2.493,t+d/8,.055,5.478,.048,gold,'metal');
            k.box(a,y+.736,t,.14,.119,d/4,ivory,'metal');
          });
        }
        k.box(a-sign*.383,y+5.073,u,.128,.067,d,lamp,'emit');
      }
      for(let i=-2;i<=2;i++){
        const a=c+i*1.48;
        structural('glass',a,b,1.48,.105,y,5.263,()=>{
          k.box(a,y+2.62,b,1.48,5.23,.049,glass,'tint');
          k.box(a-.736,y+2.547,b,.094,5.437,.135,navy,'metal');
          for(const h of [1.77,3.736])k.box(a,y+h,b,1.48,.064,.128,ivory,'metal');
        });
      }
      k.box(c,y+.199,b,7.5,1.076,.245,navy,'metal');
      k.box(c,y+.744,b,7.5,.074,.318,day,'metal');
      for(const s of [-1,1])k.box(c+s*1.361,y+1.132,b-.148,.276,.194,.106,0xff6040,'emit');
    }
    // Branched steel supports sit on the established viaduct foundations.
    // No new foundations or street-level obstacles are needed.
    const city=CITY3D;
    for(const route of city.railways)for(const pier of route.piers){
      const p=route.at(pier.s,pier.offset);
      if(p.z<585||p.z>609.2||p.x<1262||p.x>1315)continue;
      const a=(p.x-origin.x)*f.x+(p.z-origin.z)*f.z;
      const b=(p.z-origin.z)*f.x-(p.x-origin.x)*f.z;
      if(Math.abs(a)>20.8||Math.abs(b)>23)continue;
      for(const s of [-1,1]){
        const goal=[Math.min(a1-.19,Math.max(a0+.19,a+s*4.43)),5.966,Math.max(-18.87,b+1.05)];
        k.beam([a,4.883,b],goal,.214,ivory,'metal',true);
      }
      k.cyl(a,4.955,b,.648,.303,copper,'metal');
    }
    for(let i=-17;i<18;i+=3.1){
      const b=Math.min(-.11,(609.26-origin.z-f.z*i)/f.x);
      if(b<=-lip+.02)continue;
      const length=b+lip;
      k.box(i,6.016,b-length/2,.485,.264,length,navy,'metal');
      l.box(i,5.873,b-length/2,.124,.04,length-.18,lamp,'emit');
    }
    k.finish();l.finish();
  }
  function update(level,x,z){
    if(night)night.visible=(typeof DAY3!=='undefined'&&DAY3.view?.lamps>.16);
  }
  return {build,update};
})();
