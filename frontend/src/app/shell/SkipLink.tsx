import type { MouseEvent } from 'react';

// The hash is the router's: following the link would leave the view on screen.
function skipToContent(event: MouseEvent): void {
  event.preventDefault();
  const main = document.getElementById('main');
  main?.focus();
  main?.scrollIntoView({ block: 'start' });
}

const SkipLink = () => (
  <a className="skip-link" href="#main" onClick={skipToContent}>
    Ir al contenido
  </a>
);

export default SkipLink;
