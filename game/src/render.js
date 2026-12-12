// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x800 playfield is scaled to fit the window and centred. The map is drawn
// as coloured ASCII on a canvas with a monospace font; the right-hand panel
// carries the seed, region, quest, clue, gear, tactics and log, all readable
// when the screenshot is shrunk. No network, no external font.
import { FIELD, GEAR, MAP, PALETTE, PANEL, QUESTS, REGIONS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const FONT = '"Courier New", ui-monospace, Menlo, monospace';

const TILE_COLOR = {
  '#': PALETTE.wall,
  '.': PALETTE.floor,
  ',': '#7a9a5a',
  '~': PALETTE.water,
  T: '#a8763e',
  '^': '#dfe8f2',
  '*': '#8a8f9a',
  '∩': PALETTE.bright,
  '♦': PALETTE.bright,
  X: PALETTE.banner,
  ' ': '#0d0f14',
};

function wrap(text, max) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > max && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = (line + ' ' + word).trim();
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function font(size, bold) {
    const k = size + (bold ? 'b' : '');
    if (!fonts.has(k)) fonts.set(k, `${bold ? 'bold ' : ''}${size}px ${FONT}`);
    return fonts.get(k);
  }

  function text(value, x, y, size, color, align, bold) {
    context.font = font(size, bold);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'top';
    context.fillText(value, x, y);
  }

  function panel(x, y, w, h, title) {
    context.fillStyle = PALETTE.panelBg;
    context.fillRect(x, y, w, h);
    context.strokeStyle = PALETTE.panelLine;
    context.lineWidth = 1;
    context.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    if (title) text(title, x + 10, y + 8, 13, PALETTE.muted, 'left', true);
  }

  function drawMap(world) {
    const s = world.state;
    context.fillStyle = PALETTE.mapBg;
    context.fillRect(MAP.x - 4, MAP.y - 4, MAP.cols * MAP.cell + 8, MAP.rows * MAP.cell + 8);
    const radius = world.visionRadius();
    const px = s.player.x;
    const py = s.player.y;
    context.font = font(MAP.cell, true);
    context.textAlign = 'left';
    context.textBaseline = 'top';
    for (let y = 0; y < MAP.rows; y += 1) {
      for (let x = 0; x < MAP.cols; x += 1) {
        const ch = world.tileAt(x, y);
        if (ch === ' ') continue;
        const d = Math.max(Math.abs(x - px), Math.abs(y - py));
        const seen = d <= radius;
        const isNew = world.state.newPassage.has(x + ',' + y);
        context.fillStyle = seen ? (isNew ? '#ffb347' : TILE_COLOR[ch] || PALETTE.floor) : '#232833';
        context.fillText(ch, MAP.x + x * MAP.cell + 2, MAP.y + y * MAP.cell);
      }
    }
    // Region numbers in each room's corner, so the nine regions read at a glance.
    for (let r = 1; r <= 9; r += 1) {
      const room = world.roomOfRegion(r);
      const d = Math.max(Math.abs(room.x + 1 - px), Math.abs(room.y - py));
      context.fillStyle = d <= radius ? '#5a6b8a' : '#232833';
      context.fillText(String(r), MAP.x + (room.x + 1) * MAP.cell + 2, MAP.y + room.y * MAP.cell);
    }
    // Ground items.
    for (const item of s.items) {
      const d = Math.max(Math.abs(item.x - px), Math.abs(item.y - py));
      if (d > radius) continue;
      let ch = '+';
      let color = PALETTE.heal;
      if (item.kind === 'gear') {
        const g = GEAR.find((gg) => gg.id === item.id);
        ch = g.ch;
        color = g.color;
      } else if (item.kind === 'stone') {
        ch = 's';
        color = '#c9c9c9';
      }
      context.fillStyle = color;
      context.fillText(ch, MAP.x + item.x * MAP.cell + 2, MAP.y + item.y * MAP.cell);
    }
    // Enemies.
    for (const e of s.enemies) {
      if (e.hp <= 0) continue;
      const d = Math.max(Math.abs(e.x - px), Math.abs(e.y - py));
      if (d > radius) continue;
      context.fillStyle = e.kind === 'beast' ? '#ff5a4e' : e.kind === 'imp' ? '#b08ae0' : '#d8a24a';
      context.fillText(e.kind === 'beast' ? 'B' : e.kind === 'imp' ? 'i' : 'w', MAP.x + e.x * MAP.cell + 2, MAP.y + e.y * MAP.cell);
    }
    // The adventurer.
    context.fillStyle = '#ffffff';
    context.fillText('@', MAP.x + px * MAP.cell + 2, MAP.y + py * MAP.cell);
  }

  function drawSide(world) {
    const s = world.state;
    const x = PANEL.x;
    const w = PANEL.width;
    let y = PANEL.y;
    panel(x, y, w, 544, '');
    let cy = y + 10;
    text(`SEED ${s.seed}`, x + 12, cy, 15, PALETTE.bright, 'left', true);
    cy += 24;
    const region = REGIONS[s.region - 1];
    text(`REGION ${s.region} / 9 — ${region.name}`, x + 12, cy, 15, PALETTE.text, 'left', true);
    cy += 20;
    text(region.flavor, x + 12, cy, 12, PALETTE.muted, 'left');
    cy += 26;
    text('QUEST', x + 12, cy, 12, PALETTE.muted, 'left', true);
    cy += 17;
    for (const line of wrap(`${s.quest.verb} — ${s.quest.goal}.`, 34)) {
      text(line, x + 12, cy, 14, s.questDone ? PALETTE.heal : PALETTE.text, 'left');
      cy += 18;
    }
    text(s.questDone ? 'DONE — return to region 1!' : 'IN PROGRESS', x + 12, cy, 12, s.questDone ? PALETTE.heal : PALETTE.bright, 'left', true);
    cy += 26;
    text('TRUE CLUE', x + 12, cy, 12, PALETTE.muted, 'left', true);
    cy += 17;
    for (const line of wrap(s.clue, 34)) {
      text(line, x + 12, cy, 13, '#c9d6a8', 'left');
      cy += 17;
    }
    cy += 10;
    text('GEAR & PACK', x + 12, cy, 12, PALETTE.muted, 'left', true);
    cy += 17;
    const gearNames = GEAR.map((g) => (s.gear.includes(g.id) ? `✓ ${g.name}` : `· ${g.name}`));
    text(gearNames.join('   '), x + 12, cy, 13, PALETTE.text, 'left');
    cy += 20;
    text(`Stones ${s.stones} (t)    Herbs ${s.herbs} (h)`, x + 12, cy, 13, PALETTE.text, 'left');
    cy += 26;
    text(`HP ${Math.max(0, s.player.hp)}/${s.player.maxHp}`, x + 12, cy, 14, PALETTE.hp, 'left', true);
    const barW = 150;
    context.fillStyle = '#2a3040';
    context.fillRect(x + 120, cy + 2, barW, 12);
    context.fillStyle = PALETTE.hp;
    context.fillRect(x + 120, cy + 2, Math.max(0, (barW * s.player.hp) / s.player.maxHp), 12);
    text(`TURN ${s.turn}`, x + 290, cy, 14, PALETTE.text, 'left', true);
    cy += 30;
    text('TACTICS', x + 12, cy, 12, PALETTE.muted, 'left', true);
    cy += 17;
    const tacticLines = wrap(s.tactic, 34);
    const boxH = tacticLines.length * 17 + 12;
    context.fillStyle = '#1d2331';
    context.fillRect(x + 8, cy - 4, w - 16, boxH);
    context.strokeStyle = '#3a4a6b';
    context.strokeRect(x + 8.5, cy - 3.5, w - 17, boxH - 1);
    for (const line of tacticLines) {
      text(line, x + 14, cy, 13, '#d8e2f2', 'left');
      cy += 17;
    }
    cy += 14;
    if (s.changed && s.phase === 'return') {
      text('*** THE PASS HAS CHANGED ***', x + 12, cy, 13, PALETTE.banner, 'left', true);
      cy += 20;
      for (const line of wrap('Rockslide sealed the old way. A goat trail opened. Fog is in.', 34)) {
        text(line, x + 12, cy, 12, PALETTE.banner, 'left');
        cy += 16;
      }
    }
    // Credits line, always on screen.
    text('All art: original ASCII by the author.', x + 12, y + 544 - 24, 11, PALETTE.muted, 'left');
  }

  function drawLog(world) {
    const s = world.state;
    const x = MAP.x - 4;
    const y = MAP.y + MAP.rows * MAP.cell + 12;
    const w = MAP.cols * MAP.cell + 8;
    panel(x, y, w, 128, 'FIELD NOTES');
    let cy = y + 26;
    const lines = s.log.slice(-5);
    for (const line of lines) {
      for (const part of wrap(line, 96)) {
        text(part, x + 12, cy, 13, PALETTE.text, 'left');
        cy += 17;
        if (cy > y + 122) break;
      }
      if (cy > y + 122) break;
    }
    text('Move: arrows / WASD (QEZC diagonals)   g: take / use altar   t: throw stone   h: herb   .: wait   i: pack   ?: help   r: new seed', x + 12, y + 128 + 8, 12, PALETTE.muted, 'left');
  }

  function drawHeader(world) {
    text('WHEN THE MOUNTAIN CALLS', 16, 12, 26, PALETTE.title, 'left', true);
    text('an ASCII roguelike — nine regions, one @, one quest per seed', 430, 20, 14, PALETTE.muted, 'left');
    if (world.state.changed && world.state.phase === 'return') {
      text('*** THE PASS HAS CHANGED ***', 980, 16, 16, PALETTE.banner, 'left', true);
    }
  }

  function drawOverlayPanel(title, lines, prompt, accent) {
    const w = 860;
    const wrapped = [];
    for (const line of lines) {
      if (line === '') wrapped.push('');
      else wrapped.push(...wrap(line, 78));
    }
    const h = 130 + wrapped.length * 26;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    context.fillStyle = 'rgba(10, 12, 18, 0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panelBg;
    context.fillRect(x, y, w, h);
    context.strokeStyle = accent || PALETTE.panelLine;
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, w - 2, h - 2);
    text(title, FIELD.width / 2, y + 34, 34, accent || PALETTE.text, 'center', true);
    let cy = y + 96;
    for (const line of wrapped) {
      text(line, FIELD.width / 2, cy, 17, PALETTE.text, 'center');
      cy += 26;
    }
    text(prompt, FIELD.width / 2, y + h - 40, 16, PALETTE.bright, 'center');
  }

  function drawTitle(world) {
    drawMap(world);
    const s = world.state;
    const lines = [
      'Nine regions. One adventurer (@). One quest per seed.',
      `${s.quest.verb} — ${s.quest.goal}.`,
      s.clue,
      '',
      'Move: arrows / WASD    g: take    t: throw stone    h: herb    .: wait    ?: help',
      'Gear opens the way: Rope crosses the chasm, Lantern lights the cave,',
      'Warm Coat endures the storm, Axe chops the fallen logs.',
      'The pass changes behind you. Death ends the run.',
      'All art: original ASCII by the author.',
    ];
    drawOverlayPanel('WHEN THE MOUNTAIN CALLS', lines, 'Press Enter or click to begin  ·  seed ' + s.seed, PALETTE.title);
  }

  function drawOver(world) {
    drawMap(world);
    const s = world.state;
    const won = s.phase === 'won';
    const lines = won
      ? [
          `Quest complete: ${s.quest.verb}.`,
          `You crossed all nine regions and came home in ${s.turn} turns.`,
          `Seed ${s.seed} · Region ${s.region} of 9 · HP ${Math.max(0, s.player.hp)}/${s.player.maxHp}`,
          '',
          'The mountain lets you go — this time.',
        ]
      : [
          `You died: ${s.deathCause}.`,
          `Quest ${s.questDone ? 'was complete, but you never made it home' : 'failed — ' + s.quest.verb.toLowerCase() + ' unfinished'}.`,
          `Seed ${s.seed} · Region ${s.region} of 9 (${REGIONS[s.region - 1].name}) · Turn ${s.turn}`,
          `Gear carried: ${s.gear.length === 0 ? 'none' : s.gear.join(', ')}`,
          '',
          'Death ends the run. The mountain keeps its dead.',
        ];
    drawOverlayPanel(won ? 'THE MOUNTAIN LETS YOU GO' : 'THE RUN ENDS', lines, 'Press R for a new seed', won ? PALETTE.heal : PALETTE.hp);
  }

  function drawHelp(world) {
    const lines = [
      'Arrows / WASD move (Q E Z C for diagonals). Bump an enemy to attack it.',
      'g — take gear, gather, or use the shrine altar.   t — throw a stone (lures a foe).',
      'h — use a healing herb.   . — wait a turn.   i — pack.   r — new seed.',
      '',
      'TACTICS: corridors are a defender\u2019s friend — your blows +2, their bites halved.',
      'Open ground favours the beast: throw a stone (t) to lure it in, or wait (.) for it.',
      'In the dark cave without a Lantern, half your swings miss.',
      'Snowstorms (regions 6 & 9) bite 1 HP every other turn without a Warm Coat.',
      '',
      'Finish the quest, then walk home to region 1 — the pass will have changed.',
    ];
    drawOverlayPanel('HOW TO PLAY', lines, 'Press ? or Esc to close', PALETTE.bright);
  }

  function drawPack(world) {
    const s = world.state;
    const lines = [''];
    for (const g of GEAR) {
      lines.push(s.gear.includes(g.id) ? `✓ ${g.name} (${g.ch}) — ${g.note}` : `· ${g.name} (${g.ch}) — not yet found: ${g.note}`);
    }
    lines.push('');
    lines.push(`Stones: ${s.stones} — press t to throw one and lure a foe toward you.`);
    lines.push(`Herbs: ${s.herbs} — press h to recover 6 HP.`);
    drawOverlayPanel('YOUR PACK', lines, 'Press i or Esc to close', PALETTE.bright);
  }

  /** Paint one frame. ui: {help:boolean, pack:boolean}. */
  function draw(world, screen, ui) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawHeader(world);
    if (screen === SCREEN_TITLE) {
      drawTitle(world);
      return;
    }
    drawMap(world);
    drawSide(world);
    drawLog(world);
    if (screen === SCREEN_OVER) drawOver(world);
    else if (ui && ui.help) drawHelp(world);
    else if (ui && ui.pack) drawPack(world);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
