export interface ServerExplanation {
  readonly explanation: string;
  readonly action: string;
}

export const SERVER_EXPLANATIONS = {
  timeout: {
    explanation: 'La ejecución superó el tiempo límite del taller y se cortó.',
    action:
      'Revisá bucles que no terminan y esperas entre hilos o goroutines que nunca se destraban.',
  },
  runMemory: {
    explanation: 'El programa usó más memoria de la que el taller permite.',
    action: 'Buscá estructuras que crecen sin límite o copias grandes que no hacen falta.',
  },
  compileMemory: {
    explanation: 'La compilación usó más memoria de la que el taller permite.',
    action: 'Simplificá tipos o macros muy anidados y volvé a ejecutar.',
  },
  threads: {
    explanation: 'El programa lanzó más hilos de los que el taller permite.',
    action: 'Reducí la cantidad de hilos o goroutines que corren a la vez.',
  },
  outputLimit: {
    explanation:
      'El programa imprimió más de lo que el taller puede leer, y la salida se cortó antes de las pruebas.',
    action: 'Quitá impresiones de más (por ejemplo, dentro de un bucle) y volvé a ejecutar.',
  },
  evidenceInvalid: {
    explanation:
      'El programa terminó sin dejar correr todas las pruebas, o imprimió marcas que imitan las del taller.',
    action:
      'Revisá que tu código no termine el programa antes de tiempo (por ejemplo, con `exit`) ni imprima líneas que empiecen como las marcas de las pruebas.',
  },
} as const satisfies Record<string, ServerExplanation>;

export const WORKSHOP_FAILURE =
  'El taller no pudo ejecutar tu código por una falla propia, no de tu programa. Tu código sigue guardado; volvé a intentar en un momento.';
