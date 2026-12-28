import { useState } from 'react';
import { useStore } from 'zustand';
import { sessionStore } from '../../../entities/session';
import { copyText } from '../lib/copy-text';
import { copyAllText, entryText, linksOf, linksWarning } from '../model/link-texts';
import { selectMailAvailable } from '../model/mail';
import type { InviteEntry } from '../model/types';
import CopyStatus, { type CopyNotice } from './CopyStatus';
import LinkResult from './LinkResult';

interface LinksStepProps {
  readonly entries: readonly InviteEntry[];
  readonly leaving: boolean;
  onDone(): void;
  onStay(): void;
  onLeave(): void;
}

const EVERY_LINK = 'every-link';
const NOT_COPIED = 'No pudimos copiar: seleccioná el enlace y copialo a mano.';

const focusOnMount = (button: HTMLButtonElement | null): void => button?.focus();

const LinksStep = ({ entries, leaving, onDone, onStay, onLeave }: LinksStepProps) => {
  const mailAvailable = useStore(sessionStore, selectMailAvailable);
  const [notice, setNotice] = useState<CopyNotice | null>(null);
  const links = linksOf(entries);
  const announce = (target: string, copiedText: string, copied: boolean): void =>
    setNotice((last) => ({
      target,
      text: copied ? copiedText : NOT_COPIED,
      attempt: (last?.attempt ?? 0) + 1,
    }));
  const copyEveryLink = async (): Promise<void> => {
    const copied = await copyText(copyAllText(links));
    announce(EVERY_LINK, `Copiamos los ${links.length} enlaces.`, copied);
  };
  return (
    <>
      {links.length === 0 ? null : <p className="admin-warning">{linksWarning(mailAvailable)}</p>}
      <ul className="admin-results">
        {entries.map((entry) => (
          <LinkResult
            key={entry.email}
            entry={entry}
            text={entryText(entry, mailAvailable)}
            notice={notice}
            onCopied={(copied) => announce(entry.email, `Copiado: ${entry.email}.`, copied)}
          />
        ))}
      </ul>
      <CopyStatus notice={notice} target={EVERY_LINK} />
      {leaving ? (
        <div className="admin-leave">
          <p>¿Cerrar? Los enlaces no se vuelven a mostrar.</p>
          <div className="dialog-actions">
            <button type="button" className="button secondary" ref={focusOnMount} onClick={onStay}>
              Volver
            </button>
            <button type="button" className="button" onClick={onLeave}>
              Cerrar igual
            </button>
          </div>
        </div>
      ) : (
        <div className="dialog-actions">
          {links.length > 1 ? (
            <button type="button" className="button secondary" onClick={() => void copyEveryLink()}>
              Copiar todos los enlaces
            </button>
          ) : null}
          <button type="button" className="button" onClick={onDone}>
            Listo
          </button>
        </div>
      )}
    </>
  );
};

export default LinksStep;
