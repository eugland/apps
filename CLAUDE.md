# CLAUDE.md — apps (landing pages & privacy policies)

This repo is the **public website** (GitHub Pages) for eugland's Chrome
extensions. It hosts each extension's landing page and **privacy policy** only —
extension source code lives elsewhere.

Live: https://eugland.github.io/apps/

## Layout
- `index.html` — hub linking each app
- `new-tab/` — Most Visited & Recent: New Tab (landing + privacy)
  - The landing page exists in 51 languages: `new-tab/index.html` (English) and
    `new-tab/<language>/index.html`. They are generated: edit `new-tab/src/`,
    then run `node new-tab/src/build.mjs`. Never edit the generated pages.
  - `new-tab/src/listing/`, `messages.json` and `images/i18n/` come from the
    extension repo: run `node scripts/sync-site.mjs <this repo>` there.
    `strings.json` holds the few words only the website needs.
  - CI (`.github/workflows/new-tab.yml`) fails when a page is out of date.
- `wechat/` — WeChat Image Downloader (landing + privacy)

## Source repos (the actual extension code)
- New Tab: https://github.com/eugland/most-used-newtab
- WeChat Image Downloader: `wx-image-downloader`

## Important
- The **privacy policy** each extension submits to the Chrome Web Store points
  at a URL in this repo (e.g. `https://eugland.github.io/apps/wechat/privacy.html`).
  Do not move or rename these paths without updating the Store listing.
- When an extension changes its permissions or data handling, update the
  matching `*/privacy.html` and `*/index.html` here.
