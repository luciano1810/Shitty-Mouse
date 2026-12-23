// 保持区域响应、累计损失、新闻、现场反馈和证据的原有先后关系。
const Claims=(()=>{
  function record(key, kind, {indirect=false,asset,at,source}={}){
    const p = G.pursuit;
    if (!p || !G.running || G.over || !G3.started) return;
    asset=asset?.claimAsset ?? asset;
    const [price,label] = VALUATION3.quote(key,kind,asset,Satire.priceOf);
    const amount = Ledger.charge(p,key,kind,asset,price,label);
    if (!amount) return 0;
    PursuitRegions.record(p,amount,at,indirect,key);
    p.loss += amount;
    CITY_NEWS.claim(key,kind,amount,label,at,Evidence.of(source)||Evidence.active);
    presentClaim(key,kind,amount,at);
    Evidence.record(key,kind,amount,source,at,indirect,asset);
    Ledger.recent(p,amount,label,indirect,Evidence.live()?.[1]||1,G.t,G.livedTime);
    return amount;
  }
  return {record};
})();
