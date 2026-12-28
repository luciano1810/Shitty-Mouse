// 物理与表现共用天气参数。fogAmt 控制低空雾，fogDensity 控制远景能见度和灯光。
const WeatherProfiles = {
  clear: {
    intensity: 0.12, temp: 18,
    windSpeed: 2.2, windAng: 0.45,
    wetness: 0.04, snow: 0, rain: 0, ash: 0,
    fogAmt: 0.03, fogDensity: 0.009, sky: 0x9fb0cc, fogColor: 0x0b101c,
    fireSpread: 1.00, ignite: 1.00, extinguish: 0.00, grip: 1.00,
    cloud: 0.08, lightning: false
  },
  rain: {
    intensity: 0.72, temp: 12,
    windSpeed: 7.0, windAng: 2.20,
    wetness: 0.78, snow: 0, rain: 0.80, ash: 0,
    fogAmt: 0.22, fogDensity: 0.022, sky: 0x101724, fogColor: 0x11161f,
    fireSpread: 0.35, ignite: 0.32, extinguish: 0.12, grip: 0.90,
    cloud: 0.58, lightning: false
  },
  storm: {
    intensity: 1.00, temp: 9,
    windSpeed: 15.0, windAng: 2.50,
    wetness: 1.00, snow: 0, rain: 1.00, ash: 0,
    fogAmt: 0.35, fogDensity: 0.032, sky: 0x070b13, fogColor: 0x0a0e16,
    fireSpread: 0.22, ignite: 0.18, extinguish: 0.24, grip: 0.86,
    cloud: 1.00, lightning: true
  },
  fog: {
    intensity: 0.85, temp: 7,
    windSpeed: 1.2, windAng: 0.10,
    wetness: 0.62, snow: 0, rain: 0, ash: 0,
    fogAmt: 1.00, fogDensity: 0.065, sky: 0x4a5058, fogColor: 0x424a54,
    fireSpread: 0.65, ignite: 0.78, extinguish: 0.03, grip: 0.95,
    cloud: 0.45, lightning: false
  },
  snow: {
    intensity: 0.92, temp: -3,
    windSpeed: 4.5, windAng: 3.60,
    wetness: 0.72, snow: 1, rain: 0, ash: 0,
    fogAmt: 0.38, fogDensity: 0.0135, sky: 0x2e3a4a, fogColor: 0x2a3442,
    fireSpread: 0.12, ignite: 0.08, extinguish: 0.34, grip: 0.30,
    cloud: 0.82, lightning: false
  },
  ash: {
    intensity: 0.95, temp: 29,
    windSpeed: 17.0, windAng: 2.95,
    wetness: 0.02, snow: 0, rain: 0, ash: 1,
    fogAmt: 0.48, fogDensity: 0.060, sky: 0x7a3a24, fogColor: 0x3a2418,
    fireSpread: 1.90, ignite: 1.25, extinguish: 0.00, grip: 0.92,
    cloud: 0.90, lightning: false
  },
  gale: {
    intensity: 0.90, temp: 15,
    windSpeed: 22.0, windAng: 0.35,
    wetness: 0.06, snow: 0, rain: 0, ash: 0,
    fogAmt: 0.30, fogDensity: 0.016, sky: 0x131b28, fogColor: 0x10151d,
    fireSpread: 1.75, ignite: 1.08, extinguish: 0.00, grip: 0.85,
    cloud: 0.70, lightning: false
  }
};
