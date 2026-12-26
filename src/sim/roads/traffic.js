const StreetCapacity = (() => {
  'use strict';
  const STREET_CARS = 560;
  const HIGHWAY_CARS = 220;
  const MAX_CARS = STREET_CARS + HIGHWAY_CARS;
  const WARM_PED_SLOTS = 58;
  // 远景复用同一套模型，额外槽位只绘制有独立模拟对象的市民。
  const PED_CAPACITY = WARM_PED_SLOTS + 384;
  const MAX_PETS = 14;
  const MAX_BENCH = 48;
  const MAX_STOPS = BUS_PLAN.stops.length;
  const WALK_Y = 0.152;

  return {STREET_CARS, HIGHWAY_CARS, MAX_CARS, WARM_PED_SLOTS, PED_CAPACITY, MAX_PETS, MAX_BENCH, MAX_STOPS, WALK_Y};
})();
