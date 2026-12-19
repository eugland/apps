(function () {
  var KEY = "newTabSiteLang";
  var STORE = "https://chromewebstore.google.com/detail/jmejngpjngbinoebfecfbacjieffjjhm";
  var root = document.documentElement;
  var select = document.getElementById("lang");
  var have = Array.prototype.map.call(select.options, function (o) { return o.value; });

  function saved() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }

  function match(code) {
    if (have.indexOf(code) >= 0) return code;
    if (/^zh-(TW|HK|MO)|Hant/i.test(code)) return "zh-TW";
    if (/^zh/i.test(code)) return "zh-CN";
    if (/^pt-BR/i.test(code)) return "pt-BR";
    if (/^pt/i.test(code)) return "pt-PT";
    if (/^(nb|nn)\b/i.test(code)) return "no";
    if (/^iw\b/i.test(code)) return "he";
    if (/^tl\b/i.test(code)) return "fil";
    var base = code.split("-")[0].toLowerCase();
    return have.indexOf(base) >= 0 ? base : "";
  }

  function pick() {
    var wanted = [saved()].concat(navigator.languages || [navigator.language]);
    for (var i = 0; i < wanted.length; i++) {
      var found = wanted[i] && match(wanted[i]);
      if (found) return found;
    }
    return "en";
  }

  function element(tag, text) {
    var e = document.createElement(tag);
    e.textContent = text;
    return e;
  }

  function render(t) {
    root.lang = t.lang;
    root.dir = t.dir;
    document.title = t.title;
    document.querySelector('meta[name="description"]').content = t.description;
    document.querySelectorAll("[data-t]").forEach(function (e) {
      e.textContent = t[e.getAttribute("data-t")];
    });
    document.getElementById("cta").href = STORE + "?hl=" + t.lang;

    document.getElementById("features").replaceChildren.apply(document.getElementById("features"), t.features.map(function (f) {
      var card = document.createElement("div");
      card.className = "card";
      card.appendChild(element("h3", f.title));
      if (f.body) card.appendChild(element("p", f.body));
      return card;
    }));

    document.querySelectorAll("#shots figure").forEach(function (figure, i) {
      var img = figure.querySelector("img");
      img.src = t.images + img.getAttribute("data-file");
      img.alt = t.captions[i];
      var caption = figure.querySelector("figcaption");
      caption.replaceChildren(element("h3", t.tour[i].title));
      if (t.tour[i].body) caption.appendChild(element("p", t.tour[i].body));
    });

    var video = document.getElementById("demo");
    video.poster = t.images + "demo-poster.jpg";
    var sources = video.querySelectorAll("source");
    sources[0].src = t.images + "demo.webm";
    sources[1].src = t.images + "demo.mp4";
    video.load();

    select.value = t.lang;
  }

  function show(lang) {
    if (lang === root.lang) {
      root.classList.remove("i18n-wait");
      return;
    }
    fetch("lang/" + lang + ".json")
      .then(function (response) { return response.ok ? response.json() : Promise.reject(); })
      .then(render)
      .catch(function () {})
      .then(function () { root.classList.remove("i18n-wait"); });
  }

  select.addEventListener("change", function () {
    try { localStorage.setItem(KEY, select.value); } catch (e) {}
    show(select.value);
  });
  setTimeout(function () { root.classList.remove("i18n-wait"); }, 3000);
  show(pick());
})();
