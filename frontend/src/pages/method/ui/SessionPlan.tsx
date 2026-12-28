const BLOCKS = [
  {
    minutes: 3,
    paint: 'sky',
    title: 'Recordá sin mirar',
    detail: 'Reconstruí una idea de la sesión anterior.',
  },
  {
    minutes: 17,
    paint: 'mint',
    title: 'Escribí, ejecutá, probá',
    detail: 'Un ejercicio o una modificación pequeña. Si te trabás, buscá una pista concreta.',
  },
  {
    minutes: 5,
    paint: 'rose',
    title: 'Dejá un hilo para volver',
    detail: 'Anotá qué entendiste y el siguiente paso exacto.',
  },
] as const;

const SessionPlan = () => (
  <section className="method-section">
    <h2 className="section-title">Una sesión de 25 minutos</h2>
    <ol className="method-blocks">
      {BLOCKS.map(({ minutes, paint, title, detail }) => (
        <li key={title} style={{ flexGrow: minutes, background: `var(--paint-${paint}-top)` }}>
          <span className="method-minutes">{`${minutes} min`}</span>
          <h3>{title}</h3>
          <p>{detail}</p>
        </li>
      ))}
    </ol>
    <p className="method-note">
      ¿Día complicado? Cinco minutos para un test o una pregunta también cuentan. Si elegís otra
      duración, adaptá los bloques sin apuro.
    </p>
  </section>
);

export default SessionPlan;
