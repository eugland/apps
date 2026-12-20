// One address, three languages: English, Simplified Chinese, Traditional Chinese.
// Shows the visitor's browser language, or the one they picked in the menu.
(function () {
  var KEY = "wechatSiteLang";
  var NAMES = { "en": "English", "zh-CN": "简体中文", "zh-TW": "繁體中文" };
  var root = document.documentElement;

  function fromBrowser() {
    var list = navigator.languages || [navigator.language || "en"];
    for (var i = 0; i < list.length; i++) {
      var tag = String(list[i]);
      if (/^zh\b/i.test(tag)) return /-(TW|HK|MO|Hant)\b/i.test(tag) ? "zh-TW" : "zh-CN";
      if (/^en\b/i.test(tag)) return "en";
    }
    return "en";
  }
  function wanted() {
    try { var saved = localStorage.getItem(KEY); if (NAMES[saved]) return saved; } catch (e) {}
    return fromBrowser();
  }
  function apply(lang) {
    root.lang = lang;
    // Whole blocks written once per language (privacy page).
    document.querySelectorAll("[data-lang]").forEach(function (el) { el.hidden = el.getAttribute("data-lang") !== lang; });
    // Single strings (landing page).
    var all = window.WX_STRINGS, strings = all && (all[lang] || all.en);
    if (strings) {
      document.querySelectorAll("[data-t]").forEach(function (el) {
        var text = strings[el.getAttribute("data-t")];
        if (text != null) el.textContent = text;
      });
      document.querySelectorAll("[data-file]").forEach(function (img) {
        img.src = "images/" + lang + "/" + img.getAttribute("data-file");
        var key = img.getAttribute("data-alt");
        if (key) img.alt = strings[key + "h"] + " — " + strings[key + "p"];
      });
      document.querySelectorAll("[data-href]").forEach(function (a) { a.href = strings[a.getAttribute("data-href")]; });
    }
    var title = document.querySelector("[data-title]:not([hidden])") || document.querySelector("h1");
    if (strings && strings.title) document.title = strings.title;
    else if (title) document.title = title.textContent;
    root.classList.remove("i18n-wait");
  }

  var menu = document.getElementById("lang");
  var now = wanted();
  if (menu) {
    Object.keys(NAMES).forEach(function (code) {
      var option = document.createElement("option");
      option.value = code; option.lang = code; option.textContent = NAMES[code];
      menu.appendChild(option);
    });
    menu.value = now;
    menu.addEventListener("change", function () {
      try { localStorage.setItem(KEY, menu.value); } catch (e) {}
      apply(menu.value);
    });
  }
  apply(now);
})();
