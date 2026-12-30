import { useMemo, useState } from 'react';
import { Miniature } from '../../../../../../shared/ui/miniature';
import { BLOCKS_VIEW, chainOfBlocks } from '../../../scenes/play/blocks';
import KeyRow from '../KeyRow';
import Notebook from '../Notebook';
import SceneBench from '../SceneBench';
import { FIRST_CHAIN, changeDatum, goodOnes, goodText, repair } from './block-chain';

const PLACES = FIRST_CHAIN.blocks.map((_, place) => place);

const BlockChain = () => {
  const [chain, setChain] = useState(FIRST_CHAIN);
  const { blocks, story } = chain;
  const good = goodOnes(blocks);
  const scene = useMemo(() => chainOfBlocks(blocks, good), [blocks, good]);

  return (
    <>
      <Miniature
        scene={scene}
        {...BLOCKS_VIEW}
        label="Cuatro bloques encadenados, cada uno con la huella que guardó y su dato"
      />
      <SceneBench
        status={story}
        noteLines={2}
        note={`${goodText(good)} ¿Cuántos hay que tocar para cambiar uno sin que se note?`}
        actions={
          <>
            <KeyRow
              label="Cambiar el dato"
              legend="Cambiar el bloque"
              keys={PLACES}
              nameOf={(place) => `Cambiar el bloque ${place}`}
              onPress={(place) => setChain(changeDatum(chain, place))}
            />
            <button className="button" onClick={() => setChain(repair(chain))}>
              Arreglar el que no coincide
            </button>
            <button className="button secondary small" onClick={() => setChain(FIRST_CHAIN)}>
              Empezar de nuevo
            </button>
          </>
        }
      >
        <Notebook
          label="Los bloques"
          columns={2}
          narrow={1}
          inline
          notes={blocks.map(({ kept, datum }, place) => ({
            key: place,
            head: `bloque ${place}`,
            text: `guarda ${kept}, dato ${datum}`,
            tone: place < good ? 'lit' : place === good ? 'off' : undefined,
          }))}
        />
      </SceneBench>
    </>
  );
};

export default BlockChain;
