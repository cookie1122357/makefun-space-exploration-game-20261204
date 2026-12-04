// Stardrift Survey — physics.js
// Motion: mouse-aimed thrust, linear drag for drift, a soft speed cap,
// and a gravity well around every body. Semi-implicit Euler, dt clamped.

var SD = SD || {};

// Gravity acceleration at a point, summed over star, planets, P6's moon,
// stations and the comet. Returns {x, y} in u/s^2.
SD.gravityAt = function (pos, world, mods) {
  var C = SD.CONFIG;
  var gx = 0, gy = 0;
  function add(body, mu, influence) {
    var dx = body.x - pos.x, dy = body.y - pos.y;
    var r = Math.sqrt(dx * dx + dy * dy);
    if (r > influence || r < 1) return;
    var rc = Math.max(r, 0.8 * body.radius);
    var a = mu / (rc * rc);
    gx += (a * dx) / r;
    gy += (a * dy) / r;
  }
  add(world.star, C.STAR_MU, C.STAR_INFLUENCE);
  world.planets.forEach(function (p) {
    var g = p.hazard === 'heavy' ? 52 : (p.hazard === 'ice' ? 34 : (p.hazard === 'deep' ? 46 : C.GRAVITY_SURFACE));
    add(p, g * p.radius * p.radius, C.GRAVITY_INFLUENCE_R * p.radius);
    if (p.moon) add(p.moon, p.moon.mu, 180);
  });
  world.depots.forEach(function (d) { add(d, 8 * d.radius * d.radius, 288); });
  add(world.home, 8 * world.home.radius * world.home.radius, 288);
  add(world.relay, 8 * world.relay.radius * world.relay.radius, 288);
  add(world.comet, 6 * world.comet.radius * world.comet.radius, 156);
  if (mods && mods.gravityScale) { gx *= mods.gravityScale; gy *= mods.gravityScale; }
  return { x: gx, y: gy };
};

// One motion step. intent: {thrust (0..1), dir ('fwd'|'rev'|'left'|'right'|null),
// facing (rad)}. mods: discovery modifiers (thrustScale, damping, cap).
// Mutates ship {x, y, vx, vy, fuel} and returns fuel actually burned.
SD.stepMotion = function (ship, intent, dt, world, mods, anchored) {
  var C = SD.CONFIG;
  var thrustScale = (mods && mods.thrustScale) || 1;
  var damping = (mods && mods.damping) || C.DAMPING;
  var cap = (mods && mods.speedCap) || C.SOFT_CAP;

  var ax = 0, ay = 0;
  var burn = 0;
  if (intent.thrust > 0 && ship.fuel > 0 && !anchored) {
    var fx = Math.cos(intent.facing), fy = Math.sin(intent.facing);
    var dirx = fx, diry = fy;
    if (intent.dir === 'rev') { dirx = -fx; diry = -fy; }
    if (intent.dir === 'left') { dirx = -fy; diry = fx; }
    if (intent.dir === 'right') { dirx = fy; diry = -fx; }
    var a = C.THRUST * intent.thrust * thrustScale;
    ax += a * dirx;
    ay += a * diry;
    var rate = intent.dir === 'rev' ? C.FUEL_BURN_REVERSE : (intent.dir === 'fwd' ? C.FUEL_BURN_MAIN : C.FUEL_BURN_STRAFE);
    burn = rate * intent.thrust * dt;
    if (burn > ship.fuel) burn = ship.fuel;
    ship.fuel -= burn;
  }

  var g = anchored ? { x: 0, y: 0 } : SD.gravityAt(ship, world, mods);
  ax += g.x;
  ay += g.y;

  // Damping pick: anchored wins outright. The survey-band stabiliser
  // only applies when the ship is NOT riding the comet slipstream —
  // the slipstream's whole point is low damping (0.25), and the
  // stabiliser (1.5) would make the ride suddenly sticky.
  var k = anchored ? C.ANCHOR_DAMPING
    : (mods.settling && damping >= C.DAMPING ? C.SETTLING_DAMPING : damping);
  ax += -k * ship.vx;
  ay += -k * ship.vy;

  var speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
  if (speed > cap) {
    var extra = C.SOFT_CAP_DRAG * (speed - cap);
    ax += -extra * (ship.vx / speed);
    ay += -extra * (ship.vy / speed);
  }

  ship.vx += ax * dt;
  ship.vy += ay * dt;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  return burn;
};

// Turn the nose toward a target angle at the configured turn rate.
SD.turnToward = function (current, target, dt) {
  var C = SD.CONFIG;
  var diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  var step = 1 - Math.exp(-C.TURN_RATE * dt);
  return current + diff * step;
};

SD.speedOf = function (ship) {
  return Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
};

SD.dist = function (ax, ay, bx, by) {
  var dx = ax - bx, dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
};
