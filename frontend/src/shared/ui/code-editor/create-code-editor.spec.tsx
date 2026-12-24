import { redo, undo } from '@codemirror/commands';
import { EditorView } from '@codemirror/view';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCodeEditor, type CodeEditorController } from './create-code-editor';

const DOC = 'fn uno() {}\nfn dos() {}\nfn tres() {}';

let mounted: CodeEditorController | null = null;

function openEditor(doc: string = DOC, maxLength = 100) {
  const parent = document.body.appendChild(document.createElement('div'));
  const onChange = vi.fn();
  mounted = createCodeEditor(parent, {
    language: 'rust',
    doc,
    maxLength,
    label: 'Editor',
    onChange,
    onRun: () => undefined,
    onEscape: () => undefined,
  });
  const view = EditorView.findFromDOM(parent.querySelector('.cm-editor')!)!;
  return { editor: mounted, view, onChange, text: () => view.state.doc.toString() };
}

afterEach(() => {
  mounted?.destroy();
  mounted = null;
  document.body.replaceChildren();
});

describe('syncText: the editor follows the stored draft', () => {
  it('makes no transaction for the text it already shows', () => {
    const { editor, view } = openEditor();
    const dispatch = vi.spyOn(view, 'dispatch');

    editor.syncText(DOC);
    editor.syncText(DOC.replaceAll('\n', '\r\n'));

    expect(dispatch).not.toHaveBeenCalled();
  });

  it('shows another text without saying the student wrote it, and without taking the focus', () => {
    const { editor, onChange, text } = openEditor();
    const button = document.body.appendChild(document.createElement('button'));
    button.focus();

    editor.syncText('fn otro() {}');

    expect(text()).toBe('fn otro() {}');
    expect(onChange).not.toHaveBeenCalled();
    expect(button).toHaveFocus();
  });

  it('replaces only what changed, so the cursor on another line stays', () => {
    const { editor, view, text } = openEditor();
    view.dispatch({ selection: { anchor: 3 } });
    const update = vi.spyOn(view, 'update');

    editor.syncText('fn uno() {}\nfn DOS() {}\nfn tres() {}');

    const changes: [number, number, string][] = [];
    for (const transaction of update.mock.calls[0][0])
      transaction.changes.iterChanges((from, to, _fromB, _toB, inserted) =>
        changes.push([from, to, inserted.toString()]),
      );
    expect(changes).toEqual([[15, 18, 'DOS']]);
    expect(view.state.selection.main.head).toBe(3);
    expect(text()).toBe('fn uno() {}\nfn DOS() {}\nfn tres() {}');
  });

  it.each([
    ['aaaa', 'aa'],
    ['aa', 'aaaa'],
    ['abcabc', 'abc'],
    ['', 'abc'],
    ['abc', ''],
  ])('goes from %j to %j when the common start and end overlap', (from, to) => {
    const { editor, text } = openEditor(from);

    editor.syncText(to);

    expect(text()).toBe(to);
  });

  it('can be undone, and that change is one of the student', () => {
    const { editor, view, onChange, text } = openEditor();
    editor.syncText('fn otro() {}');

    undo(view);

    expect(text()).toBe(DOC);
    expect(onChange).toHaveBeenLastCalledWith(DOC);
    redo(view);
    expect(onChange).toHaveBeenLastCalledWith('fn otro() {}');
  });

  it('is a step of its own: undoing it keeps what was typed just before', () => {
    const { editor, view, text } = openEditor('a');
    view.dispatch({ changes: { from: 1, insert: 'b' }, userEvent: 'input.type' });
    editor.syncText('abc');

    undo(view);

    expect(text()).toBe('ab');
  });

  it('shows a stored draft longer than the limit of the keyboard', () => {
    const { editor, text } = openEditor('corto', 10);

    editor.syncText('un texto bastante largo');

    expect(text()).toBe('un texto bastante largo');
  });
});
