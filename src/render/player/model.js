function playerModel(id,scene){
  const hero=HERO3.get(id)||HERO3.roster[0];
  const model=RIGRAT.create(hero.id,scene);
  model.group.name='player:'+hero.id;
  model.group.userData.hero=hero.id;
  model.group.scale.setScalar(hero.body.scale);
  return model;
}
