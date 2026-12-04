// Stardrift Survey — collision.js
// Circle collisions against planets, asteroids, stations and the comet,
// plus the star's corona. Pushes the ship out, bounces it, and charges
// hull for hard impacts. Returns an event list for the frame.

var SD = SD || {};

SD.impactDamage = function (vn, kind) {
  var C = SD.CONFIG;
  if (kind === 'planet') return Math.max(0, -vn - C.PLANET_HIT_SAFE) * C.PLANET_HIT_K;
  if (kind === 'asteroid') return Math.max(0, -vn - C.ASTEROID_HIT_SAFE) * C.ASTEROID_HIT_K;
  return Math.max(0, -vn - C.STATION_HIT_SAFE) * C.STATION_HIT_K;
};

// Resolve all collisions for this step. ship: {x,y,vx,vy,hull}.
// events: [{type:'impact'|'corona'|'shatter', ...}] for sound/particles/log.
SD.resolveCollisions = function (ship, world, dt, state) {
  var C = SD.CONFIG;
  var events = [];
  var R = C.SHIP_RADIUS;

  function collide(body, kind, mu) {
    var dx = ship.x - body.x, dy = ship.y - body.y;
    var r = Math.sqrt(dx * dx + dy * dy);
    var rSum = body.radius + R;
    if (r >= rSum) return;
    // Dead centre (r ~ 0) has no push-out direction; pick one from the
    // ship's motion, or +x when it is still.
    var nx, ny;
    if (r < 0.001) {
      var sp = SD.speedOf(ship);
      if (sp > 1) { nx = ship.vx / sp; ny = ship.vy / sp; }
      else { nx = 1; ny = 0; }
      r = 0.001;
    } else { nx = dx / r; ny = dy / r; }
    ship.x = body.x + nx * rSum;
    ship.y = body.y + ny * rSum;
    var vn = ship.vx * nx + ship.vy * ny;
    if (vn < 0) {
      ship.vx -= (1 + C.RESTITUTION) * vn * nx;
      ship.vy -= (1 + C.RESTITUTION) * vn * ny;
      var dmg = SD.impactDamage(vn, kind);
      if (dmg > 0) {
        ship.hull = Math.max(0, ship.hull - dmg);
        events.push({ type: 'impact', kind: kind, body: body, dmg: dmg, x: ship.x, y: ship.y });
      } else {
        events.push({ type: 'bump', kind: kind, body: body, x: ship.x, y: ship.y });
      }
    }
  }

  world.planets.forEach(function (p) {
    collide(p, 'planet');
    if (p.moon) collide(p.moon, 'planet');
  });
  collide(world.star, 'planet');
  collide(world.home, 'station');
  world.depots.forEach(function (d) { collide(d, 'station'); });
  collide(world.relay, 'station');
  collide(world.comet, 'station');

  // Asteroids: hard hits shatter the rock and drop minerals.
  world.belt.forEach(function (rock) {
    if (rock.broken) return;
    var dx = ship.x - rock.x, dy = ship.y - rock.y;
    var r = Math.sqrt(dx * dx + dy * dy);
    var rSum = rock.radius + R;
    if (r >= rSum) return;
    // Dead centre: pick a push-out direction instead of skipping the
    // collision, or the ship can sit wedged inside the rock.
    var nx, ny;
    if (r < 0.001) {
      var sp = SD.speedOf(ship);
      if (sp > 1) { nx = ship.vx / sp; ny = ship.vy / sp; }
      else { nx = 1; ny = 0; }
      r = 0.001;
    } else { nx = dx / r; ny = dy / r; }
    ship.x = rock.x + nx * rSum;
    ship.y = rock.y + ny * rSum;
    var vn = ship.vx * nx + ship.vy * ny;
    var speed = SD.speedOf(ship);
    if (vn < 0) {
      ship.vx -= (1 + C.RESTITUTION) * vn * nx;
      ship.vy -= (1 + C.RESTITUTION) * vn * ny;
      var dmg = SD.impactDamage(vn, 'asteroid');
      if (state && state.mods && state.mods.asteroidDamageScale) dmg *= state.mods.asteroidDamageScale;
      if (dmg > 0) {
        ship.hull = Math.max(0, ship.hull - dmg);
        events.push({ type: 'impact', kind: 'asteroid', body: rock, dmg: dmg, x: ship.x, y: ship.y });
      }
    }
    if (speed > 120) {
      rock.broken = true;
      var drop = 1 + Math.floor(Math.random() * 3);
      events.push({ type: 'shatter', kind: 'asteroid', body: rock, mineral: drop, x: rock.x, y: rock.y });
    }
  });

  // Corona: flying too close to the star burns the hull.
  var coronaR = (state && state.mods && state.mods.coronaRadius) || C.CORONA_RADIUS;
  var dStar = SD.dist(ship.x, ship.y, world.star.x, world.star.y);
  if (dStar < coronaR) {
    var burn = C.CORONA_DPS * dt;
    ship.hull = Math.max(0, ship.hull - burn);
    events.push({ type: 'corona', dmg: burn, x: ship.x, y: ship.y });
  }
  return events;
};
