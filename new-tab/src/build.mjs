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
  const blocks = text.trim().split(/\n\s*\n/);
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
    features: listing.features.map(({ title, body }) => ({ title, body })),
    shots: s.shots,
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
    `<figure><img src="${t.images}${file}" data-file="${file}" alt="${esc(t.captions[i])}" width="1280" height="800" loading="lazy"><figcaption>${esc(t.captions[i])}</figcaption></figure>`).join("\n        ");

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
  <header>
    <div class="wrap">
      <img class="icon" src="images/icon.svg" alt="" width="88" height="88">
      <h1 data-t="title">${esc(t.title)}</h1>
      <p class="lead" data-t="lead">${esc(t.lead)}</p>
      <a class="btn" id="cta" data-t="cta" href="${STORE}?hl=${t.lang}" target="_blank" rel="noopener">${esc(t.cta)}</a>
    </div>
  </header>

  <section class="demo">
    <div class="wrap">
      <h2 data-t="demo">${esc(t.demo)}</h2>
      <video id="demo" controls playsinline preload="metadata" poster="${t.images}demo-poster.jpg">
        <source src="${t.images}demo.webm" type="video/webm">
        <source src="${t.images}demo.mp4" type="video/mp4">
      </video>
    </div>
  </section>

  <section>
    <div class="wrap">
      <h2 class="eyebrow" data-t="featuresTitle">${esc(t.featuresTitle)}</h2>
      <div class="features" id="features">
        ${cards}
      </div>
    </div>
  </section>

  <section>
    <div class="wrap">
      <h2 data-t="shots">${esc(t.shots)}</h2>
      <div class="shots" id="shots">
        ${figures}
      </div>
    </div>
  </section>

  <section>
    <div class="wrap">
      <div class="privacy">
        <h2 class="eyebrow" data-t="privacyTitle">${esc(t.privacyTitle)}</h2>
        <p data-t="privacy">${esc(t.privacy)}</p>
        <a href="privacy.html" data-t="privacyLink">${esc(t.privacyLink)}</a>
      </div>
    </div>
  </section>

  <footer>
    <div class="wrap">
      <a href="../support.html?app=new-tab" data-t="support">${esc(t.support)}</a>
      <a href="privacy.html" data-t="privacyLink">${esc(t.privacyLink)}</a>
      <a href="https://github.com/eugland/apps">GitHub</a>
      <div><select id="lang" aria-label="Language">${options}</select></div>
    </div>
  </footer>
  <script src="i18n.js"></script>
</body>
</html>
`;
}

const STYLE = `  <style>
    :root{
      color-scheme:light dark;
      --bg:#f6f7f9; --surface:#fff; --border:#e2e6ee; --ink:#202124; --muted:#5f6368; --accent:#1a73e8;
      --shadow:0 10px 30px rgba(20,40,80,.10);
      font:16px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",sans-serif;
    }
    @media(prefers-color-scheme:dark){
      :root{--bg:#202124; --surface:#2b2c2f; --border:#3c4043; --ink:#e8eaed; --muted:#bdc1c6; --accent:#8ab4f8; --shadow:0 10px 30px rgba(0,0,0,.35)}
    }
    *{box-sizing:border-box}
    .i18n-wait body{visibility:hidden}
    body{margin:0;background:var(--bg);color:var(--ink)}
    a{color:var(--accent);text-decoration:none}
    a:hover{text-decoration:underline}
    .wrap{max-width:960px;margin:0 auto;padding:0 24px}
    img,video{max-width:100%;height:auto;display:block}
    header{padding:72px 0 48px;text-align:center}
    .icon{width:88px;height:88px;border-radius:20px;margin:0 auto 24px;box-shadow:var(--shadow)}
    h1{font-size:clamp(2rem,6vw,3.2rem);line-height:1.1;letter-spacing:-.03em;margin:0 0 16px}
    .lead{color:var(--muted);font-size:clamp(1.05rem,2.5vw,1.25rem);max-width:680px;margin:0 auto}
    .btn{display:inline-flex;align-items:center;gap:10px;margin-top:32px;padding:16px 34px;border-radius:999px;font-weight:700;font-size:1.08rem;background:var(--accent);color:#fff;box-shadow:0 8px 24px rgba(26,115,232,.35)}
    .btn:hover{text-decoration:none;transform:translateY(-1px)}
    @media(prefers-color-scheme:dark){.btn{color:#202124}}
    section{padding:48px 0}
    h2{font-size:clamp(1.4rem,4vw,1.9rem);letter-spacing:-.02em;margin:0 0 24px;text-align:center}
    .eyebrow{text-transform:uppercase;letter-spacing:.08em;font-size:.9rem;color:var(--muted)}
    .demo video{width:100%;border-radius:20px;box-shadow:var(--shadow);border:1px solid var(--border);background:#111}
    .features{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px}
    .card{background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:20px}
    .card h3{margin:0 0 6px;font-size:1.02rem}
    .card p{margin:0;color:var(--muted);font-size:.96rem}
    .shots{display:grid;gap:40px}
    figure{margin:0}
    figure img{border-radius:16px;box-shadow:var(--shadow);border:1px solid var(--border)}
    figcaption{margin-top:12px;color:var(--muted);text-align:center}
    .privacy{background:var(--surface);border:1px solid var(--border);border-radius:20px;padding:36px;text-align:center}
    .privacy p{color:var(--muted);max-width:640px;margin:0 auto 16px}
    footer{border-top:1px solid var(--border);padding:32px 0 56px;text-align:center;color:var(--muted);font-size:.92rem}
    footer a{margin:0 10px}
    footer select{margin-top:16px;font:inherit;padding:6px 10px;border-radius:8px;border:1px solid var(--border);background:var(--surface);color:var(--ink)}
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
