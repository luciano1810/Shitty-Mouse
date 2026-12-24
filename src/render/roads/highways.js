function roadHighways(plan,stats,decksKit,signs,supports){
  const {buildBridgeMarkings, buildBridgeRibbon}=decksKit;
  const {addGantrySign, buildInterchangeDetails, nearestDistance, signTexts}=signs;
  const {buildGuardrails, buildHighwayLamps, buildPiers}=supports;
  const {clamp}=CityMath;
  function buildHighways(){
    for (const h of plan.highwayList){
      plan.buildHighwaySamples(h);
      buildBridgeRibbon(h);
      buildBridgeMarkings(h);
      buildGuardrails(h);
      buildPiers(h);
      buildHighwayLamps(h);
      buildInterchangeDetails(h);
      if(h.kind==='deck'){
        const n = signTexts.findIndex(t => t === h.name);
        const idx = n >= 0 ? n : 0;
        const d0 = clamp(24, 0, h.length);
        addGantrySign(h, plan.sampleAt(h, d0), idx, false);
        if (h.length > 120){
          addGantrySign(h, plan.sampleAt(h, h.length * 0.63), idx, false);
        }
        for (const ix of h.inter){
          const d = nearestDistance(h, ix.x, ix.z);
          const label=signTexts.indexOf(ix.label);
          if(label>=0)addGantrySign(h,plan.sampleAt(h,clamp(d-26,6,h.length-8)),label,true);
        }
      }
    }
    stats.bridges = plan.highwayList.length;
  }
  return {buildHighways};
}
