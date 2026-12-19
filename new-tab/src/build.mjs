#!/usr/bin/env node
// Builds the New Tab landing page: one URL, new-tab/index.html, written in
// English, plus new-tab/lang/<language>.json for every language. new-tab/i18n.js
// shows the visitor's language from those files. The listing texts and
// messages.json come from the extension repo (its scripts/sync-site.mjs);
// strings.json holds the few words only the website needs.
//
//   node new-tab/src/build.mjs           write the page and language files
//   node new-tab/src/build.mjs --check   fail if any of them is out of date

import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SRC = path.dirname(fileURLToPath(import.meta.url));
const APP = path.dirname(SRC);
const SITE = "https://eugland.github.io/apps/new-tab/";
const STORE = "https://chromewebstore.google.com/detail/jmejngpjngbinoebfecfbacjieffjjhm";
const RTL = new Set(["ar", "fa", "he"]);
// Each screenshot's caption is the listing bullet that describes it.
const SHOTS = [
  ["screenshot-1-overview.png", 0],
  ["screenshot-2-ranking.png", 1],
  ["screenshot-3-shortcuts.png", 3],
  ["screenshot-4-settings.png", 5],
  ["screenshot-5-dark-private.png", 8],
];

const strings = JSON.parse(await readFile(path.join(SRC, "strings.json"), "utf8"));
const messages = JSON.parse(await readFile(path.join(SRC, "messages.json"), "utf8"));
const locales = Object.keys(messages).sort();
const tag = (locale) => locale.replace("_", "-");
const nativeName = (locale) => {
  const name = new Intl.DisplayNames([tag(locale)], { type: "language" }).of(tag(locale));
  return name.charAt(0).toLocaleUpperCase(tag(locale)) + name.slice(1);
};
const esc = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function parseListing(text, locale) {
  const blocks = text.replace(/\r\n?/g, "\n").trim().split(/\n\s*\n/);
  const [intro, features, privacy] = blocks;
  const [featuresTitle, ...bullets] = features.split("\n");
  const [privacyTitle, ...privacyBody] = privacy.split("\n");
  if (blocks.length !== 3 || bullets.length !== 12 || !bullets.every((b) => b.startsWith("• "))) {
    throw new Error(`${locale}: listing text is not intro, 12 features, privacy`);
  }
  return {
    intro,
    featuresTitle,
    features: bullets.map((bullet) => {
      const [title, body = ""] = bullet.slice(2).split(/\s+—\s+|——/, 2);
      return { title, body, full: bullet.slice(2) };
    }),
    privacyTitle,
    privacy: privacyBody.join(" "),
  };
}

function translation(locale, listing) {
  const s = strings[locale];
  const m = messages[locale];
  if (!s) throw new Error(`${locale}: missing from strings.json`);
  return {
    lang: tag(locale),
    dir: RTL.has(locale) ? "rtl" : "ltr",
    images: `images/i18n/${locale}/`,
    title: m.extName,
    description: m.extDescription,
    lead: listing.intro,
    cta: s.cta,
    demo: s.demo,
    featuresTitle: listing.featuresTitle,
    // The five features with a screenshot are shown as picture cards, the rest as text cards.
    tour: SHOTS.map(([, bullet]) => ({ title: listing.features[bullet].title, body: listing.features[bullet].body })),
    features: listing.features.filter((_, i) => !SHOTS.some(([, bullet]) => bullet === i)).map(({ title, body }) => ({ title, body })),
    captions: SHOTS.map(([, bullet]) => listing.features[bullet].full),
    privacyTitle: listing.privacyTitle,
    privacy: listing.privacy,
    privacyLink: m.privacyLink,
    support: s.support,
  };
}

function page(t) {
  const options = locales.map((locale) =>
    `<option value="${tag(locale)}" lang="${tag(locale)}"${locale === "en" ? " selected" : ""}>${esc(nativeName(locale))}</option>`).join("");
  const cards = t.features.map((f) =>
    `<div class="card"><h3>${esc(f.title)}</h3>${f.body ? `<p>${esc(f.body)}</p>` : ""}</div>`).join("\n        ");
  const figures = SHOTS.map(([file], i) =>
    `<figure><button type="button" class="shot"><img src="${t.images}${file}" data-file="${file}" alt="${esc(t.captions[i])}" width="1280" height="800" loading="lazy"></button>` +
    `<figcaption><h3>${esc(t.tour[i].title)}</h3>${t.tour[i].body ? `<p>${esc(t.tour[i].body)}</p>` : ""}</figcaption></figure>`).join("\n        ");

  return `<!doctype html>
<html lang="${t.lang}" dir="${t.dir}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${esc(t.title)}</title>
  <meta name="description" content="${esc(t.description)}">
  <link rel="canonical" href="${SITE}">
  <link rel="icon" href="images/icon.svg" type="image/svg+xml">
  <script>
    // Hidden until i18n.js swaps in the visitor's language, so English doesn't flash first.
    try {
      var wanted = localStorage.getItem("newTabSiteLang") || (navigator.languages || [navigator.language])[0] || "en";
      if (!/^en\\b/i.test(wanted)) document.documentElement.classList.add("i18n-wait");
    } catch (e) {}
  </script>
${STYLE}
</head>
<body>
  <nav class="top">
    <div class="wrap">
      <a class="brand" href="./"><img src="images/icon.svg" alt="" width="28" height="28"><span data-t="title">${esc(t.title)}</span></a>
      <select id="lang" aria-label="Language">${options}</select>
    </div>
  </nav>

  <header class="hero">
    <div class="wrap">
      <div class="copy">
        <img class="icon" src="images/icon.svg" alt="" width="72" height="72">
        <h1 data-t="title">${esc(t.title)}</h1>
        <p class="lead" data-t="lead">${esc(t.lead)}</p>
        <a class="btn" id="cta" data-t="cta" href="${STORE}?hl=${t.lang}" target="_blank" rel="noopener">${esc(t.cta)}</a>
      </div>
      <div class="media">
        <video id="demo" autoplay muted loop playsinline preload="auto" poster="${t.images}demo-poster.jpg" aria-label="${esc(t.demo)}">
          <source src="${t.images}demo.webm" type="video/webm">
          <source src="${t.images}demo.mp4" type="video/mp4">
        </video>
        <div class="controls" id="controls">
        <button type="button" id="pause" class="round" aria-label="Pause" aria-pressed="false">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path class="off" d="M8 5v14M16 5v14"/><path class="on" d="M7 5l12 7-12 7z"/></svg>
        </button>
        <button type="button" id="sound" class="round" aria-label="Sound" aria-pressed="false">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path class="on" d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/><path class="off" d="M16 9l6 6M22 9l-6 6"/></svg>
        </button>
        </div>
      </div>
    </div>
  </header>

  <section class="features-band">
    <div class="wrap">
      <h2 data-t="featuresTitle">${esc(t.featuresTitle)}</h2>
      <div class="tour" id="shots">
        ${figures}
      </div>
      <div class="features" id="features">
        ${cards}
      </div>
    </div>
  </section>

  <section class="privacy-band">
    <div class="wrap"><div class="privacy">
      <svg class="shield" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5z"/><path class="tick" d="M8.5 12l2.5 2.5 4.5-5"/></svg>
      <div>
        <h2 data-t="privacyTitle">${esc(t.privacyTitle)}</h2>
        <p data-t="privacy">${esc(t.privacy)}</p>
      </div>
      <a class="more" href="privacy.html" data-t="privacyLink">${esc(t.privacyLink)}</a>
    </div></div>
  </section>

  <footer>
    <div class="wrap">
      <a href="../support.html?app=new-tab" data-t="support">${esc(t.support)}</a>
      <a href="privacy.html" data-t="privacyLink">${esc(t.privacyLink)}</a>
      <a href="https://github.com/eugland/apps">GitHub</a>
    </div>
  </footer>

  <dialog id="viewer">
    <button type="button" class="round close" id="viewerClose" aria-label="Close">✕</button>
    <button type="button" class="round side" id="viewerPrev" aria-label="Previous">‹</button>
    <figure><img id="viewerImg" alt=""><figcaption id="viewerCaption"></figcaption></figure>
    <button type="button" class="round side" id="viewerNext" aria-label="Next">›</button>
  </dialog>
  <script src="i18n.js"></script>
  <script src="page.js"></script>
</body>
</html>
`;
}

const STYLE = `  <style>
    :root{
      color-scheme:light dark;
      --bg:#f6f8f7; --surface:#fff; --border:#e1e7e4; --ink:#17221e; --muted:#56645e;
      --accent:#087f5b; --accent-ink:#fff; --tint:#e6f6ef;
      --shadow:0 10px 30px rgba(10,50,35,.10);
      font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",sans-serif;
    }
    @media(prefers-color-scheme:dark){
      :root{--bg:#141917; --surface:#1d2421; --border:#2f3a35; --ink:#e7eeea; --muted:#a7b5ae;
        --accent:#38d9a9; --accent-ink:#06241a; --tint:#18302a; --shadow:0 10px 30px rgba(0,0,0,.4)}
    }
    *{box-sizing:border-box}
    [hidden]{display:none!important}
    .i18n-wait body{visibility:hidden}
    body{margin:0;background:var(--bg);color:var(--ink)}
    a{color:var(--accent);text-decoration:none}
    a:hover{text-decoration:underline}
    .wrap{max-width:1160px;margin:0 auto;padding:0 24px}
    img,video{max-width:100%;display:block}
    h2{font-size:1.35rem;letter-spacing:-.02em;margin:0}
    .round{width:40px;height:40px;border-radius:50%;border:1px solid var(--border);background:var(--surface);color:var(--ink);
      font-size:22px;line-height:1;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;box-shadow:var(--shadow)}
    .round:hover:not(:disabled){border-color:var(--accent);color:var(--accent)}
    .round:disabled{opacity:.35;cursor:default}

    .top{position:sticky;top:0;z-index:10;background:color-mix(in srgb,var(--bg) 86%,transparent);backdrop-filter:blur(10px);border-bottom:1px solid var(--border)}
    .top .wrap{display:flex;align-items:center;justify-content:space-between;gap:16px;height:56px}
    .brand{display:flex;align-items:center;gap:10px;color:var(--ink);font-weight:650;min-width:0}
    .brand span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .brand:hover{text-decoration:none}
    .brand img{width:28px;height:28px;border-radius:7px}
    #lang{font:inherit;font-size:.9rem;padding:6px 10px;border-radius:8px;border:1px solid var(--border);background:var(--surface);color:var(--ink);max-width:45vw}

    .hero{background:radial-gradient(circle at 85% 0%,var(--tint),transparent 60%)}
    .hero .wrap{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:48px;align-items:center;padding-top:48px;padding-bottom:48px}
    .icon{width:72px;height:72px;border-radius:18px;margin-bottom:20px;box-shadow:var(--shadow)}
    h1{font-size:clamp(1.9rem,3.6vw,2.8rem);line-height:1.08;letter-spacing:-.03em;margin:0 0 14px}
    .lead{color:var(--muted);font-size:1.08rem;margin:0}
    .btn{display:inline-flex;align-items:center;margin-top:26px;padding:14px 30px;border-radius:999px;font-weight:700;font-size:1.05rem;
      background:var(--accent);color:var(--accent-ink);box-shadow:0 8px 24px rgba(8,127,91,.3);transition:transform .15s}
    .btn:hover{text-decoration:none;transform:translateY(-1px)}
    .media{position:relative;border-radius:18px;overflow:hidden;box-shadow:0 24px 60px rgba(10,50,35,.22);border:1px solid var(--border);background:#0b2a20}
    .media video{width:100%;height:auto}
    .controls{position:absolute;right:14px;bottom:14px;display:flex;gap:8px}
    .controls .round{width:40px;height:40px;background:rgba(0,0,0,.55);color:#fff;border-color:rgba(255,255,255,.3)}
    .controls svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
    #sound svg path:first-child,#pause .on{fill:currentColor}
    .controls .on{display:none} .controls [aria-pressed="true"] .on{display:inline} .controls [aria-pressed="true"] .off{display:none}

    .features-band{padding:32px 0 40px}
    .features-band h2{margin-bottom:16px}
    .tour{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:16px;margin-bottom:16px}
    .tour figure{grid-column:span 2;margin:0;background:var(--surface);border:1px solid var(--border);border-radius:14px;overflow:hidden;box-shadow:var(--shadow)}
    .tour figure:nth-child(-n+2){grid-column:span 3}
    .shot{display:block;width:100%;padding:0;border:0;border-bottom:1px solid var(--border);background:var(--surface);cursor:zoom-in;overflow:hidden}
    .shot img{width:100%;height:auto;aspect-ratio:16/10;object-fit:cover;transition:transform .25s}
    .shot:hover img{transform:scale(1.03)}
    .shot:focus-visible{outline:3px solid var(--accent);outline-offset:-3px}
    .tour figcaption{padding:12px 16px 14px}
    .tour h3{margin:0 0 2px;font-size:1rem;line-height:1.3}
    .tour p{margin:0;color:var(--muted);font-size:.88rem;line-height:1.45}
    .features{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
    .card{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:14px 16px}
    .card h3{margin:0 0 4px;font-size:.95rem;line-height:1.3}
    .card p{margin:0;color:var(--muted);font-size:.86rem;line-height:1.45}

    .privacy-band{padding:0 0 40px}
    .privacy{display:flex;align-items:center;gap:20px;background:var(--tint);border-radius:18px;padding:22px 26px}
    .privacy h2{font-size:1.05rem;margin-bottom:2px}
    .privacy p{margin:0;color:var(--muted);font-size:.93rem}
    .privacy .more{flex:0 0 auto;font-weight:600}
    .shield{flex:0 0 auto;width:44px;height:44px;fill:var(--accent);stroke:none}
    .shield .tick{fill:none;stroke:var(--accent-ink);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}

    footer{border-top:1px solid var(--border);padding:20px 0 28px;text-align:center;color:var(--muted);font-size:.9rem}
    footer a{margin:0 10px}

    #viewer{border:0;padding:0;background:transparent;max-width:none;max-height:none;width:100vw;height:100vh;color:#fff}
    #viewer::backdrop{background:rgba(5,15,11,.88)}
    #viewer[open]{display:flex;align-items:center;justify-content:center;gap:16px}
    #viewer figure{margin:0;max-width:min(1280px,86vw)}
    #viewer img{max-height:80vh;width:auto;margin:0 auto;border-radius:12px}
    #viewer figcaption{margin-top:12px;text-align:center;color:#d8e4de}
    #viewer .close{position:absolute;top:18px;right:18px}
    @media(max-width:900px){
      .hero .wrap{grid-template-columns:1fr;gap:28px;padding-top:28px;padding-bottom:28px}
      .copy{text-align:center}
      .icon{margin:0 auto 16px}
      .features{grid-template-columns:repeat(2,minmax(0,1fr))}
      .tour{grid-template-columns:repeat(2,minmax(0,1fr))}
      .tour figure,.tour figure:nth-child(-n+2){grid-column:auto}
      .tour figure:first-child{grid-column:1/-1}
      .privacy{flex-wrap:wrap}
    }
    @media(max-width:560px){
      .tour{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;margin:0 -24px 16px;padding:4px 24px 12px;scroll-padding:0 24px}
      .tour::-webkit-scrollbar{display:none}
      .tour figure{flex:0 0 78vw;scroll-snap-align:start}
      .features{gap:8px}
      .card{padding:10px 12px}
      .card h3{font-size:.86rem}
      .card p{font-size:.78rem}
      .brand span{display:none}
      #viewer .side{display:none}
    }
    @media(prefers-reduced-motion:reduce){.shot img,.btn{transition:none}}
  </style>`;

const check = process.argv.includes("--check");
const outputs = new Map();
for (const locale of locales) {
  const listing = parseListing(await readFile(path.join(SRC, `listing/${locale}.txt`), "utf8"), locale);
  const t = translation(locale, listing);
  outputs.set(`lang/${t.lang}.json`, JSON.stringify(t, null, 2) + "\n");
  if (locale === "en") outputs.set("index.html", page(t));
}

const stale = [];
for (const locale of locales) {
  for (const file of [...SHOTS.map(([name]) => name), "demo-poster.jpg", "demo.webm", "demo.mp4"]) {
    if (!existsSync(path.join(APP, "images/i18n", locale, file))) stale.push(`${locale}: missing images/i18n/${locale}/${file}`);
  }
}
const expected = new Set([...outputs.keys()].filter((f) => f.startsWith("lang/")).map((f) => f.slice(5)));
const leftovers = existsSync(path.join(APP, "lang")) ? (await readdir(path.join(APP, "lang"))).filter((f) => !expected.has(f)) : [];
const oldPages = (await readdir(APP, { withFileTypes: true }))
  .filter((d) => d.isDirectory() && /^[a-z]{2,3}(-[A-Z]{2})?$/.test(d.name) && locales.map(tag).includes(d.name))
  .map((d) => d.name);

if (check) {
  for (const [file, content] of outputs) {
    const current = existsSync(path.join(APP, file)) ? await readFile(path.join(APP, file), "utf8") : "";
    if (current !== content) stale.push(`${file} is out of date`);
  }
  for (const f of leftovers) stale.push(`lang/${f} is not a language in messages.json`);
  for (const d of oldPages) stale.push(`${d}/ is an old per-language page; the site now has one URL`);
} else {
  await mkdir(path.join(APP, "lang"), { recursive: true });
  for (const [file, content] of outputs) await writeFile(path.join(APP, file), content);
  for (const f of leftovers) await rm(path.join(APP, "lang", f));
  for (const d of oldPages) await rm(path.join(APP, d), { recursive: true });
}
if (stale.length) {
  console.error(stale.join("\n"));
  if (check) console.error("Run: node new-tab/src/build.mjs");
  process.exit(1);
}
console.log(check ? `The page and ${expected.size} languages are up to date.` : `Wrote the page and ${expected.size} languages.`);
