const TerminalCarousel = (() => {
  'use strict';
  const l=6.22,rad=1.81,len=4*l+2*Math.PI*rad;
  function path(d){
    d=(d%len+len)%len;
    if(d<2*l)return [-l+d,rad,0];
    d-=2*l;
    if(d<Math.PI*rad){const q=d/rad;return [l+rad*Math.sin(q),rad*Math.cos(q),q];}
    d-=Math.PI*rad;
    if(d<2*l)return [l-d,-rad,Math.PI];
    d-=2*l;
    return [-l-rad*Math.sin(d/rad),-rad*Math.cos(d/rad),Math.PI+d/rad];
  }

  return {l, len, path};
})();
