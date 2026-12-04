// Stardrift Survey — discoveries.js
// Every discovery is a real mechanic, not flavour text: each one changes a
// number the expedition runs on, reveals a hidden site, or opens a choice.
// Modifiers are the single place that rewrites the game's numbers.

var SD = SD || {};

SD.DISCOVERIES = {
  P1: { name: 'Slag Vent Map', cn: '熔渣喷口图', text: 'The vents burn a low-pressure corridor through the corona.', effect: 'Corona danger radius 420 → 330. The inner shortcut is open.' },
  P2: { name: 'Shear Spectrum', cn: '高层风切变谱', text: 'The turbulence spectrum lets scan echoes resolve early.', effect: 'Scan 3.5s → 2.4s, scan fuel 3 → 2.' },
  P3: { name: 'Ring Resonance', cn: '环隙共振表', text: 'A near-empty channel threads the ring gaps.', effect: 'Asteroid damage ×0.5. Depot A revealed on the chart.' },
  P4: { name: 'Hollow Beneath Iron', cn: '铁壳下的空腔', text: 'A cavity under the crust belongs to no known civilisation.', effect: 'Hollow Relay anomaly revealed (r4600 @280°).' },
  P5: { name: 'Brine Under Ice', cn: '冰下卤水层', text: 'The brine electrolyses straight into propellant.', effect: 'Refining 4 mineral → 10 fuel becomes 3 → 14. Depot B revealed.' },
  P6: { name: 'Tidal Rhythm', cn: '潮汐裂隙节律', text: 'The rifts open and close on the moon tide — the still windows are predictable.', effect: 'Anchor speed 22 → 30, survey band widens to 1.2R–3.2R. Gravity rings drawn.' },
  P7: { name: 'Deep Vein Map', cn: '深层矿脉图', text: 'The main lode runs along the mantle rift, out to the rim worlds.', effect: 'All survey minerals ×1.5. Cargo hold 72 → 84.' },
  P8: { name: 'Drift Monument', cn: '外缘漂移碑', text: 'The slab charts a comet’s return, and says: follow the tail.', effect: 'Comet orbit and intercept window revealed. Return thrust fuel 2.0 → 1.7.' },
};

// Apply a planet's discovery to the run state. Idempotent.
SD.applyDiscovery = function (state, planetId) {
  if (state.discovered[planetId]) return false;
  state.discovered[planetId] = true;
  var w = state.world;
  if (planetId === 'P3') w.depots[0].revealed = true;
  if (planetId === 'P5') w.depots[1].revealed = true;
  if (planetId === 'P4') w.relay.revealed = true;
  if (planetId === 'P8') w.comet.revealed = true;
  return true;
};

// The live modifier set, derived from discovered planets + anomaly choices.
SD.getModifiers = function (state) {
  var d = state.discovered;
  var C = SD.CONFIG;
  return {
    scanSeconds: d.P2 ? C.SCAN_SECONDS_AFTER_VEIL : C.SCAN_SECONDS,
    scanFuel: d.P2 ? 2 : C.SCAN_FUEL,
    coronaRadius: d.P1 ? C.CORONA_RADIUS_AFTER_CINDER : C.CORONA_RADIUS,
    asteroidDamageScale: d.P3 ? 0.5 : 1,
    anchorSpeed: d.P6 ? 30 : C.ANCHOR_SPEED,
    anchorLo: d.P6 ? 1.2 : C.ANCHOR_MIN_R,
    anchorHi: d.P6 ? 3.2 : C.ANCHOR_MAX_R,
    mineralScale: d.P7 ? 1.5 : 1,
    cargoCap: d.P7 ? 84 : C.CARGO_MAX,
    refineImproved: !!d.P5,
    returnFuelScale: d.P8 ? 0.85 : 1,
    refuelRateScale: state.chains.relayDone ? 1.33 : 1,
    damping: state.cometSlipstream > 0 ? 0.25 : C.DAMPING,
    thrustFuelScale: state.cometSlipstream > 0 ? 0.8 : 1,
    showGravityRings: !!d.P6,
    showCometWindow: !!(d.P8 || state.chains.relayCore),
  };
};

// The relay's either/or choice. Returns the log text for the choice.
SD.relayChoice = function (state, which) {
  var ship = state.ship;
  var w = state.world;
  if (w.relay.choice) return null;
  w.relay.choice = which;
  if (which === 'drain') {
    ship.fuel = Math.min(SD.CONFIG.FUEL_MAX, ship.fuel + 45);
    ship.hull = Math.max(0, ship.hull - 12);
    return 'Reactor drained: +45 fuel, −12 hull. The relay goes dark.';
  }
  ship.cargo.data += 14;
  state.chains.relayCore = true;
  w.depots[1].revealed = true;
  w.comet.revealed = true;
  return 'Nav core downloaded: +14 data. Depot B and the comet window are on the chart.';
};

// The comet's second choice after a successful attach.
SD.cometChoice = function (state, which) {
  var ship = state.ship;
  var w = state.world;
  if (w.comet.choice) return null;
  w.comet.choice = which;
  if (which === 'sample') {
    ship.cargo.data += 10;
    return 'Tail sample cut: +10 data.';
  }
  state.cometSlipstream = 45;
  return 'Riding the slipstream: damping 0.25, thrust fuel ×0.8 for 45s. The comet is hauling you outward — mind the way home.';
};

SD.discoveryCount = function (state) {
  return Object.keys(state.discovered).length;
};
