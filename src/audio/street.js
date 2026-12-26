function streetCue(name,v){
  // 多段声响一次排进音频缓冲，掉帧时也按原来的音间距播放。
  const t=AU.now();
  const tone=(f0,f1,dur,type,gain,delay=0)=>AU.tone(t+delay,f0,f1,dur,type,gain);
  const noise=(dur,freq,gain,type,delay=0)=>AU.noise(t+delay,dur,freq,gain,type);
  if (name === 'buy'){
    tone(660, 880, 0.08, 'triangle', 0.05 * v);
    tone(990, 1320, 0.09, 'triangle', 0.035 * v);
    noise(0.10, 2400, 0.03 * v, 'highpass');
  } else if (name === 'can'){
    tone(180, 90, 0.12, 'square', 0.05 * v);
    noise(0.18, 1800, 0.05 * v, 'bandpass');
    tone(620, 500, 0.10, 'triangle', 0.03 * v);
  } else if (name === 'knock'){
    noise(0.22, 1000, 0.07 * v, 'bandpass');
    tone(120, 62, 0.22, 'sine', 0.08 * v);
    tone(300, 180, 0.08, 'square', 0.025 * v);
  } else if (name === 'water'){
    noise(0.45, 1600, 0.06 * v, 'bandpass');
    tone(320, 180, 0.35, 'sine', 0.02 * v);
  } else if (name === 'towerBell'){
    noise(.042,1500,.076*v,'bandpass');
    for(const hz of [327,668,881])tone(hz,hz*.99,1.8,'sine',.046*v);
  } else if (name === 'bell'){
    tone(1320, 1320, 0.22, 'sine', 0.055 * v);
    tone(1980, 1980, 0.18, 'sine', 0.03 * v);
    tone(2640, 2400, 0.12, 'sine', 0.018 * v);
  } else if (name === 'piano'){
    const seq = [523, 659, 784, 1046];
    for (let i = 0; i < seq.length; i++){
      tone(seq[i],seq[i]*1.002,.24,'triangle',.045*v,i*.085);
    }
  } else if (name === 'atm'){
    tone(880, 880, 0.06, 'square', 0.035 * v);
    tone(1170, 1170, 0.06, 'square', 0.03 * v);
    noise(0.20, 2200, 0.035 * v, 'highpass');
    tone(420, 300, 0.12, 'triangle', 0.03 * v);
  } else if (name === 'locker'){
    tone(240, 320, 0.10, 'square', 0.03 * v);
    noise(.10,900,.04*v,'bandpass',.12);
    tone(160,110,.12,'sine',.05*v,.12);
  } else if (name === 'phone'){
    tone(880, 880, 0.16, 'sine', 0.03 * v);
    tone(880,880,.16,'sine',.03*v,.22);
    tone(660,660,.12,'sine',.025*v,.48);
  } else if (name === 'bike'){
    tone(1560, 1560, 0.16, 'sine', 0.04 * v);
    tone(2340, 2340, 0.12, 'sine', 0.022 * v);
    noise(0.05, 1600, 0.02 * v, 'highpass');
  } else if (name === 'mail'){
    noise(0.14, 2600, 0.035 * v, 'highpass');
    tone(260, 180, 0.10, 'triangle', 0.025 * v);
  } else if (name === 'bus'){
    tone(392, 392, 0.18, 'triangle', 0.03 * v);
    tone(523, 523, 0.20, 'triangle', 0.026 * v);
  } else if (name === 'manhole'){
    noise(0.32, 700, 0.06 * v, 'lowpass');
    tone(90, 200, 0.16, 'sawtooth', 0.03 * v);
    noise(0.4, 380, 0.03 * v, 'lowpass');
  } else if (name === 'plant'){
    noise(0.18, 600, 0.05 * v, 'lowpass');
    tone(150, 80, 0.14, 'sine', 0.05 * v);
  } else if (name === 'drawer'){
    noise(0.24, 900, 0.035 * v, 'bandpass');
    tone(220, 160, 0.10, 'triangle', 0.02 * v);
  } else if (name === 'power'){
    tone(520, 760, 0.10, 'square', 0.03 * v);
    tone(1040, 1040, 0.08, 'sine', 0.02 * v);
  } else if (name === 'door'){
    tone(784, 1046, 0.12, 'sine', 0.04 * v);
    noise(0.10, 1200, 0.02 * v, 'bandpass');
  } else if (name === 'watercup'){
    noise(0.30, 900, 0.04 * v, 'lowpass');
    tone(360, 420, 0.18, 'sine', 0.02 * v);
  } else {
    tone(520, 380, 0.10, 'triangle', 0.03 * v);
  }
}
