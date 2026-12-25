// Both extension pages: the screenshot slider with its list, the full-size
// viewer, and the visitor's own browser first among the store buttons.
(function () {
  var slides = document.getElementById("slides");
  var tabs = Array.prototype.slice.call(document.querySelectorAll("#tabs button"));
  var prev = document.getElementById("prev");
  var next = document.getElementById("next");
  var video = slides.querySelector("video");
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  var at = 0;

  // Positions are measured, not read from scrollLeft, so this works right to left too.
  function offset(i) {
    return slides.children[i].getBoundingClientRect().left - slides.getBoundingClientRect().left - slides.clientLeft;
  }
  function go(i, instant) {
    slides.scrollTo({ left: slides.scrollLeft + offset(i), behavior: instant || calm.matches ? "auto" : "smooth" });
  }
  function mark(i) {
    at = i;
    tabs.forEach(function (tab, k) { tab.setAttribute("aria-current", String(k === i)); });
    prev.disabled = i === 0;
    next.disabled = i === tabs.length - 1;
    if (!video) return;
    if (slides.children[i] !== video) video.pause();
    else if (!calm.matches) video.play().catch(function () {});
  }
  slides.addEventListener("scroll", function () {
    var nearest = 0;
    for (var i = 1; i < tabs.length; i++) if (Math.abs(offset(i)) < Math.abs(offset(nearest))) nearest = i;
    if (nearest !== at) mark(nearest);
  });
  tabs.forEach(function (tab, i) { tab.addEventListener("click", function () { go(i); }); });
  prev.addEventListener("click", function () { go(at - 1); });
  next.addEventListener("click", function () { go(at + 1); });
  window.addEventListener("resize", function () { go(at, true); });

  var viewer = document.getElementById("viewer");
  slides.querySelectorAll("button").forEach(function (button) {
    button.addEventListener("click", function () {
      var from = button.querySelector("img");
      var img = viewer.querySelector("img");
      img.src = from.src;
      img.alt = from.alt;
      viewer.showModal();
    });
  });
  viewer.addEventListener("click", function () { viewer.close(); });

  var agent = navigator.userAgent;
  var mine = /Edg\//.test(agent) ? "edge" : /Firefox\//.test(agent) ? "firefox" : "chrome";
  document.querySelectorAll(".stores").forEach(function (stores) {
    stores.prepend(stores.querySelector('[data-store="' + mine + '"]'));
  });
})();
