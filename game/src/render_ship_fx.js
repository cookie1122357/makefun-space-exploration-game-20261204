// Stardrift Survey — render_ship_fx.js
// The ship itself, its thrust plume, the scan and anchor rings, and the
// particle system (sparks, survey motes, engine smoke) plus screen shake.

var SD = SD || {};

SD.createFx = function () {
  return { particles: [], shake: 0, shakeX: 0, shakeY: 0 };
};

SD.spawnParticles = function (fx, x, y, n, opts) {
  for (var i = 0; i < n; i++) {
    var a = Math.random() * Math.PI * 2;
    var sp = (opts.speed || 60) * (0.4 + Math.random() * 0.8);
    fx.particles.push({
      x: x, y: y,
      vx: Math.cos(a) * sp + (opts.vx || 0),
      vy: Math.sin(a) * sp + (opts.vy || 0),
      life: 0, max: (opts.life || 0.6) * (0.6 + Math.random() * 0.8),
      size: (opts.size || 3) * (0.6 + Math.random() * 0.8),
      color: opts.color || '#ffd23e',
    });
  }
  if (fx.particles.length > 400) fx.particles.splice(0, fx.particles.length - 400);
};

SD.updateFx = function (fx, dt) {
  for (var i = fx.particles.length - 1; i >= 0; i--) {
    var p = fx.particles[i];
    p.life += dt;
    if (p.life >= p.max) { fx.particles.splice(i, 1); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= (1 - 1.5 * dt);
    p.vy *= (1 - 1.5 * dt);
  }
  if (fx.shake > 0) {
    fx.shake = Math.max(0, fx.shake - dt * 26);
    fx.shakeX = (Math.random() - 0.5) * fx.shake;
    fx.shakeY = (Math.random() - 0.5) * fx.shake;
  } else { fx.shakeX = 0; fx.shakeY = 0; }
};

SD.addShake = function (fx, amount) {
  fx.shake = Math.min(14, fx.shake + amount);
};

SD.drawParticles = function (ctx, fx, camera) {
  fx.particles.forEach(function (p) {
    var sx = (p.x - camera.x) * camera.zoom + camera.w / 2;
    var sy = (p.y - camera.y) * camera.zoom + camera.h / 2;
    if (sx < -10 || sx > camera.w + 10 || sy < -10 || sy > camera.h + 10) return;
    ctx.globalAlpha = Math.max(0, 1 - p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(1, p.size * camera.zoom), 0, 6.2832);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
};

// The ship: a dart silhouette you know at a glance, with a lit cockpit
// and engine glow. Drawn in world space, rotated to face.
SD.drawShip = function (ctx, ship, camera, thrusting, time) {
  var sx = (ship.x - camera.x) * camera.zoom + camera.w / 2;
  var sy = (ship.y - camera.y) * camera.zoom + camera.h / 2;
  var scale = camera.zoom;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.facing);
  // Plume: longer and brighter with throttle, flickering.
  if (thrusting) {
    var flick = 0.8 + 0.3 * Math.sin(time * 42) + Math.random() * 0.15;
    var len = 26 * scale * flick + 8;
    var plume = ctx.createLinearGradient(-10 * scale, 0, -10 * scale - len, 0);
    plume.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    plume.addColorStop(0.4, 'rgba(255, 140, 40, 0.75)');
    plume.addColorStop(1, 'rgba(255, 80, 20, 0)');
    ctx.fillStyle = plume;
    ctx.beginPath();
    ctx.moveTo(-10 * scale, -5 * scale);
    ctx.lineTo(-10 * scale - len, 0);
    ctx.lineTo(-10 * scale, 5 * scale);
    ctx.closePath();
    ctx.fill();
  }
  // Hull.
  ctx.fillStyle = '#dfe8f5';
  ctx.strokeStyle = '#5a6a85';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18 * scale, 0);
  ctx.lineTo(-12 * scale, -10 * scale);
  ctx.lineTo(-7 * scale, 0);
  ctx.lineTo(-12 * scale, 10 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cockpit.
  ctx.fillStyle = '#4dd8ff';
  ctx.beginPath();
  ctx.arc(6 * scale, 0, 3.5 * scale, 0, 6.2832);
  ctx.fill();
  // Wing tips.
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath(); ctx.arc(-12 * scale, -10 * scale, 2 * scale, 0, 6.2832); ctx.fill();
  ctx.beginPath(); ctx.arc(-12 * scale, 10 * scale, 2 * scale, 0, 6.2832); ctx.fill();
  ctx.restore();
};

// Expanding scan ring around the ship while a scan channels.
SD.drawScanRing = function (ctx, ship, scan, camera, time) {
  if (!scan.kind) return;
  var sx = (ship.x - camera.x) * camera.zoom + camera.w / 2;
  var sy = (ship.y - camera.y) * camera.zoom + camera.h / 2;
  var range = SD.scanRangeFor(scan.target) * camera.zoom;
  var r = range * (0.15 + 0.85 * scan.progress);
  ctx.strokeStyle = scan.kind === 'scan' ? 'rgba(77, 216, 255, 0.85)' : 'rgba(125, 220, 160, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.2832); ctx.stroke();
  ctx.strokeStyle = 'rgba(77, 216, 255, 0.25)';
  ctx.beginPath(); ctx.arc(sx, sy, range, 0, 6.2832); ctx.stroke();
  // Sweep line.
  var a = time * 5;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
  ctx.strokeStyle = 'rgba(77, 216, 255, 0.5)';
  ctx.stroke();
};

// Anchor lock ring around the surveyed body.
SD.drawAnchorRing = function (ctx, body, scan, camera, time) {
  if (!scan.anchored || !body) return;
  var sx = (body.x - camera.x) * camera.zoom + camera.w / 2;
  var sy = (body.y - camera.y) * camera.zoom + camera.h / 2;
  var r = (body.radius * 1.3 + 14) * camera.zoom + 6;
  ctx.strokeStyle = 'rgba(125, 220, 160, 0.9)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 6]);
  ctx.lineDashOffset = -time * 30;
  ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.2832); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#7ddca0';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ANCHORED · 锚定锁定', sx, sy - r - 8);
  ctx.textAlign = 'left';
};
