export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob),
    anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface DownloadableFile {
  readonly fileName: string;
  readonly text: string;
}

export function downloadJsonFile(file: DownloadableFile): void {
  downloadBlob(new Blob([file.text], { type: 'application/json' }), file.fileName);
}
