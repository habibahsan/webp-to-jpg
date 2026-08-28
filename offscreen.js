chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "offscreen-convert") return;

  convertWebPToJpg(message.dataUrl).then(
    dataUrl => sendResponse({ ok: true, dataUrl }),
    error => sendResponse({ ok: false, error: error.message || "Conversion failed." })
  );

  return true;
});

async function convertWebPToJpg(dataUrl) {
  if (!String(dataUrl).startsWith("data:image/")) {
    throw new Error("Invalid image data.");
  }

  const blob = await (await fetch(dataUrl)).blob();

  if (blob.type !== "image/webp") {
    throw new Error("Only WebP images are supported.");
  }

  const bitmap = await createImageBitmap(blob);

  if (
    !Number.isFinite(bitmap.width) ||
    !Number.isFinite(bitmap.height) ||
    bitmap.width < 1 ||
    bitmap.height < 1 ||
    bitmap.width > 16384 ||
    bitmap.height > 16384
  ) {
    bitmap.close();
    throw new Error("Image dimensions are not supported.");
  }

  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext("2d", { alpha: false });

  if (!ctx) {
    bitmap.close();
    throw new Error("Canvas is unavailable.");
  }

  // JPEG has no transparency. Transparent WebP pixels become white.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();

  // Fixed maximum JPEG quality.
  const jpgBlob = await canvas.convertToBlob({
    type: "image/jpeg",
    quality: 1
  });

  return blobToDataUrl(jpgBlob);
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not prepare JPG."));
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(blob);
  });
}
