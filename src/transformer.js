// A single causal attention block. Only the final row is needed for next-token loss.
export const D = 16,
  C = 5;
export function random(seed) {
  let x = seed >>> 0;
  return () => {
    x = (Math.imul(1664525, x) + 1013904223) >>> 0;
    return x / 4294967296;
  };
}
export function words(s) {
  return (
    s
      .normalize("NFC")
      .toLowerCase()
      .match(/[\p{L}\p{M}\p{N}]+|[.,!?]/gu) || []
  );
}
export function corpus(en) {
  const who = en
    ? [
        "the red boat",
        "the green boat",
        "the small ferry",
        "the fast ferry",
        "the blue boat",
      ]
    : [
        "kırmızı tekne",
        "yeşil tekne",
        "küçük vapur",
        "hızlı vapur",
        "mavi tekne",
      ];
  const where = en
    ? ["the port", "the island", "the bay", "the coast", "the harbor"]
    : ["limana", "adaya", "koya", "sahile", "iskeleye"];
  const when = en
    ? ["at dawn", "at sunset", "at night", "at noon"]
    : ["sabah", "akşam", "gece", "öğlen"];
  return when
    .flatMap((time, i) =>
      who.flatMap((boat, j) =>
        where.map((dest, k) => {
          const action = en
            ? ["sails to", "returns to"]
            : ["gidiyor", "dönüyor"];
          const verb = action[(i + j + k) % 2];
          return (
            (en ? [boat, verb, dest, time] : [boat, time, dest, verb]).join(
              " ",
            ) + "."
          );
        }),
      ),
    )
    .join("\n");
}
export function prepare(raw, seed = 7) {
  if (raw.length > 40000) throw Error("size");
  const lines = raw
    .split(/\r?\n/)
    .map(words)
    .filter((x) => x.length);
  if (lines.some((row) => row.some((x) => x.length >= 1024)))
    throw Error("size");
  if (lines.length < 5 || lines.length > 500) throw Error("lines");
  const rng = random(seed);
  for (let i = lines.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [lines[i], lines[j]] = [lines[j], lines[i]];
  }
  const cut = Math.floor(lines.length * 0.8);
  const counts = new Map();
  for (const w of lines.slice(0, cut).flat())
    counts.set(w, (counts.get(w) || 0) + 1);
  const vocab = [
    "<pad>",
    "<unk>",
    "<end>",
    ...Array.from(counts.keys())
      .sort((a, b) => counts.get(b) - counts.get(a))
      .slice(0, 125),
  ];
  const train = [],
    valid = [];
  lines.forEach((line, i) => {
    const ctx = Array(C).fill(0);
    for (const word of [...line, "<end>"]) {
      const y = Math.max(1, vocab.indexOf(word));
      (i < cut ? train : valid).push({ ids: ctx.slice(), y });
      ctx.shift();
      ctx.push(y);
    }
  });
  if (train.length + valid.length > 6000) throw Error("size");
  return { train, valid, vocab };
}
const zeros = (n) => new Float64Array(n);
const dot = (a, b) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
};
function softmax(logits) {
  const mx = Math.max(...logits),
    p = logits.map((z) => Math.exp(z - mx));
  const total = p.reduce((a, b) => a + b);
  return p.map((x) => x / total);
}
function linear(row, W) {
  const out = zeros(W.length / D);
  for (let i = 0; i < out.length; i++)
    for (let j = 0; j < D; j++) out[i] += W[i * D + j] * row[j];
  return out;
}
function back(x, W, g, dy) {
  const dx = zeros(D);
  for (let i = 0; i < dy.length; i++)
    for (let j = 0; j < D; j++) {
      g[i * D + j] += dy[i] * x[j];
      dx[j] += dy[i] * W[i * D + j];
    }
  return dx;
}
const add = (x, y) => x.map((v, i) => v + y[i]);
export function model(n, seed = 7) {
  const rng = random(seed);
  const matrix = (k) =>
    zeros(k * D).map(() => (rng() - 0.5) * Math.sqrt(12 / D));
  return {
    E: matrix(n),
    P: matrix(C),
    Q: matrix(D),
    K: matrix(D),
    V: matrix(D),
    F: matrix(D),
    O: matrix(n),
  };
}
export const blank = (w) =>
  Object.fromEntries(Object.entries(w).map(([k, a]) => [k, zeros(a.length)]));
export function forward(w, ids, y = 0, g = null, temp = 1) {
  const x = ids.map((id, i) =>
    add(w.E.subarray(id * D, id * D + D), w.P.subarray(i * D, i * D + D)),
  );
  const query = linear(x[C - 1], w.Q);
  const keys = x.map((r) => linear(r, w.K)),
    values = x.map((r) => linear(r, w.V));
  const attention = softmax(keys.map((k) => dot(query, k) / Math.sqrt(D)));
  const context = zeros(D);
  for (let i = 0; i < C; i++)
    for (let j = 0; j < D; j++) context[j] += attention[i] * values[i][j];
  const h = add(context, x[C - 1]),
    f = linear(h, w.F).map(Math.tanh),
    z = add(h, f);
  const p = softmax(linear(z, w.O).map((v) => v / temp));
  const loss = -Math.log(Math.max(p[y], 1e-30));
  if (g) {
    const dy = p.slice();
    dy[y] -= 1;
    const dz = back(
      z,
      w.O,
      g.O,
      dy.map((v) => v / temp),
    );
    const dh = add(
      dz,
      back(
        h,
        w.F,
        g.F,
        dz.map((v, j) => v * (1 - f[j] * f[j])),
      ),
    );
    const dq = zeros(D);
    const dx = values.map((v, i) => {
      const da =
        (attention[i] * (dot(dh, v) - dot(dh, context))) / Math.sqrt(D);
      for (let j = 0; j < D; j++) dq[j] += da * keys[i][j];
      return add(
        back(
          x[i],
          w.V,
          g.V,
          dh.map((u) => u * attention[i]),
        ),
        back(
          x[i],
          w.K,
          g.K,
          query.map((u) => u * da),
        ),
      );
    });
    dx[C - 1] = add(dx[C - 1], add(dh, back(x[C - 1], w.Q, g.Q, dq)));
    for (let i = 0; i < C; i++)
      for (let j = 0; j < D; j++) {
        g.E[ids[i] * D + j] += dx[i][j];
        g.P[i * D + j] += dx[i][j];
      }
  }
  return { loss, p, attention };
}
export function measure(w, rows) {
  let loss = 0,
    hits = 0;
  for (const { ids, y } of rows) {
    const out = forward(w, ids, y);
    loss += out.loss;
    hits += Number(out.p.indexOf(Math.max(...out.p)) === y);
  }
  return { loss: loss / rows.length, hits: hits / rows.length };
}
export function baseline(data) {
  const n = data.vocab.length;
  const pairs = Array.from({ length: n }, () => Array(n).fill(1));
  for (const r of data.train) pairs[r.ids.at(-1)][r.y]++;
  return (
    data.valid.reduce((s, r) => {
      const row = pairs[r.ids.at(-1)];
      return s - Math.log(row[r.y] / row.reduce((a, b) => a + b));
    }, 0) / data.valid.length
  );
}
export function train(data, steps, lr, progress = () => {}) {
  const rng = random(42),
    w = model(data.vocab.length);
  const m = blank(w),
    v = blank(w),
    g = blank(w),
    batch = 12;
  const history = [];
  let best = Infinity,
    weights,
    epoch;
  for (let t = 0; t <= steps; t++) {
    if (t) {
      for (const arr of Object.values(g)) arr.fill(0);
      for (let b = 0; b < batch; b++) {
        const row = data.train[Math.floor(rng() * data.train.length)];
        forward(w, row.ids, row.y, g);
      }
      const rate = (lr * Math.sqrt(1 - 0.999 ** t)) / (1 - 0.9 ** t);
      for (const key in w)
        for (let i = 0; i < w[key].length; i++) {
          const d = Math.max(-1, Math.min(1, g[key][i] / batch));
          m[key][i] = 0.9 * m[key][i] + 0.1 * d;
          v[key][i] = 0.999 * v[key][i] + 0.001 * d * d;
          w[key][i] -= (rate * m[key][i]) / (Math.sqrt(v[key][i]) + 1e-8);
        }
    }
    if (t % 10 === 0 || t === steps) {
      const a = measure(w, data.train.slice(0, 128)),
        b = measure(w, data.valid);
      history.push({ step: t, train: a.loss, valid: b.loss, hits: b.hits });
      if (b.loss < best) {
        best = b.loss;
        weights = structuredClone(w);
        epoch = t;
      }
      progress(history);
    }
  }
  return {
    version: 1,
    vocab: data.vocab,
    weights: Object.fromEntries(
      Object.entries(weights).map(([k, a]) => [k, Array.from(a)]),
    ),
    history,
    epoch,
    baseline: baseline(data),
    trainN: data.train.length,
    validN: data.valid.length,
  };
}
export function load(pack) {
  const voc = pack?.vocab;
  if (
    pack?.version !== 1 ||
    !Array.isArray(voc) ||
    voc.length < 4 ||
    voc.length > 128 ||
    voc.slice(0, 3).join() !== "<pad>,<unk>,<end>" ||
    !voc.every((x) => typeof x === "string" && x.length < 1024)
  )
    throw Error("model");
  const w = model(voc.length);
  for (const k in w) {
    const a = pack.weights[k];
    if (
      !Array.isArray(a) ||
      a.length !== w[k].length ||
      !a.every((x) => Number.isFinite(x) && Math.abs(x) < 100)
    )
      throw Error("model");
    w[k].set(a);
  }
  return w;
}
export function predict(w, vocab, prompt, temp) {
  const ids = Array(C)
    .fill(0)
    .concat(words(prompt).map((x) => Math.max(1, vocab.indexOf(x))))
    .slice(-C);
  const out = forward(w, ids, 0, null, temp);
  return { ...out, ids };
}
export function generate(w, vocab, prompt, temp, seed = 11) {
  const rng = random(seed);
  let text = prompt.trim();
  for (let i = 0; i < 16; i++) {
    const { p } = predict(w, vocab, text, temp);
    let target = rng() * p.slice(2).reduce((a, b) => a + b, 0);
    let j = 2;
    while (j < p.length - 1 && target > p[j]) target -= p[j++];
    if (j === 2) break;
    text += (/^[.,!?]$/.test(vocab[j]) ? "" : " ") + vocab[j];
  }
  return text.trim();
}
