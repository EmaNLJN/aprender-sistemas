import { useRef } from 'react';
import { copyText } from '../lib/copy-text';
import { entryText } from '../model/link-texts';
import type { InviteEntry } from '../model/types';
import CopyStatus, { type CopyNotice } from './CopyStatus';

interface LinkResultProps {
  readonly entry: InviteEntry;
  readonly notice: CopyNotice | null;
  onCopied(copied: boolean): void;
}

const LinkResult = ({ entry, notice, onCopied }: LinkResultProps) => {
  const fieldRef = useRef<HTMLInputElement>(null);
  const { email, link } = entry;
  const copy = async (url: string): Promise<void> => {
    const copied = await copyText(url);
    if (!copied) {
      fieldRef.current?.focus();
      fieldRef.current?.select();
    }
    onCopied(copied);
  };
  return (
    <li>
      <p>
        <strong>{email}</strong> · {entryText(entry)}
      </p>
      {link === null ? null : (
        <div className="form-control">
          <input
            ref={fieldRef}
            className="form-input"
            readOnly
            value={link.url}
            aria-label={`Enlace de ${email}`}
          />
          <button
            type="button"
            className="button secondary small"
            aria-label={`Copiar el enlace de ${email}`}
            onClick={() => void copy(link.url)}
          >
            Copiar
          </button>
        </div>
      )}
      <CopyStatus notice={notice} target={email} />
    </li>
  );
};

export default LinkResult;
