(function () {
  var KEY = "newTabSiteLang";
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
    document.querySelectorAll("[data-list]").forEach(function (list) {
      list.replaceChildren.apply(list, t[list.getAttribute("data-list")].map(function (text) { return element("li", text); }));
    });
    document.querySelector('[data-store="chrome"]').search = "?hl=" + t.lang;

    document.querySelectorAll("#features .card").forEach(function (card, i) {
      card.replaceChildren(element("h3", t.features[i].title), element("p", t.features[i].body));
    });
    document.getElementById("tour").setAttribute("aria-label", t.shots);
    document.querySelectorAll("#tabs button").forEach(function (tab, i) {
      tab.replaceChildren(element("b", t.tour[i].title), element("span", t.tour[i].body));
    });
    document.querySelectorAll("#slides img").forEach(function (img, i) {
      img.src = t.images + img.getAttribute("data-file");
      img.alt = t.tour[i].title;
    });

    var video = document.getElementById("demo");
    video.setAttribute("aria-label", t.tour[5].title);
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
