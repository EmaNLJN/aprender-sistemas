import { EXERCISE_LEVEL_IDS, EXERCISE_LEVEL_LABELS } from '../../../shared/config/levels';
import type { GridFilter } from './account-usage';
import { RUN_STATUSES } from './parse-usage';
import type {
  ConfidenceCounts,
  CurriculumFilters,
  ExerciseState,
  Granularity,
  OperationCounts,
  OutcomeCounts,
  RouteMarkKind,
  RunStatus,
  StudentSort,
  UsageView,
} from './usage-types';

export type OutcomeKey = keyof OutcomeCounts;
export type ConfidenceKey = keyof ConfidenceCounts;

export const OUTCOME_KEYS: readonly OutcomeKey[] = [
  'passed',
  'failed',
  'compileError',
  'runtimeError',
  'timeout',
];
export const OUTCOME_LABELS: Readonly<Record<OutcomeKey, string>> = {
  passed: 'Aprobado',
  failed: 'No pasó las pruebas',
  compileError: 'No compiló',
  runtimeError: 'Error al ejecutar',
  timeout: 'Se pasó de tiempo',
};
export const OPERATION_LABELS: Readonly<Record<keyof OperationCounts, string>> = {
  infraError: 'Falla del sandbox',
  canceled: 'Cancelado',
};
export const IMPORTED_LABEL = 'Importados';
export const CONFIDENCE_KEYS: readonly ConfidenceKey[] = ['again', 'practice', 'confident'];
export const CONFIDENCE_LABELS: Readonly<Record<ConfidenceKey, string>> = {
  again: 'Todavía me cuesta',
  practice: 'Lo entiendo, quiero otra vuelta',
  confident: 'Puedo explicarlo sin mirar',
};
export const VIEW_LABELS: Readonly<Record<UsageView, string>> = {
  overview: 'Resumen',
  exercises: 'Ejercicios',
  students: 'Alumnos',
  runs: 'Ejecuciones',
};
export const GRANULARITY_NOUNS: Readonly<Record<Granularity, string>> = {
  day: 'día',
  week: 'semana',
  month: 'mes',
};
export const GRANULARITY_OPTIONS: readonly {
  readonly value: Granularity;
  readonly label: string;
}[] = [
  { value: 'day', label: 'Día' },
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mes' },
];
export const RUN_STATUS_LABELS: Readonly<Record<RunStatus, string>> = {
  queued: 'En cola',
  running: 'Corriendo',
  passed: 'Aprobado',
  failed: 'No pasó las pruebas',
  compile_error: 'No compiló',
  runtime_error: 'Error al ejecutar',
  timeout: 'Se pasó de tiempo',
  infra_error: 'Falla del sandbox',
  canceled: 'Cancelado',
};
export const MARK_KIND_LABELS: Readonly<Record<RouteMarkKind, string>> = {
  step: 'Paso',
  milestone: 'Hito',
  favorite: 'Favorito',
};
export const LANGUAGE_FILTER: readonly {
  readonly value: CurriculumFilters['language'];
  readonly label: string;
}[] = [
  { value: '', label: 'Todos' },
  { value: 'rust', label: 'Rust' },
  { value: 'go', label: 'Go' },
];
export const LEVEL_FILTER: readonly {
  readonly value: CurriculumFilters['level'];
  readonly label: string;
}[] = [
  { value: '', label: 'Todos' },
  ...EXERCISE_LEVEL_IDS.map((id) => ({ value: id, label: EXERCISE_LEVEL_LABELS[id] })),
];
export const RUN_STATUS_FILTER: readonly {
  readonly value: '' | RunStatus;
  readonly label: string;
}[] = [
  { value: '', label: 'Todos' },
  ...RUN_STATUSES.map((status) => ({ value: status, label: RUN_STATUS_LABELS[status] })),
];

export const SOURCE_CURRENT = 'Estado actual';
export const SOURCE_HISTORY = 'Historia';
export const SOURCES_HELP =
  'Resuelto es el estado actual de cada alumno; aprobado es un intento que pasó todas sus pruebas. Después de un «Borrar todo», un alumno puede tener intentos aprobados y ningún ejercicio resuelto.';
export const RECALCULATION =
  'Las cifras se recalculan cada 10 minutos: una cuenta borrada o un «Borrar todo» pueden tardar ese tiempo en verse.';
export const WHO_COUNTS =
  'En las cifras de uso cuentan los alumnos con la cuenta activa o deshabilitada, no las cuentas de admin ni las que se están borrando.';
export const EMPTY_PERIOD =
  'Todavía no hay intentos en este período. Se registran cuando el laboratorio ejecuta en el servidor y el progreso se sincroniza con la cuenta.';
export const SERIES_NOTE =
  'La serie cuenta sólo a quien ejecutó código: leer, predecir o marcar el recorrido no deja intentos.';
export const EMPTY_FILTERED = 'No hay intentos en este período con esos filtros.';
export const FEW_ANSWERS = 'Menos de 5 respuestas: no mostramos cómo se reparten.';
export const REJECTIONS_NOTE =
  'No cuenta los pedidos rechazados por la cuota o por la cola llena: no quedan registrados.';
export const SMALL_SAMPLE_MARK = 'Muestra chica';
export const NO_DATA_NAME = 'sin datos';
export const NOTHING_TO_SHOW = 'No hay datos para mostrar.';
export const RETIRED_MARK = 'Retirado';
export const WITHOUT_LEVEL = 'sin nivel';
export const UPDATING = 'Actualizando…';

const REASON_LABELS = new Map<string, string>([
  ['oom', 'Sin memoria'],
  ['signal', 'Terminó por una señal'],
  ['pids_limit', 'Demasiados procesos'],
  ['output_limit', 'Salida demasiado larga'],
  ['evidence_invalid', 'Evidencia inválida'],
  ['executor_busy', 'Sandbox ocupado'],
  ['executor_error', 'Falla del ejecutor'],
  ['job_failed', 'Falló el trabajo'],
  ['expired', 'Venció sin terminar'],
  ['account_disabled', 'Cuenta deshabilitada'],
]);
const PHASE_LABELS = new Map<string, string>([
  ['compile', 'Compilación'],
  ['run', 'Ejecución'],
]);
const CATALOG_LABELS = new Map<string, string>([
  ['essentials', 'Esenciales'],
  ['lab', 'Laboratorio'],
  ['quests', 'Campaña'],
  ['cores', 'Sistemas'],
]);
const LANGUAGE_LABELS = new Map<string, string>([
  ['rust', 'Rust'],
  ['go', 'Go'],
]);

export function reasonLabel(reason: string | null): string {
  if (reason === null) return 'Sin motivo registrado';
  return REASON_LABELS.get(reason) ?? reason;
}

export function phaseLabel(phase: string): string {
  return PHASE_LABELS.get(phase) ?? phase;
}

export function catalogLabel(catalog: string): string {
  return CATALOG_LABELS.get(catalog) ?? catalog;
}

export function languageLabel(language: string): string {
  return LANGUAGE_LABELS.get(language) ?? language;
}

export function levelLabel(level: string | null): string {
  if (level === null) return '—';
  const id = EXERCISE_LEVEL_IDS.find((candidate) => candidate === level);
  return id === undefined ? level : EXERCISE_LEVEL_LABELS[id];
}

export const STUDENT_SORT_OPTIONS: readonly {
  readonly value: StudentSort;
  readonly label: string;
}[] = [
  { value: 'name', label: 'Nombre' },
  { value: 'lastActivity', label: 'Última actividad, la más vieja primero' },
  { value: '-lastActivity', label: 'Última actividad, la más reciente primero' },
  { value: '-createdAt', label: 'Alta, la más nueva primero' },
];
export const EXERCISE_STATE_LABELS: Readonly<Record<ExerciseState, string>> = {
  solved: 'Resuelto',
  attempted: 'Intentado',
  started: 'Empezado',
};
export const GRID_FILTERS: readonly { readonly value: GridFilter; readonly label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'unsolved', label: 'Sin resolver' },
];
export const REGISTERED_NOTICE =
  'Esta consulta queda registrada: el taller anota qué admin miró el uso de cada cuenta.';
export const ACCOUNT_USAGE_GONE = 'Esa cuenta ya no existe o se está borrando.';
export const NEVER = 'Nunca';

const IMPORT_SOURCE_LABELS = new Map<string, string>([
  ['storage', 'El navegador'],
  ['export', 'Una copia exportada'],
]);

const OUTCOME_CODE_LABELS = new Map<string, string>([
  ...Object.entries(RUN_STATUS_LABELS),
  // An imported attempt that never reached the compiler.
  ['legacy_error', 'No se pudo ejecutar'],
]);

export function importSourceLabel(source: string): string {
  return IMPORT_SOURCE_LABELS.get(source) ?? source;
}

export function outcomeLabel(outcome: string): string {
  return OUTCOME_CODE_LABELS.get(outcome) ?? outcome;
}
