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

/** A game file. @returns {Promise<string|null>} its content, null when cancelled */
export const pickText = async () => (await pickFile('.json,application/json'))?.text() ?? null;

/** @param {string} accept as for an input @returns {Promise<File|null>} null when cancelled */
export function pickFile(accept) {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.hidden = true;
    input.onchange = () => {
      input.remove();
      resolve(input.files?.[0] ?? null);
    };
    input.oncancel = () => {
      input.remove();
      resolve(null);
    };
    document.body.append(input); // iOS ignores inputs outside the page
    input.click();
  });
}
