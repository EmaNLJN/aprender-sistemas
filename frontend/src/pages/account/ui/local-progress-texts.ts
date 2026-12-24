import type { ImportQuestion, ImportReport, V1Summary } from '../../../features/progress-sync';
import { formatLongDate } from '../../../shared/lib/format-long-date';

export const QUESTION_TITLE = '¿Este progreso es tuyo?';
export const ANSWER_YES = 'Sí, es mío';
export const ANSWER_CONFIRM = 'Sí, confirmo que es mío';
export const ANSWER_NO = 'No es mío';
export const IMPORTING = 'Sumando tu progreso…';
export const TAKING_LONG =
  'Está tardando más de lo habitual. Podés seguir estudiando: te avisamos cuando termine.';
export const KEEP_STUDYING = 'Seguir estudiando';
export const UNDERSTOOD = 'Entendido';
export const IMPORT_DONE = 'Listo: sumamos este progreso a tu cuenta.';
export const NOTHING_WRITTEN = 'Tu cuenta ya tenía todo lo que traía este progreso.';
export const NOTHING_NEW = 'No hubo nada nuevo para guardar.';
export const OMITTED_HEADING = 'No se guardaron estos datos:';
export const REPLACED_HEADING =
  'Estos textos tenían caracteres que no se podían leer, y los reemplazamos:';
export const CONFLICTS_HEADING =
  'En estos datos, tu cuenta ya tenía algo más nuevo, y lo conservamos:';
export const ASKED_AGAIN = 'Te lo volvemos a preguntar la próxima vez que abras el taller.';

type Noun = readonly [singular: string, plural: string];

const SOLVED: Noun = ['ejercicio resuelto', 'ejercicios resueltos'];
const NOTHING_SOLVED = 'Ningún ejercicio resuelto todavía.';

const AREA_NOUNS: Readonly<Record<string, Noun>> = {
  exercises: ['ejercicio', 'ejercicios'],
  drafts: ['borrador', 'borradores'],
  attempts: ['intento', 'intentos'],
  campaignSeals: ['sello de campaña', 'sellos de campaña'],
  campaignCheckpoints: ['punto de control de campaña', 'puntos de control de campaña'],
  workshops: ['taller', 'talleres'],
  workshopObjectives: ['objetivo de taller', 'objetivos de taller'],
  workshopSteps: ['paso de taller', 'pasos de taller'],
  routeMarks: ['marca del recorrido', 'marcas del recorrido'],
  routeQuiz: ['respuesta del recorrido', 'respuestas del recorrido'],
  routeNotes: ['nota', 'notas'],
  preferences: ['preferencia', 'preferencias'],
};

const AREA_ORDER = Object.keys(AREA_NOUNS);

const REASONS: Readonly<Record<string, string>> = {
  not_an_integer: 'no es un número entero',
  date_out_of_range: 'la fecha está fuera de rango',
  outside_options: 'no es una de las opciones',
  beyond_active_hints: 'pide más pistas de las que hay',
  unknown_step_position: 'el paso ya no existe',
  contradicts_transport_error: 'contradice un error de conexión',
  replacement_character: 'tenía caracteres que no se podían leer',
  newer_value_kept: 'tu cuenta tenía un valor más nuevo',
  not_recognized: 'esta versión del taller no lo reconoce',
  server_attempt_kept: 'tu cuenta tenía un intento del servidor',
};

const LIST = new Intl.ListFormat('es', { style: 'long', type: 'conjunction' });

function counted(count: number, [singular, plural]: Noun): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

function summaryText({ solvedCount, lastResultAt }: V1Summary, timeZone?: string): string {
  const solved = solvedCount === 0 ? NOTHING_SOLVED : `${counted(solvedCount, SOLVED)}.`;
  if (lastResultAt === null) return solved;
  return `${solved} La última ejecución fue el ${formatLongDate(lastResultAt, timeZone)}.`;
}

function confirmationText(source: ImportQuestion['source']): string {
  const otherwise = source === 'export' ? 'no se importa' : 'queda como está';
  return `Antes de sumarlo necesitamos que lo confirmes. Si este progreso es tuyo, lo sumamos a tu cuenta. Si no, ${otherwise}.`;
}

export function questionText(question: ImportQuestion, timeZone?: string): string {
  if (question.stage === 'confirm') return confirmationText(question.source);
  const separator = question.summary.solvedCount === 0 ? '.' : ':';
  const summary = summaryText(question.summary, timeZone);
  return `Este navegador tiene progreso guardado sin cuenta${separator} ${summary} Si es tuyo, lo sumamos a tu cuenta. Si no, queda como está.`;
}

export function writtenText(written: ImportReport['written'], hasExceptions = false): string {
  const extra = Object.keys(written).filter((area) => !AREA_ORDER.includes(area));
  const parts = [...AREA_ORDER, ...extra]
    .filter((area) => (written[area] ?? 0) > 0)
    .map((area) => counted(written[area] ?? 0, AREA_NOUNS[area] ?? [area, area]));
  if (parts.length === 0) return hasExceptions ? NOTHING_NEW : NOTHING_WRITTEN;
  return `Guardamos ${LIST.format(parts)}.`;
}

export function reasonText(reason: string): string {
  return REASONS[reason] ?? reason;
}
export const SHARED_OPTION = 'Estoy en una computadora compartida';
export const SHARED_HINT =
  'No guardamos tu progreso en este navegador: lo que no llegue al servidor se pierde al cerrar la pestaña.';
export const SHARED_WARNING =
  'Al activarla, borramos de este navegador lo que guardó tu cuenta, también lo que todavía no llegó al servidor, y la copia del contenido del taller.';
export const ACTIVATE = 'Activar y borrar';
export const CANCEL = 'Cancelar';
export const STORAGE_BLOCKED =
  'Este navegador no deja guardar datos: el taller funciona como en una computadora compartida.';
export const SHARED_LEFT =
  'Listo: desde la próxima vez que abras el taller, tu progreso se guarda en este navegador.';
export const SHARED_FAILED = 'No pudimos activar el modo compartido. Probá de nuevo.';
