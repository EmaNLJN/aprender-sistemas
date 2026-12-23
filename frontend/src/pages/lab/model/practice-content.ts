import type { ExerciseLanguage } from '../../../entities/exercise';

export interface PracticeSource {
  purpose: string;
  title: string;
  description: string;
  url: string;
}

export interface ProjectMission {
  level: string;
  title: string;
  topics: string;
  why: string;
  check: string;
  url: string;
  label: string;
}

export const PRACTICE_SOURCES: Readonly<Record<ExerciseLanguage, readonly PracticeSource[]>> = {
  rust: [
    {
      purpose: 'Repará una idea por vez',
      title: 'Rustlings',
      description: 'Pequeños programas y errores que te enseñan a leer al compilador.',
      url: 'https://rustlings.rust-lang.org/usage/',
    },
    {
      purpose: 'Seguí una progresión',
      title: '100 Exercises to Learn Rust',
      description:
        'Conceptos breves acompañados de ejercicios y pruebas. Pensado para quienes ya programan.',
      url: 'https://rust-exercises.com/100-exercises/',
    },
    {
      purpose: 'Compará distintas soluciones',
      title: 'Exercism · Rust',
      description:
        'Más problemas para practicar y contrastar enfoques. La mentoría depende de voluntarios.',
      url: 'https://exercism.org/tracks/rust',
    },
  ],
  go: [
    {
      purpose: 'Aprendé escribiendo pruebas',
      title: 'Learn Go with Tests',
      description:
        'Explorá el lenguaje, escribí expectativas y mejorá el código manteniendo los casos en verde.',
      url: 'https://quii.gitbook.io/learn-go-with-tests',
    },
    {
      purpose: 'Construí algo pequeño',
      title: 'Gophercises',
      description:
        'Miniaplicaciones y herramientas para conectar funciones, interfaces y concurrencia. Acceso gratuito con correo.',
      url: 'https://gophercises.com/',
    },
    {
      purpose: 'Practicá un concepto',
      title: 'Exercism · Go',
      description:
        'Problemas por conceptos, análisis automático y mentoría voluntaria, sin promesa de respuesta inmediata.',
      url: 'https://exercism.org/tracks/go',
    },
  ],
};

export const PROJECT_MISSIONS: Readonly<Record<ExerciseLanguage, readonly ProjectMission[]>> = {
  rust: [
    {
      level: 'Inicial',
      title: 'Tu primera crate',
      topics: 'Cargo, módulos, dependencias y documentación',
      why: 'Creá una CLI que convierta unidades y separá cálculo de entrada/salida. Una crate es una unidad de compilación; un módulo organiza nombres y privacidad.',
      check:
        'Probá inputs válidos e inválidos. Revisá qué exporta tu biblioteca y qué queda privado. Conservá Cargo.lock para reproducir la aplicación.',
      url: 'https://doc.rust-lang.org/cargo/guide/',
      label: 'Cargo Guide',
    },
    {
      level: 'Intermedio',
      title: 'Una red de seguridad',
      topics: 'Unit tests, integración, doctests y manejo de errores',
      why: 'Extraé el parser del laboratorio a una biblioteca. Agregá tests públicos y ejemplos en la documentación: cada prueba comprueba un contrato distinto.',
      check:
        'Incluí un caso vacío, Unicode y entrada malformada; verificá que un cambio incorrecto haga fallar una prueba.',
      url: 'https://doc.rust-lang.org/book/ch11-00-testing.html',
      label: 'The Book · Testing',
    },
    {
      level: 'Avanzado',
      title: 'Archivos que sobreviven',
      topics: 'I/O, serialización, CLI y recuperación de errores',
      why: 'Guardá el KV en disco, recargalo y definí qué pasa si el archivo está incompleto. Los errores de I/O deben conservar contexto útil.',
      check:
        'Simulá permisos insuficientes o contenido truncado. Documentá qué durabilidad prometés. Para formatos JSON, investigá Serde y sus derives.',
      url: 'https://doc.rust-lang.org/book/ch12-00-an-io-project.html',
      label: 'The Book · I/O project',
    },
    {
      level: 'Avanzado',
      title: 'Servicio que sabe detenerse',
      topics: 'async/await, ejecutores, cancelación y backpressure',
      why: 'Convertí el KV en un servicio. Un Future describe trabajo que progresa al ser sondeado; un runtime coordina la ejecución y el I/O.',
      check:
        'Elegí un runtime y justificá límites de concurrencia. Cancelá una operación, apagá el servicio y comprobá que no perdés tareas críticas.',
      url: 'https://rust-lang.github.io/async-book/',
      label: 'Async Book',
    },
    {
      level: 'Experto',
      title: 'Medí antes de optimizar',
      topics: 'Cargo profiles, benchmarks, asignaciones y profiling',
      why: 'Compará dos representaciones del KV con datos realistas y builds optimizados. Una medición aislada puede reflejar ruido, calentamiento o trabajo eliminado.',
      check:
        'Registrá tamaños, distribución de entradas y entorno. Repetí mediciones y verificá que ambas implementaciones hacen el mismo trabajo.',
      url: 'https://doc.rust-lang.org/cargo/reference/profiles.html',
      label: 'Cargo · Profiles',
    },
    {
      level: 'Experto',
      title: 'La frontera de confianza',
      topics: 'unsafe, FFI, invariantes y Miri',
      why: 'Diseñá un wrapper seguro alrededor de una operación de bajo nivel. Explicá qué condiciones hacen válido cada acceso antes de escribir unsafe.',
      check:
        'Auditá alineación, inicialización, aliasing, lifetimes y liberación. Usá Miri en los casos compatibles; pasar pruebas no demuestra soundness.',
      url: 'https://doc.rust-lang.org/nomicon/',
      label: 'The Rustonomicon',
    },
  ],
  go: [
    {
      level: 'Inicial',
      title: 'Un módulo que podés compartir',
      topics: 'go.mod, paquetes, visibilidad y documentación',
      why: 'Convertí tres funciones del laboratorio en una biblioteca y consumila desde una CLI. Elegí una API pequeña y nombres exportados con intención.',
      check:
        'Separá lógica de entrada/salida, documentá contratos y agregá una prueba por comportamiento público.',
      url: 'https://go.dev/doc/tutorial/create-module',
      label: 'Go · Create a module',
    },
    {
      level: 'Intermedio',
      title: 'Pruebas que buscan sorpresas',
      topics: 'testing, tablas, subtests, ejemplos y fuzzing',
      why: 'Probá el parser con tablas y definí una propiedad para un fuzz test: por ejemplo que serializar y parsear preserve un valor válido.',
      check:
        'Incluí entradas vacías y malformadas; guardá un caso encontrado por el fuzzer como regresión.',
      url: 'https://go.dev/doc/tutorial/fuzz',
      label: 'Go · Fuzzing',
    },
    {
      level: 'Avanzado',
      title: 'HTTP con límites',
      topics: 'net/http, context, JSON, timeouts y pruebas de handlers',
      why: 'Construí una API para el KV. Acotá cuerpos, validá inputs y propagá cancelación a operaciones que puedan bloquear.',
      check:
        'Probá códigos de estado con httptest. Cancelá una solicitud y comprobá qué recursos deben liberarse.',
      url: 'https://pkg.go.dev/net/http',
      label: 'Go · net/http',
    },
    {
      level: 'Avanzado',
      title: 'Trabajadores que terminan',
      topics: 'Goroutines, select, canales, Mutex y cierre ordenado',
      why: 'Construí un pool con un número fijo de trabajadores y una cola acotada. Especificá quién cierra cada canal y quién espera a cada tarea.',
      check:
        'Ejecutá la suite con detección de carreras. Forzá cancelación con la cola llena y verificá que todos los trabajadores salgan.',
      url: 'https://go.dev/doc/articles/race_detector',
      label: 'Go · Race detector',
    },
    {
      level: 'Experto',
      title: 'Rendimiento con evidencia',
      topics: 'Benchmarks, perfiles de CPU/memoria, GC y escapes',
      why: 'Medí el KV y observá asignaciones. Un puntero no garantiza heap; el análisis de escapes y la vida del dato influyen.',
      check:
        'Compará trabajo equivalente y tamaños diferentes. Identificá un costo con un perfil y recién después medí una optimización.',
      url: 'https://go.dev/doc/diagnostics',
      label: 'Go · Diagnostics',
    },
    {
      level: 'Experto',
      title: 'Persistencia y límites del proceso',
      topics: 'database/sql, transacciones, recursos y recuperación',
      why: 'Agregá almacenamiento persistente y definí una operación atómica. Cancelación, cierre de recursos y límites del pool forman parte del diseño.',
      check:
        'Probá rollback y errores a mitad de operación. Documentá qué fallos podés recuperar y cuándo devolver el error al llamador.',
      url: 'https://go.dev/doc/database/execute-transactions',
      label: 'Go · Transactions',
    },
  ],
};
