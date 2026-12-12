// Every tuning number, name and colour in one place. The playfield is a fixed
// 1280x800 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size. All art is original ASCII drawn by this code.

export const FIELD = { width: 1280, height: 800 };

// The map grid: 56 columns by 34 rows, drawn in the left-hand pane.
export const MAP = { cols: 56, rows: 34, cell: 16, x: 16, y: 56 };
// The right-hand panel: seed, quest, clue, gear, tactics, log, controls.
export const PANEL = { x: 928, width: 336, y: 56 };

export const PLAYER = { hp: 20, dmgMin: 3, dmgMax: 5, stones: 3, herbs: 1 };

export const ENEMY = {
  wolf: { ch: 'w', name: 'mountain wolf', hp: 8, dmgMin: 2, dmgMax: 4, color: '#d8a24a' },
  imp: { ch: 'i', name: 'stone imp', hp: 6, dmgMin: 2, dmgMax: 3, color: '#b08ae0' },
  beast: { ch: 'B', name: 'Grey Beast', hp: 30, dmgMin: 5, dmgMax: 7, color: '#ff5a4e' },
};

// Nine regions in a snake across a 3x3 grid: 1 2 3 / 6 5 4 / 7 8 9.
export const REGIONS = [
  { name: 'Pinefoot Trail', flavor: 'pines and a cold wind', dark: false, storm: false },
  { name: 'Wolf Hollow', flavor: 'howls in the dark', dark: false, storm: false },
  { name: 'Rope Bridge Chasm', flavor: 'a gap that swallows the unwary', dark: false, storm: false },
  { name: 'Lantern Cave', flavor: 'black as a closed eye', dark: true, storm: false },
  { name: 'Snowfield', flavor: 'white to the horizon', dark: false, storm: false },
  { name: 'Old Shrine', flavor: 'a curse hums in the stones', dark: false, storm: true },
  { name: 'Timberfall', flavor: 'fallen trunks block the way', dark: false, storm: false },
  { name: 'Beast Den', flavor: 'bones, and something breathing', dark: false, storm: false },
  { name: 'The Summit', flavor: 'the whole world below', dark: false, storm: true },
];

// The three quests, one per seed. target is the region number (1-9).
export const QUESTS = [
  { kind: 'relic', verb: 'Recover the Sun Relic', target: 9, goal: 'the Sun Relic on the Summit' },
  { kind: 'curse', verb: 'Break the Shrine Curse', target: 6, goal: 'the cursed altar in the Old Shrine' },
  { kind: 'beast', verb: 'Drive Out the Grey Beast', target: 8, goal: 'the Grey Beast in its Den' },
];

// Gear, in the order the pass hands it out. Each one gates a danger ahead.
export const GEAR = [
  { id: 'rope', name: 'Rope', ch: '=', color: '#e8c96a', region: 2, note: 'cross the chasm (region 3)' },
  { id: 'lantern', name: 'Lantern', ch: 'o', color: '#ffd76a', region: 3, note: 'see in the dark cave (region 4)' },
  { id: 'coat', name: 'Warm Coat', ch: 'C', color: '#7ec8e3', region: 5, note: 'endure the snowstorm (regions 6 & 9)' },
  { id: 'axe', name: 'Axe', ch: 'A', color: '#d8d8d8', region: 7, note: 'chop the fallen logs (region 8)' },
];

export const PALETTE = {
  backdrop: '#0d0f14',
  mapBg: '#12151d',
  panelBg: '#171b26',
  panelLine: '#2a3040',
  text: '#e8e4d8',
  muted: '#8b93a3',
  bright: '#ffd76a',
  hp: '#ff6b5e',
  heal: '#7ed491',
  wall: '#6b7280',
  floor: '#9aa3b2',
  water: '#4aa3c7',
  title: '#ffd76a',
  banner: '#ff9d4d',
};
