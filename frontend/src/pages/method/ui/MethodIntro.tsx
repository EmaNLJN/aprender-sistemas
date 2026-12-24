const MethodIntro = () => (
  <>
    <div className="page-heading">
      <div className="eyebrow">
        <span className="eyebrow-line"></span> HACER ESPACIO PARA APRENDER
      </div>
      <h1>
        Menos inercia.
        <br />
        <em>Más curiosidad.</em>
      </h1>
      <p>
        No necesitás una tarde libre. Necesitás un problema pequeño y un lugar al que volver. Esta
        es una propuesta flexible, no una obligación diaria.
      </p>
    </div>
    <div className="method-grid">
      <section className="method-panel">
        <h2>Una sesión de 25 minutos.</h2>
        <ol className="routine">
          <li>
            <span className="routine-time">03′</span>
            <span>
              <strong>Recordá sin mirar.</strong>
              <br />
              Reconstruí una idea de la sesión anterior.
            </span>
          </li>
          <li>
            <span className="routine-time">17′</span>
            <span>
              <strong>Escribí, ejecutá, probá.</strong>
              <br />
              Un ejercicio o una modificación pequeña. Si te trabás, buscá una pista concreta.
            </span>
          </li>
          <li>
            <span className="routine-time">05′</span>
            <span>
              <strong>Dejá un hilo para volver.</strong>
              <br />
              Anotá qué entendiste y el siguiente paso exacto.
            </span>
          </li>
        </ol>
        <p className="routine-note">
          ¿Día complicado? Cinco minutos para un test o una pregunta también cuentan. Si elegís otra
          duración, adaptá los bloques sin apuro.
        </p>
      </section>
      <section className="method-panel">
        <h2>Aprender con intención.</h2>
        <ul>
          <li>Elegí un curso principal y un proyecto.</li>
          <li>Después de resolver, cambiá una condición.</li>
          <li>De vez en cuando, volvé a escribir algo desde cero.</li>
          <li>
            Usá la IA para preguntas y pistas. Probá desactivar la generación de bloques completos
            durante los ejercicios.
          </li>
          <li>Medí avance por lo que podés explicar y demostrar.</li>
        </ul>
      </section>
    </div>
  </>
);

export default MethodIntro;
