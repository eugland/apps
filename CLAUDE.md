# CLAUDE.md — apps (landing pages & privacy policies)

This repo is the **public website** (GitHub Pages) for eugland's Chrome
extensions. It hosts each extension's landing page and **privacy policy** only —
extension source code lives elsewhere.

Live: https://eugland.github.io/apps/

## Layout
- `index.html` — hub linking each app
- `extension.css`, `extension.js`, `images/` — look, screenshot slider and browser logos shared by both landing pages
- `new-tab/` — Most Visited & Recent: New Tab (landing + privacy)
  - The landing page has one URL in 51 languages. `new-tab/index.html` is the
    English page; `new-tab/i18n.js` swaps in the visitor's browser language (or
    the one they picked) from `new-tab/lang/<language>.json`. Never put a
    language in the URL path. The page and the JSON files are generated: edit
    `new-tab/src/`, then run `node new-tab/src/build.mjs`.
  - `new-tab/src/listing/`, `messages.json`, `captions.json` and `images/i18n/` come from the
    extension repo: run `node scripts/sync-site.mjs <this repo>` there.
    `strings.json` holds the few words only the website needs.
  - CI (`.github/workflows/new-tab.yml`) fails when the page or a language file is out of date.
- `wechat/` — WeChat rednote Image Post Downloader (landing + privacy)
  - One URL in three languages (English, Simplified Chinese, Traditional Chinese). `wechat/lang.js` picks the
    visitor's browser language or the one chosen in the menu. Landing page words are in `wechat/strings.js`;
    `privacy.html` holds one `<main data-lang>` block per language. Change all three languages together.
  - Screenshots in `wechat/images/<language>/shot-*.png` are the store screenshots from the extension repo.

## Store buttons
Both extensions are on Chrome and Edge. Firefox shows "Coming soon" until Mozilla approves them. Then, for New Tab,
put the address in `STORES` in `new-tab/src/build.mjs` and build; for WeChat, edit the Firefox tile in `wechat/index.html`.

## Source repos (the actual extension code)
- New Tab: https://github.com/eugland/most-used-newtab
- WeChat Image Downloader: `wx-image-downloader`

## Important
- The **privacy policy** each extension submits to the Chrome Web Store points
  at a URL in this repo (e.g. `https://eugland.github.io/apps/wechat/privacy.html`).
  Do not move or rename these paths without updating the Store listing.
- When an extension changes its permissions or data handling, update the
  matching `*/privacy.html` and `*/index.html` here.
