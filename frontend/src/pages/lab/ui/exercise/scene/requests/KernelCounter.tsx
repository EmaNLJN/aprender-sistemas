import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { COUNTER_VIEW, kernelCounter } from '../../../scenes/play/requests';
import Choice from '../Choice';
import SceneBench from '../SceneBench';
import { TICKS, type Menu } from './kernel-counter';

const KernelCounter = ({ menu }: { menu: Menu }) => {
  const [datum, setDatum] = useState(menu.data[0]);
  const [asked, setAsked] = useState<number | null>(null);
  const answer = asked === null ? null : menu.answer(asked, datum);
  const value = answer?.value ?? null;
  const scene = useMemo(
    () => kernelCounter({ ticks: TICKS, asked, answer: value }),
    [asked, value],
  );

  return (
    <>
      <Miniature
        scene={scene}
        {...COUNTER_VIEW}
        label="El mostrador del kernel, con un reloj, y un programa que pide"
      />
      <SceneBench
        status={
          answer === null
            ? 'El programa todavía no pidió nada.'
            : `Pedido ${asked} con el dato ${datum}: ${answer.value}. ${answer.meaning}`
        }
        note="Hay pedidos que no miran el dato. ¿Cuáles?"
        actions={
          <>
            <Choice
              legend="El dato"
              options={menu.data.map((number) => ({ value: number, label: String(number) }))}
              value={datum}
              onChange={setDatum}
            />
            <Choice
              legend="El pedido"
              options={menu.requests.map(({ number, name }) => ({
                value: number,
                label: `${number} · ${name}`,
              }))}
              value={asked}
              onChange={setAsked}
            />
          </>
        }
      />
    </>
  );
};

export default KernelCounter;
