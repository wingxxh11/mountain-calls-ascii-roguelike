// input.js — keyboard turns only: arrows/WASD move, 1/2/3 answer
// an encounter choice, R restarts the seed, N starts a new seed.

export function bindKeyboard(handlers) {
  document.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (handlers.encounterOpen() && ['1', '2', '3', '4'].includes(key)) {
      handlers.choose(key);
      return;
    }
    if (key === 'r') { handlers.restart(); return; }
    if (key === 'n') { handlers.newSeed(); return; }
    const moves = {
      arrowup: [0, -1], w: [0, -1],
      arrowdown: [0, 1], s: [0, 1],
      arrowleft: [-1, 0], a: [-1, 0],
      arrowright: [1, 0], d: [1, 0],
    };
    const m = moves[key];
    if (m) {
      event.preventDefault();
      handlers.move(m[0], m[1]);
    }
  });
}
