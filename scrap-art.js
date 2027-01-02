/* Scrap art: every picture in Scrapyard Scramble, made by code, all our own designs.

   How it works
   1. COLOURS   ramps of 7 shades, dark to light, whose hue drifts as they lighten. Nothing is drawn in a colour outside them.
   2. MODELS    robots, vehicles, guns, buildings and most small things are little solid models (boxes, rods, balls). `render` looks at
                one from above at a slant, pixel by pixel: each pixel finds the solid in front, takes a shade from the ramp by how that face
                lies to the light (always top left), sees whether something else shades it, and then an edge pass puts in what a pixel
                artist would: lit top edges, dark creases, a dark outline. No pixel is ever half see-through, except the flat cast shadow.
                `marks` are small hand-made pixel pictures (eyes, lamps, hatches) pinned to a point of a model.
   3. EFFECTS   blasts, smoke and flames are painted blob by blob with the fire and smoke ramps.
   4. GROUND    each look has textures of 256 x 256 (wrapping), made once. `paintGround` works out what kind each pixel is, with worn
                edges between kinds, then shades shores, cliffs, roads and pits by how far the pixel is from an edge. Only the place on
                the map decides a pixel, so pieces painted apart fit together.
   Sprites are made the first time they're wanted and kept on a few shared canvases (`store`). */
(function () {
'use strict';

// ---------- 1. colours ----------
const ink = text => { const n = parseInt(text, 16); return (0xff000000 | (n & 255) << 16 | (n >> 8 & 255) << 8 | n >> 16) >>> 0; };
const ramp = text => Uint32Array.from(text.split(' ').map(ink));
const RAMPS = {
  orange: ramp('3b0f1c 741f1a b03a12 de5f0e f98d1c ffbd48 ffeda6'),
  teal: ramp('07222f 0a424d 0d676c 159089 2dbda3 76e4c1 d8fde6'),
  grey: ramp('1f2029 363942 545860 767b7e 9b9f9c c2c2b7 e9e7d6'),
  steel: ramp('151722 292e3d 444d5f 667484 8f9ea8 bccacb eef6ee'),
  iron: ramp('0c0d14 191c27 292f3d 3e4757 596577 828f9b b7c4c6'),
  track: ramp('0a090d 17161a 27252a 3a373a 514d4c 6f6a61 969080'),
  rust: ramp('240f12 47201b 723822 9c562a c27a38 e0a655 f7d48c'),
  brass: ramp('2e180d 5e3612 925e16 c38d22 e8ba3b fbe070 fff8c2'),
  red: ramp('2e0817 5f0f1d 961c1c c93421 ea5a35 fb8c5c ffc79c'),
  hot: ramp('3a0a14 86170f cf3708 f8700a ffae22 ffe45e fffcdc'),
  smoke: ramp('1a171e 2e2a32 48434c 676167 8a8382 b0a9a0 d8d1c1'),
  glass: ramp('0a1830 12355c 1a5f93 2b95c6 5fcbe8 a8f0f6 f2ffff'),
  lamp: ramp('4a2410 86480f c87d14 f2b52a ffdd5c fff3a4 fffde6'),
  green: ramp('0b2418 14452a 23703a 47a046 86ca57 c4ea7c f1fdc0'),
  concrete: ramp('211f2a 3a3843 57555d 78756f 9a968b bcb7a6 ddd9c6'),
  brick: ramp('270f16 4a1d1f 6f2f29 944536 b66347 d28a65 ebb991'),
  tan: ramp('2b1a1b 513427 7b5335 a57646 c89b5d e3c080 f7e3ae'),
  snow: ramp('243056 3d5485 5f80b4 8fb0d6 bcd6ec e0eff8 ffffff'),
  leaf: ramp('0b1f1e 133a27 1f5b2c 387f31 64a63a 9cca4e d8ec82'),
  bark: ramp('1d1117 372022 573529 7a5033 9f7344 c49c62 e5c78e'),
  basalt: ramp('120d17 211925 342938 4b3c4b 67545f 887379 b09b97'),
  burnt: ramp('0c090d 191419 28201f 3c302b 55433a 745e4d 9a8269'),
  violet: ramp('1b0f2e 351c57 573088 8250b8 ae7fdd d4b3f4 f5e9ff'),
};
const SIDE_RAMP = side => side === 0 ? RAMPS.orange : side === 1 ? RAMPS.teal : RAMPS.grey;
const INK = ink('100b14'), SHADE = (118 << 24 | 0x1c0a10) >>> 0;
const clampTone = tone => tone < 0 ? 0 : tone > 6 ? 6 : tone;

// ---------- small tools ----------
const hash = (a, b, c) => { let n = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1911520717) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return (n ^ n >>> 16) >>> 0; };
const chance = (a, b, c) => hash(a, b, c) / 4294967296;
const dice = seed => { let n = seed * 7919 + 17 | 0; return () => { n = n + 0x6D2B79F5 | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const makeCanvas = (w, h) => { const cv = document.createElement('canvas'); cv.width = Math.max(1, w); cv.height = Math.max(1, h); return cv; };

// A picture while it's being made: 32-bit pixels and the point that goes on the thing's place
class Pad {
  constructor(w, h, ox, oy) { this.w = w; this.h = h; this.ox = ox || 0; this.oy = oy || 0; this.px = new Uint32Array(w * h); }
  set(x, y, colour) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = colour; }
  get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.px[y * this.w + x] : 0; }
  rect(x, y, w, h, colour) { for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) this.set(a, b, colour); }
  line(x0, y0, x1, y1, colour) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.set(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), colour);
  }
  // rows of characters; `colours` says what each stands for, anything else is left alone
  stamp(rows, x, y, colours) { rows.forEach((row, b) => { for (let a = 0; a < row.length; a++) { const colour = colours[row[a]]; if (colour !== undefined) this.set(x + a, y + b, colour); } }); }
  over(other, x, y) { for (let b = 0; b < other.h; b++) for (let a = 0; a < other.w; a++) { const colour = other.px[b * other.w + a]; if (colour >>> 24 === 255 || colour && !this.get(x + a, y + b)) this.set(x + a, y + b, colour); } }
  outline(colour) {
    const was = this.px.slice(), w = this.w, solid = (x, y) => x >= 0 && y >= 0 && x < w && y < this.h && was[y * w + x] >>> 24 === 255;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < w; x++) if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) this.px[y * w + x] = colour;
    return this;
  }
  // a flat shadow thrown down and to the right of what's solid
  shadow(dx, dy) {
    const was = this.px.slice(), w = this.w;
    for (let y = dy; y < this.h; y++) for (let x = dx; x < w; x++) if (!was[y * w + x] && was[(y - dy) * w + x - dx] >>> 24 === 255) this.px[y * w + x] = SHADE;
    return this;
  }
  trim() {
    let x0 = this.w, y0 = this.h, x1 = -1, y1 = -1;
    for (let y = 0, i = 0; y < this.h; y++) for (let x = 0; x < this.w; x++, i++) if (this.px[i]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return new Pad(1, 1, 0, 0);
    const out = new Pad(x1 - x0 + 1, y1 - y0 + 1, this.ox - x0, this.oy - y0);
    for (let y = 0; y < out.h; y++) out.px.set(this.px.subarray((y + y0) * this.w + x0, (y + y0) * this.w + x1 + 1), y * out.w);
    return out;
  }
  copy() { const out = new Pad(this.w, this.h, this.ox, this.oy); out.px.set(this.px); return out; }
}

// Shared canvases that sprites are packed on, in rows
const SHEET = 512;
let sheets = [];
function onCanvas(pad, cv, x, y) {
  const c = cv.getContext('2d'), data = c.createImageData(pad.w, pad.h);
  new Uint32Array(data.data.buffer).set(pad.px); c.putImageData(data, x, y);
}
function store(pad) {
  if (pad.w > SHEET / 2 || pad.h > SHEET / 2) return alone(pad);
  const w = pad.w + 1, h = pad.h + 1;
  for (const sheet of sheets) {
    for (const row of sheet.rows) if (h <= row.h && h > row.h - 7 && row.x + w <= SHEET) return put(sheet, row);
    if (sheet.y + h <= SHEET) { const row = { x: 0, y: sheet.y, h: Math.min(h + 3, SHEET - sheet.y) }; sheet.y += row.h; sheet.rows.push(row); return put(sheet, row); }
  }
  sheets.push({ cv: makeCanvas(SHEET, SHEET), rows: [], y: 0 }); return store(pad);
  function put(sheet, row) { const x = row.x; row.x += w; onCanvas(pad, sheet.cv, x, row.y); return { cv: sheet.cv, sx: x, sy: row.y, w: pad.w, h: pad.h, ox: pad.ox, oy: pad.oy }; }
}
function alone(pad) { const cv = makeCanvas(pad.w, pad.h); onCanvas(pad, cv, 0, 0); return { cv, sx: 0, sy: 0, w: pad.w, h: pad.h, ox: pad.ox, oy: pad.oy }; }

// ---------- 2. models ----------
/* A model's own directions: x forwards (to the right on the screen when it faces east), y to its right hand, z up. 1 = one art pixel.
   A material is { ramp, lift (lighter or darker), glow (shines by itself), paint(x, y, z, nx, ny, nz) } ; paint is given the place on the part
   (from its middle) and which way the face looks, and answers how much lighter or darker, or sets `swap` to another ramp. */
let swap = null, hitX = 0, hitY = 0, hitZ = 0, hitFace = 0;
const plain = (ramp, lift, paint) => ({ ramp, lift: lift || 0, glow: false, paint: paint || null });
const shine = (ramp, tone) => ({ ramp, lift: tone, glow: true, paint: null });

class Model {
  constructor() { this.parts = []; this.marks = []; this.flat = false; }
  // a box; `more`: front, back, side, left, right = how far that wall leans in by the top ; corner = corners cut off (from above) ;
  // nose, tail = front or back corners cut off (from the side), noseLow, tailLow likewise at the bottom
  box(mat, x0, x1, y0, y1, z0, z1, more) {
    const o = more || {}, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, hx = (x1 - x0) / 2, hy = (y1 - y0) / 2, hz = (z1 - z0) / 2, planes = [];
    const add = (nx, ny, nz, px, py, pz) => { const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l; planes.push(nx, ny, nz, nx * px + ny * py + nz * pz); };
    add(0, 0, 1, 0, 0, hz); add(0, 0, -1, 0, 0, -hz);
    add(2 * hz, 0, o.front || 0, hx, 0, -hz); add(-2 * hz, 0, o.back || 0, -hx, 0, -hz);
    add(0, 2 * hz, o.right || o.side || 0, 0, hy, -hz); add(0, -2 * hz, o.left || o.side || 0, 0, -hy, -hz);
    if (o.corner) for (const sx of [1, -1]) for (const sy of [1, -1]) add(sx, sy, 0, sx * hx, sy * (hy - o.corner), 0);
    if (o.nose) add(1, 0, 1, hx, 0, hz - o.nose); if (o.tail) add(-1, 0, 1, -hx, 0, hz - o.tail);
    if (o.noseLow) add(1, 0, -1, hx, 0, -hz + o.noseLow); if (o.tailLow) add(-1, 0, -1, -hx, 0, -hz + o.tailLow);
    if (o.edge) { add(0, 1, 1, 0, hy, hz - o.edge); add(0, -1, 1, 0, -hy, hz - o.edge); }
    this.parts.push({ shape: 0, mat, cx, cy, cz, reach: Math.hypot(hx, hy, hz), planes, curved: false }); return this;
  }
  ball(mat, x, y, z, rx, ry, rz) { ry = ry || rx; rz = rz || rx; this.parts.push({ shape: 1, mat, cx: x, cy: y, cz: z, reach: Math.max(rx, ry, rz), rx, ry, rz, curved: true }); return this; }
  rod(mat, ax, ay, az, bx, by, bz, r0, r1) {
    if (r1 === undefined) r1 = r0;
    const long = Math.hypot(bx - ax, by - ay, bz - az) || 1;
    this.parts.push({ shape: 2, mat, cx: (ax + bx) / 2, cy: (ay + by) / 2, cz: (az + bz) / 2, reach: long / 2 + Math.max(r0, r1), ux: (bx - ax) / long, uy: (by - ay) / long, uz: (bz - az) / long, half: long / 2, r0, slope: (r1 - r0) / long, curved: true }); return this;
  }
  // a small pixel picture pinned to a point
  mark(x, y, z, rows, colours, near) { this.marks.push({ x, y, z, rows, colours, near: near === undefined ? 2 : near }); return this; }
  // everything added by `make` is turned about z by `angle` and moved
  place(dx, dy, dz, make) {
    const from = this.parts.length, marks = this.marks.length; make(this);
    for (let i = from; i < this.parts.length; i++) { const part = this.parts[i]; part.cx += dx; part.cy += dy; part.cz += dz; }
    for (let i = marks; i < this.marks.length; i++) { const mark = this.marks[i]; mark.x += dx; mark.y += dy; mark.z += dz; }
    return this;
  }
}

/* Where the line o + t * d leaves a part at its upper end (the side we see), or -1e9 if it misses. Sets hitX, hitY, hitZ (the face's direction). */
function meet(part, ox, oy, oz, dx, dy, dz) {
  ox -= part.cx; oy -= part.cy; oz -= part.cz;
  if (part.shape === 0) {
    const planes = part.planes; let top = 1e9, low = -1e9, face = 0;
    for (let i = 0; i < planes.length; i += 4) {
      const along = planes[i] * dx + planes[i + 1] * dy + planes[i + 2] * dz, gap = planes[i + 3] - planes[i] * ox - planes[i + 1] * oy - planes[i + 2] * oz;
      if (along > 1e-7) { const t = gap / along; if (t < top) { top = t; face = i; } }
      else if (along < -1e-7) { const t = gap / along; if (t > low) low = t; }
      else if (gap < 0) return -1e9;
      if (low > top) return -1e9;
    }
    hitX = planes[face]; hitY = planes[face + 1]; hitZ = planes[face + 2]; hitFace = face >> 2; return top;
  }
  if (part.shape === 1) {
    const ax = 1 / (part.rx * part.rx), ay = 1 / (part.ry * part.ry), az = 1 / (part.rz * part.rz);
    const a = dx * dx * ax + dy * dy * ay + dz * dz * az, b = ox * dx * ax + oy * dy * ay + oz * dz * az, k = ox * ox * ax + oy * oy * ay + oz * oz * az - 1, under = b * b - a * k;
    if (under < 0) return -1e9;
    const t = (-b + Math.sqrt(under)) / a, nx = (ox + t * dx) * ax, ny = (oy + t * dy) * ay, nz = (oz + t * dz) * az, l = Math.hypot(nx, ny, nz) || 1;
    hitX = nx / l; hitY = ny / l; hitZ = nz / l; hitFace = 0; return t;
  }
  const { ux, uy, uz, half, slope } = part, mid = part.r0 + slope * half, s0 = ox * ux + oy * uy + oz * uz, du = dx * ux + dy * uy + dz * uz, kk = 1 + slope * slope;
  const a = dx * dx + dy * dy + dz * dz - du * du * kk, b = ox * dx + oy * dy + oz * dz - s0 * du * kk - mid * slope * du, k = ox * ox + oy * oy + oz * oz - s0 * s0 * kk - 2 * mid * slope * s0 - mid * mid;
  let best = -1e9;
  const under = b * b - a * k;
  if (under >= 0 && Math.abs(a) > 1e-9) {
    const root = Math.sqrt(under);
    for (let sign = 1; sign >= -1; sign -= 2) {
      const t = (-b + sign * root) / a, s = s0 + t * du;
      if (t > best && s >= -half && s <= half && mid + slope * s >= 0) {
        best = t; hitFace = 0;
        const nx = ox + t * dx - s * ux, ny = oy + t * dy - s * uy, nz = oz + t * dz - s * uz, l = Math.hypot(nx, ny, nz) || 1; hitX = nx / l; hitY = ny / l; hitZ = nz / l;
      }
    }
  }
  if (Math.abs(du) > 1e-7) for (let end = -1; end <= 1; end += 2) {
    const t = (end * half - s0) / du; if (t <= best) continue;
    const px = ox + t * dx - end * half * ux, py = oy + t * dy - end * half * uy, pz = oz + t * dz - end * half * uz, r = mid + slope * end * half;
    if (px * px + py * py + pz * pz <= r * r) { best = t; hitFace = end < 0 ? 1 : 2; hitX = end * ux; hitY = end * uy; hitZ = end * uz; }
  }
  return best;
}

const LIGHT = [-0.56, -0.40, 0.725], HIGH_SUN = [-0.44, -0.27, 0.856];   // shadows on the ground are kept short, as if the sun were higher
/* Draws a model. view: turn (radians, clockwise), ky (how much ground depth shows), kz (how much height shows), scale,
   shadow (false for none, or the height it falls on), burn (a wreck: everything charred), outline (false for none), box (fixed size: {w, h, ox, oy}) */
function render(model, view) {
  const turn = view.turn || 0, ky = view.ky || 0.74, kz = view.kz || 0.76, scale = view.scale || 1, co = Math.cos(turn), si = Math.sin(turn);
  const floor = typeof view.shadow === 'number' ? view.shadow : 0, castsShadow = view.shadow !== false, burn = view.burn;
  const spots = model.parts.map(part => ({ x: (part.cx * co - part.cy * si) * scale, y: ((part.cx * si + part.cy * co) * ky - part.cz * kz) * scale, r: part.reach * scale, down: part.reach * scale * Math.hypot(ky, kz) }));
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  spots.forEach((spot, i) => { const high = castsShadow ? Math.max(0, model.parts[i].cz + model.parts[i].reach - floor) * scale : 0; x0 = Math.min(x0, spot.x - spot.r); y0 = Math.min(y0, spot.y - spot.down); x1 = Math.max(x1, spot.x + spot.r + high * 0.8); y1 = Math.max(y1, spot.y + spot.down + high * 1.2); });
  const box = view.box, ox = box ? box.ox : Math.ceil(-x0) + 3, oy = box ? box.oy : Math.ceil(-y0) + 3, w = box ? box.w : ox + Math.ceil(x1) + 4, h = box ? box.h : oy + Math.ceil(y1) + 4;
  const pad = new Pad(w, h, ox, oy), size = w * h, depth = new Float32Array(size).fill(-1e9), tones = new Float32Array(size), owner = new Int16Array(size).fill(-1), faces = new Int8Array(size), ramps = new Array(size);
  const dy3 = kz / ky, dxo = dy3 * si, dyo = dy3 * co, lx = LIGHT[0] * co + LIGHT[1] * si, ly = -LIGHT[0] * si + LIGHT[1] * co, lz = LIGHT[2];
  const normals = new Float32Array(size * 3);
  for (let p = 0; p < model.parts.length; p++) {
    const part = model.parts[p], spot = spots[p];
    const ax = Math.max(0, Math.floor(ox + spot.x - spot.r)), bx = Math.min(w - 1, Math.ceil(ox + spot.x + spot.r)), ay = Math.max(0, Math.floor(oy + spot.y - spot.down)), by = Math.min(h - 1, Math.ceil(oy + spot.y + spot.down));
    for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) {
      const wx = (x + 0.5 - ox) / scale, wy = (y + 0.5 - oy) / scale / ky, t = meet(part, wx * co + wy * si, -wx * si + wy * co, 0, dxo, dyo, 1), i = y * w + x;
      if (t > depth[i] && t >= -0.01) { depth[i] = t; owner[i] = p; faces[i] = hitFace; normals[i * 3] = hitX; normals[i * 3 + 1] = hitY; normals[i * 3 + 2] = hitZ; }
    }
  }
  const gx = HIGH_SUN[0] * co + HIGH_SUN[1] * si, gy = -HIGH_SUN[0] * si + HIGH_SUN[1] * co, gz = HIGH_SUN[2];
  const shaded = (px, py, pz, lx, ly, lz) => { for (const part of model.parts) { if (part.mat.glow) continue;
    const ex = part.cx - px, ey = part.cy - py, ez = part.cz - pz, along = ex * lx + ey * ly + ez * lz; if (along < -part.reach || ex * ex + ey * ey + ez * ez - along * along > part.reach * part.reach) continue;
    if (meet(part, px, py, pz, lx, ly, lz) > 0.9) return true; } return false; };
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const wx = (x + 0.5 - ox) / scale, wy = (y + 0.5 - oy) / scale / ky;
    if (owner[i] < 0) {
      if (castsShadow) { const sy3 = wy + floor * dy3; if (shaded(wx * co + sy3 * si, -wx * si + sy3 * co, floor, gx, gy, gz)) pad.px[i] = SHADE; }
      continue;
    }
    const part = model.parts[owner[i]], mat = part.mat, t = depth[i], px = wx * co + wy * si + t * dxo, py = -wx * si + wy * co + t * dyo, nx = normals[i * 3], ny = normals[i * 3 + 1], nz = normals[i * 3 + 2];
    const facing = nx * lx + ny * ly + nz * lz; let tone;
    swap = null;
    if (mat.glow) tone = mat.lift + (part.curved ? facing * 1.4 : 0);
    else {
      tone = 2.35 + facing * (facing > 0 ? 2.75 : 1.7) + mat.lift;
      if (facing > 0.05 && shaded(px + nx * 0.3, py + ny * 0.3, t + nz * 0.3, lx, ly, lz)) tone -= 1.5;
    }
    if (mat.paint) tone += mat.paint(px - part.cx, py - part.cy, t - part.cz, nx, ny, nz);
    if (part.curved && !mat.glow) tone += (x + y & 1) ? 0.11 : -0.11;
    ramps[i] = swap || mat.ramp; tones[i] = tone;
    if (view.soot) { const grime = blotch(px + 11, py - t + 211, 11), hole = blotch(px + 71, py - t * 1.4 + 171, 7); if (mat.glow) tone -= 3; if (grime > 0.56) tone -= 1.3; if (hole > 0.8) { ramps[i] = RAMPS.burnt; tone = hole > 0.84 ? 0 : 3.4; } tones[i] = tone; }
    if (burn) { const spot3 = blotch(px + 40, py + t + 40, 5); ramps[i] = spot3 > 0.62 ? RAMPS.rust : RAMPS.burnt; tones[i] = tone * 0.72 + (spot3 > 0.3 ? 0 : -1); }
  }
  // the edge pass
  const gap = 2.2;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const p = owner[i];
    if (p < 0) {
      if (view.outline === false) continue;
      const below = y + 1 < h ? owner[i + w] : -1, right = x + 1 < w ? owner[i + 1] : -1, above = y ? owner[i - w] : -1, left = x ? owner[i - 1] : -1;
      if (above >= 0 || left >= 0) pad.px[i] = INK; else if (below >= 0) pad.px[i] = ramps[i + w][0]; else if (right >= 0) pad.px[i] = ramps[i + 1][0];
      continue;
    }
    let tone = tones[i]; const z = depth[i];
    if (!model.parts[p].mat.glow) {
      const up = y ? depth[i - w] : -1e9, left = x ? depth[i - 1] : -1e9, right = x + 1 < w ? depth[i + 1] : -1e9, down = y + 1 < h ? depth[i + w] : -1e9;
      const behind = (up > z + gap && owner[i - w] !== p) || (left > z + gap && owner[i - 1] !== p) || (right > z + gap && owner[i + 1] !== p) || (down > z + gap && owner[i + w] !== p);
      if (behind) tone = Math.min(tone - 1.4, 1.2);
      else {
        if ((up < z - gap || left < z - gap) && tone > 1.6) tone += 0.9;
        else if (!model.parts[p].curved && y + 1 < h && owner[i + w] === p && faces[i + w] !== faces[i] && normals[i * 3 + 2] > 0.6) tone += 1;
        if (right < -1e8 && tone > 1) tone -= 0.8;
      }
    }
    pad.px[i] = ramps[i][clampTone(Math.round(tone))];
  }
  for (const mark of model.marks) {
    const mx = (mark.x * co - mark.y * si) * scale + ox, my = ((mark.x * si + mark.y * co) * ky - mark.z * kz) * scale + oy, wide = mark.rows[0].length, tall = mark.rows.length;
    const left = Math.round(mx - wide / 2), top = Math.round(my - tall / 2), cx = Math.floor(mx), cy = Math.floor(my);
    if (cx < 0 || cy < 0 || cx >= w || cy >= h || depth[cy * w + cx] > mark.z + mark.near) continue;
    for (let b = 0; b < tall; b++) for (let a = 0; a < wide; a++) {
      const colour = mark.colours[mark.rows[b][a]], x = left + a, y = top + b; if (colour === undefined || x < 0 || y < 0 || x >= w || y >= h) continue;
      const i = y * w + x; if (owner[i] < 0 && !mark.free || depth[i] > mark.z + mark.near + 1.5) continue;
      pad.px[i] = burn ? RAMPS.burnt[1] : colour;
    }
  }
  return view.keep ? Object.assign(pad, { depth, owner }) : pad;
}

// smooth blotches, 0..1, with patches about `size` across
function blotch(x, y, size) {
  x /= size; y /= size; const a = Math.floor(x), b = Math.floor(y); let u = x - a, v = y - b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return (chance(a, b, 7) * (1 - u) + chance(a + 1, b, 7) * u) * (1 - v) + (chance(a, b + 1, 7) * (1 - u) + chance(a + 1, b + 1, 7) * u) * v;
}

// ---------- materials ----------
// how far a number is from the nearest multiple of `every`
const near = (v, every) => Math.abs(v - Math.round(v / every) * every);
const worn = (x, y, z) => blotch(x * 1.3 + 50, y * 1.3 + z + 50, 4) > 0.74 ? -1 : 0;
const STEEL = plain(RAMPS.steel, 0, worn), DARK = plain(RAMPS.iron, 0), IRON = plain(RAMPS.iron, 0.7, worn), RUBBER = plain(RAMPS.track, 0.4), BRASS = plain(RAMPS.brass, 0), RED = plain(RAMPS.red, 0.3), TIP = plain(RAMPS.concrete, 1.2), RUSTY = plain(RAMPS.rust, 0.2, worn);
const GLASS = plain(RAMPS.glass, 1), EYE = shine(RAMPS.lamp, 4.6), BEAM = shine(RAMPS.glass, 4.4), HOTEND = shine(RAMPS.hot, 4);
const YELLOW = plain(RAMPS.brass, 0.5, worn);
const STRIPES = plain(RAMPS.brass, 0.6, (x, y, z) => { if (((x + y + z * 1.01 + 400) / 2.6 | 0) % 2) { swap = RAMPS.iron; return -1.2; } return 0; });
const TEAM = [-1, 0, 1].map(side => plain(SIDE_RAMP(side), 0.1, worn)), team = side => TEAM[side + 1];
const TEAMDARK = [-1, 0, 1].map(side => plain(SIDE_RAMP(side), -0.9)), teamDark = side => TEAMDARK[side + 1];
// a hull plate: seams and rivets in the top, scuffs
const plateOf = side => plain(SIDE_RAMP(side), 0, (x, y, z, nx, ny, nz) => {
  let t = worn(x, y, z); if (nz > 0.7) { if (near(x + 3, 9) < 0.5) t -= 1; else if (near(y, 7) < 0.55 && near(x, 3) < 0.55) t += 1; } return t;
});
const PLATE = [-1, 0, 1].map(plateOf), plate = side => PLATE[side + 1];
const LAMP_ON = { a: RAMPS.lamp[5], b: RAMPS.lamp[3], k: INK, w: 0xffffffff >>> 0 };

// ---------- robots ----------
const WAVE = [0, 2.6, 0, -2.6];
/* How a robot stands: hip, lift (off the ground), left and right leg swing, arms ('hold' a weapon, 'up'), kick (how far the weapon has been pushed back) */
function stance(pose, frame) {
  const s = { swing: 0, bob: 0, up: false, kick: 0, lean: 0, hop: 0 };
  if (pose === 'walk') { s.swing = WAVE[frame & 3]; s.bob = frame & 1 ? 0.9 : 0; }
  if (pose === 'shoot') s.kick = frame ? 2 : 0;
  if (pose === 'cheer') { s.up = true; s.hop = frame ? 2.5 : 0; }
  if (pose === 'wade') { s.swing = frame ? 2 : -2; s.hop = -5.2; s.bob = frame ? 0.6 : 0; }
  return s;
}
const EYES = { w: RAMPS.lamp[6], y: RAMPS.lamp[4], o: RAMPS.lamp[2], k: INK, c: RAMPS.glass[5], C: RAMPS.glass[3], W: 0xffffffff >>> 0, r: RAMPS.red[4] };

function legs(m, s, mat, wide, hip, foot, thick) {
  const sz = s.hop;
  for (const leg of [-1, 1]) {
    const fx = s.swing * leg, up = Math.max(0, leg * s.swing) * 0.35;
    m.rod(IRON, 0, leg * (wide - 0.4), hip + sz + s.bob, fx * 0.9, leg * wide, 2 + sz + up, thick);
    m.box(mat, fx - foot * 0.75, fx + foot, leg * wide - foot * 0.55, leg * wide + foot * 0.55, sz + up, 2.6 + sz + up, { front: foot * 0.45 });
  }
}
function arm(m, mat, hand, x0, y0, z0, x1, y1, z1, thick) {
  m.rod(IRON, x0, y0, z0, x1, y1, z1, thick * 0.72); m.ball(mat, x0, y0, z0, thick * 1.45); m.ball(hand, x1, y1, z1, thick * 1.1);
}

const ROBOTS = {
  // small and eager: one-eyed egg head, whip antenna, thin legs, little popgun
  scout(m, side, s) {
    const z = s.hop + s.bob;
    legs(m, s, DARK, 2, 6, 2.6, 0.95);
    m.box(team(side), -2, 2.2, -2.9, 2.9, 5.4 + z, 10 + z, { side: -0.6, front: 0.4 });
    m.box(STEEL, 2, 2.8, -1.5, 1.5, 6.6 + z, 9 + z);
    m.ball(team(side), 0, 0, 14 + z, 4.3, 4.6, 4.3); m.rod(STEEL, 0, 0, 10 + z, 0, 0, 11.5 + z, 1.5);
    m.rod(DARK, 2.6, 0, 14 + z, 4.7, 0, 14 + z, 3, 2.7); m.mark(5, 0, 14 + z, ['.ww.', 'wWkw', 'wkkw', '.wy.'], EYES, 1.5);
    m.rod(IRON, -2.2, -2.4, 17 + z, -3.6, -3, 24.5 + z, 0.55); m.ball(shine(RAMPS.red, 4.4), -3.6, -3, 25 + z, 1.25);
    if (s.up) { arm(m, team(side), DARK, 0, -3.4, 9 + z, 1, -6, 15 + z, 1.05); arm(m, team(side), DARK, 0, 3.4, 9 + z, 1, 6, 15 + z, 1.05); return; }
    arm(m, team(side), DARK, 0, -3.5, 9 + z, 2.5, -4, 6.6 + z, 1.05);
    arm(m, team(side), DARK, 0, 3.5, 9 + z, 4 - s.kick, 3.6, 8.4 + z, 1.05); m.rod(DARK, 3 - s.kick, 3.6, 9 + z, 8.4 - s.kick, 3.4, 9 + z, 1.15);
  },
  // a barrel with a bucket on top, hugging a fat brass rivet gun with a drum
  rivet(m, side, s) {
    const z = s.hop + s.bob;
    legs(m, s, DARK, 2.7, 6, 3.2, 1.4);
    m.rod(team(side), 0, 0, 5 + z, 0, 0, 12 + z, 4.3, 4.7); m.rod(STEEL, 0, 0, 7.4 + z, 0, 0, 8.6 + z, 4.75);
    m.box(team(side), -3.6, 3.6, -4, 4, 12.6 + z, 18.6 + z, { side: 0.8, front: 0.6, back: 0.6, corner: 1.2 });
    m.box(STEEL, -4, 4.1, -4.4, 4.4, 17.6 + z, 19.2 + z, { corner: 1.4 });
    m.box(DARK, 3.2, 4, -3.4, 3.4, 13.4 + z, 17.2 + z); m.mark(4.3, 1.7, 15.5 + z, ['yW', 'yy'], EYES, 2.4); m.mark(4.3, -1.7, 15.5 + z, ['yW', 'yy'], EYES, 2.4);
    if (s.up) { arm(m, team(side), STEEL, 0, -5, 11 + z, 1, -7, 17 + z, 1.4); arm(m, team(side), STEEL, 0, 5, 11 + z, 1, 7, 18 + z, 1.4); m.rod(BRASS, -2, 7, 20 + z, 6, 7, 20 + z, 2); return; }
    const k = s.kick;
    arm(m, team(side), STEEL, 0, -5, 11 + z, 5 - k, -1, 7.4 + z, 1.4); arm(m, team(side), STEEL, 0, 5, 11 + z, 3 - k, 4, 7.4 + z, 1.4);
    m.box(BRASS, 1 - k, 9 - k, 1.4, 6, 6.4 + z, 10.8 + z); m.rod(DARK, 9 - k, 3.7, 8.8 + z, 13.4 - k, 3.7, 8.8 + z, 2); m.rod(RED, 4.6 - k, 3.7, 3.2 + z, 4.6 - k, 3.7, 6.6 + z, 2.4);
  },
  // a walking wall: huge shoulders, tiny sunk head, stovepipe of a rocket tube on the right shoulder
  thumper(m, side, s) {
    const z = s.hop + s.bob, k = s.kick;
    legs(m, s, team(side), 4, 7, 4.3, 2);
    m.box(team(side), -4, 4, -6.4, 6.4, 7 + z, 15.5 + z, { side: -1.4, front: -0.6, corner: 1.4 }); m.box(STEEL, 3.8, 5, -3.4, 3.4, 8.4 + z, 12.4 + z);
    m.mark(5.4, 0, 10.4 + z, ['r.r.r'], EYES, 1.6);
    m.box(team(side), -2.6, 3.4, -3, 3, 15 + z, 20 + z, { front: 0.8, back: 1, side: 0.6 }); m.box(DARK, 3, 3.9, -2.5, 2.5, 16.4 + z, 18.4 + z);
    m.mark(4.1, 1.4, 17.4 + z, ['yW'], EYES, 2.4); m.mark(4.1, -1.4, 17.4 + z, ['yW'], EYES, 2.4);
    m.ball(STEEL, 0, -7.6, 14 + z, 3.4, 3, 3.4); m.ball(STEEL, 0, 7.6, 14 + z, 3.4, 3, 3.4);
    if (s.up) { arm(m, team(side), DARK, 0, -8.4, 14 + z, 1, -10, 21 + z, 1.9); arm(m, team(side), DARK, 0, 8.6, 14 + z, 1, 10.4, 21 + z, 1.9); } else {
      arm(m, team(side), DARK, 0, -8.6, 13 + z, 3.6, -7.6, 6.6 + z, 1.9); arm(m, team(side), DARK, 0, 8.8, 13 + z, 4.6 - k, 7.4, 15.6 + z, 1.8); }
    const ty = s.up ? 4.6 : 6.4, tz = (s.up ? 20 : 19.6) + z;
    m.rod(IRON, -7.5 - k, ty, tz, 9 - k, ty, tz, 3); m.rod(YELLOW, 6.4 - k, ty, tz, 9.6 - k, ty, tz, 3.5); m.rod(shine(RAMPS.iron, 0.2), 9 - k, ty, tz, 9.9 - k, ty, tz, 2.3); m.rod(YELLOW, -8.2 - k, ty, tz, -6 - k, ty, tz, 3.4, 3);
    m.ball(RED, 9.4 - k, ty, tz, 1.7);
  },
  // thin, stooped, lamp-headed, holding up a big red horseshoe on a pole
  magnet(m, side, s) {
    const z = s.hop + s.bob, k = s.kick;
    legs(m, s, DARK, 2.3, 7.5, 2.8, 1.05);
    m.box(team(side), -2.2, 2.2, -3.2, 3.2, 6.6 + z, 12.6 + z, { side: -0.8 }); m.rod(BRASS, -2.6, 0, 7 + z, -2.6, 0, 12 + z, 1.9);
    m.rod(STEEL, 0, 0, 12 + z, 0.4, 0, 14 + z, 1.2); m.rod(team(side), 0.2, 0, 13.6 + z, 0.2, 0, 19.4 + z, 4.4, 2.4); m.ball(STEEL, 0.2, 0, 19.6 + z, 1.8);
    m.mark(3.9, 1.6, 15.6 + z, ['cW', 'Cc'], EYES, 2); m.mark(3.9, -1.6, 15.6 + z, ['cW', 'Cc'], EYES, 2);
    // the horseshoe always shows its shape: it's spread across the screen whichever way the robot looks
    const ax = Math.cos(s.turn), ay = -Math.sin(s.turn), hx = s.up ? 0 : 5.4 - k, hy = s.up ? 7.4 : 5.6, hz = (s.up ? 21 : 18) + z, shoe = (mat, a0, h0, a1, h1, r) => m.rod(mat, hx + ax * a0 + h0 * 0.12, hy + ay * a0, hz + h0, hx + ax * a1 + h1 * 0.12, hy + ay * a1, hz + h1, r);
    arm(m, team(side), DARK, 0, 4, 11.6 + z, hx * 0.7, hy, hz - 8, 1.1); arm(m, team(side), DARK, 0, -4, 11.6 + z, s.up ? 1 : 3.4, s.up ? -6.5 : -2, s.up ? 18 + z : 8.6 + z, 1.1);
    m.rod(IRON, hx * 0.5, hy, hz - 12, hx, hy, hz, 0.9);
    shoe(RED, -2.2, 0, 2.2, 0, 1.8); for (const a of [-1, 1]) { shoe(RED, a * 2, 0, a * 3.7, 2.4, 1.8); shoe(RED, a * 3.7, 2.4, a * 3.7, 5.4, 1.8); shoe(TIP, a * 3.7, 5.4, a * 3.7, 9, 1.9); }
  },
  // a boiler suit: welding mask, two fuel bottles on its back, hose and nozzle with a pilot light
  scorcher(m, side, s) {
    const z = s.hop + s.bob, k = s.kick;
    legs(m, s, team(side), 3, 6.4, 3.4, 1.5);
    m.ball(team(side), 0, 0, 9.4 + z, 4, 5, 4.6); m.rod(STEEL, 0, 0, 6.4 + z, 0, 0, 7.4 + z, 4.9);
    for (const y of [-2.7, 2.7]) { m.rod(TIP, -5.4, y, 6.6 + z, -5.4, y, 16 + z, 2.5); m.ball(RED, -5.4, y, 16 + z, 2.5); m.rod(BRASS, -5.4, y, 17.6 + z, -5.4, y, 20 + z, 1); m.rod(RED, -5.4, y, 10.4 + z, -5.4, y, 12.4 + z, 2.7); }
    m.ball(team(side), 0.2, 0, 16 + z, 4, 4.3, 4); m.box(IRON, 1.8, 4.6, -3.4, 3.4, 12.8 + z, 18 + z, { front: 0.9, corner: 1.2 });
    m.mark(5, 0, 16 + z, ['yyWyyy', 'oyyyyo'], EYES, 2.4);
    if (s.up) { arm(m, team(side), DARK, 0, -5, 11.4 + z, 1, -7.4, 17 + z, 1.4); arm(m, team(side), DARK, 0, 5, 11.4 + z, 2, 7.4, 17 + z, 1.4); m.rod(IRON, 1, 7.4, 17.6 + z, 5, 7.4, 23 + z, 1.2); m.ball(HOTEND, 5.6, 7.4, 24.4 + z, 1.6); return; }
    arm(m, team(side), DARK, 0, -5, 11.4 + z, 5 - k, -1, 8 + z, 1.4); arm(m, team(side), DARK, 0, 5, 11.4 + z, 4 - k, 4, 8 + z, 1.4);
    m.rod(IRON, 1 - k, 3.2, 8.6 + z, 9 - k, 3.2, 8.6 + z, 1.3); m.rod(BRASS, 9 - k, 3.2, 8.6 + z, 11.6 - k, 3.2, 8.6 + z, 1.4, 2.5); m.ball(HOTEND, 12.2 - k, 3.2, 8.8 + z, 1.5);
  },
  // no face at all, just one great glowing lens, with cooling fins behind it
  beamer(m, side, s) {
    const z = s.hop + s.bob, k = s.kick;
    legs(m, s, STEEL, 2.6, 7, 3, 1.2);
    m.box(team(side), -2.6, 2.6, -3.8, 3.8, 6.4 + z, 11.8 + z, { side: -0.8, corner: 1 }); m.mark(3.2, 0, 9 + z, ['cCc'], EYES, 1.6);
    m.rod(STEEL, 0, 0, 11 + z, 0, 0, 13.4 + z, 1.7);
    m.box(team(side), -5 - k, 0.5 - k, -3.4, 3.4, 13 + z, 20 + z, { back: 1, corner: 1 }); for (const x of [-4.6, -2.6]) m.box(STEEL, x - 0.5 - k, x + 0.5 - k, -4.4, 4.4, 13.6 + z, 21.6 + z);
    m.rod(team(side), 0 - k, 0, 16.6 + z, 4.4 - k, 0, 16.6 + z, 4, 5.3); m.rod(STEEL, 4.2 - k, 0, 16.6 + z, 5.4 - k, 0, 16.6 + z, 5.5); m.ball(BEAM, 4.8 - k, 0, 16.6 + z, 2.6, 4.2, 4.2);
    m.mark(7.4 - k, -1.4, 18 + z, ['WW', 'W.'], EYES, 2);
    if (s.up) { arm(m, team(side), DARK, 0, -4.6, 11 + z, 1, -7.4, 17.6 + z, 1.2); arm(m, team(side), DARK, 0, 4.6, 11 + z, 1, 7.4, 17.6 + z, 1.2); return; }
    arm(m, team(side), DARK, 0, -4.6, 11 + z, 2.4 + s.swing * 0.5, -5.6, 6.4 + z, 1.2); arm(m, team(side), DARK, 0, 4.6, 11 + z, 2.4 - s.swing * 0.5, 5.6, 6.4 + z, 1.2);
  },
};
function robotPad(kind, side, dir, pose, frame, scale) {
  const m = new Model(), s = stance(pose, frame); s.turn = dir * Math.PI / 4; ROBOTS[kind](m, side, s);
  const pad = render(m, { turn: dir * Math.PI / 4, scale: scale || 1 });
  if (pose !== 'wade') return pad.trim();
  // a ring of water round the legs
  const water = [0xffe8d8b8 >>> 0, 0xffc9a878 >>> 0], rx = (kind === 'thumper' ? 10 : 7.5) + frame, out = new Pad(pad.w + 8, pad.h + 8, pad.ox + 4, pad.oy + 4);
  for (let i = 0; i < pad.px.length; i++) if (pad.px[i] === SHADE) pad.px[i] = 0;
  const back = (from, to) => { for (let a = from; a < to; a += 0.09) if (Math.sin(a * 5 + frame * 2) > -0.5) out.set(Math.round(out.ox + Math.cos(a) * rx), Math.round(out.oy + Math.sin(a) * rx * 0.5), water[a * 3 & 1]); };
  back(Math.PI, Math.PI * 2); out.over(pad, 4, 4); back(0, Math.PI);
  return out.trim();
}

// ---------- vehicles ----------
// a track: bars on the run, road wheels on the side; `roll` 0 or 2 moves it along
const trackOf = (long, roll) => plain(RAMPS.track, 0.5, (x, y, z, nx, ny, nz) => {
  if (Math.abs(ny) < 0.5) return ((x + (nz < 0.2 ? -z : 0) + roll + 200) % 4) < 2 ? 1.1 : -0.9;
  const step = 5.4, wheel = x - Math.round(x / step) * step, d = Math.hypot(wheel, z + 0.4);
  if (Math.abs(x) < long / 2 - 2 && d < 2.5) { swap = RAMPS.iron; return d < 1 ? 3.4 : 1.8; }
  return Math.abs(z) > 2.4 ? ((x + roll + 200) % 4 < 2 ? 1 : 0) : -0.6;
});
function tracks(m, long, inner, outer, high, roll) {
  const mat = trackOf(long, roll); for (const s of [-1, 1]) m.box(mat, -long / 2, long / 2, Math.min(s * inner, s * outer), Math.max(s * inner, s * outer), 0, high, { nose: high * 0.42, tail: high * 0.42, noseLow: high * 0.3, tailLow: high * 0.3 });
}
function wheels(m, xs, y, r, wide, roll) {
  for (const x of xs) for (const s of [-1, 1]) {
    m.rod(plain(RAMPS.track, 0.6, (px, py, pz, nx, ny) => Math.abs(ny) > 0.7 ? 0 : (Math.atan2(pz, px) * r + roll + 60) % 3 < 1.5 ? 0.8 : -0.5), x, s * y, r, x, s * (y + wide), r, r);
    m.rod(STEEL, x, s * (y + wide), r, x, s * (y + wide + 0.5), r, r * 0.5);
  }
}
const LAMPS = ['bb', 'ba'];
const VEHICLES = {
  buggy(m, side, roll) {
    wheels(m, [-7, 7.4], 5, 3.5, 3.4, roll);
    m.box(DARK, -9, 9, -4.6, 4.6, 2.6, 5); m.box(team(side), -9.4, 10.4, -5, 5, 4.6, 7.4, { front: 3.4, side: 0.8 });
    m.box(team(side), 2, 8, -4.4, 4.4, 7, 9, { front: 3.5, side: 0.8 }); m.box(DARK, -5.4, 2, -3.6, 3.6, 7.2, 7.8); m.box(STEEL, -9.4, -5.6, -4, 4, 7, 10.4, { back: 1, side: 0.6 });
    for (const y of [-4.2, 4.2]) { m.rod(STEEL, -5.6, y, 7, -4.8, y, 12.6, 0.7); m.rod(STEEL, -4.8, y, 12.6, 2.6, y, 8.6, 0.7); } m.rod(STEEL, -4.8, -4.2, 12.6, -4.8, 4.2, 12.6, 0.7);
    m.mark(10.2, 3, 6.4, LAMPS, LAMP_ON); m.mark(10.2, -3, 6.4, LAMPS, LAMP_ON); m.rod(IRON, -9, 2, 6, -12, 2, 7, 0.9);
  },
  tank(m, side, roll) {
    tracks(m, 25, 5.4, 9.6, 6.4, roll);
    m.box(plate(side), -11, 11.6, -6.2, 6.2, 3, 8.6, { front: 5, back: 1.6 });
    for (const s of [-1, 1]) m.box(team(side), -11, 9.4, s > 0 ? 5.6 : -9.8, s > 0 ? 9.8 : -5.6, 6.2, 7.6, { front: 1.5 });
    m.box(DARK, -10.6, -5.6, -4, 4, 8.4, 9.4, { back: 0.8 }); m.rod(IRON, -10, 3, 8, -13, 3, 9, 1.1); m.rod(DARK, 0, 0, 8, 0, 0, 9.6, 6);
    m.mark(10, 4, 6.4, LAMPS, LAMP_ON); m.mark(10, -4, 6.4, LAMPS, LAMP_ON);
  },
  bruiser(m, side, roll) {
    tracks(m, 30, 6.6, 12, 7.6, roll);
    m.box(plate(side), -13.6, 14, -7.6, 7.6, 3, 10.4, { front: 5.5, back: 1 }); m.box(STEEL, 11, 15, -7, 7, 3.4, 6.4, { front: 1.6 });
    for (const s of [-1, 1]) { m.box(plate(side), -14, 12.6, s > 0 ? 6.6 : -12.4, s > 0 ? 12.4 : -6.6, 7.2, 9.2, { front: 2.5 }); m.box(STEEL, -12.6, -6.4, s > 0 ? 8 : -11.6, s > 0 ? 11.6 : -8, 9, 11.4); }
    for (const y of [-3.4, 0, 3.4]) m.box(DARK, -13, -8, y - 1.1, y + 1.1, 10.2, 11.2);
    for (const y of [-4.6, 4.6]) { m.rod(IRON, -13, y, 9, -15.6, y, 9.4, 1.5); m.rod(RUSTY, -15.6, y, 9.4, -15.8, y, 13, 1.4); }
    m.rod(DARK, 0, 0, 10, 0, 0, 11.4, 7.4); m.mark(11.4, 5.4, 8.6, LAMPS, LAMP_ON); m.mark(11.4, -5.4, 8.6, LAMPS, LAMP_ON);
  },
  // the heavy one: a second pair of tracks out in front, slab sides, smoke stacks
  crawler(m, side, roll) {
    const mat = trackOf(15, roll), skirt = plate(side);
    for (const s of [-1, 1]) for (const [a, b] of [[-18, -1], [1, 18]]) m.box(mat, a, b, s > 0 ? 8 : -15, s > 0 ? 15 : -8, 0, 9, { nose: 3.6, tail: 3.6, noseLow: 2.6, tailLow: 2.6 });
    m.box(skirt, -16, 16, -9, 9, 4, 12.4, { front: 5, back: 1.4 });
    for (const s of [-1, 1]) { m.box(skirt, -16.4, -2, s > 0 ? 8 : -15.6, s > 0 ? 15.6 : -8, 8.6, 11, { back: 2 }); m.box(skirt, 2, 16, s > 0 ? 8 : -15.6, s > 0 ? 15.6 : -8, 8.6, 11, { front: 3 }); }
    m.box(STRIPES, 15, 18.4, -8, 8, 3, 7, { front: 1.6 }); for (const y of [-5.5, 5.5]) { m.rod(IRON, -15, y, 11, -15.4, y, 18, 1.9); m.rod(RUSTY, -15.4, y, 17, -15.5, y, 19, 2.3); }
    m.box(DARK, -13, -8.6, -3, 3, 12, 13.2); m.rod(DARK, 0, 0, 12, 0, 0, 13.6, 9); m.mark(13.4, 6.4, 9.8, LAMPS, LAMP_ON); m.mark(13.4, -6.4, 9.8, LAMPS, LAMP_ON);
  },
  rocketeer(m, side, roll) {
    wheels(m, [-13, -5.6, 9.4], 6, 3.7, 4, roll);
    m.box(DARK, -16, 15, -6, 6, 3.4, 6); m.box(plate(side), -16.4, 5, -8.4, 8.4, 6, 8.6, { back: 1 });
    m.box(team(side), 5.4, 15.6, -7.6, 7.6, 5, 11, { front: 1, side: 0.5 }); m.box(team(side), 6, 12.4, -7, 7, 10.8, 16.4, { front: 2.4, side: 1 });
    m.box(GLASS, 11, 12.6, -5.4, 5.4, 11.6, 15, { front: 1.5 }); for (const s of [-1, 1]) m.box(GLASS, 7.4, 10.6, s > 0 ? 6.2 : -7, s > 0 ? 7 : -6.2, 11.8, 14.8, { side: 0.3 });
    m.mark(16, 5.4, 8, LAMPS, LAMP_ON); m.mark(16, -5.4, 8, LAMPS, LAMP_ON); m.box(STEEL, 15, 16.6, -7, 7, 4, 6.2); m.rod(IRON, 4.4, -7.6, 8, 4.4, -7.6, 18, 1.1);
    m.rod(DARK, -3.6, 0, 8, -3.6, 0, 9.6, 6);
  },
  hauler(m, side, roll) {
    tracks(m, 21, 7, 11, 7, roll);
    for (const s of [-1, 1]) { m.rod(RUBBER, 12.6, s * 7, 3.8, 12.6, s * 11, 3.8, 3.8); m.rod(STEEL, 12.6, s * 11, 3.8, 12.6, s * 11.5, 3.8, 1.9); }
    const wall = plain(SIDE_RAMP(side), 0, (x, y, z, nx, ny, nz) => {
      let t = worn(x, y, z); if (nz > 0.8) return t + (near(x, 6) < 0.55 ? -1 : near(y, 8) < 0.5 && near(x + 1.5, 3) < 0.5 ? 1 : 0);
      if (Math.abs(ny) > 0.6 && near(x + 4, 6) < 1.7 && z > 1 && z < 3) { swap = RAMPS.iron; return -1; } return t + (near(x + 1, 6) < 0.5 ? -0.8 : 0);
    });
    m.box(wall, -16, 9, -9.4, 9.4, 6, 17, { side: 1.8, back: 1, front: 1 }); m.box(team(side), 8, 17.4, -8, 8, 5, 11, { front: 2.4, side: 1 });
    m.box(GLASS, 8.4, 9.9, -6.4, 6.4, 12, 15, { front: 0.5 }); m.box(STEEL, -12, -2, -4.6, 4.6, 16.8, 18, { corner: 1.4 }); m.box(DARK, -11, -3, -3.6, 3.6, 17.6, 18.3, { corner: 1 }); m.ball(STEEL, 4, 0, 17, 3, 3, 2);
    for (let y = -5; y <= 5; y += 2.5) m.box(DARK, 16, 17, y - 0.7, y + 0.7, 5.6, 9); m.mark(16.4, 6.4, 9.4, LAMPS, LAMP_ON); m.mark(16.4, -6.4, 9.4, LAMPS, LAMP_ON);
  },
  fixer(m, side, roll) {
    wheels(m, [-11.4, -4, 9.6], 5.4, 3.7, 3.8, roll);
    m.box(DARK, -15, 15, -5.4, 5.4, 3.4, 6); m.box(STRIPES, -15.6, 4, -8, 8, 6, 8.4);
    m.box(team(side), 4.6, 15, -7.4, 7.4, 5, 10.6, { front: 1, side: 0.4 }); m.box(team(side), 5, 11.6, -6.8, 6.8, 10.4, 16, { front: 2, side: 1 }); m.box(GLASS, 10.2, 11.8, -5.2, 5.2, 11.2, 14.6, { front: 1.4 });
    for (const s of [-1, 1]) m.box(GLASS, 6.4, 9.4, s > 0 ? 6 : -6.8, s > 0 ? 6.8 : -6, 11.4, 14.4, { side: 0.3 });
    m.box(shine(RAMPS.lamp, roll ? 5 : 2.6), 7, 9, -1.6, 1.6, 16, 18.2); m.box(RUSTY, -15, -10, -7, -2, 8.4, 11.6); m.box(team(side), -9, -3, 3.4, 7.4, 8.4, 11.4);
    // the crane folds back over the bed
    m.rod(DARK, -1, 0, 8, -1, 0, 12, 3.6); m.rod(YELLOW, -1, 0, 12, -14, 0, 21.4, 1.7, 1.2); m.rod(STEEL, -3, 0, 10, -8.6, 0, 16.4, 0.9); m.rod(IRON, -14.4, 0, 21, -14.4, 0, 14, 0.5); m.ball(RED, -14.4, 0, 14, 1.7); m.ball(YELLOW, -14.2, 0, 21.4, 1.8);
    m.mark(15.4, 5, 7.6, LAMPS, LAMP_ON); m.mark(15.4, -5, 7.6, LAMPS, LAMP_ON);
  },
};
// z = how high the turret sits
const TURRETS = {
  buggy: { z: 8, make(m, side, k) { m.rod(DARK, -3, 0, 8, -3, 0, 13, 1.3); m.box(STEEL, -6 - k, 1 - k, -1.9, 1.9, 12.4, 15.6); m.rod(IRON, 1 - k, 0, 14.2, 9.4 - k, 0, 14.2, 1.05); m.box(team(side), -2.4, -1, -4, 4, 12, 17, { side: 1 }); m.box(BRASS, -5, -2, 2, 4, 12, 14.4); } },
  tank: { z: 9, make(m, side, k) {
    m.box(team(side), -6.4, 5.6, -5.2, 5.2, 9.2, 14, { front: 2.4, back: 1, side: 1.2, corner: 2.4 }); m.rod(IRON, 4 - k, 0, 11.6, 16 - k, 0, 11.8, 1.5); m.rod(STEEL, 14 - k, 0, 11.8, 17 - k, 0, 11.8, 2); m.box(STEEL, 3.4, 6.4, -2.2, 2.2, 10, 13.4);
    m.rod(STEEL, -2.4, -1.6, 14, -2.4, -1.6, 15, 2.5); m.rod(DARK, -2.4, -1.6, 15, -2.4, -1.6, 15.4, 1.6); m.rod(IRON, -5, 3.4, 13, -6, 3.6, 21, 0.45); } },
  bruiser: { z: 11, make(m, side, k) {
    m.box(plate(side), -8.6, 7, -7, 7, 11, 17, { front: 3, back: 1, side: 1.6, corner: 3 }); m.box(STEEL, 4.6, 8, -3, 3, 12, 16.4, { front: 0.6 }); m.rod(IRON, 6 - k, 0, 14.2, 20 - k, 0, 14.4, 2.1); m.rod(STEEL, 17.4 - k, 0, 14.4, 21.4 - k, 0, 14.4, 2.8);
    m.rod(STEEL, -3, -2.4, 17, -3, -2.4, 18.6, 3.1); m.rod(DARK, -3, -2.4, 18.6, -3, -2.4, 19, 2.1); m.box(DARK, -11, -8, -5, 5, 12, 15.4); m.mark(3, 4.6, 17.4, ['ba'], LAMP_ON); m.rod(IRON, -7, 5, 16, -8, 5.4, 25, 0.45); } },
  crawler: { z: 13, make(m, side, k) {
    m.box(plate(side), -11, 8, -9, 9, 13, 20, { front: 3.4, back: 1.4, side: 2, corner: 3.4 }); m.box(team(side), -7, 2, -4.6, 4.6, 19.6, 22.4, { corner: 1.6, side: 0.6 }); m.box(DARK, 1.4, 2.4, -3, 3, 20.4, 21.6);
    for (const y of [-3.7, 3.7]) { const kick = y > 0 ? k : k * 0.3; m.box(STEEL, 5, 9, y - 2.5, y + 2.5, 14, 19, { front: 0.6 }); m.rod(IRON, 7 - kick, y, 16.6, 22 - kick, y, 16.8, 2); m.rod(STEEL, 19.4 - kick, y, 16.8, 23.4 - kick, y, 16.8, 2.7); }
    m.rod(STEEL, -4.4, 0, 22.4, -4.4, 0, 23.4, 2.3); m.ball(shine(RAMPS.red, 4.6), -4.4, 0, 24, 1.1); } },
  rocketeer: { z: 9, make(m, side, k) {
    m.rod(DARK, -3, 0, 9, -3, 0, 13, 3); m.box(DARK, -9, 4, -2, 2, 11, 13.6);
    for (const y of [-4.1, 4.1]) { m.rod(plain(RAMPS.concrete, 1.3), -11 - k, y, 15.4, 7 - k, y, 18.4, 3); m.rod(RED, 7 - k, y, 18.4, 12.4 - k, y, 19.3, 3, 0.7); m.rod(team(side), -2 - k, y, 16.9, 1 - k, y, 17.4, 3.3); m.box(RED, -12.4 - k, -8 - k, y - 0.6, y + 0.6, 12, 20.4, { front: 3 }); m.box(RED, -12 - k, -8 - k, y - 5, y + 5, 15, 16, { front: 2 }); } } },
};
const KICK = { buggy: 1.2, tank: 2.4, bruiser: 3, crawler: 3.6, rocketeer: 1.5 };

// ---------- guns ----------
function mount(m, side, r) {
  m.rod(IRON, 0, 0, 0, 0, 0, 2.4, r, r - 0.8); m.rod(team(side), 0, 0, 2.2, 0, 0, 3.8, r - 2); for (let a = 0; a < 6; a++) m.ball(STEEL, Math.cos(a * 1.0472 + 0.5) * (r - 1.3), Math.sin(a * 1.0472 + 0.5) * (r - 1.3), 2.4, 1);
}
const GUNS = {
  popper(m, side, k) {
    mount(m, side, 9); m.rod(DARK, 0, 0, 3, 0, 0, 8, 2.6); m.box(STEEL, -5, 2, -3.4, 3.4, 7.4, 11.4, { back: 1 });
    for (const y of [-2, 2]) { const kick = y > 0 ? k * 2 : 0; m.rod(IRON, 1 - kick, y, 9.8, 13 - kick, y, 10.4, 1.15); m.rod(STEEL, 11.4 - kick, y, 10.3, 13.6 - kick, y, 10.4, 1.6); }
    m.box(team(side), 2, 3.4, -6.4, 6.4, 5, 14, { side: 1.6, front: -1 }); m.rod(BRASS, -3, -5.4, 8.6, -3, -3.4, 8.6, 2.6); m.box(DARK, -7, -4.4, -2, 2, 5, 6.6);
  },
  cannon(m, side, k) {
    mount(m, side, 11); m.rod(DARK, 0, 0, 3, 0, 0, 7, 4); m.box(STEEL, -8 - k * 3, 2 - k * 3, -3.4, 3.4, 7, 13, { back: 1, edge: 1.4 });
    m.rod(IRON, 1 - k * 3, 0, 10.4, 17 - k * 3, 0, 11.4, 2.5, 2.1); m.rod(STEEL, 14 - k * 3, 0, 11.2, 18 - k * 3, 0, 11.5, 3.1); m.box(plate(side), 2, 4, -8, 8, 4, 15, { side: 2, front: -1.4, corner: 0.6 }); m.box(STEEL, 3.4, 5.2, -3, 3, 7.4, 13.4);
    m.box(team(side), -6, 1, 3.4, 5, 5, 11); m.box(team(side), -6, 1, -5, -3.4, 5, 11);
  },
  // a fat bucket of a mortar on two cheeks
  lobber(m, side, k) {
    mount(m, side, 11.5); for (const y of [-6, 6]) { m.box(team(side), -5, 5, y - 1.4, y + 1.4, 3, 11, { front: 3, back: 3 }); m.rod(BRASS, 0, y - 1.8, 9, 0, y + 1.8, 9, 1.6); }
    const b = k * 2; m.ball(IRON, -3, 0, 7.6 - b * 0.6, 5, 4.6, 5); m.rod(IRON, -3, 0, 7 - b, 5.4, 0, 18 - b, 4.4, 4.9); m.rod(STEEL, 4, 0, 16.2 - b, 6, 0, 18.8 - b, 5.5); m.rod(shine(RAMPS.iron, 0), 5.6, 0, 18.3 - b, 6.15, 0, 19 - b, 3.6);
    m.ball(DARK, -8, 6, 3.6, 2.2); m.ball(DARK, -8.6, 2.4, 3.6, 2.2); m.mark(-8.6, 5, 5, ['w'], EYES);
  },
  launcher(m, side, k) {
    mount(m, side, 11); m.rod(DARK, 0, 0, 3, 0, 0, 9, 3.4); m.box(plate(side), -8 - k * 1.5, 6 - k * 1.5, -7, 7, 8, 18, { back: 1, edge: 1.2 }); m.box(DARK, 5 - k * 1.5, 7 - k * 1.5, -7.4, 7.4, 7.6, 18.4);
    for (const y of [-3.6, 3.6]) for (const z of [10.5, 15.4]) { m.rod(shine(RAMPS.iron, 0), 6 - k * 1.5, y, z, 7.3 - k * 1.5, y, z, 2.5); if (!k || y > 0) m.rod(RED, 6, y, z, 10, y, z, 2.3, 0.6); }
    m.box(DARK, -10, -7, -5, 5, 9, 15); m.mark(-1, 0, 18.8, ['ba'], LAMP_ON);
  },
};
function vehiclePad(kind, side, dir, frame, more) { const m = new Model(); VEHICLES[kind](m, side, frame ? 2 : 0); return render(m, Object.assign({ turn: dir * Math.PI / 4 }, more)).trim(); }
function turretPad(kind, side, dir, recoil, more) {
  const t = TURRETS[kind], m = new Model(); t.make(m, side, recoil ? KICK[kind] : 0);
  const pad = render(m, Object.assign({ turn: dir * Math.PI / 4, shadow: false }, more));
  return pad.trim();
}
function gunPad(kind, side, dir, recoil, more) { const m = new Model(); GUNS[kind](m, side, recoil ? 1 : 0); return render(m, Object.assign({ turn: dir * Math.PI / 4 }, more)).trim(); }
function wreckPad(kind) {
  const m = new Model(), dir = hash(kind.length, kind.charCodeAt(0), 3) % 3;
  if (VEHICLES[kind]) { VEHICLES[kind](m, -1, 0); if (TURRETS[kind]) { const from = m.parts.length; TURRETS[kind].make(m, -1, 0); for (let i = from; i < m.parts.length; i++) { m.parts[i].cz -= 3; m.parts[i].cy += 3; } } } else (GUNS[kind] || GUNS.cannon)(m, -1, 0);
  // bits are missing, the rest has sunk
  const left = new Model(); left.parts = m.parts.filter((part, i) => i < 4 || hash(i, kind.length, 9) % 10 > 2);
  const pad = render(left, { turn: dir * Math.PI / 4 + 0.16, burn: true, kz: 0.58 }), glow = RAMPS.hot;
  for (let i = 0; i < 5; i++) { const x = 6 + hash(i, 1, kind.length) % Math.max(1, pad.w - 12), y = 6 + hash(i, 2, kind.length) % Math.max(1, pad.h - 12); if (pad.get(x, y) >>> 24 === 255) { pad.set(x, y, glow[4]); if (pad.get(x + 1, y) >>> 24 === 255) pad.set(x + 1, y, glow[2]); } }
  return pad.trim();
}

// ---------- buildings ----------
/* Seen square on: x across the footprint, y from its back to its front, z up; a wall of height 10 is 7 pixels tall on the screen.
   `live` holds the small things that move: lamps, fans, smoke, drawn over the still picture for each frame. */
const RISE = 0.7;
// walls: seams with rivets, rain streaks, and maybe a row of windows { from, to (height above the wall's middle), every, wide, dark }
const wall = (ramp, lift, windows, seam) => plain(ramp, lift, (x, y, z, nx, ny, nz) => {
  if (nz > 0.7) return (near(x, 11) < 0.5 || near(y, 11) < 0.5 ? -0.9 : 0) + (near(x - 1, 11) < 0.5 && near(y, 3.66) < 0.5 ? 0.9 : 0) + (blotch(x + 90, y + 90, 7) > 0.7 ? -0.7 : 0);
  let t = 0; const across = Math.abs(ny) > 0.5 ? x : y;
  if (windows && z > windows.from && z < windows.to) {
    const a = across - Math.round(across / windows.every) * windows.every;
    if (Math.abs(a) < windows.wide / 2) { const lit = hash(Math.round(across / windows.every) + 50, 3, 1) % 4; swap = lit ? RAMPS.lamp : RAMPS.glass; return (lit ? 2.6 : 0.4) + (z > windows.to - 1.6 ? 0.8 : 0) + (Math.abs(a) < 0.5 ? -1.6 : 0); }
    if (Math.abs(a) < windows.wide / 2 + 1) return -1.4;
  }
  if (near(across, seam || 11) < 0.5) t -= 0.9; else if (near(across - 1, seam || 11) < 0.5 && near(z, 4.3) < 0.75) t += 1;
  const drip = chance(Math.round(across + 300), 5, 5); if (drip > 0.84 && z < drip * 30 - 24) t -= 0.8;
  return t;
});
const ribs = (ramp, lift, every, alongY) => plain(ramp, lift, (x, y, z, nx, ny, nz) => { const v = ((alongY ? y : x) + 400) % every; return (v < 1 ? -1.1 : v < 2 ? 0.7 : 0) + (blotch(x + 70, y + 70, 8) > 0.72 ? -0.7 : 0) + (chance(Math.round(x / 6) + 90, Math.round(y / 6) + 90, 2) > 0.93 ? (swap = RAMPS.rust, 0) : 0); });
const BRICKS = lift => plain(RAMPS.brick, lift, (x, y, z, nx, ny, nz) => { if (nz > 0.7) return 0; const row = Math.floor((z + 200) / 3.2); if ((z + 200) % 3.2 < 1.3) return -0.9; return (x + 200 + (row % 2) * 3) % 6 < 1 ? -0.9 : chance(Math.floor((x + 200 + (row % 2) * 3) / 6), row, 4) > 0.75 ? 0.8 : 0; });
const SHUTTER = plain(RAMPS.steel, 0.5, (x, y, z) => (z + 200) % 3 < 1.45 ? -1.1 : 0.2);
const SLAB = plain(RAMPS.concrete, -0.3, (x, y, z, nx, ny, nz) => nz > 0.7 ? (near(x, 16) < 0.5 || near(y, 16) < 0.5 ? -1 : 0) + (blotch(x + 200, y + 200, 9) > 0.66 ? -0.8 : 0) + (chance(Math.round(x) + 300, Math.round(y) + 300, 1) > 0.975 ? -1 : 0) : -0.3);

class Site extends Model {
  constructor(w, h, side) { super(); this.wide = w; this.deep = h; this.side = side; this.live = []; this.trim = team(side); this.box(SLAB, 1, w - 1, 2, h - 0.5, 0, 2.6); }
  lamp(x, y, z, ramp, beat) { this.live.push({ what: 'lamp', x, y: y - z * RISE, ramp, beat: beat || 0 }); return this; }
  fan(x, y, z, r) { this.rod(STEEL, x, y, z - 3, x, y, z, r + 1.6); this.rod(shine(RAMPS.iron, 0.3), x, y, z, x, y, z + 0.3, r); this.live.push({ what: 'fan', x, y: y - z * RISE, r }); return this; }
  chimney(x, y, z, top, r, mat) { this.rod(mat || BRICKS(0), x, y, z, x, y, top, r, r * 0.8); this.rod(STEEL, x, y, top - 3, x, y, top, r * 0.8 + 0.9); this.rod(shine(RAMPS.iron, 0), x, y, top, x, y, top + 0.3, r * 0.62); this.live.push({ what: 'smoke', x, y: y - top * RISE, r }); return this; }
  pipe(points, r, mat) { for (let i = 1; i < points.length; i++) { const a = points[i - 1], b = points[i]; this.rod(mat || RUSTY, a[0], a[1], a[2], b[0], b[1], b[2], r); this.ball(mat || RUSTY, b[0], b[1], b[2], r + 0.5); } return this; }
  // a way in: frame, shutter, warning stripes on the sill, a lamp at each side
  door(x, y, half, high, z) {
    z = z || 2.6;
    this.box(STEEL, x - half - 4, x + half + 4, y - 3, y + 2.5, z, z + high + 4); this.box(SHUTTER, x - half, x + half, y, y + 2.8, z, z + high); this.box(STRIPES, x - half - 4, x + half + 4, y + 2, y + 3.4, z + high, z + high + 4);
    this.box(this.trim, x - half - 4, x - half, y + 1, y + 3.2, z, z + high); this.box(this.trim, x + half, x + half + 4, y + 1, y + 3.2, z, z + high);
    this.lamp(x - half - 2, y + 3, z + high - 2, RAMPS.red, 0); this.lamp(x + half + 2, y + 3, z + high - 2, RAMPS.red, 2); return this;
  }
  tank(x, y, r, z0, z1, mat) { this.rod(mat || STEEL, x, y, z0, x, y, z1, r); this.ball(mat || STEEL, x, y, z1, r, r, r * 0.45); this.rod(this.trim, x, y, (z0 + z1) / 2 - 1.5, x, y, (z0 + z1) / 2 + 1.5, r + 0.4); return this; }
  sign(x, y, z, rows) { this.box(DARK, x - rows[0].length / 2 - 2, x + rows[0].length / 2 + 2, y - 1, y, z - rows.length / 2 / RISE - 2.6, z + rows.length / 2 / RISE + 2.6); const ramp = SIDE_RAMP(this.side); this.mark(x, y, z, rows, { o: ramp[4], O: ramp[6], d: ramp[2], y: RAMPS.lamp[5], s: RAMPS.steel[5], k: INK, r: RAMPS.red[4] }, 3); return this; }
}
const SIGN_ROBOT = ['....OO....', '.oooooooo.', '.oyyooyyo.', '.oyyooyyo.', 'dooooooood', '.odddddoo.', '.oooooooo.'];
const SIGN_WHEEL = ['..ssssss..', '.sskkkkss.', 'sskkookkss', 'sskookkoss', 'sskoookkss', '.sskkkkss.', '..ssssss..'];
const SIGN_WRENCH = ['ss.....ss', 'sss...sss', '.ssssss..', '...sss...', '.ssssss..', 'sss...sss', 'ss.....ss'];

const BUILDINGS = {
  // home: a squat iron stronghold, four corner drums, a big gate under a command deck
  fort(side) {
    const m = new Site(144, 112, side), hull = wall(RAMPS.concrete, 0, null, 12), keep = wall(SIDE_RAMP(side), 0, { from: -3, to: 2.4, every: 11, wide: 5 });
    m.box(hull, 12, 132, 12, 98, 2, 20, { side: 2, front: 0 });
    m.box(ribs(RAMPS.iron, 0.9, 4, true), 18, 126, 18, 92, 19, 21);
    for (let x = 30; x <= 114; x += 12) if (x < 50 || x > 94) m.box(hull, x - 4, x + 4, 91, 98, 20, 25);
    for (const [x, y, top] of [[15, 21, 26], [129, 21, 26], [17, 92, 31], [127, 92, 31]]) {
      m.rod(hull, x, y, 2, x, y, top, 14.5, 13); m.rod(STEEL, x, y, top - 1, x, y, top + 2, 14.6); m.rod(m.trim, x, y, top + 1, x, y, top + 8, 11.5, 5); m.ball(STEEL, x, y, top + 8, 4.4, 4.4, 2.6);
      m.rod(STRIPES, x, y, top - 7, x, y, top - 4, 13.9);
    }
    for (const x of [17, 127]) { m.box(DARK, x - 4, x + 4, 102, 106, 14, 20); m.rod(IRON, x - 2, 104, 17, x - 2, 112, 15, 1.4); m.rod(IRON, x + 2, 104, 17, x + 2, 112, 15, 1.4); }
    // the command deck
    m.box(keep, 42, 102, 26, 74, 20, 36, { side: 2, front: 2 }); m.box(STEEL, 40, 104, 24, 76, 35, 37.6, { corner: 4 }); m.box(wall(RAMPS.iron, 1, { from: -1.6, to: 3, every: 6, wide: 4 }), 53, 91, 34, 64, 37, 47, { side: 2, front: 2, corner: 3 }); m.box(m.trim, 51, 93, 32, 66, 46, 49, { corner: 5, side: 2, front: 2 });
    m.ball(GLASS, 72, 47, 48, 9, 9, 6); m.rod(STEEL, 86, 38, 48, 86, 38, 66, 0.9); m.lamp(86, 38, 67, RAMPS.red, 1); m.rod(STEEL, 58, 38, 48, 58, 38, 60, 0.9); m.box(STEEL, 54, 62, 37.4, 38.6, 56, 57.4);
    // the gate
    m.box(hull, 48, 96, 88, 106, 2, 27, { front: 1.4 }); m.door(72, 105, 13, 17); m.box(STEEL, 46, 98, 87, 107, 26, 29); m.sign(72, 107.4, 26.6, ['oo.oooo.oo', '.oooooooo.', '..yyooyy..', '..oooooo..', '...o..o...']);
    m.fan(31, 44, 22, 6); m.fan(31, 66, 22, 6); m.box(STEEL, 108, 124, 36, 72, 20, 27, { side: 1 }); for (let y = 41; y < 70; y += 6) m.box(DARK, 110, 122, y, y + 2.6, 26.8, 27.6);
    m.pipe([[104, 46, 20], [104, 46, 29], [112, 46, 29], [112, 46, 24]], 1.8); m.pipe([[24, 78, 20], [24, 78, 25], [44, 78, 25], [44, 74, 25]], 1.8); m.chimney(116, 30, 20, 40, 4.4, RUSTY);
    m.lamp(36, 99, 12, RAMPS.lamp, 0); m.lamp(108, 99, 12, RAMPS.lamp, 0); return m;
  },
  // robots come from here: a brick hall with a saw-tooth glass roof and two stacks
  robotworks(side) {
    const m = new Site(96, 80, side), hall = BRICKS(0.2);
    m.chimney(12, 15, 2, 46, 6); m.chimney(27, 12, 2, 40, 5);
    m.box(hall, 6, 90, 18, 68, 2, 21); m.box(STEEL, 4.6, 91.4, 16.6, 69.4, 20, 22.4);
    for (let i = 0; i < 3; i++) { const y = 21 + i * 15; m.box(ribs(SIDE_RAMP(side), 0, 4), 9, 62, y, y + 14, 22, 33, { left: 11 }); m.box(shine(RAMPS.glass, 3), 11, 60, y + 13.4, y + 14.4, 23.6, 31.4); for (let x = 19; x < 60; x += 8) m.box(STEEL, x, x + 1.4, y + 13.6, y + 15, 23, 32); }
    m.box(wall(RAMPS.iron, 1), 66, 87, 22, 52, 22, 32, { side: 1, front: 1 }); m.fan(76.5, 31, 33.6, 6); m.fan(76.5, 45, 33.6, 4.6);
    for (const x of [16, 80]) { m.box(shine(RAMPS.lamp, 3.4), x - 5, x + 5, 68, 69, 9, 16); m.box(STEEL, x - 6, x + 6, 68, 70, 7.4, 9); m.box(STEEL, x - 0.7, x + 0.7, 68, 69.8, 9, 16); m.box(STEEL, x - 5, x + 5, 68, 69.6, 12, 13); }
    m.box(wall(RAMPS.concrete, 0), 28, 68, 62, 74, 2, 25); m.box(STEEL, 26.6, 69.4, 61, 75, 24, 26.4); m.door(48, 73, 10, 14); m.sign(48, 75.8, 27, SIGN_ROBOT);
    m.pipe([[92, 30, 3], [92, 30, 15], [92, 60, 15], [92, 60, 3]], 2); m.pipe([[4, 40, 3], [4, 40, 17], [4, 62, 17], [4, 62, 3]], 2, IRON); m.tank(83, 62, 6, 20, 32); m.lamp(76, 60, 24, RAMPS.green, 1); return m;
  },
  // vehicles come from here: a wide iron shed with a gantry on its roof and a big roller door
  motorworks(side) {
    const m = new Site(112, 80, side), hall = wall(RAMPS.steel, -0.3, { from: 2, to: 6.4, every: 9, wide: 5 });
    m.box(hall, 6, 86, 14, 68, 2, 25); m.box(ribs(SIDE_RAMP(side), 0, 5), 4, 88, 12, 42, 24, 33, { left: 24 }); m.box(ribs(SIDE_RAMP(side), 0, 5), 4, 88, 42, 71, 24, 33, { right: 22 }); m.box(STEEL, 3, 89, 38, 46, 31.5, 34);
    m.box(hall, 86, 107, 24, 64, 2, 17); m.box(ribs(RAMPS.iron, 1, 4, true), 85, 108.5, 22, 65.6, 16, 18.4);
    m.chimney(98, 31, 17, 47, 4.6, RUSTY); m.chimney(98, 45, 17, 40, 4, RUSTY); m.fan(97, 57, 20, 4);
    // the gantry
    for (const x of [14, 78]) { m.box(YELLOW, x - 2, x + 2, 28, 31, 28, 43); m.box(YELLOW, x - 2, x + 2, 52, 55, 28, 43); m.box(YELLOW, x - 2, x + 2, 26, 57, 42, 45); } m.box(STRIPES, 12, 80, 38, 43, 44, 48); m.box(DARK, 54, 63, 36, 45, 43, 50); m.rod(IRON, 58, 46, 46, 58, 46, 38, 0.6); m.ball(RED, 58, 46, 37, 1.8);
    m.box(wall(RAMPS.concrete, 0), 22, 90, 60, 74, 2, 27); m.box(STEEL, 20.6, 91.4, 59, 75, 26, 28.6); m.door(56, 73, 18, 17); m.sign(56, 75.8, 29.6, SIGN_WHEEL);
    for (const [x, y, n] of [[100, 72, 3], [108, 70, 2]]) for (let i = 0; i < n; i++) m.rod(RUBBER, x, y, 2.6 + i * 3, x, y, 5.2 + i * 3, 4.2), m.rod(DARK, x, y, 5.2 + i * 3, x, y, 5.4 + i * 3, 2);
    m.tank(12, 73, 5.4, 2, 15, RUSTY); m.lamp(31, 75, 14, RAMPS.lamp, 1); m.lamp(81, 75, 14, RAMPS.lamp, 1); m.pipe([[109, 30, 2], [109, 30, 12], [109, 56, 12], [109, 56, 2]], 1.7); return m;
  },
  // a blockhouse with a turning dish (the dish is drawn on top, see DISH)
  radar(side) {
    const m = new Site(64, 64, side);
    m.box(wall(RAMPS.concrete, 0, { from: 0, to: 4.4, every: 9, wide: 5 }), 7, 57, 12, 52, 2, 17, { side: 1 }); m.box(STEEL, 5.6, 58.4, 10.6, 53.4, 16, 18.4, { corner: 3 }); m.box(ribs(SIDE_RAMP(side), 0, 4), 10, 54, 15, 49, 18, 20, { corner: 3 });
    m.rod(wall(RAMPS.iron, 1), 32, 30, 18, 32, 30, 27, 12, 9); m.rod(m.trim, 32, 30, 26, 32, 30, 29, 10); m.rod(STEEL, 32, 30, 29, 32, 30, 33, 3);
    m.box(wall(RAMPS.iron, 1), 42, 56, 38, 54, 2, 24, { front: 1 }); m.box(shine(RAMPS.green, 3.2), 44.5, 53.5, 54, 54.6, 15, 21); m.door(24, 53, 6, 11); m.rod(STEEL, 12, 19, 18, 12, 19, 40, 0.8); m.box(STEEL, 8, 16, 18.6, 19.4, 34, 35.4); m.box(STEEL, 9.4, 14.6, 18.6, 19.4, 30, 31.4); m.lamp(12, 19, 41, RAMPS.red, 0);
    m.pipe([[50, 46, 24], [50, 46, 28], [40, 34, 28], [38, 32, 24]], 1.3, IRON); m.lamp(49, 55, 11, RAMPS.lamp, 1); return m;
  },
  // open-fronted repair shed: awning, lift, pump, spares
  garage(side) {
    const m = new Site(80, 64, side);
    m.box(BRICKS(0), 5, 58, 10, 24, 2, 25); m.box(BRICKS(0), 5, 10, 10, 50, 2, 25); m.box(BRICKS(0), 53, 58, 10, 50, 2, 25);
    m.box(shine(RAMPS.iron, 0.8), 10, 53, 24, 50, 2.6, 3); m.box(STRIPES, 12, 51, 46, 50, 2.8, 4); m.box(ribs(SIDE_RAMP(side), 0, 6), 3, 60, 8, 46, 25, 31, { left: 4, right: 12 });
    m.box(STEEL, 2, 61, 45, 51, 22.6, 27); m.sign(31.5, 51.6, 27, SIGN_WRENCH); for (const x of [5, 58]) m.box(m.trim, x - 3, x + 3, 48, 52, 2, 23);
    m.box(YELLOW, 20, 24, 40, 50, 3, 7); m.box(YELLOW, 39, 43, 40, 50, 3, 7); m.rod(STEEL, 31.5, 45, 3, 31.5, 45, 15, 1.8);
    m.box(wall(RAMPS.concrete, 0, { from: -2, to: 3, every: 8, wide: 5 }), 60, 77, 16, 40, 2, 17); m.box(ribs(RAMPS.rust, 0.3, 4, true), 59, 78.4, 14.6, 41.6, 16.4, 18.6); m.fan(68, 26, 21, 4.6);
    m.box(RED, 64, 71, 50, 55, 2, 13); m.box(shine(RAMPS.lamp, 4.4), 65.4, 69.6, 55, 55.5, 8.4, 11.6); m.rod(RUBBER, 72, 53, 11, 74, 56, 4, 0.8); for (let i = 0; i < 3; i++) m.rod(RUBBER, 72, 45, 2.6 + i * 3, 72, 45, 5.2 + i * 3, 4);
    m.lamp(10, 52, 20, RAMPS.lamp, 0); m.lamp(53, 52, 20, RAMPS.lamp, 2); m.chimney(48, 16, 25, 41, 3, RUSTY); return m;
  },
};
function dishPad(side, frame) {
  const m = new Model(); m.rod(DARK, 0, 0, 0, 0, 0, 5, 2.4); m.rod(STEEL, -3, 0, 6, 1, 0, 9, 3); m.rod(team(side), -1, 0, 8, 4.6, 0, 12.6, 2, 11); m.rod(plain(RAMPS.concrete, 1.4, (x, y, z) => near(Math.hypot(y, z), 4) < 0.6 ? -1 : 0), 4.4, 0, 12.4, 5, 0, 12.9, 11, 11.2); m.rod(STEEL, 5, 0, 13, 11, 0, 18, 0.9); m.ball(RED, 11, 0, 18, 1.8);
  return render(m, { turn: frame * Math.PI / 4, ky: 0.8, kz: 0.8, shadow: false });
}
const buildingBase = {};   // the still picture for each kind, side and state, kept while its frames are made
function buildingStill(kind, side, state) {
  const key = kind + side + state; if (buildingBase[key]) return buildingBase[key];
  const m = BUILDINGS[kind](side), box = { w: m.wide + 30, h: m.deep + 50, ox: 10, oy: 34 };
  const pad = state === 2 ? ruin(m, box, side) : render(m, { ky: 1, kz: RISE, box, soot: state });
  return (buildingBase[key] = { pad, live: m.live });
}
function buildingPad(kind, side, state, frame) {
  const { pad: still, live } = buildingStill(kind, side, state), pad = still.copy();
  if (state < 2) live.forEach((thing, n) => {
    const x = Math.round(pad.ox + thing.x), y = Math.round(pad.oy + thing.y);
    if (thing.what === 'lamp') {
      const on = state ? hash(n, frame, 4) % 3 === 0 : (frame + thing.beat) % 4 < 2, r = thing.ramp;
      pad.set(x, y, r[on ? 6 : 2]); pad.set(x + 1, y, r[on ? 5 : 1]); pad.set(x, y + 1, r[on ? 5 : 1]); pad.set(x + 1, y + 1, r[on ? 4 : 1]);
      if (on) for (const [a, b] of [[-1, 0], [2, 1], [0, -1], [1, 2], [-1, 1], [2, 0], [1, -1], [0, 2]]) if (pad.get(x + a, y + b) >>> 24 === 255) pad.set(x + a, y + b, r[3]);
    } else if (thing.what === 'fan') {
      const turn = state ? 0.4 : frame * Math.PI / 8;
      for (let b = -thing.r; b <= thing.r; b++) for (let a = -thing.r; a <= thing.r; a++) { const d = Math.hypot(a, b / 0.98); if (d > thing.r - 0.4) continue; const wing = ((Math.atan2(b, a) + turn + 12.566) % 1.5708) / 1.5708; pad.set(x + a, y + b, d < 1.3 ? RAMPS.steel[5] : wing < 0.45 ? RAMPS.steel[a + b < 0 ? 4 : 3] : RAMPS.iron[0]); }
    } else if (!state) for (let i = 0; i < 3; i++) {
      const age = (i + frame / 4) / 3, r = thing.r * (0.45 + age * 0.75) * (age > 0.8 ? 0.7 : 1); cloud(pad, x + age * 7, y - 2 - age * 13, r, RAMPS.smoke, 3.4 + age, i * 7 + n);
    }
  });
  if (kind === 'radar' && state < 2) { const dish = dishPad(side, state ? 3 : frame); pad.over(dish, Math.round(pad.ox + 32 - dish.ox), Math.round(pad.oy + 30 - 32 * RISE - dish.oy)); }
  return pad.trim();
}
// a lumpy round puff, lit from the top left
function cloud(pad, cx, cy, r, ramp, tone, seed) {
  for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy), edge = r * (0.82 + 0.3 * blotch(x + seed * 13 + 500, y + 500, Math.max(2, r * 0.6))); if (d > edge) continue;
    pad.set(x, y, ramp[clampTone(Math.round(tone - (dx + dy * 1.3) / r * 1.15))]);
  }
}
/* What's left of a building: its heights are worked out on a grid, broken down to jagged outer walls round a floor of rubble, and drawn
   from back to front as columns. */
function ruin(m, box, side) {
  const w = m.wide, h = m.deep, high = new Float32Array(w * h), mats = new Array(w * h), pad = new Pad(box.w, box.h, box.ox, box.oy), at = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : high[y * w + x];
  for (const part of m.parts) if (part.reach > 4) for (let y = Math.max(0, part.cy - part.reach | 0); y < Math.min(h, part.cy + part.reach); y++) for (let x = Math.max(0, part.cx - part.reach | 0); x < Math.min(w, part.cx + part.reach); x++) { const t = meet(part, x + 0.5, y + 0.5, 0, 0, 0, 1); if (t > high[y * w + x]) { high[y * w + x] = t; mats[y * w + x] = part.mat.ramp; } }
  const cut = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const z = at(x, y); if (z < 4) { cut[y * w + x] = Math.min(z, 2.6) + (blotch(x, y, 4) > 0.78 ? 2.5 : 0); continue; }
    const rim = at(x - 3, y) < z - 9 || at(x + 3, y) < z - 9 || at(x, y - 3) < z - 9 || at(x, y + 3) < z - 9, jag = blotch(x + 31, y + 17, 13);
    cut[y * w + x] = Math.min(z, rim ? 4 + 30 * jag * jag + 3 * chance(x >> 1, y >> 1, 6) : 3 + 7 * blotch(x, y, 5) + 7 * blotch(x + 60, y, 16) * (chance(x >> 2, y >> 2, 8) > 0.6 ? 1 : 0.2));
  }
  const get = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : cut[y * w + x];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const z = get(x, y); if (z <= 0) continue;
    const pick = blotch(x + 9, y + 77, 6), ramp = pick > 0.72 ? RAMPS.rust : pick > 0.45 && mats[y * w + x] ? mats[y * w + x] : z < 3 ? RAMPS.concrete : RAMPS.burnt, sx = box.ox + x, top = Math.round(box.oy + y - z * RISE), foot = box.oy + y;
    const lit = (z - get(x - 1, y)) * 0.35 + (z - get(x, y - 1)) * 0.3, black = blotch(x + 5, y + 5, 15) > 0.56 ? 1 : 0;
    for (let b = top + 1; b <= foot; b++) pad.set(sx, b, ramp[clampTone(Math.round(1.3 - black + ((b + x) % 5 === 0 ? -1 : 0)))]);
    pad.set(sx, top, ramp[clampTone(Math.round(2.9 + Math.max(-1.6, Math.min(1.7, lit)) - black * 0.9))]);
  }
  // bent girders and embers
  const roll = dice(w + h), beams = new Model(); for (let i = 0; i < w / 14; i++) { const x = 14 + roll() * (w - 28), y = 18 + roll() * (h - 34), a = roll() * 6.3, long = 7 + roll() * 9; beams.rod(i % 3 ? RUSTY : IRON, x, y, 4, x + Math.cos(a) * long, y + Math.sin(a) * long * 0.6, 10 + roll() * 15, 1.3); }
  const iron = render(beams, { ky: 1, kz: RISE, box, shadow: false }); pad.over(iron, 0, 0);
  for (let i = 0; i < w / 5; i++) { const x = box.ox + 8 + (roll() * (w - 16) | 0), y = box.oy + 10 + (roll() * (h - 20) | 0); if (pad.get(x, y) >>> 24 === 255) { pad.set(x, y, RAMPS.hot[3 + (i & 1)]); pad.set(x + 1, y, RAMPS.hot[2]); } }
  return pad.outline(INK);
}

// ---------- things that lie or stand about ----------
let look = 'scrap';
const LOOK_ROCK = { scrap: RAMPS.tan, ember: RAMPS.basalt, frost: RAMPS.snow, jungle: RAMPS.concrete, city: RAMPS.concrete };
// a stone: a lump with flat sides cut at random
function stone(m, mat, x, y, z, r, seed, flat) {
  const roll = dice(seed), planes = [0, 0, -1, z]; const add = (a, tilt, far) => planes.push(Math.cos(a) * Math.cos(tilt), Math.sin(a) * Math.cos(tilt), Math.sin(tilt), far);
  for (let i = 0; i < 7; i++) add(i * 0.9 + roll() * 0.5, roll() * 0.35, r * (0.72 + roll() * 0.28));
  for (let i = 0; i < 5; i++) add(i * 1.26 + roll(), 0.7 + roll() * 0.3, r * (flat || 0.8) * (0.72 + roll() * 0.25)); add(0, 1.5, r * (flat || 0.8) * 0.86);
  m.parts.push({ shape: 0, mat, cx: x, cy: y, cz: z, reach: r * 1.25, planes, curved: false }); return m;
}
const ROUGHCAST = ramp => plain(ramp, 0.1, (x, y, z) => { const v = blotch(x * 1.2 + 60, (y + z) * 1.2 + 60, 2.6); return v > 0.7 ? 0.9 : v < 0.27 ? -0.9 : 0; });
function rockPad(n) {
  const m = new Model(), mat = ROUGHCAST(LOOK_ROCK[look]), moss = ROUGHCAST(RAMPS.leaf), ore = ROUGHCAST(look === 'ember' ? RAMPS.red : look === 'frost' ? RAMPS.glass : RAMPS.rust), s = n * 11 + 3;
  if (n === 0) { stone(m, mat, -1, -1, 0, 7.6, s, 1.15); stone(m, mat, 5, 4, 0, 3.6, s + 1); }
  else if (n === 1) { stone(m, mat, -3, -2, 0, 5.6, s, 1.5); stone(m, mat, 4, 1, 0, 5, s + 1); stone(m, look === 'jungle' ? moss : mat, -3, 5, 0, 3, s + 2); }
  else if (n === 2) { stone(m, mat, 0, 0, 0, 8, s, 0.8); stone(m, ore, 1, -1, 4, 4, s + 3, 1); }
  else if (look === 'scrap' || look === 'city') { // a heap of scrap iron
    stone(m, plain(RAMPS.rust, 0, worn), 0, 0, 0, 7.4, s, 0.8); m.rod(IRON, -5, 2, 4, 4, -3, 9, 1.2); m.rod(RUBBER, 3, 4, 2, 3.4, 5.4, 3, 3.4); m.box(STEEL, -6, -1, 1, 5, 2, 6, { back: 2 }); m.rod(BRASS, 0, 0, 6, 2, 2, 10, 1);
  } else { stone(m, mat, -2, 0, 0, 5, s, 2); stone(m, mat, 3.4, 2, 0, 4, s + 1, 1.6); stone(m, mat, 1, -4, 0, 4, s + 2, 1.3); }
  return render(m, { kz: 0.8 }).trim();
}
function drumPad() {
  const m = new Model(), mat = plain(RAMPS.red, 0.2, (x, y, z) => near(z - 2.4, 4.8) < 0.7 ? 1 : worn(x, y, z));
  m.rod(mat, 0, 0, 0, 0, 0, 14, 5.4); m.rod(STEEL, 0, 0, 13.6, 0, 0, 14.4, 5.6); m.rod(mat, 0, 0, 14, 0, 0, 14.6, 4.6); m.ball(DARK, 1.6, 1, 14.6, 1.2);
  m.mark(0, 5.6, 7, ['.y..', '.yo.', 'yoy.', 'yyyy', '.yy.'], { y: RAMPS.lamp[5], o: RAMPS.hot[3] }, 4); return render(m, {}).trim();
}
function cratePad() {
  const m = new Model(), wood = plain(RAMPS.bark, 0.7, (x, y, z, nx, ny, nz) => near(nz > 0.7 ? y : z, 3.4) < 0.5 ? -1.1 : chance(Math.round(x) + 50, Math.round(y + z) + 50, 3) > 0.86 ? -0.6 : 0);
  m.box(wood, -6.4, 6.4, -5.6, 5.6, 0, 9.4); for (const x of [-6, 6]) { m.box(STEEL, x - 1.2, x + 1.2, -6, 6, 0, 10); }
  m.ball(DARK, 0, 0, 10.4, 3.5); m.rod(BRASS, 1.2, -1, 12.6, 2.2, -2, 14.6, 0.9); m.ball(shine(RAMPS.hot, 5), 2.8, -2.4, 16, 1.1); m.mark(0, 6, 4.6, ['r..r', '.rr.', '.rr.', 'r..r'], { r: RAMPS.red[4] }, 3);
  return render(m, {}).trim();
}
function flagPad(side, frame) {
  const m = new Model(); m.rod(IRON, 0, 0, 0, 0, 0, 1.6, 6.4, 5.6); m.rod(team(side), 0, 0, 1.4, 0, 0, 2.8, 4); for (let a = 0; a < 4; a++) m.ball(STEEL, Math.cos(a * 1.57 + 0.78) * 4.9, Math.sin(a * 1.57 + 0.78) * 4.9, 1.8, 0.9);
  m.rod(STEEL, 0, 0, 2, 0, 0, 33, 0.95); m.ball(BRASS, 0, 0, 34, 1.7);
  const pole = render(m, {}), cloth = new Pad(pole.w + 20, pole.h + 6, pole.ox + 3, pole.oy + 3), ramp = SIDE_RAMP(side), x0 = cloth.ox + 1, y0 = cloth.oy - 25;
  for (let a = 0; a < 16; a++) {
    const bend = a * 0.52 - frame * Math.PI / 2, lift = Math.round(Math.sin(bend) * 1.7 * Math.min(1, a / 6) + a * 0.08), tone = 3.6 - Math.cos(bend) * 1.35, tall = a > 13 ? 7 : 10;
    for (let b = 0; b < tall; b++) cloth.set(x0 + a, y0 + lift + b + (a > 13 ? 1 : 0), ramp[clampTone(Math.round(tone - (b > 7 ? 0.8 : b < 1 ? -0.8 : 0)))]);
    for (const row of side < 0 ? [] : a >= 5 && a <= 9 ? (a === 5 || a === 9 ? [4, 5] : a === 7 ? [2, 3, 6, 7] : [3, 4, 5, 6]) : []) cloth.set(x0 + a, y0 + lift + row, a === 7 ? ramp[6] : ramp[tone > 3.6 ? 6 : 5]);
  }
  cloth.outline(INK).shadow(3, 20); for (let i = 0; i < cloth.px.length; i++) if (cloth.px[i] === SHADE && (i / cloth.w | 0) < cloth.oy - 2) cloth.px[i] = 0;
  const out = new Pad(cloth.w, cloth.h, cloth.ox, cloth.oy); out.over(pole, 3, 3); out.over(cloth, 0, 0); return out.trim();
}
// leaves fanning out from a point: n of them, long px, drooping
function fronds(pad, x, y, n, long, ramp, seed, squash) {
  const roll = dice(seed), all = []; for (let i = 0; i < n; i++) all.push(i / n * Math.PI * 2 + roll() * 0.5); all.sort((a, b) => Math.sin(a) - Math.sin(b));
  for (const a of all) { const reach = long * (0.75 + roll() * 0.35), tone = 3 - Math.cos(a) * 0.9 - Math.sin(a) * 0.9;
    for (let t = 0; t <= reach; t += 0.5) { const f = t / reach, px = x + Math.cos(a) * t, py = y + Math.sin(a) * t * (squash || 0.6) - Math.sin(f * 2.6) * long * 0.42, wide = f < 0.15 || f > 0.85 ? 0 : 1; pad.set(Math.round(px), Math.round(py), ramp[clampTone(Math.round(tone + 0.9 - f * 0.6))]); if (wide) { pad.set(Math.round(px), Math.round(py) + 1, ramp[clampTone(Math.round(tone - 0.9))]); if ((t * 2 | 0) % 3 === 0) pad.set(Math.round(px), Math.round(py) + 2, ramp[clampTone(Math.round(tone - 1.6))]); } } }
}
const grow = make => { const pad = new Pad(44, 44, 22, 30); make(pad); return pad.outline(INK).shadow(2, 2); };
const small = make => { const m = new Model(); make(m); return render(m, {}); };
const cogPad = (r, ramp, teeth) => grow(pad => { for (let y = -r - 2; y <= r + 2; y++) for (let x = -r - 2; x <= r + 2; x++) { const d = Math.hypot(x, y * 1.35), a = Math.atan2(y * 1.35, x), edge = r + (Math.cos(a * teeth) > 0 ? 1.6 : -0.4); if (d < edge && d > r * 0.34) pad.set(22 + x, 30 + y, ramp[clampTone(Math.round(3.2 - (x + y * 1.5) / r * 1.3 - (Math.abs(d - r * 0.62) < 0.7 ? 1.3 : 0)))]); } });
const bolts = m => { for (const [x, y] of [[-4, -1], [3, 2], [1, -4]]) { m.rod(STEEL, x, y, 1, x + 3, y + 1, 1.2, 0.8); m.rod(STEEL, x, y, 1, x - 1, y - 0.3, 1, 1.5); } };
const DECOR = {
  scrap: [
    () => cogPad(6, RAMPS.rust, 8),
    () => small(m => { m.rod(RUBBER, 0, 0, 0, 0, 0, 3.4, 6.4); m.rod(shine(RAMPS.track, 0.4), 0, 0, 3.4, 0, 0, 3.7, 3.2); }),
    () => small(m => { m.rod(RUSTY, -7, 1, 2, 7, -2, 2, 2.4); m.rod(shine(RAMPS.iron, 0), -7.1, 1, 2, -7.4, 1.1, 2, 1.6); m.rod(STEEL, -1, 0, 2, 1, -0.5, 2, 2.9); }),
    () => small(bolts),
    () => small(m => { m.box(RUSTY, -7, 6, -4, 4, 0, 1.4); m.box(STEEL, -3, 7, -2, 5, 1.2, 3, { back: 3 }); m.ball(DARK, 4, 3, 3, 0.9); m.ball(DARK, 0, 0, 2.6, 0.9); }),
    () => grow(pad => fronds(pad, 22, 29, 9, 8, RAMPS.tan, 4, 0.5)),
    () => small(m => { for (let i = 0; i < 5; i++) m.rod(i % 2 ? STEEL : IRON, i * 1.6 - 4, 0, 2.4 + Math.sin(i) * 0.5, i * 1.6 - 3.4, 0.5, 2.6, 2.3); }),
    () => small(m => { const s = ROUGHCAST(RAMPS.tan); stone(m, s, -3, 0, 0, 3.4, 5); stone(m, s, 3, 2, 0, 2.6, 6); stone(m, s, 2, -4, 0, 2, 7); }),
  ],
  ember: [
    () => small(m => { const s = ROUGHCAST(RAMPS.basalt); stone(m, s, -2, 0, 0, 3, 5, 2.4); stone(m, s, 2, 1, 0, 2.4, 6, 2); stone(m, s, 0, -3, 0, 2.4, 9, 3); }),
    () => grow(pad => { cloud(pad, 22, 28, 6, RAMPS.basalt, 2.6, 3); for (const [x, y, t] of [[20, 27, 4], [21, 28, 3], [22, 28, 5], [23, 29, 3], [24, 27, 2], [22, 26, 2]]) pad.set(x, y, RAMPS.hot[t]); }),
    () => small(m => { m.rod(plain(RAMPS.burnt, 0.6), 0, 0, 0, 0, 0, 7, 2.6, 2); m.rod(plain(RAMPS.burnt, 0.6), 0, 0, 5, 5, 1, 11, 1.1, 0.6); m.rod(plain(RAMPS.burnt, 0.6), 0, 0, 5, -4, 0, 10, 1, 0.5); }),
    () => small(m => { for (const [x, y, h] of [[-3, 0, 8], [1, 2, 6], [3, -2, 10], [-1, -3, 5]]) m.rod(plain(RAMPS.violet, 0), x, y, 0, x + x * 0.3, y, h, 1.8, 0.3); }),
    () => small(m => { const s = ROUGHCAST(RAMPS.basalt); stone(m, s, -3, 0, 0, 3.6, 15); stone(m, s, 3, 2, 0, 2.6, 16); }),
    () => small(bolts), () => cogPad(5, RAMPS.burnt, 7),
    () => small(m => { m.rod(ROUGHCAST(RAMPS.basalt), 0, 0, 0, 0, 0, 5, 6, 2.6); m.rod(shine(RAMPS.hot, 3), 0, 0, 5, 0, 0, 5.3, 1.8); }),
  ],
  frost: [
    () => small(m => { m.ball(plain(RAMPS.snow, 0.6), 0, 0, 0, 7, 5, 4); m.ball(plain(RAMPS.snow, 0.6), 4, 2, 0, 4, 3, 2.6); }),
    () => small(m => { for (const [x, y, h] of [[-3, 0, 8], [1, 2, 6], [3, -2, 11], [-1, -3, 5]]) m.rod(plain(RAMPS.glass, 0.7), x, y, 0, x + x * 0.3, y, h, 1.9, 0.3); }),
    () => small(m => { m.rod(plain(RAMPS.bark, 0), 0, 0, 0, 0, 0, 5, 1.3); for (const [z, r] of [[3, 6], [7, 4.8], [11, 3.4]]) { m.rod(plain(RAMPS.leaf, -0.6), 0, 0, z, 0, 0, z + 5.5, r, 0.8); m.rod(plain(RAMPS.snow, 0.3), 0, 0, z + 2.8, 0, 0, z + 5.8, r * 0.55, 0.5); } }),
    () => small(m => { const s = ROUGHCAST(RAMPS.snow); stone(m, s, -3, 0, 0, 3.6, 5); stone(m, s, 3, 2, 0, 2.6, 6); }),
    () => small(m => { m.rod(plain(RAMPS.bark, 0.3), -6, 1, 2, 6, -1, 2, 2.3); m.ball(plain(RAMPS.snow, 0.6), 0, 0, 4, 5, 1.8, 1); m.rod(plain(RAMPS.tan, 0.6), 6, -1, 2, 6.3, -1, 2, 1.8); }),
    () => small(bolts), () => cogPad(5, RAMPS.steel, 7),
    () => grow(pad => fronds(pad, 22, 29, 7, 6, RAMPS.snow, 8, 0.5)),
  ],
  jungle: [
    () => grow(pad => fronds(pad, 22, 28, 11, 9, RAMPS.leaf, 3, 0.55)),
    () => grow(pad => { cloud(pad, 19, 28, 4.6, RAMPS.leaf, 2.8, 1); cloud(pad, 26, 28, 4, RAMPS.leaf, 2.6, 2); cloud(pad, 22, 25, 5, RAMPS.leaf, 3.3, 3); for (const [x, y] of [[20, 24], [25, 26], [18, 28], [23, 28]]) { pad.set(x, y, RAMPS.red[5]); pad.set(x + 1, y, RAMPS.red[3]); } }),
    () => { const trunk = small(m => { m.rod(plain(RAMPS.bark, 0.3, (x, y, z) => near(z, 3) < 0.6 ? -1 : 0), 0, 0, 0, 3, 0, 15, 1.7, 1.2); }), pad = new Pad(60, 60, 28, 44); pad.over(trunk, 28 - trunk.ox, 44 - trunk.oy); const top = new Pad(60, 60, 28, 44); fronds(top, 31, 32, 9, 13, RAMPS.leaf, 12, 0.62); top.outline(INK); pad.over(top, 0, 0); return pad; },
    () => small(m => { for (const [x, y, h, r] of [[-2, 0, 6, 3.6], [4, 2, 3.6, 2.5]]) { m.rod(plain(RAMPS.concrete, 1.4), x, y, 0, x, y, h, 1.1); m.ball(plain(RAMPS.red, 0.5, (a, b, c) => blotch(a * 2 + 40, b * 2 + 40, 2) > 0.72 ? 2.4 : 0), x, y, h, r, r, r * 0.7); } }),
    () => grow(pad => { fronds(pad, 22, 29, 6, 6, RAMPS.leaf, 9, 0.5); for (const [x, y] of [[19, 23], [25, 22], [22, 25]]) pad.stamp(['.y.', 'ywy', '.y.'], x, y, { y: RAMPS.violet[5], w: RAMPS.lamp[5] }); }),
    () => small(m => { m.rod(plain(RAMPS.bark, 0, worn), -7, 1, 2.4, 6, -2, 2.4, 2.7); m.rod(plain(RAMPS.tan, 0.6), 6, -2, 2.4, 6.3, -2.1, 2.4, 2.1); m.ball(plain(RAMPS.leaf, 0.3), -2, 0, 4.4, 3.4, 2, 1); }),
    () => small(m => { const s = ROUGHCAST(RAMPS.concrete); stone(m, s, -3, 0, 0, 3.6, 5); stone(m, ROUGHCAST(RAMPS.leaf), 3, 2, 0, 2.6, 6); }),
    () => cogPad(6, RAMPS.leaf, 8),
  ],
  city: [
    () => small(m => { m.box(DARK, -3.4, 3.4, -3.4, 3.4, 0, 1); m.rod(plain(RAMPS.red, 0.6, (x, y, z) => z > -1.4 && z < 1.2 ? (swap = RAMPS.concrete, 2) : 0), 0, 0, 1, 0, 0, 9, 2.7, 0.7); }),
    () => small(m => { const b = BRICKS(0.4); m.box(b, -5, 0, -2, 1, 0, 3); m.box(b, 1, 6, 0, 3, 0, 2.6); m.box(b, -2, 3, -4, -1.4, 0, 2.6); m.box(b, -3, 2, -2, 1, 2.6, 5); }),
    () => small(m => { m.rod(RUBBER, 0, 0, 0, 0, 0, 3.4, 6.4); m.rod(RUBBER, 1, 0.4, 3.4, 1, 0.4, 6.6, 6.2); m.rod(shine(RAMPS.track, 0.4), 1, 0.4, 6.6, 1, 0.4, 6.9, 3.2); }),
    () => small(m => { m.rod(RED, 0, 0, 0, 0, 0, 1.4, 3.4); m.rod(RED, 0, 0, 1, 0, 0, 8, 2.4); m.ball(RED, 0, 0, 8, 2.5); m.rod(STEEL, 0, -3.4, 5.4, 0, 3.4, 5.4, 1.2); }),
    () => small(m => { m.rod(IRON, 0, 0, 0, 1.6, 0, 20, 1); m.rod(IRON, 1.6, 0, 20, 7, 1, 21, 0.9); m.box(DARK, 5, 9, -1, 2, 19, 20.6); m.rod(IRON, 0, 0, 0, 0, 0, 2, 2.6); }),
    () => small(m => { const s = ROUGHCAST(RAMPS.concrete); stone(m, s, -3, 0, 0, 4, 5); stone(m, s, 3, 2, 0, 3, 6); m.rod(RUSTY, -3, 0, 2, -5, 2, 9, 0.6); m.rod(RUSTY, -2, 0, 2, 0, 1, 8, 0.6); }),
    () => small(m => { m.box(RUSTY, -7, 7, -3, 3, 1, 5, { side: 0.5 }); m.box(shine(RAMPS.iron, 0), -6, 6, -2.2, 2.2, 5, 5.2); stone(m, ROUGHCAST(RAMPS.green), 2, 0, 4, 2.4, 3); stone(m, ROUGHCAST(RAMPS.concrete), -3, 0, 4, 2.4, 4); }),
    () => cogPad(5, RAMPS.steel, 7),
  ],
};
function bridgePad(way, wide, deep, broken) {
  const across = way === 'h', long = (across ? wide : deep) * 16, span = (across ? deep : wide) * 16, out = new Pad(wide * 16 + 4, deep * 16 + 10, 0, 2), iron = RAMPS.iron, steel = RAMPS.steel, wood = RAMPS.bark, rust = RAMPS.rust;
  const put = (a, s, colour) => across ? out.set(a, s + out.oy, colour) : out.set(s, a + out.oy, colour);
  // where a broken bridge stops, on each side of the gap
  const gone = (a, s) => broken && a > long * 0.3 + 5 * blotch(s + 40, 3, 4) + (s >> 2) % 3 * 2 && a < long * 0.7 - 5 * blotch(s + 90, 9, 4) - (s >> 2) % 2 * 3;
  for (let a = 0; a < long; a++) for (let s = 0; s < span; s++) {
    if (gone(a, s)) continue;
    const plank = a >> 2, at = a & 3, rim = s < 3 || s >= span - 3; let colour;
    if (rim) { const t = s === 0 || s === span - 3 ? 5 : s === 2 || s === span - 1 ? 1 : 3; colour = (a % 16 === 7 || a % 16 === 8) ? steel[Math.min(6, t + 1)] : steel[t]; if (chance(a >> 1, s, 5) > 0.9) colour = rust[t]; }
    else { const age = chance(plank, 3, 1), t = (at === 0 ? 4 : at === 3 ? 1 : 3) + (age > 0.7 ? -1 : 0) + (chance(a, s >> 1, 8) > 0.9 ? -1 : 0); colour = (age > 0.85 ? steel : wood)[clampTone(t)]; if ((s === 5 || s === span - 6) && at === 1) colour = iron[5]; if (s === 3 || (!across && s === 4)) colour = wood[1]; if (gone(a + 2, s) || gone(a - 2, s)) colour = RAMPS.burnt[at === 0 ? 3 : 1]; }
    put(a, s, colour);
  }
  // posts on the rails, the girder under the near edge and its shadow on the water
  for (let a = 3; a < long; a += 16) for (const s of [0, span - 3]) if (!gone(a, s)) { const x = across ? a : s, y = (across ? s : a) + out.oy; out.rect(x, y - 2, 3, 5, steel[3]); out.rect(x, y - 2, 3, 1, steel[6]); out.rect(x + 2, y - 1, 1, 4, steel[1]); }
  const foot = deep * 16 + out.oy; for (let x = 0; x < wide * 16; x++) { const a = across ? x : long - 1, s = across ? span - 1 : x; if (gone(a, s)) continue; out.set(x, foot, iron[3]); out.set(x, foot + 1, (x >> 2) % 3 ? iron[2] : iron[0]); out.set(x, foot + 2, INK); if (across) for (let b = 3; b < 7; b++) out.set(x, foot + b, SHADE); }
  if (!across) for (let y = 4; y < deep * 16 + 6; y++) for (let x = wide * 16; x < out.w; x++) if (!gone(y, span - 1)) out.set(x, y, SHADE);
  if (broken) for (let i = 0; i < 6; i++) { const s = 4 + hash(i, 4, 4) % Math.max(1, span - 8), from = i % 2 ? Math.round(long * 0.3 + 4) : Math.round(long * 0.7 - 4); for (let n = 0; n < 5; n++) put(from + (i % 2 ? n : -n), s + (n > 2 ? 1 : 0), rust[4 - (n >> 1)]); }
  return out;
}

// ---------- 3. shots and effects ----------
function streak(turn, long, colours, thick) {
  const pad = new Pad(48, 48, 24, 24), a = turn * Math.PI / 8, co = Math.cos(a), si = Math.sin(a);
  for (let t = -long / 2; t <= long / 2; t += 0.5) { const f = (t + long / 2) / long, colour = colours[Math.min(colours.length - 1, f * colours.length | 0)], x = Math.round(24 + co * t), y = Math.round(24 + si * t); pad.set(x, y, colour); if (thick > 1) { if (Math.abs(co) > 0.7) pad.set(x, y + 1, colour); else pad.set(x + 1, y, colour); } if (thick > 2) { if (Math.abs(co) > 0.7) pad.set(x, y - 1, colour); else pad.set(x - 1, y, colour); } }
  return pad;
}
function shotPad(kind, turn, frame) {
  const a = turn * Math.PI / 8, hot = RAMPS.hot, view = { turn: a, shadow: false };
  if (kind === 'bullet') return streak(turn, 6, [hot[3], hot[4], hot[5], hot[6]], 1).trim();
  if (kind === 'rivet') return streak(turn, 5, [RAMPS.brass[2], RAMPS.brass[4], RAMPS.brass[6], RAMPS.steel[6]], 2).outline(INK).trim();
  if (kind === 'beam') { const pad = streak(turn, 18, [RAMPS.glass[3], RAMPS.glass[4], RAMPS.glass[4]], 3); pad.over(streak(turn, 17, frame & 1 ? [RAMPS.glass[6]] : [RAMPS.glass[5], RAMPS.glass[6]], 1), 0, 0); return pad.trim(); }
  if (kind === 'rocket') {
    const m = new Model(); m.rod(plain(RAMPS.concrete, 1.2), -4, 0, 0, 3, 0, 0, 1.9); m.rod(RED, 3, 0, 0, 6.4, 0, 0, 1.9, 0.3); m.box(RED, -5, -2, -3.4, 3.4, -0.5, 0.5, { front: 1 }); m.parts.forEach(part => { part.cz += 4; });
    const body = render(m, view), pad = new Pad(56, 56, 28, 28), long = frame & 1 ? 9 : 6; for (let i = 0; i < long; i++) { const d = 5 + i, r = Math.max(0.6, 2.2 - i * 0.22); cloudDot(pad, 28 - Math.cos(a) * d, 25 - Math.sin(a) * d * 0.74, r, hot[clampTone(6 - (i * 5 / long | 0))]); }
    pad.over(body, 28 - body.ox, 28 - body.oy); pad.oy = 25; return pad.trim();
  }
  if (kind === 'shell') { const m = new Model(); m.rod(BRASS, -3, 0, 4, 0.6, 0, 4, 1.9); m.rod(IRON, 0.6, 0, 4, 4, 0, 4, 1.9, 0.5); const pad = render(m, view); pad.oy -= 3; return pad.trim(); }
  if (kind === 'mortar' || kind === 'bomb') { const m = new Model(), t = frame * 0.8; m.ball(DARK, 0, 0, 5, kind === 'bomb' ? 3.4 : 4); m.rod(kind === 'bomb' ? BRASS : RED, Math.cos(t) * 2, Math.sin(t) * 2, 7.4, Math.cos(t) * 3, Math.sin(t) * 3, 9.4, 1.1); m.ball(shine(RAMPS.hot, frame & 1 ? 6 : 4), Math.cos(t) * 3.4, Math.sin(t) * 3.4, 10.6, 1.1); const pad = render(m, { shadow: false }); pad.oy -= 4; return pad.trim(); }
  if (kind === 'flame') { const pad = new Pad(36, 36, 18, 18), r = 3 + (frame & 3) * 1.6; fire(pad, 18, 18, r, 5.6 - (frame & 3) * 0.7, turn * 3 + frame); return pad.trim(); }
  // 'pull': three curved waves
  const pad = new Pad(48, 48, 24, 24); for (let n = 0; n < 3; n++) { const r = 3 + n * 4 + (frame & 3); for (let b = -0.9; b <= 0.9; b += 0.05) { const x = 24 + Math.cos(a + b) * r - Math.cos(a) * 7, y = 24 + Math.sin(a + b) * r - Math.sin(a) * 7; pad.set(Math.round(x), Math.round(y), RAMPS.violet[Math.abs(b) < 0.4 ? 6 - n : 4 - (n >> 1)]); } } return pad.trim();
}
function cloudDot(pad, cx, cy, r, colour) { for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r + 0.2) pad.set(x, y, colour); }
// a ball of fire: white heart a little above the middle, out through yellow and orange to dark red at a ragged edge ; `heat` 0..6.9
function fire(pad, cx, cy, r, heat, seed) {
  for (let y = Math.floor(cy - r - 2); y <= cy + r + 2; y++) for (let x = Math.floor(cx - r - 2); x <= cx + r + 2; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy, n = blotch(x + seed * 17 + 300, y + seed * 5 + 300, Math.max(2, r * 0.42)), d = Math.hypot(dx, dy) / r / (0.78 + 0.44 * n); if (d > 1) continue;
    const core = Math.hypot(dx + r * 0.16, dy + r * 0.2) / r; pad.set(x, y, RAMPS.hot[clampTone(Math.round(heat - core * core * 4.2 + (n - 0.5) * 1.6))]);
  }
}
/* A blast: a flash, balls of fire thrown outwards, which cool into smoke that climbs and frays, with sparks and bits flying */
function boomPad(size, frame) {
  const big = [11, 18, 27, 40][size - 1], half = Math.ceil(big * 1.5) + 8, pad = new Pad(half * 2, Math.round(half * 2.3), half, Math.round(half * 1.45)), roll = dice(size * 31), cx = pad.ox, cy = pad.oy, age = frame / 9;
  const blobs = []; for (let i = 0; i < 7 + size * 3; i++) { const a = roll() * Math.PI * 2, far = Math.sqrt(roll()); blobs.push({ a, far, r: 0.34 + roll() * 0.3, born: far * 0.12 + roll() * 0.1, life: 0.55 + roll() * 0.4, seed: i * 3 + size }); }
  const spread = 1 - Math.pow(1 - Math.min(1, age * 1.5 + 0.18), 2.4);
  // the ground lit up, then the ring of dust
  if (frame < 4) for (let a = 0; a < 6.28; a += 0.5 / big) { const r = big * (0.5 + frame * 0.27); if (blotch(a * 9 + 40, frame + 9, 1.3) > 0.42) { const x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r * 0.62 + 2); pad.set(x, y, RAMPS.hot[5 - frame]); if (size > 2) pad.set(x + 1, y, RAMPS.hot[4 - frame]); } }
  const drawn = blobs.map(b => { const t = (age - b.born) / b.life, x = cx + Math.cos(b.a) * b.far * big * 0.72 * spread, y = cy - big * 0.16 + Math.sin(b.a) * b.far * big * 0.5 * spread - Math.max(0, age - 0.25) * big * 0.75; return { b, t, x, y }; }).filter(d => d.t >= 0 && d.t < 1.15).sort((p, q) => q.t - p.t || p.y - q.y);
  for (const { b, t, x, y } of drawn) {
    const r = big * b.r * (t < 0.25 ? 0.55 + t * 2.1 : 1.08 - (t - 0.25) * 0.15) * (t > 0.75 ? Math.max(0.25, 1 - (t - 0.75) * 2) : 1);
    if (t < 0.42) fire(pad, x, y, r, 6.9 - t * 4.4, b.seed); else if (t < 0.6) { cloud(pad, x, y, r, RAMPS.smoke, 1.4, b.seed); fire(pad, x + r * 0.05, y + r * 0.1, r * 0.72, 4.9 - (t - 0.4) * 9, b.seed + 1); } else cloud(pad, x, y, r, RAMPS.smoke, 1.5 + (t - 0.6) * 4, b.seed);
  }
  if (frame < 2) { const r = big * (frame ? 0.42 : 0.66); for (let y = -r * 1.5; y <= r * 1.5; y++) for (let x = -r * 1.5; x <= r * 1.5; x++) { const a = Math.atan2(y, x), d = Math.hypot(x, y), spike = r * (0.62 + 0.8 * Math.pow(Math.abs(Math.cos(a * 3 + 0.4)), 7)); if (d < spike) pad.set(Math.round(cx + x), Math.round(cy - big * 0.15 + y), RAMPS.hot[d < spike * 0.62 ? 6 : 5]); } }
  // sparks and bits
  for (let i = 0; i < 6 + size * 5; i++) { const a = roll() * 6.283, v = (0.7 + roll() * 0.75) * big, up = (0.5 + roll()) * big, wait = roll() * 0.2, t = Math.min(1, age * 1.35 + 0.1) - wait * 0.3, x = cx + Math.cos(a) * v * t, y = cy + Math.sin(a) * v * 0.6 * t - up * t * (1.25 - t * 1.25) * 1.5; if (age > 0.72 + wait) continue;
    if (i % 3) { const tone = clampTone(6 - Math.floor(age * 6)); pad.set(x, y, RAMPS.hot[tone]); pad.set(x - Math.cos(a) * 1.4, y + 1, RAMPS.hot[Math.max(1, tone - 1)]); if (size > 1) pad.set(x - Math.cos(a) * 2.6, y + 2, RAMPS.hot[Math.max(1, tone - 3)]); } else { const turn = (frame + i) % 4; pad.rect(x | 0, y | 0, turn & 1 ? 3 : 2, turn & 2 ? 3 : 2, RAMPS.iron[1]); pad.set(x, y, RAMPS.iron[4]); } }
  return pad.trim();
}
function flamePad(frame) {
  const pad = new Pad(24, 34, 12, 29); // tongues: for each column a height that flickers
  for (let layer = 0; layer < 4; layer++) for (let x = -8 + layer * 1.6; x <= 8 - layer * 1.6; x++) { const edge = 1 - Math.pow(Math.abs(x) / (8.6 - layer * 1.7), 2), tongue = blotch(x + 60 + layer * 9, frame * 3.1 + 20, 2.6), tall = edge * (26 - layer * 6.5) * (0.35 + tongue * 0.9); for (let y = 0; y < tall; y++) { const sway = Math.round(Math.sin(y * 0.3 + frame * 1.57) * y * 0.07); pad.set(Math.round(12 + x + sway), 29 - y, RAMPS.hot[[2, 3, 4, 6][layer]]); } }
  for (let i = 0; i < 3; i++) { const y = 20 - ((frame * 5 + i * 7) % 20); pad.set(6 + (i * 5 + frame * 2) % 12, y, RAMPS.hot[4]); } return pad.trim();
}
const puffPad = frame => { const pad = new Pad(30, 34, 15, 20), r = [3, 5, 6.4, 7, 6, 3.6][frame]; if (frame > 3) { cloud(pad, 12, 16 - frame * 1.6, r * 0.7, RAMPS.smoke, 4.6, 4); cloud(pad, 19, 18 - frame * 1.6, r * 0.6, RAMPS.smoke, 4.4, 5); } else { cloud(pad, 15, 18 - frame * 1.6, r, RAMPS.smoke, 3 + frame * 0.45, 3); cloud(pad, 11, 20 - frame * 1.6, r * 0.6, RAMPS.smoke, 2.8 + frame * 0.45, 6); } return pad.trim(); };
const sparkPad = frame => { const pad = new Pad(24, 24, 12, 12); for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.2, v = 2 + (frame + 1) * (1.4 + (i * 5 % 4) * 0.5); for (let t = 0; t < 3 - (frame >> 1); t++) pad.set(12 + Math.cos(a) * (v - t), 12 + Math.sin(a) * (v - t) * 0.8 + frame * frame * 0.3, RAMPS.hot[clampTone(6 - t - frame)]); } if (frame < 2) cloudDot(pad, 12, 12, 2.4 - frame, RAMPS.hot[6]); return pad.trim(); };
const splashPad = frame => { const pad = new Pad(30, 30, 15, 20), pale = RAMPS.snow; for (let a = 0; a < 6.28; a += 0.1) if (blotch(a * 4 + 20, 3, 1.2) > frame * 0.13) pad.set(Math.round(15 + Math.cos(a) * (4 + frame * 2.6)), Math.round(20 + Math.sin(a) * (2 + frame * 1.3)), pale[5 - (frame >> 1)]); for (let i = 0; i < 9; i++) { const a = i * 0.7, t = (frame + 1) / 4, x = 15 + Math.cos(a) * 9 * t, y = 20 + Math.sin(a) * 4 * t - (16 + i % 3 * 4) * t * (1.15 - t); pad.set(x, y, pale[6]); pad.set(x, y + 1, pale[4]); if (frame < 2) pad.set(x, y + 2, pale[3]); } return pad.trim(); };
const muzzlePad = frame => { const pad = new Pad(20, 20, 10, 10), r = frame ? 3.4 : 5.4; for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) { const d = Math.hypot(x, y), spike = r * (0.5 + 0.9 * Math.pow(Math.abs(Math.cos(Math.atan2(y, x) * 2 + frame * 0.78)), 6)); if (d <= spike) pad.set(10 + x, 10 + y, RAMPS.hot[d < spike * 0.45 ? 6 : d < spike * 0.75 ? 5 : 3]); } return pad.trim(); };

// bits of a burst robot
function piecePad(side, n) {
  const view = { shadow: false }, made = make => { const m = new Model(); make(m); return render(m, view).trim(); }, t = team(side), cog = (r, ramp, teeth) => { const pad = cogPad(r, ramp, teeth); for (let i = 0; i < pad.px.length; i++) if (pad.px[i] === SHADE) pad.px[i] = 0; pad.oy = 30; return pad.trim(); };
  return [
    () => cog(4, RAMPS.brass, 7), () => cog(3, RAMPS.steel, 6),
    () => { const pad = new Pad(16, 16, 8, 8); pad.stamp(['.aab.....', 'a...b....', '.ccab....', '..a..b...', '..cca.b..', '....a..b.', '....ccab.'], 3, 4, { a: RAMPS.steel[5], b: RAMPS.steel[2], c: RAMPS.steel[4] }); return pad.outline(INK).trim(); },
    () => made(m => { m.rod(STEEL, -2, 0, 2, 3, 1, 2, 1); m.rod(STEEL, -3, 0, 2, -2, 0, 2, 2); }),
    () => made(m => { m.box(t, -4, 4, -4.4, 4.4, 0, 7, { side: 0.8, corner: 1.2 }); m.box(DARK, 3.4, 4.4, -3.2, 3.2, 2, 5.4); m.mark(4.8, 0, 3.8, ['wk.wk', 'ww.ww'], EYES, 6); for (const p of m.parts) { [p.cx, p.cy] = [-p.cy, p.cx]; if (p.planes) for (let i = 0; i < p.planes.length; i += 4) { const a = p.planes[i]; p.planes[i] = -p.planes[i + 1]; p.planes[i + 1] = a; } } m.marks[0].x = 0; m.marks[0].y = 4.8; }),
    () => made(m => { m.rod(IRON, -3, 0, 2, 2, 1, 2, 1.1); m.ball(t, -3.4, 0, 2, 2); m.ball(STEEL, 3, 1, 2, 1.7); }),
    () => made(m => { m.box(t, -2.6, 3.4, -2, 2, 0, 3, { front: 2 }); m.rod(IRON, -1, 0, 3, -1.6, 0, 6, 1); }),
    () => made(m => { m.box(plate(side), -4, 4, -3, 3, 0, 1.4, { corner: 1 }); }),
    () => made(m => { m.rod(RUBBER, 0, -1, 3, 0, 1.4, 3, 3.4); m.rod(STEEL, 0, 1.4, 3, 0, 1.8, 3, 1.6); }),
    () => made(m => { for (let i = -2; i <= 2; i++) m.box(plain(RAMPS.track, 1.2), i * 2.2 - 0.9, i * 2.2 + 0.9, -2, 2, 2 - Math.abs(i) * 0.7, 3.4 - Math.abs(i) * 0.7); }),
    () => made(m => { m.rod(IRON, -3, 0, 1, 3, -2, 3, 0.6); m.ball(shine(RAMPS.red, 4.4), 3.4, -2, 3.4, 1.3); }),
    () => made(m => { m.rod(t, -2, 0, 2.4, 2, 0.4, 2.4, 2.6); m.rod(DARK, 2, 0.4, 2.4, 2.5, 0.4, 2.4, 1.7); }),
  ][n % 12]();
}
function scorchPad(n) {
  const r = [9, 14, 20][n % 3], pad = new Pad(r * 2 + 8, r * 2 + 4, r + 4, r + 2);
  for (let y = 0; y < pad.h; y++) for (let x = 0; x < pad.w; x++) { const dx = x - pad.ox, dy = (y - pad.oy) * 1.45, a = Math.atan2(dy, dx), d = Math.hypot(dx, dy) / r, edge = 0.66 + 0.5 * blotch(a * 3.2 + 30, n + 5, 0.6); if (d < edge * 0.42) pad.set(x, y, RAMPS.burnt[dy > 0 && d > edge * 0.3 ? 2 : 0]); else if (d < edge * 0.55) pad.set(x, y, RAMPS.burnt[dy < 0 ? 1 : 3]); else if (d < edge) pad.set(x, y, SHADE); }
  return pad.trim();
}

// ---------- marks on the map ----------
function ringPad(size, side) {
  const s = Math.max(8, Math.round(size)), pad = new Pad(s + 4, s + 4, (s >> 1) + 2, (s >> 1) + 2), arm = Math.max(3, Math.round(s * 0.24)), ramp = side < 0 ? RAMPS.lamp : SIDE_RAMP(side);
  for (const [cx, cy, dx, dy] of [[1, 1, 1, 1], [s + 1, 1, -1, 1], [1, s + 1, 1, -1], [s + 1, s + 1, -1, -1]]) for (let i = 0; i < arm; i++) { pad.set(cx + dx * i, cy, i ? ramp[5] : ramp[6]); pad.set(cx, cy + dy * i, i ? ramp[5] : ramp[6]); pad.set(cx + dx * (i + (i ? 0 : 1)), cy + dy, ramp[3]); pad.set(cx + dx, cy + dy * (i + (i ? 0 : 1)), ramp[3]); }
  return pad.outline(INK);
}
const goMarkPad = frame => { const pad = new Pad(30, 30, 15, 15), g = RAMPS.green, far = 9 - frame * 2; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let i = 0; i < 4; i++) for (let s = -i; s <= i; s++) pad.set(15 + dx * (far + i - 1) + (dx ? 0 : s), 15 + dy * (far + i - 1) + (dx ? s : 0), g[i === 3 ? 4 : 5]); cloudDot(pad, 15.5, 15.5, 1.4, g[6]); return pad.outline(INK).trim(); };
function arrowPad(turn) { const pad = new Pad(26, 26, 13, 13), a = turn * Math.PI / 8, co = Math.cos(a), si = Math.sin(a), ramp = RAMPS.lamp; for (let y = -12; y <= 12; y++) for (let x = -12; x <= 12; x++) { const f = x * co + y * si, s = -x * si + y * co; if (f <= 0 && f > -9 && Math.abs(s) <= -f * 0.85 && !(f < -6 && Math.abs(s) < (-f - 6) * 1.6)) pad.set(13 + x, 13 + y, ramp[x + y < -4 ? 6 : Math.abs(s) > -f * 0.55 ? 3 : 5]); } return pad.outline(INK).trim(); }

// ---------- talking heads and the panel's pictures ----------
// eyes of one size for each mood; `k` ink, `w` white, `c` colour of the light, `d` its shade
const LOOKS = {
  calm: [['.wwww.', 'wwwwww', 'wwkkww', 'wwkkww', 'dwwwwd', '.dddd.'], ['.wwww.', 'wwwwww', 'wwkkww', 'wwkkww', 'dwwwwd', '.dddd.']],
  shout: [['kk....', 'wwkk..', 'wwwwkk', 'wwwkkw', 'dwwkkd', '.dddd.'], ['....kk', '..kkww', 'kkwwww', 'wkkwww', 'dkkwwd', '.dddd.']],
  worry: [['..wwkk', '.wwwww', 'wwwwww', 'wwkwww', 'wwwwwd', '.dddd.'], ['kkww..', 'wwwww.', 'wwwwww', 'wwwkww', 'dwwwww', '.dddd.']],
  happy: [['......', '.wwww.', 'wwwwww', 'ww..ww', 'w....w', '......'], ['......', '.wwww.', 'wwwwww', 'ww..ww', 'w....w', '......']],
};
const MOUTHS = {
  calm: [['cccccccc', 'dddddddd'], ['.cccccc.', 'ckkkkkkc', 'dddddddd']],
  shout: [['cccccccccc', 'cwkwkwkwkc', 'dddddddddd'], ['.cccccccc.', 'cwwwwwwwwc', 'ckkkkkkkkc', 'ckkrrrrkkc', 'ckrrrrrrkc', '.dddddddd.']],
  worry: [['.cc..cc..', 'c..cc..cc'], ['..cccc..', '.ckkkkc.', '.ckkkkc.', '..dddd..']],
  happy: [['c........c', 'cc......cc', '.cccccccc.', '..dddddd..'], ['cccccccccc', 'cwwwwwwwwc', '.ckkrrkkc.', '..crrrrc..', '...dddd...']],
};
const face = ramp => ({ w: ramp[6], k: INK, c: ramp[5], d: ramp[3], r: RAMPS.red[3] });
const HEADS = {
  scout(m, side, mood, frame) { // one big eye
    m.rod(STEEL, 0, 0, 0, 0, 0, 6, 5); m.box(team(side), -7, 7, -12, 12, -4, 2, { side: 3 }); m.ball(team(side), 0, 0, 16, 12, 13, 13); m.rod(IRON, 6, 0, 17, 12.6, 0, 17, 9.4, 8.6); m.rod(shine(RAMPS.concrete, 6), 12, 0, 17, 13, 0, 17, 7.4);
    m.rod(IRON, -2, -8, 24, -3, -11, 36, 1); m.ball(shine(RAMPS.red, frame ? 5.4 : 4), -3, -11.4, 36.6, 2.2); for (const y of [-13, 13]) m.rod(BRASS, 0, y * 0.9, 16, 0, y * 1.1, 16, 3.6);
    const iris = RAMPS.glass, rows = { calm: ['.cccc.', 'ccCCcc', 'cCkkCc', 'cCkkCc', 'ccCCcc', '.cccc.'], shout: ['.cccc.', 'cCkkCc', 'cCkkCc', 'ccCCcc', '.cccc.'], worry: ['.cc.', 'cCCc', 'cCkc', '.cc.'], happy: ['.cccc.', 'cCkkCc', 'cCkkWc', 'ccCCcc', '.cccc.'] }[mood];
    m.mark(14, mood === 'worry' ? 1.5 : 0, 17, rows, { c: iris[3], C: iris[4], k: INK, W: iris[6] }, 9);
    const lid = { shout: ['kkkkk......', '.kkkkkkk...', '...kkkkkkk.', '.....kkkkkk'], worry: ['....kkkk...', '..kkkkkkk..'], happy: null, calm: ['..kkkkkkk..', '.kkkkkkkkk.'] }[mood]; if (lid) m.mark(14, 0, 23.4, lid, { k: SIDE_RAMP(side)[1] }, 9); else m.mark(14, 0, 11, ['.kkkkkkkkk.', '..kkkkkkk..'], { k: SIDE_RAMP(side)[3] }, 9);
    m.mark(10, 0, 5.4, MOUTHS[mood][frame], face(RAMPS.lamp), 9);
  },
  rivet(m, side, mood, frame) { // bucket lid, brows of steel
    m.rod(STEEL, 0, 0, 0, 0, 0, 6, 7); m.rod(team(side), 0, 0, -6, 0, 0, 1, 14, 11); m.box(team(side), -10, 10, -12, 12, 3, 25, { side: 1.6, front: 1.4, corner: 3 }); m.box(STEEL, -11, 11.6, -13.4, 13.4, 24, 29, { corner: 4, side: 1 }); m.box(STEEL, -6, 6, -7, 7, 29, 31.4, { corner: 3 });
    for (const y of [-9, -3, 3, 9]) m.ball(BRASS, 11, y, 26.6, 1.3); m.box(DARK, 9, 11, -10, 10, 13, 22); m.mark(13, 5, 17.6, LOOKS[mood][1], face(RAMPS.lamp), 9); m.mark(13, -5, 17.6, LOOKS[mood][0], face(RAMPS.lamp), 9); m.box(STEEL, 9, 11.4, -7, 7, 4.6, 10.6); m.mark(13, 0, 7.6, MOUTHS[mood][frame], face(RAMPS.lamp), 9); for (const y of [-13.4, 13.4]) m.rod(BRASS, 0, y * 0.9, 15, 0, y * 1.1, 15, 3);
  },
  thumper(m, side, mood, frame) { // jaw like a digger bucket
    m.box(team(side), -9, 9, -19, 19, -6, 6, { side: 2, corner: 4 }); for (const y of [-15, 15]) m.ball(STEEL, 0, y, 7, 6.4, 5, 6); m.box(team(side), -9, 8, -10, 10, 6, 27, { side: 2, front: 2, corner: 2 }); m.box(team(side), 4, 11, -11, 11, 21.4, 25, { front: -1 }); m.box(IRON, 4, 9, -9, 9, 14, 21.4); m.box(STEEL, -6, 13, -12.4, 12.4, 2.4, 12.6, { front: -1.4, side: -1, corner: 2.4 });
    m.mark(15, 4.8, 18, LOOKS[mood][1].slice(1, 5), face(RAMPS.lamp), 9); m.mark(15, -4.8, 18, LOOKS[mood][0].slice(1, 5), face(RAMPS.lamp), 9); m.mark(16, 0, 7.4, MOUTHS[mood][frame], face(RAMPS.lamp), 9); m.rod(IRON, -14, 15, 24, 14, 15, 24, 5); m.rod(YELLOW, 11, 15, 24, 14.4, 15, 24, 5.8); m.ball(RED, 14, 15, 24, 3.2); for (const y of [-9.6, 9.6]) m.ball(BRASS, 13, y, 10.4, 1.2);
  },
  magnet(m, side, mood, frame) { // tall lampshade head, pale eyes, the horseshoe behind
    m.rod(STEEL, 0, 0, -4, 0, 0, 5, 3.4); m.box(team(side), -6, 6, -10, 10, -6, 0, { side: 2 });
    for (const y of [-1, 1]) { m.rod(RED, -6, 13 + y * 5, 21, -6, 13 + y * 5, 30, 2.6); m.rod(TIP, -6, 13 + y * 5, 29, -6, 13 + y * 5, 34, 2.7); } m.rod(RED, -6, 9, 20, -6, 17, 20, 2.6); m.rod(IRON, -6, 13, -4, -6, 13, 19, 1.5);
    m.rod(team(side), 0, 0, 3, 0, 0, 28, 11.4, 6); m.rod(STEEL, 0, 0, 2.4, 0, 0, 4.4, 12); m.ball(STEEL, 0, 0, 28, 6, 6, 4); m.rod(BRASS, 0, 0, 30, 0, 0, 34, 1.2);
    const pale = { w: RAMPS.glass[6], k: INK, c: RAMPS.glass[4], d: RAMPS.glass[3], r: RAMPS.red[3] }; m.mark(10, 4, 18, LOOKS[mood][1], pale, 9); m.mark(10, -4, 18, LOOKS[mood][0], pale, 9); m.mark(12, 0, 9, MOUTHS[mood][frame], pale, 9);
  },
  scorcher(m, side, mood, frame) { // welder's mask, fuel bottles behind
    m.ball(team(side), 0, 0, -4, 12, 17, 9); for (const y of [-12, 12]) { m.rod(TIP, -8, y, -4, -8, y, 20, 5); m.ball(RED, -8, y, 20, 5); m.rod(BRASS, -8, y, 23, -8, y, 28, 2); m.rod(RED, -8, y, 8, -8, y, 12, 5.3); }
    m.ball(team(side), 0, 0, 16, 11, 11.6, 12); m.box(IRON, 2, 12, -9.6, 9.6, 5, 24, { front: 2, side: 0.6, corner: 3, nose: 2 }); for (const y of [-10.6, 10.6]) m.rod(BRASS, 3, y * 0.9, 16, 3, y * 1.1, 16, 2.6);
    m.mark(14, 0, 17.4, { calm: ['cccccccccccccc', 'wwwkkwwwwkkwww', 'wwwkkwwwwkkwww', 'dddddddddddddd'], shout: ['kkcccccccccckk', 'wwkkkwwwwkkkww', 'wwwkkwwwwkkwww', 'dddddddddddddd'], worry: ['ccccckkkkccccc', 'wwkwwwwwwwwkww', 'wwwwwwwwwwwwww', '..dddddddddd..'], happy: ['..cccc..cccc..', '.cwwwwccwwwwc.', 'cww..wwww..wwc', 'cc....cc....cc'] }[mood], face(RAMPS.hot), 9);
    for (let i = 0; i < 3; i++) m.mark(14, 0, 11 - i * 2.6, [frame && i < 3 ? 'oyyyyyyo' : 'd.d.dd.d.d'], { o: RAMPS.hot[3], y: RAMPS.hot[mood === 'worry' ? 3 : 5], d: RAMPS.iron[5] }, 9);
  },
  beamer(m, side, mood, frame) { // a lens with shutters for brows
    m.rod(STEEL, 0, 0, -2, 0, 0, 5, 4); m.box(team(side), -7, 7, -13, 13, -6, 1, { side: 3 }); m.box(STEEL, -9, -6, -14, 14, 6, 30, { side: 2 }); m.box(STEEL, -5, -2, -13, 13, 7, 31, { side: 2 }); m.rod(team(side), -8, 0, 17, 8, 0, 17, 9, 12.4); m.rod(STEEL, 7, 0, 17, 10, 0, 17, 13); m.ball(shine(RAMPS.glass, 3.4), 8, 0, 17, 5, 10.4, 10.4);
    const pupil = mood === 'worry' ? 3 : mood === 'shout' ? 2.4 : 4, rows = []; for (let y = -5; y <= 5; y++) { let row = ''; for (let x = -5; x <= 5; x++) { const d = Math.hypot(x, y); row += d < pupil ? 'w' : d < pupil + 1.4 ? 'c' : '.'; } rows.push(row); } m.mark(14, 0, 17, rows, { w: 0xffffffff >>> 0, c: RAMPS.glass[5] }, 9);
    const iron = { k: RAMPS.iron[1], s: RAMPS.steel[4] }, top = { calm: ['.kkkkkkkkkkkkk.', 'sssssssssssssss'], shout: ['kkk.........kkk', 'skkkk.....kkkks', '.sskkkk.kkkkss.', '...sskkkkkss...', '.....sssss.....'], worry: ['.....kkkkk.....', '..kkkkkkkkkkk..', 'kkkksssssssskkk', 'sss.........sss'], happy: null }[mood]; if (top) m.mark(14, 0, 24.6, top, iron, 9); else m.mark(14, 0, 9.4, ['..sssssssssss..', '.kkkkkkkkkkkkk.', '...kkkkkkkkk...'], iron, 9);
    m.mark(9, 0, 2, frame ? ['cccccccc', 'cwcwcwcc', 'cccccccc'] : ['cdcdcdcd', 'dcdcdcdc'], { c: RAMPS.glass[4], d: RAMPS.glass[2], w: RAMPS.glass[6] }, 12);
  },
  // the old tin general: a kettle for a helmet, one eyeglass, a moustache off a wire brush, medals
  boss(m, side, mood, frame) {
    m.box(team(side), -8, 8, -17, 17, -8, 2, { side: 3, corner: 2 }); for (const y of [-14, 14]) { m.box(BRASS, -5, 7, y - 4, y + 4, 0, 3, { corner: 1 }); for (let i = -3; i <= 3; i += 2) m.rod(BRASS, 7, y + i, 1, 7.4, y + i, -3, 0.8); }
    m.box(plain(RAMPS.concrete, 0.9, (x, y, z) => blotch(x + y * 1.3 + 30, z + 30, 5) > 0.68 ? (swap = RAMPS.rust, 0) : 0), -9, 9, -10, 10, 1, 21, { corner: 3, side: -0.6 }); m.box(STEEL, 8.4, 9.6, 5, 9.6, 15, 20); m.ball(STEEL, 10, 0, 11.4, 2.6, 2.6, 2.2);
    const tin = plain(RAMPS.steel, 0.4, worn); m.rod(tin, 0, 0, 19, 0, 0, 22, 13.4, 12.6); m.rod(tin, 0, 0, 21, 0, 0, 29, 11.6, 7.4); m.rod(m.parts.length ? team(side) : tin, 0, 0, 22.4, 0, 0, 24.4, 11.6, 11); m.ball(BRASS, 0, 0, 31, 1.8); m.rod(tin, 0, 10, 23, 0, 17.4, 30, 2.6, 1.5); m.rod(IRON, 0, -10.6, 27.6, 0, -16, 26.4, 1.1); m.rod(IRON, 0, -16, 26.4, 0, -16, 21.4, 1.1); m.rod(IRON, 0, -16, 21.4, 0, -11.6, 20.8, 1.1);
    m.mark(13, 4.6, 16, LOOKS[mood][1], face(RAMPS.lamp), 9); m.mark(13, -4.6, 16, LOOKS[mood][0], face(RAMPS.lamp), 9);
    m.mark(13.4, -4.6, 16, ['..bbbb..', '.b....b.', 'b......b', 'b......b', 'b......b', 'b......b', '.b....b.', '..bbbb..', '..b.....', '.b......'], { b: RAMPS.brass[5] }, 9);
    m.mark(13, 0, 3.4, MOUTHS[mood][frame], face(RAMPS.lamp), 9); m.mark(13.5, 0, 8.6, frame ? ['..ggggssgggg..', 'gGgGgGggGgGgGg', 'G.G.G....G.G.G'] : ['..gggssssggg..', '.gGgGgGGgGgGg.', 'gG.G.G..G.G.Gg', 'G............G'], { g: RAMPS.bark[5], s: RAMPS.bark[6], G: RAMPS.bark[3] }, 9);
    m.mark(9, -9, -4.6, ['rr', 'yy', 'yy'], { r: RAMPS.red[3], y: RAMPS.brass[5] }, 9); m.mark(9, -5.6, -4.6, ['cc', 'ss', 'ss'], { c: RAMPS.glass[3], s: RAMPS.steel[6] }, 9);
  },
};
function portraitPad(kind, side, mood, frame) {
  const m = new Model(), ramp = SIDE_RAMP(side), out = new Pad(40, 40, 0, 0), open = mood === 'shout' || frame; HEADS[kind](m, side, mood, frame);
  // behind: a control room, dark at the edges, with a glow behind the head and a row of lights
  for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) { const glow = 2.1 - Math.hypot(x - 20, y - 17) / 13 + ((x + y & 1) ? 0.22 : -0.22); out.set(x, y, glow > 1.3 ? ramp[2] : glow > 0.55 ? ramp[1] : glow > -0.1 ? ramp[0] : RAMPS.iron[0]); if (y % 8 === 7 && glow <= 0.55) out.set(x, y, INK); }
  for (let i = 0; i < 4; i++) { out.rect(2, 4 + i * 5, 3, 2, (i + (frame ? 1 : 0)) % 3 ? RAMPS.green[3] : RAMPS.red[4]); out.rect(35, 4 + i * 5, 3, 2, (i + (frame ? 2 : 0)) % 3 ? RAMPS.lamp[3] : RAMPS.iron[3]); }
  const head = render(m, { turn: Math.PI / 2 + 0.26, ky: 0.3, kz: 0.94, shadow: false }); out.over(head, 20 - head.ox, 37 - head.oy + (open && frame ? -1 : 0)); return out;
}
function iconPad(kind, side) {
  const make = scale => {
    if (ROBOTS[kind]) return robotPad(kind, side, 1, 'stand', 0, scale);
    if (GUNS[kind]) return gunPad(kind, side, 1, 0, { scale });
    const body = vehiclePad(kind, side, 1, 0, { scale }); if (!TURRETS[kind]) return body;
    const top = turretPad(kind, side, 1, 0, { scale }), out = new Pad(120, 120, 60, 70); out.over(body, 60 - body.ox, 70 - body.oy); out.over(top, 60 - top.ox, 70 - top.oy); return out.trim();
  };
  let scale = Math.min(33 / make(1).w, 29 / make(1).h), pic = make(scale); while (pic.w > 34 || pic.h > 30) { scale *= 0.96; pic = make(scale); }
  const out = new Pad(34, 30, 0, 0); out.over(pic, (34 - pic.w) >> 1, (30 - pic.h) >> 1); return out;
}

// ---------- panels ----------
function panelPad(w, h, kind) {
  w = Math.max(6, Math.round(w)); h = Math.max(6, Math.round(h)); const pad = new Pad(w, h), pressed = kind === 'pressed', button = kind === 'button' || pressed, inset = kind === 'inset', ramp = button ? RAMPS.steel : RAMPS.iron, base = inset ? 0 : button ? (pressed ? 2 : 3) : 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let t = base + (blotch(x + w * 3, y * 2.2 + h, 11) > 0.66 ? (inset ? 1 : -1) : 0); const line = chance(y, w, 4); if (!inset && line > 0.9 && blotch(x + y * 31, y, 16) > 0.62) t += 1;
    pad.px[y * w + x] = !inset && !button && blotch(x + 400, y + w, 6) > 0.84 ? RAMPS.rust[2] : ramp[clampTone(t)];
  }
  const frame = (n, lit, dark) => { for (let x = n; x < w - n; x++) { pad.set(x, n, lit); pad.set(x, h - 1 - n, dark); } for (let y = n; y < h - n; y++) { pad.set(n, y, y === h - 1 - n ? dark : lit); pad.set(w - 1 - n, y, y === n ? lit : dark); } };
  frame(0, INK, INK);
  if (inset) { frame(1, ramp[1], ramp[4]); frame(2, INK, ramp[1]); return pad; }
  if (pressed) { frame(1, ramp[0], ramp[3]); frame(2, ramp[1], ramp[3]); } else { frame(1, ramp[button ? 6 : 5], ramp[button ? 1 : 0]); frame(2, ramp[button ? 5 : 3], ramp[button ? 2 : 1]); }
  if (button) { for (const x of [0, w - 1]) for (const y of [0, h - 1]) pad.set(x, y, 0); return pad; }
  // plates: a seam now and then, rivets round the edge
  const rivet = (x, y) => { pad.set(x, y, ramp[6]); pad.set(x + 1, y, ramp[4]); pad.set(x, y + 1, ramp[4]); pad.set(x + 1, y + 1, ramp[1]); pad.set(x + 2, y + 1, ramp[0]); pad.set(x + 1, y + 2, ramp[0]); pad.set(x + 2, y + 2, ramp[0]); };
  if (w > 110) for (let n = 1, parts = Math.round(w / 84); n < parts; n++) { const x = Math.round(w * n / parts); for (let y = 3; y < h - 3; y++) { pad.set(x, y, ramp[0]); pad.set(x + 1, y, ramp[4]); } } if (h > 110) for (let n = 1, parts = Math.round(h / 84); n < parts; n++) { const y = Math.round(h * n / parts); for (let x = 3; x < w - 3; x++) { pad.set(x, y, ramp[0]); pad.set(x, y + 1, ramp[4]); } }
  if (w > 18 && h > 18) { const across = Math.max(1, Math.round((w - 12) / 28)), down = Math.max(1, Math.round((h - 12) / 28)); for (let i = 0; i <= across; i++) { const x = Math.round(5 + (w - 12) * i / across); rivet(x, 5); rivet(x, h - 7); } for (let i = 1; i < down; i++) { const y = Math.round(5 + (h - 12) * i / down); rivet(5, y); rivet(w - 7, y); } }
  return pad;
}

// ---------- letters ----------
const FONT = (() => {
  const all = {}, add = (chars, rows) => { const list = rows.trim().split(/\s+/); [...chars].forEach((char, i) => { all[char] = list[i].split('/').map(row => row.replace(/-/g, '')); }); };
  // each letter: rows from the top, x = ink ; capitals 7 tall, small letters start lower and may hang 2 below
  add('ABCDEFGHIJKLM', '.xx./x..x/x..x/xxxx/x..x/x..x/x..x xxx./x..x/x..x/xxx./x..x/x..x/xxx. .xx./x..x/x.../x.../x.../x..x/.xx. xxx./x..x/x..x/x..x/x..x/x..x/xxx. xxxx/x.../x.../xxx./x.../x.../xxxx xxxx/x.../x.../xxx./x.../x.../x... .xx./x..x/x.../x.xx/x..x/x..x/.xxx x..x/x..x/x..x/xxxx/x..x/x..x/x..x xxx/.x./.x./.x./.x./.x./xxx ..xx/...x/...x/...x/x..x/x..x/.xx. x..x/x..x/x.x./xx../x.x./x..x/x..x x.../x.../x.../x.../x.../x.../xxxx x...x/xx.xx/x.x.x/x.x.x/x...x/x...x/x...x');
  add('NOPQRSTUVWXYZ', 'x..x/xx.x/xx.x/x.xx/x.xx/x..x/x..x .xx./x..x/x..x/x..x/x..x/x..x/.xx. xxx./x..x/x..x/xxx./x.../x.../x... .xx./x..x/x..x/x..x/x.xx/x..x/.xxx xxx./x..x/x..x/xxx./x.x./x..x/x..x .xxx/x.../x.../.xx./...x/...x/xxx. xxxxx/..x../..x../..x../..x../..x../..x.. x..x/x..x/x..x/x..x/x..x/x..x/.xx. x...x/x...x/x...x/x...x/.x.x./.x.x./..x.. x...x/x...x/x...x/x.x.x/x.x.x/xx.xx/x...x x...x/x...x/.x.x./..x../.x.x./x...x/x...x x...x/x...x/.x.x./..x../..x../..x../..x.. xxxx/...x/..x./.x../x.../x.../xxxx');
  add('0123456789', '.xx./x..x/x..x/x..x/x..x/x..x/.xx. .x/xx/.x/.x/.x/.x/.x .xx./x..x/...x/..x./.x../x.../xxxx xxx./...x/...x/.xx./...x/...x/xxx. ..x./.xx./x.x./x.x./xxxx/..x./..x. xxxx/x.../xxx./...x/...x/x..x/.xx. .xx./x.../x.../xxx./x..x/x..x/.xx. xxxx/...x/..x./..x./.x../.x../.x.. .xx./x..x/x..x/.xx./x..x/x..x/.xx. .xx./x..x/x..x/.xxx/...x/...x/.xx.');
  add('!?.,:/%+-', 'x/x/x/x/x/./x .xx./x..x/...x/..x./..x./..../..x. ./././././x/x ../../../../../.x/.x/x. ./././x/././x ..x/..x/.x./.x./.x./x../x.. xx..x/xx..x/...x./..x../.x.../x..xx/x..xx .../.../.x./xxx/.x./.../... .../.../.../xxx/.../.../...'.replace(/-/g, ''));
  add('abcdefghijklm', './../.xxx/x..x/x..x/x..x/.xxx x.../x.../xxx./x..x/x..x/x..x/xxx. ./../.xx/x../x../x../.xx ...x/...x/.xxx/x..x/x..x/x..x/.xxx ./../.xx./x..x/xxxx/x.../.xxx .xx/x../xx./x../x../x../x.. ./../.xxx/x..x/x..x/x..x/.xxx/...x/.xx. x.../x.../xxx./x..x/x..x/x..x/x..x x/./x/x/x/x/x .x/../.x/.x/.x/.x/.x/.x/x. x.../x.../x..x/x.x./xx../x.x./x..x x/x/x/x/x/x/x ./../xxxx./x.x.x/x.x.x/x.x.x/x.x.x');
  add('nopqrstuvwxyz', './../xxx./x..x/x..x/x..x/x..x ./../.xx./x..x/x..x/x..x/.xx. ./../xxx./x..x/x..x/x..x/xxx./x.../x... ./../.xxx/x..x/x..x/x..x/.xxx/...x/...x ./../x.x/xx./x../x../x.. ./../.xxx/x.../.xx./...x/xxx. .x./.x./xxx/.x./.x./.x./.xx ./../x..x/x..x/x..x/x..x/.xxx ./../x..x/x..x/x..x/.xx./.xx. ./../x...x/x.x.x/x.x.x/x.x.x/.x.x. ./../x..x/x..x/.xx./x..x/x..x ./../x..x/x..x/x..x/x..x/.xxx/...x/.xx. ./../xxxx/...x/.xx./x.../xxxx');
  all['-'] = ['...', '...', '...', 'xxx']; all["'"] = ['x', 'x']; all['('] = ['.x', 'x.', 'x.', 'x.', 'x.', 'x.', '.x']; all[')'] = ['x.', '.x', '.x', '.x', '.x', '.x', 'x.']; all[' '] = ['..']; return all;
})();
function cssColour(text) { const c = cssColour.c || (cssColour.c = makeCanvas(1, 1).getContext('2d')); c.fillStyle = '#fff'; c.fillStyle = text; const s = c.fillStyle; return s[0] === '#' ? ink(s.slice(1)) : 0xffffffff >>> 0; }
function lettersPad(text, colour) {
  const list = [...text].map(char => FONT[char] || FONT['?']), wide = rows => rows.reduce((most, row) => Math.max(most, row.length), 0), w = list.reduce((sum, rows) => sum + wide(rows) + 1, 0), pad = new Pad(Math.max(2, w + 1), 10), main = cssColour(colour || '#fff'); let x = 0;
  for (const rows of list) { rows.forEach((row, y) => { for (let a = 0; a < row.length; a++) if (row[a] === 'x') pad.set(x + a + 1, y + 1, INK); }); x += wide(rows) + 1; } x = 0;
  for (const rows of list) { rows.forEach((row, y) => { for (let a = 0; a < row.length; a++) if (row[a] === 'x') pad.set(x + a, y, main); }); x += wide(rows) + 1; } return pad;
}

// ---------- 4. the ground ----------
/* Every ground pixel is one byte: which ramp (times 8) plus a shade 0..7, so shading is only arithmetic on the low three bits; a table of
   256 colours turns bytes into pixels at the very end. Textures are such bytes too, 256 x 256, and wrap. */
const GROUND = 0, ROAD = 1, WATER = 2, CLIFF = 3, DEEP = 4, ROUGH = 5, PAVED = 6;
// ramps in each look's table
const SOIL = 0, SOIL2 = 1, WAY = 2, WET = 3, TOP = 4, FACE = 5, PIT = 6, RUBBLE = 7, YARD = 8, CRUST = 9, PAINT = 10, PALE = 11, GLOW = 12, ODD = 13;
const YELLOW_PAINT = '4a3518 6b4c1a 8f681e b08425 cda034 e0b94c efd070 f9e6a0', WHITE_PAINT = '4b4a4e 66656a 838184 9f9d9c b8b5b0 cdcac2 e0ddd3 f2f0e6';
const RUST_ODD = '2c1512 4a2218 6b3320 8a4729 a55e33 bd7a45 d49a62 e8bd8b';
const LOOKS_OF_LAND = {
  scrap: {
    ramps: ['4a2c22 6b4029 835132 97623b a87346 ba8654 cd9f6b e3bf8e', '41211f 5f2f26 78402d 8b5035 9c613e af764d c49066 daaf88', '2e2223 43322d 544139 634f45 725e52 857163 9a8777 b5a392', '141f22 1d3230 29463b 365a47 476f53 638c65 88ab7a b9cf9a',
      '4c3530 6e4c3c 8a644b a07b59 b5916b c8a780 dbc09b efdcbc', '1f1418 35211f 4e3129 684234 835641 9d6d50 b78764 d0a37d', '08070c 100d15 1a141d 281d25 3a2a2e 4f3a38 695046 866a58', '38262a 523a36 6b5044 826453 967863 ab8f77 c2a98e dac5ab',
      '35323a 49464b 5b5859 6b6765 7b7670 8f897f a69f91 c2baa8', '241a1c 362728 4a3633 5e4640 735850 8a6d62 a28678 bda392', YELLOW_PAINT, WHITE_PAINT, '3a1a10 5c2b12 874417 b0641f cf8a30 e5ae4e f4ce7c fdeab4', RUST_ODD],
    warp: 3.2, face: 11, deep: 'chasm', patches: 0.6 },
  ember: {
    ramps: ['1d1620 2c222f 392d3b 463845 544550 66555c 7d6b6e 998785', '271a1e 38272a 483433 57413d 684e47 7c6055 957868 b29785', '141018 1f1a23 2b242d 373039 453c45 564b51 6c6063 877a7a', '0d2029 143340 1d4a56 295f67 3a777b 5a9691 8cb9ac cfe2cc',
      '2e222b 46353f 5d4850 735d62 8a7374 a18a87 b9a49c d4c2b4', '120b12 21141c 341f27 492c31 5e3b3b 754e49 8f665b aa8271', '4a0d10 8c1a0c c43a08 ea6408 fb9518 ffc23a ffe574 fffbd0', '1a131b 2c212b 40323d 54444f 695863 826f76 9c8a8d b9a9a7',
      '2b2831 3c3842 4c4751 5b555e 6b656b 7f787b 978e8c b3a9a2', '16090d 260f12 3a1617 501f1c 682b23 82392a a04c32 c2663e', YELLOW_PAINT, WHITE_PAINT, '4a0d10 7a1a10 a92f10 d1500f ee7a18 fca636 ffcf63 fff0ad', '3b2430 563544 71495a 8b6070 a57a87 bf989f d9babb eedcd8'],
    warp: 3.6, face: 12, deep: 'lava', patches: 0.58 },
  frost: {
    ramps: ['6484b4 84a3ca a2bfdd bbd4ea d0e3f2 e1eef8 f0f8fc ffffff', '587db0 7397c5 8fb2d8 a8c8e6 bfdaf0 d3e8f6 e6f3fb f8fdff', '3c4257 505a70 667187 7a8799 8d9aa9 a3b0bb bcc8cf d8e0e2', '143257 1c4a78 276294 367baa 4c95c0 73b7d6 a8d8ea def4f8',
      '6c8cb8 90add0 b0cae2 c9deee dcebf6 eaf4fa f6fbfe ffffff', '1b2238 28324f 384667 4b5d80 627699 7d92b0 9db1c8 c4d4e2', '050d24 091838 0f264f 173766 214b7e 316498 4a82b2 6ea6cc', '43618e 5a7ba7 7597c0 93b3d4 aecae2 c7ddee deedf7 f4fbff',
      '363d50 495165 5b6477 6c7687 7d8896 949fa9 b0b9be d0d7d8', '2a4a78 3b6294 4f7cae 6a98c4 8ab4d8 accfe8 cde6f4 ecf8fc', YELLOW_PAINT, '8aa9cd a6c2de bed6ea d2e4f2 e3eff8 f1f8fc ffffff ffffff', '2f5f92 4079ac 5695c4 74b2d8 98cde8 bfe4f3 e0f5fa ffffff', '3a3330 524640 6b5b50 847163 9d8978 b6a391 cfc0ae e6dccd'],
    warp: 3.2, face: 12, deep: 'water', patches: 0.56 },
  jungle: {
    ramps: ['1a3120 264626 335a2b 406c31 507f38 679643 86af53 afcb70', '2e2a1c 433c24 564c2c 685c34 796c3d 8f814b a99a5f c6b87e', '2b1d18 412c20 543a29 654732 75553c 8a684b a48160 c0a07c', '0c2b33 12424a 1a585c 246d69 338376 54a188 86c1a0 c3e0c0',
      '20401f 30592a 437235 578a3f 6ea14a 8ab75a aacb70 cfe093', '1a1a1a 2a2a25 3d3c31 52503e 69664d 827e60 9d9877 bab593', '04141e 072230 0b3242 114454 195866 256e78 388689 5aa39d', '0f221b 193620 244a27 315e2d 427334 588a3e 79a34e a2be69',
      '2c3029 3e4339 505547 606553 71765f 888c73 a3a68c c1c2a9', '1d1a14 2f291d 433a28 584c34 6e6042 867653 9f8f6a baab86', YELLOW_PAINT, WHITE_PAINT, '4a2146 6e3168 94478a b964a8 d98bc4 eeb3db fad6ee ffffff', '3d2a12 5f4317 88621d b08428 d0a63c e6c55d f5df8d fef4c4'],
    warp: 3.6, face: 12, deep: 'water', patches: 0.63 },
  city: {
    ramps: ['34333b 464549 575557 666363 76726f 8a857e a19b90 beb8aa', '33292a 473936 594842 69574d 7b675a 917c6a ab957f c6b29c', '16171d 20222a 2a2c34 34373f 40434b 53565d 6b6e73 8b8d8e', '10202c 17313f 204351 2a5661 386a72 558887 82aa9f b8ccb8',
      '403e45 58555a 6f6b6d 85807e 9a948e afa89e c5beb0 dcd6c6', '24151a 3c2325 553031 6d3f3d 864f49 a0675d ba8475 d5a796', '0a1a10 123018 1b4a1c 2b6b1e 47932a 74bb38 abdd58 e2f79a', '29282f 3d3b41 525054 676467 7c7877 938e89 aca69c c8c1b3',
      '2a2f39 39404c 485160 576171 677281 7e8996 9aa5ad bcc4c7', '181a1a 262926 363a33 484d41 5d6351 757b64 90967c afb49a', YELLOW_PAINT, WHITE_PAINT, '2b6b1e 47932a 74bb38 abdd58 e2f79a ffffd0 ffffff ffffff', RUST_ODD],
    warp: 0, face: 12, deep: 'ooze', patches: 0.66, square: true },
};
const tint = (v, by) => { const t = (v & 7) + by; return (v & 248) | (t < 0 ? 0 : t > 7 ? 7 : t); };

// smooth noise that wraps at 256, `cells` blobs across (and `down` of them the other way)
function wrapNoise(cells, seed, down) {
  const out = new Float32Array(65536), tall = down || cells, row = new Float32Array(cells * 2);
  for (let y = 0; y < 256; y++) {
    const fy = y * tall / 256, b = Math.floor(fy); let v = fy - b; v = v * v * (3 - 2 * v); const b1 = (b + 1) % tall;
    for (let a = 0; a < cells; a++) row[a] = chance(a, b, seed) * (1 - v) + chance(a, b1, seed) * v;
    for (let x = 0; x < 256; x++) { const fx = x * cells / 256, a = Math.floor(fx); let u = fx - a; u = u * u * (3 - 2 * u); out[y << 8 | x] = row[a] * (1 - u) + row[(a + 1) % cells] * u; }
  }
  return out;
}
/* cells like cracked mud or cobbles, wrapping: for each pixel which cell (id), how near its edge (edge, in pixels) and how it's tilted to the light (lit) */
function cobbles(size, seed, jitter) {
  const n = Math.round(256 / size), step = 256 / n, ids = new Int32Array(65536), edge = new Float32Array(65536), lit = new Float32Array(65536), j = jitter === undefined ? 0.8 : jitter, px = new Float32Array(n * n), py = new Float32Array(n * n);
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { px[b * n + a] = (a + 0.5 + (chance(a, b, seed) - 0.5) * j) * step; py[b * n + a] = (b + 0.5 + (chance(a, b, seed + 1) - 0.5) * j) * step; }
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const ca = Math.floor(x / step), cb = Math.floor(y / step); let d1 = 1e9, d2 = 1e9, best = 0, bx = 0, by = 0;
    for (let b = cb - 1; b <= cb + 1; b++) for (let a = ca - 1; a <= ca + 1; a++) { const wa = (a + n) % n, wb = (b + n) % n, k = wb * n + wa, dx = x - px[k] - (a - wa) * step, dy = y - py[k] - (b - wb) * step, d = Math.sqrt(dx * dx + dy * dy); if (d < d1) { d2 = d1; d1 = d; best = k; bx = dx; by = dy; } else if (d < d2) d2 = d; }
    const i = y << 8 | x; ids[i] = hash(best, seed, 77); edge[i] = d2 - d1; lit[i] = -(bx + by) / step;
  }
  return { ids, edge, lit };
}
// little hand-made marks scattered over a texture: a = 2 darker, b = 1 darker, c = 1 lighter, d = 2 lighter
const STEP_OF = { a: -2, b: -1, c: 1, d: 2, e: 3 };
const MARKS = {
  pebble: [['cd.', 'dcb', '.ba'], ['dc', 'ba'], ['.dd.', 'dccb', 'bbaa'], ['d', 'a'], ['cdc.', 'ccbb', '.aaa']],
  ripple: [['..cccc..', 'cc....bb', 'bb......'], ['.ccccc', 'bbbbb.'], ['cccc...', '.bbbccc', '....bbb'], ['ccc', 'bbb']],
  dust: [['cc', 'c.'], ['bb', '.b'], ['ccc'], ['bb'], ['b.b'], ['c']],
  crack: [['a.......', '.aa...a.', '..caaa..', '....cba.', '......ca'], ['..a', '.ab', '.ac', 'aac', 'ac.'], ['aa...', '.caaa', '...cc']],
  grass: [['d..d.', 'cd.dc', '.cdc.', 'abbba'], ['.d.', 'cdc', 'bcb', '.a.'], ['d.d', 'cdb', 'bab'], ['c..d', '.cd.', '.bb.'], ['d.', 'cb', 'aa']],
  leaf: [['.dd.', 'dccb', '.ba.'], ['d..', 'cd.', 'bca', '.ba'], ['..d.d', '.dcdb', 'dcba.', '.ba..']],
  drift: [['...dddd...', '.ddcccccb.', 'dcc....bbb', '.....bbb..'], ['..ddd..', 'ddcccbb', '...bbb.'], ['dddd', '.bbb'], ['...bbbbb', 'bbbb....']],
  glint: [['d'], ['.d.', 'ded', '.d.'], ['dd']],
  wave: [['..cccc....', 'cc....cccc'], ['.ddd..', 'd...cc'], ['cccc', '....'], ['..ccc', 'cc...'], ['bbbbb', '..bbb'], ['.bbbb.', 'bb..bb']],
  stain: [['.bbb.', 'bbbbb', 'bbbb.', '.bb..'], ['bb', 'bb', 'b.', 'b.'], ['.bb', 'bbb']],
  scrap: [['.dd.', 'dcca', 'caab', '.ab.'], ['dddd', 'caab', 'aaaa'], ['d..', '.c.', '..b'], ['ddc', 'd.a', 'caa']],
};
function scatter(tex, names, count, seed, ramp) {
  const roll = dice(seed), list = names.split(' ').reduce((all, name) => all.concat(MARKS[name]), []);
  for (let i = 0; i < count; i++) { const rows = list[roll() * list.length | 0], x0 = roll() * 256 | 0, y0 = roll() * 256 | 0, flip = roll() < 0.5 && rows[0].length > 4;
    rows.forEach((row, b) => { for (let a = 0; a < row.length; a++) { const by = STEP_OF[row[flip ? row.length - 1 - a : a]]; if (!by) continue; const at = (y0 + b & 255) << 8 | (x0 + a & 255); tex[at] = ramp === undefined ? tint(tex[at], by) : ramp * 8 + 4 + by; } }); }
  return tex;
}
// flat patches with clean edges: two noises added and cut into steps
function patchy(ramp, base, seed, coarse, fine, steps) {
  const a = wrapNoise(coarse, seed), b = wrapNoise(fine, seed + 1), tex = new Uint8Array(65536);
  for (let i = 0; i < 65536; i++) { const v = a[i] * 0.6 + b[i] * 0.4; let t = base; for (const [cut, by] of steps) if (cut < 0.5 ? v < cut : v > cut) t += by; tex[i] = ramp * 8 + t; } return tex;
}
const SOFT = [[0.34, -1], [0.66, 1]], BUSY = [[0.4, -1], [0.27, -1], [0.6, 1], [0.74, 1]];
// slabs w x h with lit and dark edges, each a shade of its own, chipped here and there
function slabs(ramp, base, w, h, seed, rivets) {
  const tex = new Uint8Array(65536), dirt = wrapNoise(20, seed), chips = wrapNoise(64, seed + 3), broad = wrapNoise(6, seed + 5);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const i = y << 8 | x, a = x % w, b = y % h, own = chance(x / w | 0, y / h | 0, seed); let t = base + (own > 0.84 ? 1 : own < 0.16 ? -1 : 0) + (dirt[i] * 0.6 + broad[i] * 0.4 > 0.63 ? -1 : 0);
    if (a === 0 || b === 0) t = base - 2 + (chips[i] > 0.7 ? 1 : 0); else if (a === 1 || b === 1) t += chips[i] > 0.3 ? 1 : 0; else if ((a === w - 1 || b === h - 1) && chips[i] > 0.45) t -= 1;
    if (rivets && (a === 3 || a === w - 3) && (b === 3 || b === h - 3)) t = base + 2; if (rivets && (a === 4 || a === w - 2) && (b === 4 || b === h - 2) ) t = base - 1;
    tex[i] = ramp * 8 + clampTone7(t);
  }
  return tex;
}
const clampTone7 = t => t < 0 ? 0 : t > 7 ? 7 : t;
function stones(tex, size, seed, ramp, share, base) { // loose stones laid over a texture
  const c = cobbles(size, seed, 0.9);
  for (let i = 0; i < 65536; i++) { const own = (c.ids[i] >>> 0) % 1000 / 1000; if (own > share) continue; const e = c.edge[i]; if (e < 1.1) { tex[i] = tint(tex[i], -2); continue; } const l = c.lit[i]; tex[i] = ramp * 8 + clampTone7(Math.round(base + (own * 7919 % 1 - 0.5) * 1.4 + (l > 0.2 ? 1.5 : l < -0.2 ? -1.3 : 0) + (e < 2.2 ? (l > 0 ? 0.6 : -0.6) : 0))); }
  return tex;
}
const lands = {};
function landOf(name) {
  if (lands[name]) return lands[name];
  const info = LOOKS_OF_LAND[name], land = { name, info, table: new Uint32Array(256), tex: [] }, tex = land.tex; let soil, soil2, way, wet, top, pit, rubble, yard;
  info.ramps.forEach((text, r) => ramp(text).forEach((colour, t) => { land.table[r * 8 + t] = colour; }));
  const wave = scatter(patchy(WET, 2, 41, 10, 30, [[0.36, -1], [0.68, 1]]), 'wave', 420, 42);
  if (name === 'scrap') {
    soil = scatter(scatter(scatter(patchy(SOIL, 4, 1, 9, 34, SOFT), 'ripple', 260, 2), 'dust', 420, 3), 'pebble', 190, 4); scatter(soil, 'crack', 26, 5); scatter(soil, 'scrap', 14, 6, ODD);
    soil2 = scatter(scatter(scatter(patchy(SOIL2, 4, 7, 12, 40, BUSY), 'pebble', 260, 8), 'crack', 70, 9), 'dust', 260, 10); scatter(soil2, 'scrap', 22, 11, ODD);
    rubble = scatter(stones(scatter(patchy(SOIL2, 3, 12, 12, 40, SOFT), 'dust', 200, 13), 8, 14, RUBBLE, 0.62, 4), 'scrap', 70, 15, ODD);
    top = scatter(scatter(patchy(TOP, 4, 16, 8, 26, SOFT), 'crack', 60, 17), 'pebble', 120, 18); yard = scatter(scatter(slabs(YARD, 4, 32, 32, 19), 'crack', 44, 20), 'stain', 90, 21);
  } else if (name === 'ember') {
    const c = cobbles(21, 30, 0.9); soil = scatter(patchy(SOIL, 3, 1, 9, 34, SOFT), 'dust', 420, 3); for (let i = 0; i < 65536; i++) { if (c.edge[i] < 1.1) soil[i] = tint(soil[i], -2); else if (c.edge[i] < 2.2 && c.lit[i] > 0) soil[i] = tint(soil[i], 1); } scatter(soil, 'pebble', 200, 4);
    soil2 = scatter(scatter(patchy(SOIL2, 3, 7, 12, 40, BUSY), 'pebble', 200, 8), 'ripple', 120, 9);
    rubble = stones(scatter(patchy(SOIL, 2, 12, 12, 40, SOFT), 'dust', 200, 13), 9, 14, RUBBLE, 0.66, 4); top = scatter(scatter(patchy(TOP, 4, 16, 8, 26, SOFT), 'crack', 90, 17), 'pebble', 120, 18); yard = scatter(scatter(slabs(YARD, 4, 32, 32, 19), 'crack', 60, 20), 'stain', 120, 21);
    // lava: plates of crust afloat on the glow
    const plates = cobbles(23, 50, 0.95), heat = wrapNoise(7, 51), wob = wrapNoise(50, 52); pit = new Uint8Array(65536);
    for (let i = 0; i < 65536; i++) { const open = (heat[i] - 0.3) * 13, e = plates.edge[i] + (wob[i] - 0.5) * 4 - Math.max(0, open) ; if (e > 4.4) pit[i] = CRUST * 8 + clampTone7(Math.round(2 + plates.lit[i] * 3 + (wob[i] > 0.62 ? 1 : 0))); else if (e > 3.3) pit[i] = PIT * 8 + 1; else pit[i] = PIT * 8 + clampTone7(Math.round(5.3 - Math.max(-1, e) * 1.1 + (wob[i] - 0.5) * 2 - (heat[i] > 0.62 ? (wob[i] > 0.5 ? 1 : 0) : 0))); }
  } else if (name === 'frost') {
    soil = scatter(scatter(scatter(patchy(SOIL, 5, 1, 7, 22, SOFT), 'drift', 200, 2), 'dust', 120, 3), 'glint', 60, 4); soil2 = scatter(scatter(patchy(SOIL2, 4, 7, 9, 26, SOFT), 'crack', 60, 8), 'drift', 90, 9);
    rubble = stones(patchy(SOIL, 4, 12, 12, 40, SOFT), 10, 14, CRUST, 0.6, 5); top = scatter(patchy(TOP, 5, 16, 7, 22, SOFT), 'drift', 120, 17); yard = scatter(scatter(slabs(YARD, 4, 32, 32, 19), 'crack', 44, 20), 'stain', 60, 21);
    const snowed = wrapNoise(9, 23), ragged = wrapNoise(50, 24); for (let i = 0; i < 65536; i++) { const s = snowed[i] + (ragged[i] - 0.5) * 0.2; if (s > 0.7) yard[i] = soil[i]; else if (s > 0.67) yard[i] = SOIL * 8 + 2; }
  } else if (name === 'jungle') {
    soil = scatter(scatter(scatter(patchy(SOIL, 3, 1, 10, 34, BUSY), 'grass', 900, 2), 'leaf', 130, 3), 'dust', 260, 4); scatter(soil, 'glint', 40, 5, GLOW); soil2 = scatter(scatter(scatter(patchy(SOIL2, 4, 7, 12, 40, SOFT), 'pebble', 160, 8), 'dust', 300, 9), 'leaf', 60, 10, ODD);
    rubble = scatter(scatter(patchy(RUBBLE, 2, 12, 16, 48, BUSY), 'leaf', 1100, 13), 'grass', 300, 14); scatter(rubble, 'glint', 50, 15, ODD); top = scatter(scatter(patchy(TOP, 3, 16, 9, 30, SOFT), 'grass', 620, 17), 'leaf', 120, 18); yard = scatter(scatter(slabs(YARD, 4, 16, 16, 19), 'crack', 90, 20), 'stain', 90, 21);
    const moss = wrapNoise(11, 23), ragged = wrapNoise(50, 24); for (let i = 0; i < 65536; i++) if (moss[i] + (ragged[i] - 0.5) * 0.3 > 0.68) yard[i] = soil[i];
  } else {
    soil = scatter(scatter(scatter(slabs(SOIL, 4, 16, 16, 1), 'crack', 110, 2), 'stain', 130, 3), 'dust', 200, 4); soil2 = scatter(scatter(patchy(SOIL2, 4, 7, 12, 40, BUSY), 'pebble', 330, 8), 'scrap', 40, 9, ODD); scatter(soil2, 'grass', 36, 10, CRUST);
    rubble = scatter(stones(patchy(SOIL2, 2, 12, 12, 40, SOFT), 9, 14, RUBBLE, 0.7, 4), 'scrap', 90, 15, FACE); top = scatter(scatter(slabs(TOP, 4, 32, 16, 16), 'crack', 60, 17), 'stain', 90, 18); yard = scatter(scatter(slabs(YARD, 4, 32, 32, 19, true), 'stain', 110, 20), 'dust', 120, 21);
    const plates = cobbles(13, 50, 0.95); pit = patchy(PIT, 3, 51, 9, 28, SOFT); for (let i = 0; i < 65536; i++) { const own = (plates.ids[i] >>> 0) % 100; if (own < 24) { const d = plates.edge[i]; if (d > 5) pit[i] = PIT * 8 + (plates.lit[i] > 0.1 ? 6 : 5); else if (d > 3.6) pit[i] = PIT * 8 + 2; } }
  }
  way = scatter(scatter(patchy(WAY, name === 'city' ? 3 : 4, 31, 11, 40, name === 'city' ? SOFT : BUSY), 'dust', 420, 32), name === 'city' ? 'stain' : 'pebble', name === 'city' ? 70 : 150, 33); scatter(way, 'crack', name === 'city' ? 50 : 24, 34);
  if (!pit) pit = name === 'scrap' ? patchy(PIT, 1, 51, 12, 40, SOFT) : scatter(patchy(PIT, 2, 51, 9, 28, SOFT), 'wave', 200, 52);
  tex[GROUND] = soil; tex[ROAD] = way; tex[WATER] = wave; tex[CLIFF] = top; tex[DEEP] = pit; tex[ROUGH] = rubble; tex[PAVED] = yard; land.soil2 = soil2;
  // the face of a cliff: upright ribs of rock, or brickwork in the city
  const face = land.face = new Uint8Array(65536), ribs1 = wrapNoise(44, 60, 5), ribs2 = wrapNoise(90, 61, 20), ledge = wrapNoise(18, 62, 64);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const i = y << 8 | x; if (name === 'city') { const row = y % 12 / 3 | 0, mortar = y % 3 === 2 || (x + (row & 1) * 3) % 6 === 0, own = chance((x + (row & 1) * 3) / 6 | 0, y / 3 | 0, 63); face[i] = mortar ? 2 : own > 0.8 ? 5 : own < 0.2 ? 3 : 4; } else { const here = ribs1[i] * 0.7 + ribs2[i] * 0.3, next = ribs1[y << 8 | (x + 2 & 255)] * 0.7 + ribs2[y << 8 | (x + 2 & 255)] * 0.3; face[i] = clampTone7(Math.round(3.4 + (here - next) * 11 + (ledge[i] > 0.72 ? 1 : ledge[i] < 0.25 ? -1 : 0))); } }
  // where edges wander, and the slow noises that choose between soils
  const wx1 = wrapNoise(14, 70), wx2 = wrapNoise(52, 71), wy1 = wrapNoise(14, 72), wy2 = wrapNoise(52, 73); land.wx = new Float32Array(65536); land.wy = new Float32Array(65536); land.broad = wrapNoise(7, 74); land.ragged = wrapNoise(48, 75);
  const roam = info.square ? 1.1 : info.warp * 2; for (let i = 0; i < 65536; i++) { land.wx[i] = ((wx1[i] - 0.5) * 0.9 + (wx2[i] - 0.5) * 0.75) * roam; land.wy[i] = ((wy1[i] - 0.5) * 0.9 + (wy2[i] - 0.5) * 0.75) * roam; }
  return (lands[name] = land);
}

/* Which way each road tile runs: 0 none, 1 along x, 2 along y (add 4 for a crossing place by a junction), and the middle of the road in pixels. */
const roadPlans = new WeakMap();
function roadPlan(map) {
  const known = roadPlans.get(map.ground); if (known) return known;
  const { w, h, ground } = map, way = new Uint8Array(w * h), mid = new Int16Array(w * h), is = (x, y) => x >= 0 && y >= 0 && x < w && y < h && ground[y * w + x] === ROAD;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (is(x, y)) {
    let l = 0, r = 0, u = 0, d = 0; while (l < 9 && is(x - l - 1, y)) l++; while (r < 9 && is(x + r + 1, y)) r++; while (u < 9 && is(x, y - u - 1)) u++; while (d < 9 && is(x, y + d + 1)) d++;
    const wide = l + r + 1, tall = u + d + 1, i = y * w + x; if (wide >= tall + 2 && tall <= 3) { way[i] = 1; mid[i] = (y - u) * 16 + tall * 8; } else if (tall >= wide + 2 && wide <= 3) { way[i] = 2; mid[i] = (x - l) * 16 + wide * 8; }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (way[i] === 1 && ((is(x + 1, y) && way[i + 1] === 0) || (is(x - 1, y) && way[i - 1] === 0))) way[i] |= 4; else if (way[i] === 2 && ((is(x, y + 1) && way[i + w] === 0) || (is(x, y - 1) && way[i - w] === 0))) way[i] |= 4; }
  const plan = { way, mid }; roadPlans.set(map.ground, plan); return plan;
}

const EDGE = 16;   // pixels worked out beyond the piece on every side, so that shadows and cliffs know what's next door
const LEAN = [0, 0.05, 0, 0.1, 0.02, 0, 0.03];   // kinds that win a close contest for a pixel
let scratch = null;
function paintGround(c, map, tx, ty, tw, th) {
  const land = landOf(map.look || look), { info, table } = land, mw = map.w, mh = map.h, ground = map.ground, plan = roadPlan(map), W = tw * 16, H = th * 16, PW = W + EDGE * 2, PH = H + EDGE * 2, X0 = tx * 16 - EDGE, Y0 = ty * 16 - EDGE;
  if (!scratch || scratch.size < PW * PH) { const size = PW * PH; scratch = { size, kind: new Uint8Array(size), other: new Uint8Array(size), dist: new Uint8Array(size), drop: new Uint8Array(size), from: new Uint8Array(size), dark: new Uint8Array(size) }; }
  const { kind, other, dist, drop, from, dark } = scratch, { wx, wy, broad, ragged } = land, votes = new Float32Array(8), at = (x, y) => ground[(y < 0 ? 0 : y >= mh ? mh - 1 : y) * mw + (x < 0 ? 0 : x >= mw ? mw - 1 : x)];
  // 1. what's at each pixel, what's the nearest other kind, and how far off it is (in eighths of a pixel, 64 = not near)
  for (let y = 0, i = 0; y < PH; y++) for (let x = 0; x < PW; x++, i++) {
    const gx = X0 + x, gy = Y0 + y, n = (gy & 255) << 8 | (gx & 255), fx = gx + 0.5 + wx[n], fy = gy + 0.5 + wy[n];
    if (info.square) {
      const a = Math.floor(fx / 16), b = Math.floor(fy / 16), lx = fx - a * 16, ly = fy - b * 16, k = at(a, b), sx = lx < 8 ? -1 : 1, sy = ly < 8 ? -1 : 1, ex = lx < 8 ? lx : 16 - lx, ey = ly < 8 ? ly : 16 - ly, kx = at(a + sx, b), ky = at(a, b + sy); let d = 8, o = k;
      if (kx !== k && ex < d) { d = ex; o = kx; } if (ky !== k && ey < d) { d = ey; o = ky; } if (kx === k && ky === k) { const kd = at(a + sx, b + sy), e = Math.max(ex, ey); if (kd !== k && e < d) { d = e; o = kd; } }
      kind[i] = k; other[i] = o; dist[i] = d * 8; continue;
    }
    const u0 = (fx - 8) / 16, v0 = (fy - 8) / 16, a = Math.floor(u0), b = Math.floor(v0), k00 = at(a, b), k10 = at(a + 1, b), k01 = at(a, b + 1), k11 = at(a + 1, b + 1);
    if (k00 === k10 && k00 === k01 && k00 === k11) { kind[i] = other[i] = k00; dist[i] = 64; continue; }
    const u = u0 - a, v = v0 - b; votes[k00] = votes[k10] = votes[k01] = votes[k11] = 0; votes[k00] += (1 - u) * (1 - v); votes[k10] += u * (1 - v); votes[k01] += (1 - u) * v; votes[k11] += u * v;
    let best = k00, second = -1, vb = votes[k00] + LEAN[k00], vs = -1;
    for (let q = 1; q < 4; q++) { const k = q === 1 ? k10 : q === 2 ? k01 : k11; if (k === best || k === second) continue; const s = votes[k] + LEAN[k]; if (s > vb) { second = best; vs = vb; best = k; vb = s; } else if (s > vs) { second = k; vs = s; } }
    kind[i] = best; other[i] = second; dist[i] = Math.min(64, (vb - vs) * 64);
  }
  // 2. cliffs: pixels of cliff below this one (drop) and the shadow thrown down to the right ; pits and water: pixels since the bank above (from)
  for (let x = 0; x < PW; x++) { let run = 0; for (let y = PH - 1, i = y * PW + x; y >= 0; y--, i -= PW) { run = kind[i] === CLIFF ? Math.min(40, run + 1) : 0; drop[i] = run; } run = 40; for (let y = 0, i = x; y < PH; y++, i += PW) { const k = kind[i]; run = k === DEEP || k === WATER ? (y && kind[i - PW] === k ? Math.min(40, run + 1) : y ? 1 : 40) : 0; from[i] = run; } }
  for (let y = 0, i = 0; y < PH; y++) for (let x = 0; x < PW; x++, i++) { const before = x && y ? dark[i - PW - 1] : 0; dark[i] = kind[i] === CLIFF ? 9 : before ? before - 1 : 0; }
  // 3. shade
  const out = new Uint8Array(W * H), { tex, soil2, face } = land, high = info.face, name = land.name, lava = info.deep === 'lava', chasm = info.deep === 'chasm', ooze = info.deep === 'ooze', city = name === 'city', frost = name === 'frost';
  for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o++) {
    const i = (y + EDGE) * PW + x + EDGE, gx = tx * 16 + x, gy = ty * 16 + y, n = (gy & 255) << 8 | (gx & 255), k = kind[i], near2 = other[i], d = dist[i], rough = ragged[n]; let v = tex[k][n];
    if (k === GROUND || k === ROUGH) {
      if (k === GROUND) { const s = broad[((gy * 5 >> 3) & 255) << 8 | ((gx * 5 >> 3) + 90 & 255)] * 0.72 + rough * 0.28; if (s > info.patches) v = soil2[n]; else if (s > info.patches - 0.018) v = tint(v, -1); }
      if (d < 64) {
        if (near2 === WATER) { if (d < 9) v = tint(frost ? PALE * 8 + 3 : soil2[n], frost ? 1 : -2); else if (d < 34 + rough * 14) v = frost ? tint(v, 1) : tint(soil2[n], d < 20 ? 0 : 1); }
        else if (near2 === DEEP) { if (lava) { if (d < 7) v = GLOW * 8 + 4; else if (d < 15 + rough * 8) v = GLOW * 8 + 2; else if (d < 28 + rough * 16) v = GLOW * 8 + ((v & 7) > 3 ? 1 : 0); else if (d < 50) v = tint(v, -1); } else if (ooze) { if (d < 10) v = PIT * 8 + 1; else if (d < 24) v = tint(v, -1); } else if (d < 8) v = tint(v, 2); else if (d < 20 + rough * 10) v = tint(v, chasm ? -1 : 1); }
        else if (near2 === ROAD) { if (city) { if (d < 24) { v = TOP * 8 + (d < 8 ? 2 : d >= 16 ? 5 : 6); if (((gx + gy) & 15) === 0) v = TOP * 8 + 2; } } else if (d < 10) v = tint(v, rough > 0.5 ? 1 : -1); else if (d < 26 && rough > 0.62) v = tint(tex[ROAD][n], 1); }
        else if (near2 === CLIFF) { if (d < 22 + rough * 12) v = tint(v, -1); }
        else if (near2 === PAVED) { if (d < 8) v = tint(v, -2); else if (d < 18 && rough > 0.55) v = tint(v, -1); }
        else if (near2 === ROUGH && k === GROUND && d < 20 && rough > 0.6) v = tint(v, -1);
      }
    } else if (k === ROAD) {
      const t = (gy >> 4) * mw + (gx >> 4), way = (gx >> 4) < mw && (gy >> 4) < mh && gx >= 0 && gy >= 0 ? plan.way[t] : 0;
      if (way & 3) {
        const across = (way & 3) === 1 ? gy - plan.mid[t] : gx - plan.mid[t], along = (way & 3) === 1 ? gx : gy, side = across < 0 ? -across - 1 : across, wander = city ? 0 : Math.round((broad[(along & 255) | 7680] - 0.5) * 5);
        if (way & 4 && city) { if (along % 5 < 3 === false ? false : side < 13 && (along & 15) > 3 && (along & 15) < 12) { /* crossing bars run along the road */ } if (side < 14 && (along & 15) > 3 && (along & 15) < 12 && ((across + 400) % 5) < 3 && rough > 0.25) v = PALE * 8 + (rough > 0.5 ? 5 : 4); }
        else {
          if (!city) { const lane = Math.abs(Math.abs(across + wander) - 4.5); if (lane < 1.6) { v = tint(v, lane < 0.9 ? ((along + (across > 0 ? 2 : 0)) % 4 < 2 ? -2 : -1) : rough > 0.45 ? 1 : 0); } }
          if (side < 1 && along % 12 < 7 && (city ? rough > 0.2 : rough > 0.42) && name !== 'jungle') v = (city || name === 'ember' ? PAINT : PALE) * 8 + (rough > 0.6 ? 5 : 4) - (name === 'scrap' ? 1 : 0);
        }
      }
      if (d < 64 && near2 !== PAVED) { if (city) { if (d < 7) v = tint(v, -2); else if (d >= 20 && d < 28 && rough > 0.35 && (near2 === GROUND || near2 === ROUGH)) v = PALE * 8 + 3; } else if (d < 9) v = tint(v, rough > 0.55 ? 1 : -2); else if (d < 20 && rough > 0.5) v = tint(v, -1); else if (d < 30 && rough > 0.68) v = frost ? tint(tex[GROUND][n], -1) : tint(soil2[n], 0); }
    } else if (k === WATER) {
      const f = from[i]; if (f <= 4 && f < 40) v = (city ? TOP : frost ? FACE : SOIL2) * 8 + (f === 1 ? 3 : f === 4 ? 0 : 1); else if (f <= 7) v = WET * 8 + 1;
      else if (d < 64 && near2 !== DEEP) { if (d < 9) v = rough > 0.34 ? WET * 8 + 7 : WET * 8 + 5; else if (d < 20) v = WET * 8 + 4 + (rough > 0.6 ? 1 : 0); else if (d < 30) v = rough > 0.66 ? WET * 8 + 6 : tint(v, 2); else if (d < 46) v = tint(v, 1); }
    } else if (k === PAVED) {
      if (d < 64) { if (d < 8) v = tint(v, -2); else if (d < 15) v = tint(v, 1); else if (d >= 24 && d < 36 && name !== 'jungle' && near2 !== ROAD && rough > 0.3) v = PAINT * 8 + (rough > 0.62 ? 5 : 4) - (name === 'scrap' || name === 'ember' ? 1 : 0); if (!city && d < 16 && rough > 0.64) v = tint(tex[GROUND][n], -1); }
    } else if (k === CLIFF) {
      const under = drop[i];
      if (under <= high) { // the face, seen from below
        const up = high - under; v = FACE * 8 + clampTone7(face[((gy - y - EDGE + y + up) & 255) << 8 | (gx & 255)] + (up < 2 ? 1 : up > high - 4 ? -2 : up > high - 7 ? -1 : 0)); if (city && up < 3) v = TOP * 8 + (up === 0 ? 6 : up === 1 ? 4 : 1); if (frost && up < 3 + rough * 5) v = TOP * 8 + (up < 2 ? 6 : 3); if (name === 'jungle' && up < 1 + rough * 7) v = TOP * 8 + (up < 2 ? 5 : 2);
        if (kind[i + 1] !== CLIFF || kind[i + 2] !== CLIFF) v = tint(v, -2); else if (kind[i - 1] !== CLIFF) v = tint(v, 1); if (under === 1) v = FACE * 8;
      } else { const left = kind[i - 1] !== CLIFF || kind[i - PW] !== CLIFF, left2 = kind[i - 2] !== CLIFF || kind[i - PW * 2] !== CLIFF; if (left) v = TOP * 8 + 7; else if (left2) v = tint(v, 1 + (rough > 0.5 ? 1 : 0)); else if (kind[i + 1] !== CLIFF) v = FACE * 8 + 1; else if (kind[i + 2] !== CLIFF || kind[i + 3] !== CLIFF) v = FACE * 8 + 3; else if (under === high + 1) v = TOP * 8 + 7; else if (under === high + 2) v = tint(v, 1); else if (under < high + 6 && rough > 0.55) v = tint(v, -1); }
    } else { // DEEP
      const f = from[i], wall = chasm ? 15 : lava ? 6 : ooze ? 8 : 5;
      if (f <= wall && f < 40) { const t = face[(f + 40 & 255) << 8 | (gx & 255)]; v = FACE * 8 + clampTone7(t + 1 - (chasm ? f * 0.36 | 0 : f >> 1)); if (f === 1) v = FACE * 8 + 6; if (lava && f > wall - 2) v = GLOW * 8 + 4; if (chasm && f > 9) v = PIT * 8 + clampTone7(t + 2 - (f - 9 >> 1)); }
      else if (lava) { if (f < wall + 4 || d < 7) v = PIT * 8 + (rough > 0.5 ? 6 : 5); else if (d < 16 && d < 64) v = PIT * 8 + 4; }
      else if (chasm) { if (d < 64) { if (d < 8) v = FACE * 8 + 4; else if (d < 20) v = FACE * 8 + 2; else if (d < 34 + rough * 10) v = PIT * 8 + 3; } else if (f < 24) v = tint(v, 1); }
      else if (d < 64) { if (near2 === WATER) { if (rough > d / 64) v = tint(tex[WATER][n], -1); } else if (d < 8) v = (ooze ? PIT * 8 + 6 : WET * 8 + 6); else if (d < 20) v = PIT * 8 + 5; else if (d < 34) v = tint(v, 1); }
    }
    if (k !== CLIFF && dark[i] && !(lava && k === DEEP)) v = tint(v, frost ? -3 : -2);
    out[o] = v;
  }
  // 4. bigger marks, a few to a screen: craters, cracks, puddles, drains
  for (let b = ty - 2; b < ty + th + 2; b++) for (let a = tx - 2; a < tx + tw + 2; a++) { if (a < 1 || b < 1 || a >= mw - 1 || b >= mh - 1) continue; const roll = hash(a, b, (map.seed | 0) + 5); if (roll % 23) continue; const k = at(a, b); let same = true; for (let q = -1; q <= 1 && same; q++) for (let p = -1; p <= 1; p++) if (at(a + p, b + q) !== k) { same = false; break; } if (same && (k === GROUND || k === PAVED)) bigMark(out, W, H, a * 16 + 8 - tx * 16, b * 16 + 8 - ty * 16, roll >>> 8, k, land); }
  const size = W * H, piece = paintGround.cv && paintGround.cv.width === W && paintGround.cv.height === H ? paintGround.cv : (paintGround.cv = makeCanvas(W, H)), p = piece.getContext('2d', { willReadFrequently: true }), data = p.createImageData(W, H), px = new Uint32Array(data.data.buffer);
  for (let i = 0; i < size; i++) px[i] = table[out[i]];
  p.putImageData(data, 0, 0); c.drawImage(piece, 0, 0);
}
function bigMark(out, W, H, cx, cy, roll, k, land) {
  const put = (x, y, by, ramp) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; out[i] = ramp === undefined ? tint(out[i], by) : ramp * 8 + by; };
  const which = roll % 4, r = 6 + roll % 5, lavaLand = land.info.deep === 'lava';
  if (which === 0 || which === 1 && k === GROUND && land.name !== 'city') { // a crater: dark under its near lip, lit on the far side
    for (let y = -r - 2; y <= r + 2; y++) for (let x = -r - 3; x <= r + 3; x++) { const d = Math.hypot(x, y * 1.35) / (r * (0.84 + 0.32 * blotch(x + roll % 97, y + 40, 4))), lean = (x + y * 1.3) / r; if (d < 0.5) put(cx + x, cy + y, lean < -0.1 ? -3 : -2); else if (d < 0.82) put(cx + x, cy + y, lean > 0.25 ? 1 : lean < -0.2 ? -3 : -1); else if (d < 1) put(cx + x, cy + y, lean < 0 ? 2 : -1); else if (d < 1.25 && (x * 7 + y * 3 + roll) % 5 === 0) put(cx + x, cy + y, -1); }
    if (lavaLand && which === 0) for (let x = -2; x <= 2; x++) put(cx + x, cy + (x & 1), 3, GLOW);
  } else if (which === 2) { // a long crack
    let x = cx - 12, y = cy - 4 + roll % 8; for (let i = 0; i < 26; i++) { x += 1; const step = hash(i, roll, 3) % 5; if (step === 0) y++; else if (step === 1) y--; if (lavaLand && k === GROUND) { put(x, y, i % 5 ? 3 : 4, GLOW); put(x, y + 1, 1, GLOW); put(x, y - 1, -1); } else { put(x, y, -3); put(x, y + 1, i % 3 ? 1 : -1); } if (i === 10 || i === 17) for (let j = 1; j < 6; j++) { put(x - j, y + (i === 10 ? j : -j), lavaLand && k === GROUND ? 2 : -2, lavaLand && k === GROUND ? GLOW : undefined); } }
  } else if (land.name === 'city' || k === PAVED) { // a drain cover
    for (let y = -5; y <= 5; y++) for (let x = -6; x <= 6; x++) { const d = Math.hypot(x, y * 1.15); if (d < 6.2) put(cx + x, cy + y, d > 5.2 ? (x + y < 0 ? 6 : 1) : (x + y & 3) === 0 ? 1 : (x + y & 3) === 1 ? 4 : 3, WAY); }
  } else { // a puddle, or a skin of ice
    for (let y = -r; y <= r; y++) for (let x = -r - 3; x <= r + 3; x++) { const d = Math.hypot(x * 0.8, y * 1.4) / (r * (0.7 + 0.5 * blotch(x + roll % 89, y + 20, 5))); if (d < 0.86) put(cx + x, cy + y, d < 0.5 && (y * 3 + x & 15) < 4 ? 5 : y < -r * 0.3 ? 2 : 3, WET); else if (d < 1.05) put(cx + x, cy + y, -2); }
  }
}
const mapColoursOf = {
  scrap: { ground: '#97623b', road: '#55433b', water: '#3d6850', cliff: '#dbc09b', deep: '#1a141d', rough: '#78402d', paved: '#8f897f' },
  ember: { ground: '#4a3b48', road: '#221c26', water: '#3a777b', cliff: '#a18a87', deep: '#ea6408', rough: '#69505c', paved: '#7f787b' },
  frost: { ground: '#d0e3f2', road: '#7a8799', water: '#4c95c0', cliff: '#627699', deep: '#0f264f', rough: '#a8c8e6', paved: '#949fa9' },
  jungle: { ground: '#4a7836', road: '#75553c', water: '#338376', cliff: '#aacb70', deep: '#0b3242', rough: '#2a5229', paved: '#888c73' },
  city: { ground: '#76726f', road: '#2e3038', water: '#2a5661', cliff: '#c5beb0', deep: '#47932a', rough: '#7b675a', paved: '#677281' },
};

// ---------- what the game calls ----------
const POSES = ['stand', 'walk', 'shoot', 'cheer', 'wade'], POSE_FRAMES = [1, 4, 2, 2, 2], MOODS = ['calm', 'shout', 'worry', 'happy'];
let kept = {};   // kept[what][kind][number made from the rest] ; no text is glued together while drawing
function keep(what, kind, n, make) {
  const shelf = kept[what] || (kept[what] = {}), list = shelf[kind] || (shelf[kind] = []); return list[n] || (list[n] = make());
}
const mod = (n, m) => ((n | 0) % m + m) % m, sideOf = side => side === 0 || side === 1 ? side : -1;
function known(table, kind, spare) { return table[kind] ? kind : spare; }

const ScrapArt = {
  setLook(name) { if (LOOKS_OF_LAND[name] && name !== look) { look = name; } return look; },
  robot(kind, side, dir, pose, frame) {
    const p = Math.max(0, POSES.indexOf(pose)), s = sideOf(side), d = mod(dir, 8), f = mod(frame, POSE_FRAMES[p]); kind = known(ROBOTS, kind, 'scout');
    const n = ((s + 1) * 8 + d) * 32 + p * 4 + f, list = (kept.robot || (kept.robot = {}))[kind] || (kept.robot[kind] = []); return list[n] || (list[n] = store(robotPad(kind, s, d, POSES[p], f)));
  },
  vehicle(kind, side, dir, frame) {
    const s = sideOf(side), d = mod(dir, 8), f = frame & 1, n = ((s + 1) * 8 + d) * 2 + f; kind = known(VEHICLES, kind, 'tank');
    const list = (kept.vehicle || (kept.vehicle = {}))[kind] || (kept.vehicle[kind] = []); return list[n] || (list[n] = store(vehiclePad(kind, s, d, f)));
  },
  turret(kind, side, dir, recoil) {
    if (!TURRETS[kind]) return null; const s = sideOf(side), d = mod(dir, 8), k = recoil ? 1 : 0, n = ((s + 1) * 8 + d) * 2 + k;
    const list = (kept.turret || (kept.turret = {}))[kind] || (kept.turret[kind] = []); return list[n] || (list[n] = store(turretPad(kind, s, d, k)));
  },
  gun(kind, side, dir, recoil) {
    const s = sideOf(side), d = mod(dir, 8), k = recoil ? 1 : 0, n = ((s + 1) * 8 + d) * 2 + k; kind = known(GUNS, kind, 'cannon');
    const list = (kept.gun || (kept.gun = {}))[kind] || (kept.gun[kind] = []); return list[n] || (list[n] = store(gunPad(kind, s, d, k)));
  },
  building(kind, side, state, frame) {
    kind = known(BUILDINGS, kind, 'fort'); const s = sideOf(side), t = Math.max(0, Math.min(2, state | 0)), f = t === 2 ? 0 : t === 1 ? frame & 3 : mod(frame, kind === 'radar' ? 8 : 4), n = ((s + 1) * 3 + t) * 8 + f;
    const list = (kept.building || (kept.building = {}))[kind] || (kept.building[kind] = []); return list[n] || (list[n] = store(buildingPad(kind, s, t, f)));
  },
  flag: (side, frame) => keep('flag', 'flag', (sideOf(side) + 1) * 4 + (frame & 3), () => store(flagPad(sideOf(side), frame & 3))),
  rock: n => keep('rock', look, mod(n, 4), () => store(rockPad(mod(n, 4)))),
  drum: () => keep('thing', 'drum', 0, () => store(drumPad())),
  crate: () => keep('thing', 'crate', 0, () => store(cratePad())),
  decor: n => keep('decor', look, mod(n, 8), () => store(DECOR[look][mod(n, 8)]().trim())),
  bridge: (way, w, h, broken) => keep('bridge', way === 'v' ? 'v' : 'h', (w * 64 + h) * 2 + (broken ? 1 : 0), () => store(bridgePad(way === 'v' ? 'v' : 'h', w, h, !!broken))),
  shot: (kind, turn, frame) => keep('shot', kind, mod(turn, 16) * 4 + (frame & 3), () => store(shotPad(kind, mod(turn, 16), frame & 3))),
  boom: (size, frame) => keep('boom', 'boom', Math.max(1, Math.min(4, size | 0)) * 10 + Math.max(0, Math.min(9, frame | 0)), () => store(boomPad(Math.max(1, Math.min(4, size | 0)), Math.max(0, Math.min(9, frame | 0))))),
  puff: frame => keep('puff', 'puff', mod(frame, 6), () => store(puffPad(mod(frame, 6)))),
  flame: frame => keep('flame', 'flame', frame & 3, () => store(flamePad(frame & 3))),
  spark: frame => keep('spark', 'spark', frame & 3, () => store(sparkPad(frame & 3))),
  splash: frame => keep('splash', 'splash', frame & 3, () => store(splashPad(frame & 3))),
  muzzle: frame => keep('muzzle', 'muzzle', frame & 1, () => store(muzzlePad(frame & 1))),
  piece: (side, n) => keep('piece', 'piece', (sideOf(side) + 1) * 12 + mod(n, 12), () => store(piecePad(sideOf(side), mod(n, 12)))),
  wreck: kind => keep('wreck', kind, 0, () => store(wreckPad(kind))),
  scorch: n => keep('scorch', 'scorch', mod(n, 3), () => store(scorchPad(mod(n, 3)))),
  ring: (size, side) => keep('ring', 'ring', Math.round(size) * 3 + sideOf(side) + 1, () => store(ringPad(size, sideOf(side)))),
  goMark: frame => keep('goMark', 'goMark', frame & 3, () => store(goMarkPad(frame & 3))),
  arrowTip: turn => keep('arrow', 'arrow', turn === undefined ? 4 : mod(turn, 16), () => store(arrowPad(turn === undefined ? 4 : mod(turn, 16)))),
  portrait(kind, side, mood, frame) { kind = known(HEADS, kind, 'boss'); const s = sideOf(side), m = Math.max(0, MOODS.indexOf(mood)), f = frame & 1; return keep('portrait', kind, ((s + 1) * 4 + m) * 2 + f, () => store(portraitPad(kind, s, MOODS[m], f))); },
  icon(kind, side) { if (!ROBOTS[kind] && !GUNS[kind] && !VEHICLES[kind]) kind = 'scout'; return keep('icon', kind, sideOf(side) + 1, () => store(iconPad(kind, sideOf(side)))); },
  panel: (w, h, kind) => keep('panel', kind || 'plain', Math.round(w) * 4096 + Math.round(h), () => alone(panelPad(w, h, kind || 'plain'))),
  letters(text, colour) {
    text = String(text); const shelf = kept.letters || (kept.letters = { count: 0, by: {} }), list = shelf.by[colour] || (shelf.by[colour] = {}); if (list[text]) return list[text];
    if (++shelf.count > 500) { kept.letters = null; return ScrapArt.letters(text, colour); } return (list[text] = alone(lettersPad(text, colour)));
  },
  paintGround,
  mapColours: name => mapColoursOf[name || look] || mapColoursOf.scrap,
  draw(c, sprite, X, Y) { if (sprite) c.drawImage(sprite.cv, sprite.sx, sprite.sy, sprite.w, sprite.h, Math.round(X) - sprite.ox, Math.round(Y) - sprite.oy, sprite.w, sprite.h); },
  clear() { for (const sheet of sheets) sheet.cv.width = sheet.cv.height = 1; sheets = []; kept = {}; for (const key of Object.keys(buildingBase)) delete buildingBase[key]; for (const key of Object.keys(lands)) delete lands[key]; scratch = null; paintGround.cv = null; },
  LOOKS: Object.keys(LOOKS_OF_LAND), ROBOTS: Object.keys(ROBOTS), VEHICLES: Object.keys(VEHICLES), GUNS: Object.keys(GUNS), BUILDINGS: Object.keys(BUILDINGS),
};
window.ScrapArt = ScrapArt;
})();
