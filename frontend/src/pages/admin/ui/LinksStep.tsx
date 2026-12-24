import { useState } from 'react';
import { copyText } from '../lib/copy-text';
import { LINKS_WARNING, copyAllText, linksOf } from '../model/link-texts';
import type { InviteEntry } from '../model/types';
import LinkResult from './LinkResult';

interface LinksStepProps {
  readonly entries: readonly InviteEntry[];
  readonly leaving: boolean;
  onDone(): void;
  onStay(): void;
  onLeave(): void;
}

const COPIED = 'Copiado.';
const NOT_COPIED = 'No pudimos copiar: seleccioná el enlace y copialo a mano.';

const focusOnMount = (button: HTMLButtonElement | null): void => button?.focus();

const LinksStep = ({ entries, leaving, onDone, onStay, onLeave }: LinksStepProps) => {
  const [copyNotice, setCopyNotice] = useState('');
  const links = linksOf(entries);
  const announce = (copied: boolean): void => setCopyNotice(copied ? COPIED : NOT_COPIED);
  return (
    <>
      {links.length === 0 ? null : <p className="admin-warning">{LINKS_WARNING}</p>}
      <ul className="admin-results">
        {entries.map((entry) => (
          <LinkResult key={entry.email} entry={entry} onCopied={announce} />
        ))}
      </ul>
      <p className="admin-notice" role="status">
        {copyNotice}
      </p>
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
            <button
              type="button"
              className="button secondary"
              onClick={() => void copyText(copyAllText(links)).then(announce)}
            >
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
