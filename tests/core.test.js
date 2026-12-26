import test from "node:test";
import assert from "node:assert/strict";
import {
  blank,
  forward,
  model,
  prepare,
  corpus,
  train,
  load,
  predict,
  generate,
} from "../src/transformer.js";
test("central difference gradient check for every tensor", () => {
  const w = model(10),
    g = blank(w),
    ids = [1, 2, 1, 5, 8];
  forward(w, ids, 4, g);
  for (const k in w) {
    const peak = Math.max(...g[k].map(Math.abs));
    assert(peak > 0);
    for (let i = 0; i < w[k].length; i += 3) {
      const a = w[k][i],
        eps = 1e-5;
      w[k][i] = a + eps;
      const hi = forward(w, ids, 4).loss;
      w[k][i] = a - eps;
      const lo = forward(w, ids, 4).loss;
      w[k][i] = a;
      assert(Math.abs((hi - lo) / (2 * eps) - g[k][i]) < 1e-6, k + i);
    }
  }
});
for (const en of [false, true])
  test("train and reload " + en, () => {
    const data = prepare(corpus(en)),
      pack = train(data, 300, 0.016);
    const w = load(JSON.parse(JSON.stringify(pack)));
    const row = pack.history.find((x) => x.step === pack.epoch);
    console.log({
      en,
      baseline: pack.baseline,
      initial: pack.history[0].valid,
      ...row,
      example: generate(w, pack.vocab, en ? "the red" : "mavi", 0.75),
    });
    assert(row.valid < pack.history[0].valid);
    const out = predict(w, pack.vocab, "test", 1);
    for (const a of [out.p, out.attention])
      assert(Math.abs(a.reduce((a, b) => a + b) - 1) < 1e-9);
    pack.weights.K[0] = NaN;
    assert.throws(() => load(pack));
  });
test("hold out unknown vocabulary and enforce limits", () => {
  const data = prepare("x\ny\nz\nw\nv");
  assert.equal(data.valid[0].y, 1);
  assert.throws(() => prepare("x"));
});
