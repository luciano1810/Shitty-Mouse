const ReactionAudio = (() => {
  'use strict';
  function stamp(){
    const t=AU.now(),ui=AU.bus('ui');
    AU.impulse(t,.14,ui);
    AU.noise(t,.086,1650,.11,'lowpass',ui);
    AU.tone(t+.049,137,62,.12,'triangle',.052,ui);
    AU.noise(t+.095,.13,2900,.025,'highpass',ui);
  }
  function tiny(){
    AU.tone(AU.now(),310,117,.082,'sawtooth',.048);
    AU.tone(AU.now()+.045,155,85,.08,'triangle',.063);
  }
  function fizz(){
    AU.tone(AU.now(),140,980,.16,'sine',.09);
    AU.noise(AU.now(),.18,2200,.08,'bandpass');
  }

  return {stamp, tiny, fizz};
})();
