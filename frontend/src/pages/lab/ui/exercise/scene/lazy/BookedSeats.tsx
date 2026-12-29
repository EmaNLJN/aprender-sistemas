import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { SEATS_VIEW, bookedSeats } from '../../../scenes/play/lazy';
import KeyGroup from '../KeyGroup';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { BOOKED, CELLS, FIRST_BOOKING, writeIn } from './booked-seats';

const BookedSeats = () => {
  const [booking, setBooking] = useState(FIRST_BOOKING);
  const { spent, story } = booking;
  const scene = useMemo(() => bookedSeats(BOOKED.map((page) => spent.includes(page))), [spent]);

  return (
    <>
      <Miniature
        scene={scene}
        {...SEATS_VIEW}
        label="Una tribuna con seis lugares reservados, uno por página"
      />
      <SceneBench
        status={story}
        note={`Pidió ${BOOKED.length} páginas, y ${spent.length === 0 ? 'no gasta ninguna' : `gasta ${spent.length}`}.`}
        actions={
          <>
            <KeyGroup legend="Escribir en la casa">
              {CELLS.map((cell) => (
                <button
                  key={cell}
                  className="button small"
                  onClick={() => setBooking(writeIn(booking, cell))}
                >
                  {cell}
                </button>
              ))}
            </KeyGroup>
            <button className="button secondary small" onClick={() => setBooking(FIRST_BOOKING)}>
              Empezar de nuevo
            </button>
          </>
        }
      >
        <Notebook
          label="Páginas"
          columns={3}
          notes={BOOKED.map((page) => ({
            key: page,
            head: `página ${page}`,
            text: spent.includes(page) ? 'con marco' : 'anotada',
            tone: spent.includes(page) ? 'lit' : undefined,
          }))}
        />
      </SceneBench>
    </>
  );
};

export default BookedSeats;
