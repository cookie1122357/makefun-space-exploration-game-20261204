// Stardrift Survey — ship.js
// The ship's state and its resource ledger: fuel, hull, energy, cargo
// and credits. One place owns every mutation so the HUD never disagrees
// with the simulation.

var SD = SD || {};

SD.createShip = function (world) {
  var C = SD.CONFIG;
  var home = world.home;
  return {
    x: home.x + home.radius + 90,
    y: home.y,
    vx: 0, vy: 0,
    facing: 0,
    fuel: C.FUEL_MAX,
    hull: C.HULL_MAX,
    energy: C.ENERGY_MAX,
    cargo: { mineral: 0, data: 0, relic: 0 },
    credits: C.CREDITS_START,
    soldTotal: 0,
    refined: 0,
    rescueUsed: false,
  };
};

SD.cargoVolume = function (ship) {
  var C = SD.CONFIG;
  return ship.cargo.mineral * C.VOL_MINERAL
    + ship.cargo.data * C.VOL_DATA
    + ship.cargo.relic * C.VOL_RELIC;
};

SD.cargoSpaceLeft = function (ship, mods) {
  var cap = (mods && mods.cargoCap) || SD.CONFIG.CARGO_MAX;
  return cap - SD.cargoVolume(ship);
};

// Add cargo, capped by free volume. Returns what actually fit.
SD.addCargo = function (ship, kind, amount, mods) {
  var C = SD.CONFIG;
  var vol = kind === 'mineral' ? C.VOL_MINERAL : (kind === 'data' ? C.VOL_DATA : C.VOL_RELIC);
  var free = SD.cargoSpaceLeft(ship, mods);
  var fit = Math.max(0, Math.min(amount, Math.floor(free / vol)));
  ship.cargo[kind] += fit;
  return fit;
};

SD.cargoValue = function (ship, rate) {
  var C = SD.CONFIG;
  var r = rate == null ? 1 : rate;
  return Math.floor((ship.cargo.mineral * C.PRICE_MINERAL
    + ship.cargo.data * C.PRICE_DATA
    + ship.cargo.relic * C.PRICE_RELIC) * r);
};

SD.sellCargo = function (ship, rate) {
  var value = SD.cargoValue(ship, rate);
  ship.credits += value;
  ship.soldTotal += value;
  ship.cargo = { mineral: 0, data: 0, relic: 0 };
  return value;
};

// Emergency refining: turn minerals into fuel anywhere, with a channel.
// Returns {ok, minerals, fuel} — the caller drives the channel timer.
SD.refineCost = function (mods) {
  var after = mods && mods.refineImproved;
  return {
    minerals: after ? SD.CONFIG.REFINE_MINERALS_AFTER_BRINE : SD.CONFIG.REFINE_MINERALS,
    fuel: after ? SD.CONFIG.REFINE_FUEL_AFTER_BRINE : SD.CONFIG.REFINE_FUEL,
    seconds: SD.CONFIG.REFINE_SECONDS,
  };
};

SD.regenEnergy = function (ship, dt, thrusting) {
  var C = SD.CONFIG;
  var rate = thrusting ? C.ENERGY_REGEN_THRUST : C.ENERGY_REGEN_IDLE;
  ship.energy = Math.min(C.ENERGY_MAX, ship.energy + rate * dt);
};
