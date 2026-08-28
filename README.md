# WebP to JPG — Local

A Chrome extension that converts WebP images to JPG entirely on your device. No uploads, no analytics, no external requests.

## Features

- **Drag & drop or file picker** — drop one or more `.webp` files into the popup, or click to browse.
- **Batch conversion** — convert multiple WebP files at once.
- **Right-click conversion** — right-click any image on a page and choose **Save image as JPG**.
- **Fixed 100% JPEG quality** — no lossy settings to fiddle with.
- **100% local** — conversion happens in an offscreen document using the Canvas API. Nothing ever leaves your browser.

## Installation

### From source (unpacked)

1. Download or clone this repository.
2. Open `chrome://extensions` in Chrome.
3. Enable **Developer mode** (top right).
4. Click **Load unpacked** and select the extension folder.

## Usage

**Popup:**
1. Click the extension icon in the toolbar.
2. Drop one or more WebP images, or click the dropzone to browse.
3. Click **Convert & Download**.

**Right-click:**
1. Right-click any image on a webpage.
2. Select **Save image as JPG**.
3. If Chrome hasn't asked for permission for that site before, it will prompt you to allow access to that image's origin. This request is triggered directly by your click, so it only ever applies to the site you're on.

## Permissions

| Permission | Why it's needed |
|---|---|
| `downloads` | Save the converted JPG to your downloads folder. |
| `contextMenus` | Add the "Save image as JPG" right-click option. |
| `offscreen` | Run the Canvas-based conversion in an offscreen document (service workers can't access Canvas directly). |
| `optional_host_permissions` (`http://*/*`, `https://*/*`) | Requested per-site, only when you right-click an image on that site, to fetch the image data for conversion. |

No permissions are requested up front beyond what's needed to run the extension — host access is requested on demand, one origin at a time.

## Privacy

- No third-party conversion server.
- No analytics or tracking.
- No remote code — all JavaScript ships in the extension package.
- Images never leave your browser during conversion.

## How it works

1. The popup or context-menu handler reads the WebP image as a data URL.
2. That data URL is sent to an offscreen document (`offscreen.html` / `offscreen.js`).
3. The offscreen document decodes the image with `createImageBitmap`, draws it onto an `OffscreenCanvas` with a white background (JPEG has no alpha channel), and re-encodes it as JPEG via `canvas.convertToBlob`.
4. The resulting JPG is handed back to the service worker, which triggers a download.

## Development

The extension has no build step — it's plain HTML/CSS/JS using Manifest V3.

```
.
├── manifest.json
├── popup.html / popup.css / popup.js   # Toolbar popup UI
├── service-worker.js                   # Background logic, context menu, downloads
├── offscreen.html / offscreen.js       # Canvas-based WebP → JPG conversion
└── icons/                              # Extension icons
```

## License

This project is licensed under the [MIT License](https://github.com/habibahsan/webp-to-jpg/blob/main/LICENSE).


