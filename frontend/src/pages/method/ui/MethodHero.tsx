import { Miniature } from '../../../shared/ui/miniature';
import { PageHero } from '../../../shared/ui/page-hero';
import { notebookScene } from './notebook-scene';

const MethodHero = () => (
  <PageHero
    title="Un poco cada día"
    lead="No necesitás una tarde libre. Necesitás un problema pequeño y un lugar al que volver. Esta es una propuesta flexible, no una obligación diaria."
    picture={
      <Miniature
        scene={notebookScene}
        origin={[290, 190]}
        unit={54}
        viewBox="10 0 620 500"
        label="Un cuaderno abierto, un lapicero y una persona al lado"
      />
    }
  />
);

export default MethodHero;
