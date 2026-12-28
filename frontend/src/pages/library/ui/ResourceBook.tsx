import type { GuideResource } from '../../../entities/guide';
import { PAINT, type Paint } from '../../../shared/ui/miniature';

const BOOK_PAINT: Readonly<Record<GuideResource['category'], Paint>> = {
  ejercicios: PAINT.brick,
  lectura: PAINT.sky,
  proyectos: PAINT.mint,
  herramientas: PAINT.sun,
};

interface ResourceBookProps {
  readonly category: GuideResource['category'];
}

const ResourceBook = ({ category }: ResourceBookProps) => {
  const paint = BOOK_PAINT[category];
  return (
    <svg className="library-book" viewBox="0 0 40 46" aria-hidden="true">
      <path d="M4 10 24 0l12 6v30L16 46 4 40Z" fill={paint.left} />
      <path d="M16 16 36 6v30L16 46Z" fill={paint.right} />
      <path d="M4 10 24 0l12 6-20 10Z" fill={paint.top} />
    </svg>
  );
};

export default ResourceBook;
