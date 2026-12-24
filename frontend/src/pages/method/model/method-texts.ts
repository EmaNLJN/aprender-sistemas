import type { RouteProgressV1 } from '../../../entities/guide';

export const NOTE_STATE = {
  automatic: 'Tus notas se guardan automáticamente en este navegador.',
  unavailable: 'El guardado no está disponible. Exportá tu avance al terminar.',
  saved: 'Guardado. Tu próxima sesión ya tiene un punto de partida.',
  notSaved: 'No se pudo guardar. Exportá tu avance al terminar.',
} as const;

const DEFAULT_NEXT_STEP = 'elegir un desafío pequeño del recorrido.';
const KILOBYTE = 1024;

export function noteStateOnMount(storageAvailable: boolean): string {
  return storageAvailable ? NOTE_STATE.automatic : NOTE_STATE.unavailable;
}

export function noteStateAfterWrite(storageAvailable: boolean): string {
  return storageAvailable ? NOTE_STATE.saved : NOTE_STATE.notSaved;
}

export function languageName(language: RouteProgressV1['language']): string {
  return language === 'rust' ? 'Rust' : 'Go';
}

export function tutorPrompt(progress: RouteProgressV1): string {
  const nextStep = progress.notes[progress.language].next || DEFAULT_NEXT_STEP;
  return `Estoy aprendiendo ${languageName(progress.language)} y ya sé programar. Me interesan los sistemas y el rendimiento. Tengo ${progress.minutes} minutos. Trabajemos un concepto con un ejercicio pequeño relacionado con archivos, memoria o redes.\n\nPrimero pedime predecir qué va a pasar y justificarlo. Esperá mi intento. Después dame una pista por vez, sin escribir ni modificar mi solución.\n\nCuando aparezca una duda de API, consultá Context7 o documentación oficial y enlazá la fuente. Si no tenés acceso, decímelo. Al terminar, pedime resolver una variante y explicar qué aprendí.\n\nMi próximo paso: ${nextStep}`;
}

export function backupSizeLabel(text: string): string {
  return `${(text.length / KILOBYTE).toFixed(1)} KB`;
}
