function feedGut(amount){ rat.gut=Math.min(CFG.gutMax,rat.gut+amount); }
function refill(amount){ rat.stamina=Math.min(CFG.staminaMax,rat.stamina+amount); }
function conceal(seconds){ rat.hidden=Math.max(rat.hidden,seconds); }
