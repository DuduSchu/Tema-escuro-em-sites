# Penumbra 1.1.1 – source code for review

Dark theme for light websites, plus a contrast check that keeps dark text, icons, fields and pop-ups visible.

## Build environment
- Any OS (built and checked on Linux x64)
- Node.js 22 (checked with v22.24.0), https://nodejs.org/
- No npm packages and no network access are needed. Nothing is minified, bundled or transpiled.

## Build
```
node build.mjs
```
The result is the folder `dist/`, whose files are byte-for-byte identical to the files in the submitted `penumbra-1.1.1.zip`.

## What is generated
Three files come out of a tool. `build.mjs` copies `src/` to `dist/` and runs `convert.mjs`, which creates:

| Output | Input | What happens |
|---|---|---|
| `data/fixes.json` | `original/dynamic-theme-fixes.config` | The per-site fixes list is parsed from text into JSON. It holds only selectors and CSS, no scripts. |
| `vendor/proxy-main.js` | `src/vendor/darkreader.js` | The function `injectProxy` is copied unchanged and wrapped in a few lines of our own code, found in `convert.mjs`. |
| `vendor/darkreader.js` | `src/vendor/darkreader.js` | Line endings become LF and 8 short text replacements are applied. Each one is listed, with its reason, at the end of `convert.mjs`. |

Expected SHA-256:
```
b0d44f9729d9338cd5cde6e4081de6718bd87c7401ec8b08f36224367d54a3fe  dist/data/fixes.json
475a2b2e5d38ed8f92fc5e860955adf6d4b88e39ece40c6e3e110f4c73095b74  dist/vendor/proxy-main.js
80ef0a407085d8ca824df836fffe69a4309f16ede27e0752d2fde2ae8815610a  dist/vendor/darkreader.js
```
Everything else in `src/` is hand-written and shipped as is.

## Third-party code (MIT)
- `src/vendor/darkreader.js`: unmodified `darkreader.js` from npm package `darkreader` 4.9.135
  - https://www.npmjs.com/package/darkreader/v/4.9.135
  - https://registry.npmjs.org/darkreader/-/darkreader-4.9.135.tgz
- `original/dynamic-theme-fixes.config`: unmodified `config/dynamic-theme-fixes.config` from the Dark Reader 4.9.138 release on AMO
  - https://addons.mozilla.org/firefox/downloads/file/5448875/darkreader-4.9.138.xpi
  - Project: https://github.com/darkreader/darkreader

## Linter warning
`dom.openOrClosedShadowRoot is not supported` comes from `vendor/darkreader.js:9016`, a Chrome PDF helper that returns early when `chrome.dom` is missing, as in Firefox.

## Permissions and data
- `<all_urls>`: the theme must run on any site, and the background script downloads cross-origin CSS and images so their colors can be read. These requests omit credentials and refuse local-network addresses when the page is public.
- `content_security_policy`: same as the MV3 default minus `upgrade-insecure-requests`, so CSS and images of http-only sites can be read. The background script itself upgrades http requests to https unless the page is http or a local file.
- `storage`: user settings and a local cache of computed colors for a fixed list of popular sites (`shared/cache.js`). It holds no page text, URLs or account data and is not written in private windows. `menus`: the "reveal this item" context menu entry.
- No data is collected, and there is no remote code.
