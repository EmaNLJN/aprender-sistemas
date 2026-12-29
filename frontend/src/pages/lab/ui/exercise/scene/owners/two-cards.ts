export interface Cards {
  readonly recipe: readonly number[];
  // The numbers that `nueva` leads to, or nothing while it does not exist.
  readonly fresh: readonly number[] | null;
  readonly shared: boolean;
  readonly crossed: number;
  readonly story: string;
}

const RECIPE = [2, 3, 5] as const;
const RECIPE_PLACE = 100;
const OWN_PLACE = 200;

export const FIRST_CARDS: Cards = {
  recipe: RECIPE,
  fresh: null,
  shared: false,
  crossed: 0,
  story: 'receta tiene una ficha: sus números empiezan en el casillero 100, y son 3.',
};

// What was already crossed out in the recipe stays: neither of these two repairs it.
export const copyCard = ({ recipe }: Cards): Cards => ({
  recipe,
  fresh: recipe,
  shared: true,
  crossed: 0,
  story: `Se copió la ficha, y no los números: las dos llevan al casillero ${RECIPE_PLACE}.`,
});

export const askForPlaces = ({ recipe }: Cards): Cards => ({
  recipe,
  fresh: recipe.map(() => 0),
  shared: false,
  crossed: 0,
  story: `nueva tiene tres lugares propios, desde el casillero ${OWN_PLACE}, y en todos hay un 0.`,
});

// Writes in `nueva` the double of the next amount of the recipe.
export function crossOut(cards: Cards): Cards {
  const { recipe, fresh, shared, crossed } = cards;
  if (fresh === null) return { ...cards, story: 'nueva todavía no existe.' };
  if (crossed === recipe.length) return { ...cards, story: 'Ya tachaste los tres.' };
  const double = recipe[crossed] * 2;
  const written = fresh.map((amount, place) => (place === crossed ? double : amount));
  const place = (shared ? RECIPE_PLACE : OWN_PLACE) + crossed;
  const seen = shared ? 'receta también lo ve.' : 'receta no cambió.';
  return {
    recipe: shared ? written : recipe,
    fresh: written,
    shared,
    crossed: crossed + 1,
    story: `En el casillero ${place} había un ${fresh[crossed]}, y ahora hay un ${double}. ${seen}`,
  };
}
