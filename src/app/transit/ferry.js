const {ferry:TIDE_FERRY,incident:TIDE_CAPSIZE}=(()=>{
  const {deck}=TIDE_VESSEL;
  const service=ferryService(TIDE_SITE,deck);
  const body=()=>HERO3.active.body;
  const incident=ferryAccident(service,deck,ferryCrew(deck),{
    body,allowed:()=>!G3.paused&&!Capture.active(),
    spill(){
      const now=AU.now();
      AU.noise(now,.28,1760,.112,'bandpass');
      for(let j=0;j<5;j++)AU.tone(now+.04+j*.109,246+61*j,75+29*j,.133,'triangle',.074);
      C3.kick(.17,.15);
    },
    helm(b){
      const source=Evidence.begin('shipwreck','潮声号 · 驾驶室大乱',null,b);
      Evidence.hop(source,'撞翻甲板货箱，值班船员离岗');
      Evidence.hop(source,'闯入驾驶室捣乱');
      AU.tone(AU.now(),187,117,1.46,'triangle',.125);
      AU.tone(AU.now()+.43,254,173,.89,'sine',.084);
      C3.kick(.19,.23);
      return source;
    },
    splash(b,a,c,size,source,first){
      const sin=Math.sin(b.yaw),cos=Math.cos(b.yaw);
      const x=b.x+a*2.43*cos+c*1.69*sin,z=b.z-a*2.43*sin+c*1.69*cos;
      WRECK3.plume({x,z,y:.1,base:.055,scope:'street'},'water',1.02,size*1.3);
      AU.noise(AU.now(),.97,990+size*370,.082*size,'lowpass');
      if(first){
        C3.kick(.72,.29);Evidence.hop(source,'潮声号失去平衡，船身侧翻');
        AU.tone(AU.now(),89,28,1.56,'sine',.147);
      }
    },
    submerge(source){
      Evidence.hop(source,'随船没入水中');
      AU.duck(2.9,.91);
      AU.noise(AU.now(),2.58,342,.48,'lowpass');
    },
    loss(b,source){
      Evidence.within(source,CITYDAMAGE.record,'ferry',{x:b.x,y:.06,z:b.z,base:0,scope:'street'},false,true,source);
      Casebook.event('shipwreck');
    },
    end:()=>gameOver('shipwreck')
  });
  const ferry=ferryMotion(TIDE_VESSEL,service,incident,{
    body,occupied:()=>Capture.active()||BAYRAIL.active(),
    shift(prev,next,turn,dy){
      C3.reframe(VehicleFrame.shift(prev,next,turn,dy));
      C3.yaw+=turn;
    }
  });
  return {ferry,incident};
})();
