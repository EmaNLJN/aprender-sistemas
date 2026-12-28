import type { ReactNode } from 'react';

interface PageHeroProps {
  readonly title: ReactNode;
  readonly lead: ReactNode;
  readonly picture: ReactNode;
  // What to do from here: links or buttons.
  readonly children?: ReactNode;
}

// The sky behind it takes the colours of the view, which the shell sets.
const PageHero = ({ title, lead, picture, children }: PageHeroProps) => (
  <section className="page-hero">
    <div className="page-hero-inner">
      <div className="page-hero-text">
        <h1>{title}</h1>
        <p>{lead}</p>
        {children !== undefined && <div className="page-hero-actions">{children}</div>}
      </div>
      <div className="page-hero-picture">{picture}</div>
    </div>
  </section>
);

export default PageHero;
