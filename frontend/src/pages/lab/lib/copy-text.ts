export async function copyText(text: string, notify: (message: string) => void): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    notify('Código copiado. Incluye las pruebas.');
  } catch {
    const buffer = document.createElement('textarea');
    buffer.value = text;
    buffer.className = 'lab-copy-buffer';
    document.body.appendChild(buffer);
    buffer.select();
    let success = false;
    try {
      success = document.execCommand('copy');
    } catch (error) {
      void error; /* Selection fallback remains available below. */
    }
    buffer.remove();
    notify(
      success
        ? 'Código copiado.'
        : 'No se pudo copiar automáticamente. Probá seleccionar el texto.',
    );
  }
}
