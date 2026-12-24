import type { RouteProgressV1 } from '../../../entities/guide';

export const NOTE_STATE = {
  automatic: 'Tus notas se guardan automáticamente en este navegador.',
  unavailable: 'El guardado no está disponible. Exportá tu avance al terminar.',
  saved: 'Guardado. Tu próxima sesión ya tiene un punto de partida.',
  notSaved: 'No se pudo guardar. Exportá tu avance al terminar.',
} as const;

export const noteStateOnMount: (storageAvailable: boolean) => string = () => {
  throw new Error('not implemented');
};

export const noteStateAfterWrite: (storageAvailable: boolean) => string = () => {
  throw new Error('not implemented');
};

export const languageName: (language: RouteProgressV1['language']) => string = () => {
  throw new Error('not implemented');
};

export const tutorPrompt: (progress: RouteProgressV1) => string = () => {
  throw new Error('not implemented');
};

export const backupSizeLabel: (text: string) => string = () => {
  throw new Error('not implemented');
};
