import assert from 'node:assert';
import { solve, move, SOLVED, validate, NET, slotIndex } from './solver.js';

const faces = [...'UDLRFB'], mods = ['', "'", '2'];
let total = 0;
for (let n = 0; n < 500; n++) {
  let s = [...SOLVED];
  for (let k = 0; k < 25; k++) s = move(s, faces[Math.floor(Math.random() * 6)] + mods[Math.floor(Math.random() * 3)]);
  const moves = solve(s).flatMap(st => st.moves);
  total += moves.length;
  for (const m of moves) s = move(s, m);
  assert.deepStrictEqual(s, SOLVED, 'scramble ' + n + ' not solved');
}
assert.strictEqual(Object.values(NET).flat().length, 54);
assert.strictEqual(new Set(Object.values(NET).flat()).size, 54);
assert.strictEqual(NET.U[7], slotIndex([0, 1, 1], [0, 1, 0]), 'U net bottom-middle touches the front');
const twisted = [...SOLVED]; [twisted[slotIndex([1,1,1],[0,1,0])], twisted[slotIndex([1,1,1],[1,0,0])], twisted[slotIndex([1,1,1],[0,0,1])]] = ['R', 'F', 'U'];
assert.strictEqual(validate(twisted), null);
assert.throws(() => solve(twisted), /can't be solved/);
assert.ok(validate(SOLVED.map((c, i) => i ? c : 'D')));
console.log('solver ok, avg moves', Math.round(total / 500));
