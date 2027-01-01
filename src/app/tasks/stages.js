// 只在装配时把宿主服务交给章节。跨章引用通过同一份舞台列表延迟查找。
const storyScenes={};
const TideStory=createStory({chapters:storyScenes,StoryKit,StoryRoutes,archive:StoryArchive,
  TideBoard,BAYRAIL,CITYUI,UI3,breaking:CITY_NEWS.breaking,Senses});

const stageServices={C3,Claims,StoryKit,TideStory,UI3,StoryRoutes,BAYRAIL};
const PressConference=createPressConference({...stageServices,CITYGAME,R3,TideBoard,WorldManager});
StoryKit.register(PressConference,{kinds:['pressConference'],priority:5,marker:false});

const OpeningScene=createOpeningScene({
  ...stageServices,CITYGAME,R3,WorldManager,npcMakeCrowd,startArcade:runner=>Chapter2Arcade.startFromEastPlaza(runner)
});
StoryKit.register(OpeningScene,{kinds:['openingBooth', 'openingPlaza'],priority:1,marker:false});

const Chapter2Arcade=createChapter2Arcade({
  ...stageServices,CITYGAME,R3,Stains,ScriptedTraffic,Casebook,EventNPCs,TideWorldSystems,WorldManager,npcMakeCrowd
});
StoryKit.register(Chapter2Arcade,{kinds:['ch2Tea', 'ch2Van', 'ch2Cinema'],priority:2});

const Chapter3CBD=createChapter3CBD({...stageServices,Chapter2Arcade,EventNPCs,TideBoard,npcMakeCrowd});
StoryKit.register(Chapter3CBD,{kinds:['ch3Ribbon', 'ch3Finance', 'ch3Mall', 'ch3Hotel', 'ch3TowerCopy', 'ch3Tower'],priority:3});

const Chapter45MirrorMetro=createChapter45MirrorMetro({...stageServices,EventNPCs,METRO_CATS,CITYGAME,pounce:()=>MUSEUM.pounce()});
StoryKit.register(Chapter45MirrorMetro,{kinds:['ch4Museum', 'ch4Archive', 'ch4Concert'],priority:4});

const Chapter78PortCape=createChapter78PortCape(stageServices);
StoryKit.register(Chapter78PortCape,{kinds:['ch7Crab', 'ch7Cryo', 'ch7Contract', 'ch8Wetland', 'ch8Award', 'ch8Hotpot'],priority:7});

const Chapter910SailFinale=createChapter910SailFinale({...stageServices,Chapter78PortCape});
StoryKit.register(Chapter910SailFinale,{kinds:['ch9Art', 'ch9Tank', 'ch9Broadcast', 'ch9Board'],priority:9});

Object.assign(storyScenes,{
  PressConference, OpeningScene, Chapter2Arcade, Chapter3CBD,
  Chapter45MirrorMetro, Chapter78PortCape, Chapter910SailFinale
});
