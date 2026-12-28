// Copying and saving text. The desktop app does both natively, since its web
// view cancels link downloads and may refuse the clipboard.

export async function copyText(text: string): Promise<void> {
  if (window.electronAPI?.copyText) return window.electronAPI.copyText(text);
  if (!navigator.clipboard) throw new Error("No clipboard access");
  await navigator.clipboard.writeText(text);
}

/** Resolves to the name the file was saved under, or null if the save dialog was closed. */
export async function downloadFile(content: string, name: string, type: string): Promise<string | null> {
  if (window.electronAPI?.saveTextFile) return window.electronAPI.saveTextFile(name, content);
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return name;
}
