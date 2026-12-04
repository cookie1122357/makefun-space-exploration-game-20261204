// Stardrift Survey — shots.js
// Staged screenshot scenes for the dossier. Each one drives the real game
// into a chosen moment — same code, same HUD, no mock pixels — then the
// page renders a single frame (?shot=cover|chart|scan|complete&seed=N).
//
// cover    — mid-flight burn past ringed Halcyon, 3 surveyed, log filling up
// chart    — zoomed-out star chart: orbits, depots revealed, 5 surveyed
// scan     — anchored at Veil, survey channel at 55%, scan ring live
// complete — expedition-complete end card with the score breakdown

var SD = SD || {};

SD.stageShot = function (name, seed) {
  var g = SD.game;
  if (!g) return;
  var state = g.state;
  var world = g.world;
  var ship = state.ship;
  var C = SD.CONFIG;

  function markSurveyed(id, withDiscovery) {
    var p = world.planets.find(function (x) { return x.id === id; });
    if (!p) return;
    p.scanned = true;
    p.surveyed = true;
    p.surveyProgress = 1;
    if (withDiscovery !== false) {
      state.discovered[id] = true;
      if (id === 'P3') world.depots[0].revealed = true;
      if (id === 'P5') world.depots[1].revealed = true;
      if (id === 'P4') world.relay.revealed = true;
      if (id === 'P8') world.comet.revealed = true;
    }
  }
  function markScanned(id) {
    var p = world.planets.find(function (x) { return x.id === id; });
    if (p) p.scanned = true;
  }
  function logAt(t, title, text, kind) {
    state.log.unshift({ t: t, title: title, text: text, kind: kind || 'info' });
  }

  state.screen = 'fly';
  state.started = true;
  state.log = [];

  if (name === 'cover') {
    markSurveyed('P1');
    markSurveyed('P2');
    markSurveyed('P3');
    markScanned('P4');
    state.surveyedCount = 3;
    state.points = 240;
    state.clock = 248;
    ship.fuel = 62; ship.hull = 88; ship.energy = 74;
    ship.cargo = { mineral: 14, data: 9, relic: 0 };
    ship.credits = 132;
    var p3 = world.planets[2];
    ship.x = p3.x - 300; ship.y = p3.y + 190;
    ship.vx = 120; ship.vy = -70;
    ship.facing = Math.atan2(-70, 120);
    state.shotThrust = true;
    g.camera.x = ship.x; g.camera.y = ship.y;
    g.camera.zoom = 0.72;
    logAt(96, 'Shear Spectrum · 高层风切变谱', 'Scan 3.5s → 2.4s, scan fuel 3 → 2.', 'discovery');
    logAt(71, 'Surveyed Veil', '+80 pts · +3 mineral · +5 data', 'info');
    logAt(44, 'Ring Resonance · 环隙共振表', 'Asteroid damage ×0.5. Depot A revealed on the chart.', 'discovery');
    logAt(20, 'Surveyed Halcyon', '+100 pts · +6 mineral · +4 data', 'info');
    logAt(8, 'Docked — Home Station', 'Sold cargo for 96 cr.', 'info');
    SD.spawnParticles(g.fx, ship.x - 20, ship.y + 8, 10, { speed: 50, color: '#ffb52e', life: 0.5 });
  } else if (name === 'chart') {
    markSurveyed('P1'); markSurveyed('P2'); markSurveyed('P3');
    markSurveyed('P4'); markSurveyed('P5');
    markScanned('P6');
    state.surveyedCount = 5;
    state.points = 610;
    state.clock = 150;
    ship.fuel = 48; ship.hull = 76; ship.energy = 58;
    ship.cargo = { mineral: 22, data: 16, relic: 1 };
    ship.credits = 214;
    ship.x = world.home.x + 200; ship.y = world.home.y - 100;
    ship.vx = 40; ship.vy = 20;
    ship.facing = 0.4;
    g.camera.x = 0; g.camera.y = 0;
    g.camera.zoom = 0.085;
    logAt(150, 'Brine Under Ice · 冰下卤水层', 'Refining 3 mineral → 14 fuel. Depot B revealed.', 'discovery');
    logAt(120, 'Surveyed Brine', '+150 pts · +8 mineral · +6 data', 'info');
    logAt(88, 'Hollow Beneath Iron · 铁壳下的空腔', 'Hollow Relay anomaly revealed (r4600 @280°).', 'discovery');
    logAt(60, 'Docked — Depot A', 'Sold cargo for 141 cr. Refuelling 18/s.', 'info');
  } else if (name === 'scan') {
    markSurveyed('P1');
    markScanned('P2');
    state.surveyedCount = 1;
    state.points = 60;
    state.clock = 301;
    ship.fuel = 81; ship.hull = 100; ship.energy = 61;
    ship.cargo = { mineral: 5, data: 2, relic: 0 };
    ship.credits = 60;
    var p2 = world.planets[1];
    var d = p2.radius * 2.0;
    ship.x = p2.x + d; ship.y = p2.y;
    ship.vx = 4; ship.vy = -3;
    ship.facing = Math.atan2(p2.y - ship.y, p2.x - ship.x);
    state.scan.anchored = true;
    state.scan.anchorTarget = p2;
    state.scan.kind = 'survey';
    state.scan.target = p2;
    state.scan.seconds = p2.survey;
    state.scan.progress = 0.55;
    g.camera.x = ship.x; g.camera.y = ship.y;
    g.camera.zoom = 0.6;
    logAt(42, 'Slag Vent Map · 熔渣喷口图', 'Corona danger radius 420 → 330.', 'discovery');
    logAt(30, 'Surveyed Cinder', '+60 pts · +6 mineral · +2 data', 'info');
    logAt(12, 'Scanned Veil', 'Survey 6s · worth 80 pts', 'info');
    logAt(5, 'Anchored — Veil', 'Survey channel open. Hold still.', 'info');
    SD.spawnParticles(g.fx, p2.x, p2.y - p2.radius, 14, { speed: 40, color: '#7ddca0', life: 0.9 });
  } else if (name === 'complete') {
    world.planets.forEach(function (p) { markSurveyed(p.id); });
    world.comet.revealed = true;
    state.surveyedCount = 8;
    state.points = 1130;
    state.clock = 54;
    ship.fuel = 34; ship.hull = 82; ship.energy = 90;
    ship.cargo = { mineral: 0, data: 0, relic: 0 };
    ship.credits = 486;
    ship.soldTotal = 512;
    state.chains.relayDone = true;
    state.chains.cometDone = true;
    state.screen = 'end';
    state.endReason = 'complete';
    ship.x = world.home.x + 150; ship.y = world.home.y;
    g.camera.x = ship.x; g.camera.y = ship.y;
    logAt(300, 'Drift Monument · 外缘漂移碑', 'Comet orbit and intercept window revealed.', 'discovery');
    logAt(240, 'Wanderer ridden', 'Ice core tapped: +1 relic · +6 data · +25 fuel.', 'discovery');
    logAt(180, 'Hollow Relay mapped', 'Nav core downloaded: +14 data.', 'discovery');
    logAt(60, 'Surveyed Farscribe', '+240 pts · +7 mineral · +10 data · +2 relic', 'info');
    logAt(12, 'Docked — Home Station', 'Sold cargo for 188 cr.', 'info');
    logAt(2, 'Expedition complete', 'Final score ' + SD.computeScore(state) + '.', 'discovery');
  }
};
