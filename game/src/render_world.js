// Stardrift Survey — render_world.js
// Everything that is place, not ship: the parallax starfield, the star,
// orbits, procedurally-drawn planets (craters, atmosphere, rings),
// the asteroid belt, stations, the relay, the comet and its trail,
// and the chart overlays (gravity rings, comet window, nav line).

var SD = SD || {};

SD.makeStarfield = function (seed) {
  var rng = SD.makeRng(seed ^ 0x5f3a);
  var layers = [];
  for (var l = 0; l < 3; l++) {
    var stars = [];
    for (var i = 0; i < 220 - l * 60; i++) {
      stars.push({
        x: rng.range(-9000, 9000), y: rng.range(-9000, 9000),
        r: rng.range(0.6, 1.6 + l * 0.7),
        a: rng.range(0.35, 1),
        tw: rng.range(0, 6.28),
      });
    }
    layers.push({ depth: 0.12 + l * 0.22, stars: stars });
  }
  return layers;
};

SD.drawStarfield = function (ctx, layers, camera, time) {
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, camera.w, camera.h);
  // A faint nebula wash so the black is never flat.
  var neb = ctx.createRadialGradient(camera.w * 0.78, camera.h * 0.2, 40, camera.w * 0.78, camera.h * 0.2, 520);
  neb.addColorStop(0, 'rgba(64, 48, 120, 0.20)');
  neb.addColorStop(1, 'rgba(64, 48, 120, 0)');
  ctx.fillStyle = neb;
  ctx.fillRect(0, 0, camera.w, camera.h);
  var neb2 = ctx.createRadialGradient(camera.w * 0.15, camera.h * 0.85, 30, camera.w * 0.15, camera.h * 0.85, 460);
  neb2.addColorStop(0, 'rgba(20, 90, 110, 0.16)');
  neb2.addColorStop(1, 'rgba(20, 90, 110, 0)');
  ctx.fillStyle = neb2;
  ctx.fillRect(0, 0, camera.w, camera.h);

  layers.forEach(function (layer) {
    layer.stars.forEach(function (s) {
      var sx = (s.x - camera.x * layer.depth) * camera.zoom + camera.w / 2;
      var sy = (s.y - camera.y * layer.depth) * camera.zoom + camera.h / 2;
      if (sx < -4 || sx > camera.w + 4 || sy < -4 || sy > camera.h + 4) return;
      var tw = 0.75 + 0.25 * Math.sin(time * 1.7 + s.tw);
      ctx.globalAlpha = s.a * tw;
      ctx.fillStyle = '#dfe8ff';
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, 6.2832);
      ctx.fill();
    });
  });
  ctx.globalAlpha = 1;
};

SD.drawStar = function (ctx, star, camera, time) {
  var sx = (star.x - camera.x) * camera.zoom + camera.w / 2;
  var sy = (star.y - camera.y) * camera.zoom + camera.h / 2;
  var r = star.radius * camera.zoom;
  if (r < 2) {
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.arc(sx, sy, 3, 0, 6.2832); ctx.fill();
    return;
  }
  var glow = ctx.createRadialGradient(sx, sy, r * 0.2, sx, sy, r * 3.2);
  glow.addColorStop(0, 'rgba(255, 190, 60, 0.55)');
  glow.addColorStop(0.35, 'rgba(255, 120, 30, 0.18)');
  glow.addColorStop(1, 'rgba(255, 120, 30, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(sx, sy, r * 3.2, 0, 6.2832); ctx.fill();
  var body = ctx.createRadialGradient(sx - r * 0.25, sy - r * 0.25, r * 0.1, sx, sy, r);
  body.addColorStop(0, '#fff6c8');
  body.addColorStop(0.55, '#ffb52e');
  body.addColorStop(1, '#e85d04');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.2832); ctx.fill();
  // Corona edge shimmer.
  ctx.strokeStyle = 'rgba(255, 210, 62, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(sx, sy, r * 1.04 + Math.sin(time * 3) * 2, 0, 6.2832); ctx.stroke();
};

SD.drawOrbits = function (ctx, world, camera, mods) {
  ctx.lineWidth = 1;
  world.planets.forEach(function (p) {
    ctx.strokeStyle = p.surveyed ? 'rgba(120, 220, 160, 0.28)' : 'rgba(140, 170, 220, 0.16)';
    ctx.beginPath();
    ctx.arc((0 - camera.x) * camera.zoom + camera.w / 2, (0 - camera.y) * camera.zoom + camera.h / 2,
      p.orbit * camera.zoom, 0, 6.2832);
    ctx.stroke();
  });
  if (mods && mods.showGravityRings) {
    ctx.strokeStyle = 'rgba(150, 220, 255, 0.20)';
    ctx.setLineDash([6, 8]);
    world.planets.forEach(function (p) {
      ctx.beginPath();
      ctx.arc((p.x - camera.x) * camera.zoom + camera.w / 2, (p.y - camera.y) * camera.zoom + camera.h / 2,
        p.radius * 6 * camera.zoom, 0, 6.2832);
      ctx.stroke();
    });
    ctx.setLineDash([]);
  }
};

function toScreen(camera, x, y) {
  return { x: (x - camera.x) * camera.zoom + camera.w / 2, y: (y - camera.y) * camera.zoom + camera.h / 2 };
}

SD.drawPlanet = function (ctx, p, camera, time, label, mods) {
  var s = toScreen(camera, p.x, p.y);
  var r = Math.max(1.5, p.radius * camera.zoom);
  if (s.x < -r * 4 || s.x > camera.w + r * 4 || s.y < -r * 4 || s.y > camera.h + r * 4) return;

  if (p.ring) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(p.ringTilt);
    ctx.strokeStyle = 'rgba(220, 200, 160, 0.55)';
    ctx.lineWidth = Math.max(1, r * 0.16);
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.9, r * 0.42, 0, 0, 6.2832); ctx.stroke();
    ctx.strokeStyle = 'rgba(220, 200, 160, 0.28)';
    ctx.lineWidth = Math.max(1, r * 0.07);
    ctx.beginPath(); ctx.ellipse(0, 0, r * 2.25, r * 0.5, 0, 0, 6.2832); ctx.stroke();
    ctx.restore();
  }

  var g = ctx.createRadialGradient(s.x - r * 0.35, s.y - r * 0.35, r * 0.1, s.x, s.y, r);
  var pal = p.palette;
  g.addColorStop(0, pal[4]);
  g.addColorStop(0.45, pal[2]);
  g.addColorStop(1, pal[0]);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, 6.2832); ctx.fill();

  // Craters / surface marks, rotated slowly with the planet's spin.
  if (r > 6) {
    ctx.save();
    ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, 6.2832); ctx.clip();
    ctx.translate(s.x, s.y);
    ctx.rotate(time * p.spin);
    p.craters.forEach(function (c) {
      ctx.fillStyle = c.shade > 1 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.arc(c.x * camera.zoom, c.y * camera.zoom, Math.max(1, c.r * camera.zoom), 0, 6.2832);
      ctx.fill();
    });
    // Lava glow for Cinder, ice sheen for Brine.
    if (p.kind === 'lava') {
      ctx.fillStyle = 'rgba(255, 90, 20, 0.20)';
      ctx.beginPath(); ctx.arc(-r * 0.2, r * 0.3, r * 0.5, 0, 6.2832); ctx.fill();
    }
    ctx.restore();
  }

  if (p.atmosphere > 0.1 && r > 4) {
    ctx.strokeStyle = 'rgba(160, 210, 255, ' + (p.atmosphere * 0.7) + ')';
    ctx.lineWidth = Math.max(1, r * 0.08);
    ctx.beginPath(); ctx.arc(s.x, s.y, r * 1.06, 0, 6.2832); ctx.stroke();
  }

  // Survey band — drawn at the live outer edge (P6's discovery widens
  // it from 2.8 to 3.2 radii), so the ring never disagrees with the rule.
  if (p.scanned && !p.surveyed) {
    ctx.strokeStyle = 'rgba(120, 220, 160, 0.35)';
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(s.x, s.y, r * ((mods && mods.anchorHi) || 2.8), 0, 6.2832); ctx.stroke();
    ctx.setLineDash([]);
  }
  if (p.surveyed) {
    ctx.strokeStyle = 'rgba(120, 220, 160, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(s.x, s.y, r + 5, 0, 6.2832); ctx.stroke();
    ctx.fillStyle = '#7ddca0';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('✓', s.x + r * 0.7, s.y - r * 0.7);
  }

  if (label !== false && r > 3) {
    ctx.fillStyle = p.surveyed ? '#9fe8b8' : '#cfe0ff';
    ctx.font = (r > 26 ? 'bold 14px' : '12px') + ' sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.name + ' · ' + p.cn, s.x, s.y + r + 16);
    if (!p.scanned) {
      ctx.fillStyle = 'rgba(207, 224, 255, 0.55)';
      ctx.font = '11px sans-serif';
      ctx.fillText('unscanned', s.x, s.y + r + 30);
    }
    ctx.textAlign = 'left';
  }

  if (p.moon) {
    var ms = toScreen(camera, p.moon.x, p.moon.y);
    ctx.fillStyle = '#9aa4b5';
    ctx.beginPath(); ctx.arc(ms.x, ms.y, Math.max(1.5, p.moon.radius * camera.zoom), 0, 6.2832); ctx.fill();
  }
};

SD.drawBelt = function (ctx, world, camera) {
  world.belt.forEach(function (rock) {
    if (rock.broken) return;
    var s = toScreen(camera, rock.x, rock.y);
    var r = rock.radius * camera.zoom;
    if (r < 0.7 || s.x < -20 || s.x > camera.w + 20 || s.y < -20 || s.y > camera.h + 20) return;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(rock.rot);
    ctx.fillStyle = 'rgb(' + Math.floor(90 * rock.shade + 40) + ',' + Math.floor(84 * rock.shade + 38) + ',' + Math.floor(78 * rock.shade + 36) + ')';
    ctx.beginPath();
    ctx.moveTo(-r, -r * 0.4); ctx.lineTo(-r * 0.3, -r); ctx.lineTo(r * 0.7, -r * 0.5);
    ctx.lineTo(r, r * 0.4); ctx.lineTo(r * 0.2, r); ctx.lineTo(-r * 0.7, r * 0.6);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  });
};

SD.drawStation = function (ctx, body, camera, kind, label) {
  var s = toScreen(camera, body.x, body.y);
  var r = Math.max(2, body.radius * camera.zoom);
  if (s.x < -80 || s.x > camera.w + 80 || s.y < -80 || s.y > camera.h + 80) return;
  ctx.save();
  ctx.translate(s.x, s.y);
  // Ring + spokes + hub: reads as a station at any zoom.
  ctx.strokeStyle = kind === 'home' ? '#ffd23e' : '#7ddca0';
  ctx.lineWidth = Math.max(1.5, r * 0.12);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.2832); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-r, 0); ctx.lineTo(r, 0);
  ctx.moveTo(0, -r); ctx.lineTo(0, r);
  ctx.stroke();
  ctx.fillStyle = kind === 'home' ? '#ffd23e' : '#7ddca0';
  ctx.beginPath(); ctx.arc(0, 0, Math.max(2, r * 0.22), 0, 6.2832); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#e8f2ff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(body.name + ' · ' + body.cn, s.x, s.y + r + 16);
  ctx.textAlign = 'left';
};

SD.drawRelay = function (ctx, relay, camera, time) {
  if (!relay.revealed) return;
  var s = toScreen(camera, relay.x, relay.y);
  var r = Math.max(2, relay.radius * camera.zoom);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(Math.sin(time * 0.3) * 0.08);
  ctx.strokeStyle = relay.surveyed ? '#7ddca0' : '#ff9a5a';
  ctx.lineWidth = 2;
  ctx.strokeRect(-r, -r * 0.45, r * 2, r * 0.9);
  ctx.beginPath();
  ctx.moveTo(-r * 0.4, -r * 0.45); ctx.lineTo(-r * 0.4, r * 0.45);
  ctx.moveTo(r * 0.4, -r * 0.45); ctx.lineTo(r * 0.4, r * 0.45);
  ctx.stroke();
  // Blinking beacon.
  if (Math.sin(time * 4) > 0) {
    ctx.fillStyle = '#ff5a3c';
    ctx.beginPath(); ctx.arc(0, -r * 0.7, 3, 0, 6.2832); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#ffd9b0';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Hollow Relay · 空壳中继站', s.x, s.y + r + 16);
  ctx.textAlign = 'left';
};

SD.drawComet = function (ctx, comet, camera, mods) {
  // Trail, always drawn so the comet reads even before it is revealed.
  if (comet.trail.length > 1) {
    ctx.strokeStyle = 'rgba(160, 220, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    comet.trail.forEach(function (pt, i) {
      var s = toScreen(camera, pt.x, pt.y);
      if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y);
    });
    ctx.stroke();
  }
  var s = toScreen(camera, comet.x, comet.y);
  var r = Math.max(2, comet.radius * camera.zoom);
  var glow = ctx.createRadialGradient(s.x, s.y, 1, s.x, s.y, r * 3);
  glow.addColorStop(0, 'rgba(180, 230, 255, 0.8)');
  glow.addColorStop(1, 'rgba(180, 230, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(s.x, s.y, r * 3, 0, 6.2832); ctx.fill();
  ctx.fillStyle = '#cfeeff';
  ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, 6.2832); ctx.fill();
  if (comet.revealed) {
    ctx.fillStyle = '#cfeeff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Wanderer · 游荡者彗星', s.x, s.y + r + 16);
    ctx.textAlign = 'left';
    if (mods && mods.showCometWindow) {
      ctx.strokeStyle = 'rgba(160, 220, 255, 0.4)';
      ctx.setLineDash([3, 6]);
      ctx.beginPath();
      for (var i = 0; i <= 40; i++) {
        var a = comet.angle0 + comet.omega * (i * 1.2);
        var rr = comet.a * (1 - comet.e * Math.cos(a));
        var px = Math.cos(a) * rr, py = Math.sin(a) * rr * 0.92;
        var ps = toScreen(camera, px, py);
        if (i === 0) ctx.moveTo(ps.x, ps.y); else ctx.lineTo(ps.x, ps.y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
};

SD.drawNavLine = function (ctx, camera, from, to, color) {
  if (!to) return;
  var a = toScreen(camera, from.x, from.y);
  var b = toScreen(camera, to.x, to.y);
  ctx.strokeStyle = color || 'rgba(255, 210, 62, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([8, 6]);
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = color || 'rgba(255, 210, 62, 0.9)';
  ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, 6.2832); ctx.fill();
};
