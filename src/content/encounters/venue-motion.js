function venueMotion(api){
  'use strict';
  const P=Math.PI, TAU2=TAU, T=TILE;
  const {Casebook, EventNPCs, Stains, allowed, gap, knockPerson, nearbyCats, nearbyPeople, nearbyPursuers, now, slowPursuer, sound, stunCat, triggerProp} = api;
  function landPigeonDrop(p){
    p.dropPending=false;
    Stains.add({x:p.x,y:p.y,floor:0,type:'normal',pigeon:true,giant:true,r:64,
      life:0,seed:now(),slipLife:18,grip:5,runny:.32,smear:0,fresh:1,washed:0,hot:1});
    sound(p,'splash');
    ring(p.x,p.y,'#fff9e1',12,64,.32);
    const people=nearbyPeople(p.x,p.y,5.6*T);
    const cats=nearbyCats(p.x,p.y,5.6*T);
    const pur=nearbyPursuers(p.x,p.y,6.2*T);
    for(const n of people)knockPerson(n,p,'天降正义！！',2.1);
    for(const c of cats)stunCat(c,2.8,'满头鸽屎！');
    for(const u of pur)slowPursuer(u,3.2,'视线被糊住了！');
  }

  function tickPigeons(p,t){
    const elapsed=t-(p.flyUntil-17);
    p.mesh.birds.forEach((bird,i)=>{
      const age=elapsed-i*.055,left=p.flyUntil-t-i*.055;
      const a=i/7*TAU2,rad=.45+(i%3)*.32;
      const flight=Math.max(0,Math.min(age,left,3));
      const flying=flight>0;
      bird.visible=flight<3;
      if(!bird.visible)return;
      EncounterBirds.animateBird(bird,t,i*.9,flying,false,flight/.16);
      const r=rad+flight*(2.8+i*.16);
      const rise=flight*(2.35+i*.14)+Math.sin(flight*7+i)*Math.min(.1,flight*.35);
      bird.position.set(Math.cos(a)*r,rise+Math.max(0,Math.sin(t*6+i*1.7))*.04,Math.sin(a)*r);
      bird.rotation.y=P/2-a+(left<age?P*Math.min(1,flight*2):0)+Math.sin(t*2+i)*.35*Math.max(0,1-flight*4);
      bird.rotation.x=(left<age?1:-1)*Math.min(.48,flight*2);
      bird.scale.setScalar(Math.min(1,(3-flight)*2));
    });
    const drop=p.mesh.drop;
    drop.visible=p.dropPending&&elapsed>=.46&&elapsed<1.05;
    if(drop.visible){
      const u=(elapsed-.46)/.59;
      drop.position.set(1.74*(1-u),.2+1.04*(1-u*u),0);
      drop.scale.setScalar(.35+u*1.25);
    }
    if(p.dropPending&&elapsed>=1.05)landPigeonDrop(p);
  }

  function tickProps(props,dt){
    const t=now();
    for(const p of props){
      if(!p.mesh||p.part?.broken)continue;
      StreetModels.detail(p.mesh,gap(rat,p)/T);
      const age=p.lastUse===undefined?Infinity:t-p.lastUse;
      if(p.kind==='pigeons'){
        tickPigeons(p,t);
      }else if(p.kind==='teapot'&&p.mesh.hand){
        const u=Math.max(0,Math.min(1,age*4,(4-age)*2));
        p.mesh.hand.rotation.z=-1.12*u;
        p.mesh.hand.position.x=.09+.036*u;
        p.mesh.hand.position.y=.51+.123*u;
      }else if(p.kind==='pollen'){
        const a=Math.max(0,1-age/1.1);
        p.mesh.rotation.z=a*Math.sin(age===Infinity?0:age*22)*.116;
        p.mesh.position.y=p.baseY+.452*Math.abs(Math.sin(p.mesh.rotation.z));
      }else if(p.kind==='cinema'){
        const active=t<p.activeUntil;
        if(p.mesh.shadowRat){
          p.mesh.shadowRat.visible=active;
          if(active){
            const s=1+Math.sin(t*14)*.08;
            p.mesh.shadowRat.scale.set(s,s,1);
          }
        }
        // 走进光束自动投出巨幕皮影鼠
        if(!active&&p.cool<=t&&allowed()&&gap(rat,p)<1.55*T){
          triggerProp(p);
        }
      }else if(p.kind==='shutter'&&p.mesh.blade){
        const closed=t<p.closedUntil;
        const targetS=closed?1:.25,targetY=closed?1.25:2.35;
        p.mesh.blade.scale.y+=(targetS-p.mesh.blade.scale.y)*Math.min(1,dt*14);
        p.mesh.blade.position.y+=(targetY-p.mesh.blade.position.y)*Math.min(1,dt*14);
      }else if(p.kind==='durianRack'&&p.mesh.fruit){
        p.mesh.fruit.visible=age>=2.1;
      }else if(p.kind==='sprinkler'){
        if(p.mesh.sprays)p.mesh.sprays.visible=t<p.sprayUntil;
        if(t<p.sprayUntil){
          if(p.mesh.arm)p.mesh.arm.rotation.y+=dt*14;
          if(t>=p.nextPulse){
            p.nextPulse=t+.35;
            ring(p.x,p.y,'#7fe2ff',14,175,.38);
            for(const poo of G.poops){
              if(poo.floor===G.floor&&gap(poo,p)<4.5*T){poo.r=Math.min(poo.r*1.12,42);poo.smear=.8;}
            }
            const cats=nearbyCats(p.x,p.y,4.6*T);
            const pur=nearbyPursuers(p.x,p.y,4.6*T);
            for(const c of cats){stunCat(c,3.8,'落汤鸡罢工！');Casebook.event('westSoak');}
            for(const u of pur){slowPursuer(u,3.8,'全身湿透了！');Casebook.event('westSoak');}
          }
        }
      }else if(p.kind==='seesaw'&&p.mesh.plank){
        const targetZ=t<p.kickUntil?-.38:.22;
        p.mesh.plank.rotation.z+=(targetZ-p.mesh.plank.rotation.z)*Math.min(1,dt*12);
      }else if(p.kind==='trashStation'&&p.mesh.bins){
        const tipped=t<p.tippedUntil;
        p.mesh.bins.forEach((b,i)=>{
          const target=tipped?1.49-i*.037:0;
          b.rotation.x+=(target-b.rotation.x)*Math.min(1,dt*10);
          MeshKit.rest(b);
        });
        if(!tipped&&p.tempNpc){EventNPCs.clear(p);p.tempNpc=false;}
      }else if(p.kind==='portaPotty'&&p.tempNpc&&t>=p.tippedUntil){
        {EventNPCs.clear(p);p.tempNpc=false;}
      }else if(p.kind==='newsVan'&&p.mesh.cam){
        p.mesh.cam.rotation.y=-.5+(t<p.panicUntil?.74*Math.sin(age*9):0);
      }else if(p.kind==='artPedestal'&&p.mesh.art){
        p.mesh.art.rotation.y+=dt*(t<p.praiseUntil?3.5:.6);
      }else if(p.kind==='insSign'&&p.mesh.good&&p.mesh.bad){
        const broken=t<p.brokenUntil;
        p.mesh.good.visible=!broken;
        p.mesh.bad.visible=broken&&(age<.52||Math.floor(t*8)%3!==0);
      }else if(p.kind==='basketball'&&p.mesh.ball){
        p.mesh.ball.visible=age>=.75;
        p.mesh.ball.position.y=.221+Math.abs(Math.sin(t*4.5))*.38;
      }else if(p.kind==='flourSack'&&p.mesh.sacks){
        p.mesh.sacks.scale.y=t<p.burstUntil?.35:1;
      }else if(p.kind==='hedgeMaze'&&p.mesh.decoy){
        p.mesh.decoy.rotation.y=age<1.5?.189*Math.sin(age*17)*(1-age/1.5):0;
      }else if(p.kind==='dinoFossil'&&p.mesh.monument){
        p.mesh.monument.visible=t<p.activeUntil;
      }else if(p.kind==='hospitalBed'||p.kind==='lifeboatSled'){
        const part=p.mesh.bed||p.mesh.boat;
        if(part)part.visible=!(t<p.slideUntil);
      }else if(p.kind==='lakeFountain'&&p.mesh.jets){
        const on=t<p.sprayUntil;
        p.mesh.jets.visible=on;
        if(on){p.mesh.jets.rotation.y+=dt*4;p.mesh.jets.scale.y=1+Math.sin(t*16)*.18;}
      }else if(p.kind==='quietBoard'&&p.mesh.calm&&p.mesh.loud){
        const on=t<p.alarmUntil;
        p.mesh.calm.visible=!on;p.mesh.loud.visible=on&&(age<.52||Math.floor(t*10)%3!==0);
      }else if(p.kind==='conveyorBelt'&&p.mesh.parcel){
        p.mesh.parcel.position.x=age<2.16?.58-2*(1-Math.abs(1-age/1.08)):.58;
        p.mesh.parcel.rotation.y=age<2.16?Math.sin(age*8)*.085:0;
      }else if(p.kind==='magnetCrane'&&p.mesh.disc){
        const u=t<p.activeUntil?Math.min(1,age*3.75,(p.activeUntil-t)*2.9):0;
        p.mesh.disc.position.y=3.4-u*(1.6-Math.sin(t*14)*.25);
        if(p.mesh.rope){
          p.mesh.rope.position.y=p.mesh.disc.position.y+.777;
          p.mesh.rope.scale.y=5.539-p.mesh.rope.position.y;
        }
      }else if(p.kind==='portaPotty'){
        // 以落地侧的底边翻转。整组变换同时驱动可见表面和碰撞包围盒。
        const m=p.mesh;
        m.rotation.z+=((t<p.tippedUntil?1.45:0)-m.rotation.z)*Math.min(1,dt*10);
        const angle=m.rotation.z;
        m.position.set(p.x/T-.59*(1-Math.cos(angle)),p.baseY+.59*Math.sin(angle),p.y/T);
      }else if(p.kind==='wetConcrete'&&!p.signed&&allowed()&&gap(rat,p)<1.4*T){
        triggerProp(p);
      }else if(p.kind==='fishTank'&&p.mesh.fish){
        DistrictModels.swimTank(p.mesh,t,p.spillUntil?p.spillUntil-t:-1);
      }else if(p.kind==='champagnePier'&&p.mesh.ring){
        p.mesh.ring.visible=age>=1.4;
      }else if(p.kind==='operaGong'&&p.mesh.gong){
        p.mesh.gong.rotation.x=t<p.ringUntil?Math.sin(t*28)*.28:0;
      }else if(p.kind==='saltPile'&&p.mesh.pile){
        p.mesh.pile.scale.y=t<p.slideUntil?.32:1;
      }else if(p.kind==='fishNetTrap'&&p.mesh.bag){
        const on=t<p.trapUntil;
        p.mesh.bag.visible=on;
        if(p.mesh.net)p.mesh.net.visible=!on;
        if(on){
          const u=Math.max(0,Math.min(1,age*3.6,(p.trapUntil-t)*3.2));
          p.mesh.bag.position.y=2.589+.539*u;
          p.mesh.bag.rotation.z=Math.sin(t*12)*.156*u;
        }
      }else if(p.kind==='birdStation'&&p.mesh.birds){
        const flying=t<p.activeUntil;
        if(p.mesh.badge)p.mesh.badge.visible=flying;
        p.mesh.birds.forEach((egret,i)=>{
          const age=t-(p.activeUntil-5.5);
          const lift=Math.max(0,Math.min(1,age/.32,(p.activeUntil-t)/.65));
          EncounterBirds.animateBird(egret,t,i*2.1,flying,!flying,lift*2.1);
          const a=t*.35+i*2.1+Math.max(0,Math.min(1,age/5.5))*TAU2*2;
          const r=1.9+Math.sin(t*.8+i)*.25+lift*.9;
          // 地面沿门前人行道踱步，避开支架、标牌和中央木桩。离地后展开为原飞行圆环。
          const u=(i-1)*2.43+.22*Math.sin(a);
          const v=(i===1?-.93:-.36)+.14*Math.cos(a);
          const glide=lift*lift*(3-2*lift);
          egret.position.set(u+(Math.cos(a)*r-u)*glide,lift*(2.7+Math.sin(t*4+i)*.45),
            v+(Math.sin(a)*r-v)*glide);
          const resting=.59*Math.sin(a);
          egret.rotation.y=resting+Math.atan2(Math.sin(-a-resting),Math.cos(-a-resting))*glide;
        });
      }else if(p.kind==='waveTank'&&p.mesh.wave){
        const on=t<p.waveUntil;
        p.mesh.wave.visible=on;
        if(on){
          p.mesh.wave.position.z=.273*Math.sin(t*7);
          p.mesh.wave.scale.y=1+Math.sin(t*14)*.16;
        }
      }else if(p.kind==='reedBounce'&&p.mesh.reeds){
        p.mesh.reeds.scale.y=t<p.bounceUntil?(1+Math.sin(t*24)*.38):1;
      }else if(p.kind==='morseKey'&&p.mesh.beam){
        const on=t<p.flashUntil;
        p.mesh.beam.visible=on&&(age<.4||Math.floor(t*12)%2===0);
        if(on)p.mesh.beam.rotation.y+=dt*5;
      }else if(p.kind==='vinylDeck'&&p.mesh.disc){
        p.mesh.disc.rotation.y+=dt*(t<p.turboUntil?32:2.2);
      }else if(p.kind==='sailWindmill'&&p.mesh.rotor){
        p.mesh.rotor.rotation.z-=dt*(t<p.spinUntil?18:2.8);
      }else if(p.kind==='weatherBalloon'&&p.mesh.sphere){
        const age=t-(p.flyUntil-6.5);
        const lift=Math.max(0,Math.min(age,p.flyUntil-t));
        p.mesh.sphere.position.y=Math.sin(t*2.4)*.22+lift*2.4;
        if(lift>0)p.mesh.sphere.rotation.y+=dt*1.5;
      }else if(p.kind==='anglerBucket'&&p.mesh.bucket){
        const tipped=t<p.tippedUntil;
        p.mesh.bucket.rotation.z+=((tipped?-1.52:0)-p.mesh.bucket.rotation.z)*Math.min(1,dt*10);
        MeshKit.rest(p.mesh.bucket);
        if(p.mesh.fish){
          const u=tipped?Math.min(1,age*2.8):Math.min(1,-p.mesh.bucket.rotation.z/1.52);
          p.mesh.fish.position.set(.86+u*.732,.534-.467*u+.32*Math.sin(u*P),.35+.093*u);
          p.mesh.fish.rotation.z=u*Math.sin(t*19)*.116;
        }
      }else if(p.kind==='windTunnel'&&p.mesh.blades){
        p.mesh.blades.rotation.z+=dt*(t<p.blastUntil?34:3.5);
      }else if(p.kind==='conductor'&&p.mesh.baton){
        p.mesh.baton.rotation.z=Math.sin(t*(t<p.playUntil?18:2.5))*(t<p.playUntil?.95:.2);
      }else if(p.kind==='cuckooClock'&&p.mesh.cuckoo){
        const out=t<p.popUntil;
        if(p.mesh.weight)p.mesh.weight.rotation.z=.431*Math.sin(t*2.82);
        p.mesh.cuckoo.visible=out;
        if(out){
          EncounterBirds.animateBird(p.mesh.cuckoo,t,0,true,false);
          p.mesh.cuckoo.position.z=.25+Math.sin(t*14)*.55+.75;
        }
      }else if(p.kind==='hazmatInflate'&&p.mesh.suit){
        const puff=t<p.puffUntil;
        const sc=puff?(2.1+Math.sin(t*12)*.25):1;
        p.mesh.suit.scale.set(sc,puff?1.35:1,sc);
        p.mesh.suit.rotation.y=puff?age*8:0;
      }else if(p.kind==='glowMicrowave'&&p.mesh.cheese){
        p.mesh.cheese.visible=age>3.2;
      }
      // 冲刺撞击也能直接触发大部分机关
      if(rat.dashT>0&&p.label&&p.cool<=t&&allowed()&&gap(rat,p)<1.35*T&&p.kind!=='shutter'){
        triggerProp(p);
      }
    }
  }
  return {tickProps};
}
