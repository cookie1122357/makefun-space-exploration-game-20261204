// Stardrift Survey — worldgen.js
// Builds the star system from a seed. Planet numbers are fixed (config.js)
// so the expedition budgets the same every run; only looks are randomised.
// Hidden sites (depots, relay, comet) exist from the start but the star
// chart only draws them once a discovery reveals them.

var SD = SD || {};
SD.generateSystem = function (seed) {
  var C = SD.CONFIG;
  var rng = SD.makeRng(seed);
  var TAU = Math.PI * 2;

  function orbitSpeed(orbit) {
    return 0.010 / Math.pow(orbit / 1000, 1.5);
  }

  var palettes = {
    lava:     ['#3a0d05', '#7a1e08', '#c33d0e', '#ff7a2a', '#ffd23e'],
    haze:     ['#1d2b4a', '#3d5a80', '#7ba7c9', '#b8d4e8', '#e8f2f8'],
    ringed:   ['#4a3b2a', '#8a6f4d', '#c9a86a', '#e8d5a8', '#f5ecd0'],
    rock:     ['#2a2a2e', '#4a4a52', '#6e6e78', '#8f8f9a', '#b5b5c0'],
    ice:      ['#0e2a3a', '#1d5a7a', '#4da6c9', '#a8d8e8', '#e8f8ff'],
    rift:     ['#2a1a3a', '#4a2a5a', '#7a4a8a', '#b87ac9', '#e8c8f5'],
    ore:      ['#3a2a0e', '#6a4a1a', '#a87a2a', '#d8a84a', '#f5d88a'],
    monolith: ['#0e1a2a', '#1d3a4a', '#3d6a7a', '#7ab8c9', '#c8e8f0'],
  };

  var planets = SD.PLANET_TABLE.map(function (def) {
    var pal = palettes[def.kind];
    var craters = [];
    var n = rng.int(14, 26);
    for (var i = 0; i < n; i++) {
      var a = rng.range(0, TAU);
      var d = rng.range(0, def.radius * 0.72);
      craters.push({
        x: Math.cos(a) * d, y: Math.sin(a) * d,
        r: rng.range(def.radius * 0.05, def.radius * 0.16),
        shade: rng.pick([0.55, 0.7, 1.25]),
      });
    }
    var planet = {
      id: def.id, name: def.name, cn: def.cn, kind: def.kind,
      radius: def.radius, orbit: def.orbit,
      angle0: (def.angle * Math.PI) / 180,
      omega: orbitSpeed(def.orbit),
      survey: def.survey, points: def.points,
      mineral: def.mineral, data: def.data, relic: def.relic,
      hazard: def.hazard,
      palette: pal,
      craters: craters,
      atmosphere: def.kind === 'haze' ? 0.5 : (def.kind === 'ice' ? 0.3 : 0.12),
      ring: def.kind === 'ringed',
      ringTilt: rng.range(-0.5, 0.5),
      spin: rng.range(0.02, 0.08) * (rng.chance(0.5) ? 1 : -1),
      surveyed: false, scanned: false, discovered: false,
      x: 0, y: 0,
    };
    if (def.hazard === 'moon') {
      planet.moon = {
        radius: 30, orbit: 260, angle0: rng.range(0, TAU),
        omega: 0.05, x: 0, y: 0, mu: 40 * 30 * 30,
      };
    }
    return planet;
  });

  // Asteroid belt: slow drifters between the inner and outer planets.
  var belt = [];
  for (var b = 0; b < C.BELT_COUNT; b++) {
    var orbit = rng.range(C.BELT_INNER, C.BELT_OUTER);
    belt.push({
      orbit: orbit,
      angle: rng.range(0, TAU),
      omega: orbitSpeed(orbit) * rng.range(0.8, 1.2),
      radius: rng.range(12, 34),
      rot: rng.range(0, TAU),
      spin: rng.range(-0.3, 0.3),
      shade: rng.range(0.45, 0.85),
      x: 0, y: 0,
      broken: false,
    });
  }

  var world = {
    seed: seed,
    time: 0,
    star: { x: 0, y: 0, radius: C.STAR_RADIUS, mu: C.STAR_MU, influence: C.STAR_INFLUENCE },
    planets: planets,
    belt: belt,
    home: {
      id: 'HOME', name: 'Home Station', cn: '母站', kind: 'station',
      radius: 56, orbit: 1200, angle0: Math.PI, omega: orbitSpeed(1200),
      x: 0, y: 0, revealed: true,
    },
    depots: [
      { id: 'DEPOT_A', name: 'Depot A', cn: '燃料站 A', kind: 'depot', radius: 48, orbit: 3400, angle0: (120 * Math.PI) / 180, omega: orbitSpeed(3400), x: 0, y: 0, revealed: false },
      { id: 'DEPOT_B', name: 'Depot B', cn: '燃料站 B', kind: 'depot', radius: 48, orbit: 5600, angle0: (300 * Math.PI) / 180, omega: orbitSpeed(5600), x: 0, y: 0, revealed: false },
    ],
    relay: {
      id: 'RELAY', name: 'Hollow Relay', cn: '空壳中继站', kind: 'relay',
      radius: 48, orbit: 4600, angle0: (280 * Math.PI) / 180, omega: orbitSpeed(4600),
      survey: 12,
      x: 0, y: 0, revealed: false, scanned: false, surveyed: false,
      beaconHeard: false, choice: null,
    },
    comet: {
      id: 'COMET', name: 'Wanderer', cn: '游荡者彗星', kind: 'comet',
      radius: 26, a: 7500, e: 0.6, angle0: 0.6, omega: 0.016,
      x: 0, y: 0, vx: 0, vy: 0, revealed: false, scanned: false,
      attached: false, choice: null, trail: [],
    },
  };

  SD.placeBodies(world);
  // One more step so the comet already has a velocity and a two-point
  // trail on the first frame: its speed is derived from the position
  // delta, and a single call leaves vx/vy at 0.
  world.time += 1 / 60;
  SD.placeBodies(world, 1 / 60);
  return world;
};

// Advance every orbiting body to world.time and write its x/y.
// dt is the frame step, used only to derive the comet's velocity.
SD.placeBodies = function (world, dt) {
  function place(body) {
    var a = body.angle0 + body.omega * world.time;
    body.x = Math.cos(a) * body.orbit;
    body.y = Math.sin(a) * body.orbit;
    return a;
  }
  world.planets.forEach(function (p) {
    place(p);
    if (p.moon) {
      var ma = p.moon.angle0 + p.moon.omega * world.time;
      p.moon.x = p.x + Math.cos(ma) * p.moon.orbit;
      p.moon.y = p.y + Math.sin(ma) * p.moon.orbit;
    }
  });
  world.belt.forEach(function (rock) {
    if (rock.broken) return;
    var a = rock.angle + rock.omega * world.time;
    rock.x = Math.cos(a) * rock.orbit;
    rock.y = Math.sin(a) * rock.orbit;
  });
  place(world.home);
  world.depots.forEach(place);
  place(world.relay);
  // Comet: ellipse around the star, parametric angle advances slowly.
  // The shape is a squashed ellipse, not a true Kepler solve — the eye
  // cannot tell, and the motion stays smooth and predictable.
  var c = world.comet;
  var ca = c.angle0 + c.omega * world.time;
  var px = c.x, py = c.y;
  var r = c.a * (1 - c.e * Math.cos(ca));
  c.x = Math.cos(ca) * r;
  c.y = Math.sin(ca) * r * 0.92;
  if (world.time > 0 && dt > 0) {
    c.vx = (c.x - px) / dt;
    c.vy = (c.y - py) / dt;
  }
  c.trail.push({ x: c.x, y: c.y });
  if (c.trail.length > 90) c.trail.shift();
};

SD.bodyAt = function (world, id) {
  if (id === 'HOME') return world.home;
  if (id === 'RELAY') return world.relay;
  if (id === 'COMET') return world.comet;
  var d = world.depots.find(function (x) { return x.id === id; });
  if (d) return d;
  return world.planets.find(function (p) { return p.id === id; }) || null;
};
