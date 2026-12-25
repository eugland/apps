// The privacy policy: one address, three languages (English, Simplified Chinese,
// Traditional Chinese). The landing page has its own i18n.js.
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
    document.querySelectorAll("[data-lang]").forEach(function (el) { el.hidden = el.getAttribute("data-lang") !== lang; });
    var title = document.querySelector('[data-lang="' + lang + '"] [data-title]') || document.querySelector("h1");
    if (title) document.title = title.textContent;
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
