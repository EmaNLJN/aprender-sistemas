import { useEffectEvent, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import {
  createCodeEditor,
  type CodeEditorController,
  type EditorLanguage,
} from './create-code-editor';

export interface CodeEditorHandle {
  focus(): void;
  replaceText(text: string): void;
}

export interface UseCodeEditorOptions {
  language: EditorLanguage;
  text: string;
  maxLength: number;
  label: string;
  onChange: (text: string) => void;
  onRun: () => void;
  onEscape: () => void;
}

export interface CodeEditorBinding {
  hostRef: RefObject<HTMLDivElement | null>;
  editor: CodeEditorHandle;
}

const useCodeEditor = ({
  language,
  text,
  maxLength,
  label,
  onChange,
  onRun,
  onEscape,
}: UseCodeEditorOptions): CodeEditorBinding => {
  const hostRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<CodeEditorController | null>(null);
  const [doc] = useState(text);
  const changed = useEffectEvent((typed: string) => onChange(typed));
  const ran = useEffectEvent(() => onRun());
  const escaped = useEffectEvent(() => onEscape());

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let controller: CodeEditorController;
    try {
      controller = createCodeEditor(host, {
        language,
        doc,
        maxLength,
        label,
        onChange: (typed) => changed(typed),
        onRun: () => ran(),
        onEscape: () => escaped(),
      });
    } catch (error) {
      console.error('No se pudo mostrar el editor de código.', error);
      return;
    }
    controllerRef.current = controller;
    return () => {
      controller.destroy();
      controllerRef.current = null;
    };
  }, [language, doc, maxLength, label]);

  // The stored draft can change without this editor: another device or an imported copy.
  useLayoutEffect(() => {
    controllerRef.current?.syncText(text);
  }, [text]);

  const [editor] = useState<CodeEditorHandle>(() => ({
    focus: () => controllerRef.current?.focus(),
    replaceText: (text) => controllerRef.current?.replaceText(text),
  }));

  return { hostRef, editor };
};

export default useCodeEditor;
