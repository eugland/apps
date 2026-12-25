#!/usr/bin/env node
// Builds the New Tab landing page: one URL, new-tab/index.html, written in
// English, plus new-tab/lang/<language>.json for every language. new-tab/i18n.js
// shows the visitor's language from those files. The listing texts and
// messages.json and captions.json come from the extension repo (its
// scripts/sync-site.mjs); strings.json holds the few words only the website needs.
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
// A store without an address shows "Coming soon". Put the address here once the
// extension is public there, then run this build.
const STORES = [
  { id: "chrome", name: "Chrome", url: "https://chromewebstore.google.com/detail/jmejngpjngbinoebfecfbacjieffjjhm" },
  { id: "edge", name: "Edge", url: "https://microsoftedge.microsoft.com/addons/detail/maakemfplgjogcpailklciikplenefem" },
  { id: "firefox", name: "Firefox", url: "" },
];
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
const captions = JSON.parse(await readFile(path.join(SRC, "captions.json"), "utf8"));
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

// The listing's headings are in capitals. Lower case loses accents in Greek and
// capital nouns in German, so those are written out.
const HEADINGS = {
  "ΔΥΝΑΤΟΤΗΤΕΣ": "Δυνατότητες",
  "ΙΔΙΩΤΙΚΟΤΗΤΑ ΑΠΟ ΤΟΝ ΣΧΕΔΙΑΣΜΟ": "Ιδιωτικότητα από τον σχεδιασμό",
  "PRIVAT VON GRUND AUF": "Privat von Grund auf",
};
const capital = (text, locale) => text.charAt(0).toLocaleUpperCase(tag(locale)) + text.slice(1);
const heading = (text, locale) => HEADINGS[text] ?? capital(text.toLocaleLowerCase(tag(locale)), locale);

// The privacy text is one sentence and four short promises, which the page shows as a list.
function promises(text, locale) {
  const parts = locale === "th"
    ? text.match(/^(.*) (\S+) (\S+) (\S+) (\S+)$/).slice(1)
    : text.split(/(?<=[.。।።])\s*/).filter(Boolean);
  if (parts.length !== 5) throw new Error(`${locale}: privacy text is not one sentence and four promises`);
  return { privacy: parts[0], promises: parts.slice(1).map((part) => part.replace(/[.。।።]$/, "")) };
}

function translation(locale, listing) {
  const s = strings[locale];
  const m = messages[locale];
  const c = captions[locale];
  if (!s) throw new Error(`${locale}: missing from strings.json`);
  if (!c) throw new Error(`${locale}: missing from captions.json`);
  const item = ({ title, body }) => ({ title: title.replace(/[.。।።]$/, ""), body: capital(body, locale) });
  return {
    lang: tag(locale),
    dir: RTL.has(locale) ? "rtl" : "ltr",
    images: `images/i18n/${locale}/`,
    title: m.extName,
    description: m.extDescription,
    headline: c.h1.replaceAll("*", ""),
    lead: c.p1,
    points: c.c1,
    addChrome: s.addChrome,
    addEdge: s.addEdge,
    addFirefox: s.addFirefox,
    soon: s.soon,
    shots: s.shots,
    // The slider: the five features with a screenshot, then the demo video.
    tour: [...SHOTS.map(([, bullet]) => item(listing.features[bullet])), { title: s.demo, body: "" }],
    featuresTitle: heading(listing.featuresTitle, locale),
    about: listing.intro,
    features: listing.features.filter((_, i) => !SHOTS.some(([, bullet]) => bullet === i)).map(item),
    privacyTitle: heading(listing.privacyTitle, locale),
    ...promises(listing.privacy, locale),
    privacyLink: m.privacyLink,
    support: s.support,
  };
}

function page(t) {
  const options = locales.map((locale) =>
    `<option value="${tag(locale)}" lang="${tag(locale)}"${locale === "en" ? " selected" : ""}>${esc(nativeName(locale))}</option>`).join("");
  const cards = t.features.map((f, i) =>
    `<article class="card${[" wide strong", "", "", " tint", " tint"][i] ?? ""}"><h3>${esc(f.title)}</h3><p>${esc(f.body)}</p></article>`).join("\n        ");
  const slides = SHOTS.map(([file], i) =>
    `<button type="button"><img src="${t.images}${file}" data-file="${file}" alt="${esc(t.tour[i].title)}" width="1280" height="800"${i ? ' loading="lazy"' : ""}></button>`).join("\n          ");
  const tabs = t.tour.map((x, i) =>
    `<button type="button" aria-current="${i === 0}"><b>${esc(x.title)}</b><span>${esc(x.body)}</span></button>`).join("\n            ");
  const stores = STORES.map(({ id, name, url }) => {
    const logo = `<img src="../images/${id}.png" alt="" width="36" height="36">`;
    return url
      ? `<a class="store" data-store="${id}" href="${url}" target="_blank" rel="noopener">${logo}<span data-t="add${name}">${esc(t["add" + name])}</span></a>`
      : `<div class="store soon" data-store="${id}">${logo}<span>${name}<small data-t="soon">${esc(t.soon)}</small></span></div>`;
  }).join("\n        ");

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
  <link rel="stylesheet" href="../extension.css">
  <style>:root{--green:#087f5b;--green-night:#0a5a42;--mint:#38d9a9}</style>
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
      <div class="pitch">
        <h1 data-t="headline">${esc(t.headline)}</h1>
        <p class="lead" data-t="lead">${esc(t.lead)}</p>
        <ul class="points" data-list="points">${t.points.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
      </div>
      <div class="stores">
        ${stores}
      </div>
    </div>
  </header>

  <main>
    <section class="tour wrap" id="tour" aria-label="${esc(t.shots)}">
      <div class="stage">
        <div class="slides" id="slides" tabindex="0">
          ${slides}
          <video id="demo" muted loop playsinline controls preload="none" poster="${t.images}demo-poster.jpg" aria-label="${esc(t.tour[5].title)}">
            <source src="${t.images}demo.webm" type="video/webm">
            <source src="${t.images}demo.mp4" type="video/mp4">
          </video>
        </div>
        <div class="side">
          <div class="tabs" id="tabs">
            ${tabs}
          </div>
          <div class="arrows">
            <button type="button" class="round flip" id="prev" aria-label="Previous" disabled><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10.5 2.5L5 8l5.5 5.5"/></svg></button>
            <button type="button" class="round flip" id="next" aria-label="Next"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 2.5L11 8l-5.5 5.5"/></svg></button>
          </div>
        </div>
      </div>
    </section>

    <section class="more wrap">
      <h2 data-t="featuresTitle">${esc(t.featuresTitle)}</h2>
      <p class="about" data-t="about">${esc(t.about)}</p>
      <div class="cards" id="features">
        ${cards}
      </div>
    </section>

    <section class="privacy">
      <div class="wrap">
        <div class="say">
          <h2 data-t="privacyTitle">${esc(t.privacyTitle)}</h2>
          <p data-t="privacy">${esc(t.privacy)}</p>
          <a href="privacy.html" data-t="privacyLink">${esc(t.privacyLink)}</a>
        </div>
        <ul data-list="promises">${t.promises.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
      </div>
    </section>
  </main>

  <footer>
    <div class="wrap">
      <a href="../support.html?app=new-tab" data-t="support">${esc(t.support)}</a>
      <a href="privacy.html" data-t="privacyLink">${esc(t.privacyLink)}</a>
      <a href="https://github.com/eugland/apps">GitHub</a>
    </div>
  </footer>

  <dialog id="viewer"><button type="button" class="round" aria-label="Close">✕</button><img alt=""></dialog>
  <script src="i18n.js"></script>
  <script src="../extension.js"></script>
</body>
</html>
`;
}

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
