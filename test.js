import assert from "node:assert/strict";
import { base, plan, stats, saw } from "./src/model.js";
import { PROCESSOS } from "./src/lib/processos.js";
assert.deepEqual(saw([100, 120, 2, 1, 5]), {
  d: 12,
  min: 12,
  q: 60,
  max: 72,
  pp: 36,
  order: 3,
});
let m = plan(base[0]);
assert.deepEqual(
  [m.raw, m.forecast, m.error, m.need, m.gap, m.cash],
  [357, 357, -44, 514, 55, 57568],
);
assert.equal(plan(base[0], 10).forecast, 393);
for (const r of base)
  for (let a = -20; a <= 30; a += 5) {
    let z = plan(r, a);
    assert(z.need >= z.gap && z.gap >= 0);
    assert(z.need + z.stock >= (z.forecast * (z.lt + 9)) / 7);
    assert.equal(z.excess, Math.max(0, z.stock - z.forecast * 2));
  }
let s = stats(base.map((r) => plan(r)));
assert.equal(
  s.total,
  388 + 150 + 232 + 250 + 190 + 84 + 261 + 120 + 168 + 150 + 174 + 84,
);
assert.equal(s.fill, (1 - 41 / s.total) * 100);
assert(Math.abs(s.rupture - 100 / 3) < 1e-10);
for (const p of PROCESSOS)
  for (const [a, b] of p.edges)
    assert([a, b].every((k) => p.nodes.some((n) => n[0] === k)));
console.log(s);
