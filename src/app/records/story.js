const StoryArchive = (() => {
  'use strict';
  const ARCHIVE_KEY='sm3.story.archive.v1';
  let archive=null;

  function loadArchive(){
    if(archive)return archive;
    const raw=Preferences.json(ARCHIVE_KEY);
    const endings=Array.isArray(raw?.endings)?[...new Set(raw.endings.filter(k=>['shipwreck','airCrash','nuclear','speedrun'].includes(k)))]:[];
    const count=Number(raw?.pressReveals),chapter=Number(raw?.bestChapter);
    archive={endings,pressReveals:Number.isSafeInteger(count)&&count>0?count:0,
      bestChapter:Number.isInteger(chapter)&&chapter>=1&&chapter<=StoryScript.CHAPTERS.length?chapter:1};
    return archive;
  }
  function saveArchive(){
    Preferences.save(ARCHIVE_KEY,loadArchive());
  }

  function reached(chapter){
    const arc=loadArchive();
    if(chapter>arc.bestChapter){arc.bestChapter=chapter;saveArchive();}
  }

  return {loadArchive, saveArchive, reached};
})();
