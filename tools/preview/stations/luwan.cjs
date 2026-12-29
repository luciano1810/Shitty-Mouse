// G05 鹭湾。站厅和临街钟楼共用陶瓦、石窗套和深色窗框。距离按米计。
module.exports=function luwan(K,s,street){
  const {box,beam,face,series,line,skin,random,live}=K;
  const {cos,sin,PI}=Math;
  const lime=0xefe3c6,ash=0xbcab8e,ivory=0xfff2d6,brick=0xac5b3e,clay=0xbe704d;
  const sea=0x205052,pine=0x163a3b,iron=0x263437,gold=0xc09556,oak=0x815335;
  const glazing=[0x36595e,0x4b7171,0x355e63,0x3f666b,0x527375];
  const glass=()=>glazing[Math.floor(random()*glazing.length)];
  const bar=(c,x,y,z,w,h,d)=>box(c,x,y,z,w,h,d,'metal');
  const lamp=(x,y,z,w,h,d)=>box(0xffdf9c,x,y,z,w,h,d,'light',.92);
  // An inset sash with a separate transom. Shallow fanlights are recessed behind a stone archivolt.
  function sash(x,y,z,w,h,d,arched=false,n=3){
    const rise=arched?Math.min(w*.37,h*.29):0,top=y+h-rise;
    const Z=t=>z+d*t;
    bar(iron,x,(top+y)/2,z,w+.06,top-y,.09);
    const light=top-(top-y)*.27;
    for(let i=0;i<n;i++){
      const cx=x+w*((i+.5)/n-.5),width=w/n-.057;
      box(glass(),cx,(y+light)/2,Z(.056),width,light-y-.08,.03,'glass',.26+random()*.23);
      box(glass(),cx,(light+top)/2,Z(.056),width,top-light-.053,.03,'glass',.4);
      bar(sea,cx-w/n*.5,(top+y)/2,Z(.084),.057,top-y,.093);
    }
    bar(sea,x,light,Z(.096),w,.067,.11);
    for(const sign of [-1,1])bar(sea,x+sign*w/2,(y+top)/2,Z(.104),.098,top-y,.148);
    bar(ash,x,y-.064,Z(.107),w+.29,.14,.29);
    bar(lime,x,y+.015,Z(.126),w+.32,.052,.31);
    if(!arched)return;
    const arc=(t,k,l=1)=>[x+cos(t)*w*l/2,top+sin(t)*rise*l,Z(k)];
    const path=(z,r)=>series(0,PI,18,t=>arc(t,z,r));
    face(pine,path(.038,1.07),'glass',.29);
    for(let i=1;i<8;i++)beam(gold,[x,top,Z(.09)],arc(i*PI/8,.09),.035,.049);
    line(sea,path(.112,1),.12,.15);
    line(lime,path(.13,1.11),.139,.24);
    bar(sea,x,top,Z(.09),w,.085,.13);
    box(ivory,x,top+rise*1.11,Z(.16),.18,.234,.296);
  }
  function clock(x,y,z,r){
    const point=(a,R,d)=>[x+sin(a)*r*R,y+cos(a)*r*R,z+d];
    for(const [c,R,d] of [[pine,1.14,0],[gold,1.02,.062],[0xffefc1,.952,.085]]){
      const path=series(0,2*PI,48,t=>point(t,R,d));
      face(c,path.slice(0,-1),c===0xffefc1?'light':'metal',.76);
      line(c,path,.059,.074);
    }
    for(let i=0;i<60;i++)beam(pine,point(PI*i/30,.88,.117),point(PI*i/30,i%5?.828:.68,.117),i%5?.023:.064,.026);
    for(const [a,R] of [[-.938,.565],[1.032,.777]])beam(iron,point(a,-.12,.151),point(a,R,.151),.078,.061);
    face(gold,series(0,2*PI,20,a=>point(a,.084,.194)).slice(1));
  }
  if(street){
    const top=s.levels.at(-1)+3.08;
    // The low hipped canopy sits on the actual pair of breakable bearing posts.
    live?.use('canopy');
    for(const [y,c,w,h,depth] of [[3.306,oak,5.96,.13,3.48],[3.41,pine,6.09,.095,3.57],[3.489,gold,6.15,.054,3.61]])
      bar(c,.79,y,3.04,w,h,depth);
    const corner=(i,j,t)=>[.79+i*(3.076-t*.696),3.52+t*.57,3.04+j*(1.82-t*.706)];
    for(let j=0;j<4;j++){
      const P=(u,v)=>{
        const a=corner(j<2?1:-1,j===1||j===2?1:-1,v),b=corner(j===0||j===3?1:-1,j<2?1:-1,v);
        return a.map((x,i)=>x+u*(b[i]-x));
      };
      skin(brick,P,1,1,.082,oak);
      const n=j%2?24:14;
      for(let i=0;i<=n;i++)beam(i?clay:gold,P(i/n,0),P(i/n,1),i?.056:.092);
      for(let i=1;i<5;i++)beam(0x914a38,P(0,i/5),P(1,i/5),.036);
    }
    bar(sea,.79,4.108,3.04,4.81,.108,2.307);
    for(let i=0;i<13;i++)bar(0x547270,-1.47+i*.374,4.188,3.04,.045,.056,2.34);
    for(const d of [-1,1]){
      const x=d<0?-1.858:3.445;
      live?.use('post',d);
      for(const [y,h,w,c] of [[.145,.43,.32,ash],[.575,.113,.333,lime],[.688,1.75,.23,sea],[2.438,.122,.31,gold],
        [2.56,.379,.291,pine],[2.939,.202,.412,lime],[3.141,.153,.51,sea]]){
        bar(c,x,y+h/2,4.14,w,h,w);
        live?.box(4.14,x,w,w,y,y+h);
      }
      for(const t of [-1,1])bar(gold,x+.079*t,1.555,4.261,.021,1.685,.012);
      line(oak,series(0,PI/2,12,a=>[x,2.39+.795*sin(a),3.21+.93*cos(a)]),.112,.129);
      live?.use('shaft');
      bar(lime,x<0?-1.242:3.139,1.686,1.579,.158,3.05,.206);
      live?.box(1.579,x<0?-1.242:3.139,.206,.158,.161,3.211);
    }
    live?.use('roof');
    // Stepped coping and a shallow clock parapet, kept clear of the top bridge on the rear.
    for(const [h,w,z,c] of [[.02,10.06,3.55,ash],[.16,10.27,3.75,lime],[.29,10.42,3.84,sea],[.398,10.22,3.69,gold]])
      bar(c,3.36,top+h,0,w,.132,z);
    bar(0x576664,3.36,top+.475,0,10.12,.049,3.61);
    for(let j=0;j<18;j++)bar(pine,3.61+.262*j,top+.599,0,.055,.19,2.51);
    const cy=top-.541;
    bar(lime,.019,top-.988,1.663,3.14,2.22,.53);
    const curve=(t,z,r)=>[.019+cos(t)*r,cy+sin(t)*r,z];
    const profile=(z,r)=>series(0,PI,32,t=>curve(t,z,r));
    for(const z of [1.3,1.925])face(lime,profile(z,1.544));
    for(let j=0;j<32;j++){
      const a=PI*j/32,b=PI*(j+1)/32;
      face(sea,[curve(a,1.3,1.56),curve(b,1.3,1.56),curve(b,1.925,1.56),curve(a,1.925,1.56)],'metal');
    }
    line(sea,profile(1.92,1.55),.159,.186);
    line(gold,profile(1.991,1.443),.051,.057);
    clock(.019,cy,1.982,1.044);
    bar(ash,.019,cy-1.291,1.812,3.49,.15,.617);
    // Tall windows stop at each real floor. Each row belongs to one breakable wall panel.
    for(let j=0;j<s.levels.length;j++){
      const y=s.levels[j],end=s.levels[j+1]??top;
      live?.use('side',1,j);
      if(j){
        const z=1.711;
        bar(0xa48b6e,3.363,(y+end)/2,1.62,9.839,end-y,.078);
        bar(pine,3.363,y+.096,z,9.907,.298,.254);
        bar(gold,3.363,y+.228,1.851,9.94,.048,.054);
        if(end<top){
          sash(.019,y+.498,z,2.37,end-y-.9,1,false,4);
          sash(2.267,y+.498,z,1.017,end-y-.9,1,false,2);
        }else sash(2.267,y+.479,z,1.017,end-y-1.03,1,false,2);
        for(let i=0;i<3;i++)sash(3.953+1.709*i,y+.482,z,1.346,end-y-.931,1,end===top,2);
        for(const x of [-1.435,1.501,3.097,4.807,6.516,8.227]){
          const w=x<3.4?.249:.181;
          box(lime,x,(y+end)/2,1.799,w,end-y,.394);
          bar(ivory,x-.035,(y+end)/2,2.006,.064,end-y,.026);
          box(ash,x,end-.294,1.822,w+.14,.232,.46);
          box(ivory,x,end-.147,1.822,w+.203,.092,.548);
        }
        for(const x of [3.95,5.66,7.37])bar(oak,x,y+.335,1.821,1.47,.12,.113);
      }else{
        for(const x of [6.362,7.555])sash(x,1.24,1.685,1.012,1.949,1,true,2);
        for(const x of [3.177,8.196]){
          box(lime,x,1.931,1.674,.23,3.533,.282);
          live?.box(1.674,x,.282,.23,.164,3.698);
        }
        bar(sea,5.69,3.568,1.776,5.26,.203,.282);
        lamp(4.79,2.597,1.917,1.986,.055,.174);
      }
      live?.use('end');
      for(const d of [-1,1])box(lime,8.347,(y+end)/2,d*1.393,.242,end-y,.266);
      for(let i=0;i<3;i++){
        const h=end-y-.857;
        box(glass(),8.341,y+.456+h/2,(i-1)*.827,.072,h,.746,'glass',.39);
        bar(sea,8.418,y+.445+h/2,(i-1)*.827,.107,.108,.835);
      }
      bar(lime,8.356,y+.239,0,.259,.459,3.073);
      if(!j)live?.box(0,8.356,3.073,.259,.01,end);
    }
    return;
  }
  const {half:H,lo,hi,side}=s.track;
  const left=Math.min(-6,lo-.88),right=6;
  // A shallow, tiled roof with genuine rake, fascia, rafter tails and two raised roof lights.
  function roof(a,b,base,rise,centre){
    live?.use('roof',a);
    const mid=(a+b)/2,r=(b-a)/2+.17;
    const tiles=[0xaf5739,0xae5035,0xb85c3e,0xc06a48,0xa95239,0xb26041];
    for(const d of [-1,1]){
      const point=(u,v,dy=0)=>[mid+d*r*u,base+rise*(1-u)**1.18+dy,(v-.5)*16.89];
      skin(0x86412e,(u,v)=>point(u,v),14,2,.196,oak);
      // Overlapping courses with staggered joints. The roof remains one damage section.
      for(let j=0;j<17;j++){
        const v0=j/17,v1=(j+1)/17;
        for(let i=0;i<16;i++){
          const u=i/16,t=(i+1)/16;
          face(tiles[Math.floor(random()*tiles.length)],[point(u,v0,.017),point(u,v1,.017),
            point(t,v1,.066),point(t,v0,.066)]);
        }
        line(clay,series(0,1,12,u=>point(u,v0,.07)),.081,.072,'stone');
      }
      for(const z of [-1,1]){
        const v=z<0?0:1;
        for(const [dy,c,w] of [[-.196,pine,.204],[-.032,ivory,.157],[.086,brick,.11]])
          line(c,series(0,1,16,u=>point(u,v,dy)),w,.226);
        for(let j=1;j<15;j++){
          beam(oak,point(j/15,v,-.253),point(j/15,v-z*.043,-.253),.136,.136);
        }
      }
      bar(pine,mid+r*d,base-.145,0,.244,.302,16.998);
      bar(gold,mid+r*d,base-.042,0,.261,.043,17.03);
      if(centre)for(const z of [.267,.733]){
        const p=(u,v)=>point(.217+.379*u,z+(v-.5)*.225,.161);
        skin(0x457274,p,5,4,.123,iron,'glass');
        for(let i=0;i<=5;i++)beam(pine,p(i/5,0),p(i/5,1),.087);
        for(let i=0;i<=5;i++)line(0x929b8a,series(0,1,5,u=>p(u,i/5)),.072);
      }
    }
    for(const [y,w,c] of [[.02,.441,pine],[.165,.327,brick],[.272,.184,clay]])
      bar(c,mid,base+rise+y,0,w,.152,17.211);
    for(const d of [-1,1]){
      const z=d*7.832,edge=base-.24;
      const path=series(-1,1,32,u=>[mid+r*u,base+rise*(1-Math.abs(u))**1.18-.055,z]);
      for(let i=0;i<32;i++){
        const [x,y]=path[i],[u,v]=path[i+1];
        face(i%3===0?0xe8d6b9:lime,[[x,edge,z],[u,edge,z],[u,v,z],[x,y,z]]);
      }
      // The springing line clears the concourse opening. The fanlight reads as one large window.
      const rx=r*.578,ry=rise*.49,sy=base+.033;
      const arc=(t,k,l=1)=>[mid+rx*l*cos(t),sy+ry*l*sin(t),z+d*k];
      const curve=(k,l)=>series(0,PI,28,t=>arc(t,k,l));
      face(iron,curve(.047,1.061),'glass',.49);
      for(let i=0;i<14;i++){
        const a=i*PI/14,b=(i+1)*PI/14;
        face(glass(),[arc(a,.063,.36),arc(a,.063),arc(b,.063),arc(b,.063,.36)],'glass',.37);
        beam(gold,arc(a,.089,.34),arc(a,.089),.062,.064);
      }
      for(const [k,c,w] of [[.35,gold,.084],[1,sea,.146],[1.115,ash,.116]])
        line(c,curve(.136,k),w,.124);
      for(const [dy,c,h,w] of [[-.346,sea,.211,.355],[-.176,ash,.176,.524],[-.046,ivory,.107,.591]])
        bar(c,mid,base+dy,d*7.948,2*r,h,w);
      lamp(mid,base-.438,d*8.03,2*r-.464,.053,.087);
    }
  }
  roof(-H,left,4.522,2.68,false);
  roof(left,right,10.06,3.58,true);
  roof(right,H,9.11,2.74,false);
  for(const d of [-1,1]){
    for(const [a,b,base,n] of [[-H,left,4.522,6],[left,right,10.06,5],[right,H,9.11,6]]){
      const width=(b-a)/n;
      for(let j=0;j<n;j++){
        const x=a+(j+.5)*width;
        live?.use('window',d,x);
        if(x< -14.4||x> -9.6)sash(x,1.695,7.754*d,width-.348,1.971,d,false,3);
        else bar(sea,x,2.719,7.776*d,width,2.115,.193);
        bar(lime,x-width/2,2.806,d*7.903,.201,2.48,.293);
        bar(ash,x-width/2,3.787,d*7.939,.332,.274,.337);
        bar(pine,x,1.511,d*7.834,width,.249,.212);
        bar(gold,x,1.63,d*7.955,width,.048,.039);
        if(base<5)continue;
        const upper=a===left;
        if(d===side&&x-width/2<hi&&x+width/2>lo)continue;
        if(upper)live?.use('hall',d,x);
        const low=upper?6.53:4.901;
        box(0xcbb797,x,(low+base-.44)/2,7.756*d,width,base-low-.44,.069);
        sash(x,low,7.825*d,width-.393,base-low-.716,d,true,3);
        const u=x-width/2;
        box(lime,u,(base+low)/2-.331,d*7.885,.248,base-low-.105,.356);
        box(ash,u,base-.819,d*7.966,.32,.193,.401);
        box(ivory,u,base-.648,d*7.968,.445,.143,.445);
        if(!upper)bar(ash,x,4.513,d*7.803,width,.56,.181);
      }
    }
    live?.use('skirt',d);
    for(const [y,c,h,w] of [[.06,iron,.17,.34],[.35,sea,.38,.245],[.88,ivory,.155,.319],
      [1.014,ash,.094,.245],[1.212,brick,.296,.214],[1.372,lime,.096,.289]])
      bar(c,0,y,7.863*d,H*2,h,w);
    for(let j=0;j<29;j++){
      const x=-H+.35+j*(2*H-.7)/28;
      box(ash,x,.126,7.928*d,.285,.695,.347);
      beam(sea,[x,-.542,d*7.331],[x,.159,d*7.952],.252,.226);
    }
  }
};
