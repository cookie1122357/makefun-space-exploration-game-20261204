// Stardrift Survey — input.js
// Keyboard + mouse, normalised into one intent object per frame.
// W thrusts toward the mouse, S reverses, A/D strafe, E scans,
// R (hold) refines fuel, P/Esc pauses, click sets a nav marker.

var SD = SD || {};

SD.createInput = function (canvas) {
  var input = {
    keys: {},
    mouseX: 0, mouseY: 0,
    mouseDown: false,
    pressed: {},   // edge-triggered keys, consumed by readIntent
    clicked: null, // {x, y} screen coords of the last click, consumed by main
    canvas: canvas,
  };
  function key(e) {
    var k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.key) >= 0) e.preventDefault();
    if (e.type === 'keydown' && !input.keys[k]) input.pressed[k] = true;
    input.keys[k] = e.type === 'keydown';
  }
  window.addEventListener('keydown', key);
  window.addEventListener('keyup', key);
  canvas.addEventListener('mousemove', function (e) {
    var r = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - r.left;
    input.mouseY = e.clientY - r.top;
  });
  canvas.addEventListener('mousedown', function (e) {
    var r = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - r.left;
    input.mouseY = e.clientY - r.top;
    input.mouseDown = true;
    input.clicked = { x: input.mouseX, y: input.mouseY };
  });
  window.addEventListener('mouseup', function () { input.mouseDown = false; });
  return input;
};

SD.readIntent = function (input, camera) {
  var k = input.keys;
  var thrust = 0, dir = null;
  if (k.w || k.arrowup) { thrust = 1.0; dir = 'fwd'; }
  else if (k.s || k.arrowdown) { thrust = 0.7; dir = 'rev'; }
  else if (k.a || k.arrowleft) { thrust = 0.5; dir = 'left'; }
  else if (k.d || k.arrowright) { thrust = 0.5; dir = 'right'; }

  // Mouse aim: screen -> world through the camera.
  var wx = camera.x + (input.mouseX - camera.w / 2) / camera.zoom;
  var wy = camera.y + (input.mouseY - camera.h / 2) / camera.zoom;
  var intent = {
    thrust: thrust,
    dir: dir,
    aimX: wx, aimY: wy,
    scan: !!input.pressed.e,
    refine: !!(k.r),
    pause: !!(input.pressed.p || input.pressed.escape),
    mute: !!input.pressed.m,
    click: input.clicked,
  };
  input.pressed = {};
  input.clicked = null;
  return intent;
};

SD.screenToWorld = function (camera, sx, sy) {
  return {
    x: camera.x + (sx - camera.w / 2) / camera.zoom,
    y: camera.y + (sy - camera.h / 2) / camera.zoom,
  };
};
