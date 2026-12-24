// jsdom implements neither showModal() nor close() (ADR 0008).
export function installDialogMethods(): () => void {
  const { showModal, close } = HTMLDialogElement.prototype;
  HTMLDialogElement.prototype.showModal = function open(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function shut(this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
  return () => Object.assign(HTMLDialogElement.prototype, { showModal, close });
}
