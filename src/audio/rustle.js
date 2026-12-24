function boxRustle(){
  const t=AU.now()+.1;
  AU.noise(t,.35,3100,.052,'highpass');AU.noise(t+.19,.27,4500,.031,'bandpass');
}
