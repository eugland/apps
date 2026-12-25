#!/usr/bin/env node
// Builds the WeChat landing page: one URL, wechat/index.html, written in
// English, plus wechat/lang/<language>.json for every language. wechat/i18n.js
// shows the visitor's language from those files. The listing texts,
// messages.json and captions.json come from the extension repo (its
// scripts/sync-site.py). The words on the buttons are shared with the New Tab
// page: new-tab/src/strings.json and messages.json.
//
//   node wechat/src/build.mjs           write the page and language files
//   node wechat/src/build.mjs --check   fail if any of them is out of date

import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SRC = path.dirname(fileURLToPath(import.meta.url));
const APP = path.dirname(SRC);
const SHARED = path.join(APP, "../new-tab/src");
const SITE = "https://eugland.github.io/apps/wechat/";
// A store without an address shows "Coming soon". Put the address here once the
// extension is public there, then run this build.
const STORES = [
  { id: "chrome", name: "Chrome", url: "https://chromewebstore.google.com/detail/fcihfhigmoopdejncohhajieeblpmcpd" },
  { id: "edge", name: "Edge", url: "https://microsoftedge.microsoft.com/addons/detail/bnfpmhappmpecgbhlmoniocfpcbnionb" },
  { id: "firefox", name: "Firefox", url: "" },
];
const RTL = new Set(["ar", "fa", "he"]);
const SHOTS = [1, 2, 3, 4, 5];

const json = async (...file) => JSON.parse(await readFile(path.join(...file), "utf8"));
const messages = await json(SRC, "messages.json");
const captions = await json(SRC, "captions.json");
const strings = await json(SHARED, "strings.json");
const sharedMessages = await json(SHARED, "messages.json");
const locales = Object.keys(messages).sort();
const tag = (locale) => locale.replace("_", "-");
// Greek rules drop the accent of a capital ("Όχι" would become "Οχι"), which is only right in all capitals.
const capital = (text, locale) => text.charAt(0).toLocaleUpperCase(locale === "el" ? "en" : tag(locale)) + text.slice(1);
const nativeName = (locale) =>
  capital(new Intl.DisplayNames([tag(locale)], { type: "language" }).of(tag(locale)), locale);
const esc = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// The listing's headings are in capitals. Lower case loses accents in Greek and
// capital nouns in German, so those are written out.
const HEADINGS = {
  "ΤΡΕΙΣ ΜΟΡΦΕΣ": "Τρεις μορφές",
  "ΤΡΟΠΟΣ ΧΡΗΣΗΣ": "Τρόπος χρήσης",
  "ΛΕΠΤΟΜΕΡΕΙΕΣ": "Λεπτομέρειες",
  "ΕΡΩΤΗΣΕΙΣ ΚΑΙ ΑΠΑΝΤΗΣΕΙΣ": "Ερωτήσεις και απαντήσεις",
  "ΑΠΟΡΡΗΤΟ": "Απόρρητο",
  "DREI FORMATE": "Drei Formate",
  "FRAGEN UND ANTWORTEN": "Fragen und Antworten",
};
const heading = (text, locale) => HEADINGS[text] ?? capital(text.toLocaleLowerCase(tag(locale)), locale);

// The listing: note, intro, who it is for, 3 formats, 3 steps and where the
// files go, 7 details, 7 questions, privacy. The page leaves out the intro and
// who it is for, which name Chrome only or repeat the slider, and the last
// question, whose answer is a Chrome address.
function parseListing(text, locale) {
  const blocks = text.replace(/\r\n?/g, "\n").trim().split(/\n\s*\n/).map((block) => block.split("\n"));
  if (blocks.map((block) => block.length).join() !== "1,1,2,4,5,8,8,2") {
    throw new Error(`${locale}: listing text does not have the expected sections`);
  }
  const split = (line, pattern) => {
    const m = line.match(pattern);
    if (!m) throw new Error(`${locale}: cannot split "${line}"`);
    return { title: m[1].trim(), body: capital(m[2], locale) };
  };
  const [[note], , , [formatsTitle, ...formats], [stepsTitle, ...steps], [detailsTitle, ...details], [faqTitle, ...faq], [privacyTitle, privacy]] = blocks;
  return {
    note,
    formatsTitle: heading(formatsTitle, locale),
    formats: formats.map((line) => split(line, /^- (.+?)\s*[:：፦]\s*(.+)$/)),
    stepsTitle: heading(stepsTitle, locale),
    steps: steps.slice(0, 3).map((line) => line.replace(/^\d\. /, "")),
    stepsEnd: steps[3],
    detailsTitle: heading(detailsTitle, locale),
    details: details.map((line) => line.replace(/^- /, "")),
    faqTitle: heading(faqTitle, locale),
    faq: faq.slice(0, 6).map((line) => split(line, /^(.+?[?？؟;])\s*(\S.*)$/)),
    privacyTitle: heading(privacyTitle, locale),
    privacy,
  };
}

function translation(locale, listing) {
  const c = captions[locale];
  const s = strings[locale];
  if (!c || !s) throw new Error(`${locale}: missing from captions.json or strings.json`);
  return {
    lang: tag(locale),
    dir: RTL.has(locale) ? "rtl" : "ltr",
    images: `images/i18n/${locale}/`,
    title: messages[locale].extName,
    description: messages[locale].extDescription,
    headline: c.promo,
    lead: c.s1[1],
    addChrome: s.addChrome,
    addEdge: s.addEdge,
    addFirefox: s.addFirefox,
    soon: s.soon,
    shots: s.shots,
    // The first caption's text is the lead, right above it.
    tour: SHOTS.map((n) => ({ title: c[`s${n}`][0], body: n === 1 ? "" : c[`s${n}`][1] })),
    ...listing,
    promises: c.trust,
    privacyLink: sharedMessages[locale].privacyLink,
    support: s.support,
  };
}

const items = (list) => list.map((x) => `<li>${esc(x)}</li>`).join("");

function page(t) {
  const options = locales.map((locale) =>
    `<option value="${tag(locale)}" lang="${tag(locale)}"${locale === "en" ? " selected" : ""}>${esc(nativeName(locale))}</option>`).join("");
  const slides = SHOTS.map((n, i) =>
    `<button type="button"><img src="${t.images}screenshot-${n}.webp" data-file="screenshot-${n}.webp" alt="${esc(t.tour[i].title)}" width="1280" height="800"${i ? ' loading="lazy"' : ""}></button>`).join("\n          ");
  const tabs = t.tour.map((x, i) =>
    `<button type="button" aria-current="${i === 0}"><b>${esc(x.title)}</b><span>${esc(x.body)}</span></button>`).join("\n            ");
  const cards = (list, classes = []) => list.map((x, i) =>
    `<article class="card${classes[i] ?? ""}"><h3>${esc(x.title)}</h3><p>${esc(x.body)}</p></article>`).join("\n        ");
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
      var wanted = localStorage.getItem("wechatSiteLang") || (navigator.languages || [navigator.language])[0] || "en";
      if (!/^en\\b/i.test(wanted)) document.documentElement.classList.add("i18n-wait");
    } catch (e) {}
  </script>
  <link rel="stylesheet" href="../extension.css">
  <style>
    :root{--green:#06803f;--green-night:#075a2e;--mint:#4bd287}
    :lang(zh) h1{word-break:normal}
    :lang(ja) h1{word-break:auto-phrase}
    .use{display:flex;flex-wrap:wrap;gap:48px 56px;padding-bottom:72px}
    .use>div{flex:1 1 380px}
    .use :is(ol,ul){margin:20px 0 0;padding-inline-start:1.4em;font-size:1.05rem}
    .use li{margin-top:10px;padding-inline-start:4px}
    .use li::marker{color:var(--accent);font-weight:700}
    .use p{margin-top:18px;color:var(--muted)}
    #faq{grid-template-columns:repeat(3,minmax(0,1fr))}
    #faq .card{justify-content:flex-start;gap:10px}
    @media(max-width:1000px){#faq{grid-template-columns:repeat(2,minmax(0,1fr))}#formats .card:first-child{grid-column:span 2}}
    @media(max-width:600px){:lang(zh) h1{font-size:min(2.2rem,7.6vw)}#faq{grid-template-columns:minmax(0,1fr)}#formats .card:first-child{grid-column:auto}}
  </style>
</head>
<body>
  <nav class="top">
    <div class="wrap">
      <a class="brand" href="./"><img src="images/icon.svg" alt="" width="30" height="30"><span data-t="title">${esc(t.title)}</span></a>
      <select id="lang" aria-label="Language">${options}</select>
    </div>
  </nav>

  <header class="hero">
    <div class="wrap">
      <div class="pitch">
        <h1 data-t="headline">${esc(t.headline)}</h1>
        <p class="lead" data-t="lead">${esc(t.lead)}</p>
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
      <h2 data-t="formatsTitle">${esc(t.formatsTitle)}</h2>
      <div class="cards" id="formats" data-cards="formats">
        ${cards(t.formats, [" wide strong", " tint", " tint"])}
      </div>
    </section>

    <section class="use wrap">
      <div>
        <h2 data-t="stepsTitle">${esc(t.stepsTitle)}</h2>
        <ol data-list="steps">${items(t.steps)}</ol>
        <p data-t="stepsEnd">${esc(t.stepsEnd)}</p>
      </div>
      <div>
        <h2 data-t="detailsTitle">${esc(t.detailsTitle)}</h2>
        <ul data-list="details">${items(t.details)}</ul>
      </div>
    </section>

    <section class="privacy">
      <div class="wrap">
        <div class="say">
          <h2 data-t="privacyTitle">${esc(t.privacyTitle)}</h2>
          <p data-t="privacy">${esc(t.privacy)}</p>
          <a href="privacy.html" data-t="privacyLink">${esc(t.privacyLink)}</a>
        </div>
        <ul data-list="promises">${items(t.promises)}</ul>
      </div>
    </section>

    <section class="more wrap">
      <h2 data-t="faqTitle">${esc(t.faqTitle)}</h2>
      <div class="cards" id="faq" data-cards="faq">
        ${cards(t.faq)}
      </div>
    </section>
  </main>

  <footer>
    <div class="wrap">
      <a href="../support.html?app=wechat" data-t="support">${esc(t.support)}</a>
      <a href="privacy.html" data-t="privacyLink">${esc(t.privacyLink)}</a>
      <a href="https://github.com/eugland/apps">GitHub</a>
      <p data-t="note">${esc(t.note)}</p>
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
const problems = [];
for (const locale of locales) {
  const t = translation(locale, parseListing(await readFile(path.join(SRC, `listing/${locale}.txt`), "utf8"), locale));
  outputs.set(`lang/${t.lang}.json`, JSON.stringify(t, null, 2) + "\n");
  if (locale === "en") outputs.set("index.html", page(t));
  for (const n of SHOTS) {
    const file = `${t.images}screenshot-${n}.webp`;
    if (!existsSync(path.join(APP, file))) problems.push(`missing ${file}`);
  }
}
await mkdir(path.join(APP, "lang"), { recursive: true });
const leftovers = (await readdir(path.join(APP, "lang"))).filter((f) => !outputs.has(`lang/${f}`));

if (check) {
  for (const [file, content] of outputs) {
    const current = existsSync(path.join(APP, file)) ? await readFile(path.join(APP, file), "utf8") : "";
    if (current !== content) problems.push(`${file} is out of date`);
  }
  for (const f of leftovers) problems.push(`lang/${f} is not a language in messages.json`);
} else {
  for (const [file, content] of outputs) await writeFile(path.join(APP, file), content);
  for (const f of leftovers) await rm(path.join(APP, "lang", f));
}
if (problems.length) {
  console.error(problems.join("\n"));
  if (check) console.error("Run: node wechat/src/build.mjs");
  process.exit(1);
}
console.log(check ? `The page and ${locales.length} languages are up to date.` : `Wrote the page and ${locales.length} languages.`);
