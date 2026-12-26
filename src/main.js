import "./base.css";
import "./studio.css";
import {
  $,
  en,
  t,
  notify,
  shell,
  dialog,
  num,
  esc,
  metric,
  download,
} from "./shared";
import { corpus, load, predict, generate, words } from "./transformer";
const sample = () => corpus(en);
const initial = t("mavi tekne", "the blue boat");
const title = t("Minik Transformer", "Tiny Transformer");
shell(
  title,
  "minik-transformer",
  t("Dil modeli atölyesi", "Language model lab"),
  `
<div class="hero"><div><div class="eyebrow">${t("DENEY 01   /   DİL MODELLEME", "EXPERIMENT 01   /   LANGUAGE MODELING")}</div>
<h1>${t("Bir sonraki kelime ne?", "What comes next?")}</h1>
<p>${t("Kendi metninle küçük bir dil modeli eğit. Tahminleri, öğrenme eğrisini ve modelin hangi kelimelere dikkat ettiğini incele.", "Train a small language model on your own text. Explore predictions, learning curves and attention weights.")}</p></div>
<div class="actions"><button id="guide">${t("Nasıl çalışır?", "How it works")}</button><button id="open">${t("Model aç", "Load model")}</button><input type="file" id="file" hidden accept=".json"></div></div>
<div class="layout"><div class="stack"><section class="card stack">
<div class="between"><h2>${num(1)}${t("Eğitim verisi", "Training data")}</h2><button id="sample">${t("Örnek", "Sample")}</button></div>
<label>${t("Her satıra bir örnek yaz", "One example per line")}<textarea rows="7" id="text" spellcheck="false" maxlength="40000"></textarea></label>
<div class="between fine"><span id="counts"></span><span>80% / 20%</span></div>
<div class="columns"><label>${t("Adım sayısı", "Steps")}<select id="steps"><option>100</option><option selected>300</option><option>600</option></select></label>
<label>${t("Öğrenme oranı", "Learning rate")}<select id="rate"><option>0.004</option><option selected>0.016</option><option>0.04</option></select></label></div>
<button class="primary full" id="train"></button><div class="fine" id="dirty" role="status"></div>
</section>
<section class="card stack"><h2>${t("Model kartı", "Model card")}</h2>
<div id="about"></div><button id="download" disabled>↓ ${t("Ağırlıkları indir", "Download weights")}</button>
<small>${t("Yalnız tarayıcıda çalışır. İndirilen model sözlüğü metnindeki sözcükleri içerir. Özel bilgi kullanma.", "Runs locally. Exported vocabulary contains words from your text. Avoid sensitive data.")}</small></section></div>
<div class="stack">
<section class="card dark stack"><div class="between"><h2>${num(2)}${t("Öğrenme eğrisi", "Learning curve")}</h2><span class="pill" id="status"></span></div>
<div id="plot"></div>
<div class="between legend"><span>● ${t("Eğitim", "Training")}</span><span>● ${t("Doğrulama", "Validation")}</span><small id="step"></small></div></section>
<section class="metrics" id="metrics"></section>
<section class="card stack"><div class="between"><h2>${num(3)}${t("Modeli dene", "Try your model")}</h2><button id="run" disabled>${t("Metin üret →", "Generate →")}</button></div>
<div class="controls"><label>${t("Başlangıç metni", "Prompt")}<input id="prompt" maxlength="500" value="${initial}"></label>
<label>${t("Sıcaklık", "Temperature")} <b id="temperature">0.8</b><input type="range" min="0.2" max="1.8" step=".1" id="temp" value="0.8"></label></div>
<div id="output" aria-live="polite"></div>
<div class="columns explore"><div><h3>${t("Sıradaki birim", "Next token")}</h3><small>${t("Eklemek için bir kelime seç", "Select a token to append")}</small><div id="choices"></div></div>
<div><h3>${t("Dikkat ağırlıkları", "Attention weights")}</h3><small>${t("Son beş konum", "Last five positions")}</small><div id="attention"></div></div></div>
</section>
</div></div>`,
);
let worker,
  pack,
  w,
  seed = 11;
const f = (v) => v.toFixed(2);
const percent = (v) => (v * 100).toFixed(1) + "%";
const fraction = (label, v) =>
  '<div class="between prop"><span>' + label + "</span><b>" + v + "</b></div>";
function plot(rows) {
  const max = Math.max(
    1,
    Math.ceil(Math.max(...rows.flatMap((x) => [x.valid, x.train]))),
  );
  const width = Math.max(1, rows.at(-1).step);
  const x = (r) => 40 + (620 * r.step) / width;
  const y = (n) => 156 - (140 * n) / max;
  const curve = (key, color) =>
    '<polyline fill="none" stroke-width="3" stroke="' +
    color +
    '" stroke-linejoin="round" points="' +
    rows.map((r) => x(r) + "," + y(r[key])).join(" ") +
    '"/><circle r="4" fill="' +
    color +
    '" cx="660" cy="' +
    y(rows.at(-1)[key]) +
    '"/>';
  $("#plot").innerHTML =
    '<svg role="img" aria-label="' +
    t("Kayıp", "Loss") +
    '" viewBox="0 0 680 183">' +
    [0, 0.25, 0.5, 0.75, 1]
      .map(
        (n) =>
          '<path stroke="#ffffff29" d="M40 ' +
          y(max * n) +
          'h620"/><text x="3" y="' +
          (y(max * n) + 4) +
          '">' +
          (n * max).toFixed(1) +
          "</text>",
      )
      .join("") +
    curve("train", "#96e9bf") +
    curve("valid", "#ffac68") +
    [0, 0.25, 0.5, 0.75, 1]
      .map(
        (n) =>
          '<text x="' +
          (40 + 612 * n) +
          '" y="178">' +
          Math.round(width * n) +
          "</text>",
      )
      .join("") +
    "</svg>";
  $("#step").textContent = t("Adım ", "Step ") + rows.at(-1).step;
}
function present(model) {
  const next = load(model);
  if (
    !Array.isArray(model.history) ||
    model.history.length > 80 ||
    !model.history.every(
      (r) =>
        Number.isInteger(r.step) &&
        r.step >= 0 &&
        r.step <= 600 &&
        [r.train, r.valid, r.hits].every(
          (n) => Number.isFinite(n) && n >= 0 && n < 100,
        ),
    ) ||
    !Number.isFinite(model.baseline)
  )
    throw Error("model");
  const best = model.history.find((x) => x.step === model.epoch);
  if (!best) throw Error("model");
  pack = model;
  w = next;
  plot(pack.history);
  $("#status").textContent = t("Hazır", "Ready") + " · " + pack.epoch;
  $("#about").innerHTML =
    fraction(
      t("Parametre", "Parameters"),
      Object.values(w).reduce((a, v) => a + v.length, 0),
    ) +
    fraction(t("Sözlük", "Vocabulary"), pack.vocab.length) +
    fraction(t("Dikkat başlığı", "Attention heads"), 1) +
    fraction(t("Bağlam", "Context"), 5) +
    fraction(t("Boyut", "Width"), 16) +
    fraction(t("İkili model kaybı", "Bigram loss"), f(pack.baseline));
  $("#metrics").innerHTML =
    metric(t("Doğrulama kaybı", "Validation loss"), f(best.valid)) +
    metric("Perplexity", f(Math.exp(best.valid))) +
    metric(t("İlk tahmin doğru", "Top-1 accuracy"), percent(best.hits));
  $("#run").disabled = $("#download").disabled = false;
  infer(true);
}
function displayToken(v) {
  return v === "<pad>"
    ? t("boş", "pad")
    : v === "<end>"
      ? t("bitiş", "end")
      : v === "<unk>"
        ? t("bilinmiyor", "unknown")
        : v;
}
function infer(sample = false) {
  $("#temperature").textContent = $("#temp").value;
  if (!w) return;
  const text = $("#prompt").value,
    temp = Number($("#temp").value);
  const { p, attention, ids } = predict(w, pack.vocab, text, temp);
  const top = Array.from(p, (n, i) => [n, i])
    .sort((a, b) => b[0] - a[0])
    .slice(0, 5);
  const bar = (i, n) =>
    "<span>" +
    esc(displayToken(pack.vocab[i])) +
    '</span><i><em style="width:' +
    n * 100 +
    '%"></em></i><b>' +
    percent(n) +
    "</b>";
  $("#choices").innerHTML = top
    .map(
      ([n, i]) =>
        "<button " +
        (i < 3 ? "disabled" : "") +
        ' data-index="' +
        i +
        '">' +
        bar(i, n) +
        "</button>",
    )
    .join("");
  $("#attention").innerHTML = ids
    .map((i, j) => "<div>" + bar(i, attention[j]) + "</div>")
    .join("");
  $("#output").textContent = sample
    ? generate(w, pack.vocab, text, temp, seed++) || t("Bitiş", "End")
    : text;
}
function count() {
  const text = $("#text").value;
  $("#counts").textContent =
    text.split(/\r?\n/).filter((x) => words(x).length).length +
    t(" satır · ", " lines · ") +
    words(text).length +
    t(" birim", " tokens");
  $("#dirty").textContent = t(
    "Yeni verileri uygulamak için eğit.",
    "Train to apply changes.",
  );
}
function stop() {
  worker?.terminate();
  worker = null;
  $("#train").textContent = t("▶  Sıfırdan eğit", "▶  Train from scratch");
  $("#open").disabled = false;
}
function start() {
  if (worker) {
    stop();
    $("#status").textContent = t("Durduruldu", "Stopped");
    if (pack) plot(pack.history);
    $("#dirty").textContent = t("Eğitim durdu.", "Training stopped.");
    return;
  }
  worker = new Worker(new URL("./worker.js", import.meta.url), {
    type: "module",
  });
  $("#status").textContent = t("Eğitiliyor", "Training");
  $("#dirty").textContent = t(
    "Model yerel olarak eğitiliyor.",
    "Training locally.",
  );
  $("#train").textContent = t("Durdur", "Stop");
  $("#open").disabled = true;
  const data = {
    text: $("#text").value,
    steps: Number($("#steps").value),
    lr: Number($("#rate").value),
  };
  function failed() {
    stop();
    $("#status").textContent = t("Veriyi kontrol et", "Check inputs");
    $("#dirty").textContent = t(
      "5–500 satır ve en fazla 6000 birim kullan.",
      "Use 5–500 lines and at most 6000 tokens.",
    );
  }
  worker.onerror = failed;
  worker.onmessage = ({ data: msg }) => {
    if (msg.error) return failed();
    if (msg.history) plot(msg.history);
    else {
      stop();
      present(msg.model);
      $("#dirty").textContent =
        data.text !== $("#text").value
          ? t("Veri değişti. Yeniden eğit.", "Text changed. Train again.")
          : t(
              "En düşük doğrulama kaybına sahip ağırlıklar seçildi.",
              "Weights with the lowest validation loss selected.",
            );
    }
  };
  worker.postMessage(data);
}
$("#sample").onclick = () => {
  $("#text").value = sample();
  $("#prompt").value = initial;
  count();
  infer();
};
$("#train").onclick = start;
$("#text").oninput = count;
$("#prompt").oninput = () => infer();
$("#temp").oninput = () => infer();
$("#run").onclick = () => infer(true);
$("#choices").onclick = (e) => {
  const b = e.target.closest("button");
  if (!b || b.disabled) return;
  $("#prompt").value = (
    $("#prompt").value +
    " " +
    pack.vocab[Number(b.dataset.index)]
  ).slice(-500);
  infer();
};
$("#download").onclick = () => download(pack, "minik-transformer");
$("#open").onclick = () => $("#file").click();
$("#file").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    if (file.size > 1500000) throw Error();
    present(JSON.parse(await file.text()));
    $("#dirty").textContent = t(
      "Model dosyadan açıldı. Eğitim metni değişmedi.",
      "Model loaded. Training text unchanged.",
    );
  } catch {
    notify(t("Geçersiz model dosyası", "Invalid model file"));
  }
  e.target.value = "";
};
$("#guide").onclick = () =>
  dialog(
    title,
    `<h3>01 · ${t("Metinden tahmine", "From text to prediction")}</h3>
<p>${t("Örnek model sayfa açılınca 100 sentetik satırla eğitilir. Her adımda 12 örnek seçilir. Model yalnızca önceki beş birimi görür. Örneğin “mavi” yazdığında “tekne” olasılığını hesaplar.", "Opening the page trains a model on 100 synthetic lines. Each step samples 12 examples. Only the preceding five tokens are visible. Try “the blue” to see the probability of “boat”.")}</p>
<h3>02 · ${t("Sonucu ölç", "Read the results")}</h3>
<p>${t("Karıştırılan satırların %80’i eğitim, %20’si doğrulama içindir. Eğitim eğrisi ilk 128 örneği kullanır. Doğrulama kaybı ve perplexity düştükçe beklenen kelimeler daha olası hale gelir. İkili model yalnızca önceki birime bakar.", "Rows are shuffled and split 80/20. Training loss uses up to 128 examples. Lower validation loss and perplexity indicate better predictions. The bigram baseline uses only the previous token.")}</p>
<h3>03 · ${t("Sınırlar", "Limitations")}</h3><p>${t("Sözlük en sık geçen 125 kelime ve noktalama işaretini tutar. Diğerleri bilinmeyen birimlerdir. Dikkat ağırlıkları nedensel açıklama değildir. Bu küçük eğitim modeli bir sohbet asistanı değildir.", "Vocabulary has 125 slots for frequent words and punctuation. Others map to unknown. Attention weights are not causal explanations. This miniature model is for learning, not conversation.")}</p>`,
  );
$("#text").value = sample();
count();
start();
