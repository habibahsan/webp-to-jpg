const $ = (selector) => document.querySelector(selector);

const fileInput = $("#fileInput");
const dropzone = $("#dropzone");
const fileList = $("#fileList");
const convertButton = $("#convertButton");
const status = $("#status");

let files = [];

function isWebP(file) {
  return file.type === "image/webp" || /\.webp$/i.test(file.name);
}

function renderFiles() {
  fileList.replaceChildren();

  for (const file of files) {
    const row = document.createElement("div");
    row.className = "file-item";

    const name = document.createElement("span");
    name.textContent = file.name;

    const size = document.createElement("span");
    size.textContent = `${Math.ceil(file.size / 1024)} KB`;

    row.append(name, size);
    fileList.append(row);
  }

  convertButton.disabled = files.length === 0;
}

function addFiles(selected) {
  const valid = [...selected].filter(isWebP);

  if (!valid.length) {
    status.textContent = "Please choose WebP images.";
    return;
  }

  files = [...files, ...valid];
  renderFiles();
  status.textContent = `${valid.length} WebP image(s) selected.`;
}

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

async function convertAll() {
  convertButton.disabled = true;
  status.textContent = "Converting…";

  try {
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const dataUrl = await readAsDataUrl(file);

      const response = await chrome.runtime.sendMessage({
        type: "convert",
        dataUrl,
        filename: file.name
      });

      if (!response?.ok) {
        throw new Error(response?.error || "Conversion failed.");
      }

      status.textContent = `Converted ${i + 1} of ${files.length}.`;
    }

    status.textContent = `Done — ${files.length} image(s) saved.`;
  } catch (error) {
    status.textContent = error.message || "Conversion failed.";
  } finally {
    convertButton.disabled = files.length === 0;
  }
}

dropzone.addEventListener("click", () => fileInput.click());

dropzone.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    fileInput.click();
  }
});

fileInput.addEventListener("change", (event) => {
  addFiles(event.target.files);
  event.target.value = "";
});

for (const event of ["dragenter", "dragover"]) {
  dropzone.addEventListener(event, (e) => {
    e.preventDefault();
    dropzone.classList.add("dragging");
  });
}

for (const event of ["dragleave", "drop"]) {
  dropzone.addEventListener(event, (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragging");
  });
}

dropzone.addEventListener("drop", (event) => {
  addFiles(event.dataTransfer.files);
});

convertButton.addEventListener("click", convertAll);
