// main.js — battle flow and input: selecting heroes, moving along paths,
// striking, skills, the ember host's turn, banners, settlement, and the
// deterministic ?shot= scenes used for the four dossier screenshots.
'use strict';
window.EF = window.EF || {};

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

let state = EF.newBattle('normal');
let difficulty = 'normal';

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const selected = () => state.units.find((u) => u.id === state.selectedId) || null;

function logLine(html) {
  state.log.unshift(html);
  state.log = state.log.slice(0, 5);
  $('log').innerHTML = state.log.map((line) => `<div>${line}</div>`).join('');
}
function nameTag(unit) {
  return `<b class="${unit.side === 'crystal' ? 'cyan' : 'ember'}">${unit.title}</b>`;
}

function banner(text, color) {
  state.banner = { text, color, age: 0, dur: 1.5 };
}

function floaterAt(unit, text, color, big) {
  const c = EF.iso(unit.ax, unit.ay);
  state.floaters.push({ x: c.x, y: c.y - 96, text, color, big: !!big, age: 0, dur: 1.25 });
}

function syncUI() {
  $('ui-turn').textContent = state.turn;
  $('ui-ally').textContent = EF.alive(state, 'crystal').length;
  $('ui-foe').textContent = EF.alive(state, 'ember').length;
  $('ui-phase').textContent = state.phase === 'player' ? 'Your move'
    : state.phase === 'enemy' ? 'Ember turn'
      : state.phase === 'over' ? 'Battle over' : 'Awaiting battle';
  $('btn-end').disabled = state.phase !== 'player' || state.busy;

  const unit = selected();
  const card = $('card');
  if (!unit || state.phase === 'title' || state.phase === 'over') {
    card.classList.add('hidden');
    return;
  }
  card.classList.remove('hidden');
  $('card-name').textContent = unit.title;
  $('card-role').textContent = unit.role;
  $('card-role').style.color = unit.side === 'crystal' ? '#8fe8ff' : '#ffb066';
  $('card-hp').textContent = `${unit.hp}/${unit.maxHp}`;
  $('card-hpfill').style.width = `${Math.max(0, unit.hp / unit.maxHp * 100)}%`;
  $('card-atk').textContent = unit.atk;
  $('card-move').textContent = unit.move;
  $('card-range').textContent = unit.rangeMin === unit.rangeMax
    ? `${unit.rangeMax}` : `${unit.rangeMin}-${unit.rangeMax}`;
  $('card-terrain').textContent = EF.TERRAIN_NAME[EF.terrainAt(unit.x, unit.y)].replace(' cover', '').replace(' ground', '');
  $('card-status').textContent = unit.dead ? 'Fallen'
    : unit.stunned ? 'Stunned'
      : unit.acted ? 'Done' : unit.moved ? 'Moved' : 'Ready';
  const ready = unit.skill.readyIn === 0;
  $('card-skill').innerHTML = `<b>${unit.skill.name}</b> — ${unit.skill.desc}`
    + (ready ? ' <b>Ready now.</b>' : ` Ready in ${unit.skill.readyIn} turn(s).`);
  const skillBtn = $('btn-skill');
  skillBtn.textContent = state.mode === 'skill' ? 'Cancel skill' : unit.skill.name;
  skillBtn.disabled = !(state.phase === 'player' && unit.side === 'crystal'
    && ready && !unit.acted && !state.busy);
  $('btn-wait').disabled = !(state.phase === 'player' && unit.side === 'crystal'
    && !unit.acted && !state.busy);
  updatePreview();
}

// Damage preview follows the cursor: hovering a foe shows the honest odds.
function updatePreview() {
  const unit = selected();
  const box = $('preview');
  if (!unit || !state.hover || state.phase !== 'player' || unit.acted) {
    box.textContent = '';
    return;
  }
  const target = EF.unitAt(state, state.hover.x, state.hover.y);
  if (!target || target.side === unit.side) { box.textContent = ''; return; }
  const usingSkill = state.mode === 'skill' && unit.skill.kind === 'strike';
  const range = usingSkill
    ? { min: unit.skill.rangeMin, max: unit.skill.rangeMax }
    : EF.effectiveRange(unit);
  const d = EF.manhattan(unit, target);
  if (d < range.min || d > range.max) {
    box.textContent = `${target.title}: out of range (${d} tiles)`;
    return;
  }
  const power = usingSkill ? unit.skill.power : unit.atk;
  const preview = EF.previewDamage(unit, target, power, usingSkill);
  box.textContent = `Strike ${target.title}: ${preview.low}-${preview.high} dmg, ${preview.hit}% hit`
    + (preview.mid >= target.hp ? ' — a killing blow!' : '');
}

function beginBattle(diff) {
  difficulty = diff || difficulty;
  state = EF.newBattle(difficulty);
  state.phase = 'player';
  $('overlay').style.display = 'none';
  $('log').classList.remove('hidden');
  $('actions').classList.remove('hidden');
  $('topbar').classList.remove('hidden');
  logLine('The island holds its breath. <b class="cyan">Crystal</b> to move.');
  banner('YOUR TURN', '#6fe3ff');
  EF.audio.play('turn');
  selectNextReady();
  syncUI();
}

function selectUnit(unit) {
  state.selectedId = unit ? unit.id : null;
  state.mode = 'move';
  if (unit) EF.audio.play('select');
  syncUI();
}

function selectNextReady() {
  const next = EF.alive(state, 'crystal').find((u) => !u.acted && !u.stunned);
  selectUnit(next || EF.alive(state, 'crystal')[0] || null);
}

async function animateMove(unit, path) {
  for (const step of path) {
    const fromX = unit.ax, fromY = unit.ay;
    const start = performance.now();
    const dur = 150;
    await new Promise((resolve) => {
      const tick = (now) => {
        const p = Math.min(1, (now - start) / dur);
        unit.ax = fromX + (step.x - fromX) * p;
        unit.ay = fromY + (step.y - fromY) * p;
        if (p < 1) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
    unit.x = step.x; unit.y = step.y;
    EF.audio.play('step');
  }
  unit.ax = unit.x; unit.ay = unit.y;
  unit.moved = true;
}

function unitPixel(unit) {
  const c = EF.iso(unit.ax, unit.ay);
  const lift = EF.terrainAt(unit.x, unit.y) === '^' ? 16 : 0;
  return { x: c.x, y: c.y - lift - 44 };
}

async function strikeFx(attacker, defender, kind) {
  const a = unitPixel(attacker);
  const b = unitPixel(defender);
  const color = attacker.side === 'crystal' ? '#8fe8ff' : '#ffb066';
  if (EF.manhattan(attacker, defender) <= 1) {
    state.effects.push({ kind: 'slash', x: b.x, y: b.y, flip: attacker.side === 'ember',
      color, age: 0, dur: 0.42 });
    EF.audio.play('sword');
    await sleep(300);
  } else {
    state.effects.push({ kind: 'projectile', x0: a.x, y0: a.y - 14, x1: b.x, y1: b.y,
      color, r: kind === 'skill' ? 7 : 5, age: 0, dur: 0.42 });
    EF.audio.play(attacker.cls === 'archer' || attacker.cls === 'spitter' ? 'bow' : 'nova');
    await sleep(400);
  }
}

function applyHit(attacker, defender, power, ignoreCover, stuns) {
  const roll = EF.rollDamage(attacker, defender, power, ignoreCover);
  if (roll.missed) {
    floaterAt(defender, 'MISS', '#cfd8e3');
    EF.audio.play('miss');
    logLine(`${nameTag(attacker)} misses ${nameTag(defender)}.`);
    return;
  }
  defender.hp -= roll.amount;
  defender.flash = 0.85;
  state.shake = Math.max(state.shake, roll.crit ? 9 : 5);
  floaterAt(defender, roll.crit ? `CRIT ${roll.amount}` : `-${roll.amount}`,
    roll.crit ? '#ffd76a' : defender.side === 'ember' ? '#ffb066' : '#ff8a7a', roll.crit);
  EF.audio.play('hurt');
  if (attacker.side === 'crystal') state.stats.dealt += roll.amount;
  else state.stats.taken += roll.amount;
  logLine(`${nameTag(attacker)} hits ${nameTag(defender)} for <b>${roll.amount}</b>.`);
  if (stuns && defender.hp > 0) {
    defender.stunned = true;
    floaterAt(defender, 'STUNNED', '#ffe9a0');
    logLine(`${nameTag(defender)} is stunned and will lose a turn.`);
  }
  if (defender.hp <= 0 && !defender.dead) {
    defender.hp = 0;
    defender.dead = true;
    const c = unitPixel(defender);
    state.effects.push({ kind: 'burst', x: c.x, y: c.y,
      color: defender.side === 'crystal' ? '#8fe8ff' : '#ff8a30', seed: defender.id * 7,
      age: 0, dur: 0.9 });
    floaterAt(defender, 'FALLEN', '#fff3dd', true);
    EF.audio.play('death');
    if (defender.side === 'ember') state.stats.kills++;
    logLine(`${nameTag(defender)} falls from the island.`);
  }
}

function checkBattleEnd() {
  if (state.phase === 'over') return true;
  const heroes = EF.alive(state, 'crystal').length;
  const foes = EF.alive(state, 'ember').length;
  if (foes > 0 && heroes > 0) return false;
  state.phase = 'over';
  state.winner = foes === 0 ? 'crystal' : 'ember';
  const grade = EF.gradeFor(state);
  $('endtitle').textContent = state.winner === 'crystal' ? 'VICTORY' : 'THE ISLAND FALLS';
  $('endgrade').textContent = grade;
  $('endgrade').style.color = { S: '#ffd76a', A: '#a8ffb0', B: '#8fe8ff', C: '#ffb3a0' }[grade];
  $('endstats').innerHTML =
    `Turns fought: <b>${state.turn}</b> · Heroes standing: <b>${heroes}/4</b><br>`
    + `Damage dealt: <b>${state.stats.dealt}</b> · Damage taken: <b>${state.stats.taken}</b><br>`
    + `Foes felled: <b>${state.stats.kills}</b> · Healing given: <b>${state.stats.healed}</b><br>`
    + (state.winner === 'crystal'
      ? 'The crystal rim holds. Dawn finds the island still flying.'
      : 'Ember takes the rim — but the island remembers every stand.');
  document.querySelectorAll('#end-box [data-diff]').forEach((btn) => {
    btn.classList.toggle('sel', btn.dataset.diff === difficulty);
  });
  $('title-box').classList.add('hidden');
  $('end-box').classList.remove('hidden');
  $('overlay').style.display = 'flex';
  EF.audio.play(state.winner === 'crystal' ? 'victory' : 'defeat');
  syncUI();
  return true;
}

async function performAttack(attacker, defender, useSkill) {
  const power = useSkill ? attacker.skill.power : attacker.atk;
  await strikeFx(attacker, defender, useSkill ? 'skill' : 'attack');
  applyHit(attacker, defender, power, useSkill,
    useSkill && (attacker.cls === 'knight' || attacker.cls === 'brute'));
  if (useSkill) attacker.skill.readyIn = attacker.skill.cd;
  attacker.acted = true;
  attacker.moved = true;
  syncUI();
  await sleep(260);
}

async function performNova(caster, tile) {
  const c = EF.iso(tile.x, tile.y);
  state.effects.push({ kind: 'nova', x: c.x, y: c.y - 10, seed: caster.id * 13 + state.turn,
    age: 0, dur: 0.85 });
  state.shake = Math.max(state.shake, 8);
  EF.audio.play('nova');
  logLine(`${nameTag(caster)} unleashes <b>${caster.skill.name}</b>!`);
  await sleep(380);
  const victims = EF.alive(state, caster.side === 'crystal' ? 'ember' : 'crystal')
    .filter((u) => Math.abs(u.x - tile.x) + Math.abs(u.y - tile.y) <= 1);
  for (const victim of victims) applyHit(caster, victim, caster.skill.power, false, false);
  if (!victims.length) logLine('The nova scorches empty stone.');
  caster.skill.readyIn = caster.skill.cd;
  caster.acted = true;
  caster.moved = true;
  syncUI();
  await sleep(300);
}

async function performHeal(healer, target) {
  const c = unitPixel(target);
  state.effects.push({ kind: 'heal', x: c.x, y: c.y + 30, seed: healer.id * 17, age: 0, dur: 0.9 });
  EF.audio.play('heal');
  const amount = Math.min(healer.skill.power, target.maxHp - target.hp);
  target.hp += amount;
  if (healer.side === 'crystal') state.stats.healed += amount;
  floaterAt(target, `+${amount}`, '#a8ffb0');
  logLine(`${nameTag(healer)} mends ${nameTag(target)} for <b>${amount}</b>.`);
  healer.skill.readyIn = healer.skill.cd;
  healer.acted = true;
  healer.moved = true;
  syncUI();
  await sleep(420);
}

function finishHeroAction() {
  state.mode = 'move';
  if (checkBattleEnd()) return;
  const ready = EF.alive(state, 'crystal').filter((u) => !u.acted && !u.stunned);
  if (ready.length) selectNextReady();
  else {
    logLine('Every hero has acted — <b>End Turn</b> when ready.');
    syncUI();
  }
}

async function tileClick(x, y) {
  if (state.phase !== 'player' || state.busy) return;
  EF.audio.wake();
  const unit = selected();
  const target = EF.unitAt(state, x, y);

  // Skill targeting takes the click first.
  if (unit && state.mode === 'skill' && !unit.acted) {
    const skill = unit.skill;
    const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
    state.busy = true;
    try {
      if (skill.kind === 'nova' && d >= skill.rangeMin && d <= skill.rangeMax) {
        await performNova(unit, { x, y });
        finishHeroAction();
        return;
      }
      if (skill.kind === 'heal' && target && target.side === 'crystal' && d <= skill.rangeMax) {
        await performHeal(unit, target);
        finishHeroAction();
        return;
      }
      if (skill.kind === 'strike' && target && target.side === 'ember'
        && d >= skill.rangeMin && d <= skill.rangeMax) {
        await performAttack(unit, target, true);
        finishHeroAction();
        return;
      }
    } finally { state.busy = false; syncUI(); }
    EF.audio.play('denied');
    return;
  }

  if (target && target.side === 'crystal') {
    if (!target.acted && !target.stunned) selectUnit(target);
    else { selectUnit(target); }
    return;
  }
  if (!unit || unit.side !== 'crystal' || unit.acted) return;

  if (target && target.side === 'ember') {
    const range = EF.effectiveRange(unit);
    const d = EF.manhattan(unit, target);
    if (d >= range.min && d <= range.max) {
      state.busy = true;
      try { await performAttack(unit, target, false); } finally { state.busy = false; }
      finishHeroAction();
    } else {
      EF.audio.play('denied');
      logLine(`${nameTag(target)} is ${d} tiles away — ${nameTag(unit)} reaches `
        + `${range.min === range.max ? range.max : `${range.min}-${range.max}`}. Move closer first.`);
    }
    return;
  }

  if (!unit.moved) {
    const tile = EF.reachable(state, unit).find((r) => r.x === x && r.y === y);
    if (tile) {
      state.busy = true;
      try { await animateMove(unit, tile.path); } finally { state.busy = false; }
      const foes = EF.foesInRange(state, unit);
      logLine(foes.length
        ? `${nameTag(unit)} advances — a foe is in reach. Strike, use a skill, or Wait.`
        : `${nameTag(unit)} advances over the ${EF.TERRAIN_NAME[EF.terrainAt(x, y)].toLowerCase()}.`);
      syncUI();
      return;
    }
  }
  EF.audio.play('denied');
}

async function endTurn() {
  if (state.phase !== 'player' || state.busy) return;
  EF.audio.wake();
  state.phase = 'enemy';
  state.mode = 'move';
  banner('EMBER TURN', '#ff8a30');
  EF.audio.play('foeTurn');
  syncUI();
  await sleep(950);

  for (const foe of EF.alive(state, 'ember')) {
    if (state.phase === 'over') return;
    if (foe.skill.readyIn > 0) foe.skill.readyIn--;
    if (foe.stunned) {
      foe.stunned = false;
      floaterAt(foe, 'STUNNED', '#ffe9a0');
      logLine(`${nameTag(foe)} reels, losing its turn.`);
      await sleep(520);
      continue;
    }
    selectUnit(foe);
    const plan = EF.planFoeTurn(state, foe);
    if (plan.stand.path.length) {
      state.busy = true;
      try { await animateMove(foe, plan.stand.path); } finally { state.busy = false; }
    }
    state.busy = true;
    try {
      if (plan.action.kind === 'attack') await performAttack(foe, plan.action.target, false);
      else if (plan.action.kind === 'skill') await performAttack(foe, plan.action.target, true);
      else if (plan.action.kind === 'nova') await performNova(foe, plan.action.tile);
      else if (plan.action.kind === 'heal') await performHeal(foe, plan.action.target);
      else await sleep(240);
    } finally { state.busy = false; }
    if (checkBattleEnd()) return;
    await sleep(200);
  }

  state.turn++;
  state.phase = 'player';
  for (const hero of EF.alive(state, 'crystal')) {
    hero.moved = false;
    hero.acted = false;
    if (hero.skill.readyIn > 0) hero.skill.readyIn--;
    if (hero.stunned) {
      hero.stunned = false;
      hero.acted = true;
      floaterAt(hero, 'STUNNED', '#ffe9a0');
      logLine(`${nameTag(hero)} reels, losing this turn.`);
    }
  }
  banner(`TURN ${state.turn}`, '#6fe3ff');
  EF.audio.play('turn');
  logLine(`Turn ${state.turn} — the crystal heroes move.`);
  selectNextReady();
  syncUI();
}

function waitSelected() {
  const unit = selected();
  if (state.phase !== 'player' || state.busy || !unit || unit.side !== 'crystal' || unit.acted) return;
  unit.acted = true;
  unit.moved = true;
  logLine(`${nameTag(unit)} holds position.`);
  finishHeroAction();
}

function toggleSkill() {
  const unit = selected();
  if (!unit || unit.side !== 'crystal' || unit.acted || unit.skill.readyIn > 0) return;
  state.mode = state.mode === 'skill' ? 'move' : 'skill';
  if (state.mode === 'skill') {
    logLine(`<b>${unit.skill.name}</b>: choose a target.`);
    EF.audio.play('select');
  }
  syncUI();
}

// ---- Input ----------------------------------------------------------------
function canvasTile(event) {
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * (EF.VIEW_W / rect.width);
  const py = (event.clientY - rect.top) * (EF.VIEW_H / rect.height);
  return EF.tileAtPixel(px, py);
}
canvas.addEventListener('click', (event) => {
  const tile = canvasTile(event);
  if (tile) tileClick(tile.x, tile.y);
});
canvas.addEventListener('mousemove', (event) => {
  state.hover = canvasTile(event);
  updatePreview();
});
canvas.addEventListener('mouseleave', () => { state.hover = null; updatePreview(); });

document.addEventListener('keydown', (event) => {
  if (event.key === 'Tab') {
    event.preventDefault();
    if (state.phase !== 'player') return;
    const ready = EF.alive(state, 'crystal').filter((u) => !u.acted && !u.stunned);
    if (!ready.length) return;
    const idx = ready.findIndex((u) => u.id === state.selectedId);
    selectUnit(ready[(idx + 1) % ready.length]);
  } else if (event.key === ' ' || event.code === 'Space') {
    event.preventDefault();
    EF.audio.wake();
    waitSelected();
  } else if (event.key === 'Enter') {
    if (state.phase === 'title' || state.phase === 'over') beginBattle(difficulty);
    else endTurn();
  } else if (event.key === 's' || event.key === 'S') toggleSkill();
  else if (event.key === 'Escape') { state.mode = 'move'; syncUI(); }
  else if (event.key === 'r' || event.key === 'R') beginBattle(difficulty);
  else if (event.key === 'm' || event.key === 'M') toggleMute();
});

function toggleMute() {
  EF.audio.wake();
  $('btn-mute').textContent = EF.audio.toggleMute() ? 'Sound off' : 'Sound on';
}
$('btn-mute').addEventListener('click', toggleMute);
$('btn-restart').addEventListener('click', () => { EF.audio.wake(); beginBattle(difficulty); });
$('btn-end').addEventListener('click', endTurn);
$('btn-wait').addEventListener('click', () => { EF.audio.wake(); waitSelected(); });
$('btn-skill').addEventListener('click', () => { EF.audio.wake(); toggleSkill(); });
$('btn-begin').addEventListener('click', () => { EF.audio.wake(); beginBattle(difficulty); });
$('btn-again').addEventListener('click', () => { EF.audio.wake(); beginBattle(difficulty); });
document.querySelectorAll('[data-diff]').forEach((btn) => {
  btn.addEventListener('click', () => {
    difficulty = btn.dataset.diff;
    document.querySelectorAll('[data-diff]').forEach((other) => {
      other.classList.toggle('sel', other.dataset.diff === difficulty);
    });
    EF.audio.wake();
    EF.audio.play('select');
  });
});

// ---- Screenshot scenes ------------------------------------------------------
// Real game states, posed: the same renderer, the same units, frozen time.
function place(unit, x, y, hp) {
  unit.x = x; unit.y = y; unit.ax = x; unit.ay = y;
  if (hp !== undefined) unit.hp = hp;
}
function byClass(cls) { return state.units.find((u) => u.cls === cls); }

function setupShot(name) {
  state.frozenTime = 2.35;
  if (name === 'cover') {
    state.phase = 'title';
    $('topbar').classList.add('hidden');
    $('log').classList.add('hidden');
    $('actions').classList.add('hidden');
    $('card').classList.add('hidden');
    $('title-box').classList.remove('hidden');
    $('end-box').classList.add('hidden');
    $('overlay').style.display = 'flex';
    // The armies edge toward the centre for the confrontation portrait.
    place(byClass('knight'), 2, 3); place(byClass('archer'), 1, 1);
    place(byClass('mage'), 1, 5); place(byClass('cleric'), 1, 3);
    place(byClass('brute'), 6, 3); place(byClass('spitter'), 7, 1);
    place(byClass('pyromancer'), 7, 5); place(byClass('acolyte'), 7, 3);
  } else if (name === 'move') {
    beginBattle('normal');
    state.banner = null;
    state.turn = 2;
    place(byClass('knight'), 2, 3);
    place(byClass('archer'), 1, 1);
    place(byClass('mage'), 2, 5);
    place(byClass('cleric'), 1, 3);
    place(byClass('brute'), 6, 3, 31);
    place(byClass('spitter'), 7, 1);
    place(byClass('pyromancer'), 6, 5);
    place(byClass('acolyte'), 7, 3);
    selectUnit(byClass('knight'));
    state.hover = { x: 3, y: 3 };
    logLine('Turn 2 — the crystal heroes move.');
    logLine('<b class="cyan">Knight</b> eyes the high ground at the island heart.');
    syncUI();
  } else if (name === 'attack') {
    beginBattle('normal');
    state.banner = null;
    state.turn = 4;
    place(byClass('knight'), 3, 4, 29);
    place(byClass('archer'), 2, 1, 23);
    place(byClass('mage'), 3, 2, 18);
    place(byClass('cleric'), 2, 3, 25);
    place(byClass('brute'), 5, 3, 17);
    place(byClass('spitter'), 6, 2, 14);
    place(byClass('pyromancer'), 5, 5, 21);
    place(byClass('acolyte'), 7, 3, 25);
    selectUnit(byClass('mage'));
    const novaTile = EF.iso(5, 3);
    state.effects.push({ kind: 'nova', x: novaTile.x, y: novaTile.y - 10, seed: 42, age: 0.46, dur: 0.85 });
    const archerPx = unitPixel(byClass('archer'));
    const spitterPx = unitPixel(byClass('spitter'));
    state.effects.push({ kind: 'projectile', x0: archerPx.x, y0: archerPx.y - 14,
      x1: spitterPx.x, y1: spitterPx.y, color: '#8fe8ff', r: 6, age: 0.26, dur: 0.42 });
    const knightPx = unitPixel(byClass('brute'));
    state.effects.push({ kind: 'slash', x: knightPx.x, y: knightPx.y, flip: false,
      color: '#dff4ff', age: 0.18, dur: 0.42 });
    floaterAt(byClass('brute'), 'CRIT 14', '#ffd76a', true);
    floaterAt(byClass('spitter'), '-9', '#ffb066');
    floaterAt(byClass('knight'), '+13', '#a8ffb0');
    const clericPx = unitPixel(byClass('knight'));
    state.effects.push({ kind: 'heal', x: clericPx.x, y: clericPx.y + 30, seed: 7, age: 0.4, dur: 0.9 });
    byClass('brute').flash = 0.45;
    logLine('<b class="cyan">Mage</b> unleashes <b>Ember Nova</b>!');
    logLine('<b class="cyan">Archer</b> hits <b class="ember">Spitter</b> for <b>9</b>.');
    syncUI();
  } else if (name === 'victory') {
    beginBattle('normal');
    state.banner = null;
    state.turn = 6;
    place(byClass('knight'), 3, 5, 24);
    place(byClass('archer'), 2, 4, 23);
    place(byClass('mage'), 5, 5, 15);
    place(byClass('cleric'), 6, 4, 25);
    for (const foe of EF.alive(state, 'ember')) { foe.dead = true; foe.hp = 0; }
    state.stats = { dealt: 118, taken: 47, kills: 4, healed: 26 };
    state.phase = 'player';
    checkBattleEnd();
    $('log').classList.add('hidden');
    $('actions').classList.add('hidden');
    $('card').classList.add('hidden');
    const knightPx = unitPixel(byClass('knight'));
    state.effects.push({ kind: 'heal', x: knightPx.x, y: knightPx.y + 30, seed: 3, age: 0.35, dur: 0.9 });
    state.effects.push({ kind: 'burst', x: knightPx.x + 130, y: knightPx.y - 30,
      color: '#ffd76a', seed: 11, age: 0.3, dur: 0.9 });
    state.effects.push({ kind: 'burst', x: knightPx.x - 150, y: knightPx.y - 10,
      color: '#8fe8ff', seed: 23, age: 0.45, dur: 0.9 });
    syncUI();
  }
  // beginBattle swaps in a fresh state; re-freeze the posed scene.
  state.frozenTime = 2.35;
}

// ---- Frame loop -------------------------------------------------------------
let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (state.frozenTime === null) {
    for (const fx of state.effects) fx.age += dt;
    state.effects = state.effects.filter((fx) => fx.age < fx.dur);
    for (const floater of state.floaters) floater.age += dt;
    state.floaters = state.floaters.filter((f) => f.age < f.dur);
    if (state.banner) {
      state.banner.age += dt;
      if (state.banner.age >= state.banner.dur) state.banner = null;
    }
    for (const unit of state.units) unit.flash = Math.max(0, unit.flash - dt * 2.2);
    state.shake = Math.max(0, state.shake - dt * 26);
  }
  const t = state.frozenTime !== null ? state.frozenTime : now / 1000;
  EF.render(ctx, state, t);
  requestAnimationFrame(frame);
}

if (shot) setupShot(shot);
else {
  $('title-box').classList.remove('hidden');
  $('end-box').classList.add('hidden');
  $('overlay').style.display = 'flex';
  syncUI();
}
requestAnimationFrame(frame);

// Hooks for the headless playtest: drive the real rules, read real state.
window.__EF = {
  get state() { return state; },
  begin: beginBattle,
  tileClick,
  endTurn,
  wait: waitSelected,
  toggleSkill,
  select: (id) => selectUnit(state.units.find((u) => u.id === id)),
  iso: EF.iso,
};
