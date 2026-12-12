// Keyboard input for a turn-based game: every key press is one turn, queued in
// order and taken once by the loop, so a press between two frames is never lost
// and never counted twice. Arrows and WASD move; Q E Z C move diagonally.
export const ACTION_CONFIRM = 'confirm';

const MOVES = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
  KeyQ: [-1, -1], KeyE: [1, -1], KeyZ: [-1, 1], KeyC: [1, 1],
};

export function createInput() {
  const queue = [];

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (MOVES[event.code]) {
      const [dx, dy] = MOVES[event.code];
      queue.push({ type: 'move', dx, dy });
    } else if (event.code === 'Period') queue.push({ type: 'wait' });
    else if (event.code === 'KeyG') queue.push({ type: 'get' });
    else if (event.code === 'KeyT') queue.push({ type: 'throw' });
    else if (event.code === 'KeyH') queue.push({ type: 'herb' });
    else if (event.code === 'KeyI') queue.push({ type: 'pack' });
    else if (event.code === 'KeyR') queue.push({ type: 'newSeed' });
    else if (event.code === 'Slash' && event.key === '?') queue.push({ type: 'help' });
    else if (event.code === 'Escape') queue.push({ type: 'escape' });
    else if (event.code === 'Enter' || event.code === 'Space') queue.push({ type: ACTION_CONFIRM });
    else return;
    event.preventDefault();
  });
  // A click is a confirm on the title and outcome screens.
  window.addEventListener('pointerdown', () => {
    queue.push({ type: ACTION_CONFIRM });
  });

  return {
    /** All actions queued since the last call, in order. */
    takeActions() {
      return queue.splice(0, queue.length);
    },
  };
}
