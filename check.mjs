import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: process.env.CHROME,  args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1300, height: 800 } });
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type()==='error' && errs.push(m.text()));
await p.goto('http://localhost:8765/#2'); await p.waitForFunction(() => window.cubeTest);
await p.waitForTimeout(500);
const res = await p.evaluate(async () => {
  const out = [];
  for (const L of cubeTest.LESSONS) for (const a of L.algs) {
    cubeTest.load(a.alg); await cubeTest.queue;
    const scrambled = !cubeSolved();
    document.getElementById('speed').value = 80; cubeTest.play(); await cubeTest.queue;
    out.push([a.name, scrambled || a.alg.length < 3, cubeSolved()]);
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
await b.close();
