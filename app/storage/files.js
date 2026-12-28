// Files on the device: download and file picker.

/** @param {string} name @param {string} text */
export function downloadText(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000); // some browsers read it late
}

/** @returns {Promise<string|null>} content of the chosen file, null when cancelled */
export function pickText() {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.hidden = true;
    input.onchange = () => {
      input.remove();
      const file = input.files?.[0];
      if (file) file.text().then(resolve, reject);
      else resolve(null);
    };
    input.oncancel = () => {
      input.remove();
      resolve(null);
    };
    document.body.append(input); // iOS ignores inputs outside the page
    input.click();
  });
}
