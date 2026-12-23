const StoryArchive = (() => {
  'use strict';
  const ARCHIVE_KEY='sm3.story.archive.v1';
  let archive=null;

  function loadArchive(){
    if(archive)return archive;
    let raw=null;
    try{raw=JSON.parse(localStorage.getItem(ARCHIVE_KEY)||'null');}catch(_){}
    const endings=Array.isArray(raw?.endings)?[...new Set(raw.endings.filter(k=>['shipwreck','airCrash','nuclear','speedrun'].includes(k)))]:[];
    archive={endings,pressReveals:Number(raw?.pressReveals)||0,bestChapter:Number(raw?.bestChapter)||1};
    return archive;
  }
  function saveArchive(){
    try{localStorage.setItem(ARCHIVE_KEY,JSON.stringify(loadArchive()));}catch(_){}
  }

  function reached(chapter){
    const arc=loadArchive();
    if(chapter>arc.bestChapter){arc.bestChapter=chapter;saveArchive();}
  }

  return {loadArchive, saveArchive, reached};
})();
