const TideChannel=newsChannel(ChannelPrograms,()=>TideStory.cbdAdBroadcast());
const CITY_NEWS=bulletinDesk(BulletinCopy,{
  channel:TideChannel,
  captured:Capture.active,
  now:performance.now,
  district(x,z){
    if (TIDE_SITE.airfield(x,z)) return '白帆机场';
    return CITY3D.districtAt(x,z)?.name || '潮湾市';
  }
});
