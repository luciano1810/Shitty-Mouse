const ComedyArt = (() => {
  'use strict';
  function litter(){
    const group=new THREE.Group();
    for(let i=0;i<6;i++){
      const bits=[];
      if(i%2)RIG.addPart(bits,RIG.sphG(1,7,4),'#9aaf46',0,0,0,0,0,0,.06,.004,.025);
      else RIG.addPart(bits,RIG.boxG(.084,.003,.065),'#fff5d7');
      group.add(RIG.meshOf(bits,RIG.matBody()));
    }
    return group;
  }
  function scraps(s,grounded){
    if(!s.litter)return;
    const u=(G.t-s.gas+1.35)/.95;
    s.litter.visible=u>=0&&u<1&&grounded&&MAP[G.floor]===s.map;
    if(!s.litter.visible)return;
    s.litter.children.forEach((paper,i)=>{
      const angle=s.angle+(i-2.5)*.24,d=.16+(1-(1-u)**2)*(.58+i*.085);
      const x=s.orig.x/TILE-Math.cos(angle)*d,z=s.orig.y/TILE-Math.sin(angle)*d;
      paper.visible=lineOfSight(s.orig.x,s.orig.y,x*TILE,z*TILE);
      paper.position.set(x,s.base+.018+(i%3*.07+.16)*Math.sin(u*Math.PI),z);
      paper.rotation.set(Math.sin(9*u+i),3*u+i,5*u);
      paper.scale.setScalar(Math.min(1,(1-u)*6));
    });
  }
  // Only the local player's rig receives these additive poses. Locomotion,
  // the collision hull and the struggle timer remain authoritative.
  function pose(s,player,T,react,speed,force,act,action){
    const now=G.t,calm=rat.hero==='capybara',ham=rat.hero==='hamster';
    const grab=player.grab;
    if(grab){T.startled=clamp(1-grab.t*.95,0,1);T.lid=0;return;}
    const full=clamp((rat.gut/CFG.gutMax-.73)*3.7,0,1);
    T.red=clamp(s.hot-now,0,1);
    T.bsx+=.2*full;T.bsy+=.11*full;
    T.brz+=Math.sin(now*12)*full*.1*clamp(speed/110,0,1);
    if(action==='duck'||G.inHole){
      T.bsx*=1-full*.28;T.pry+=full*.15*Math.sin(now*24);return;
    }
    if(react.stop>0){T.pry+=.22*react.stop;T.tARY+=1.1*react.stop;}
    if(now<s.java){T.tARY+=.48*Math.sin(now*37);T.eLRX+=.27*Math.sin(now*26);}
    if(rat.slam?.diving){
      T.bsx+=.2;T.bsz+=.16;T.bsy-=.2;T.prx-=.32;
      T.flRX=T.frRX=-1.1;T.eLRX=T.eRRX=.93;T.tARX+=.62;
      T.startled=.85;
      return;
    }
    if(force>0){
      T.bsy-=force*.045;T.bsx+=force*.055;
      T.tARX+=.35*force;
      if(ham)T.startled=force*.6;
      if(calm){T.lid=.3;T.eRRX+=.35*Math.sin(now*22)*force;}
      return;
    }
    if(rat.spray||s.pop>now){
      T.eLRX=T.eRRX=.95;T.bsz+=.14;return;
    }
    // 先做完发力再回头看，避免回头、扭腰和蓄力同时争用脊柱。
    if(action==='strain'||rat.charging)return;
    if((rat.jumpY||0)>.04){
      if((rat.jumpVy||0)>.45){
        // 起跳上升：拉伸身躯、耳朵竖起
        T.bsy+=.22;T.bsx-=.11;T.eLRX+=.48;T.eRRX+=.48;T.tARX-=.32;
      }else if((rat.glideT||0)>0){
        // 噗噗缓降：降落伞般张耳扑腾
        T.eLRX=T.eRRX=.92;T.bsx+=.14;T.bsy-=.08;
        T.flRX=Math.sin(now*28)*.45;T.frRX=-Math.sin(now*28)*.45;
      }else{
        T.bsy+=.08;T.tARX+=.18;
      }
      return;
    }
    if((rat.landSquash||0)>.01){
      const sq=rat.landSquash;
      T.bsy-=.26*sq;T.bsx+=.22*sq;T.bsz+=.14*sq;
    }
    if(now<s.shock){
      if(calm){T.jaw=.36+.31*Math.sin(now*8);T.lid=.37;}
      else if(ham){
        T.startled=1;T.feed=.82;T.flRX=T.frRX=-1.27;T.flEB=T.frEB=-.88;T.hRZ=.22;
        T.lid=.16+.16*Math.sin(now*12);
      }else T.hRY+=.68*Math.sin((s.shock-now)*3);
      const hit=clamp((s.shock-now-1.63)*6,0,1);
      T.bsy-=.21*hit;T.bsx+=.16*hit;
      return;
    }
    if(now<s.eat){T.jaw=.47+.42*Math.sin(now*(calm?8:19));if(ham)T.feed=1;}
    const cat=rat.windowCat;
    if(cat&&cat.until>now&&player.rail){
      const a=rat.ang-Math.atan2(cat.y-rat.y,cat.x-rat.x);
      T.hRY=clamp(Math.atan2(Math.sin(a),Math.cos(a)),-1.1,1.1);
      T.lid=0;T.pry+=T.hRY*.21;return;
    }
    if((player.rail?.priority||player.rail?.scenic)&&!rat.dashT){act(T,'sitUp',.48,now);return;}
    const urgent=rat.slack>.6||full>.69;
    if(urgent&&!rat.dashT&&!rat.dazed&&!player.busy){
      T.rlRZ+=.22;T.rrRZ-=.22;T.pry+=.11*Math.sin(now*11);
      if(now%4.7<.61)T.hRY+=.93;
    }
    if(speed>19||rat.dashT>0||rat.dazed>0||player.busy)return;
    if(s.proud>now&&!calm&&!ham&&player.headroom()){
      const u=1-(s.proud-now)/1.76;
      act(T,'taunt',u,u*1.76);
      T.pry+=Math.sin(u*17)*.32;T.frRX=.5+Math.sin(u*32)*.42;T.frRZ=.65;T.jaw=.53;
    }else if(s.peek>now&&s.drop&&G.poops.includes(s.drop)&&Math.hypot(s.drop.x-rat.x,s.drop.y-rat.y)<TILE*1.15){
      const u=2.18-s.peek+now;
      const nod=Math.sin(clamp((u-.7)*3,0,Math.PI*2));
      const glance=clamp(u*2.8,0,1)*clamp((s.peek-now)*3,0,1);
      T.hRY+=.74*glance;T.hRX+=(.16+.12*nod)*glance;
    }
  }

  return {litter, scraps, pose};
})();
