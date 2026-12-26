import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: process.env.CHROME,  args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1300, height: 800 } });
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type()==='error' && errs.push(m.text()));
await p.goto('http://localhost:8765/#2'); await p.waitForFunction(() => window.cubeTest);
await p.waitForTimeout(500);
const res = await p.evaluate(async () => {
  const out = [];
  // each demo starts with its step undone and ends with that step (and every earlier one) done
  for (const [k, L] of cubeTest.LESSONS.entries()) for (const a of L.algs) {
    cubeTest.load(a.alg, [], cubeTest.background(k)); await cubeTest.queue;
    const before = k ? !cubeTest.goalMet(k) : !cubeSolved();
    for (const t of cubeTest.parse(a.alg)) await cubeTest.turn(t, 0);
    out.push([a.name, before, k ? cubeTest.goalMet(k) && (k === 7 || !cubeTest.goalMet(7)) : cubeSolved()]);
  }
  return out;
});
console.log(res.map(r => r.join(' | ')).join('\n'), '\nerrors:', errs);
// arrow must point the way each move turns
console.log(await p.evaluate(() => {
  const { preview, head, THREE, MOVES } = cubeTest, out = [];
  for (const f of 'UDLRFBy') for (const sfx of ['', "'"]) {
    const m = f + sfx; preview(m); head.updateWorldMatrix(true, false);
    const pos = new THREE.Vector3().setFromMatrixPosition(head.matrixWorld);
    const tip = new THREE.Vector3(0, 1, 0).transformDirection(head.matrixWorld);
    const [axis, , dir] = MOVES[f]; const ang = dir * (sfx ? -1 : 1) * 0.01;
    const ax = new THREE.Vector3(); ax[axis] = 1;
    const moved = pos.clone().applyAxisAngle(ax, ang).sub(pos).normalize();
    out.push(m + ':' + (moved.dot(tip) > 0.9 ? 'ok' : 'WRONG'));
  }
  return out.join(' ');
}));
// practice: setup has earlier steps done and this one not; its solution completes the step
console.log(await p.evaluate(async () => {
  const out = [];
  for (let k = 1; k <= 7; k++) for (let n = 0; n < 8; n++) {
    cubeTest.startPractice(k); await cubeTest.queue;
    const before = cubeTest.goalMet(k - 1) && !cubeTest.goalMet(k);
    for (const t of cubeTest.parse(cubeTest.practiceSol)) await cubeTest.turn(t, 0);
    if (!before || !cubeTest.goalMet(k)) out.push(`lesson ${k} FAIL: ${cubeTest.practiceSol}`);
  }
  return out.length ? out.join('\n') : 'practice: all ok';
}));
await b.close();
