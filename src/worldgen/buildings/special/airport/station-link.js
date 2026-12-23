// The departure hall wall is the back of platform 1. Local x follows the
// train, +z crosses the platform towards T1. Both floors end at the same seam.
const TerminalLink={
  half:1.5,clear:1.4,apron:7.28,
  locate(axis){
    const t=TIDE_SITE.terminal;
    const [start,centre]=TIDE_SITE.local(axis.x,axis.z),end=t.stationOffset;
    const angle=-Math.atan2(axis.dz,axis.dx),readerU=1.884,readerV=end-.646,lintel=end-.338;
    return {start,centre,end,angle,readerU,readerV,lintel};
  }
};
