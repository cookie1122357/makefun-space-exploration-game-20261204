// Stardrift Survey — main.js
// Boot, the screen state machine (title / fly / end), the fixed-step
// main loop, the camera, and the glue between scan / survey / dock /
// score. The only file that touches every other file.

var SD = SD || {};

SD.boot = function (opts) {
  opts = opts || {};
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var W = 1280, H = 720;
  canvas.width = W;
  canvas.height = H;

  var seed = opts.seed || 20261204;
  var world = SD.generateSystem(seed);
  var state = SD.createRunState(world);
  var fx = SD.createFx();
  var input = SD.createInput(canvas);
  var starfield = SD.makeStarfield(seed);
  var camera = { x: world.home.x, y: world.home.y, zoom: SD.CONFIG.CAMERA_ZOOM, w: W, h: H };
  var paused = false;
  var muted = false;
  var audio = null;
  var navMarker = null;
  var soldAtDock = null;
  var rng = SD.makeRng(seed ^ 0x9e37);

  function beep(freq, dur, type, vol) {
    if (muted) return;
    try {
      if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      var o = audio.createOscillator();
      var g = audio.createGain();
      o.type = type || 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(vol || 0.08, audio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
      o.connect(g); g.connect(audio.destination);
      o.start(); o.stop(audio.currentTime + dur);
    } catch (e) { /* audio is garnish, never a failure */ }
  }

  function log(title, text, kind) { SD.logEntry(state, title, text, kind); }

  // --- survey payout: a body finishes its channel ---
  function finishSurveyBody(body, kind) {
    // Guard: a channel that completes twice must not pay twice.
    if (body.surveyed) return;
    var mods = SD.getModifiers(state);
    var ship = state.ship;
    // Planets carry points; the relay and the comet take their own branches.
    if (body.points != null) {
      body.surveyed = true;
      body.surveyProgress = 1;
      state.surveyedCount++;
      state.points += body.points;
      var mineral = Math.round(rng.int(body.mineral[0], body.mineral[1]) * mods.mineralScale);
      var data = rng.int(body.data[0], body.data[1]);
      var gotM = SD.addCargo(ship, 'mineral', mineral, mods);
      var gotD = SD.addCargo(ship, 'data', data, mods);
      var gotR = body.relic ? SD.addCargo(ship, 'relic', body.relic, mods) : 0;
      var disc = SD.DISCOVERIES[body.id];
      SD.applyDiscovery(state, body.id);
      body.discovered = true;
      log(disc.name + ' · ' + disc.cn, disc.text + ' ' + disc.effect, 'discovery');
      log('Surveyed ' + body.name, '+' + body.points + ' pts · +' + gotM + ' mineral · +' + gotD + ' data' + (gotR ? ' · +' + gotR + ' relic' : ''), 'info');
      SD.spawnParticles(fx, body.x, body.y, 40, { speed: 120, color: '#7ddca0', life: 1.1 });
      beep(660, 0.25, 'sine', 0.1);
      setTimeout(function () { beep(880, 0.3, 'sine', 0.08); }, 120);
    } else if (body.id === 'RELAY') {
      body.surveyed = true;
      state.chains.relayDone = true;
      SD.addCargo(ship, 'relic', 2, mods);
      SD.addCargo(ship, 'data', 8, mods);
      log('Hollow Relay mapped', 'Two crew sections still powered. +2 relic · +8 data. The reactor or the nav core — choose one.', 'discovery');
      state.pendingChoice = { kind: 'relay', title: 'HOLLOW RELAY — choose one', options: [
        { key: '1', label: 'Drain the reactor', desc: '+45 fuel now, −12 hull' },
        { key: '2', label: 'Download the nav core', desc: '+14 data, reveals Depot B + comet window' },
      ]};
      beep(520, 0.3, 'triangle', 0.1);
    } else if (body.id === 'COMET') {
      body.surveyed = true;
      state.chains.cometDone = true;
      SD.addCargo(ship, 'relic', 1, mods);
      SD.addCargo(ship, 'data', 6, mods);
      ship.fuel = Math.min(SD.CONFIG.FUEL_MAX, ship.fuel + 25);
      log('Wanderer ridden', 'Ice core tapped: +1 relic · +6 data · +25 fuel from the melt.', 'discovery');
      state.pendingChoice = { kind: 'comet', title: 'WANDERER — one more move', options: [
        { key: '1', label: 'Cut a tail sample', desc: '+10 data, 5s more riding' },
        { key: '2', label: 'Ride the slipstream', desc: '45s of low damping + cheap thrust — but it hauls you outward' },
      ]};
      beep(740, 0.3, 'sine', 0.1);
    }
  }

  function nearestSurveyBody() {
    var ship = state.ship;
    var best = null, bestD = Infinity;
    state.world.planets.forEach(function (p) {
      if (!p.scanned || p.surveyed) return;
      var d = SD.dist(ship.x, ship.y, p.x, p.y);
      if (d < bestD) { best = p; bestD = d; }
    });
    if (state.world.relay.revealed && !state.world.relay.surveyed && state.world.relay.scanned) {
      var d = SD.dist(ship.x, ship.y, state.world.relay.x, state.world.relay.y);
      if (d < bestD) { best = state.world.relay; bestD = d; }
    }
    return best;
  }

  function update(dt) {
    var ship = state.ship;
    var world = state.world;
    var mods = SD.getModifiers(state);

    world.time += dt;
    SD.placeBodies(world, dt);

    var intent = SD.readIntent(input, camera);
    if (intent.pause) paused = !paused;
    if (intent.mute) muted = !muted;
    if (paused) return;

    // Title screen: any click launches.
    if (state.screen === 'title') {
      if (intent.click) {
        state.screen = 'fly';
        state.started = true;
        log('Expedition launched', 'Six minutes on the clock. Survey 8 planets, make it home.', 'info');
        beep(440, 0.2, 'sine', 0.08);
      }
      return;
    }
    if (state.screen === 'end') {
      if (input.keys.r) {
        var fresh = SD.createRunState(SD.generateSystem(seed));
        state.world = fresh.world; state.ship = fresh.ship; state.scan = fresh.scan;
        state.discovered = fresh.discovered; state.chains = fresh.chains;
        state.clock = fresh.clock; state.log = fresh.log;
        state.surveyedCount = 0; state.points = 0; state.screen = 'fly';
        state.endReason = null; state.started = true; state.pendingChoice = null;
        state.homeGraceLeft = SD.CONFIG.HOME_CLOCK_GRACE;
        // Everything the old run could have left dirty: a docked flag
        // pointing at the old world would strand the new run's first
        // docking and its one-sale-per-dock rule.
        state.docked = null; state.dockChannel = 0; state.refineChannel = 0;
        state.cometSlipstream = 0; state.dockedTime = 0; state.endAt = 0;
        soldAtDock = null; navMarker = null; paused = false;
        camera.x = state.world.home.x; camera.y = state.world.home.y;
        log('Expedition launched', 'Six minutes on the clock. Survey 8 planets, make it home.', 'info');
      }
      return;
    }

    // Pending either/or choice: 1 or 2 resolves it.
    if (state.pendingChoice) {
      var pc = state.pendingChoice;
      var pick = input.keys['1'] ? '1' : (input.keys['2'] ? '2' : null);
      if (pick) {
        var text = pc.kind === 'relay'
          ? SD.relayChoice(state, pick === '1' ? 'drain' : 'core')
          : SD.cometChoice(state, pick === '1' ? 'sample' : 'slipstream');
        if (text) log(pc.kind === 'relay' ? 'Relay choice' : 'Comet choice', text, 'info');
        state.pendingChoice = null;
        beep(600, 0.2, 'triangle', 0.08);
      }
    }

    // Aim + thrust.
    var aim = Math.atan2(intent.aimY - ship.y, intent.aimX - ship.x);
    ship.facing = SD.turnToward(ship.facing, aim, dt);
    var thrusting = intent.thrust > 0 && ship.fuel > 0;
    var surveyBodyEarly = nearestSurveyBody();
    if (thrusting && state.scan.anchored) SD.breakAnchor(state.scan);
    if (thrusting && state.scan.kind === 'survey') {
      // Shoving off mid-survey keeps the progress already banked.
      var tgt = state.scan.target;
      if (tgt) tgt.surveyProgress = state.scan.progress;
      state.scan.kind = null; state.scan.target = null;
    }
    var burn = SD.stepMotion(ship, intent, dt, world, {
      thrustScale: 1,
      damping: mods.damping,
      speedCap: SD.CONFIG.SOFT_CAP,
      settling: surveyBodyEarly && SD.inSurveyBand(ship, surveyBodyEarly, mods) && SD.speedOf(ship) < 35,
    }, state.scan.anchored);
    if (burn > 0) {
      // P8 discovery (return burn ×0.85) and the comet slipstream
      // (thrust fuel ×0.8) both refund part of the burn just spent.
      var keep = mods.returnFuelScale * mods.thrustFuelScale;
      if (keep < 1) ship.fuel = Math.min(SD.CONFIG.FUEL_MAX, ship.fuel + burn * (1 - keep));
    }
    if (thrusting) {
      SD.spawnParticles(fx, ship.x - Math.cos(ship.facing) * 14, ship.y - Math.sin(ship.facing) * 14,
        2, { speed: 40, vx: -ship.vx * 0.2, vy: -ship.vy * 0.2, color: '#ffb52e', life: 0.4, size: 2.5 });
    }
    SD.regenEnergy(ship, dt, thrusting);

    // Collisions. The modifiers must be passed along: P1's discovery
    // shrinks the corona and P3's halves asteroid damage, and both live
    // in mods — passing the bare state would leave them dead.
    var events = SD.resolveCollisions(ship, world, dt, { mods: mods });
    events.forEach(function (ev) {
      if (ev.type === 'impact' && ev.dmg >= 5) {
        SD.addShake(fx, Math.min(10, ev.dmg * 0.3));
        SD.spawnParticles(fx, ev.x, ev.y, 16, { speed: 140, color: '#ff8a5a', life: 0.7 });
        log('Impact — ' + (ev.body.name || 'rock'), 'Hull −' + Math.floor(ev.dmg), 'danger');
        beep(140, 0.25, 'sawtooth', 0.09);
      } else if (ev.type === 'corona') {
        SD.spawnParticles(fx, ev.x, ev.y, 2, { speed: 60, color: '#ff5a3c', life: 0.5 });
      } else if (ev.type === 'shatter') {
        var got = SD.addCargo(ship, 'mineral', ev.mineral, mods);
        log('Asteroid shattered', 'Picked up +' + got + ' mineral from the debris.', 'info');
        SD.spawnParticles(fx, ev.x, ev.y, 24, { speed: 110, color: '#c9a86a', life: 0.9 });
        beep(220, 0.15, 'square', 0.06);
      }
    });

    // Scan: E scans the nearest unscanned body in range.
    if (intent.scan && !state.scan.kind) {
      var target = SD.nearestScannable(ship, world);
      if (target) {
        SD.beginScan(ship, target, state, mods);
        beep(980, 0.12, 'sine', 0.06);
      }
    }
    // Channel progress (scan / survey / anomaly). updateChannel returns
    // the completion payload {kind, target} (or {kind:'broke', ...}).
    var ch = SD.updateChannel(ship, state, dt, mods);
    if (ch && typeof ch === 'object') {
      if (ch.kind === 'scan') {
        ch.target.scanned = true;
        var info = ch.target.survey
          ? 'Survey ' + ch.target.survey + 's · worth ' + ch.target.points + ' pts'
          : 'Anomaly mapped — approach and hold still to survey it';
        log('Scanned ' + ch.target.name, info, 'info');
        beep(880, 0.18, 'sine', 0.08);
      } else if (ch.kind === 'survey' || ch.kind === 'anomaly') {
        finishSurveyBody(ch.target, ch.kind);
        SD.breakAnchor(state.scan);
      } else if (ch.kind === 'broke') {
        if (ch.target) ch.target.surveyProgress = ch.progress;
        SD.breakAnchor(state.scan);
        log('Survey interrupted', 'Energy ran dry — progress kept, recharge and resume.', 'danger');
      }
    }

    // Anchor + auto-survey.
    var surveyBody = surveyBodyEarly;
    if (surveyBody && !state.scan.kind) {
      if (SD.updateAnchor(ship, surveyBody, state, dt, mods)) {
        log('Anchored — ' + surveyBody.name, 'Survey channel open. Hold still.', 'info');
        surveyBody.surveyProgress = surveyBody.surveyProgress || 0;
        state.scan.kind = 'survey';
        state.scan.target = surveyBody;
        state.scan.seconds = surveyBody.survey || 6;
        state.scan.progress = surveyBody.surveyProgress;
      }
    }
    // Comet attach: revealed + scanned + slow relative approach.
    // Guarded three ways: enough energy to hold the 6s channel, the
    // channel is not already running on the comet (a restart would wipe
    // its progress), and a broken attach resumes from the banked progress.
    var comet = world.comet;
    if (comet.revealed && comet.scanned && !comet.surveyed && !state.scan.kind && !state.pendingChoice
      && ship.energy >= SD.CONFIG.ANCHOR_ENERGY_MIN) {
      var rel = Math.hypot(ship.vx - comet.vx, ship.vy - comet.vy);
      var cd = SD.dist(ship.x, ship.y, comet.x, comet.y);
      if (rel <= SD.CONFIG.COMET_ATTACH_SPEED && cd <= SD.CONFIG.COMET_ATTACH_RANGE) {
        state.scan.kind = 'anomaly';
        state.scan.target = comet;
        state.scan.seconds = 6;
        state.scan.progress = comet.surveyProgress || 0;
        if (!comet.surveyProgress) log('Riding the Wanderer', 'Hold the match for 6s — the ice is worth it.', 'info');
      }
    }
    // Relay beacon: drift within 900u and the relay hails you.
    if (world.relay.revealed && !world.relay.beaconHeard && SD.dist(ship.x, ship.y, world.relay.x, world.relay.y) < 900) {
      world.relay.beaconHeard = true;
      log('Broken beacon — Hollow Relay', 'Three sections, one still powered. Something is broadcasting from r4600.', 'info');
      beep(700, 0.4, 'sine', 0.07);
    }

    // Docking.
    var dockStatus = SD.updateDock(state, dt);
    if (dockStatus === 'opened') {
      var rate = state.docked.id === 'HOME' ? 1 : SD.CONFIG.SELL_RATE_DEPOT;
      if (soldAtDock !== state.docked) {
        var value = SD.sellCargo(ship, rate);
        soldAtDock = state.docked;
        log('Docked — ' + state.docked.name, value > 0 ? 'Sold cargo for ' + value + ' cr.' : 'Cargo hold empty. Refuelling and repairs running.', 'info');
        beep(520, 0.2, 'sine', 0.08);
      }
    }
    if (!state.docked) soldAtDock = null;

    // Refining: hold R, 3s channel, minerals become fuel.
    var cost = SD.refineCost(mods);
    if (intent.refine && ship.cargo.mineral >= cost.minerals && ship.fuel < SD.CONFIG.FUEL_MAX && !state.scan.kind) {
      state.refineChannel += dt;
      if (state.refineChannel >= cost.seconds) {
        ship.cargo.mineral -= cost.minerals;
        ship.fuel = Math.min(SD.CONFIG.FUEL_MAX, ship.fuel + cost.fuel);
        ship.refined++;
        state.refineChannel = 0;
        log('Refined fuel', '−' + cost.minerals + ' mineral → +' + cost.fuel + ' fuel.', 'info');
        beep(600, 0.2, 'triangle', 0.07);
      }
    } else if (intent.refine && ship.fuel <= 0 && ship.cargo.mineral < cost.minerals && !ship.rescueUsed) {
      // Drift rescue: one-time, costs a minute of clock.
      ship.rescueUsed = true;
      state.clock = Math.max(0, state.clock - SD.CONFIG.RESCUE_CLOCK_COST);
      ship.fuel = SD.CONFIG.RESCUE_FUEL;
      log('Drift rescue', 'Emergency beacon answered: +20 fuel for −60s of clock. Once only.', 'danger');
    } else {
      state.refineChannel = 0;
    }

    // Nav marker: click on empty space (not on the log panel).
    if (intent.click) {
      var lp = state.logPanel;
      var onLog = lp && intent.click.x >= lp.x && intent.click.x <= lp.x + lp.w
        && intent.click.y >= lp.y && intent.click.y <= lp.y + lp.h;
      if (onLog) {
        // Click a log entry: swing the camera to it (entries carry coords).
        // (Log entries store no coords in v1; the click just flashes the panel.)
      } else {
        var wp = SD.screenToWorld(camera, intent.click.x, intent.click.y);
        navMarker = { x: wp.x, y: wp.y };
      }
    }

    // Clock + end conditions.
    var timeout = SD.tickClock(state, dt);
    var end = SD.evaluateEnd(state);
    if (timeout === 'timeout' && !end) end = 'timeout';
    if (end) {
      state.endReason = end;
      state.screen = 'end';
      state.endAt = world.time;
      log(end === 'complete' ? 'Expedition complete' : (end === 'timeout' ? 'Window closed' : 'Ship lost'),
        'Final score ' + SD.computeScore(state) + '.', end === 'complete' ? 'discovery' : 'danger');
      beep(end === 'complete' ? 880 : 180, 0.5, 'sine', 0.1);
    }

    // Camera follows the ship.
    var lerp = 1 - Math.exp(-SD.CONFIG.CAMERA_LERP * dt);
    camera.x += (ship.x - camera.x) * lerp;
    camera.y += (ship.y - camera.y) * lerp;
    SD.updateFx(fx, dt);
  }

  function render() {
    var ship = state.ship;
    var world = state.world;
    var mods = SD.getModifiers(state);
    var time = world.time;
    ctx.save();
    ctx.translate(fx.shakeX, fx.shakeY);
    SD.drawStarfield(ctx, starfield, camera, time);
    SD.drawOrbits(ctx, world, camera, mods);
    SD.drawStar(ctx, world.star, camera, time);
    SD.drawBelt(ctx, world, camera);
    world.planets.forEach(function (p) { SD.drawPlanet(ctx, p, camera, time, true, mods); });
    SD.drawStation(ctx, world.home, camera, 'home');
    world.depots.forEach(function (d) {
      if (d.revealed) SD.drawStation(ctx, d, camera, 'depot');
    });
    SD.drawRelay(ctx, world.relay, camera, time);
    SD.drawComet(ctx, world.comet, camera, mods);
    if (navMarker) SD.drawNavLine(ctx, camera, ship, navMarker);
    SD.drawParticles(ctx, fx, camera);
    if (state.screen !== 'title') {
      SD.drawShip(ctx, ship, camera, input.keys.w || input.keys.arrowup || state.shotThrust, time);
      SD.drawScanRing(ctx, ship, state.scan, camera, time);
      SD.drawAnchorRing(ctx, state.scan.anchorTarget, state.scan, camera, time);
    }
    ctx.restore();

    if (state.screen === 'title') {
      SD.drawTitle(ctx, camera);
      return;
    }
    SD.drawHud(ctx, state, camera);
    SD.drawChannelBar(ctx, state, camera);
    SD.drawContextCard(ctx, state, camera);
    if (state.refineChannel > 0) {
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('REFINING… ' + Math.floor((state.refineChannel / SD.refineCost(mods).seconds) * 100) + '%', camera.w / 2, 130);
      ctx.textAlign = 'left';
    }
    if (state.pendingChoice) drawChoice(ctx, state.pendingChoice, camera);
    if (state.screen === 'end') SD.drawEndCard(ctx, state, camera);
    if (paused) SD.drawPaused(ctx, camera);
  }

  function drawChoice(ctx, choice, camera) {
    var W = camera.w, H = camera.h;
    var bw = 560, bh = 150;
    var x = (W - bw) / 2, y = H / 2 - bh / 2;
    ctx.fillStyle = 'rgba(4, 10, 24, 0.92)';
    ctx.fillRect(x, y, bw, bh);
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, bw - 2, bh - 2);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(choice.title, W / 2, y + 30);
    ctx.font = '14px sans-serif';
    choice.options.forEach(function (opt, i) {
      ctx.fillStyle = '#e8f2ff';
      ctx.fillText('[' + opt.key + '] ' + opt.label + ' — ' + opt.desc, W / 2, y + 66 + i * 30);
    });
    ctx.textAlign = 'left';
  }

  // Expose the live objects so the screenshot stager (shots.js) can drive
  // the real game into a chosen moment and render it.
  SD.game = { state: state, world: world, fx: fx, camera: camera, render: render, update: update, beep: beep, log: log };

  // Shot mode (?shot=...): stage one frame and stop — no animation loop.
  var params = new URLSearchParams(window.location.search);
  var shot = params.get('shot');
  var shotSeed = parseInt(params.get('seed') || '1', 10);
  if (shot && SD.stageShot) {
    SD.stageShot(shot, shotSeed);
    render();
    return { state: state, render: render };
  }

  var last = performance.now();
  function frame(now) {
    var dt = Math.min(1 / 30, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { state: state, render: render };
};
