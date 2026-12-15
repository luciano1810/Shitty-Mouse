// Scorched pavement is geometry in the street frame. It survives particle
// eviction, a trip through T1 and a return from the far side of the map.
const TIDE_IMPACT_SITE=(()=>{
  'use strict';
  const {Kit,PI}=TIDE_KIT;
  const ash=[0x191a1b,0x251f1a,0x2e2721,0x362b24],rock=[0x565654,0x393c3d,0x494846,0x746d60];
  const dark=0x17181a;
  function draw(streak){
    // A private stream keeps these shapes repeatable without rolling any
    // gameplay dice. All dimensions, including abrasion depth, are metres.
    let state=streak?8047:5691;
    const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
    const pick=a=>a[Math.floor(rand()*a.length)];
    const k=new Kit(new THREE.Group(),0),up=[0,1,0];
    function edge(ax,az,bx,bz,w1,w2,y,c){
      const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);
      if(len<.001)return;
      const x=-dz/len*.5,z=dx/len*.5;
      k.panel([[ax+w1*x,y,az+w1*z],[bx+w2*x,y,bz+w2*z],
        [bx-w2*x,y,bz-w2*z],[ax-w1*x,y,az-w1*z]],up,.008,c,'asphalt');
    }
    function crack(x,z,heading,w,num,split){
      for(let j=0;j<num;j++){
        heading+=.84*(rand()-.5);
        const len=.39+1.69*rand(),u=x+Math.cos(heading)*len,v=z+Math.sin(heading)*len;
        edge(x,z,u,v,w,w*.7,.052+.001*j,dark);
        if(split&&j===2)crack(u,v,heading+(rand()>.5?1:-1)*.87,w*.51,4,false);
        x=u;z=v;w*=.76;
      }
    }
    if(!streak){
      // The inner wall and raised, tilted pavement lips cast their own
      // shadows. A ragged fan of fractures continues past the burnt area.
      const rim=[],n=36;
      for(let i=0;i<n;i++){
        const a=i*2*PI/n,dx=Math.cos(a),dz=Math.sin(a)*1.24;
        const r=4.1+rand()*1.24,lip=.35+rand()**2*.87;
        const vertex=(t,y)=>[dx*t,y,dz*t];
        rim.push([vertex(r*.6,.062),vertex(r,lip),vertex(r+1.12+rand(),.08),
          vertex(r+2.7+rand()*2.62,.026+.012*rand())]);
        if(i%2===0)crack(dx*r,dz*r,a,.14+rand()*.29,4+Math.floor(rand()*6),i%4===0);
      }
      for(let i=0;i<n;i++){
        const a=rim[i],b=rim[(i+1)%n];
        k.panel([[0,.027,0],b[0],a[0]],up,.025,pick(ash),'asphalt');
        for(let j=0;j<3;j++){
          const c=j===0?pick(ash):j===1?pick(rock):pick(ash);
          k.panel([a[j],b[j],b[j+1]],up,j===1?.22:.026,c,'asphalt');
          k.panel([a[j],b[j+1],a[j+1]],up,j===1?.22:.026,j===0?dark:c,'asphalt');
        }
        if(rand()>.33){
          const p=a[1],pitch=rand()*.72-.35;
          k.box(p[0],p[1]-.11,p[2],.62+rand(),.27,.5+rand(),pick(rock),'stone',i*.73,pitch,.4*rand());
        }
      }
      for(let i=0;i<110;i++){
        const a=rand()*2*PI,r=5.24+rand()**2*8.82,w=.06+.52*rand()**2;
        k.box(Math.cos(a)*r,.026+w*.16,Math.sin(a)*r*1.12,w*1.73,w*.46,w,
          rand()<.3?pick(ash):pick(rock),'stone',a+rand(),rand()*.44-.22,rand()*.63);
      }
    }else{
      // Local -Z follows the fuselage. The two narrow scars come from the
      // engines. The centre channel pushes broken asphalt up on either side.
      for(const axis of [-4.7,0,4.7]){
        const scale=axis===0?1:.32;
        let x=axis,z=0,w=scale*2.42;
        for(let j=0;j<19;j++){
          const u=axis+Math.sin(j*.21)*.67+rand()*.37,v=-(j+1)*1.43;
          const ww=scale*(1.8+rand()*1.27);
          edge(x,z,u,v,w*1.67,ww*1.67,.037,0x453a32);
          edge(x,z,u,v,w,ww,.052,pick(ash));
          for(const s of [-1,1]){
            const cx=u+s*ww*.59;
            edge(x+s*w*.5,z,u+s*ww*.5,v,.17,.16,.073,dark);
            if(j%3===1)crack(cx,v,s>0?.29:PI,.15,3,false);
            if(axis===0||rand()>.52)k.box(cx,.07+rand()*.14,v,.17+rand()*.35,
              .17+rand()*.27,.38+rand()*.99,pick(rock),'stone',rand()*.55-.21,.17*rand(),s*.47);
          }
          x=u;z=v;w=ww;
        }
      }
    }
    const group=k.finish();
    for(const mesh of group.children)mesh.castShadow=true;
    return group;
  }
  let stamp,channel;
  function prepare(){if(!stamp){stamp=draw(false);channel=draw(true);}}
  function make(parent){
    const crater=stamp.clone(true),track=channel.clone(true);
    parent.add(crater,track);
    return {crater,track};
  }
  function reveal(site,age,slide){
    const blast=Math.min(1,.04+age*3.6);
    site.crater.scale.set(1,blast,1);
    site.track.visible=slide>.28;
    if(site.track.visible)site.track.scale.z=(slide+.77)/(19*1.43);
  }
  return {prepare,make,reveal};
})();
