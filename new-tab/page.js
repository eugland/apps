// New Tab landing page: the looping demo video, the screenshot row and its viewer.
(function () {
  var video = document.getElementById("demo");
  var sound = document.getElementById("sound");
  var pause = document.getElementById("pause");
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // The demo plays muted on a loop, with pause and sound buttons. People who
  // ask for less motion get a still poster and the player controls instead.
  if (reduce) {
    video.removeAttribute("autoplay");
    video.pause();
    video.controls = true;
    document.getElementById("controls").hidden = true;
  }
  sound.addEventListener("click", function () {
    video.muted = !video.muted;
    sound.setAttribute("aria-pressed", String(!video.muted));
    if (video.paused) video.play();
  });
  pause.addEventListener("click", function () {
    if (video.paused) video.play(); else video.pause();
  });
  video.addEventListener("play", function () { pause.setAttribute("aria-pressed", "false"); });
  video.addEventListener("pause", function () { pause.setAttribute("aria-pressed", "true"); });

  // Viewer: a screenshot at full size, with its caption; arrows and Escape work.
  var viewer = document.getElementById("viewer");
  var img = document.getElementById("viewerImg");
  var caption = document.getElementById("viewerCaption");
  var figures = document.querySelectorAll("#shots figure");
  var rtl = function () { return getComputedStyle(document.documentElement).direction === "rtl"; };
  var current = 0;
  function show(i) {
    current = (i + figures.length) % figures.length;
    var source = figures[current].querySelector("img");
    img.src = source.src;
    img.alt = source.alt;
    caption.textContent = source.alt;
  }
  figures.forEach(function (figure, i) {
    figure.querySelector(".shot").addEventListener("click", function () {
      show(i);
      if (viewer.showModal) viewer.showModal();
    });
  });
  document.getElementById("viewerPrev").addEventListener("click", function () { show(current - 1); });
  document.getElementById("viewerNext").addEventListener("click", function () { show(current + 1); });
  document.getElementById("viewerClose").addEventListener("click", function () { viewer.close(); });
  viewer.addEventListener("click", function (e) { if (e.target === viewer) viewer.close(); });
  viewer.addEventListener("keydown", function (e) {
    var back = rtl() ? "ArrowRight" : "ArrowLeft";
    var forward = rtl() ? "ArrowLeft" : "ArrowRight";
    if (e.key === back) show(current - 1);
    if (e.key === forward) show(current + 1);
  });
})();
