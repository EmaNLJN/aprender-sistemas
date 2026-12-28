import { useState, type ReactNode } from 'react';
import { VIEW_LABELS } from '../model/usage-labels';
import type { UsageView } from '../model/usage-types';
import ExercisesView from './ExercisesView';
import OverviewView from './OverviewView';
import RunsView from './RunsView';
import StudentsView from './StudentsView';

interface UsageSectionProps {
  readonly ownId: number;
}

const VIEWS: readonly UsageView[] = ['overview', 'exercises', 'students', 'runs'];

function viewContent(view: UsageView, ownId: number): ReactNode {
  switch (view) {
    case 'overview':
      return <OverviewView ownId={ownId} />;
    case 'exercises':
      return <ExercisesView ownId={ownId} />;
    case 'students':
      return <StudentsView ownId={ownId} />;
    case 'runs':
      return <RunsView ownId={ownId} />;
  }
}

const UsageSection = ({ ownId }: UsageSectionProps) => {
  const [view, setView] = useState<UsageView>('overview');
  return (
    <div className="admin-section">
      <div
        className="admin-sections usage-views"
        role="group"
        aria-label="Vistas de Uso del taller"
      >
        {VIEWS.map((id) => (
          <button
            key={id}
            type="button"
            className="admin-section-button"
            aria-pressed={view === id}
            onClick={() => setView(id)}
          >
            {VIEW_LABELS[id]}
          </button>
        ))}
      </div>
      {viewContent(view, ownId)}
    </div>
  );
};

export default UsageSection;
