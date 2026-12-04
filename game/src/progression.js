// Stardrift Survey — progression.js
// The expedition clock, docking (refuel / sell / repair), the score, and
// the end conditions. The clock only runs while you are away from home.

var SD = SD || {};

SD.createRunState = function (world) {
  return {
    world: world,
    ship: SD.createShip(world),
    scan: SD.createScanState(),
    discovered: {},
    chains: { relayDone: false, relayCore: false, cometDone: false },
    cometSlipstream: 0,
    clock: SD.CONFIG.MISSION_SECONDS,
    homeGraceLeft: SD.CONFIG.HOME_CLOCK_GRACE,
    docked: null,        // body currently docked at, or null
    dockChannel: 0,      // seconds held in dock range before docking opens
    refineChannel: 0,    // seconds held refining
    screen: 'title',     // title | fly | end
    endReason: null,     // 'complete' | 'timeout' | 'hull'
    endAt: 0,
    log: [],
    surveyedCount: 0,
    points: 0,
    started: false,
    dockedTime: 0,
  };
};

SD.logEntry = function (state, title, text, kind) {
  state.log.unshift({
    t: Math.max(0, SD.CONFIG.MISSION_SECONDS - state.clock),
    title: title, text: text, kind: kind || 'info',
  });
  if (state.log.length > 40) state.log.length = 40;
};

// Tick the clock and timed buffs. Returns 'timeout' when the window closes.
SD.tickClock = function (state, dt) {
  if (state.cometSlipstream > 0) state.cometSlipstream = Math.max(0, state.cometSlipstream - dt);
  if (!state.started || state.screen === 'end') return null;
  if (state.docked && state.docked.id === 'HOME' && state.homeGraceLeft > 0) {
    var used = Math.min(dt, state.homeGraceLeft);
    state.homeGraceLeft -= used;
    return null;
  }
  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    return 'timeout';
  }
  return null;
};

// Docking: hold still in range for the channel, then the dock opens and
// refuel/repair run while you stay. Returns a status string for the HUD.
SD.updateDock = function (state, dt) {
  var ship = state.ship;
  var w = state.world;
  var C = SD.CONFIG;
  var mods = SD.getModifiers(state);

  function near(body) {
    return SD.dist(ship.x, ship.y, body.x, body.y) <= body.radius + C.DOCK_RANGE
      && SD.speedOf(ship) <= C.DOCK_SPEED;
  }
  var candidates = [w.home].concat(w.depots.filter(function (d) { return d.revealed; }));
  var target = null;
  for (var i = 0; i < candidates.length; i++) {
    if (near(candidates[i])) { target = candidates[i]; break; }
  }
  if (!target) {
    state.dockChannel = 0;
    if (state.docked) { state.docked = null; }
    return 'none';
  }
  if (state.docked !== target) {
    state.dockChannel += dt;
    if (state.dockChannel < C.DOCK_SECONDS) return 'channel';
    state.docked = target;
    state.dockChannel = 0;
    return 'opened';
  }
  // Docked: refuel, repair, sell on entry (sell happens once, in main.js).
  var isHome = target.id === 'HOME';
  var rate = (isHome ? C.REFUEL_RATE_HOME : C.REFUEL_RATE_DEPOT) * mods.refuelRateScale;
  var price = isHome ? C.FUEL_PRICE_HOME : C.FUEL_PRICE_DEPOT;
  var want = Math.min(rate * dt, C.FUEL_MAX - ship.fuel);
  var afford = Math.min(want, ship.credits / price);
  ship.fuel += afford;
  ship.credits -= afford * price;
  var repairRate = isHome ? C.REPAIR_RATE_HOME : C.REPAIR_RATE_DEPOT;
  var repairPrice = isHome ? C.REPAIR_PRICE_HOME : C.REPAIR_PRICE_DEPOT;
  var heal = Math.min(repairRate * dt, C.HULL_MAX - ship.hull);
  var healAfford = Math.min(heal, ship.credits / repairPrice);
  ship.hull += healAfford;
  ship.credits -= healAfford * repairPrice;
  // Keep credits to the cent: refuel/repair deduct floats every frame,
  // and a 59.999… balance must not read as 59 in the HUD.
  ship.credits = Math.round(ship.credits * 100) / 100;
  state.dockedTime += dt;
  return 'docked';
};

SD.computeScore = function (state) {
  var C = SD.CONFIG;
  var score = state.points
    + C.SCORE_PER_DISCOVERY * SD.discoveryCount(state)
    + C.SCORE_PER_CHAIN * ((state.chains.relayDone ? 1 : 0) + (state.chains.cometDone ? 1 : 0))
    + Math.floor(state.ship.soldTotal / 2)
    + C.SCORE_PER_CLOCK_LEFT * Math.max(0, Math.floor(state.clock))
    + C.SCORE_PER_HULL_LEFT * Math.floor(state.ship.hull);
  if (state.endReason === 'complete') score += C.SCORE_COMPLETE_BONUS;
  if (state.endReason === 'hull') score = Math.floor(score * C.HULL_ZERO_PENALTY);
  return score;
};

SD.isComplete = function (state) {
  return state.surveyedCount >= 8 && state.docked && state.docked.id === 'HOME';
};

SD.evaluateEnd = function (state) {
  if (state.endReason) return state.endReason;
  if (state.ship.hull <= 0) return 'hull';
  // Complete beats the clock on the same frame: docking home on the
  // last second still counts as making it home.
  if (SD.isComplete(state)) return 'complete';
  if (state.clock <= 0) return 'timeout';
  return null;
};
