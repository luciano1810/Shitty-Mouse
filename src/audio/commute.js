function lastHorn(index){
  const note=[330,330,392,440,0,392,330,294][index];
  if(note){
    AU.tone(AU.now(),note,note*.99,.17,'sawtooth',.036);
    AU.tone(AU.now(),note*1.493,note*1.47,.165,'triangle',.033);
  }
  return index===7;
}
