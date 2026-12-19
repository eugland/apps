#!/usr/bin/env node
// Builds the New Tab landing page in every language: new-tab/index.html is
// English and new-tab/<language>/index.html the rest. The listing texts and
// messages.json come from the extension repo (its scripts/sync-site.mjs);
// strings.json holds the few words only the website needs.
//
//   node new-tab/src/build.mjs           write the pages
//   node new-tab/src/build.mjs --check   fail if a page is out of date

import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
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
const dirOf = (locale) => (locale === "en" ? "" : `${tag(locale)}/`);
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

function page(locale, listing) {
  const s = strings[locale];
  const m = messages[locale];
  if (!s) throw new Error(`${locale}: missing from strings.json`);
  const up = locale === "en" ? "" : "../";
  const shots = `${up}images/i18n/${locale}/`;
  const alternates = locales.map((other) =>
    `<link rel="alternate" hreflang="${tag(other)}" href="${SITE}${dirOf(other)}">`).join("\n  ");
  const options = locales.map((other) =>
    `<option value="${up}${dirOf(other) || "./"}" lang="${tag(other)}"${other === locale ? " selected" : ""}>${esc(nativeName(other))}</option>`).join("");
  const cards = listing.features.map((f) =>
    `<div class="card"><h3>${esc(f.title)}</h3>${f.body ? `<p>${esc(f.body)}</p>` : ""}</div>`).join("\n        ");
  const figures = SHOTS.map(([file, bullet]) => {
    const caption = esc(listing.features[bullet].full);
    return `<figure><img src="${shots}${file}" alt="${caption}" width="1280" height="800" loading="lazy"><figcaption>${caption}</figcaption></figure>`;
  }).join("\n        ");

  return `<!doctype html>
<html lang="${tag(locale)}" dir="${RTL.has(locale) ? "rtl" : "ltr"}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${esc(m.extName)}</title>
  <meta name="description" content="${esc(m.extDescription)}">
  <link rel="canonical" href="${SITE}${dirOf(locale)}">
  ${alternates}
  <link rel="alternate" hreflang="x-default" href="${SITE}">
  <link rel="icon" href="${up}images/icon.svg" type="image/svg+xml">
  <style>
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
  </style>
</head>
<body>
  <header>
    <div class="wrap">
      <img class="icon" src="${up}images/icon.svg" alt="" width="88" height="88">
      <h1>${esc(m.extName)}</h1>
      <p class="lead">${esc(listing.intro)}</p>
      <a class="btn" href="${STORE}?hl=${tag(locale)}" target="_blank" rel="noopener">${esc(s.cta)}</a>
    </div>
  </header>

  <section class="demo">
    <div class="wrap">
      <h2>${esc(s.demo)}</h2>
      <video controls playsinline preload="metadata" poster="${shots}demo-poster.jpg">
        <source src="${shots}demo.webm" type="video/webm">
        <source src="${shots}demo.mp4" type="video/mp4">
      </video>
    </div>
  </section>

  <section>
    <div class="wrap">
      <h2 class="eyebrow">${esc(listing.featuresTitle)}</h2>
      <div class="features">
        ${cards}
      </div>
    </div>
  </section>

  <section>
    <div class="wrap">
      <h2>${esc(s.shots)}</h2>
      <div class="shots">
        ${figures}
      </div>
    </div>
  </section>

  <section>
    <div class="wrap">
      <div class="privacy">
        <h2 class="eyebrow">${esc(listing.privacyTitle)}</h2>
        <p>${esc(listing.privacy)}</p>
        <a href="${up}privacy.html">${esc(m.privacyLink)}</a>
      </div>
    </div>
  </section>

  <footer>
    <div class="wrap">
      <a href="${up}../support.html?app=new-tab">${esc(s.support)}</a>
      <a href="${up}privacy.html">${esc(m.privacyLink)}</a>
      <a href="https://github.com/eugland/apps">GitHub</a>
      <div><select aria-label="Language" onchange="localStorage.setItem('newTabSiteLang', this.selectedOptions[0].lang); location.href = this.value">${options}</select></div>
    </div>
  </footer>
${locale === "en" ? `
  <script>
    (function () {
      if (localStorage.getItem("newTabSiteLang")) return;
      var have = ${JSON.stringify(locales.map(tag))};
      var wanted = navigator.languages || [navigator.language];
      for (var i = 0; i < wanted.length; i++) {
        var code = wanted[i];
        var match = have.indexOf(code) >= 0 ? code
          : /^zh-(TW|HK|MO)|Hant/i.test(code) ? "zh-TW"
          : /^zh/i.test(code) ? "zh-CN"
          : /^pt-BR/i.test(code) ? "pt-BR"
          : /^pt/i.test(code) ? "pt-PT"
          : /^(nb|nn)\\b/i.test(code) ? "no"
          : have.indexOf(code.split("-")[0]) >= 0 ? code.split("-")[0] : "";
        if (match === "en") return;
        if (match) { location.replace(match + "/" + location.search + location.hash); return; }
      }
    })();
  </script>
` : ""}</body>
</html>
`;
}

const check = process.argv.includes("--check");
const stale = [];
for (const locale of locales) {
  const listing = parseListing(await readFile(path.join(SRC, `listing/${locale}.txt`), "utf8"), locale);
  const html = page(locale, listing);
  for (const ref of html.matchAll(/(?:src|poster|href)="((?:\.\.\/)*images\/[^"]+)"/g)) {
    if (!existsSync(path.resolve(APP, dirOf(locale), ref[1]))) stale.push(`${locale}: missing ${ref[1]}`);
  }
  const file = path.join(APP, dirOf(locale), "index.html");
  if (check) {
    const current = existsSync(file) ? await readFile(file, "utf8") : "";
    if (current !== html) stale.push(`${path.relative(APP, file)} is out of date`);
  } else {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, html);
  }
}
const extra = (await readdir(APP, { withFileTypes: true }))
  .filter((d) => d.isDirectory() && d.name !== "src" && /^[a-z]{2,3}(-[A-Z]{2})?$/.test(d.name) && !locales.map(tag).includes(d.name));
for (const d of extra) stale.push(`${d.name}/ is not a language in messages.json`);
if (stale.length) {
  console.error(stale.join("\n"));
  if (check) console.error("Run: node new-tab/src/build.mjs");
  process.exit(1);
}
console.log(check ? `All ${locales.length} pages are up to date.` : `Wrote ${locales.length} pages.`);
