/* 老鼠死（车碾 / 爆炸）：一次就结束，不扣血 */
function ratDies(cause){
  if (G.over || G.deathBy) return;
  G.deathBy = cause || 'car';
  G.lives = 0;
  G.flash = 0.4;
  G.shake = 1.7; G.shakeT = 0.3;
  sfx.carHit();
  gameOver(cause || 'car');
  burst(rat.x, rat.y, 22, cause === 'explosion' ? '#ff8a4a' : '#c86a5a', 300);
}
