export const $ = (s) => document.querySelector(s);
export const en = new URLSearchParams(location.search).get("lang") === "en";
export const t = (tr, eng) => (en ? eng : tr);
export function shell(name, repo, kind, body) {
  document.documentElement.lang = en ? "en" : "tr";
  document.title = name + " · " + kind;
  $("#app").innerHTML =
    `<header><nav class="wrap"><div class="brand"><img src="./mark.svg" alt="">${name}<small>${kind}</small></div><div class="row"><a class="back" href="https://navycoder70.github.io/${en ? "en" : "tr"}/">${t("Portföy", "Portfolio")}</a><a href="https://github.com/navycoder70/${repo}">GitHub ↗</a><a class="lang" href="?lang=${en ? "tr" : "en"}">${t("EN", "TR")}</a></div></nav></header><main class="wrap">${body}<footer>Mehmet Özlü · ${t("Ücretsiz ve açık kaynak", "Free and open source")}<a href="https://github.com/navycoder70/${repo}/tree/main/tests">${t("Testleri incele", "View tests")} ↗</a></footer></main><dialog></dialog><div class="notice" role="status"></div>`;
}
let timeout;
export function notify(s) {
  $(".notice").textContent = s;
  clearTimeout(timeout);
  timeout = setTimeout(() => ($(".notice").textContent = ""), 3600);
}
export function dialog(title, html) {
  $("dialog").innerHTML =
    '<div class="between"><h2>' +
    title +
    '</h2><button id="close" aria-label="' +
    t("Kapat", "Close") +
    '">×</button></div>' +
    html;
  $("#close").onclick = () => $("dialog").close();
  $("dialog").showModal();
}
export function download(data, name) {
  const link = document.createElement("a");
  link.download = name + ".json";
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1500);
}
export const esc = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export const num = (n) => '<span class="num">0' + n + "</span>";
export function metric(label, value) {
  return (
    '<div class="metric"><small>' + label + "</small><b>" + value + "</b></div>"
  );
}
