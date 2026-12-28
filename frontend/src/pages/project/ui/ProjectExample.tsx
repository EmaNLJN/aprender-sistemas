const ProjectExample = () => (
  <section className="project-example">
    <div>
      <h2 className="section-title">Tu primer taller de datos</h2>
      <p>
        Empezá en memoria. Sumá comandos, archivos, mediciones y, cuando estés listo, una conexión
        por red.
      </p>
    </div>
    <pre className="terminal">
      <span className="prompt">&gt;</span>
      {' SET curiosidad encendida\nOK\n'}
      <span className="prompt">&gt;</span>
      {' GET curiosidad\nencendida\n'}
      <span className="prompt">&gt;</span>
      {' _'}
    </pre>
  </section>
);

export default ProjectExample;
