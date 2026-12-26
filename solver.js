// Beginner-method solver on a 54-sticker model. Each sticker slot is a (position, normal) pair
// in the same coordinates as the 3D view: x = right, y = up, z = front. Colors are face letters
// (U yellow, D white, F green, B blue, R orange, L red).

const MOVES = { R:['x',1,-1], L:['x',-1,1], U:['y',1,-1], D:['y',-1,1], F:['z',1,-1], B:['z',-1,1], y:['y',null,-1] };
const AX = { x:0, y:1, z:2 };
const FACES = { R:[1,0,0], L:[-1,0,0], U:[0,1,0], D:[0,-1,0], F:[0,0,1], B:[0,0,-1] };
export const NAMES = { U:'yellow', D:'white', F:'green', B:'blue', R:'orange', L:'red' };

export const SLOTS = [];
const SLOT_OF = new Map(), SLOTS_AT = new Map();
for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
  for (const [f, n] of Object.entries(FACES)) {
    if (n[0] * x + n[1] * y + n[2] * z !== 1) continue;
    const i = SLOTS.length, p = [x, y, z];
    SLOTS.push({ p, n, home: f });
    SLOT_OF.set(p + '|' + n, i);
    SLOTS_AT.set('' + p, [...(SLOTS_AT.get('' + p) || []), i]);
  }
}
export const slotIndex = (p, n) => SLOT_OF.get(p + '|' + n);
export const SOLVED = SLOTS.map(s => s.home);

// net cells per face, read left-to-right, top-to-bottom, as seen looking straight at that face.
// U is seen with the back edge on top, D with the front edge on top.
const FRAMES = {
  U: [[1,0,0], [0,0,-1]], L: [[0,0,1], [0,1,0]], F: [[1,0,0], [0,1,0]],
  R: [[0,0,-1], [0,1,0]], B: [[-1,0,0], [0,1,0]], D: [[1,0,0], [0,0,1]],
};
export const NET = Object.fromEntries(Object.entries(FRAMES).map(([f, [r, u]]) => {
  const n = FACES[f], cells = [];
  for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
    cells.push(slotIndex(n.map((v, k) => v + r[k] * (col - 1) + u[k] * (1 - row)), n));
  }
  return [f, cells];
}));

const rot90 = ([x, y, z], a) => a === 0 ? [x, -z, y] : a === 1 ? [z, y, -x] : [-y, x, z];
const TABLE = {};
for (const f of Object.keys(MOVES)) for (const [sfx, q0] of [['', 1], ["'", -1], ['2', 2]]) {
  const [axis, layer, dir] = MOVES[f], a = AX[axis], q = ((dir * q0) % 4 + 4) % 4;
  TABLE[f + sfx] = SLOTS.map(({ p, n }, i) => {
    if (layer !== null && p[a] !== layer) return i;
    for (let k = 0; k < q; k++) { p = rot90(p, a); n = rot90(n, a); }
    return slotIndex(p, n);
  });
}
export function move(state, m) {
  const t = TABLE[m], out = Array(54);
  state.forEach((c, i) => out[t[i]] = c);
  return out;
}
const FACE_TURNS = [...'UDLRFB'].flatMap(f => [f, f + "'", f + '2']);

const eq = (a, b) => a && a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
const at = p => SLOTS_AT.get('' + p);
const sameSet = (a, b) => a.length === b.length && a.every(c => b.includes(c));
const PIECES = [...SLOTS_AT.keys()].map(k => k.split(',').map(Number)).filter(p => at(p).length > 1);
const D_CORNERS = [[1,-1,1], [1,-1,-1], [-1,-1,-1], [-1,-1,1]];
const MID = [[1,0,1], [1,0,-1], [-1,0,-1], [-1,0,1]];
const U_EDGES = [[0,1,1], [1,1,0], [0,1,-1], [-1,1,0]];
const U_CORNERS = [[1,1,1], [1,1,-1], [-1,1,-1], [-1,1,1]];
const UP = [0, 1, 0];
const pieceName = cols => [...cols].sort((a, b) => 'DUFRBL'.indexOf(a) - 'DUFRBL'.indexOf(b)).map(c => NAMES[c]).join('-');

const RIGHT = "U R U' R' U' F' U F", LEFT = "U' L' U L U F U' F'";
const LINE = "F R U R' U' F'", ELL = "F U R U' R' F'";
const SUNE = "R U R' U R U2 R' U", CYCLE = "U R U' L' U R' U' L";

export function validate(f) {
  if (f.some(c => !NAMES[c])) return 'Some stickers are still blank. Fill in every square.';
  const counts = Object.keys(NAMES).map(c => [c, f.filter(x => x === c).length]).filter(([, n]) => n !== 9);
  if (counts.length) return 'Each color should appear exactly 9 times. Right now: ' + counts.map(([c, n]) => `${n} ${NAMES[c]}`).join(', ') + '.';
  const want = PIECES.map(p => at(p).map(i => SOLVED[i]).sort().join(''));
  const have = PIECES.map(p => at(p).map(i => f[i]).sort().join(''));
  const bad = have.filter(h => !want.includes(h) || have.filter(x => x === h).length > 1);
  if (bad.length) return `Some pieces don't exist on a real cube (like ${pieceName([...bad[0]])}). Double-check the stickers around those colors.`;
  return null;
}

const STUCK = "This cube can't be solved as entered. Usually one piece is flipped or twisted, or two stickers are swapped. Double-check each face.";

// moves on only the tracked sticker slots; small enough to search the whole space
function search(start, goal) {
  const gk = '' + goal, seen = new Map([['' + start, null]]);
  let frontier = [start];
  const path = k => { const out = []; for (let e = seen.get(k); e; e = seen.get(e[0])) out.unshift(e[1]); return out; };
  if ('' + start === gk) return [];
  for (let d = 0; d < 9; d++) {
    const next = [];
    for (const st of frontier) for (const m of FACE_TURNS) {
      const ns = st.map(i => TABLE[m][i]), k = '' + ns;
      if (seen.has(k)) continue;
      seen.set(k, ['' + st, m]);
      if (k === gk) return path(k);
      next.push(ns);
    }
    frontier = next;
  }
  throw new Error(STUCK);
}

function simplify(moves, notes) {
  const om = [], on = [], q = { '': 1, '2': 2, "'": 3 };
  moves.forEach((m, k) => {
    const last = om[om.length - 1];
    if (!last || last[0] !== m[0]) { om.push(m); on.push(notes[k]); return; }
    const sum = (q[last.slice(1)] + q[m.slice(1)]) % 4;
    om.pop();
    const note = on.pop();
    if (sum) { om.push(m[0] + ['', '', '2', "'"][sum]); on.push(note); }
  });
  return [om, on];
}

export function solve(input) {
  const err = validate(input);
  if (err) throw new Error(err);
  let s = [...input], step;
  const steps = [];
  const center = n => s[slotIndex(n, n)];
  const facing = (p, n, st = s) => st[slotIndex(p, n)];
  const colorsAt = p => at(p).map(i => s[i]);
  const find = cols => PIECES.find(p => sameSet(colorsAt(p), cols));
  const solvedAt = p => at(p).every(i => s[i] === center(SLOTS[i].n));
  const placed = p => sameSet(colorsAt(p), at(p).map(i => center(SLOTS[i].n)));
  const begin = title => steps.push(step = { title, moves: [], notes: [] });
  const apply = (alg, note) => alg.split(' ').forEach(m => { s = move(s, m); step.moves.push(m); step.notes.push(note); });
  const until = (cond, m, note) => {
    for (let k = 0; k < 4 && !cond(); k++) apply(m, note);
    if (!cond()) throw new Error(STUCK);
  };

  begin('White cross');
  for (let left = ['F', 'R', 'B', 'L']; left.length;) {
    const done = ['F', 'R', 'B', 'L'].filter(c => !left.includes(c));
    const whiteSlot = c => at(find(['D', c])).find(i => s[i] === 'D');
    const goalSlot = c => {
      const n = Object.values(FACES).find(n => n[1] === 0 && center(n) === c);
      return slotIndex([n[0], -1, n[2]], [0, -1, 0]);
    };
    const plans = left.map(c => [c, search([...done, c].map(whiteSlot), [...done, c].map(goalSlot))]);
    const [c, path] = plans.reduce((a, b) => b[1].length < a[1].length ? b : a);
    if (path.length) apply(path.join(' '), `Bring the white-${NAMES[c]} edge down next to the ${NAMES[c]} center, white facing down`);
    left = left.filter(x => x !== c);
  }

  begin('White corners');
  for (let guard = 0; guard < 20 && !D_CORNERS.every(solvedAt); guard++) {
    const top = U_CORNERS.map(colorsAt).find(c => c.includes('D'));
    const cols = top || colorsAt(D_CORNERS.find(p => !solvedAt(p)));
    const name = pieceName(cols);
    if (!top) {
      until(() => eq(find(cols), [1, -1, 1]), 'y', `The ${name} corner is stuck in the bottom: turn the whole cube so it's front-right`);
      apply("R U R' U'", `Pop the ${name} corner up into the top layer`);
      continue;
    }
    const home = () => D_CORNERS.find(p => sameSet(cols, at(p).map(i => center(SLOTS[i].n))));
    until(() => eq(home(), [1, -1, 1]), 'y', `Turn the whole cube so the ${name} corner's slot is at the front-right`);
    until(() => eq(find(cols), [1, 1, 1]), 'U', `Turn the top so the ${name} corner sits right above its slot`);
    for (let k = 0; k < 6 && !solvedAt([1, -1, 1]); k++) apply("R U R' U'", `Repeat R U R' U' until the ${name} corner drops in`);
  }

  begin('Middle layer');
  for (let guard = 0; guard < 20 && !MID.every(solvedAt); guard++) {
    const p = U_EDGES.find(p => !colorsAt(p).includes('U'));
    if (!p) {
      const cols = colorsAt(MID.find(p => !solvedAt(p)));
      until(() => eq(find(cols), [1, 0, 1]), 'y', `The ${pieceName(cols)} edge is stuck in the middle: turn the whole cube so it's front-right`);
      apply(RIGHT, 'Pop it out to the top with the right algorithm');
      continue;
    }
    const cols = colorsAt(p), name = pieceName(cols);
    const side = facing(p, [p[0], 0, p[2]]), top = facing(p, UP);
    until(() => center([0, 0, 1]) === side, 'y', `Turn the whole cube so the ${NAMES[side]} center faces you`);
    until(() => eq(find(cols), [0, 1, 1]), 'U', `Turn the top so the ${name} edge sits above the ${NAMES[side]} center (an upside-down T)`);
    if (top === center([1, 0, 0])) apply(RIGHT, `Its top color (${NAMES[top]}) matches the right center: right algorithm`);
    else apply(LEFT, `Its top color (${NAMES[top]}) matches the left center: left algorithm`);
  }

  begin('Yellow cross');
  const upEdges = () => U_EDGES.filter(p => facing(p, UP) === 'U');
  const hasUp = q => upEdges().some(p => eq(p, q));
  for (let guard = 0; guard < 8; guard++) {
    const e = upEdges();
    if (e.length === 4) break;
    if (e.length === 0) { apply(LINE, 'Only a yellow dot: do the line algorithm once to get an L'); continue; }
    if (e.length !== 2) throw new Error(STUCK);
    if (e[0][0] === -e[1][0] && e[0][2] === -e[1][2]) {
      until(() => hasUp([1, 1, 0]) && hasUp([-1, 1, 0]), 'U', 'Turn the top so the yellow line runs left-right');
      apply(LINE, 'Yellow line: line algorithm');
    } else {
      until(() => hasUp([0, 1, -1]) && hasUp([-1, 1, 0]), 'U', 'Turn the top so the yellow L is at the back-left');
      apply(ELL, 'Yellow L: L algorithm');
    }
  }
  if (upEdges().length !== 4) throw new Error(STUCK);

  begin('Yellow edges');
  const matches = (p, st = s) => facing(p, [p[0], 0, p[2]], st) === st[slotIndex([p[0], 0, p[2]], [p[0], 0, p[2]])];
  for (let guard = 0; guard < 12; guard++) {
    let best = -1, bestK = 0;
    for (let k = 0, t = s; k < 4; k++, t = move(t, 'U')) {
      const n = U_EDGES.filter(p => matches(p, t)).length;
      if (n > best) { best = n; bestK = k; }
    }
    for (let k = 0; k < bestK; k++) apply('U', 'Turn the top until as many edges as possible match their centers');
    if (best === 4) break;
    const m = U_EDGES.filter(p => matches(p));
    if (m.length === 2 && !(m[0][0] === -m[1][0] && m[0][2] === -m[1][2])) {
      until(() => matches([0, 1, -1]) && matches([1, 1, 0]), 'y', 'Turn the whole cube so the two matching edges are at the back and right');
      apply(SUNE, 'Swap the front and left edges');
    } else apply(SUNE, 'No neighboring pair matches: do the algorithm once, then look again');
  }
  if (!U_EDGES.every(p => matches(p))) throw new Error(STUCK);

  begin('Place yellow corners');
  for (let guard = 0; guard < 8 && !U_CORNERS.every(placed); guard++) {
    if (!U_CORNERS.some(placed)) { apply(CYCLE, 'No corner is in its spot yet: do the algorithm once, then look again'); continue; }
    until(() => placed([1, 1, 1]), 'y', 'Turn the whole cube so a corner that is in its right spot is at the front-right');
    apply(CYCLE, 'Cycle the other three corners');
  }
  if (!U_CORNERS.every(placed)) throw new Error(STUCK);

  begin('Twist yellow corners');
  for (let n = 0; n < 4; n++) {
    for (let k = 0; k < 6 && facing([1, 1, 1], UP) !== 'U'; k++) {
      apply("R' D' R D", "Repeat R' D' R D until this corner's yellow faces up. The bottom gets messy; keep going");
    }
    apply('U', 'Turn only the top to bring the next corner to the front-right');
  }
  until(() => PIECES.every(solvedAt), 'U', 'Turn the top to finish');
  until(() => center([0, 0, 1]) === 'F', 'y', 'Turn the whole cube so green faces you again');

  for (const st of steps) [st.moves, st.notes] = simplify(st.moves, st.notes);
  return steps;
}
