export const refreshMissionEngines: () => void = () => {
  throw new Error('not implemented');
};

export const saveLab: () => boolean = () => {
  throw new Error('not implemented');
};

export const syncAfterPrediction: (
  exercise: { id: string; language: string },
  notify: (message: string) => void,
) => void = () => {
  throw new Error('not implemented');
};
