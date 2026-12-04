// Stardrift Survey — config.js
// Every tunable number of the game lives here and nowhere else, so the
// balance of one expedition can be reasoned about from a single file.
// Units: world units u (pixels at zoom 1), seconds, radians.

var SD = SD || {};
SD.CONFIG = (function () {
  var C = {};

  // --- mission clock ---
  C.MISSION_SECONDS = 390;          // expedition window, counts down once you leave home
  // (360 in the first design draft; the autopilot's full run took ~370s,
  // so the clock was raised to 390 per Qwen's own fallback note.)
  C.HOME_CLOCK_GRACE = 20;          // docked-at-home seconds that do not burn the clock
  C.CLOCK_LOW_WARN = 60;            // HUD turns the clock red below this

  // --- ship ---
  C.SHIP_RADIUS = 14;
  C.THRUST = 130;                   // u/s^2 at full throttle
  C.TURN_RATE = 12;                 // facing lerp rate toward the mouse
  C.DAMPING = 0.45;                 // linear drag, the drift feel
  C.SOFT_CAP = 190;                 // soft speed cap, extra drag above it
  C.SOFT_CAP_DRAG = 2.2;
  C.HULL_MAX = 100;
  C.ENERGY_MAX = 100;
  C.ENERGY_REGEN_IDLE = 5;          // per second
  C.ENERGY_REGEN_THRUST = 3;
  C.FUEL_MAX = 100;
  C.FUEL_BURN_MAIN = 2.0;           // per second at throttle 1
  C.FUEL_BURN_REVERSE = 1.4;        // throttle 0.7
  C.FUEL_BURN_STRAFE = 1.0;         // throttle 0.5
  C.CARGO_MAX = 72;                 // volume units
  C.CREDITS_START = 60;

  // --- scan / survey ---
  C.SCAN_RANGE = 900;               // also at least 9x body radius
  C.SCAN_FUEL = 3;
  C.SCAN_ENERGY = 30;
  C.SCAN_SECONDS = 3.5;
  C.SCAN_SECONDS_AFTER_VEIL = 2.4;
  C.ANCHOR_MIN_R = 1.3;             // survey band, in body radii
  C.ANCHOR_MAX_R = 2.8;
  C.ANCHOR_SPEED = 22;              // max |v| to hold an anchor
  C.ANCHOR_RADIAL_SPEED = 16;       // max radial component
  C.ANCHOR_HOLD = 0.5;              // seconds of stillness before lock
  C.ANCHOR_ENERGY_MIN = 15;
  C.ANCHOR_DAMPING = 3.5;           // strong damping while anchored
  C.SETTLING_DAMPING = 1.5;         // stabiliser damping inside the survey band
  C.SURVEY_ENERGY_DRAIN = 7;        // per second while surveying
  C.COMET_ATTACH_SPEED = 35;        // max relative speed to ride the comet
  C.COMET_ATTACH_RANGE = 120;

  // --- docking ---
  C.DOCK_RANGE = 40;                // beyond body radius
  C.DOCK_SPEED = 30;
  C.DOCK_SECONDS = 1.5;             // channel before the dock opens
  C.FUEL_PRICE_HOME = 0.8;          // credits per unit
  C.FUEL_PRICE_DEPOT = 1.2;
  C.REPAIR_PRICE_HOME = 3;          // credits per hull point
  C.REPAIR_PRICE_DEPOT = 5;
  C.REFUEL_RATE_HOME = 25;          // fuel per second while docked
  C.REFUEL_RATE_DEPOT = 18;
  C.REPAIR_RATE_HOME = 8;           // hull per second
  C.REPAIR_RATE_DEPOT = 3;
  C.SELL_RATE_DEPOT = 0.8;          // depots pay 80% of home prices

  // --- cargo & refining ---
  C.PRICE_MINERAL = 4;
  C.PRICE_DATA = 9;
  C.PRICE_RELIC = 60;
  C.VOL_MINERAL = 1;
  C.VOL_DATA = 0.4;
  C.VOL_RELIC = 2;
  C.REFINE_MINERALS = 4;            // 4 mineral -> 10 fuel
  C.REFINE_FUEL = 10;
  C.REFINE_SECONDS = 3;
  C.REFINE_MINERALS_AFTER_BRINE = 3;
  C.REFINE_FUEL_AFTER_BRINE = 14;
  C.RESCUE_FUEL = 20;               // one-time drift rescue
  C.RESCUE_CLOCK_COST = 60;

  // --- damage ---
  C.CORONA_RADIUS = 420;            // hull drain inside this distance to the star
  C.CORONA_RADIUS_AFTER_CINDER = 330;
  C.CORONA_DPS = 22;
  C.PLANET_HIT_SAFE = 25;           // impact speed below this is free
  C.PLANET_HIT_K = 0.35;
  C.ASTEROID_HIT_SAFE = 20;
  C.ASTEROID_HIT_K = 0.18;
  C.STATION_HIT_SAFE = 15;
  C.STATION_HIT_K = 0.25;
  C.RESTITUTION = 0.35;

  // --- scoring ---
  C.SCORE_PER_DISCOVERY = 150;
  C.SCORE_PER_CHAIN = 300;
  C.SCORE_COMPLETE_BONUS = 800;
  C.SCORE_PER_CREDIT_SOLD = 0.5;    // floor(total sold / 2)
  C.SCORE_PER_CLOCK_LEFT = 3;
  C.SCORE_PER_HULL_LEFT = 2;
  C.HULL_ZERO_PENALTY = 0.5;        // score halved on hull failure

  // --- world scale ---
  C.STAR_RADIUS = 260;
  C.STAR_MU = 2.0e6;
  C.STAR_INFLUENCE = 2200;
  C.GRAVITY_SURFACE = 40;           // default planet surface gravity
  C.GRAVITY_INFLUENCE_R = 6;        // influence radius in body radii
  C.BELT_INNER = 3100;
  C.BELT_OUTER = 3700;
  C.BELT_COUNT = 140;

  // --- camera / view ---
  C.CAMERA_ZOOM = 0.55;
  C.CAMERA_LERP = 4;

  return C;
})();

// Planet table: looks are randomised, numbers are fixed so the expedition
// budgets the same way every run (see Qwen's design §1.3 / §1.6).
SD.PLANET_TABLE = [
  { id: 'P1', name: 'Cinder',   cn: '灰烬',   kind: 'lava',    radius: 70,  orbit: 900,  angle: 20,  survey: 6,  points: 60,  mineral: [4, 7],  data: [1, 2],  relic: 0, hazard: 'corona' },
  { id: 'P2', name: 'Veil',     cn: '帷幕',   kind: 'haze',    radius: 95,  orbit: 1400, angle: 55,  survey: 6,  points: 80,  mineral: [2, 4],  data: [4, 6],  relic: 0, hazard: 'shear' },
  { id: 'P3', name: 'Halcyon',  cn: '环隙',   kind: 'ringed',  radius: 110, orbit: 2000, angle: 95,  survey: 7,  points: 100, mineral: [5, 8],  data: [3, 5],  relic: 0, hazard: 'ring' },
  { id: 'P4', name: 'Anvil',    cn: '铁砧',   kind: 'rock',    radius: 85,  orbit: 2700, angle: 140, survey: 7,  points: 120, mineral: [9, 14], data: [2, 3],  relic: 0, hazard: 'heavy' },
  { id: 'P5', name: 'Brine',    cn: '卤渊',   kind: 'ice',     radius: 120, orbit: 4200, angle: 215, survey: 8,  points: 150, mineral: [6, 9],  data: [5, 7],  relic: 0, hazard: 'ice' },
  { id: 'P6', name: 'Tidewrack',cn: '裂潮',   kind: 'rift',    radius: 100, orbit: 5000, angle: 255, survey: 9,  points: 180, mineral: [8, 12], data: [4, 6],  relic: 1, hazard: 'moon' },
  { id: 'P7', name: 'Deepvein', cn: '深脉',   kind: 'ore',     radius: 140, orbit: 6000, angle: 325, survey: 10, points: 200, mineral: [14, 20],data: [3, 5],  relic: 0, hazard: 'deep' },
  { id: 'P8', name: 'Farscribe',cn: '外碑',   kind: 'monolith',radius: 90,  orbit: 7000, angle: 10,  survey: 11, points: 240, mineral: [5, 8],  data: [8, 11], relic: 2, hazard: 'cold' },
];

SD.PRICES = {
  mineral: SD.CONFIG.PRICE_MINERAL,
  data: SD.CONFIG.PRICE_DATA,
  relic: SD.CONFIG.PRICE_RELIC,
};
