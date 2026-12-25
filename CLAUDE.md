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
  - CI (`.github/workflows/new-tab.yml`) fails when either landing page or a language file is out of date.
- `wechat/` — WeChat rednote Image Post Downloader (landing + privacy)
  - The landing page works like New Tab's: one URL in 51 languages, generated. `wechat/i18n.js` swaps in the
    language from `wechat/lang/<language>.json`. Edit `wechat/src/`, then run `node wechat/src/build.mjs`.
  - `wechat/src/listing/`, `messages.json`, `captions.json` and `images/i18n/` come from the extension repo: run
    `python scripts/sync-site.py <this repo>` there. Button words come from `new-tab/src/`, shared by both pages.
  - `privacy.html` is written by hand in three languages, one `<main data-lang>` block each, switched by
    `wechat/lang.js`. Change all three together.

## Store buttons
Both extensions are on Chrome and Edge. Firefox shows "Coming soon" until Mozilla approves them. Then put the
address in `STORES` in `new-tab/src/build.mjs` or `wechat/src/build.mjs` and run that build.

## Source repos (the actual extension code)
- New Tab: https://github.com/eugland/most-used-newtab
- WeChat Image Downloader: `wx-image-downloader`

## Important
- The **privacy policy** each extension submits to the Chrome Web Store points
  at a URL in this repo (e.g. `https://eugland.github.io/apps/wechat/privacy.html`).
  Do not move or rename these paths without updating the Store listing.
- When an extension changes its permissions or data handling, update the
  matching `*/privacy.html` and `*/index.html` here.
