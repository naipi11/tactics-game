// render.js — every pixel of the dusk caldera, drawn in code on canvas:
// gradient sky, a low sun, floating-island underside, isometric tiles
// (plain / high ground / lava / crystal), two hand-drawn armies whose
// silhouettes read at a glance, particles, projectiles and damage text.
'use strict';
window.EF = window.EF || {};

EF.VIEW_W = 1280;
EF.VIEW_H = 720;
const TILE_W = 104;
const TILE_H = 52;
const ORIGIN_X = 588;
const ORIGIN_Y = 158;

EF.iso = function iso(x, y) {
  return { x: ORIGIN_X + (x - y) * (TILE_W / 2), y: ORIGIN_Y + (x + y) * (TILE_H / 2) };
};

// Inverse projection for mouse picking: solve the two linear equations,
// then round to the nearest tile centre.
EF.tileAtPixel = function tileAtPixel(px, py) {
  const u = (px - ORIGIN_X) / (TILE_W / 2);
  const v = (py - ORIGIN_Y) / (TILE_H / 2);
  const x = Math.round((u + v) / 2);
  const y = Math.round((v - u) / 2);
  return EF.inBoard(x, y) ? { x, y } : null;
};

// Deterministic speckle so the island does not shimmer between frames.
function seeded(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function diamond(ctx, cx, cy, w, h) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - h / 2);
  ctx.lineTo(cx + w / 2, cy);
  ctx.lineTo(cx, cy + h / 2);
  ctx.lineTo(cx - w / 2, cy);
  ctx.closePath();
}

function drawSky(ctx, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, EF.VIEW_H);
  sky.addColorStop(0, '#241033');
  sky.addColorStop(0.34, '#5c1f3d');
  sky.addColorStop(0.58, '#a83c2a');
  sky.addColorStop(0.78, '#e07a2e');
  sky.addColorStop(1, '#571f16');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, EF.VIEW_W, EF.VIEW_H);

  // The low sun, half-sunk behind the island.
  const sunX = 1075, sunY = 430;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 340);
  glow.addColorStop(0, 'rgba(255,214,140,0.95)');
  glow.addColorStop(0.25, 'rgba(255,150,60,0.55)');
  glow.addColorStop(1, 'rgba(255,110,40,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, EF.VIEW_W, EF.VIEW_H);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 74, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd98f';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(sunX, sunY, 74, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,120,40,0.25)';
  ctx.fill();

  // Far caldera ridges in two silhouettes.
  for (const [base, amp, color, seed] of [
    [545, 95, 'rgba(74,26,44,0.8)', 3],
    [605, 70, 'rgba(46,16,30,0.92)', 11],
  ]) {
    ctx.beginPath();
    ctx.moveTo(0, EF.VIEW_H);
    for (let x = 0; x <= EF.VIEW_W; x += 32) {
      const peak = Math.abs(Math.sin(x * 0.004 + seed)) * amp
        + seeded(x + seed) * 34;
      ctx.lineTo(x, base - peak);
    }
    ctx.lineTo(EF.VIEW_W, EF.VIEW_H);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  // Drifting ember motes rising through the dusk.
  for (let i = 0; i < 90; i++) {
    const speed = 9 + seeded(i * 3) * 22;
    const x = (seeded(i * 7) * EF.VIEW_W + Math.sin(t * 0.4 + i) * 18 + EF.VIEW_W) % EF.VIEW_W;
    const y = EF.VIEW_H - ((seeded(i * 13) * EF.VIEW_H + t * speed) % (EF.VIEW_H + 40));
    const r = 1 + seeded(i * 17) * 2.4;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,${150 + Math.floor(seeded(i) * 80)},60,${0.35 + seeded(i * 5) * 0.5})`;
    ctx.fill();
  }
  // Early stars in the violet band.
  for (let i = 0; i < 70; i++) {
    const x = seeded(i * 19) * EF.VIEW_W;
    const y = seeded(i * 23) * 210;
    ctx.fillStyle = `rgba(255,240,220,${0.25 + 0.55 * Math.abs(Math.sin(t * 0.8 + i))})`;
    ctx.fillRect(x, y, 2, 2);
  }
}

// The rock cone beneath the board: the island hangs over the caldera.
function drawIslandUnderside(ctx) {
  const left = EF.iso(0, EF.ROWS - 1);
  const right = EF.iso(EF.COLS - 1, 0);
  const front = EF.iso(EF.COLS - 1, EF.ROWS - 1);
  const back = EF.iso(0, 0);
  const rimY = 26;
  ctx.beginPath();
  ctx.moveTo(left.x - TILE_W / 2, left.y + rimY * 0.4);
  ctx.lineTo(front.x, front.y + TILE_H / 2 + rimY);
  ctx.lineTo(right.x + TILE_W / 2, right.y + rimY * 0.4);
  ctx.lineTo(660, 692);
  ctx.lineTo(612, 640);
  ctx.lineTo(560, 700);
  ctx.closePath();
  const rock = ctx.createLinearGradient(0, 380, 0, 710);
  rock.addColorStop(0, '#63303a');
  rock.addColorStop(0.5, '#40202a');
  rock.addColorStop(1, '#1c0b12');
  ctx.fillStyle = rock;
  ctx.fill();
  // Glowing fissures crawling down the cone.
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const startX = 540 + seeded(i * 31) * 210;
    const startY = 515 + seeded(i * 37) * 45;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    let x = startX, y = startY;
    for (let s = 0; s < 4; s++) {
      x += (seeded(i * 41 + s) - 0.5) * 36 + (640 - x) * 0.18;
      y += 16 + seeded(i * 43 + s) * 14;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(255,110,30,0.75)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,190,90,0.9)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  // Rim light along the front edges and a lava-sea glow far below.
  ctx.beginPath();
  ctx.moveTo(left.x - TILE_W / 2, left.y + rimY * 0.4);
  ctx.lineTo(front.x, front.y + TILE_H / 2 + rimY);
  ctx.lineTo(right.x + TILE_W / 2, right.y + rimY * 0.4);
  ctx.strokeStyle = 'rgba(255,170,90,0.55)';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  const sea = ctx.createRadialGradient(640, 730, 30, 640, 730, 560);
  sea.addColorStop(0, 'rgba(255,110,30,0.5)');
  sea.addColorStop(1, 'rgba(255,110,30,0)');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 520, EF.VIEW_W, 200);
  void back;
}

const TILE_STYLE = {
  '.': { top: '#7d5540', edge: '#55352a' },
  '^': { top: '#9c7350', edge: '#6b4630' },
  'C': { top: '#3f6474', edge: '#2a4552' },
  '~': { top: '#c94a12', edge: '#7c2408' },
};

function drawTile(ctx, x, y, t) {
  const kind = EF.terrainAt(x, y);
  const c = EF.iso(x, y);
  const lift = kind === '^' ? 16 : 0;
  const cy = c.y - lift;
  const style = TILE_STYLE[kind];
  const depth = 22 + lift;

  // Side faces first, so the top diamond sits on a slab of rock.
  ctx.beginPath();
  ctx.moveTo(c.x - TILE_W / 2, cy);
  ctx.lineTo(c.x, cy + TILE_H / 2);
  ctx.lineTo(c.x, cy + TILE_H / 2 + depth);
  ctx.lineTo(c.x - TILE_W / 2, cy + depth);
  ctx.closePath();
  ctx.fillStyle = shade(style.edge, -14);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(c.x + TILE_W / 2, cy);
  ctx.lineTo(c.x, cy + TILE_H / 2);
  ctx.lineTo(c.x, cy + TILE_H / 2 + depth);
  ctx.lineTo(c.x + TILE_W / 2, cy + depth);
  ctx.closePath();
  ctx.fillStyle = shade(style.edge, 8);
  ctx.fill();

  diamond(ctx, c.x, cy, TILE_W, TILE_H);
  const checker = (x + y) % 2 === 0 ? 10 : -8;
  const topGrad = ctx.createLinearGradient(c.x, cy - TILE_H / 2, c.x, cy + TILE_H / 2);
  topGrad.addColorStop(0, shade(style.top, 22 + checker));
  topGrad.addColorStop(1, shade(style.top, -16 + checker));
  ctx.fillStyle = topGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,8,10,0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Per-terrain dressing, all seeded so it never flickers.
  const seed = x * 31 + y * 57;
  if (kind === '~') {
    for (let i = 0; i < 5; i++) {
      const bx = c.x + (seeded(seed + i) - 0.5) * 52;
      const by = cy + (seeded(seed + i * 3) - 0.5) * 22;
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.2 + seed + i * 1.7);
      ctx.beginPath();
      ctx.ellipse(bx, by, 7 + pulse * 6, 3.4 + pulse * 2.6, 0, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,${170 + Math.floor(pulse * 60)},60,${0.55 + pulse * 0.4})`;
      ctx.fill();
    }
    diamond(ctx, c.x, cy, TILE_W * 0.72, TILE_H * 0.72);
    ctx.fillStyle = 'rgba(255,120,30,0.28)';
    ctx.fill();
  } else if (kind === 'C') {
    drawCrystalCluster(ctx, c.x - 22, cy + 6, 0.85, t, seed);
    drawCrystalCluster(ctx, c.x + 24, cy + 10, 0.6, t, seed + 9);
    diamond(ctx, c.x, cy, TILE_W * 0.8, TILE_H * 0.8);
    ctx.fillStyle = 'rgba(110,220,255,0.14)';
    ctx.fill();
  } else {
    for (let i = 0; i < 4; i++) {
      const sx = c.x + (seeded(seed + i * 7) - 0.5) * 58;
      const sy = cy + (seeded(seed + i * 11) - 0.5) * 24;
      ctx.fillStyle = kind === '^' ? 'rgba(255,220,170,0.35)' : 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(sx, sy, 3.4, 1.7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (kind === '^') {
      // A worn banner stone marks the high ground worth holding.
      ctx.fillStyle = '#3c2a20';
      ctx.fillRect(c.x + 26, cy - 26, 4, 26);
      ctx.beginPath();
      ctx.moveTo(c.x + 30, cy - 26);
      ctx.lineTo(c.x + 46, cy - 21 + Math.sin(t * 3 + seed) * 2);
      ctx.lineTo(c.x + 30, cy - 15);
      ctx.closePath();
      ctx.fillStyle = '#d9a441';
      ctx.fill();
    }
  }
}

function drawCrystalCluster(ctx, x, y, scale, t, seed) {
  const shards = [[0, 30, 9], [-11, 20, 7], [11, 23, 7.5], [-5, 14, 5]];
  for (let i = 0; i < shards.length; i++) {
    const [dx, h, w] = shards[i];
    const sway = Math.sin(t * 1.3 + seed + i) * 1.2;
    const bx = x + dx * scale, by = y;
    const tipX = bx + sway, tipY = by - h * scale;
    ctx.beginPath();
    ctx.moveTo(bx - w * scale, by);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(bx + w * scale, by);
    ctx.closePath();
    const grad = ctx.createLinearGradient(bx, tipY, bx, by);
    grad.addColorStop(0, 'rgba(190,245,255,0.95)');
    grad.addColorStop(0.55, 'rgba(80,200,245,0.9)');
    grad.addColorStop(1, 'rgba(24,110,170,0.95)');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,250,255,0.8)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(bx, by);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.stroke();
  }
  const glow = ctx.createRadialGradient(x, y - 12 * scale, 2, x, y - 12 * scale, 34 * scale);
  glow.addColorStop(0, 'rgba(120,225,255,0.4)');
  glow.addColorStop(1, 'rgba(120,225,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 36 * scale, y - 48 * scale, 72 * scale, 60 * scale);
}

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const clamp = (v) => Math.max(0, Math.min(255, v));
  const r = clamp((n >> 16) + amount);
  const g = clamp(((n >> 8) & 0xff) + amount);
  const b = clamp((n & 0xff) + amount);
  return `rgb(${r},${g},${b})`;
}

// ---- Armies ---------------------------------------------------------------
// Crystal heroes wear cyan cloaks and silver; the ember host wears burnt
// orange and black iron. Class silhouettes: shield+sword, bow, staff,
// halo; brute maul, spitter sac, pyromancer horns, acolyte censer.
const PALETTE = {
  crystal: { cloak: '#17708c', cloakDark: '#0d4a63', trim: '#8fe8ff', skin: '#f2c49b',
    metal: '#cfd8e3', metalDark: '#8b98a8', glow: '#6fe3ff' },
  ember: { cloak: '#8c3312', cloakDark: '#571f0b', trim: '#ffb066', skin: '#d98d5f',
    metal: '#3a2e2e', metalDark: '#241a1a', glow: '#ff8a30' },
};

function drawUnit(ctx, unit, t, hideBars) {
  const base = EF.iso(unit.ax, unit.ay);
  const lift = EF.terrainAt(unit.x, unit.y) === '^' ? 16 : 0;
  const bob = unit.dead ? 0 : Math.sin(t * 2.4 + unit.bobSeed) * 1.6;
  const cx = base.x;
  const groundY = base.y - lift + 8;
  const pal = PALETTE[unit.side];
  const dim = unit.acted && unit.side === 'crystal' && !unit.dead;

  ctx.save();
  if (dim) ctx.globalAlpha = 0.62;

  // Ground shadow and faction ring.
  ctx.beginPath();
  ctx.ellipse(cx, groundY + 4, 26, 10, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx, groundY + 4, 24, 9.4, 0, 0, Math.PI * 2);
  ctx.strokeStyle = unit.side === 'crystal' ? 'rgba(110,225,255,0.85)' : 'rgba(255,140,50,0.9)';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  const hipY = groundY - 26 + bob;
  const shoulderY = groundY - 50 + bob;
  const headY = groundY - 64 + bob;
  const facing = unit.side === 'crystal' ? 1 : -1;

  // Cloak: a sweeping triangle of faction colour.
  ctx.beginPath();
  ctx.moveTo(cx - 17, groundY + 2);
  ctx.quadraticCurveTo(cx - 20, hipY, cx - 10, shoulderY);
  ctx.lineTo(cx + 10, shoulderY);
  ctx.quadraticCurveTo(cx + 20, hipY, cx + 17, groundY + 2);
  ctx.quadraticCurveTo(cx, groundY - 6, cx - 17, groundY + 2);
  ctx.closePath();
  const cloakGrad = ctx.createLinearGradient(cx, shoulderY, cx, groundY);
  cloakGrad.addColorStop(0, pal.cloak);
  cloakGrad.addColorStop(1, pal.cloakDark);
  ctx.fillStyle = cloakGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Chest plate and belt.
  ctx.beginPath();
  ctx.moveTo(cx - 9, shoulderY + 2);
  ctx.lineTo(cx + 9, shoulderY + 2);
  ctx.lineTo(cx + 7, hipY + 4);
  ctx.lineTo(cx - 7, hipY + 4);
  ctx.closePath();
  ctx.fillStyle = pal.metal;
  ctx.fill();
  ctx.fillStyle = pal.trim;
  ctx.fillRect(cx - 8, hipY + 2, 16, 4);
  // Glowing faction gem at the throat.
  ctx.beginPath();
  ctx.arc(cx, shoulderY + 9, 3.6, 0, Math.PI * 2);
  ctx.fillStyle = pal.glow;
  ctx.fill();

  // Head with hood / helm / horns by class.
  ctx.beginPath();
  ctx.arc(cx, headY, 10.5, 0, Math.PI * 2);
  ctx.fillStyle = pal.skin;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.stroke();
  // Eyes look toward the enemy line.
  ctx.fillStyle = '#241418';
  ctx.beginPath(); ctx.arc(cx + facing * 4, headY + 1, 1.7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + facing * 8.4, headY + 1, 1.5, 0, Math.PI * 2); ctx.fill();

  const cls = unit.cls;
  if (cls === 'knight' || cls === 'brute') {
    // Plumed helm.
    ctx.beginPath();
    ctx.arc(cx, headY - 2, 11.5, Math.PI, Math.PI * 2);
    ctx.lineTo(cx + 11.5, headY + 3);
    ctx.lineTo(cx - 11.5, headY + 3);
    ctx.closePath();
    ctx.fillStyle = pal.metal;
    ctx.fill();
    ctx.strokeStyle = pal.metalDark;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 3, headY - 13);
    ctx.quadraticCurveTo(cx - facing * 16, headY - 22, cx - facing * 20, headY - 6);
    ctx.quadraticCurveTo(cx - facing * 9, headY - 10, cx + 3, headY - 11);
    ctx.closePath();
    ctx.fillStyle = pal.trim;
    ctx.fill();
  } else if (cls === 'mage' || cls === 'pyromancer') {
    // Tall pointed hat / horned cowl.
    ctx.beginPath();
    ctx.moveTo(cx - 13, headY - 5);
    ctx.quadraticCurveTo(cx - 4, headY - 34, cx + facing * 7, headY - 40);
    ctx.quadraticCurveTo(cx + 8, headY - 24, cx + 13, headY - 5);
    ctx.closePath();
    ctx.fillStyle = pal.cloakDark;
    ctx.fill();
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx, headY - 5, 14.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fillStyle = pal.cloak;
    ctx.fill();
  } else if (cls === 'cleric' || cls === 'acolyte') {
    // Hood and a hovering halo / ember crown.
    ctx.beginPath();
    ctx.arc(cx, headY - 1, 12.5, Math.PI * 0.95, Math.PI * 2.05);
    ctx.lineTo(cx + 12, headY + 8);
    ctx.lineTo(cx + 7, headY + 8);
    ctx.arc(cx, headY, 9.5, 0, Math.PI, true);
    ctx.lineTo(cx - 12, headY + 8);
    ctx.closePath();
    ctx.fillStyle = pal.cloak;
    ctx.fill();
    const haloY = headY - 20 + Math.sin(t * 2 + unit.bobSeed) * 2;
    ctx.beginPath();
    ctx.ellipse(cx, haloY, 12, 4.4, 0, 0, Math.PI * 2);
    ctx.strokeStyle = unit.side === 'crystal' ? '#ffe9a0' : '#ff7a26';
    ctx.lineWidth = 3;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.shadowBlur = 0;
  } else {
    // Archer / spitter hood with a feather or fin.
    ctx.beginPath();
    ctx.arc(cx, headY - 1, 12.5, Math.PI * 0.9, Math.PI * 2.1);
    ctx.lineTo(cx + 11, headY + 7);
    ctx.lineTo(cx - 11, headY + 7);
    ctx.closePath();
    ctx.fillStyle = pal.cloakDark;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - facing * 6, headY - 11);
    ctx.quadraticCurveTo(cx - facing * 18, headY - 20, cx - facing * 22, headY - 12);
    ctx.quadraticCurveTo(cx - facing * 12, headY - 9, cx - facing * 4, headY - 7);
    ctx.closePath();
    ctx.fillStyle = pal.trim;
    ctx.fill();
  }

  drawWeapon(ctx, unit, cx, groundY, shoulderY, facing, pal, t);
  ctx.restore();

  if (unit.flash > 0) {
    ctx.beginPath();
    ctx.ellipse(cx, groundY - 34, 26, 38, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,240,220,${Math.min(0.75, unit.flash)})`;
    ctx.fill();
  }
  if (unit.stunned && !unit.dead) {
    ctx.font = 'bold 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a0';
    ctx.fillText('✦ ✦', cx, headY - 26 + Math.sin(t * 5) * 2);
  }
  if (!hideBars) drawHealthBar(ctx, unit, cx, headY - 34);
}

function drawWeapon(ctx, unit, cx, groundY, shoulderY, facing, pal, t) {
  const handX = cx + facing * 14;
  const handY = shoulderY + 16;
  ctx.lineCap = 'round';
  // Arm to the weapon hand.
  ctx.beginPath();
  ctx.moveTo(cx + facing * 8, shoulderY + 6);
  ctx.lineTo(handX, handY);
  ctx.strokeStyle = pal.cloakDark;
  ctx.lineWidth = 7;
  ctx.stroke();

  const cls = unit.cls;
  if (cls === 'knight' || cls === 'brute') {
    // Tower shield on the off arm, blade / maul raised.
    const shieldX = cx - facing * 17;
    ctx.beginPath();
    ctx.moveTo(shieldX - 10, shoulderY + 2);
    ctx.lineTo(shieldX + 10, shoulderY + 2);
    ctx.lineTo(shieldX + 9, groundY - 8);
    ctx.quadraticCurveTo(shieldX, groundY + 2, shieldX - 9, groundY - 8);
    ctx.closePath();
    ctx.fillStyle = pal.metal;
    ctx.fill();
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(shieldX, shoulderY + 18, 5, 0, Math.PI * 2);
    ctx.fillStyle = pal.glow;
    ctx.fill();
    if (cls === 'knight') {
      ctx.beginPath();
      ctx.moveTo(handX, handY);
      ctx.lineTo(handX + facing * 17, handY - 34);
      ctx.strokeStyle = '#e8f0f8';
      ctx.lineWidth = 4.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(handX - facing * 5, handY - 3);
      ctx.lineTo(handX + facing * 6, handY + 4);
      ctx.strokeStyle = '#d9a441';
      ctx.lineWidth = 3.4;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(handX, handY + 6);
      ctx.lineTo(handX + facing * 13, handY - 26);
      ctx.strokeStyle = '#4a2c1a';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.save();
      ctx.translate(handX + facing * 16, handY - 32);
      ctx.rotate(facing * 0.5);
      ctx.fillStyle = '#2c2121';
      ctx.fillRect(-9, -11, 18, 22);
      ctx.strokeStyle = '#ff8a30';
      ctx.lineWidth = 2;
      ctx.strokeRect(-9, -11, 18, 22);
      ctx.beginPath();
      ctx.moveTo(-6, -6); ctx.lineTo(2, 0); ctx.lineTo(-3, 7);
      ctx.strokeStyle = '#ffb066';
      ctx.stroke();
      ctx.restore();
    }
  } else if (cls === 'archer' || cls === 'spitter') {
    // A tall bow held toward the foe, string drawn.
    const bowX = cx + facing * 20;
    ctx.beginPath();
    ctx.arc(bowX - facing * 14, shoulderY + 14, 27, facing > 0 ? -1.15 : Math.PI - 1.15,
      facing > 0 ? 1.15 : Math.PI + 1.15, facing < 0);
    ctx.strokeStyle = cls === 'archer' ? '#7a4a26' : '#3a2418';
    ctx.lineWidth = 4;
    ctx.stroke();
    const topX = bowX - facing * 14 + Math.cos(facing > 0 ? -1.15 : Math.PI - 1.15) * 27;
    const topY = shoulderY + 14 + Math.sin(-1.15) * 27;
    const botY = shoulderY + 14 + Math.sin(1.15) * 27;
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.lineTo(cx + facing * 2, shoulderY + 14);
    ctx.lineTo(topX, botY);
    ctx.strokeStyle = 'rgba(255,240,220,0.85)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + facing * 2, shoulderY + 14);
    ctx.lineTo(bowX + facing * 12, shoulderY + 14);
    ctx.strokeStyle = '#e8dcc0';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bowX + facing * 12, shoulderY + 14);
    ctx.lineTo(bowX + facing * 5, shoulderY + 9);
    ctx.lineTo(bowX + facing * 5, shoulderY + 19);
    ctx.closePath();
    ctx.fillStyle = pal.glow;
    ctx.fill();
    if (cls === 'spitter') {
      // The venom sac swelling at its throat.
      ctx.beginPath();
      ctx.arc(cx + facing * 8, shoulderY + 12, 7 + Math.sin(t * 3) * 1.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,120,30,0.85)';
      ctx.fill();
    }
  } else if (cls === 'mage' || cls === 'pyromancer') {
    // Staff crowned with a burning / frozen orb.
    ctx.beginPath();
    ctx.moveTo(handX - facing * 3, groundY);
    ctx.lineTo(handX + facing * 6, shoulderY - 30);
    ctx.strokeStyle = '#4a2c1a';
    ctx.lineWidth = 4.4;
    ctx.stroke();
    const orbX = handX + facing * 7, orbY = shoulderY - 38;
    const pulse = 1 + Math.sin(t * 3.4 + unit.bobSeed) * 0.14;
    const orbGlow = ctx.createRadialGradient(orbX, orbY, 1, orbX, orbY, 26 * pulse);
    orbGlow.addColorStop(0, unit.side === 'crystal' ? 'rgba(190,245,255,0.95)' : 'rgba(255,220,160,0.95)');
    orbGlow.addColorStop(0.4, unit.side === 'crystal' ? 'rgba(90,210,255,0.55)' : 'rgba(255,120,30,0.6)');
    orbGlow.addColorStop(1, 'rgba(255,120,30,0)');
    ctx.fillStyle = orbGlow;
    ctx.fillRect(orbX - 28, orbY - 28, 56, 56);
    ctx.beginPath();
    ctx.arc(orbX, orbY, 8 * pulse, 0, Math.PI * 2);
    ctx.fillStyle = unit.side === 'crystal' ? '#bdf0ff' : '#ffc46a';
    ctx.fill();
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  } else {
    // Cleric / acolyte: a censer staff with drifting light.
    ctx.beginPath();
    ctx.moveTo(handX - facing * 2, groundY);
    ctx.lineTo(handX + facing * 4, shoulderY - 24);
    ctx.strokeStyle = '#6a5636';
    ctx.lineWidth = 4;
    ctx.stroke();
    const lampX = handX + facing * 10, lampY = shoulderY - 18;
    ctx.beginPath();
    ctx.moveTo(handX + facing * 4, shoulderY - 24);
    ctx.lineTo(lampX, lampY - 8);
    ctx.strokeStyle = '#d9a441';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(lampX, lampY, 8, 0, Math.PI * 2);
    ctx.fillStyle = unit.side === 'crystal' ? '#fff3c4' : '#ffb066';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 16;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#8a6a2a';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawHealthBar(ctx, unit, cx, y) {
  if (unit.dead) return;
  const w = 46, h = 7;
  ctx.fillStyle = 'rgba(10,4,6,0.78)';
  ctx.fillRect(cx - w / 2 - 1, y - 1, w + 2, h + 2);
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#3fe08c' : frac > 0.25 ? '#ffc94d' : '#ff5a3c';
  ctx.fillRect(cx - w / 2, y, w * frac, h);
  ctx.strokeStyle = 'rgba(255,230,200,0.65)';
  ctx.lineWidth = 1;
  ctx.strokeRect(cx - w / 2 - 1, y - 1, w + 2, h + 2);
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff3dd';
  ctx.shadowColor = '#000';
  ctx.shadowBlur = 4;
  ctx.fillText(`${unit.hp}`, cx, y - 4);
  ctx.shadowBlur = 0;
  // Skill-ready pip beside the bar.
  if (unit.skill.readyIn === 0) {
    ctx.beginPath();
    ctx.arc(cx + w / 2 + 8, y + h / 2, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd76a';
    ctx.shadowColor = '#ffd76a';
    ctx.shadowBlur = 8;
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

// ---- Highlights, effects, banner ------------------------------------------
function drawHighlights(ctx, state, t) {
  const selected = state.units.find((u) => u.id === state.selectedId);
  if (!selected || state.phase !== 'player' || selected.dead) return;
  const pulse = 0.55 + 0.3 * Math.sin(t * 4);

  if (state.mode === 'move' && !selected.moved && !selected.acted) {
    for (const tile of EF.reachable(state, selected)) {
      const c = EF.iso(tile.x, tile.y);
      const lift = EF.terrainAt(tile.x, tile.y) === '^' ? 16 : 0;
      diamond(ctx, c.x, c.y - lift, TILE_W * 0.92, TILE_H * 0.92);
      ctx.fillStyle = `rgba(70,170,255,${0.30 + pulse * 0.22})`;
      ctx.fill();
      ctx.strokeStyle = 'rgba(160,225,255,0.9)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }
  if (!selected.acted) {
    const targets = state.mode === 'skill' && selected.skill.kind === 'heal'
      ? EF.alive(state, 'crystal').filter((a) => EF.manhattan(selected, a) <= selected.skill.rangeMax)
      : EF.foesInRange(state, selected);
    for (const foe of targets) {
      const c = EF.iso(foe.x, foe.y);
      const lift = EF.terrainAt(foe.x, foe.y) === '^' ? 16 : 0;
      diamond(ctx, c.x, c.y - lift, TILE_W * 0.96, TILE_H * 0.96);
      ctx.fillStyle = `rgba(255,60,40,${0.26 + pulse * 0.2})`;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,120,90,0.95)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (state.mode === 'skill' && selected.skill.kind === 'nova') {
      for (let y = 0; y < EF.ROWS; y++) {
        for (let x = 0; x < EF.COLS; x++) {
          const d = Math.abs(x - selected.x) + Math.abs(y - selected.y);
          if (d < selected.skill.rangeMin || d > selected.skill.rangeMax) continue;
          const c = EF.iso(x, y);
          diamond(ctx, c.x, c.y, TILE_W * 0.9, TILE_H * 0.9);
          ctx.fillStyle = `rgba(255,170,40,${0.22 + pulse * 0.18})`;
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,205,110,0.9)';
          ctx.stroke();
        }
      }
    }
  }
  // Hover path preview: dotted route to the tile under the cursor.
  if (state.hover && state.mode === 'move' && !selected.moved && !selected.acted) {
    const tile = EF.reachable(state, selected)
      .find((r) => r.x === state.hover.x && r.y === state.hover.y);
    if (tile) {
      ctx.fillStyle = '#dff4ff';
      for (const step of tile.path) {
        const c = EF.iso(step.x, step.y);
        const lift = EF.terrainAt(step.x, step.y) === '^' ? 16 : 0;
        ctx.beginPath();
        ctx.arc(c.x, c.y - lift, 5, 0, Math.PI * 2);
        ctx.shadowColor = '#8fe8ff';
        ctx.shadowBlur = 10;
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }
  }
  // Selected ring.
  const c = EF.iso(selected.ax, selected.ay);
  const lift = EF.terrainAt(selected.x, selected.y) === '^' ? 16 : 0;
  ctx.beginPath();
  ctx.ellipse(c.x, c.y - lift + 12, 34 + Math.sin(t * 4) * 3, 14, 0, 0, Math.PI * 2);
  ctx.strokeStyle = '#ffe9a0';
  ctx.lineWidth = 3;
  ctx.shadowColor = '#ffd76a';
  ctx.shadowBlur = 14;
  ctx.stroke();
  ctx.shadowBlur = 0;
}

function drawEffects(ctx, state) {
  for (const fx of state.effects) {
    const p = Math.min(1, fx.age / fx.dur);
    if (fx.kind === 'projectile') {
      const x = fx.x0 + (fx.x1 - fx.x0) * p;
      const y = fx.y0 + (fx.y1 - fx.y0) * p - Math.sin(p * Math.PI) * 46;
      ctx.beginPath();
      ctx.arc(x, y, fx.r || 5, 0, Math.PI * 2);
      ctx.fillStyle = fx.color;
      ctx.shadowColor = fx.color;
      ctx.shadowBlur = 18;
      ctx.fill();
      ctx.shadowBlur = 0;
      for (let i = 1; i <= 5; i++) {
        const q = Math.max(0, p - i * 0.045);
        const tx = fx.x0 + (fx.x1 - fx.x0) * q;
        const ty = fx.y0 + (fx.y1 - fx.y0) * q - Math.sin(q * Math.PI) * 46;
        ctx.beginPath();
        ctx.arc(tx, ty, (fx.r || 5) * (1 - i * 0.15), 0, Math.PI * 2);
        ctx.fillStyle = fx.color;
        ctx.globalAlpha = 0.35 - i * 0.055;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    } else if (fx.kind === 'slash') {
      ctx.save();
      ctx.translate(fx.x, fx.y);
      ctx.rotate(fx.flip ? Math.PI : 0);
      ctx.beginPath();
      ctx.arc(0, 0, 40, -1.1 + p * 1.7, -0.25 + p * 1.7);
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 7 - p * 4;
      ctx.lineCap = 'round';
      ctx.shadowColor = fx.color;
      ctx.shadowBlur = 16;
      ctx.globalAlpha = 1 - p * 0.6;
      ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 1;
    } else if (fx.kind === 'nova') {
      const radius = 22 + p * 150;
      const ring = ctx.createRadialGradient(fx.x, fx.y, 4, fx.x, fx.y, radius);
      ring.addColorStop(0, 'rgba(255,240,200,0.95)');
      ring.addColorStop(0.45, 'rgba(255,150,50,0.75)');
      ring.addColorStop(1, 'rgba(255,80,20,0)');
      ctx.beginPath();
      ctx.ellipse(fx.x, fx.y, radius, radius * 0.52, 0, 0, Math.PI * 2);
      ctx.fillStyle = ring;
      ctx.globalAlpha = 1 - p * 0.75;
      ctx.fill();
      ctx.globalAlpha = 1;
      for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * Math.PI * 2 + fx.seed;
        const dist = radius * (0.55 + seeded(i + fx.seed) * 0.5);
        ctx.beginPath();
        ctx.arc(fx.x + Math.cos(angle) * dist, fx.y + Math.sin(angle) * dist * 0.52 - p * 34,
          3.4 - p * 1.6, 0, Math.PI * 2);
        ctx.fillStyle = '#ffb066';
        ctx.fill();
      }
    } else if (fx.kind === 'heal') {
      for (let i = 0; i < 14; i++) {
        const angle = seeded(i * 3 + fx.seed) * Math.PI * 2;
        const dist = 10 + seeded(i * 7 + fx.seed) * 26;
        const rise = p * (46 + seeded(i + fx.seed) * 30);
        ctx.beginPath();
        ctx.arc(fx.x + Math.cos(angle) * dist, fx.y - rise, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(170,255,190,0.9)';
        ctx.shadowColor = '#7dffb0';
        ctx.shadowBlur = 10;
        ctx.globalAlpha = 1 - p * 0.7;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
      }
      ctx.beginPath();
      ctx.ellipse(fx.x, fx.y + 16, 30 + p * 14, 12 + p * 5, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(150,255,190,0.8)';
      ctx.lineWidth = 2.6;
      ctx.stroke();
    } else if (fx.kind === 'burst') {
      for (let i = 0; i < 22; i++) {
        const angle = seeded(i * 5 + fx.seed) * Math.PI * 2;
        const dist = p * (34 + seeded(i * 9 + fx.seed) * 52);
        ctx.beginPath();
        ctx.arc(fx.x + Math.cos(angle) * dist,
          fx.y + Math.sin(angle) * dist * 0.7 + p * p * 26, 3.6 - p * 2, 0, Math.PI * 2);
        ctx.fillStyle = fx.color;
        ctx.globalAlpha = 1 - p;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }
  for (const floater of state.floaters) {
    const p = Math.min(1, floater.age / floater.dur);
    ctx.font = `bold ${floater.big ? 34 : 25}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.globalAlpha = p < 0.75 ? 1 : 1 - (p - 0.75) * 4;
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(20,6,4,0.9)';
    const y = floater.y - p * 58;
    ctx.strokeText(floater.text, floater.x, y);
    ctx.fillStyle = floater.color;
    ctx.fillText(floater.text, floater.x, y);
    ctx.globalAlpha = 1;
  }
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  const p = state.banner.age / state.banner.dur;
  if (p >= 1) return;
  const alpha = p < 0.15 ? p / 0.15 : p > 0.8 ? (1 - p) / 0.2 : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(16,6,10,0.55)';
  ctx.fillRect(0, 288, EF.VIEW_W, 104);
  ctx.fillStyle = state.banner.color;
  ctx.fillRect(0, 288, EF.VIEW_W, 2.5);
  ctx.fillRect(0, 389.5, EF.VIEW_W, 2.5);
  ctx.font = 'bold 54px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff3dd';
  ctx.shadowColor = state.banner.color;
  ctx.shadowBlur = 26;
  ctx.fillText(state.banner.text, EF.VIEW_W / 2, 358);
  ctx.restore();
}

EF.render = function render(ctx, state, t) {
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  drawSky(ctx, t);
  drawIslandUnderside(ctx);
  for (let sum = 0; sum <= EF.COLS + EF.ROWS - 2; sum++) {
    for (let x = 0; x < EF.COLS; x++) {
      const y = sum - x;
      if (y >= 0 && y < EF.ROWS) drawTile(ctx, x, y, t);
    }
  }
  drawHighlights(ctx, state, t);
  const sorted = [...state.units].filter((u) => !u.dead)
    .sort((a, b) => (a.ax + a.ay) - (b.ax + b.ay));
  for (const unit of sorted) drawUnit(ctx, unit, t, state.phase === 'title' || state.phase === 'over');
  drawEffects(ctx, state);
  drawBanner(ctx, state);
  // Vignette to seat the board in the dusk.
  const vig = ctx.createRadialGradient(640, 360, 330, 640, 360, 820);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(8,2,8,0.5)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, EF.VIEW_W, EF.VIEW_H);
  ctx.restore();
};
