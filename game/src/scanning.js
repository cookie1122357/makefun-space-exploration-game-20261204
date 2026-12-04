// Stardrift Survey — scanning.js
// Scan (reveal a body), anchor (hold still in the survey band) and survey
// (the channel that pays out a planet's resources and discovery).
// A scan object is plain state so the HUD and the main loop share it.

var SD = SD || {};

SD.createScanState = function () {
  return {
    target: null,      // body being scanned / surveyed
    kind: null,        // 'scan' | 'survey' | 'anomaly'
    progress: 0,       // 0..1
    seconds: 0,        // channel length
    anchorHold: 0,     // seconds the anchor conditions have held
    anchored: false,
    anchorTarget: null,
  };
};

SD.scanRangeFor = function (body) {
  return Math.max(9 * body.radius, SD.CONFIG.SCAN_RANGE);
};

SD.canScan = function (ship, body, state) {
  var C = SD.CONFIG;
  if (state.scan.kind) return false;
  if (ship.energy < C.SCAN_ENERGY) return false;
  if (ship.fuel < C.SCAN_FUEL) return false;
  return SD.dist(ship.x, ship.y, body.x, body.y) <= SD.scanRangeFor(body);
};

SD.beginScan = function (ship, body, state, mods) {
  var C = SD.CONFIG;
  ship.energy -= C.SCAN_ENERGY;
  ship.fuel -= (mods && mods.scanFuel) || C.SCAN_FUEL;
  state.scan.target = body;
  state.scan.kind = 'scan';
  state.scan.seconds = (mods && mods.scanSeconds) || C.SCAN_SECONDS;
  state.scan.progress = 0;
};

// True when the ship is inside a body's survey band (used for the
// stabiliser damping that helps the ship settle before anchoring).
SD.inSurveyBand = function (ship, body, mods) {
  var C = SD.CONFIG;
  var d = SD.dist(ship.x, ship.y, body.x, body.y);
  var r = d / body.radius;
  var lo = (mods && mods.anchorLo) || C.ANCHOR_MIN_R;
  var hi = (mods && mods.anchorHi) || C.ANCHOR_MAX_R;
  return r >= lo && r <= hi;
};

// Anchor conditions: scanned, in the survey band, slow enough, enough energy.
SD.canAnchor = function (ship, body, mods) {
  var C = SD.CONFIG;
  if (!body.scanned) return { ok: false, why: 'not scanned' };
  var d = SD.dist(ship.x, ship.y, body.x, body.y);
  var r = d / body.radius;
  var lo = (mods && mods.anchorLo) || C.ANCHOR_MIN_R;
  var hi = (mods && mods.anchorHi) || C.ANCHOR_MAX_R;
  var speedCap = (mods && mods.anchorSpeed) || C.ANCHOR_SPEED;
  if (r < lo || r > hi) return { ok: false, why: 'range' };
  var speed = SD.speedOf(ship);
  if (speed > speedCap) return { ok: false, why: 'speed' };
  var nx = (ship.x - body.x) / d, ny = (ship.y - body.y) / d;
  var radial = Math.abs(ship.vx * nx + ship.vy * ny);
  if (radial > C.ANCHOR_RADIAL_SPEED) return { ok: false, why: 'radial' };
  if (ship.energy < C.ANCHOR_ENERGY_MIN) return { ok: false, why: 'energy' };
  return { ok: true, why: '' };
};

// Advance a running scan/survey channel. Returns 'done' when it completes,
// 'active' while running, 'idle' when nothing runs. The caller applies the
// payout on 'done'.
SD.updateChannel = function (ship, state, dt, mods) {
  var s = state.scan;
  if (!s.kind) return 'idle';
  var C = SD.CONFIG;
  if (s.kind === 'survey' || s.kind === 'anomaly') {
    ship.energy = Math.max(0, ship.energy - (C.SURVEY_ENERGY_DRAIN - C.ENERGY_REGEN_IDLE) * dt);
    if (ship.energy <= 0) {
      var broke = { kind: 'broke', target: s.target, progress: s.progress };
      s.kind = null; s.target = null; s.progress = 0;
      return broke;
    }
  }
  s.progress += dt / s.seconds;
  if (s.progress >= 1) {
    var done = { kind: s.kind, target: s.target };
    s.kind = null; s.target = null; s.progress = 0;
    return done;
  }
  return 'active';
};

// Track anchor hold while the ship is near a scanned body. Returns true
// the frame the anchor locks.
SD.updateAnchor = function (ship, body, state, dt, mods) {
  var s = state.scan;
  if (s.anchored && s.anchorTarget === body) return false;
  if (s.kind) return false;
  var check = SD.canAnchor(ship, body, mods);
  if (!check.ok) { s.anchorHold = 0; return false; }
  s.anchorHold += dt;
  if (s.anchorHold >= SD.CONFIG.ANCHOR_HOLD) {
    s.anchored = true;
    s.anchorTarget = body;
    s.anchorHold = 0;
    return true;
  }
  return false;
};

SD.breakAnchor = function (scan) {
  scan.anchored = false;
  scan.anchorTarget = null;
  scan.anchorHold = 0;
};

// Start a survey on an anchored body. Returns false if not anchored.
SD.beginSurvey = function (ship, body, state, kind) {
  var s = state.scan;
  if (!s.anchored || s.anchorTarget !== body) return false;
  s.kind = kind || 'survey';
  s.target = body;
  s.seconds = body.survey || 6;
  s.progress = 0;
  return true;
};

SD.nearestScannable = function (ship, world) {
  var best = null, bestD = Infinity;
  function consider(body) {
    if (body.scanned) return;
    var d = SD.dist(ship.x, ship.y, body.x, body.y);
    if (d <= SD.scanRangeFor(body) && d < bestD) { best = body; bestD = d; }
  }
  world.planets.forEach(consider);
  if (world.relay.revealed) consider(world.relay);
  if (world.comet.revealed) consider(world.comet);
  return best;
};
