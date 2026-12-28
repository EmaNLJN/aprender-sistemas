const LearningLoop = () => (
  <div className="lab-map-loop">
    <p className="lab-map-loop-lead">
      El código lo escribís vos. Un revisor te acompaña con pruebas, pistas y el porqué de cada
      resultado. Equivocarte también hace avanzar el experimento.
    </p>
    <div className="lab-map-steps">
      <div>
        <strong>01. Hacé una predicción.</strong>
        <p>Conectá la idea nueva con lo que ya sabés.</p>
      </div>
      <div>
        <strong>02. Probala en código real.</strong>
        <p>El compilador y los casos de prueba aportan evidencia.</p>
      </div>
      <div>
        <strong>03. Explicá el porqué.</strong>
        <p>Una variante y un repaso ayudan a que la idea se quede.</p>
      </div>
    </div>
  </div>
);

export default LearningLoop;
