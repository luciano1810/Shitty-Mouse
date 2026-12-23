function gameOver(kind='unknown'){
  if (G.over) return;
  G.over = true; G.running = false;

  const t = kind==='cat' && rat.hero==='capybara'
    ? ['被猫拦住了', '猫按住了你的鼻尖。你们大眼瞪小眼，一直等到住户赶来。']
    : DEATH_TEXT[kind] || ['意外出局', '潮湾保险正在调查现场。'];

  Capture.closeClaim();
  G.deathBy=kind;
  const report=REPORT3.compute({G});
  report.requests=Satire.attachment();
  const claim=settleClaim(G.pursuit,kind,G.livedTime,Date.now(),Math.random);
  const {entry}=claim;
  if(!entry.rate)entry.denial=Satire.denial(entry.d);
  const result=recordClaim(entry);
  CITYUI.close();
  Casebook.finish(entry);
  const story=TideStory.resolveEnding(kind);
  Tide.conclusion={title:t[0],reason:t[1],...claim,result,report,story};
  musicBank.stop();
}
