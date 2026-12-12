// Boot and the one loop: input is polled every frame, one queued action is one
// turn, and the renderer paints what is there. The game moves between three
// screens: title, play and over (won or dead). Help (?) and pack (i) are
// overlays on the play screen.
//
// ?seed=N fixes the pass. ?shot=start|play|return|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
let seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');

function buildWorld(nextSeed) {
  seed = nextSeed;
  return createWorld(createRandom(seed), seed);
}

let world = buildWorld(seed);
const renderer = createRenderer(canvas);

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput();
  let screen = SCREEN_TITLE;
  const ui = { help: false, pack: false };

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world = buildWorld(seed);
    ui.help = false;
    ui.pack = false;
    screen = SCREEN_PLAY;
    announce(`Playing. Seed ${seed}. ${world.state.quest.verb}.`);
  }

  function newSeed() {
    world = buildWorld(Math.floor(Math.random() * 4294967296));
    ui.help = false;
    ui.pack = false;
    screen = SCREEN_PLAY;
    announce(`New seed ${seed}. ${world.state.quest.verb}.`);
  }

  function applyAction(action) {
    if (action.type === 'help') {
      if (screen === SCREEN_PLAY) {
        ui.help = !ui.help;
        ui.pack = false;
      }
      return;
    }
    if (action.type === 'pack') {
      if (screen === SCREEN_PLAY) {
        ui.pack = !ui.pack;
        ui.help = false;
      }
      return;
    }
    if (action.type === 'escape') {
      ui.help = false;
      ui.pack = false;
      return;
    }
    if (action.type === 'newSeed') {
      if (screen === SCREEN_PLAY || screen === SCREEN_OVER) newSeed();
      return;
    }
    if (action.type === 'confirm') {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      return;
    }
    if (screen !== SCREEN_PLAY || ui.help || ui.pack) return;
    if (action.type === 'move' || action.type === 'wait' || action.type === 'throw' || action.type === 'herb' || action.type === 'get') {
      world.step(action);
      if (world.state.phase === 'dead') {
        screen = SCREEN_OVER;
        announce(`The run ends. ${world.state.deathCause}.`);
      } else if (world.state.phase === 'won') {
        screen = SCREEN_OVER;
        announce('You made it home. The mountain lets you go.');
      }
    }
  }

  function frame() {
    requestAnimationFrame(frame);
    for (const action of input.takeActions()) applyAction(action);
    renderer.draw(world, screen, ui);
  }

  announce('When the Mountain Calls. Press Enter or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
