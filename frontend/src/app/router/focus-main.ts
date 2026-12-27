export function focusMain(): void {
  const main = document.getElementById('main');
  // A page that took the focus as it opened keeps it.
  if (main?.contains(document.activeElement) === false) main.focus({ preventScroll: true });
}
