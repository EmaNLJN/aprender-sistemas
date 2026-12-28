import { useState, type ChangeEvent } from 'react';
import type { RouteStore } from '../../../entities/guide';
import { languageName, noteStateAfterWrite, noteStateOnMount } from '../model/method-texts';
import { writeNote, type NoteField } from '../model/write-note';

interface JournalPanelProps {
  readonly store: RouteStore;
}

const JournalPanel = ({ store }: JournalPanelProps) => {
  const [noteState, setNoteState] = useState(() => noteStateOnMount(store.storageAvailable()));
  const progress = store.getProgress();
  const notes = progress.notes[progress.language];
  const write = (field: NoteField) => (event: ChangeEvent<HTMLTextAreaElement>) => {
    setNoteState(noteStateAfterWrite(writeNote(store, field, event.target.value)));
  };
  return (
    <section className="method-section">
      <h2 className="section-title">{`Tu cuaderno de ${languageName(progress.language)}`}</h2>
      <div className="method-notes">
        <label>
          <span className="method-field-label">Lo que entendí / lo que todavía me cuesta</span>
          <textarea
            id="note-learned"
            maxLength={20000}
            placeholder="Hoy entendí por qué…"
            value={notes.learned}
            onChange={write('learned')}
          />
        </label>
        <label>
          <span className="method-field-label">La próxima vez voy a…</span>
          <textarea
            id="note-next"
            maxLength={20000}
            placeholder="Dejá una acción concreta: escribir un test para…"
            value={notes.next}
            onChange={write('next')}
          />
        </label>
      </div>
      <p id="note-state" className="method-note-state">
        {noteState}
      </p>
    </section>
  );
};

export default JournalPanel;
