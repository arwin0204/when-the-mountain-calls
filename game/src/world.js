// The game's rules and state, with no drawing and no browser in it: the seeded
// nine-region pass, the quest, the gear that gates danger, turn-based combat
// with a real tactical choice, and the pass that changes on the way back.
// step() advances one player turn (and the enemies' answer) and returns events.
import { ENEMY, GEAR, PLAYER, QUESTS, REGIONS } from './config.js';
import { randInt } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_KILL = 2;
export const EVENT_QUEST = 4;
export const EVENT_DEAD = 8;
export const EVENT_WIN = 16;
export const EVENT_PICKUP = 32;

export const MAP_W = 56;
export const MAP_H = 34;

// Room grid: 3 columns x 3 rows, each room 16 wide, 8 tall.
const ROOM_W = 16;
const ROOM_H = 8;
const ROOM_X = [1, 19, 37];
const ROOM_Y = [1, 12, 23];
// Snake order: region 1..9 walk 1 2 3 / 6 5 4 / 7 8 9 across the grid.
const SNAKE = [
  [0, 0], [1, 0], [2, 0],
  [2, 1], [1, 1], [0, 1],
  [0, 2], [1, 2], [2, 2],
];

function key(x, y) {
  return x + ',' + y;
}

function roomOfRegion(region) {
  const [gx, gy] = SNAKE[region - 1];
  return { x: ROOM_X[gx], y: ROOM_Y[gy], cx: ROOM_X[gx] + 8, cy: ROOM_Y[gy] + 4 };
}

export function createWorld(random, seed) {
  const quest = QUESTS[seed % QUESTS.length];
  const grid = [];
  for (let y = 0; y < MAP_H; y += 1) grid.push(new Array(MAP_W).fill(' '));
  const corridor = new Set();
  const newPassage = new Set();
  const corridors = []; // {a, b, tiles[]} in snake order, for the rockslide.

  function setTile(x, y, ch) {
    if (x >= 0 && x < MAP_W && y >= 0 && y < MAP_H) grid[y][x] = ch;
  }
  function tileAt(x, y) {
    if (x < 0 || x >= MAP_W || y < 0 || y >= MAP_H) return '#';
    return grid[y][x];
  }

  // Carve the nine rooms.
  for (let r = 1; r <= 9; r += 1) {
    const room = roomOfRegion(r);
    for (let y = room.y; y < room.y + ROOM_H; y += 1) {
      for (let x = room.x; x < room.x + ROOM_W; x += 1) {
        const edge = x === room.x || x === room.x + ROOM_W - 1 || y === room.y || y === room.y + ROOM_H - 1;
        setTile(x, y, edge ? '#' : '.');
      }
    }
    // Door gaps where corridors meet the walls are carved by the corridor code.
  }

  function carveCorridor(ax, ay, bx, by, record) {
    const tiles = [];
    let x = ax;
    let y = ay;
    const carve = (cx, cy) => {
      if (tileAt(cx, cy) === '#' || tileAt(cx, cy) === ' ') setTile(cx, cy, '.');
      if (tileAt(cx, cy) === '.') corridor.add(key(cx, cy));
      tiles.push([cx, cy]);
    };
    while (x !== bx) {
      carve(x, y);
      x += bx > x ? 1 : -1;
    }
    while (y !== by) {
      carve(x, y);
      y += by > y ? 1 : -1;
    }
    carve(bx, by);
    if (record) corridors.push({ a: record[0], b: record[1], tiles });
    return tiles;
  }

  // Connect the regions in snake order.
  for (let r = 1; r < 9; r += 1) {
    const a = roomOfRegion(r);
    const b = roomOfRegion(r + 1);
    carveCorridor(a.cx, a.cy, b.cx, b.cy, [r, r + 1]);
  }

  // Region flavour, carved into the rooms.
  function scatter(region, ch, count, avoidCenter) {
    const room = roomOfRegion(region);
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < 200) {
      guard += 1;
      const x = randInt(random, room.x + 1, room.x + ROOM_W - 2);
      const y = randInt(random, room.y + 1, room.y + ROOM_H - 2);
      if (avoidCenter && Math.abs(x - room.cx) <= 1 && Math.abs(y - room.cy) <= 1) continue;
      if (tileAt(x, y) !== '.') continue;
      if (corridor.has(key(x, y))) continue; // never block the only way through
      setTile(x, y, ch);
      placed += 1;
    }
  }
  // Region 3: a chasm band across the room; only a Rope lets you cross it.
  {
    const room = roomOfRegion(3);
    for (let x = room.x + 1; x < room.x + ROOM_W - 1; x += 1) setTile(x, room.cy + 1, '~');
  }
  scatter(4, '*', 4, true); // stalagmites in the dark cave
  scatter(5, '^', 4, true); // snowdrifts
  scatter(7, 'T', 3, true); // fallen trunks
  scatter(1, 'T', 2, true); // pines on the trail
  scatter(8, ',', 5, true); // bones in the den

  // The quest goal.
  const shrine = roomOfRegion(6);
  setTile(shrine.cx, shrine.cy, '∩');
  const summit = roomOfRegion(9);
  setTile(summit.cx, summit.cy, '♦');
  // A log barricade in the corridor from region 7 to region 8; only an Axe clears it.
  {
    const a = roomOfRegion(7);
    const b = roomOfRegion(8);
    const mx = Math.floor((a.cx + b.cx) / 2);
    setTile(mx, a.cy, 'T');
  }

  // Ground items: gear first (fixed regions), then herbs and stones.
  const items = [];
  function placeItem(region, kind, id) {
    const room = roomOfRegion(region);
    let x = room.cx;
    let y = room.cy;
    let guard = 0;
    while (guard < 200) {
      guard += 1;
      x = randInt(random, room.x + 2, room.x + ROOM_W - 3);
      y = randInt(random, room.y + 2, room.y + ROOM_H - 3);
      if (tileAt(x, y) === '.') break;
    }
    items.push({ x, y, kind, id });
  }
  for (const g of GEAR) placeItem(g.region, 'gear', g.id);
  placeItem(1, 'herb', 'herb');
  placeItem(2, 'herb', 'herb');
  placeItem(4, 'herb', 'herb');
  placeItem(5, 'herb', 'herb');
  placeItem(7, 'herb', 'herb');
  placeItem(2, 'stone', 'stone');
  placeItem(5, 'stone', 'stone');
  placeItem(8, 'stone', 'stone');

  // Enemies, seeded.
  const enemies = [];
  function spawnEnemy(region, kind) {
    const room = roomOfRegion(region);
    let x = room.cx;
    let y = room.cy;
    let guard = 0;
    while (guard < 200) {
      guard += 1;
      x = randInt(random, room.x + 2, room.x + ROOM_W - 3);
      y = randInt(random, room.y + 2, room.y + ROOM_H - 3);
      if (tileAt(x, y) !== '.') continue;
      if (enemies.some((e) => e.x === x && e.y === y)) continue;
      break;
    }
    const def = ENEMY[kind];
    enemies.push({ x, y, kind, hp: def.hp, maxHp: def.hp, name: def.name });
  }
  spawnEnemy(2, 'wolf');
  spawnEnemy(2, 'wolf');
  spawnEnemy(4, 'imp');
  spawnEnemy(4, 'imp');
  spawnEnemy(5, 'wolf');
  spawnEnemy(7, 'wolf');
  spawnEnemy(7, 'wolf');
  spawnEnemy(8, 'wolf');
  spawnEnemy(8, 'beast');

  const start = roomOfRegion(1);
  const state = {
    seed,
    quest,
    grid,
    corridor,
    newPassage,
    corridors,
    items,
    enemies,
    player: { x: start.cx, y: start.cy, hp: PLAYER.hp, maxHp: PLAYER.hp },
    stones: PLAYER.stones,
    herbs: PLAYER.herbs,
    gear: [],
    region: 1,
    turn: 0,
    phase: 'quest', // quest | return | won | dead
    questDone: false,
    changed: false,
    deathCause: '',
    log: [],
    clue: clueText(seed, quest),
    tactic: '',
  };

  function clueText(s, q) {
    const target = REGIONS[q.target - 1].name;
    if (q.kind === 'relic') {
      return `A weathered sign reads: "The Sun Relic waits past the Beast Den, on ${target} — region ${q.target} of 9."`;
    }
    if (q.kind === 'curse') {
      return `A pilgrim's note reads: "Only the altar in ${target} — region ${q.target} of 9 — can break the curse."`;
    }
    return `A hunter's mark reads: "The Grey Beast nests in ${target} — region ${q.target} of 9. Drive it out."`;
  }

  function log(msg) {
    state.log.push(msg);
    if (state.log.length > 7) state.log.shift();
  }

  function regionOf(x, y) {
    for (let r = 1; r <= 9; r += 1) {
      const room = roomOfRegion(r);
      if (x >= room.x - 1 && x <= room.x + ROOM_W && y >= room.y - 1 && y <= room.y + ROOM_H) return r;
    }
    return state.region;
  }

  function isCorridor(x, y) {
    return corridor.has(key(x, y));
  }

  function enemyAt(x, y) {
    return enemies.find((e) => e.x === x && e.y === y && e.hp > 0) || null;
  }

  function itemAt(x, y) {
    return items.find((i) => i.x === x && i.y === y) || null;
  }

  function hasGear(id) {
    return state.gear.includes(id);
  }

  // Can the player stand on this tile right now?
  function walkable(x, y) {
    const t = tileAt(x, y);
    if (t === '#' || t === ' ' || t === '*' || t === '^') return false;
    if (t === '~') return hasGear('rope');
    if (t === 'T') return hasGear('axe');
    if (t === 'X') return false;
    return true;
  }

  function visionRadius() {
    const region = REGIONS[state.region - 1];
    if (region.dark && !hasGear('lantern')) return 2;
    if (state.changed) return 5; // fog rolls in on the way back
    return 9;
  }

  function damageTaken(raw) {
    // A narrow corridor is a defender's friend: half damage, rounded up.
    return isCorridor(state.player.x, state.player.y) ? Math.ceil(raw / 2) : raw;
  }

  function playerDamage() {
    let dmg = randInt(random, PLAYER.dmgMin, PLAYER.dmgMax);
    if (isCorridor(state.player.x, state.player.y)) dmg += 2; // room to swing, nowhere to dodge
    return dmg;
  }

  function attack(enemy) {
    const region = REGIONS[state.region - 1];
    if (region.dark && !hasGear('lantern') && random() < 0.5) {
      log(`You swing blindly in the dark — MISS. (${enemy.name})`);
      return { events: EVENT_NONE, killed: false };
    }
    const dmg = playerDamage();
    enemy.hp -= dmg;
    const where = isCorridor(state.player.x, state.player.y) ? ' [corridor +2 dmg]' : '';
    if (enemy.hp <= 0) {
      log(`You strike the ${enemy.name} for ${dmg}${where} — it falls!`);
      if (enemy.kind === 'beast' && state.quest.kind === 'beast') completeQuest('You drove the Grey Beast from its den!');
      return { events: EVENT_KILL, killed: true };
    }
    log(`You hit the ${enemy.name} for ${dmg}${where}. (${enemy.hp} hp left)`);
    return { events: EVENT_NONE, killed: false };
  }

  function completeQuest(msg) {
    state.questDone = true;
    state.phase = 'return';
    log(msg);
    log('QUEST DONE — now get back to the trailhead (region 1)!');
    changeThePass();
  }

  // The pass changes behind you: the corridor out of the quest region collapses
  // into rubble and a new goat trail opens two regions back. Fog rolls in and
  // fresh wolves move into the pass.
  function changeThePass() {
    state.changed = true;
    const target = state.quest.target;
    const link = corridors.find((c) => c.b === target) || corridors[corridors.length - 1];
    const insideRoom = (x, y) => {
      for (let r = 1; r <= 9; r += 1) {
        const room = roomOfRegion(r);
        if (x > room.x && x < room.x + ROOM_W - 1 && y > room.y && y < room.y + ROOM_H - 1) return true;
      }
      return false;
    };
    if (link) {
      for (const [x, y] of link.tiles) {
        // Only the open pass between rooms collapses; room floors stay walkable.
        if (tileAt(x, y) === '.' && !insideRoom(x, y)) {
          setTile(x, y, 'X');
          corridor.delete(key(x, y));
        }
      }
    }
    // A new goat trail: from the quest region straight to the region two back.
    const from = roomOfRegion(target);
    const back = Math.max(1, target - 2);
    const to = roomOfRegion(back);
    let x = from.cx;
    let y = from.cy;
    const carve = (cx, cy) => {
      if (tileAt(cx, cy) === '#' || tileAt(cx, cy) === ' ' || tileAt(cx, cy) === 'X') setTile(cx, cy, '.');
      if (tileAt(cx, cy) === '.') {
        corridor.add(key(cx, cy));
        newPassage.add(key(cx, cy));
      }
    };
    while (x !== to.cx) {
      carve(x, y);
      x += to.cx > x ? 1 : -1;
    }
    while (y !== to.cy) {
      carve(x, y);
      y += to.cy > y ? 1 : -1;
    }
    carve(to.cx, to.cy);
    // Fresh wolves move in behind you.
    const spots = [Math.max(1, target - 1), Math.max(1, target - 3), 2];
    for (const r of spots) spawnEnemy(r, 'wolf');
    log('*** THE PASS HAS CHANGED ***');
    log('A rockslide seals the way you came. A goat trail opens instead. Fog rolls in.');
  }

  function pickup() {
    const item = itemAt(state.player.x, state.player.y);
    if (!item) return EVENT_NONE;
    items.splice(items.indexOf(item), 1);
    if (item.kind === 'gear') {
      const g = GEAR.find((gg) => gg.id === item.id);
      state.gear.push(item.id);
      log(`You take the ${g.name} — ${g.note}.`);
      return EVENT_PICKUP;
    }
    if (item.kind === 'herb') {
      state.herbs += 1;
      log('You gather a healing herb. (press h to use it)');
      return EVENT_PICKUP;
    }
    state.stones += 2;
    log('You pocket 2 throwing stones. (press t to throw one)');
    return EVENT_PICKUP;
  }

  function checkGoalTile() {
    const p = state.player;
    const t = tileAt(p.x, p.y);
    if (state.quest.kind === 'relic' && t === '♦' && !state.questDone) {
      setTile(p.x, p.y, '.');
      completeQuest('You lift the Sun Relic — it burns warm in your hands!');
      return true;
    }
    return false;
  }

  function interact() {
    // The curse breaks at the altar: stand beside it and press g.
    if (state.quest.kind === 'curse' && !state.questDone) {
      const p = state.player;
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (tileAt(p.x + dx, p.y + dy) === '∩') {
          setTile(p.x + dx, p.y + dy, '.');
          completeQuest('You speak the old words — the curse breaks like ice!');
          return EVENT_QUEST;
        }
      }
    }
    return pickup();
  }

  function throwStone() {
    if (state.stones <= 0) {
      log('No stones left to throw.');
      return EVENT_NONE;
    }
    const p = state.player;
    let best = null;
    let bestD = 99;
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      const d = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
      if (d <= 5 && d < bestD) {
        best = e;
        bestD = d;
      }
    }
    if (!best) {
      log('You throw a stone into the dark. Nothing answers.');
      state.stones -= 1;
      return EVENT_NONE;
    }
    state.stones -= 1;
    if (bestD === 1) {
      best.hp -= 2;
      log(`Your stone cracks the ${best.name} for 2.`);
      if (best.hp <= 0) {
        log(`The ${best.name} falls!`);
        if (best.kind === 'beast' && state.quest.kind === 'beast') completeQuest('You drove the Grey Beast from its den!');
        return EVENT_KILL;
      }
      return EVENT_NONE;
    }
    // Lure: the enemy stalks 2 steps toward you — into your corridor, if you chose well.
    for (let step = 0; step < 2; step += 1) {
      const dx = Math.sign(p.x - best.x);
      const dy = Math.sign(p.y - best.y);
      const nx = best.x + (Math.abs(p.x - best.x) >= Math.abs(p.y - best.y) ? dx : 0);
      const ny = best.y + (Math.abs(p.x - best.x) >= Math.abs(p.y - best.y) ? 0 : dy);
      if (walkable(nx, ny) && !enemyAt(nx, ny) && !(nx === p.x && ny === p.y)) {
        best.x = nx;
        best.y = ny;
      } else break;
    }
    log(`The stone clatters — the ${best.name} stalks toward you. Lure it into a corridor!`);
    return EVENT_NONE;
  }

  function useHerb() {
    const p = state.player;
    if (state.herbs <= 0) {
      log('No herbs to use.');
      return EVENT_NONE;
    }
    if (p.hp >= p.maxHp) {
      log('You are already at full health.');
      return EVENT_NONE;
    }
    state.herbs -= 1;
    p.hp = Math.min(p.maxHp, p.hp + 6);
    log(`You chew a herb and recover. HP ${p.hp}/${p.maxHp}.`);
    return EVENT_NONE;
  }

  function enemyTurn() {
    const p = state.player;
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      const d = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
      const def = ENEMY[e.kind];
      if (d === 1) {
        const raw = randInt(random, def.dmgMin, def.dmgMax);
        const taken = damageTaken(raw);
        p.hp -= taken;
        const where = isCorridor(p.x, p.y) ? ' [corridor halves it]' : '';
        log(`The ${e.name} bites you for ${taken}${where}. HP ${Math.max(0, p.hp)}/${p.maxHp}.`);
        if (p.hp <= 0) {
          state.phase = 'dead';
          state.deathCause = `slain by ${e.kind === 'beast' ? 'the Grey Beast' : `a ${e.name}`} in ${REGIONS[state.region - 1].name}`;
          return EVENT_DEAD;
        }
        continue;
      }
      const range = e.kind === 'beast' ? 8 : 6;
      if (d <= range) {
        const dx = Math.sign(p.x - e.x);
        const dy = Math.sign(p.y - e.y);
        const nx = e.x + (Math.abs(p.x - e.x) >= Math.abs(p.y - e.y) ? dx : 0);
        const ny = e.y + (Math.abs(p.x - e.x) >= Math.abs(p.y - e.y) ? 0 : dy);
        if (walkable(nx, ny) && !enemyAt(nx, ny) && !(nx === p.x && ny === p.y)) {
          e.x = nx;
          e.y = ny;
        } else if (walkable(e.x + dx, e.y) && !enemyAt(e.x + dx, e.y)) {
          e.x += dx;
        } else if (walkable(e.x, e.y + dy) && !enemyAt(e.x, e.y + dy)) {
          e.y += dy;
        }
      }
    }
    return EVENT_NONE;
  }

  function stormBite() {
    const region = REGIONS[state.region - 1];
    if (region.storm && !hasGear('coat') && state.turn % 2 === 0) {
      state.player.hp -= 1;
      log(`The snowstorm bites you (-1 HP). Find a Warm Coat! HP ${Math.max(0, state.player.hp)}/${state.player.maxHp}.`);
      if (state.player.hp <= 0) {
        state.phase = 'dead';
        state.deathCause = 'frozen in the snowstorm on the high pass';
        return EVENT_DEAD;
      }
    }
    return EVENT_NONE;
  }

  function updateTactic() {
    const p = state.player;
    const near = enemies.find((e) => e.hp > 0 && Math.abs(e.x - p.x) + Math.abs(e.y - p.y) <= 3);
    const region = REGIONS[state.region - 1];
    if (state.phase === 'dead') state.tactic = 'The run is over.';
    else if (state.phase === 'won') state.tactic = 'You made it home.';
    else if (near) {
      const bits = [];
      bits.push(`A ${near.name} is close (${near.hp} hp).`);
      if (isCorridor(p.x, p.y)) bits.push('You stand in a NARROW corridor: your blows +2, its bites halved.');
      else bits.push('Open ground favours the beast: lure it into a corridor (t throws a stone, . waits).');
      if (region.dark && !hasGear('lantern')) bits.push('Darkness: half your swings MISS without a Lantern.');
      if (state.stones > 0) bits.push(`You hold ${state.stones} stone(s) — t lures it closer.`);
      state.tactic = bits.join(' ');
    } else if (state.phase === 'return') {
      state.tactic = 'The pass has changed: the old way is rubble, a goat trail opened, fog is in. Get to region 1.';
    } else {
      state.tactic = 'No enemy near. Move with arrows/WASD. Bump an enemy to attack it.';
    }
  }

  /** One player turn. action: {type:'move',dx,dy} | {type:'wait'} | {type:'throw'} | {type:'herb'} | {type:'get'} */
  function step(action) {
    if (state.phase === 'dead' || state.phase === 'won') return EVENT_NONE;
    let events = EVENT_NONE;
    const p = state.player;
    if (action.type === 'move') {
      const nx = p.x + action.dx;
      const ny = p.y + action.dy;
      const foe = enemyAt(nx, ny);
      if (foe) {
        const res = attack(foe);
        events |= res.events;
      } else if (tileAt(nx, ny) === 'T' && !hasGear('axe')) {
        log('Fallen logs block the way. You need an Axe to chop through.');
      } else if (tileAt(nx, ny) === '~' && !hasGear('rope')) {
        log('A chasm yawns before you. You need a Rope to cross.');
      } else if (walkable(nx, ny)) {
        p.x = nx;
        p.y = ny;
        events |= pickup();
        if (checkGoalTile()) events |= EVENT_QUEST;
      } else {
        log('Blocked.');
      }
    } else if (action.type === 'wait') {
      log('You wait, listening to the mountain...');
    } else if (action.type === 'throw') {
      events |= throwStone();
    } else if (action.type === 'herb') {
      events |= useHerb();
    } else if (action.type === 'get') {
      events |= interact();
    }
    state.turn += 1;
    state.region = regionOf(p.x, p.y);
    if (state.phase === 'return' && state.region === 1) {
      state.phase = 'won';
      log('You reach the trailhead alive. The mountain lets you go.');
      updateTactic();
      return events | EVENT_WIN;
    }
    if (state.phase !== 'dead') {
      events |= enemyTurn();
      if (state.phase !== 'dead') events |= stormBite();
    }
    if (state.phase === 'dead') events |= EVENT_DEAD;
    updateTactic();
    return events;
  }

  // Breadth-first path over walkable tiles (used by the screenshot autopilot).
  function findPath(sx, sy, tx, ty) {
    const prev = new Map();
    const queue = [[sx, sy]];
    prev.set(key(sx, sy), null);
    while (queue.length > 0) {
      const [x, y] = queue.shift();
      if (x === tx && y === ty) break;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (prev.has(key(nx, ny))) continue;
        if (!walkable(nx, ny) && !(nx === tx && ny === ty && tileAt(nx, ny) === '♦')) continue;
        // Enemy tiles stay in the path: stepping onto one is an attack, so the
        // autopilot (and a player) can always fight through a blocked corridor.
        prev.set(key(nx, ny), [x, y]);
        queue.push([nx, ny]);
      }
    }
    if (!prev.has(key(tx, ty))) return null;
    const path = [];
    let cur = [tx, ty];
    while (cur) {
      path.unshift(cur);
      cur = prev.get(key(cur[0], cur[1]));
    }
    return path;
  }

  log(`Seed ${seed}. ${state.quest.verb} — ${state.quest.goal}.`);
  log(state.clue);
  updateTactic();

  return {
    state,
    step,
    tileAt,
    regionOf,
    isCorridor,
    enemyAt,
    itemAt,
    hasGear,
    walkable,
    visionRadius,
    findPath,
    roomOfRegion,
    log,
  };
}
