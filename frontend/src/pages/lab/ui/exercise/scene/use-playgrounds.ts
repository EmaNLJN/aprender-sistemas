import { useEffect, useState } from 'react';

type Playgrounds = typeof import('./playground');
type LoadPlaygrounds = () => Promise<Playgrounds>;

let arrived: Playgrounds | null = null;

const importPlaygrounds: LoadPlaygrounds = () => import('./playground');

// The scenes travel in their own module (ADR 0013). Until it arrives, or if it never does, there
// is nothing to play with, and the exercise shows the picture of its topic.
const usePlaygrounds = (load: LoadPlaygrounds = importPlaygrounds): Playgrounds | null => {
  const [playgrounds, setPlaygrounds] = useState(arrived);

  useEffect(() => {
    if (playgrounds !== null) return;
    let current = true;
    load().then(
      (code) => {
        arrived = code;
        if (current) setPlaygrounds(code);
      },
      (error: unknown) => console.error('No se pudieron abrir las escenas.', error),
    );
    return () => {
      current = false;
    };
  }, [playgrounds, load]);

  return playgrounds;
};

export default usePlaygrounds;
