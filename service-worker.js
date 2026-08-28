const MENU_ID = "convert-to-jpg";

chrome.runtime.onInstalled.addListener(createContextMenu);
chrome.runtime.onStartup.addListener(createContextMenu);

function createContextMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: "Save image as JPG",
      contexts: ["image"]
    });
  });
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== MENU_ID || !info.srcUrl) return;

  // Important: request() is called immediately from the context-menu
  // user gesture. Do not put await/async permission checks before it.
  let imageUrl;
  try {
    imageUrl = new URL(info.srcUrl);
  } catch {
    console.error("WebP to JPG conversion failed: Invalid image URL.");
    return;
  }

  if (!["http:", "https:"].includes(imageUrl.protocol)) {
    console.error("WebP to JPG conversion failed: Unsupported image URL.");
    return;
  }

  const originPattern = `${imageUrl.protocol}//${imageUrl.host}/*`;

  chrome.permissions.request({ origins: [originPattern] }, (granted) => {
    if (chrome.runtime.lastError) {
      console.error(
        "WebP to JPG conversion failed:",
        chrome.runtime.lastError.message
      );
      return;
    }

    if (!granted) {
      console.error(
        `WebP to JPG conversion failed: Permission was not granted for ${originPattern}`
      );
      return;
    }

    // Permission has now been granted, so the asynchronous network work
    // happens after the permission request has completed.
    processImage(info.srcUrl).catch((error) => {
      console.error("WebP to JPG conversion failed:", error);
    });
  });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "convert") return;

  (async () => {
    try {
      const url = await convertAndDownload(message.dataUrl, message.filename);
      sendResponse({ ok: true, url });
    } catch (error) {
      sendResponse({
        ok: false,
        error: error.message || "Conversion failed."
      });
    }
  })();

  return true;
});

async function processImage(srcUrl) {
  const dataUrl = await fetchImageAsDataUrl(srcUrl);
  await convertAndDownload(dataUrl, getBaseName(srcUrl));
}

async function fetchImageAsDataUrl(url) {
  const response = await fetch(url, {
    credentials: "omit",
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error(`Image request failed (${response.status}).`);
  }

  const blob = await response.blob();

  if (!blob.type.startsWith("image/")) {
    throw new Error("URL did not return an image.");
  }

  return blobToDataUrl(blob);
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image."));
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(blob);
  });
}

function getBaseName(url) {
  try {
    const pathname = new URL(url).pathname;
    const name = decodeURIComponent(pathname.split("/").pop() || "image");
    return name.replace(/\.[^/.]+$/, "") || "image";
  } catch {
    return "image";
  }
}

async function convertAndDownload(dataUrl, originalName) {
  const offscreenUrl = chrome.runtime.getURL("offscreen.html");

  const contexts = await chrome.runtime.getContexts({
    contextTypes: ["OFFSCREEN_DOCUMENT"],
    documentUrls: [offscreenUrl]
  });

  if (!contexts.length) {
    await chrome.offscreen.createDocument({
      url: "offscreen.html",
      reasons: ["BLOBS"],
      justification: "Convert WebP images locally."
    });
  }

  const result = await chrome.runtime.sendMessage({
    type: "offscreen-convert",
    dataUrl
  });

  if (!result?.ok) {
    throw new Error(result?.error || "Conversion failed.");
  }

  const filename = `${sanitizeName(originalName)}.jpg`;

  const downloadId = await chrome.downloads.download({
    url: result.dataUrl,
    filename,
    saveAs: true,
    conflictAction: "uniquify"
  });

  return String(downloadId);
}

function sanitizeName(name) {
  const base = String(name || "image").replace(/\.[^/.]+$/, "");
  const safe = base
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "_")
    .trim();

  return safe.slice(0, 150) || "image";
}
