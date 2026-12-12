// The screenshot scenes behind ?shot=start|play|return|end. Each one plays the
// real rules forward from a fresh world, steered by a simple deterministic
// autopilot (breadth-first path to the nearest gear, then to the quest goal;
// bump an adjacent enemy to attack it), so every frame is what a short game
// really looks like and the same seed always gives the same frame.
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { MAP_H, MAP_W } from './world.js';

function goalTile(world) {
  const s = world.state;
  if (s.quest.kind === 'relic') {
    for (let y = 0; y < MAP_H; y += 1) {
      for (let x = 0; x < MAP_W; x += 1) if (world.tileAt(x, y) === '♦') return [x, y];
    }
  }
  if (s.quest.kind === 'curse') {
    for (let y = 0; y < MAP_H; y += 1) {
      for (let x = 0; x < MAP_W; x += 1) {
        if (world.tileAt(x, y) === '∩') return [x, y - 1];
      }
    }
  }
  const beast = s.enemies.find((e) => e.kind === 'beast' && e.hp > 0);
  if (beast) return [beast.x, beast.y];
  return null;
}

function adjacentEnemy(world) {
  const p = world.state.player;
  for (const e of world.state.enemies) {
    if (e.hp > 0 && Math.abs(e.x - p.x) + Math.abs(e.y - p.y) === 1) return e;
  }
  return null;
}

/** The nearest tile the autopilot wants to stand on next, or null. */
function nextStep(world, target) {
  const p = world.state.player;
  const path = world.findPath(p.x, p.y, target[0], target[1]);
  if (!path || path.length < 2) return null;
  const [nx, ny] = path[1];
  return { type: 'move', dx: nx - p.x, dy: ny - p.y };
}

/** Nearest unowned gear the autopilot can actually reach, as a target tile. */
function nearestGear(world) {
  const p = world.state.player;
  let best = null;
  let bestLen = Infinity;
  for (const item of world.state.items) {
    if (item.kind !== 'gear') continue;
    if (world.hasGear(item.id)) continue;
    const path = world.findPath(p.x, p.y, item.x, item.y);
    if (path && path.length < bestLen) {
      bestLen = path.length;
      best = [item.x, item.y];
    }
  }
  return best;
}

/**
 * One autopilot turn. `mode` is 'play' (cautious: heal when hurt), 'return'
 * (same, then walk home) or 'end' (reckless: never heal, never lure, charge
 * the Beast and keep swinging until the run ends).
 */
export function autopilot(world, mode) {
  const s = world.state;
  const p = s.player;
  if (mode !== 'end' && p.hp <= 6 && s.herbs > 0) return { type: 'herb' };
  // Do not trade blows with the Beast while hurt: heal first.
  if (mode !== 'end' && p.hp <= 12 && s.herbs > 0) {
    const beastNear = s.enemies.some((e) => e.kind === 'beast' && e.hp > 0 && Math.abs(e.x - p.x) + Math.abs(e.y - p.y) <= 2);
    if (beastNear) return { type: 'herb' };
  }
  // The curse breaks only when you stand at the altar and press g.
  if (s.quest.kind === 'curse' && !s.questDone) {
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (world.tileAt(p.x + dx, p.y + dy) === '∩') return { type: 'get' };
    }
  }
  const foe = adjacentEnemy(world);
  if (foe) {
    const dx = foe.x - p.x;
    const dy = foe.y - p.y;
    return { type: 'move', dx, dy };
  }
  let target = null;
  if (mode === 'end') {
    const beast = s.enemies.find((e) => e.kind === 'beast' && e.hp > 0);
    if (beast) target = [beast.x, beast.y];
    else {
      const near = s.enemies.filter((e) => e.hp > 0).sort((a, b) => Math.abs(a.x - p.x) + Math.abs(a.y - p.y) - (Math.abs(b.x - p.x) + Math.abs(b.y - p.y)))[0];
      if (near) target = [near.x, near.y];
    }
    if (!target) target = [world.roomOfRegion(6).cx, world.roomOfRegion(6).cy];
  } else if (s.phase === 'return') {
    target = [world.roomOfRegion(1).cx, world.roomOfRegion(1).cy];
  } else {
    target = nearestGear(world) || goalTile(world);
  }
  if (!target) return { type: 'wait' };
  // The goal tile itself may hold the relic or the beast: step onto/against it.
  const step = nextStep(world, target);
  if (step) return step;
  // No path (a gate we have not opened yet): step toward the nearest gear anyway.
  const gear = nearestGear(world);
  if (gear && (gear[0] !== target[0] || gear[1] !== target[1])) {
    const alt = nextStep(world, gear);
    if (alt) return alt;
  }
  return { type: 'wait' };
}

/**
 * Set `world` to the named scene (start, play, return or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  const s = world.state;
  if (name !== 'play' && name !== 'return' && name !== 'end') {
    return { screen: SCREEN_TITLE, ui: { help: false, pack: false } };
  }
  if (name === 'play') {
    // Walk until the first ordinary encounter: an enemy standing next to @,
    // with the tactics panel spelling out the choice.
    for (let turn = 0; turn < 200; turn += 1) {
      if (adjacentEnemy(world)) break;
      if (s.phase === 'dead' || s.phase === 'won') break;
      world.step(autopilot(world, 'play'));
    }
    return { screen: s.phase === 'dead' || s.phase === 'won' ? SCREEN_OVER : SCREEN_PLAY, ui: { help: false, pack: false } };
  }
  if (name === 'return') {
    // Finish the quest, then walk home a little way, so the frame shows the
    // changed pass: the banner, the fog, the goat trail and the fresh wolves.
    let afterQuest = -1;
    for (let turn = 0; turn < 600; turn += 1) {
      if (s.phase === 'dead' || s.phase === 'won') break;
      if (s.phase === 'return' && afterQuest < 0) afterQuest = 0;
      if (afterQuest >= 0) afterQuest += 1;
      if (afterQuest >= 18) break;
      world.step(autopilot(world, 'return'));
    }
    return { screen: s.phase === 'dead' || s.phase === 'won' ? SCREEN_OVER : SCREEN_PLAY, ui: { help: false, pack: false } };
  }
  // end: the reckless run — charge the Beast and die fighting it.
  for (let turn = 0; turn < 900; turn += 1) {
    if (s.phase === 'dead' || s.phase === 'won') break;
    world.step(autopilot(world, 'end'));
  }
  return { screen: SCREEN_OVER, ui: { help: false, pack: false } };
}
