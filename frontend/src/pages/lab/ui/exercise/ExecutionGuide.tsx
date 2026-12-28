const ExecutionGuide = () => (
  <details className="exercise-fold exercise-guide">
    <summary>
      {'Pruebas reales al ejecutar. '}
      <span>¿Cómo funciona?</span>
    </summary>
    <div className="exercise-guide-steps">
      <div>
        <strong>01 · Escribí una hipótesis</strong>
        <p>
          {'El editor guarda tu borrador y ofrece ayuda de sintaxis. Las pruebas se lanzan con '}
          <b>Ejecutar y revisar</b> o Ctrl/⌘ + Enter; no con cada tecla.
        </p>
      </div>
      <div>
        <strong>02 · Compilá y comprobá</strong>
        <p>
          El taller compila tu programa en su propio entorno aislado y ejecuta los tres casos. Cada
          expresión debe dar <code>true</code>. Podés abrir las pruebas antes de resolverlas y
          agregar un caso propio.
        </p>
      </div>
      <div>
        <strong>03 · Entendé y volvé a probar</strong>
        <p>
          Si no compila, leé el diagnóstico. Si un caso falla, contrastá su condición y su porqué.
          Cuando pasan, simplificá tu solución y ejecutá otra vez.
        </p>
      </div>
    </div>
    <p className="exercise-note">
      Son comprobaciones de comportamiento dentro de un programa generado por el taller. No se
      ejecuta un proyecto completo con cargo test o go test. El revisor usa explicaciones
      preparadas; los modelos visuales son simulaciones del concepto.
    </p>
  </details>
);

export default ExecutionGuide;
