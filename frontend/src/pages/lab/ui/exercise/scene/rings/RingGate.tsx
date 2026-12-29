import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { GATE_VIEW, ringGate, type GateAnswer } from '../../../scenes/play/rings';
import Choice from '../Choice';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import {
  RINGS,
  WHO,
  passes,
  storyOf,
  type GateOrder,
  type GateWords,
  type Ring,
} from './ring-gate';

const keyOf = (ring: Ring, order: GateOrder) => `${ring} ${order.name}`;
const about = (ring: Ring) => `${WHO[ring]} está por dar una orden.`;

const RingGate = ({ words }: { words: GateWords }) => {
  const { orders, stops } = words;
  const [ring, setRing] = useState<Ring>(3);
  const [last, setLast] = useState<GateOrder | null>(null);
  const [story, setStory] = useState(() => about(3));
  const [tried, setTried] = useState<readonly string[]>([]);
  const answer: GateAnswer = last === null ? 'waiting' : passes(ring, last) ? 'done' : 'refused';
  const scene = useMemo(() => ringGate(ring, answer), [ring, answer]);
  const total = RINGS.length * orders.length;

  const give = (order: GateOrder) => {
    if (stops && answer === 'refused') {
      setStory('Ese programa ya está frenado: no da más órdenes.');
      return;
    }
    setLast(order);
    setStory(storyOf(words, ring, order));
    const key = keyOf(ring, order);
    if (!tried.includes(key)) setTried([...tried, key]);
  };
  const enter = (next: Ring) => {
    setRing(next);
    setLast(null);
    setStory(about(next));
  };

  return (
    <>
      <Miniature
        scene={scene}
        {...GATE_VIEW}
        label="Una barrera delante del procesador, y alguien que quiere darle una orden"
      />
      <SceneBench
        status={story}
        note={
          tried.length < total
            ? `Probaste ${tried.length} de ${total}.`
            : 'Ya probaste las seis. ¿Cuándo se queda cerrada la barrera?'
        }
        actions={
          <>
            <Choice
              legend="Quién la da"
              options={RINGS.map((value) => ({ value, label: `${WHO[value]} · ring ${value}` }))}
              value={ring}
              onChange={enter}
            />
            <div className="exercise-keys" role="group" aria-label="Órdenes">
              {orders.map((order) => (
                <button key={order.name} className="button" onClick={() => give(order)}>
                  {order.name}
                </button>
              ))}
            </div>
            {stops && (
              <button className="button secondary" onClick={() => enter(3)}>
                Que pase otro programa
              </button>
            )}
          </>
        }
      >
        <Notebook
          label="Lo que probaste"
          columns={2}
          inline
          notes={orders.flatMap((order) =>
            RINGS.map((level) => {
              const known = tried.includes(keyOf(level, order));
              const yes = passes(level, order);
              return {
                key: keyOf(level, order),
                head: `ring ${level}, ${order.name}`,
                text: known ? (yes ? 'sí' : 'no') : '?',
                tone: known ? (yes ? ('lit' as const) : ('off' as const)) : undefined,
                current: level === ring && order === last,
              };
            }),
          )}
        />
      </SceneBench>
    </>
  );
};

export default RingGate;
