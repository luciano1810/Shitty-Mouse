const Burrow=burrowMotion({
  get contact(){return CONTACT3;},
  entrances:()=>DistrictPlay.holes(),
  onRail:()=>BAYRAIL.active(),
  busy:()=>G3.catchState()||I3.busy()||CITYUI.isOpen(),
  entered(){
    Comedy.emit('hole',{});
    Casebook.event('hole');
    sfx.click();
  },
  left(){
    if(I3.state()?.kind==='hole')I3.cancel();
  }
});
